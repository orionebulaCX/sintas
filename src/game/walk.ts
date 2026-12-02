// Walk-to-hatch tracker. GPS only (works without internet or SIM).
// Filters out noisy fixes and vehicle speeds so eggs hatch from real walking.
import { createStore } from '../lib/store';
import { isNative } from '../lib/platform';
import { haversineKm } from '../lib/feeds/normalize';
import { addWalk, type Reward } from './state';

interface WalkState { active: boolean; sessionKm: number; accuracy?: number; error?: string; lastReward?: Reward }
export const walk = createStore<WalkState>({ active: false, sessionKm: 0 });

let watchId: string | number | null = null;
let last: { lat: number; lon: number; t: number } | null = null;

async function onFix(lat: number, lon: number, acc: number, t: number) {
  walk.set({ accuracy: Math.round(acc), error: undefined });
  if (acc > 35) return; // too imprecise to count
  if (!last) { last = { lat, lon, t }; return; }
  const km = haversineKm(last.lat, last.lon, lat, lon);
  const dt = Math.max(1, (t - last.t) / 1000);
  const speed = (km * 1000) / dt; // m/s
  if (speed > 7) { last = { lat, lon, t }; return; } // >25 km/h: a vehicle, not walking
  if (km * 1000 < 8) return; // jitter
  last = { lat, lon, t };
  walk.set((s) => ({ sessionKm: s.sessionKm + km }));
  const r = await addWalk(km);
  if (r.hatched || r.badges?.length) walk.set({ lastReward: r });
}

export async function startWalk() {
  if (walk.get().active) return;
  last = null;
  walk.set({ active: true, sessionKm: 0, error: undefined, lastReward: undefined });
  try {
    if (isNative) {
      const { Geolocation } = await import('@capacitor/geolocation');
      const perm = await Geolocation.checkPermissions();
      if (perm.location !== 'granted') await Geolocation.requestPermissions();
      watchId = await Geolocation.watchPosition({ enableHighAccuracy: true, timeout: 30000, maximumAge: 0 }, (p, err) => {
        if (err || !p) { walk.set({ error: err?.message || 'GPS' }); return; }
        onFix(p.coords.latitude, p.coords.longitude, p.coords.accuracy, p.timestamp);
      });
    } else {
      if (!('geolocation' in navigator)) throw new Error('unsupported');
      watchId = navigator.geolocation.watchPosition(
        (p) => onFix(p.coords.latitude, p.coords.longitude, p.coords.accuracy, p.timestamp),
        (e) => walk.set({ error: e.code === 1 ? 'denied' : e.message }),
        { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 },
      );
    }
  } catch (e) {
    walk.set({ active: false, error: (e as Error).message });
  }
}

export async function stopWalk() {
  if (watchId !== null) {
    if (isNative) { const { Geolocation } = await import('@capacitor/geolocation'); await Geolocation.clearWatch({ id: String(watchId) }); }
    else navigator.geolocation.clearWatch(watchId as number);
  }
  watchId = null; last = null;
  walk.set({ active: false });
}
