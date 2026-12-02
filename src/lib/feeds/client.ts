// Disaster feed client: fetch → normalise → cache in IndexedDB → filter by distance → notify.
import type { DisasterEvent } from '../../types';
import { fetchAllFeeds, haversineKm, type FeedResult } from './normalize';
import { createStore } from '../store';
import { kvGet, kvSet } from '../db';
import { isNative, notify, type Fix } from '../platform';
import { settings } from '../settings';
import { L, hazardTypeLabel } from '../../i18n';

export interface FeedState extends FeedResult { loading: boolean; via?: 'proxy' | 'direct' | 'cache'; position?: Fix }
export const feed = createStore<FeedState>({ events: [], errors: [], fetchedAt: '', loading: false });

export async function loadCachedFeed() {
  const [cached, position] = await Promise.all([kvGet<FeedResult>('feed'), kvGet<Fix>('lastFix')]);
  feed.set({ ...(cached || {}), via: cached ? 'cache' : undefined, position: position || undefined });
}

export async function setPosition(fix: Fix) { await kvSet('lastFix', fix); feed.set({ position: fix }); }

async function viaProxy(url: string): Promise<FeedResult> {
  const r = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = (await r.json()) as FeedResult;
  if (!Array.isArray(j.events)) throw new Error('bad payload');
  return j;
}

export async function refreshFeeds(): Promise<FeedResult | null> {
  if (feed.get().loading) return null;
  feed.set({ loading: true });
  const proxy = settings.get().feedProxyUrl.trim() || (isNative ? '' : new URL('api/disasters', location.href).href);
  let result: FeedResult | null = null; let via: FeedState['via'] = 'direct';
  try {
    if (!isNative && proxy) {
      // Browsers block most cross-origin feeds (CORS); the same-origin aggregator avoids that.
      try { result = await viaProxy(proxy); via = 'proxy'; } catch { result = null; }
    }
    if (!result) {
      // Native Android/iOS: CapacitorHttp makes this a native request (no CORS).
      result = await fetchAllFeeds((u) => fetch(u, { cache: 'no-store' }));
      via = 'direct';
      if (!result.events.length && proxy && isNative) { try { result = await viaProxy(proxy); via = 'proxy'; } catch { /* keep direct result */ } }
    }
  } catch (e) {
    result = { events: [], errors: [String(e)], fetchedAt: new Date().toISOString() };
  }
  if (result.events.length) {
    await kvSet('feed', result);
    feed.set({ ...result, loading: false, via });
    await notifyNew(result.events);
  } else {
    // Keep showing the last good data; just record the errors.
    feed.set({ loading: false, errors: result.errors });
  }
  return result;
}

export interface LocalEvent extends DisasterEvent { distanceKm?: number; isLocal: boolean }

export function withDistance(events: DisasterEvent[], pos?: Fix, radiusKm = 500, region = ''): LocalEvent[] {
  const reg = region.trim().toLowerCase();
  return events.map((e) => {
    const distanceKm = pos && e.lat !== undefined && e.lon !== undefined ? haversineKm(pos.lat, pos.lon, e.lat, e.lon) : undefined;
    let isLocal = distanceKm !== undefined ? distanceKm <= radiusKm : false;
    if (e.type === 'weather') isLocal = !!reg && (e.title + ' ' + (e.area || '')).toLowerCase().includes(reg);
    if (e.tsunami && distanceKm !== undefined && distanceKm <= Math.max(1000, radiusKm)) isLocal = true;
    return { ...e, distanceKm, isLocal };
  });
}

async function notifyNew(events: DisasterEvent[]) {
  const s = settings.get();
  if (!s.notify) return;
  const seen = new Set((await kvGet<string[]>('seenEvents')) || []);
  const first = seen.size === 0;
  const pos = feed.get().position;
  const fresh = withDistance(events, pos, s.radiusKm, s.region)
    .filter((e) => !seen.has(e.id) && e.isLocal && (e.severity >= 2 || e.tsunami) && Date.now() - +new Date(e.time) < 24 * 3600e3);
  events.forEach((e) => seen.add(e.id));
  await kvSet('seenEvents', [...seen].slice(-800));
  if (first) return; // don't spam on the very first sync
  for (const e of fresh.slice(0, 3)) {
    const kind = L(hazardTypeLabel[e.type]);
    const dist = e.distanceKm !== undefined ? ` · ${Math.round(e.distanceKm)} km` : '';
    await notify(e.id, `${e.tsunami ? '⚠️ TSUNAMI · ' : ''}${kind}${dist}`, `${e.title}${e.detail ? ' — ' + e.detail : ''}`.slice(0, 220));
  }
}
