// Loads the survival database: IndexedDB copy (possibly updated) → else the pack bundled in the app.
import type { Pack, Species, Hazard, Substance, Guide, Source, Place, Habitat } from '../types';
import { createStore } from './store';
import { kvGet, kvSet } from './db';
import { buildIndex } from './search';
import { compareVersions } from './version';

export interface DataState {
  pack: Pack | null;
  species: Map<string, Species>;
  hazards: Map<string, Hazard>;
  substances: Map<string, Substance>;
  guides: Map<string, Guide>;
  sources: Map<string, Source>;
  places: Map<string, Place>;
  habitats: Map<string, Habitat>;
}
export const data = createStore<DataState>({ pack: null, species: new Map(), hazards: new Map(), substances: new Map(), guides: new Map(), sources: new Map(), places: new Map(), habitats: new Map() });

export function applyPack(p: Pack) {
  data.set({
    pack: p,
    species: new Map(p.species.map((s) => [s.id, s])),
    hazards: new Map(p.hazards.map((h) => [h.key, h])),
    substances: new Map(p.substances.map((s) => [s.id, s])),
    guides: new Map(p.guides.map((g) => [g.id, g])),
    sources: new Map(p.sources.map((s) => [s.key, s])),
    places: new Map((p.places || []).map((x) => [x.id, x])),
    habitats: new Map((p.habitats || []).map((h) => [h.key, h])),
  });
  buildIndex(p.species, p.substances);
}

export async function loadData() {
  const stored = await kvGet<Pack>('pack');
  const seed = (await import('../seed/pack.json')).default as unknown as Pack;
  // An app update may ship a newer bundled pack than the one saved on the device.
  const best = stored && compareVersions(stored.version, seed.version) >= 0 ? stored : seed;
  if (best !== stored) await kvSet('pack', best);
  applyPack(best);
}

export async function savePack(p: Pack) {
  await kvSet('pack', p);
  applyPack(p);
}
