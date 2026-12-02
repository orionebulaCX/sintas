# Research notes (December 2026)

These notes summarize what the database and feed code rely on. Each species entry also lists its own source keys (`data/sources.json`).

## 1. Disaster data sources (verified endpoints)

| Source | Endpoint | What it gives | Notes |
|---|---|---|---|
| BMKG (official, Indonesia) | `data.bmkg.go.id/DataMKG/TEWS/autogempa.json` | Latest quake: time, coordinates, magnitude, depth, region, **tsunami potential**, felt intensity, shakemap | Public, no key. Also `gempaterkini.json` (15 latest M5+) and `gempadirasakan.json` (15 latest felt). Attribution to BMKG required. |
| BMKG CAP | `cuaca.bmkg.go.id/data/public/cap/feed/id/rss.xml` | Extreme-weather early warnings (nowcast) in Common Alerting Protocol | Registered in the WMO alert-hub register. Items name the province/regency, so the app matches them to the user's province setting. |
| USGS | `earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson` | Global M4.5+ quakes, refreshed every minute, `tsunami` flag | CORS-enabled GeoJSON. Deduplicated against BMKG (within 5 min and 150 km). |
| GDACS (UN/EC) | `gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?...` | Green/orange/red alerts for quakes, cyclones, floods, volcanoes, drought, wildfire, tsunami | Used for floods, cyclones and volcanoes, which BMKG's open JSON doesn't cover. |
| NASA EONET v3 | `eonet.gsfc.nasa.gov/api/v3/events?status=open` | Open natural events (volcanoes, wildfires, storms, floods) with coordinates | Global backup; Smithsonian volcano reports. |
| MAGMA Indonesia / PVMBG | magma.esdm.go.id | Official volcano alert levels (Normal/Waspada/Siaga/Awas) | No documented open JSON API found, so the app links to MAGMA and explains the levels in the volcano guide. Volcano events come from GDACS and EONET. |

Emergency numbers (Indonesia): 112 (integrated; not yet active in every regency), 119/118 ambulance, 110 police, 113 fire, 115 Basarnas, 117 BNPB, 129 disaster post, 123 PLN. Halo BPOM **1500533** gives poisoning information. The 20-20-20 tsunami rule (20 s of shaking → ~20 min → 20 m elevation) is from Indonesian tsunami preparedness material (BMKG / LIPI / Dharma Ayu).

## 2. Famine foods and deadly lookalikes: key findings

- **Gadung (Dioscorea hispida):** the classic Indonesian famine tuber; raw tubers contain dioscorine plus cyanogenic compounds. Traditional East Java detox is peeling, thin slicing, rubbing with ash and salt, multi-day soaking in running water, then drying. A lab study found dioscorine was no longer detected after 5 days of salt-water soaking.
- **Cassava:** cyanide is concentrated in the peel. The ANU **wetting method** for flour (add water to the flour's original level, spread <1 cm, 5 h shade / 2 h sun, then cook) removes most residual cyanogens. Chronic cyanide on protein-poor diets causes konzo (permanent leg paralysis). The app pairs cassava with protein advice.
- **Kluwek / picung (Pangium edule):** HCN in all parts. Traditional boiling, then ~40 days buried in ash, or leaching after boiling.
- **Bintaro (Cerbera manghas/odollam):** a common urban shade tree in Indonesia; the "sea mango" kernel contains cerberin (cardiac glycoside). It is among the leading plant poisonings in South and Southeast Asia.
- **Jengkol:** djenkolism (acute kidney injury from jengkolic acid crystals) is unpredictable, even in regular eaters. Hydration and bicarbonate are the treatment.
- **Wild mushrooms in Indonesia:** recorded poisonings involve Amanita, Chlorophyllum, Inocybe, Lepiota, Scleroderma, Panaeolus and Podostroma. Paddy-straw mushroom (Volvariella) eggs resemble deadly Amanita eggs. Amatoxin symptoms are delayed 6–24 h.
- **Taro vs Alocasia (sente):** oxalate raphides cause airway swelling. The key identifying feature is the peltate leaf (stalk joined inside the blade) in taro.
- **Jarak pagar (Jatropha):** pleasant-tasting seeds poison children within hours. **Gloriosa** tubers have been eaten in mistake for yams (colchicine).
- **Kodok buduk (Duttaphrynus melanostictus):** bufadienolide heart toxins. Deaths are documented in Thailand and Laos, even after cooking.
- **Bekicot / keong mas:** carry rat lungworm (Angiostrongylus; confirmed in Banda Aceh 2025). They must be thoroughly cooked.
- **Cycas (pakis haji):** cycasin/BMAA; acute and chronic toxicity. Not true sago.
- **Methanol (miras oplosan):** recurring mass poisonings in Indonesia; blindness and death with a 12–24 h delay.

## 3. Universal Edibility Test

It is included only as a clearly marked last resort. It comes from military manuals, and contemporary survival instructors document why it fails: highly potent and slow-acting toxins aren't detected, it doesn't work for fungi, and it takes about 24 h per plant part. The app ranks local identification and traditional processing knowledge above it.

## 4. Standards used for planning figures

- Sphere Handbook: about 2,100 kcal/person/day; 15 L water/person/day for drinking, cooking and hygiene.
- WHO: boil water at a rolling boil for 1 min (3 min above 2,000 m). SODIS: clear PET bottles ≤2 L, 6 h of full sun.
- CDC: 2 drops of plain unscented bleach per litre of clear water, wait 30 min.
- WHO/UNICEF home oral rehydration solution: 1 L water + 6 level tsp sugar + ½ level tsp salt.
- IVHHN: N95-class masks for volcanic ash.

## 5. Gaps worth filling next

- Provincial BPBD hotlines (contacts.json supports more countries and regions).
- MAGMA volcano levels, if PVMBG publishes a feed.
- Local-language names (Javanese, Sundanese, Batak, Bugis, Papuan) through community corrections.
- Photo packs, under a CC-licensed source such as iNaturalist research-grade images.
