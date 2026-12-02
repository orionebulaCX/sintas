import { useState } from 'react';
import { feed, refreshFeeds, setPosition, withDistance, type LocalEvent } from '../lib/feeds/client';
import { settings } from '../lib/settings';
import { data } from '../lib/data';
import { useStore } from '../lib/store';
import { getPosition } from '../lib/platform';
import { href } from '../router';
import { timeAgo } from '../components';
import { L, t, hazardTypeLabel } from '../i18n';
import { useOnline } from '../hooks';

const guideFor: Record<string, string> = { earthquake: 'earthquake', tsunami: 'tsunami', volcano: 'volcano', flood: 'flood', landslide: 'landslide', cyclone: 'extreme-weather', weather: 'extreme-weather', wildfire: 'wildfire-haze', drought: 'drought-famine' };

function EventRow({ e }: { e: LocalEvent }) {
  const sev = t('sevs').split('|');
  const g = guideFor[e.type];
  return (
    <li className={`event sev-${e.severity}`}>
      <span className="bar" />
      <div>
        <div className="k">
          <b>{sev[e.severity]}</b><span>{L(hazardTypeLabel[e.type])}</span><span>{timeAgo(e.time)}</span>
          {e.distanceKm !== undefined && <span>{Math.round(e.distanceKm)} {t('kmAway')}</span>}
          <span>{e.source}</span>
        </div>
        <div className="t">{e.tsunami && <span className="tsunami-flag">{t('tsunamiPotential')}</span>} {e.title}</div>
        {e.detail && <div className="d">{e.detail}</div>}
        <div className="links">
          {g && <a href={href('g/' + g)}>{t('whatToDo')}</a>}
          {e.url && <a href={e.url} target="_blank" rel="noreferrer">{t('openSource')}</a>}
        </div>
      </div>
    </li>
  );
}

export default function Alerts() {
  const f = useStore(feed);
  const s = useStore(settings);
  useStore(data);
  const online = useOnline();
  const [scope, setScope] = useState<'local' | 'all'>(f.position ? 'local' : 'all');
  const [msg, setMsg] = useState('');
  const events = withDistance(f.events, f.position, s.radiusKm, s.region);
  const quakes = events.filter((e) => e.type !== 'weather' && (scope === 'all' || e.isLocal));
  const weather = events.filter((e) => e.type === 'weather' && (scope === 'all' || e.isLocal || !s.region));

  const locate = async () => {
    setMsg('…');
    try { await setPosition(await getPosition()); setScope('local'); setMsg(''); } catch (e) { setMsg((e as Error).message === 'denied' ? t('enablePerm') : String((e as Error).message)); }
  };

  return (
    <>
      <h1 style={{ marginTop: 12 }}>{t('alerts')}</h1>
      {import.meta.env.MODE === 'demo' && <div className="notice c-caution">{t('demoNote')}</div>}
      <div className="btns" style={{ marginTop: 14 }}>
        <button className="btn" disabled={f.loading || !online} onClick={() => refreshFeeds()}>{f.loading ? t('refreshing') : t('refresh')}</button>
        <button className="btn ghost" onClick={locate}>{t('locate')}</button>
      </div>
      <p className="small muted" aria-live="polite">
        {f.fetchedAt ? `${t('lastUpdated')} ${timeAgo(f.fetchedAt)}` : t('noFeedYet')}
        {f.position ? '' : ' ' + t('locUnknown')} {msg}
      </p>
      <div className="seg" role="group">
        <button aria-pressed={scope === 'local'} onClick={() => setScope('local')} disabled={!f.position}>{t('localOnly')} ({s.radiusKm} km)</button>
        <button aria-pressed={scope === 'all'} onClick={() => setScope('all')}>{t('everywhere')}</button>
      </div>

      <ul className="list" style={{ marginTop: 8 }}>{quakes.slice(0, 120).map((e) => <EventRow key={e.id} e={e} />)}</ul>
      {!quakes.length && f.events.length > 0 && <p className="muted" style={{ marginTop: 12 }}>{t('noNearby')}</p>}

      {weather.length > 0 && (
        <details className="hz" style={{ marginTop: 24 }}>
          <summary><span>{t('weatherWarn')} ({weather.length})</span></summary>
          <ul className="list">{weather.map((e) => <EventRow key={e.id} e={e} />)}</ul>
        </details>
      )}
      {f.errors.length > 0 && (
        <details className="hz small muted" style={{ marginTop: 20 }}>
          <summary><span>{t('unreachable')} ({f.errors.length})</span></summary>
          <ul className="srcs">{f.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </details>
      )}
      <p className="foot">BMKG · USGS · GDACS · NASA EONET</p>
    </>
  );
}
