// Thin platform layer: the same calls work on Android (Capacitor), iOS, and any browser (PWA).
import { Capacitor } from '@capacitor/core';

export const isNative = Capacitor.isNativePlatform();
export const platformName = Capacitor.getPlatform(); // 'android' | 'ios' | 'web'
declare const __APP_VERSION__: string;
export const APP_VERSION: string = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';

export interface Fix { lat: number; lon: number; acc?: number; at: string }

export async function getPosition(): Promise<Fix> {
  if (isNative) {
    const { Geolocation } = await import('@capacitor/geolocation');
    const perm = await Geolocation.checkPermissions();
    if (perm.location !== 'granted') {
      const r = await Geolocation.requestPermissions();
      if (r.location !== 'granted' && r.coarseLocation !== 'granted') throw new Error('denied');
    }
    const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 30000, maximumAge: 60000 });
    return { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, at: new Date(p.timestamp).toISOString() };
  }
  return new Promise((res, rej) => {
    if (!('geolocation' in navigator)) return rej(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, at: new Date(p.timestamp).toISOString() }),
      (e) => rej(new Error(e.code === 1 ? 'denied' : e.message)),
      { enableHighAccuracy: true, timeout: 30000, maximumAge: 60000 },
    );
  });
}

const hash32 = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0; return Math.abs(h) || 1; };

export async function notify(key: string, title: string, body: string) {
  try {
    if (isNative) {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      let p = await LocalNotifications.checkPermissions();
      if (p.display !== 'granted') p = await LocalNotifications.requestPermissions();
      if (p.display !== 'granted') return;
      await LocalNotifications.schedule({ notifications: [{ id: hash32(key), title, body }] });
      return;
    }
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') await Notification.requestPermission();
    if (Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker?.getRegistration?.();
    if (reg) await reg.showNotification(title, { body, icon: 'icons/icon-192.png', tag: key });
    else new Notification(title, { body, tag: key });
  } catch { /* notifications are best-effort */ }
}

export async function requestNotifyPermission() {
  await notify('permission-probe', 'Sintas', '✓');
}

export async function saveAndShare(filename: string, text: string) {
  if (isNative) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const r = await Filesystem.writeFile({ path: filename, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: filename, url: r.uri, dialogTitle: 'Sintas' });
    return;
  }
  const blob = new Blob([text], { type: 'application/json' });
  const file = new File([blob], filename, { type: 'application/json' });
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: filename }); return; } catch { /* fall back to download */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export function onResume(cb: () => void) {
  if (isNative) {
    import('@capacitor/app').then(({ App }) => App.addListener('resume', cb)).catch(() => {});
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cb(); });
}

export async function copyText(s: string) {
  try { await navigator.clipboard.writeText(s); return true; } catch {
    const ta = document.createElement('textarea'); ta.value = s; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  }
}
