// Game state: XP, levels, daily ring, streaks, Kawan friendships, eggs, badges.
// Everything is local (IndexedDB) and works offline. Safety rule baked in: nothing here ever rewards eating.
import { createStore, useStore } from '../lib/store';
import { kvGet, kvSet } from '../lib/db';
import { data } from '../lib/data';
import { feed, withDistance } from '../lib/feeds/client';
import { settings } from '../lib/settings';
import type { Species } from '../types';
import type { Stage } from './Kawan';

export interface CreatureState { seen?: string; friend?: string; xp: number; logs: number; lastRead?: string }
export interface Egg { id: string; kind: 'walk' | 'learn'; goal: number; progress: number }
export interface DayLog { quiz?: boolean; learn?: boolean; move?: boolean; km?: number; xp: number }
export interface GameState {
  xp: number;
  creatures: Record<string, CreatureState>;
  days: Record<string, DayLog>;
  streak: number;
  bestStreak: number;
  lastStreakDay?: string;
  eggs: Egg[];
  walkedKm: number;
  answered: number;
  correct: number;
  badges: Record<string, string>;
  companion?: string;
  prepDone?: number;
  crisisManual?: boolean;
}

const fresh = (): GameState => ({
  xp: 0, creatures: {}, days: {}, streak: 0, bestStreak: 0, walkedKm: 0, answered: 0, correct: 0, badges: {},
  eggs: [newEgg('walk', 1), newEgg('learn', 10), newEgg('walk', 2)],
});

export const game = createStore<GameState>(fresh());
export const useGame = () => useStore(game);

function newEgg(kind: Egg['kind'], goal: number): Egg { return { id: Math.random().toString(36).slice(2, 9), kind, goal, progress: 0 }; }

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };

export async function loadGame() {
  const saved = await kvGet<GameState>('game');
  if (saved) game.set({ ...fresh(), ...saved });
}
async function save() { await kvSet('game', game.get()); }

// ---------- Levels ----------
export const LEVELS = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200, 4000, 5000, 6200, 7600, 9200, 11000];
export function levelOf(xp: number) {
  let lv = 1;
  for (let i = 0; i < LEVELS.length; i++) if (xp >= LEVELS[i]) lv = i + 1;
  const cur = LEVELS[lv - 1] ?? 0, next = LEVELS[lv] ?? cur + 2000;
  return { level: lv, into: xp - cur, span: next - cur };
}
export const levelTitle = (lv: number, lang: 'id' | 'en') => {
  const t = lv >= 13 ? ['Ahli Bertahan Hidup', 'Survival Expert'] : lv >= 9 ? ['Penjaga Rimba', 'Forest Guardian'] : lv >= 5 ? ['Penjelajah', 'Explorer'] : lv >= 3 ? ['Pencari Jejak', 'Tracker'] : ['Pemula', 'Beginner'];
  return lang === 'id' ? t[0] : t[1];
};

// ---------- Kawan ----------
export const STAGE_XP = [0, 0, 40, 100]; // xp needed for stage 1/2/3 once befriended
export function stageOf(cs?: CreatureState): Stage {
  if (!cs?.friend) return 0;
  return cs.xp >= STAGE_XP[3] ? 3 : cs.xp >= STAGE_XP[2] ? 2 : 1;
}
const cs = (id: string): CreatureState => game.get().creatures[id] || { xp: 0, logs: 0 };
function putCreature(id: string, patch: Partial<CreatureState>) {
  game.set((g) => ({ creatures: { ...g.creatures, [id]: { ...cs(id), ...patch } } }));
}
function day(patch: Partial<DayLog> = {}, addXp = 0) {
  const k = dayKey();
  game.set((g) => { const d = g.days[k] || { xp: 0 }; return { days: { ...g.days, [k]: { ...d, ...patch, xp: d.xp + addXp } } }; });
}
function addXp(n: number) { game.set((g) => ({ xp: g.xp + n })); day({}, n); }

export interface Reward { xp: number; evolvedTo?: Stage; hatched?: string; badges?: string[]; newFriend?: string }

/** Opening a species page: marks the Kawan as seen; first visit each day gives XP and counts as today's "learn" task. */
export async function readSpecies(id: string): Promise<Reward> {
  const c = cs(id); const today = dayKey();
  if (c.lastRead === today) return { xp: 0 };
  const before = stageOf(c);
  putCreature(id, { seen: c.seen || today, lastRead: today, xp: c.friend ? c.xp + 5 : c.xp });
  addXp(5); day({ learn: true });
  const r: Reward = { xp: 5, evolvedTo: evolved(id, before) };
  r.badges = checkBadges();
  await save();
  return r;
}

