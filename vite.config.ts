import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `vite build`            → PWA (web/iOS/desktop) + webDir for Capacitor Android
// `vite build --mode demo` → one self-contained HTML file (no service worker) for quick sharing
export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  return {
    base: './',
    define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version || '1.0.0') },
    plugins: [
      react(),
      demo
        ? viteSingleFile()
        : VitePWA({
            registerType: 'autoUpdate',
            injectRegister: 'auto',
            includeAssets: ['icons/*.png', 'icons/*.svg'],
            manifest: {
              name: 'Sintas — Survival Offline',
              short_name: 'Sintas',
              description: 'Offline survival guide: edible & toxic species, first aid, and live disaster alerts.',
              lang: 'id',
              theme_color: '#13201A',
              background_color: '#13201A',
              display: 'standalone',
              orientation: 'portrait',
              start_url: './',
              icons: [
                { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
                { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
              ],
            },
            workbox: {
              globPatterns: ['**/*.{js,css,html,woff2,png,svg}'],
              globIgnores: ['data/**'],
              maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
              navigateFallback: 'index.html',
              runtimeCaching: [
                { urlPattern: ({ url }) => url.pathname.endsWith('/data/manifest.json'), handler: 'NetworkOnly' },
                { urlPattern: ({ url }) => url.pathname.startsWith('/api/'), handler: 'NetworkOnly' },
                // Photos are not precached (~25 MB); each one is kept after its first view,
                // and Settings → "Save all photos" fills the cache for full offline use.
                { urlPattern: ({ url }) => url.pathname.includes('/photos/'), handler: 'CacheFirst', options: { cacheName: 'sintas-photos', expiration: { maxEntries: 1500 } } },
              ],
            },
          }),
    ],
    build: demo
      ? { outDir: 'dist-demo', assetsInlineLimit: 100_000_000, cssCodeSplit: false }
      : { outDir: 'dist', sourcemap: false },
  };
});
