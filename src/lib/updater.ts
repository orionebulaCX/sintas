// Database updates: poll a tiny manifest, download the pack, verify SHA-256, then swap atomically.
// Also handles offline peer-to-peer sharing via exported files.
import type { Pack, Manifest } from '../types';
import { data, savePack } from './data';
import { settings, updateSettings } from './settings';
import { kvGet, kvSet, notesAll, notePut, type Note } from './db';
import { compareVersions } from './version';
import { APP_VERSION, isNative, saveAndShare } from './platform';

export type UpdateResult = { status: 'uptodate' | 'updated' | 'nosource' | 'error' | 'appTooOld'; version?: string; message?: string };

export function manifestUrl(): string {
  const s = settings.get().updateUrl.trim();
  if (s) return s;
  if (isNative) return '';
  return new URL('data/manifest.json', location.href).href;
}

async function sha256Hex(text: string) {
  if (!crypto?.subtle) return null; // non-secure context: skip (format checks still apply)
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function validatePack(p: unknown): p is Pack {
  const x = p as Pack;
  return !!x && x.format === 'sintas-pack' && Array.isArray(x.species) && x.species.length > 0 && Array.isArray(x.hazards) && Array.isArray(x.guides) && typeof x.version === 'string';
}

export async function checkForUpdate(): Promise<UpdateResult> {
  const url = manifestUrl();
  if (!url) return { status: 'nosource' };
  try {
    const mr = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
    if (!mr.ok) throw new Error(`manifest HTTP ${mr.status}`);
    const m = (await mr.json()) as Manifest;
    await kvSet('lastUpdateCheck', new Date().toISOString());
    const cur = data.get().pack?.version || '0';
    if (compareVersions(m.version, cur) <= 0) return { status: 'uptodate', version: cur };
    if (compareVersions(m.minAppVersion || '0', APP_VERSION) > 0) return { status: 'appTooOld', version: m.version };
    const packUrl = new URL(m.url, url).href;
    const pr = await fetch(packUrl, { cache: 'no-store' });
    if (!pr.ok) throw new Error(`pack HTTP ${pr.status}`);
    const text = await pr.text();
    const hash = await sha256Hex(text);
    if (hash && m.sha256 && hash !== m.sha256) throw new Error('checksum mismatch — download corrupted, not applied');
    const p = JSON.parse(text);
    if (!validatePack(p)) throw new Error('invalid pack format');
    await savePack(p);
    return { status: 'updated', version: p.version };
  } catch (e) {
    return { status: 'error', message: (e as Error).message };
  }
}

/** Auto-check at most every 12 hours when online. */
export async function maybeAutoUpdate() {
  if (!settings.get().autoUpdate || !navigator.onLine) return null;
  const last = await kvGet<string>('lastUpdateCheck');
  if (last && Date.now() - +new Date(last) < 12 * 3600e3) return null;
  return checkForUpdate();
}

interface ExportFile { format: 'sintas-export'; formatVersion: 1; exportedAt: string; appVersion: string; pack: Pack; notes: Note[]; game?: { xp: number } & Record<string, unknown> }

export async function exportAll() {
  const pack = data.get().pack!;
  const file: ExportFile = { format: 'sintas-export', formatVersion: 1, exportedAt: new Date().toISOString(), appVersion: APP_VERSION, pack, notes: await notesAll(), game: await kvGet('game') };
  await saveAndShare(`sintas-${pack.version}.json`, JSON.stringify(file));
}

export async function importFile(text: string): Promise<{ packApplied: boolean; version?: string; notes: number; message?: string }> {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { return { packApplied: false, notes: 0, message: 'not a Sintas file (invalid JSON)' }; }
  const obj = parsed as Partial<ExportFile> & Partial<Pack>;
  const pack = obj.format === 'sintas-export' ? obj.pack : obj.format === 'sintas-pack' ? (obj as Pack) : undefined;
  let packApplied = false; let notes = 0;
  if (pack && validatePack(pack)) {
    const cur = data.get().pack?.version || '0';
    if (compareVersions(pack.version, cur) >= 0 && compareVersions(pack.minAppVersion || '0', APP_VERSION) <= 0) { await savePack(pack); packApplied = true; }
  }
  if (obj.format === 'sintas-export' && Array.isArray(obj.notes)) {
    for (const n of obj.notes) {
      if (!n?.id) continue;
      notes++;
      await notePut(n);
    }
  }
  if (obj.format === 'sintas-export' && obj.game && typeof obj.game.xp === 'number') {
    const cur = await kvGet<{ xp: number }>('game');
    if (!cur || cur.xp < obj.game.xp) { await kvSet('game', obj.game); const { loadGame } = await import('../game/state'); await loadGame(); }
  }
  if (!pack && !notes) return { packApplied, notes, message: 'not a Sintas file' };
  return { packApplied, version: pack?.version, notes };
}

export async function setUpdateUrl(url: string) { await updateSettings({ updateUrl: url }); }
