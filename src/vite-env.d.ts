/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_UPDATE_URL?: string;
  readonly VITE_FEED_PROXY?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
interface ImportMeta { readonly env: ImportMetaEnv }
declare module 'virtual:pwa-register' { export function registerSW(o?: object): () => void }
