// Nature (Alam): Indonesia's landscapes and natural places, with survival notes,
// nearby disaster events and the species you may meet there.
import { useMemo, useState } from 'react';
import { data } from '../lib/data';
import { feed } from '../lib/feeds/client';
import { haversineKm } from '../lib/feeds/normalize';
import { copyText } from '../lib/platform';
import { useStore } from '../lib/store';
import { go, href, type Route } from '../router';
import { Back, Photo, Pill, Section, Icon, hasPhoto, timeAgo } from '../components';
import { L, t, getLang, islandLabel, placeTypeLabel, placeTypeOne, placeTypeAdvice, hazardTypeLabel } from '../i18n';
import type { Habitat, Hazard, Place, Species } from '../types';

const TYPES = ['national_park', 'volcano', 'mountain', 'lake', 'waterfall', 'karst_cave', 'crater', 'coast_island', 'wetland', 'savanna'];
const ISLANDS = ['SUM', 'JAW', 'KAL', 'SUL', 'NT', 'MAL', 'PAP'];
const placeName = (p: Place) => (getLang() === 'id' ? p.names.id : p.names.en);

/** Species whose habitat tags overlap the place's and that occur on its island (or are widespread). */
export function speciesFor(all: Iterable<Species>, habitats: string[], island?: string) {
  const hs = new Set(habitats);
  return [...all].filter((s) => s.habitats?.some((h) => hs.has(h)) && (!island || !s.islands?.length || s.islands.includes(island as never)));
}

function SpeciesStrip({ list }: { list: Species[] }) {
  const [all, setAll] = useState(false);
  const lang = getLang();
  // Most useful first: dangerous, then good famine food, then the rest.
  const rank = (s: Species) => (s.status === 'deadly' ? 0 : s.status === 'toxic' ? 1 : s.famine >= 3 ? 2 : 3);
  const sorted = [...list].sort((a, b) => rank(a) - rank(b) || b.famine - a.famine);
  const shown = all ? sorted : sorted.slice(0, 12);
  if (!list.length) return null;
  return (
    <Section title={`${t('speciesHere')} (${list.length})`}>
      <ul className="list">
        {shown.map((s) => (
          <li key={s.id}>
            <a className={`row c-${s.status}`} href={href('s/' + s.id)}>
              <span className="bar" />
              <span><span className="t">{lang === 'id' ? s.names.id : s.names.en}</span><span className="s"><i>{s.sci}</i></span></span>
              <Pill status={s.status} />
            </a>
          </li>
        ))}
      </ul>
      {!all && sorted.length > shown.length && <button className="btn ghost" onClick={() => setAll(true)}>{t('showAll')} ({sorted.length})</button>}
    </Section>
  );
}

