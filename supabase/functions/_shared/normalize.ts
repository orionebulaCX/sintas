// GENERATED from src/lib/feeds/normalize.ts by `npm run data` — do not edit here.
// Disaster feed normaliser — dependency-free so the SAME file runs in the app (browser/Android),
// the Vercel aggregator (/api/disasters) and the Supabase edge function (copied by `npm run data`).
//
// Sources (all public, no API key):
//   BMKG   data.bmkg.go.id/DataMKG/TEWS  — latest quake, M5+ list, felt quakes (Indonesia, official)
//   BMKG   cuaca.bmkg.go.id CAP RSS      — extreme-weather early warnings (nowcast)
//   USGS   earthquake.usgs.gov GeoJSON    — global M4.5+ quakes, past week
//   GDACS  gdacs.org/gdacsapi             — global alerts: quake, cyclone, flood, volcano, drought, fire, tsunami
//   EONET  eonet.gsfc.nasa.gov/api/v3     — open natural events: volcanoes, wildfires, storms, floods

export type HazardType = 'earthquake' | 'tsunami' | 'volcano' | 'flood' | 'cyclone' | 'wildfire' | 'drought' | 'weather' | 'landslide' | 'other';
export interface DisasterEvent {
  id: string;
  source: 'BMKG' | 'BMKG-CAP' | 'USGS' | 'GDACS' | 'EONET';
  type: HazardType;
  title: string;
  time: string;
  lat?: number;
  lon?: number;
  magnitude?: number;
  depthKm?: number;
  severity: 0 | 1 | 2 | 3 | 4;
  tsunami?: boolean;
  area?: string;
  url?: string;
  detail?: string;
}
export interface FeedResult { events: DisasterEvent[]; errors: string[]; fetchedAt: string }

const BMKG = 'https://data.bmkg.go.id/DataMKG/TEWS/';
export function feedUrls(now = new Date()) {
  const ymd = (d: Date) => d.toISOString().slice(0, 10);
  const from = new Date(now.getTime() - 10 * 864e5);
  return {
    bmkgLatest: BMKG + 'autogempa.json',
    bmkgM5: BMKG + 'gempaterkini.json',
    bmkgFelt: BMKG + 'gempadirasakan.json',
    bmkgCap: 'https://cuaca.bmkg.go.id/data/public/cap/feed/id/rss.xml',
    usgs: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson',
    gdacs: `https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=EQ;TC;FL;VO;DR;WF;TS&fromdate=${ymd(from)}&todate=${ymd(now)}&alertlevel=green;orange;red`,
    eonet: 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=30&limit=150',
  };
}

const num = (v: unknown) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : undefined; };
const quakeSeverity = (m?: number): DisasterEvent['severity'] => (m === undefined ? 1 : m >= 7 ? 4 : m >= 6 ? 3 : m >= 5 ? 2 : m >= 4 ? 1 : 0);
const iso = (v: unknown) => { const s = String(v ?? ''); const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) || !/T/.test(s) ? s : s + 'Z'); return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString(); };

// ---- BMKG earthquakes ------------------------------------------------------
interface BmkgQuake { DateTime?: string; Tanggal?: string; Jam?: string; Coordinates?: string; Magnitude?: string; Kedalaman?: string; Wilayah?: string; Potensi?: string; Dirasakan?: string; Shakemap?: string }
export function parseBmkg(json: unknown, kind: 'latest' | 'm5' | 'felt'): DisasterEvent[] {
  const g = (json as { Infogempa?: { gempa?: BmkgQuake | BmkgQuake[] } })?.Infogempa?.gempa;
  const list = Array.isArray(g) ? g : g ? [g] : [];
  return list.map((q) => {
    const [lat, lon] = String(q.Coordinates || '').split(',').map((x) => num(x));
    const mag = num(q.Magnitude);
    const potensi = String(q.Potensi || '');
    const tsunami = /berpotensi tsunami/i.test(potensi) && !/tidak berpotensi/i.test(potensi);
    const time = iso(q.DateTime);
    const sev = tsunami ? 4 : Math.max(quakeSeverity(mag), kind === 'felt' ? 1 : 0) as DisasterEvent['severity'];
    return {
      id: `bmkg-${time}-${mag ?? ''}`,
      source: 'BMKG' as const,
      type: tsunami ? ('tsunami' as const) : ('earthquake' as const),
      title: `M${mag ?? '?'} ${q.Wilayah || ''}`.trim(),
      time, lat, lon, magnitude: mag,
      depthKm: num(String(q.Kedalaman || '').replace(/km/i, '')),
      severity: sev,
      tsunami,
      area: q.Wilayah,
      detail: [potensi, q.Dirasakan ? `Dirasakan: ${q.Dirasakan}` : ''].filter(Boolean).join(' — '),
      url: q.Shakemap ? BMKG + q.Shakemap : 'https://www.bmkg.go.id/gempabumi/gempabumi-terkini',
    };
  });
}

