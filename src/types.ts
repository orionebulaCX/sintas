export type Lang = 'id' | 'en';
export type Bi<T = string> = { en: T; id: T };
export type Status = 'edible' | 'processing' | 'caution' | 'toxic' | 'deadly';
export type SubStatus = 'safe' | 'caution' | 'toxic' | 'deadly';

export interface Species {
  id: string;
  kingdom: 'plant' | 'fungus' | 'animal';
  group: string;
  sci: string;
  names: { id: string; en: string; alt?: string[] };
  status: Status;
  famine: number;
  regions: string[];
  parts: Record<string, Status>;
  summary: Bi;
  identify: Bi;
  prepare?: Bi;
  hazards: string[];
  lookalikes: string[];
  sources: string[];
  /** Indonesian bioregions; absent = widespread. */
  islands?: Island[];
  habitats?: string[];
  /** Legally protected in Indonesia (Permen LHK P.106/2018). */
  protected?: boolean;
  wiki?: string;
}

export interface Hazard {
  key: string;
  severity: Status;
  name: Bi;
  onset: Bi;
  symptoms: Bi;
  firstAid: Bi<string[]>;
}

export interface Substance {
  id: string;
  category: string;
  status: SubStatus;
  names: Bi;
  summary: Bi;
  use: Bi;
  hazards: string[];
  sources: string[];
}

export interface Guide {
  id: string;
  cat: string;
  icon: string;
  hazardType?: string;
  title: Bi;
  intro?: Bi;
  steps: Bi<string[]>;
  warn?: Bi;
  sources: string[];
}

export interface Contact { number: string; label: Bi; primary?: boolean }
export interface Country { code: string; name: Bi; numbers: Contact[]; notes: Bi }
export interface Source { key: string; title: string; url: string | null }

export type Island = 'SUM' | 'JAW' | 'KAL' | 'SUL' | 'NT' | 'MAL' | 'PAP';
export interface Habitat { key: string; wiki?: string; names: Bi; summary: Bi; water: Bi; food: Bi; dangers: Bi; shelter: Bi }
export type PlaceType = 'national_park' | 'volcano' | 'mountain' | 'lake' | 'waterfall' | 'karst_cave' | 'coast_island' | 'crater' | 'wetland' | 'savanna';
export interface Place {
  id: string; type: PlaceType; names: { id: string; en: string }; province: string; island: Island;
  lat: number; lon: number; elev?: number; habitats: string[]; summary: Bi; dangers?: Bi;
  hazards?: string[]; wiki?: string; parent?: string; sources?: string[];
}
/** Credit for a real photo fetched in CI (Wikimedia Commons / iNaturalist). */
export interface PhotoCredit { file: string; w: number; h: number; credit: string; license: string; url: string }

/** [name, authors, islandBits, lifeform (E/L/T/C/M), confidence 1|2|3, flags, ipni, WCVP range text] */
export type OrchidRow = [string, string, number, string, 1 | 2 | 3, number, string, string];
export interface OrchidSet {
  source: string; wcvpVersion: string; built: string;
  islandBits: Record<string, number>; flagBits: Record<string, number>;
  counts: { total: number; inIndonesia: number; sideUnknown: number; neighbourOnly: number; genera: number; protected: number };
  items: OrchidRow[];
}

export interface Pack {
  format: 'sintas-pack';
  formatVersion: number;
  version: string;
  minAppVersion: string;
  publishedAt: string;
  notes?: Bi;
  counts: Record<string, number>;
  species: Species[];
  habitats?: Habitat[];
  places?: Place[];
  photos?: Record<string, PhotoCredit>;
  orchids?: OrchidSet;
  hazards: Hazard[];
  substances: Substance[];
  guides: Guide[];
  contacts: Country[];
  sources: Source[];
}

export interface Manifest {
  format: 'sintas-manifest';
  formatVersion: number;
  version: string;
  minAppVersion: string;
  publishedAt: string;
  url: string;
  size: number;
  sha256: string;
}

export type { HazardType, DisasterEvent } from './lib/feeds/normalize';

export interface Settings {
  lang: Lang;
  theme: 'light' | 'dark';
  updateUrl: string;
  feedProxyUrl: string;
  radiusKm: number;
  notify: boolean;
  region: string; // province/city text used to match BMKG weather warnings
  supabaseUrl: string;
  supabaseKey: string;
  autoUpdate: boolean;
}