export function NatureList({ route }: { route: Route }) {
  const d = useStore(data);
  const f = useStore(feed);
  const qp = route.query;
  const type = qp.get('pt') || '';
  const isl = qp.get('isl') || '';
  const near = qp.get('near') === '1';
  const pos = f.position;
  const set = (patch: Record<string, string>) => go('index', { tab: 'nature', pt: type, isl, near: near ? '1' : '', ...patch }, true);

  const places = useMemo(() => {
    const list = [...d.places.values()].filter((p) => (!type || p.type === type) && (!isl || p.island === isl));
    const dist = (p: Place) => (pos ? haversineKm(pos.lat, pos.lon, p.lat, p.lon) : 0);
    return list
      .map((p) => ({ p, km: pos ? dist(p) : undefined }))
      .sort((a, b) => (near && pos ? a.km! - b.km! : placeName(a.p).localeCompare(placeName(b.p))));
  }, [d, type, isl, near, pos?.lat, pos?.lon]);

  return (
    <>
      <h2 className="sub">{t('landscapes')}</h2>
      <div className="hscroll">
        {[...d.habitats.values()].map((h) => (
          <a key={h.key} className="hcard" href={href('h/' + h.key)}>
            {hasPhoto(h.key) ? <Photo id={h.key} alt="" variant="thumb" /> : <span className="thumb ph"><Icon.mountain /></span>}
            <span>{L(h.names)}</span>
          </a>
        ))}
      </div>

      <h2 className="sub">{t('places')}</h2>
      <div className="chips scroll">
        <button className="chip" aria-pressed={!type} onClick={() => set({ pt: '' })}>{t('all')}</button>
        {TYPES.map((ty) => <button key={ty} className="chip" aria-pressed={type === ty} onClick={() => set({ pt: type === ty ? '' : ty })}>{L(placeTypeLabel[ty])}</button>)}
      </div>
      <div className="chips scroll">
        <button className="chip" aria-pressed={!isl} onClick={() => set({ isl: '' })}>{t('allIslands')}</button>
        {ISLANDS.map((i) => <button key={i} className="chip" aria-pressed={isl === i} onClick={() => set({ isl: isl === i ? '' : i })}>{L(islandLabel[i])}</button>)}
        <button className="chip" aria-pressed={near} onClick={() => set({ near: near ? '' : '1' })}>{t('nearMe')}</button>
      </div>
      {near && !pos && <p className="small muted">{t('needFix')}</p>}
      <p className="count" aria-live="polite">{places.length} {t('results')}</p>
      <ul className="list">
        {places.map(({ p, km }) => (
          <li key={p.id}>
            <a className="row place" href={href('p/' + p.id)}>
              {hasPhoto(p.id) ? <Photo id={p.id} alt="" variant="thumb" /> : <span className="thumb ph"><Icon.mountain /></span>}
              <span>
                <span className="t">{placeName(p)}</span>
                <span className="s">{L(placeTypeOne[p.type])} · {p.province}</span>
              </span>
              {km !== undefined && <span className="small muted nowrap">{Math.round(km)} km</span>}
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

export function PlaceView({ id }: { id: string }) {
  const d = useStore(data);
  const f = useStore(feed);
  const p = d.places.get(id);
  if (!p) return <><Back to="index?tab=nature" /><p>{t('noResults')}</p></>;
  const name = placeName(p);
  const other = getLang() === 'id' ? p.names.en : p.names.id;
  const parent = p.parent ? d.places.get(p.parent) : undefined;
  const children = [...d.places.values()].filter((c) => c.parent === p.id);
  const habs = p.habitats.map((h) => d.habitats.get(h)).filter(Boolean) as Habitat[];
  const hz = (p.hazards || []).map((k) => d.hazards.get(k)).filter(Boolean) as Hazard[];
  const here = speciesFor(d.species.values(), p.habitats, p.island);
  const events = f.events.filter((e) => e.lat != null && e.lon != null).map((e) => ({ e, km: haversineKm(p.lat, p.lon, e.lat!, e.lon!) })).filter((x) => x.km <= 150).sort((a, b) => +new Date(b.e.time) - +new Date(a.e.time)).slice(0, 5);
  const coords = `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`;
  return (
    <article>
      <Back to="index?tab=nature" />
      <Photo id={p.id} alt={name} />
      <h1>{name}</h1>
      <p className="muted" style={{ margin: '6px 0 0' }}>{other !== name ? other + ' · ' : ''}{L(placeTypeOne[p.type])} · {p.province}</p>
      {p.elev && <p className="small muted">{t('elevation')}: {p.elev.toLocaleString()} m</p>}
      <p>{L(p.summary)}</p>
      {p.dangers && <div className="card warn"><p>{L(p.dangers)}</p></div>}
      <div className="card"><p className="small">{L(placeTypeAdvice[p.type])}</p></div>
      <div className="btns">
        <a className="btn ghost" href={`geo:${p.lat},${p.lon}?q=${p.lat},${p.lon}(${encodeURIComponent(name)})`}>{t('openMap')}</a>
        <button className="btn ghost" onClick={() => copyText(coords)}>{t('copyCoords')}</button>
      </div>
      <p className="small muted">{coords}</p>

      {parent && <p className="small">{t('partOf')}: <a href={href('p/' + parent.id)}>{placeName(parent)}</a></p>}
      {children.length > 0 && <p className="small">{t('inside')}: {children.map((c, i) => <span key={c.id}>{i ? ', ' : ''}<a href={href('p/' + c.id)}>{placeName(c)}</a></span>)}</p>}

      <Section title={t('nearbyEvents')}>
        {events.length ? (
          <ul className="list">{events.map(({ e, km }) => <li key={e.id}><div className="row"><span><span className="t">{L(hazardTypeLabel[e.type]) || e.type} — {e.title}</span><span className="s">{Math.round(km)} km · {timeAgo(e.time)} · {e.source}</span></span></div></li>)}</ul>
        ) : <p className="small muted">{t('noNearby')}</p>}
      </Section>

      {hz.length > 0 && (
        <Section title={t('dangers')}>
          {hz.map((h) => <details key={h.key} className="hz"><summary><span>{L(h.name)}</span></summary><div className="body"><p>{L(h.symptoms)}</p><h3>{t('firstAid')}</h3><ol className="prose">{L(h.firstAid).map((s, j) => <li key={j}>{s}</li>)}</ol></div></details>)}
        </Section>
      )}

      <Section title={t('landscapes')}>
        {habs.map((h) => <a key={h.key} className="card link" href={href('h/' + h.key)}><b>{L(h.names)}</b><br /><span className="small muted">{L(h.summary)}</span></a>)}
      </Section>
      <SpeciesStrip list={here} />
      <p className="foot">{t('disclaimer')}</p>
    </article>
  );
}

export function HabitatView({ id }: { id: string }) {
  const d = useStore(data);
  const h = d.habitats.get(id);
  if (!h) return <><Back to="index?tab=nature" /><p>{t('noResults')}</p></>;
  const here = speciesFor(d.species.values(), [h.key]);
  const places = [...d.places.values()].filter((p) => p.habitats.includes(h.key));
  return (
    <article>
      <Back to="index?tab=nature" />
      <Photo id={h.key} alt={L(h.names)} />
      <h1>{L(h.names)}</h1>
      <p>{L(h.summary)}</p>
      <Section title={t('water')}><p>{L(h.water)}</p></Section>
      <Section title={t('food')}><p>{L(h.food)}</p></Section>
      <Section title={t('dangers')}><div className="card warn"><p>{L(h.dangers)}</p></div></Section>
      <Section title={t('shelterT')}><p>{L(h.shelter)}</p></Section>
      <SpeciesStrip list={here} />
      {places.length > 0 && (
        <Section title={`${t('places')} (${places.length})`}>
          <p className="small">{places.map((p, i) => <span key={p.id}>{i ? ', ' : ''}<a href={href('p/' + p.id)}>{placeName(p)}</a></span>)}</p>
        </Section>
      )}
    </article>
  );
}

/** Small chips on a species page: islands it occurs on and landscapes it lives in. */
export function WhereChips({ s }: { s: Species }) {
  const d = useStore(data);
  if (!s.islands?.length && !s.habitats?.length) return null;
  return (
    <Section title={t('foundIn')}>
      <div className="chips">
        {(s.islands || []).map((i) => <span key={i} className="chip static">{L(islandLabel[i])}</span>)}
        {(s.habitats || []).map((k) => d.habitats.get(k)).filter(Boolean).map((h) => <a key={h!.key} className="chip" href={href('h/' + h!.key)}>{L(h!.names)}</a>)}
      </div>
    </Section>
  );
}

