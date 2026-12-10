import { useMemo, useState, useEffect } from 'react';
import { data } from '../lib/data';
import { search, norm } from '../lib/search';
import { useStore } from '../lib/store';
import { go, href, type Route } from '../router';
import { Icon, Pill, Famine, Photo, hasPhoto, statusOrder, subOrder } from '../components';
import { NatureList } from './Nature';
import { searchOrchids, OrchidRowLink } from './Orchids';
import { L, t, groupLabel, statusShort, getLang, islandLabel, placeTypeOne } from '../i18n';
import type { Species, Substance, Place } from '../types';
import { GuideList } from './Guides';

export default function IndexPage({ route }: { route: Route }) {
  const d = useStore(data);
  const qp = route.query;
  const [q, setQ] = useState(qp.get('q') || '');
  useEffect(() => setQ(qp.get('q') || ''), [qp.get('q')]);
  const tab = (['subs', 'guides', 'nature'] as const).find((x) => x === qp.get('tab')) || 'living';
  const st = new Set((qp.get('st') || '').split(',').filter(Boolean));
  const k = qp.get('k') || '';
  const reg = qp.get('reg') || '';
  const isl = qp.get('isl') || '';
  const sort = qp.get('sort') || 'az';
  const lang = getLang();

  const set = (patch: Record<string, string | undefined>) => {
    const next: Record<string, string | undefined> = { q: q || undefined, tab, st: [...st].join(','), k, reg, isl, sort, ...patch };
    go('index', next, true);
  };
  const toggleSt = (s: string) => { const n = new Set(st); n.has(s) ? n.delete(s) : n.add(s); set({ st: [...n].join(',') }); };

  const orchidHits = useMemo(() => searchOrchids(d.pack?.orchids, q), [d, q]);
  const items = useMemo(() => {
    type Item = { kind: 'species'; item: Species } | { kind: 'substance'; item: Substance } | { kind: 'place'; item: Place };
    if (q.trim()) {
      const nq = norm(q);
      const placeHits = [...d.places.values()].filter((p) => norm(p.names.id + ' ' + p.names.en + ' ' + p.province).includes(nq)).map((item) => ({ kind: 'place' as const, item }));
      return [...placeHits, ...search(q).map((h) => ({ kind: h.kind, item: h.item }))] as Item[];
    }
    if (tab === 'subs') {
      return [...d.substances.values()]
        .filter((s) => !st.size || st.has(s.status))
        .sort((a, b) => subOrder.indexOf(b.status) - subOrder.indexOf(a.status) || L(a.names).localeCompare(L(b.names)))
        .map((item) => ({ kind: 'substance' as const, item }));
    }
    const name = (s: Species) => norm(lang === 'id' ? s.names.id : s.names.en);
    return [...d.species.values()]
      .filter((s) => (!st.size || st.has(s.status)) && (!k || s.kingdom === k) && (!reg || s.regions.includes(reg)) && (!isl || !!s.islands?.includes(isl as never)))
      .sort((a, b) => (sort === 'famine' ? b.famine - a.famine : 0) || name(a).localeCompare(name(b)))
      .map((item) => ({ kind: 'species' as const, item }));
  }, [d, q, tab, qp.toString(), lang]);

  return (
    <>
      <div className="sticky">
        <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); set({ q: q || undefined }); (document.activeElement as HTMLElement)?.blur(); }}>
          <Icon.search />
          <label className="sr" htmlFor="idx-q">{t('heroQ')}</label>
          <input id="idx-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPh')} autoComplete="off" enterKeyHint="search" />
        </form>
      </div>

      {!q.trim() && (
        <>
          <div className="seg" role="group">
            <button aria-pressed={tab === 'living'} onClick={() => set({ tab: 'living', st: '' })}>{t('living')}</button>
            <button aria-pressed={tab === 'subs'} onClick={() => set({ tab: 'subs', st: '' })}>{t('substances')}</button>
            <button aria-pressed={tab === 'guides'} onClick={() => set({ tab: 'guides', st: '' })}>{t('guides')}</button>
            <button aria-pressed={tab === 'nature'} onClick={() => set({ tab: 'nature', st: '' })}>{t('nature')}</button>
          </div>
          {tab === 'guides' && <GuideList embedded />}
          {(tab === 'living' || tab === 'nature') && d.pack?.orchids && (
            <a className="card link orchid-card" href={href('orchids')}>
              <b>{t('orchids')}</b><br />
              <span className="small muted">{d.pack.orchids.counts.total.toLocaleString()} {t('orchidsCard')}</span>
            </a>
          )}
          {tab === 'nature' && <NatureList route={route} />}
          {tab !== 'guides' && tab !== 'nature' && <div className="chips" role="group" aria-label="status">
            {(tab === 'subs' ? subOrder : statusOrder).map((s) => (
              <button key={s} className={`chip c-${s}`} aria-pressed={st.has(s)} onClick={() => toggleSt(s)}><span className="dot" />{L(statusShort[s])}</button>
            ))}
          </div>}
          {tab === 'living' && (
            <div className="chips">
              {[['', t('all')], ['plant', t('plants')], ['fungus', t('fungi')], ['animal', t('animals')]].map(([v, lbl]) => (
                <button key={v} className="chip" aria-pressed={k === v} onClick={() => set({ k: v })}>{lbl}</button>
              ))}
              <button className="chip" aria-pressed={reg === 'ID'} onClick={() => set({ reg: reg === 'ID' ? '' : 'ID' })}>{t('regionID')}</button>
              <button className="chip" aria-pressed={sort === 'famine'} onClick={() => set({ sort: sort === 'famine' ? 'az' : 'famine' })}>{t('sortFamine')}</button>
            </div>
          )}
          {tab === 'living' && (
            <div className="chips scroll" role="group" aria-label={t('foundIn')}>
              {['SUM', 'JAW', 'KAL', 'SUL', 'NT', 'MAL', 'PAP'].map((i) => <button key={i} className="chip" aria-pressed={isl === i} onClick={() => set({ isl: isl === i ? '' : i })}>{L(islandLabel[i])}</button>)}
            </div>
          )}
        </>
      )}

      {(!['guides', 'nature'].includes(tab) || q.trim()) && <p className="count" aria-live="polite">{items.length} {t('results')}</p>}
      {!items.length && !orchidHits.length && (!['guides', 'nature'].includes(tab) || q.trim()) && <p className="muted">{t('noResults')}</p>}
      <ul className="list" hidden={['guides', 'nature'].includes(tab) && !q.trim()}>
        {items.map((h) =>
          h.kind === 'species' ? (
            <li key={'s' + h.item.id}>
              <a className={`row c-${h.item.status}${hasPhoto(h.item.id) ? ' with-thumb' : ''}`} href={href('s/' + h.item.id)}>
                <span className="bar" />
                {hasPhoto(h.item.id) && <Photo id={h.item.id} alt="" variant="thumb" />}
                <span>
                  <span className="t">{lang === 'id' ? h.item.names.id : h.item.names.en}</span>
                  <span className="s"><i>{h.item.sci}</i> — {L(groupLabel[h.item.group])}</span>
                </span>
                <span style={{ textAlign: 'right' }}>
                  <Pill status={h.item.status} />
                  {h.item.famine > 0 && <div style={{ marginTop: 6 }}><Famine value={h.item.famine} /></div>}
                </span>
              </a>
            </li>
          ) : h.kind === 'place' ? (
            <li key={'p' + h.item.id}>
              <a className="row place" href={href('p/' + h.item.id)}>
                {hasPhoto(h.item.id) ? <Photo id={h.item.id} alt="" variant="thumb" /> : <span className="thumb ph"><Icon.mountain /></span>}
                <span><span className="t">{lang === 'id' ? h.item.names.id : h.item.names.en}</span><span className="s">{L(placeTypeOne[h.item.type])} · {h.item.province}</span></span>
              </a>
            </li>
          ) : (
            <li key={'x' + h.item.id}>
              <a className={`row c-${h.item.status}`} href={href('x/' + h.item.id)}>
                <span className="bar" />
                <span>
                  <span className="t">{L(h.item.names)}</span>
                  <span className="s">{t('substances')}</span>
                </span>
                <Pill status={h.item.status} />
              </a>
            </li>
          ),
        )}
      </ul>
      {orchidHits.length > 0 && d.pack?.orchids && (
        <>
          <h2 className="sub">{t('orchidsShort')} ({orchidHits.length}{orchidHits.length >= 15 ? '+' : ''})</h2>
          <ul className="list">{orchidHits.map((r) => <li key={r[0]}><OrchidRowLink set={d.pack!.orchids!} r={r} /></li>)}</ul>
          {orchidHits.length >= 15 && <a className="btn ghost" href={href('orchids', { q })}>{t('showAll')}</a>}
        </>
      )}
    </>
  );
}