/** Passing a Kawan's knowledge challenge = befriending it. */
export async function befriend(id: string): Promise<Reward> {
  const c = cs(id);
  if (c.friend) return { xp: 0 };
  putCreature(id, { seen: c.seen || dayKey(), friend: dayKey(), xp: c.xp + 15 });
  addXp(25); day({ learn: true });
  if (!game.get().companion) game.set({ companion: id });
  const r: Reward = { xp: 25, newFriend: id, badges: checkBadges() };
  await save();
  return r;
}

/** Field sighting logged (seeing ≠ eating). */
export async function logSighting(id: string): Promise<Reward> {
  const c = cs(id); const before = stageOf(c);
  putCreature(id, { seen: c.seen || dayKey(), logs: c.logs + 1, xp: c.xp + 15 });
  addXp(15);
  const r: Reward = { xp: 15, evolvedTo: evolved(id, before), badges: checkBadges() };
  await save();
  return r;
}

function evolved(id: string, before: Stage): Stage | undefined {
  const after = stageOf(cs(id));
  return after > before && before > 0 ? after : undefined;
}

/** Each answered question. Correct answers feed learn-eggs and the related Kawan. */
export async function answer(correct: boolean, speciesId?: string): Promise<Reward> {
  game.set((g) => ({ answered: g.answered + 1, correct: g.correct + (correct ? 1 : 0) }));
  if (!correct) { await save(); return { xp: 0 }; }
  addXp(10);
  let evolvedTo: Stage | undefined;
  if (speciesId && cs(speciesId).friend) { const before = stageOf(cs(speciesId)); putCreature(speciesId, { xp: cs(speciesId).xp + 10 }); evolvedTo = evolved(speciesId, before); }
  const hatched = progressEggs('learn', 1);
  const r: Reward = { xp: 10, evolvedTo, hatched, badges: checkBadges() };
  await save();
  return r;
}

/** Daily challenge finished: ring segment + streak. */
export async function completeDaily(): Promise<Reward> {
  const today = dayKey(); const g = game.get();
  if (g.days[today]?.quiz) return { xp: 0 };
  let streak = g.streak;
  if (g.lastStreakDay !== today) streak = g.lastStreakDay === yesterday() ? streak + 1 : 1;
  game.set({ streak, bestStreak: Math.max(g.bestStreak, streak), lastStreakDay: today });
  day({ quiz: true });
  addXp(20);
  const r: Reward = { xp: 20, badges: checkBadges() };
  await save();
  return r;
}

/** Distance walked (km), from the walk tracker. */
export async function addWalk(km: number): Promise<Reward> {
  if (km <= 0) return { xp: 0 };
  const k = dayKey();
  game.set((g) => ({ walkedKm: g.walkedKm + km }));
  const todayKm = (game.get().days[k]?.km || 0) + km;
  day({ km: todayKm, move: todayKm >= 0.5 || game.get().days[k]?.move });
  const hatched = progressEggs('walk', km);
  const r: Reward = { xp: 0, hatched, badges: checkBadges() };
  await save();
  return r;
}

/** A preparedness step done (e.g. a go-bag item ticked) also completes today's "move" task. */
export async function prepTick(doneCount: number, total: number) {
  game.set({ prepDone: doneCount });
  if (doneCount > 0) day({ move: true });
  if (doneCount === total) { const b = game.get().badges; if (!b.gobag) game.set({ badges: { ...b, gobag: dayKey() } }); }
  await save();
}

function progressEggs(kind: Egg['kind'], amount: number): string | undefined {
  const eggs = game.get().eggs.map((e) => (e.kind === kind ? { ...e, progress: e.progress + amount } : e));
  const ready = eggs.find((e) => e.progress >= e.goal);
  let hatched: string | undefined;
  if (ready) {
    hatched = pickHatch();
    const next = ready.kind === 'walk' ? newEgg('walk', ready.goal >= 5 ? 1 : ready.goal === 1 ? 2 : 5) : newEgg('learn', 10);
    const i = eggs.indexOf(ready); eggs[i] = next;
    if (hatched) { putCreature(hatched, { seen: dayKey(), friend: dayKey(), xp: cs(hatched).xp + 10 }); addXp(30); }
  }
  game.set({ eggs });
  return hatched;
}

function pickHatch(): string | undefined {
  const all = [...data.get().species.values()];
  const g = game.get();
  const pool = all.filter((s) => !g.creatures[s.id]?.friend);
  const local = pool.filter((s) => s.regions.includes('ID'));
  const from = local.length ? local : pool;
  return from.length ? from[Math.floor(Math.random() * from.length)].id : undefined;
}

