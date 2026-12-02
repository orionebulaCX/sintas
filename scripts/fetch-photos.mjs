#!/usr/bin/env node
// Fetch one real, freely licensed photo per species, place and landscape.
// Runs in CI (GitHub Actions) because it needs Wikimedia / iNaturalist access.
//
//   node scripts/fetch-photos.mjs            # only entries without a photo yet
//   node scripts/fetch-photos.mjs --refresh  # re-check everything
//   node scripts/fetch-photos.mjs --only=durio-zibethinus,merapi
//
// Sources, in order:
//   1. The lead image of the English (then Indonesian) Wikipedia article,
//      taken from Wikimedia Commons with its licence and author.
//   2. For species only: the iNaturalist taxon's default photo.
// Only CC0, public domain, CC BY and CC BY-SA images are kept. Each photo is
// resized to fit 720 px and saved as WebP in public/photos/<id>.webp, and
// data/photos.json records the credit shown under the photo in the app.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const D = (p) => join(root, 'data', p);
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const OUT_DIR = join(root, 'public', 'photos');
const MANIFEST = D('photos.json');

// Endpoints are overridable so the script can be tested against a local mock.
const WIKI = (lang) => (process.env.SINTAS_WIKI_API || 'https://{lang}.wikipedia.org/w/api.php').replace('{lang}', lang);
const COMMONS = process.env.SINTAS_COMMONS_API || 'https://commons.wikimedia.org/w/api.php';
const INAT = process.env.SINTAS_INAT_API || 'https://api.inaturalist.org/v1';
const UA = 'SintasPhotoBot/1.0 (https://github.com/orionebulaCX/sintas; offline survival guide)';

const args = process.argv.slice(2);
const refresh = args.includes('--refresh');
const only = (args.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, kind = 'json', tries = 6) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } });
      if (res.status === 429 || res.status >= 500) {
        const wait = Number(res.headers.get('retry-after')) || 0;
        if (wait) await sleep(Math.min(wait, 60) * 1000);
        throw new Error(`HTTP ${res.status}`);
      }
      if (!res.ok) return null;
      return kind === 'json' ? await res.json() : Buffer.from(await res.arrayBuffer());
    } catch (e) {
      if (i === tries - 1) { console.warn(`  ! ${e.message} ${url.slice(0, 120)}`); return null; }
      await sleep(3000 * 2 ** i);
    }
  }
  return null;
}
const chunks = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
const stripHtml = (s = '') => s.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim();
const FREE = /^(cc0|cc[- ]?by(-sa)?([- ][\d.]+)?|public domain|pd\b|pdm)/i;
// Lead images that are not photos of the thing itself.
// Whole-word match, so "hermaphroditus" or "Karangetang" do not count as "map" / "range".
const NOT_PHOTO_WORDS = new Set(['map', 'maps', 'location', 'locator', 'peta', 'logo', 'flag', 'lambang', 'diagram', 'distribution', 'arms', 'emblem']);
const NOT_PHOTO = { test: (name = '') => decodeURIComponent(name).toLowerCase().split(/[^a-z]+/).some((w) => NOT_PHOTO_WORDS.has(w)) };

