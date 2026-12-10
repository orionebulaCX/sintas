// Orchids of Indonesia: a 6,000+ species checklist from Kew's World Checklist of Vascular Plants.
// Text only (no photos), kept compact in the data pack as rows (see OrchidRow).
import { useMemo, useState } from 'react';
import { data } from '../lib/data';
import { useStore } from '../lib/store';
import { go, href, type Route } from '../router';
import { Back, Section } from '../components';
import { L, t, islandLabel } from '../i18n';
import type { OrchidRow, OrchidSet } from '../types';

const ISLANDS = ['SUM', 'JAW', 'KAL', 'SUL', 'NT', 'MAL', 'PAP'];
const LF = ['E', 'T', 'L', 'C', 'M'] as const;
const PAGE = 100;

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const islandsOf = (set: OrchidSet, bits: number) => ISLANDS.filter((i) => bits & set.islandBits[i]);
const isProtected = (set: OrchidSet, r: OrchidRow) => !!(r[5] & set.flagBits.protected);

/** Name search used by the main Explore search too. */
export function searchOrchids(set: OrchidSet | undefined, q: string, limit = 15): OrchidRow[] {
  if (!set || q.trim().length < 3) return [];
  const nq = norm(q.trim());
  const starts: OrchidRow[] = [], contains: OrchidRow[] = [];
  for (const r of set.items) {
    const n = norm(r[0]);
    if (n.startsWith(nq) || n.split(' ')[1]?.startsWith(nq)) starts.push(r);
    else if (n.includes(nq)) contains.push(r);
    if (starts.length >= limit) break;
  }
  return [...starts, ...contains].slice(0, limit);
}

export function OrchidRowLink({ set, r }: { set: OrchidSet; r: OrchidRow }) {
  const isl = islandsOf(set, r[2]).map((i) => L(islandLabel[i])).join(', ');
  return (
    <a className={`row orchid c${r[4]}`} href={href('o/' + encodeURIComponent(r[0]))}>
      <span>
        <span className="t"><i>{r[0]}</i></span>
        <span className="s">{isl}{r[3] ? ' · ' + r[3].split('').map((c) => t(('lf' + c) as never)).join(', ') : ''}</span>
      </span>
      {isProtected(set, r) ? <span className="tag prot">{t('protectedOnly')}</span> : r[4] === 3 ? <span className="tag dim">{t('conf3Short')}</span> : null}
    </a>
  );
}

