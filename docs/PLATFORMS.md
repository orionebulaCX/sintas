# Platforms and interoperability

One web core (React + TypeScript), wrapped per platform. Every platform reads the same data pack and talks to the same feeds.

| Platform | How | Status |
|---|---|---|
| **Android** | Capacitor 8 (`android/`), native HTTP for feeds, GPS, local notifications, share/export | ✅ Project ready; APK via GitHub Actions or Android Studio |
| **Web / PWA** | `npm run build` → any static host; Vercel adds `/api/disasters` | ✅ Tested offline reload |
| **iOS / iPadOS** | Now: install the PWA (Safari → Share → Add to Home Screen). Native: `npm i @capacitor/ios && npx cap add ios` on a Mac with Xcode, then add location/notification usage strings to Info.plist | PWA ✅ · native needs a Mac |
| **Windows / macOS / Linux** | Install the PWA from Chrome/Edge ("Install app"). For a store/desktop binary, wrap `dist/` with Tauri (≈10 MB) or Electron | PWA ✅ |
| **Other apps / partners** | Consume `data/manifest.json` + `pack.json` ([DATA_FORMAT.md](DATA_FORMAT.md)) and `/api/disasters` | ✅ Open JSON |
| **Phone ↔ phone (no internet)** | Export file → Bluetooth / Nearby Share / WhatsApp / USB → Import | ✅ Checked before applying |

## Roadmap for "always-on" alerts when the app is closed
1. **FCM push from the cloud:** schedule the Supabase `disaster-feed` function (pg_cron, every 5 min). Add a `devices` table (FCM token + last location cell) and send a push for new severe events within each device's radius. On the app side, add `@capacitor/push-notifications`.
2. **On-device background polling (no server):** `@capacitor/background-runner` runs a small JS task about every 15 min through Android WorkManager. It can reuse `normalize.ts` and `haversineKm` to decide whether to notify.
3. **SMS fallback:** BNPB and operator cell broadcasts already reach phones without data; the app's guides explain the official signals.

## Low-resource considerations already in place
- The whole app plus database is about 0.7 MB precached; the data pack is about 280 KB (about 70 KB gzipped).
- The night theme saves OLED battery, and alert checks run only while the app is visible.
- GPS works without SIM or data; SOS shares coordinates by SMS, which needs far less signal than calls or data.
