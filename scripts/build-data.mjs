#!/usr/bin/env node
// Sintas data pipeline: validate → bundle → checksum → manifest.
// Source of truth lives in /data (human-editable JSON). Output:
//   public/data/pack.json      — full data pack served to devices for updates
//   public/data/manifest.json  — tiny file devices poll (version + sha256)
//   src/seed/pack.json         — same pack, bundled into the app for first-run offline use
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const D = (p) => join(root, 'data', p);
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));

const STATUS = ['edible', 'processing', 'caution', 'toxic', 'deadly'];
const SUB_STATUS = ['safe', 'caution', 'toxic', 'deadly'];
const KINGDOMS = ['plant', 'fungus', 'animal'];
const GROUPS = ['tuber', 'palm', 'greens', 'fruit', 'nut_seed', 'aquatic', 'herb_shrub', 'tree', 'vine', 'mushroom', 'insect', 'mollusc', 'fish', 'crustacean', 'amphibian', 'reptile', 'bird', 'mammal', 'marine', 'arthropod', 'worm'];
const REGIONS = ['ID', 'SEA', 'AS', 'TROP', 'TEMP', 'GL'];
// Indonesian bioregions: Sumatra, Java+Bali, Kalimantan, Sulawesi, Nusa Tenggara, Maluku, Papua.
const ISLANDS = ['SUM', 'JAW', 'KAL', 'SUL', 'NT', 'MAL', 'PAP'];
const PLACE_TYPES = ['national_park', 'volcano', 'mountain', 'lake', 'waterfall', 'karst_cave', 'coast_island', 'crater', 'wetland', 'savanna'];
const GUIDE_CATS = ['basics', 'water', 'food', 'shelter', 'firstaid', 'signal', 'disaster'];

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);
const bi = (o, where) => {
  if (!o || typeof o !== 'object') return err(`${where}: missing bilingual object`);
  for (const l of ['en', 'id']) {
    const v = o[l];
    if (v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length)) err(`${where}: missing "${l}"`);
  }
  if (Array.isArray(o.en) && Array.isArray(o.id) && o.en.length !== o.id.length) warn(`${where}: en has ${o.en.length} items, id has ${o.id.length}`);
};

const meta = read(D('meta.json'));
const hazards = read(D('hazards.json')).items;
const sources = read(D('sources.json'));
const substances = read(D('substances.json'));
const guides = read(D('guides.json'));
const contacts = read(D('contacts.json')).countries;
const habitats = existsSync(D('habitats.json')) ? read(D('habitats.json')) : [];
const places = existsSync(D('places.json')) ? read(D('places.json')) : [];
// Written by scripts/fetch-photos.mjs in CI: { items: { [id]: { file, credit, license, url } } }
const photos = existsSync(D('photos.json')) ? read(D('photos.json')).items || {} : {};
const species = readdirSync(D('species')).filter((f) => f.endsWith('.json')).sort()
  .flatMap((f) => read(D(join('species', f))).map((s) => ({ ...s, _file: f })));

const hazardKeys = new Set(hazards.map((h) => h.key));
const sourceKeys = new Set(sources.map((s) => s.key));
const speciesIds = new Set();
const habitatKeys = new Set(habitats.map((h) => h.key));

for (const h of habitats) {
  const w = `habitat ${h.key}`;
  if (!/^[a-z_]+$/.test(h.key || '')) err(`${w}: key must be snake_case`);
  for (const f of ['names', 'summary', 'water', 'food', 'dangers', 'shelter']) bi(h[f], `${w}.${f}`);
}
if (habitatKeys.size !== habitats.length) err('duplicate habitat keys');

for (const h of hazards) {
  if (!h.key) err('hazard without key');
  if (!STATUS.includes(h.severity)) err(`hazard ${h.key}: bad severity ${h.severity}`);
  bi(h.name, `hazard ${h.key}.name`); bi(h.symptoms, `hazard ${h.key}.symptoms`); bi(h.firstAid, `hazard ${h.key}.firstAid`); if (!Array.isArray(h.firstAid?.en) || !Array.isArray(h.firstAid?.id)) err(`hazard ${h.key}: firstAid must be a list of steps`); bi(h.onset, `hazard ${h.key}.onset`);
}
if (hazardKeys.size !== hazards.length) err('duplicate hazard keys');