// ---- USGS -------------------------------------------------------------------
export function parseUsgs(json: unknown): DisasterEvent[] {
  const f = (json as { features?: { id: string; properties: Record<string, unknown>; geometry?: { coordinates?: number[] } }[] })?.features || [];
  return f.map((x) => {
    const p = x.properties; const c = x.geometry?.coordinates || [];
    const mag = num(p.mag);
    const tsunami = p.tsunami === 1;
    return {
      id: `usgs-${x.id}`, source: 'USGS' as const, type: 'earthquake' as const,
      title: `M${mag?.toFixed(1) ?? '?'} ${String(p.place || '')}`.trim(),
      time: new Date(Number(p.time)).toISOString(),
      lat: num(c[1]), lon: num(c[0]), depthKm: num(c[2]), magnitude: mag,
      severity: tsunami ? Math.max(3, quakeSeverity(mag)) as DisasterEvent['severity'] : quakeSeverity(mag),
      tsunami, area: String(p.place || ''), url: String(p.url || ''),
      detail: tsunami ? 'USGS: tsunami flag — check official tsunami warning centre' : undefined,
    };
  });
}

// ---- GDACS ------------------------------------------------------------------
const gdacsType: Record<string, HazardType> = { EQ: 'earthquake', TC: 'cyclone', FL: 'flood', VO: 'volcano', DR: 'drought', WF: 'wildfire', TS: 'tsunami' };
export function parseGdacs(json: unknown): DisasterEvent[] {
  const f = (json as { features?: { properties: Record<string, any>; geometry?: { type: string; coordinates: any } }[] })?.features || [];
  return f.map((x) => {
    const p = x.properties || {};
    let lat: number | undefined, lon: number | undefined;
    if (x.geometry?.type === 'Point') { lon = num(x.geometry.coordinates[0]); lat = num(x.geometry.coordinates[1]); }
    else if (p.bbox) { const b = p.bbox as number[]; lon = (b[0] + b[2]) / 2; lat = (b[1] + b[3]) / 2; }
    const level = String(p.alertlevel || '').toLowerCase();
    const severity = (level === 'red' ? 4 : level === 'orange' ? 3 : 1) as DisasterEvent['severity'];
    const type = gdacsType[String(p.eventtype)] || 'other';
    return {
      id: `gdacs-${p.eventtype}-${p.eventid}-${p.episodeid ?? ''}`, source: 'GDACS' as const, type,
      title: String(p.name || p.description || 'GDACS event'),
      time: iso(p.todate || p.fromdate), lat, lon, severity,
      magnitude: type === 'earthquake' ? num(p.severitydata?.severity) : undefined,
      area: String(p.country || ''),
      detail: [p.severitydata?.severitytext, `GDACS ${level || 'alert'}`].filter(Boolean).join(' — '),
      url: p.url?.report ? String(p.url.report) : 'https://www.gdacs.org',
    };
  });
}