export async function setCompanion(id: string) { game.set({ companion: id }); await save(); }
export async function setCrisisManual(on: boolean) { game.set({ crisisManual: on }); await save(); }

// ---------- Badges ----------
export const BADGES: Record<string, { en: string; id: string; hint: { en: string; id: string } }> = {
  first: { en: 'First friend', id: 'Kawan pertama', hint: { en: 'Befriend your first Kawan', id: 'Berteman dengan Kawan pertamamu' } },
  friends10: { en: 'Little tribe', id: 'Suku kecil', hint: { en: '10 Kawan', id: '10 Kawan' } },
  friends50: { en: 'Big village', id: 'Kampung besar', hint: { en: '50 Kawan', id: '50 Kawan' } },
  friendsAll: { en: 'Keeper of the archipelago', id: 'Penjaga Nusantara', hint: { en: 'Every Kawan', id: 'Semua Kawan' } },
  warning5: { en: 'Poison spotter', id: 'Pengenal racun', hint: { en: 'Befriend 5 warning spirits (toxic/deadly)', id: 'Berteman dengan 5 roh peringatan (beracun/mematikan)' } },
  guardian: { en: 'First guardian', id: 'Penjaga pertama', hint: { en: 'Evolve a Kawan to Guardian', id: 'Kembangkan Kawan menjadi Penjaga' } },
  streak3: { en: '3-day streak', id: '3 hari beruntun', hint: { en: 'Daily challenge 3 days in a row', id: 'Tantangan harian 3 hari berturut-turut' } },
  streak7: { en: 'One full week', id: 'Seminggu penuh', hint: { en: '7 days in a row', id: '7 hari berturut-turut' } },
  streak30: { en: 'Unbreakable', id: 'Tak tergoyahkan', hint: { en: '30 days in a row', id: '30 hari berturut-turut' } },
  walk5: { en: 'Trail walker', id: 'Penjelajah jalan', hint: { en: 'Walk 5 km', id: 'Berjalan 5 km' } },
  walk25: { en: 'Long march', id: 'Perjalanan jauh', hint: { en: 'Walk 25 km', id: 'Berjalan 25 km' } },
  quiz50: { en: 'Sharp mind', id: 'Pikiran tajam', hint: { en: '50 correct answers', id: '50 jawaban benar' } },
  gobag: { en: 'Ready bag', id: 'Tas siap', hint: { en: 'Complete the go-bag checklist', id: 'Lengkapi daftar tas siaga' } },
};

function checkBadges(): string[] {
  const g = game.get(); const sp = data.get().species;
  const friends = Object.entries(g.creatures).filter(([, c]) => c.friend);
  const warn = friends.filter(([id]) => { const s = sp.get(id); return s && (s.status === 'toxic' || s.status === 'deadly'); }).length;
  const earned: string[] = [];
  const want: [string, boolean][] = [
    ['first', friends.length >= 1], ['friends10', friends.length >= 10], ['friends50', friends.length >= 50], ['friendsAll', sp.size > 0 && friends.length >= sp.size],
    ['warning5', warn >= 5], ['guardian', friends.some(([, c]) => stageOf(c) === 3)],
    ['streak3', g.streak >= 3], ['streak7', g.streak >= 7], ['streak30', g.streak >= 30],
    ['walk5', g.walkedKm >= 5], ['walk25', g.walkedKm >= 25], ['quiz50', g.correct >= 50],
  ];
  const badges = { ...g.badges };
  for (const [k, ok] of want) if (ok && !badges[k]) { badges[k] = dayKey(); earned.push(k); }
  if (earned.length) game.set({ badges });
  return earned;
}

// ---------- Crisis mode ----------
/** True when a severe event is near the user (or the user switched it on). The game steps aside. */
export function useCrisis() {
  const f = useStore(feed); const s = useStore(settings); const g = useGame();
  if (g.crisisManual) return { on: true, manual: true, event: undefined };
  const ev = withDistance(f.events, f.position, s.radiusKm, s.region)
    .find((e) => e.isLocal && (e.severity >= 3 || e.tsunami) && e.type !== 'weather' && Date.now() - +new Date(e.time) < 12 * 3600e3);
  return { on: !!ev, manual: false, event: ev };
}

export const speciesOfDay = (list: Species[]) => {
  const k = dayKey(); let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) | 0;
  const pool = list.filter((s) => s.regions.includes('ID'));
  return pool[Math.abs(h) % pool.length];
};