for (const s of species) {
  const w = `species ${s.id} (${s._file})`;
  if (!/^[a-z0-9-]+$/.test(s.id || '')) err(`${w}: id must be kebab-case`);
  if (speciesIds.has(s.id)) err(`${w}: duplicate id`);
  speciesIds.add(s.id);
  if (!KINGDOMS.includes(s.kingdom)) err(`${w}: bad kingdom ${s.kingdom}`);
  if (!GROUPS.includes(s.group)) err(`${w}: bad group ${s.group}`);
  if (!STATUS.includes(s.status)) err(`${w}: bad status ${s.status}`);
  if (!(s.famine >= 0 && s.famine <= 5)) err(`${w}: famine must be 0–5`);
  if (!s.sci) err(`${w}: missing sci`);
  if (!s.names?.id || !s.names?.en) err(`${w}: names.id and names.en required`);
  for (const r of s.regions || []) if (!REGIONS.includes(r)) err(`${w}: bad region ${r}`);
  for (const r of s.islands || []) if (!ISLANDS.includes(r)) err(`${w}: bad island ${r}`);
  for (const hb of s.habitats || []) if (!habitatKeys.has(hb)) err(`${w}: unknown habitat ${hb}`);
  if (s.protected !== undefined && typeof s.protected !== 'boolean') err(`${w}: protected must be true/false`);
  for (const [part, st] of Object.entries(s.parts || {})) if (!STATUS.includes(st)) err(`${w}: part ${part} bad status ${st}`);
  bi(s.summary, `${w}.summary`); bi(s.identify, `${w}.identify`);
  if (s.prepare) bi(s.prepare, `${w}.prepare`);
  for (const hz of s.hazards || []) if (!hazardKeys.has(hz)) err(`${w}: unknown hazard ${hz}`);
  for (const src of s.sources || []) if (!sourceKeys.has(src)) err(`${w}: unknown source ${src}`);
  if (['toxic', 'deadly'].includes(s.status) && !(s.hazards || []).length) warn(`${w}: toxic/deadly without hazard profile`);
  if (s.status === 'processing' && !s.prepare) warn(`${w}: 'processing' without prepare steps`);
}
for (const s of species) for (const l of s.lookalikes || []) if (!speciesIds.has(l)) err(`species ${s.id}: lookalike "${l}" not found`);

const placeIds = new Set();
for (const p of places) {
  const w = `place ${p.id}`;
  if (!/^[a-z0-9-]+$/.test(p.id || '')) err(`${w}: id must be kebab-case`);
  if (placeIds.has(p.id) || speciesIds.has(p.id)) err(`${w}: duplicate id`);
  placeIds.add(p.id);
  if (!PLACE_TYPES.includes(p.type)) err(`${w}: bad type ${p.type}`);
  if (!p.names?.id || !p.names?.en) err(`${w}: names.id and names.en required`);
  if (!ISLANDS.includes(p.island)) err(`${w}: bad island ${p.island}`);
  if (!p.province) err(`${w}: missing province`);
  if (!(p.lat > -11.5 && p.lat < 6.5 && p.lon > 94.5 && p.lon < 141.5)) err(`${w}: coordinates outside Indonesia (${p.lat}, ${p.lon})`);
  for (const hb of p.habitats || []) if (!habitatKeys.has(hb)) err(`${w}: unknown habitat ${hb}`);
  for (const hz of p.hazards || []) if (!hazardKeys.has(hz)) err(`${w}: unknown hazard ${hz}`);
  for (const src of p.sources || []) if (!sourceKeys.has(src)) err(`${w}: unknown source ${src}`);
  bi(p.summary, `${w}.summary`);
  if (p.tips) bi(p.tips, `${w}.tips`);
  if (p.dangers) bi(p.dangers, `${w}.dangers`);
}
for (const p of places) if (p.parent && !placeIds.has(p.parent)) err(`place ${p.id}: parent "${p.parent}" not found`);
for (const id of Object.keys(photos)) if (!speciesIds.has(id) && !placeIds.has(id) && !habitatKeys.has(id)) warn(`photo for unknown id ${id}`);

