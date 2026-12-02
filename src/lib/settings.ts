import type { Settings } from '../types';
import { createStore } from './store';
import { kvGet, kvSet } from './db';
import { setLang } from '../i18n';

export const DEFAULT_UPDATE_URL: string = import.meta.env.VITE_UPDATE_URL || '';
export const DEFAULT_FEED_PROXY: string = import.meta.env.VITE_FEED_PROXY || '';

const defaults: Settings = {
  lang: (navigator.language || '').toLowerCase().startsWith('en') ? 'en' : 'id',
  theme: 'light',
  updateUrl: DEFAULT_UPDATE_URL,
  feedProxyUrl: DEFAULT_FEED_PROXY,
  radiusKm: 500,
  notify: true,
  region: '',
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
  supabaseKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
  autoUpdate: true,
};

export const settings = createStore<Settings>(defaults);

export async function loadSettings() {
  const saved = await kvGet<Partial<Settings>>('settings');
  const merged = { ...defaults, ...(saved || {}) } as Settings;
  if ((merged.theme as string) === 'sun') merged.theme = 'light';
  settings.set(merged);
  applySettings();
}
export async function updateSettings(patch: Partial<Settings>) {
  settings.set(patch);
  applySettings();
  await kvSet('settings', settings.get());
}
function applySettings() {
  const s = settings.get();
  setLang(s.lang);
  document.documentElement.dataset.theme = s.theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', s.theme === 'dark' ? '#14152A' : '#F5F6FB');
}
