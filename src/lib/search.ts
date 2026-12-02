// Offline search over every name a person might use: local (ID), English, Latin, alternates.
import type { Species, Substance, Lang } from '../types';

export const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9一-鿿 ]+/g, ' ').replace(/\s+/g, ' ').trim();

export type Hit = { kind: 'species'; item: Species; score: number } | { kind: 'substance'; item: Substance; score: number };

interface Entry { hit: Omit<Hit, 'score'>; names: string[]; body: string }
let entries: Entry[] = [];

export function buildIndex(species: Species[], substances: Substance[]) {
  entries = [
    ...species.map((s) => ({
      hit: { kind: 'species' as const, item: s },
      names: [s.names.id, s.names.en, s.sci, ...(s.names.alt || [])].map(norm),
      body: norm([s.summary.en, s.summary.id, s.identify.en, s.identify.id, s.group].join(' ')),
    })),
    ...substances.map((s) => ({
      hit: { kind: 'substance' as const, item: s },
      names: [s.names.id, s.names.en].map(norm),
      body: norm([s.summary.en, s.summary.id, s.category].join(' ')),
    })),
  ];
}

export function search(q: string): Hit[] {
  const nq = norm(q);
  if (!nq) return [];
  const words = nq.split(' ');
  const out: Hit[] = [];
  for (const e of entries) {
    let score = 0;
    for (const n of e.names) {
      if (n === nq) score = Math.max(score, 100);
      else if (n.startsWith(nq)) score = Math.max(score, 80);
      else if (n.split(' ').some((w) => w.startsWith(nq))) score = Math.max(score, 70);
      else if (n.includes(nq)) score = Math.max(score, 55);
    }
    if (!score) {
      const all = e.names.join(' ') + ' ' + e.body;
      const matched = words.filter((w) => all.includes(w)).length;
      if (matched === words.length) score = 20 + (e.names.some((n) => words.some((w) => n.includes(w))) ? 15 : 0);
      else if (!score && fuzzyName(e.names, nq)) score = 12;
    }
    if (score) out.push({ ...(e.hit as Hit), score });
  }
  return out.sort((a, b) => b.score - a.score);
}

// Tolerate one typo in names of 5+ letters ("gadng" → "gadung").
function fuzzyName(names: string[], q: string) {
  if (q.length < 5) return false;
  return names.some((n) => n.split(' ').some((w) => Math.abs(w.length - q.length) <= 1 && lev1(w, q)));
}
function lev1(a: string, b: string) {
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export const displayName = (s: Species, lang: Lang) => (lang === 'id' ? s.names.id : s.names.en);