const subIds = new Set();
for (const s of substances) {
  const w = `substance ${s.id}`;
  if (subIds.has(s.id)) err(`${w}: duplicate`); subIds.add(s.id);
  if (!SUB_STATUS.includes(s.status)) err(`${w}: bad status ${s.status}`);
  bi(s.names, `${w}.names`); bi(s.summary, `${w}.summary`); bi(s.use, `${w}.use`);
  for (const hz of s.hazards || []) if (!hazardKeys.has(hz)) err(`${w}: unknown hazard ${hz}`);
  for (const src of s.sources || []) if (!sourceKeys.has(src)) err(`${w}: unknown source ${src}`);
}

const guideIds = new Set();
for (const g of guides) {
  const w = `guide ${g.id}`;
  if (guideIds.has(g.id)) err(`${w}: duplicate`); guideIds.add(g.id);
  if (!GUIDE_CATS.includes(g.cat)) err(`${w}: bad cat ${g.cat}`);
  bi(g.title, `${w}.title`); bi(g.steps, `${w}.steps`);
  if (g.intro) bi(g.intro, `${w}.intro`);
  if (g.warn) bi(g.warn, `${w}.warn`);
  for (const src of g.sources || []) if (!sourceKeys.has(src)) err(`${w}: unknown source ${src}`);
}

for (const w of warnings) console.warn('⚠ ', w);
if (errors.length) {
  for (const e of errors) console.error('✖ ', e);
  console.error(`\n${errors.length} error(s). Data pack NOT written.`);
  process.exit(1);
}

const clean = species.map(({ _file, ...s }) => s);
const pack = {
  format: 'sintas-pack',
  formatVersion: 1,
  version: meta.version,
  minAppVersion: meta.minAppVersion,
  publishedAt: new Date().toISOString(),
  notes: meta.notes,
  counts: { species: clean.length, habitats: habitats.length, places: places.length, photos: Object.keys(photos).length, hazards: hazards.length, substances: substances.length, guides: guides.length, sources: sources.length },
  species: clean, habitats, places, photos, hazards, substances, guides, contacts, sources,
};
const body = JSON.stringify(pack);
const sha256 = createHash('sha256').update(body).digest('hex');
const manifest = { format: 'sintas-manifest', formatVersion: 1, version: pack.version, minAppVersion: pack.minAppVersion, publishedAt: pack.publishedAt, url: 'pack.json', size: Buffer.byteLength(body), sha256, counts: pack.counts };

mkdirSync(join(root, 'public/data'), { recursive: true });
mkdirSync(join(root, 'src/seed'), { recursive: true });
writeFileSync(join(root, 'public/data/pack.json'), body);
writeFileSync(join(root, 'public/data/manifest.json'), JSON.stringify(manifest, null, 2));
writeFileSync(join(root, 'src/seed/pack.json'), body);
// Keep the Supabase edge function's copy of the feed normaliser identical to the app's.
mkdirSync(join(root, 'supabase/functions/_shared'), { recursive: true });
writeFileSync(join(root, 'supabase/functions/_shared/normalize.ts'), '// GENERATED from src/lib/feeds/normalize.ts by `npm run data` — do not edit here.\n' + readFileSync(join(root, 'src/lib/feeds/normalize.ts'), 'utf8'));
console.log(`✔ Data pack ${pack.version}: ${JSON.stringify(pack.counts)} — ${(manifest.size / 1024).toFixed(0)} KB, sha256 ${sha256.slice(0, 12)}…`);