// "Sus scrofa, S. barbatus" → "Sus scrofa"; "Calamus spp., Daemonorops spp." → "Calamus"
export function cleanSci(sci = '') {
  return sci.split(/[,/(]|\band\b/)[0].replace(/\bspp?\.?/g, '').replace(/\b(larvae|alates)\b/g, '').replace(/×/g, '× ').replace(/\s+/g, ' ').trim();
}

// ---- collect entries ---------------------------------------------------------
const species = readdirSync(D('species')).filter((f) => f.endsWith('.json')).flatMap((f) => read(D(join('species', f))));
const places = existsSync(D('places.json')) ? read(D('places.json')) : [];
const habitats = existsSync(D('habitats.json')) ? read(D('habitats.json')) : [];
const entries = [
  ...species.map((s) => ({ id: s.id, kind: 'species', titles: [s.wiki, cleanSci(s.sci), s.names.en], idTitles: [s.names.id], inat: cleanSci(s.sci) })),
  ...places.map((p) => ({ id: p.id, kind: 'place', titles: [p.wiki, p.names.en], idTitles: [p.names.id] })),
  ...habitats.map((h) => ({ id: h.key, kind: 'habitat', titles: [h.wiki, h.names.en], idTitles: [] })),
].map((e) => ({ ...e, titles: [...new Set(e.titles.filter(Boolean))], idTitles: e.idTitles.filter(Boolean) }));

const manifest = existsSync(MANIFEST) ? read(MANIFEST) : { items: {} };
const todo = entries.filter((e) => (only.length ? only.includes(e.id)
  : refresh || !manifest.items[e.id] || !existsSync(join(OUT_DIR, `${e.id}.webp`)) || NOT_PHOTO.test(decodeURIComponent(manifest.items[e.id].url.split('/').pop() || ''))));
console.log(`Photos: ${entries.length} entries, ${todo.length} to fetch${refresh ? ' (refresh)' : ''}.`);

// ---- 1. Wikipedia lead images ---------------------------------------------------
async function leadImages(lang, titles) {
  const found = new Map(); // requested title → file name
  for (const batch of chunks([...new Set(titles)], 40)) {
    const url = `${WIKI(lang)}?action=query&format=json&formatversion=2&redirects=1&prop=pageimages&piprop=name&titles=${encodeURIComponent(batch.join('|'))}`;
    const j = await get(url);
    if (!j?.query) continue;
    const alias = new Map();
    for (const n of j.query.normalized || []) alias.set(n.from, n.to);
    for (const r of j.query.redirects || []) alias.set(r.from, r.to);
    const byTitle = new Map((j.query.pages || []).filter((p) => p.pageimage).map((p) => [p.title, p.pageimage]));
    for (const t of batch) {
      let k = t; for (let i = 0; i < 3 && alias.has(k); i++) k = alias.get(k);
      if (byTitle.has(k)) found.set(t, byTitle.get(k));
    }
    await sleep(300);
  }
  return found;
}

// ---- 2. Commons licence + thumbnail ------------------------------------------------
async function commonsInfo(files) {
  const info = new Map();
  for (const batch of chunks([...new Set(files)], 40)) {
    const url = `${COMMONS}?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=960&titles=${encodeURIComponent(batch.map((f) => `File:${f}`).join('|'))}`;
    const j = await get(url);
    const alias = new Map((j?.query?.normalized || []).map((n) => [n.to, n.from]));
    for (const p of j?.query?.pages || []) {
      const ii = p.imageinfo?.[0];
      if (p.missing || !ii) continue; // not on Commons → probably a local non-free file; skip
      const m = ii.extmetadata || {};
      const license = stripHtml(m.LicenseShortName?.value || '');
      if (!FREE.test(license)) continue;
      if (!/^image\/(jpeg|png|webp)$/.test(ii.mime || '')) continue; // skip SVG range maps, TIFFs, GIFs
      if (NOT_PHOTO.test(p.title)) continue; // locator maps, logos, flags
      const name = (alias.get(p.title) || p.title).replace(/^File:/, '');
      info.set(name, { src: ii.thumburl || ii.url, url: ii.descriptionurl, license, credit: stripHtml(m.Artist?.value || 'Wikimedia Commons').slice(0, 90) });
    }
    await sleep(300);
  }
  return info;
}

// ---- 3. iNaturalist fallback --------------------------------------------------------
const INAT_OK = new Set(['cc0', 'cc-by', 'cc-by-sa']);
async function inatPhoto(name) {
  if (!name) return null;
  const j = await get(`${INAT}/taxa?q=${encodeURIComponent(name)}&per_page=1`);
  await sleep(1100); // iNaturalist asks for ≤1 request per second
  const p = j?.results?.[0]?.default_photo;
  if (!p || !INAT_OK.has(p.license_code)) return null;
  const src = (p.medium_url || p.url || '').replace(/\/(square|small|medium)\./, '/large.');
  return src ? { src, url: `https://www.inaturalist.org/photos/${p.id}`, license: p.license_code.toUpperCase().replace(/^CC-/, 'CC '), credit: stripHtml(p.attribution || 'iNaturalist').replace(/^\(c\)\s*/i, '').replace(/,\s*some rights reserved.*$/i, '').slice(0, 90) } : null;
}

// ---- run ----------------------------------------------------------------------------
mkdirSync(OUT_DIR, { recursive: true });
const en = await leadImages('en', todo.flatMap((e) => e.titles));
const idw = await leadImages('id', todo.filter((e) => !e.titles.some((t) => en.has(t))).flatMap((e) => e.idTitles));
const fileFor = (e) => e.titles.map((t) => en.get(t)).find(Boolean) || e.idTitles.map((t) => idw.get(t)).find(Boolean);
const commons = await commonsInfo(todo.map(fileFor).filter(Boolean));

let ok = 0; const missing = [];
async function work(e) {
  let pick = commons.get(fileFor(e));
  if (!pick && e.kind === 'species') pick = await inatPhoto(e.inat);
  if (!pick) {
    // A stale map/logo photo from an earlier run is worse than none.
    if (manifest.items[e.id] && NOT_PHOTO.test(manifest.items[e.id].url)) { delete manifest.items[e.id]; const f = join(OUT_DIR, `${e.id}.webp`); if (existsSync(f)) unlinkSync(f); }
    missing.push(e.id); return;
  }
  await sleep(400); // stay under upload.wikimedia.org's rate limit
  const buf = await get(pick.src, 'buffer');
  if (!buf) { missing.push(e.id); return; }
  try {
    const out = join(OUT_DIR, `${e.id}.webp`);
    const img = sharp(buf).rotate().resize({ width: 720, height: 720, fit: 'inside', withoutEnlargement: true }).webp({ quality: 62 });
    const { width, height } = await img.toFile(out);
    manifest.items[e.id] = { file: `photos/${e.id}.webp`, w: width, h: height, credit: pick.credit, license: pick.license, url: pick.url };
    ok++;
  } catch (err) { console.warn(`  ! ${e.id}: ${err.message}`); missing.push(e.id); }
}
// Small worker pool: polite to Wikimedia, still finishes in a few minutes.
const queue = [...todo];
await Promise.all(Array.from({ length: 2 }, async () => { while (queue.length) await work(queue.shift()); }));

// Drop credits for photos whose entry no longer exists.
const ids = new Set(entries.map((e) => e.id));
for (const id of Object.keys(manifest.items)) if (!ids.has(id)) { delete manifest.items[id]; const f = join(OUT_DIR, `${id}.webp`); if (existsSync(f)) unlinkSync(f); }
manifest.generatedAt = new Date().toISOString();
manifest.items = Object.fromEntries(Object.entries(manifest.items).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1) + '\n');
console.log(`✔ ${ok} new photos; ${Object.keys(manifest.items).length}/${entries.length} entries have one.`);
if (missing.length) console.log(`No free photo found for ${missing.length}: ${missing.join(', ')}`);
