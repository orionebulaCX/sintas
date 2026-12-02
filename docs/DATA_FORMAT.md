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
