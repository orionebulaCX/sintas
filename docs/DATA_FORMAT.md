# Sintas data format (interoperable)

Any app on any platform can use Sintas data. The format is plain JSON, with no proprietary database.

## Files a device downloads

`manifest.json`, which is small and polled:
```json
{ "format": "sintas-manifest", "formatVersion": 1, "version": "2026.12.01.1", "minAppVersion": "1.0.0",
  "publishedAt": "…", "url": "pack.json", "size": 287000, "sha256": "…", "counts": { "species": 170 } }
```
`pack.json` is the whole database:
```json
{ "format": "sintas-pack", "formatVersion": 1, "version": "…", "species": [], "hazards": [],
  "substances": [], "guides": [], "contacts": [], "sources": [] }
```
Clients **must** verify `sha256(pack.json bytes) == manifest.sha256` before replacing local data, and must only accept a version newer than the one they have.

`sintas-export` (offline sharing between devices) is `{ format, formatVersion, exportedAt, appVersion, pack, notes[] }`.

## Records

Bilingual text is always `{ "en": "…", "id": "…" }`.

### Species
| Field | Type | Notes |
|---|---|---|
| `id` | kebab-case string | Stable; used by look-alike links and notes |
| `kingdom` | `plant` \| `fungus` \| `animal` | |
| `group` | `tuber`, `palm`, `greens`, `fruit`, `nut_seed`, `aquatic`, `herb_shrub`, `tree`, `vine`, `mushroom`, `insect`, `mollusc`, `fish`, `crustacean`, `amphibian`, `reptile`, `bird`, `mammal`, `marine`, `arthropod` | |
| `sci` | string | Scientific name(s) |
| `names` | `{ id, en, alt[] }` | Local and alternate names, all searchable |
| `status` | `edible` \| `processing` \| `caution` \| `toxic` \| `deadly` | Overall verdict = most relevant use |
| `parts` | `{ partKey: status }` | Part-by-part verdicts (e.g. `tuber: processing`, `leaf: toxic`) |
| `famine` | 0–5 | Value as a crisis food |
| `regions` | `ID`, `SEA`, `AS`, `TROP`, `TEMP`, `GL` | |
| `summary`, `identify` | bilingual | Required |
| `prepare` | bilingual | Required when status is `processing` (warning otherwise) |
| `hazards` | hazard keys | Link to first-aid profiles |
| `lookalikes` | species ids | Must exist (validated) |
| `sources` | source keys | Must exist (validated) |

### Hazard (toxin / first-aid profile)
`key`, `severity`, `name`, `onset`, `symptoms` (bilingual strings), `firstAid` (bilingual string arrays).

### Substance
`id`, `category`, `status` (`safe` \| `caution` \| `toxic` \| `deadly`), `names`, `summary`, `use`, `hazards`, `sources`.

### Guide
`id`, `cat` (`basics`, `water`, `food`, `shelter`, `firstaid`, `signal`, `disaster`), `icon`, `hazardType?`, `title`, `intro?`, `steps` (bilingual arrays, same length), `warn?`, `sources`.

## Disaster events (from `/api/disasters` or the Supabase function)
```json
{ "events": [ { "id": "bmkg-…", "source": "BMKG", "type": "tsunami", "title": "M6.2 …", "time": "ISO",
  "lat": -8.41, "lon": 115.19, "magnitude": 6.2, "depthKm": 15, "severity": 4, "tsunami": true,
  "area": "…", "url": "…", "detail": "…" } ], "errors": [], "fetchedAt": "ISO" }
```
Severity runs from 0 (info) to 4 (extreme). Types: `earthquake`, `tsunami`, `volcano`, `flood`, `cyclone`, `wildfire`, `drought`, `weather`, `landslide`, `other`.

## Adding a language
Bilingual fields are open objects, so add a key (for example `"jv"` for Javanese) and extend `Lang` in `src/types.ts` plus the UI strings in `src/i18n.ts`. The validator currently requires `en` and `id`.

## Forest & nature fields (v1.2)

**Species — optional fields**

| Field | Meaning |
|---|---|
| `islands` | Bioregions where it occurs: `SUM` Sumatra, `JAW` Java & Bali, `KAL` Kalimantan, `SUL` Sulawesi, `NT` Nusa Tenggara, `MAL` Maluku, `PAP` Papua. Leave out for widespread species. |
| `habitats` | Keys from `data/habitats.json`. Used to list "species you may meet here" on place and landscape pages. |
| `protected` | `true` if listed in Permen LHK P.106/2018. Shows a "do not hunt or collect" card. |
| `wiki` | English Wikipedia article title used to find the photo, when the scientific name is not a good title. |

**`data/habitats.json`**: landscape types (lowland rainforest, peat swamp, mangrove, karst, volcano slopes and so on). Each has a bilingual summary plus water, food, dangers and shelter notes.

**`data/places.json`**: national parks, volcanoes, peaks, lakes, waterfalls, karst, craters, coasts, wetlands and savanna. Each has `type`, `province`, `island`, `lat`/`lon`, optional `elev`, `habitats`, `hazards` (hazard keys), `dangers`, and `parent` (for example a volcano inside a national park). Advice common to a whole type, such as checking MAGMA for volcanoes, lives in `placeTypeAdvice` in `src/i18n.ts`, so entries hold only what is specific to them.

**Photos.** `scripts/fetch-photos.mjs` runs in GitHub Actions through `.github/workflows/photos.yml`. It runs automatically when species, places or landscapes change, or by hand with "refresh". For each entry it takes the lead image of the Wikipedia article (then iNaturalist for species). It keeps only CC0, public-domain, CC BY and CC BY-SA images, saves them to `public/photos/<id>.webp`, and writes the credits to `data/photos.json`. The app shows the credit under every photo. Photos are bundled in the APK. On the web they are cached as they are viewed, or all at once from Settings → "Save all photos for offline". Photos are real, never generated, because a wrong picture in an identification guide can kill.

## Orchids (v1.3)

`data/orchids.json` is generated, not hand-written. To rebuild it:

```
python3 scripts/build-orchids.py --rda <rWCVPdata>/data        # or --csv <folder with Kew's wcvp.zip files>
```

It lists every accepted orchid species that Kew's World Checklist of Vascular Plants records as native to the Indonesian TDWG areas (Sumatera, Jawa, Borneo, Sulawesi, Lesser Sunda Is., Maluku, New Guinea). Rows are `[name, authors, islandBits, lifeform, confidence, flags, ipni, range]`.

`confidence` matters because Borneo and New Guinea are shared:
- `1`: recorded in Indonesia.
- `2`: recorded for Borneo or New Guinea without the country.
- `3`: recorded only on the Malaysian, Bruneian or Papua New Guinea side.

The 28 orchids protected by P.106/2018 are listed in the script. The validator fails if there are fewer than 5,000 species. There are no photos.