export function OrchidsPage({ route }: { route: Route }) {
  const d = useStore(data);
  const set = d.pack?.orchids;
  const qp = route.query;
  const q = qp.get('q') || '';
  const conf = qp.get('c') || '';
  const isl = qp.get('isl') || '';
  const lf = qp.get('lf') || '';
  const prot = qp.get('prot') === '1';
  const [shown, setShown] = useState(PAGE);
  // Typing filters at once; the URL (for Back from a species page) is updated on Enter or blur.
  const [qq, setQq] = useState(q);
  const set_ = (patch: Record<string, string>) => { setShown(PAGE); go('orchids', { q: qq, c: conf, isl, lf, prot: prot ? '1' : '', ...patch }, true); };

  const list = useMemo(() => {
    if (!set) return [];
    const nq = norm(qq.trim());
    return set.items.filter((r) =>
      (!nq || norm(r[0] + ' ' + r[1]).includes(nq)) &&
      (!conf || String(r[4]) === conf) &&
      (!isl || !!(r[2] & set.islandBits[isl])) &&
      (!lf || r[3].includes(lf)) &&
      (!prot || isProtected(set, r)));
  }, [set, qq, conf, isl, lf, prot]);

  if (!set) return <><Back to="index" /><p>{t('noResults')}</p></>;
  const c = set.counts;
  return (
    <article>
      <Back to="index" />
      <h1>{t('orchids')}</h1>
      <p className="muted" style={{ marginTop: 6 }}>{c.total.toLocaleString()} {t('results')} · {c.genera} {t('genera')} · Kew WCVP</p>
      <div className="card warn"><p className="small">{t('orchidSafety')}</p></div>

      <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); set_({ q: qq }); (document.activeElement as HTMLElement)?.blur(); }}>
        <input type="search" value={qq} placeholder="Phalaenopsis, Dendrobium, amabilis…" aria-label={t('orchids')} autoComplete="off" enterKeyHint="search"
          onChange={(e) => { setQq(e.target.value); setShown(PAGE); }} onBlur={() => qq !== q && set_({ q: qq })} />
      </form>
      <div className="chips scroll">
        {['', '1', '2', '3'].map((v) => (
          <button key={v} className="chip" aria-pressed={conf === v} onClick={() => set_({ c: v })}>
            {t((v ? 'conf' + v : 'confAll') as never)}{v ? ` (${[c.inIndonesia, c.sideUnknown, c.neighbourOnly][+v - 1].toLocaleString()})` : ''}
          </button>
        ))}
      </div>
      <div className="chips scroll">
        <button className="chip" aria-pressed={!isl} onClick={() => set_({ isl: '' })}>{t('allIslands')}</button>
        {ISLANDS.map((i) => <button key={i} className="chip" aria-pressed={isl === i} onClick={() => set_({ isl: isl === i ? '' : i })}>{L(islandLabel[i])}</button>)}
      </div>
      <div className="chips scroll">
        {LF.map((x) => <button key={x} className="chip" aria-pressed={lf === x} onClick={() => set_({ lf: lf === x ? '' : x })}>{t(('lf' + x) as never)}</button>)}
        <button className="chip" aria-pressed={prot} onClick={() => set_({ prot: prot ? '' : '1' })}>{t('protectedOnly')} ({c.protected})</button>
      </div>

      <p className="count" aria-live="polite">{list.length.toLocaleString()} {t('results')}</p>
      <ul className="list">
        {list.slice(0, shown).map((r) => <li key={r[0]}><OrchidRowLink set={set} r={r} /></li>)}
      </ul>
      {list.length > shown && <button className="btn ghost" onClick={() => setShown(shown + PAGE)}>{t('showMore')} ({(list.length - shown).toLocaleString()})</button>}
      <p className="foot">{set.source}. {t('orchidFoot')}</p>
    </article>
  );
}

export function OrchidView({ name }: { name: string }) {
  const d = useStore(data);
  const set = d.pack?.orchids;
  const r = set?.items.find((x) => x[0] === name);
  if (!set || !r) return <><Back to="orchids" /><p>{t('noResults')}</p></>;
  const [n, authors, bits, lf, conf, flags, ipni, range] = r;
  const fb = set.flagBits;
  return (
    <article>
      <Back to="orchids" />
      <h1><i>{n}</i></h1>
      <p className="muted" style={{ marginTop: 6 }}>{authors} · Orchidaceae</p>
      {flags & fb.protected ? <div className="card protected"><b>{t('protectedBadge')}</b><p className="small">{t('protectedNote')}</p></div> : null}
      <div className={`card${conf === 3 ? ' warn' : ''}`}><b>{t(('conf' + conf) as never)}</b><p className="small">{t(('conf' + conf + 'Long') as never)}</p></div>

      <Section title={t('foundIn')}>
        <div className="chips">{islandsOf(set, bits).map((i) => <a key={i} className="chip" href={href(`orchids?isl=${i}`)}>{L(islandLabel[i])}</a>)}</div>
        {range && <p className="small">{t('wcvpRange')}: {range}</p>}
        {flags & fb.endemicToRegion ? <p className="small">{t('endemicRegion')}</p> : null}
        {flags & fb.extinct ? <p className="small">{t('extinctNote')}</p> : null}
        {flags & fb.doubtful ? <p className="small">{t('doubtfulNote')}</p> : null}
      </Section>
      {lf && <Section title={t('growth')}><p>{lf.split('').map((c) => t(('lf' + c) as never)).join(', ')}</p></Section>}
      <Section title={t('dangers')}>
        <p className="small">{flags & fb.citesI ? t('citesI') : t('citesII')}</p>
        <p className="small">{t('orchidSafety')}</p>
      </Section>
      <p><a href={href(`orchids?q=${encodeURIComponent(n.split(' ')[0])}`)}>{n.split(' ')[0]} — {t('showAll')}</a></p>
      {ipni && <p><a href={`https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:${ipni}`} target="_blank" rel="noreferrer">{t('openPowo')}</a></p>}
      <p className="foot">{set.source}</p>
    </article>
  );
}
