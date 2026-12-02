import { useState, type ReactNode } from 'react';
import { data } from '../lib/data';
import { feed, withDistance } from '../lib/feeds/client';
import { settings } from '../lib/settings';
import { useStore } from '../lib/store';
import { go, href } from '../router';
import { Icon, timeAgo } from '../components';
import { L, t, getLang, hazardTypeLabel } from '../i18n';
import { useOnline } from '../hooks';
import { Kawan } from '../game/Kawan';
import { dayKey, levelOf, speciesOfDay, stageOf, useCrisis, useGame, setCrisisManual } from '../game/state';

const guideFor: Record<string, string> = { earthquake: 'earthquake', tsunami: 'tsunami', volcano: 'volcano', flood: 'flood', landslide: 'landslide', cyclone: 'extreme-weather', wildfire: 'wildfire-haze', drought: 'drought-famine' };

function Egg({ size = 110, progress }: { size?: number; progress: number }) {
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} aria-hidden>
      <ellipse cx="100" cy="182" rx="40" ry="6" fill="#000" opacity=".1" />
      <path d="M100 30 C140 30 160 100 156 132 C152 164 128 180 100 180 C72 180 48 164 44 132 C40 100 60 30 100 30Z" fill="var(--brand-soft)" stroke="var(--brand)" strokeWidth="4" />
      <g fill="none" stroke="var(--brand)" strokeWidth="2.5" opacity=".6">
        <ellipse cx="100" cy="92" rx="5" ry="7" /><ellipse cx="100" cy="114" rx="5" ry="7" /><ellipse cx="89" cy="103" rx="7" ry="5" /><ellipse cx="111" cy="103" rx="7" ry="5" />
      </g>
      {progress > 0.5 && <path d="M70 140 l12 -10 l10 12 l12 -12 l10 10 l14 -8" stroke="var(--brand)" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

function Ring({ parts, children }: { parts: boolean[]; children: ReactNode }) {
  const r = 46, c = 2 * Math.PI * r, gap = 6, seg = c / 3 - gap;
  return (
    <div className="ringwrap">
      <svg className="ring" viewBox="0 0 100 100" aria-hidden>
        {parts.map((done, i) => (
          <circle key={i} cx="50" cy="50" r={r} fill="none" strokeWidth="6.5" strokeLinecap="round"
            stroke={done ? 'var(--brand)' : 'var(--surface-2)'} strokeDasharray={`${seg} ${c - seg}`} strokeDashoffset={-i * (c / 3) - gap / 2} />
        ))}
      </svg>
      {children}
    </div>
  );
}

export default function Today() {
  const d = useStore(data);
  const f = useStore(feed);
  const s = useStore(settings);
  const g = useGame();
  const crisis = useCrisis();
  const online = useOnline();
  const [q, setQ] = useState('');
  const lang = getLang();
  const today = g.days[dayKey()] || { xp: 0 };
  const lv = levelOf(g.xp);
  const comp = g.companion ? d.species.get(g.companion) : undefined;
  const sod = speciesOfDay([...d.species.values()]);
  const tip = [...d.guides.values()][new Date().getDate() % d.guides.size];
  const nearby = withDistance(f.events, f.position, s.radiusKm, s.region).filter((e) => e.type !== 'weather' && (f.position ? e.isLocal : e.source === 'BMKG'))[0];
  const nextEgg = [...g.eggs].sort((a, b) => b.progress / b.goal - a.progress / a.goal)[0];

  const week = Array.from({ length: 7 }, (_, i) => { const dt = new Date(); dt.setDate(dt.getDate() - 6 + i); return dt; });
  const dayFmt = new Intl.DateTimeFormat(lang, { weekday: 'narrow' });

  return (
    <>
      <div className="greet">
        <span className="hello">{t('hello')}</span>
        <span className="spacer" />
        <a className="lvchip" href="#/kawan">{t('lv')} {lv.level}</a>
        <a className="iconbtn" href="#/settings" aria-label={t('settings')}><Icon.gear /></a>
      </div>
      {!online && <p className="small muted" style={{ margin: 0 }}>{t('offline')}</p>}
      {import.meta.env.MODE === 'demo' && <div className="notice c-caution">{t('demoNote')}</div>}

      {crisis.on ? (
        <section className="crisis" aria-live="assertive">
          <h2>{t('crisisTitle')}</h2>
          <p>{crisis.event ? `${L(hazardTypeLabel[crisis.event.type])} — ${crisis.event.title}` : t('crisisBody')}</p>
          {crisis.event && <p>{t('crisisBody')}</p>}
          <div className="btns">
            <a className="btn" href={href('g/' + (crisis.event ? guideFor[crisis.event.type] || 'priorities' : 'priorities'))}>{t('whatToDo')}</a>
            <a className="btn ghost" href="#/sos">SOS</a>
            {crisis.manual && <button className="btn ghost" onClick={() => setCrisisManual(false)}>{t('crisisOff')}</button>}
          </div>
        </section>
      ) : (
        <>
          <div className="week" aria-label="7 days">
            {week.map((dt) => {
              const k = dayKey(dt); const done = g.days[k]?.quiz; const isToday = k === dayKey();
              return <div key={k} className={`d ${done ? 'done' : ''} ${isToday ? 'today' : ''}`}><span>{dayFmt.format(dt)}</span><b>{dt.getDate()}</b></div>;
            })}
          </div>

          <Ring parts={[!!today.quiz, !!today.learn, !!today.move]}>
            <a className="inside" href={comp ? href('k/' + comp.id) : '#/kawan'} aria-label={comp ? (lang === 'id' ? comp.names.id : comp.names.en) : t('noCompanion')}>
              {comp ? <Kawan sp={comp} stage={stageOf(g.creatures[comp.id]) || 1} size={180} /> : <Egg size={150} progress={nextEgg ? nextEgg.progress / nextEgg.goal : 0} />}
            </a>
          </Ring>
          <p className="streak">{g.streak > 0 ? `${g.streak} ${t('streakDays')}` : t('streakStart')}{!comp && <small>{t('noCompanion')}</small>}</p>

          <div className="tasks">
            <a className={`task ${today.quiz ? 'done' : ''}`} href="#/quiz/daily"><i>{today.quiz ? '✓' : ''}</i>{t('taskQuiz')}</a>
            <a className={`task ${today.learn ? 'done' : ''}`} href={href('k/' + sod.id)}><i>{today.learn ? '✓' : ''}</i>{t('taskLearn')}</a>
            <a className={`task ${today.move ? 'done' : ''}`} href="#/walk"><i>{today.move ? '✓' : ''}</i>{t('taskMove')}</a>
          </div>
          {today.quiz
            ? <p className="muted" style={{ textAlign: 'center' }}>{t('dailyDone')}</p>
            : <button className="btn cta" onClick={() => go('quiz/daily')}>{t('dailyStart')}</button>}
        </>
      )}

      <div className="hscroll" style={{ marginTop: 20 }}>
        {nearby && (
          <a className={`card story sev-${nearby.severity}`} href="#/alerts" style={{ borderLeft: '6px solid var(--c)' }}>
            <span className="lbl">{t('nearby')} — {timeAgo(nearby.time)}</span>
            <span className="ttl">{nearby.tsunami ? t('tsunamiPotential') + ': ' : ''}{nearby.title}</span>
            {nearby.distanceKm !== undefined && <span className="small muted">{Math.round(nearby.distanceKm)} {t('kmAway')}</span>}
          </a>
        )}
        <a className="card story" href={href('k/' + sod.id)}>
          <span className="lbl">{t('speciesOfDay')}</span>
          <span className="ttl">{lang === 'id' ? sod.names.id : sod.names.en}</span>
          <span className="art"><Kawan sp={sod} stage={stageOf(g.creatures[sod.id]) || (g.creatures[sod.id]?.seen ? 1 : 0)} size={84} /></span>
        </a>
        <a className="card story" href={href('g/' + tip.id)}>
          <span className="lbl">{t('tipOfDay')}</span>
          <span className="ttl">{L(tip.title)}</span>
          <span className="small muted">{L(tip.steps)[0].slice(0, 110)}…</span>
        </a>
        {nextEgg && (
          <a className="card story" href={nextEgg.kind === 'walk' ? '#/walk' : '#/quiz/daily'}>
            <span className="lbl">{t('eggCard')}</span>
            <span className="ttl">{nextEgg.kind === 'walk' ? t('walkEgg') : t('learnEgg')}</span>
            <span className="small muted">{nextEgg.kind === 'walk' ? `${Math.max(0, nextEgg.goal - nextEgg.progress).toFixed(2)} ${t('kmLeft')}` : `${Math.max(0, nextEgg.goal - nextEgg.progress)} ${t('answersLeft')}`}</span>
            <span className="art"><Egg size={70} progress={nextEgg.progress / nextEgg.goal} /></span>
          </a>
        )}
      </div>

      <form className="search" role="search" style={{ marginTop: 18 }} onSubmit={(e) => { e.preventDefault(); go('index', { q }); }}>
        <Icon.search />
        <label className="sr" htmlFor="home-q">{t('heroQ')}</label>
        <input id="home-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('heroQ')} autoComplete="off" enterKeyHint="search" />
      </form>

      {!crisis.on && <p className="small" style={{ textAlign: 'center', marginTop: 18 }}><button className="btn ghost" onClick={() => setCrisisManual(true)}>{t('crisisOn')}</button></p>}
      <footer className="foot"><p>{t('disclaimer')}</p></footer>
    </>
  );
}

export { Egg };