// ---- NASA EONET -------------------------------------------------------------
const eonetType: Record<string, HazardType> = { volcanoes: 'volcano', wildfires: 'wildfire', severeStorms: 'cyclone', floods: 'flood', landslides: 'landslide', drought: 'drought', earthquakes: 'earthquake', dustHaze: 'weather', tempExtremes: 'weather' };
export function parseEonet(json: unknown): DisasterEvent[] {
  const ev = (json as { events?: any[] })?.events || [];
  return ev.map((e) => {
    const cat = e.categories?.[0]?.id as string;
    const type = eonetType[cat] || 'other';
    const geo = (e.geometry || []).filter((g: any) => g.type === 'Point');
    const last = geo[geo.length - 1];
    return {
      id: `eonet-${e.id}`, source: 'EONET' as const, type, title: String(e.title || ''),
      time: iso(last?.date), lat: num(last?.coordinates?.[1]), lon: num(last?.coordinates?.[0]),
      severity: (type === 'volcano' || type === 'cyclone' || type === 'flood' || type === 'landslide' ? 2 : 1) as DisasterEvent['severity'],
      url: e.sources?.[0]?.url || e.link, detail: e.categories?.[0]?.title,
    };
  });
}

// ---- BMKG CAP RSS (weather early warnings) ------------------------------------
const decode = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (xml: string, name: string) => { const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i')); return m ? decode(m[1]) : ''; };
export function parseCapRss(xml: string): DisasterEvent[] {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  return items.map((it) => {
    const title = tag(it, 'title'); const link = tag(it, 'link');
    return {
      id: `cap-${link || title}`, source: 'BMKG-CAP' as const, type: 'weather' as const, title,
      time: iso(tag(it, 'pubDate') || undefined), severity: 2 as const, area: title,
      detail: tag(it, 'description').slice(0, 400), url: link || 'https://www.bmkg.go.id/peringatan-dini',
    };
  });
}

// ---- Helpers --------------------------------------------------------------------
export function haversineKm(aLat: number, aLon: number, bLat: number, bLon: number) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (bLat - aLat) * r, dLon = (bLon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Merge + dedupe: the same quake reported by BMKG and USGS/GDACS is kept once (BMKG wins inside Indonesia). */
export function mergeEvents(lists: DisasterEvent[][]): DisasterEvent[] {
  const byId = new Map<string, DisasterEvent>();
  for (const e of lists.flat()) if (!byId.has(e.id)) byId.set(e.id, e);
  const all = [...byId.values()];
  const bmkg = all.filter((e) => e.source === 'BMKG');
  const out = all.filter((e) => {
    if (e.source === 'BMKG' || !(e.type === 'earthquake' || e.type === 'tsunami') || e.lat === undefined || e.lon === undefined) return true;
    return !bmkg.some((b) => b.lat !== undefined && b.lon !== undefined && Math.abs(+new Date(b.time) - +new Date(e.time)) < 5 * 60e3 && haversineKm(b.lat, b.lon, e.lat!, e.lon!) < 150);
  });
  const cutoff = Date.now() - 14 * 864e5;
  return out.filter((e) => e.type === 'weather' || +new Date(e.time) > cutoff).sort((a, b) => +new Date(b.time) - +new Date(a.time));
}

type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;
/** Fetch every source in parallel; one failing source never blocks the others. */
export async function fetchAllFeeds(fetcher: Fetcher, timeoutMs = 15000): Promise<FeedResult> {
  const u = feedUrls();
  const errors: string[] = [];
  const get = async (name: string, url: string) => {
    const timer = new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), timeoutMs));
    try {
      const r = await Promise.race([fetcher(url), timer]);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.text();
    } catch (e) { errors.push(`${name}: ${(e as Error).message}`); return null; }
  };
  const json = (s: string | null) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
  const [a, b, c, d, e, f, g] = await Promise.all([
    get('BMKG latest', u.bmkgLatest), get('BMKG M5+', u.bmkgM5), get('BMKG felt', u.bmkgFelt), get('BMKG weather', u.bmkgCap),
    get('USGS', u.usgs), get('GDACS', u.gdacs), get('EONET', u.eonet),
  ]);
  const safe = (fn: () => DisasterEvent[]) => { try { return fn(); } catch (err) { errors.push(String(err)); return []; } };
  const events = mergeEvents([
    safe(() => parseBmkg(json(a), 'latest')), safe(() => parseBmkg(json(b), 'm5')), safe(() => parseBmkg(json(c), 'felt')),
    safe(() => (d ? parseCapRss(d) : [])), safe(() => parseUsgs(json(e))), safe(() => parseGdacs(json(f))), safe(() => parseEonet(json(g))),
  ]);
  return { events, errors, fetchedAt: new Date().toISOString() };
}
