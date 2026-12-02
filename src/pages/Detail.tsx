import { useEffect, useRef, useState } from 'react';
import { data } from '../lib/data';
import { useStore } from '../lib/store';
import { noteGet, notePut, outboxAdd } from '../lib/db';
import { syncOutbox } from '../lib/sync';
import { feed } from '../lib/feeds/client';
import { href } from '../router';
import { Back, Famine, Photo, Pill, Section, Verdict, subOrder } from '../components';
import { WhereChips } from './Nature';
import { L, t, partLabel, groupLabel, getLang } from '../i18n';
import type { Hazard, Species, Substance } from '../types';
import { Kawan, kawanName } from '../game/Kawan';
import { readSpecies, stageOf, useGame } from '../game/state';

function HazardCards({ keys }: { keys: string[] }) {
  const d = useStore(data);
  const list = keys.map((k) => d.hazards.get(k)).filter(Boolean) as Hazard[];
  if (!list.length) return null;
  return (
    <Section title={t('dangers')}>
      {list.map((h, i) => (
        <details key={h.key} className="hz" open={i === 0 && (h.severity === 'deadly' || h.severity === 'toxic')}>
          <summary><span>{L(h.name)}</span></summary>
          <div className="body">
            <dl className="kv"><dt>{t('onset')}</dt><dd>{L(h.onset)}</dd></dl>
            <dl className="kv"><dt>{t('symptoms')}</dt><dd>{L(h.symptoms)}</dd></dl>
            <h3>{t('firstAid')}</h3>
            <ol className="prose">{L(h.firstAid).map((s, j) => <li key={j}>{s}</li>)}</ol>
          </div>
        </details>
      ))}
    </Section>
  );
}

function Sources({ keys }: { keys: string[] }) {
  const d = useStore(data);
  const list = keys.map((k) => d.sources.get(k)).filter(Boolean);
  if (!list.length) return null;
  return (
    <Section title={t('sources')}>
      <ul className="srcs">{list.map((s) => <li key={s!.key}>{s!.url ? <a href={s!.url} target="_blank" rel="noreferrer">{s!.title}</a> : s!.title}</li>)}</ul>
    </Section>
  );
}

function Notes({ refId }: { refId: string }) {
  const [text, setText] = useState('');
  const [state, setState] = useState('');
  const [fix, setFix] = useState('');
  const timer = useRef<number>();
  useEffect(() => { noteGet(refId).then((n) => setText(n?.text || '')); }, [refId]);
  const onChange = (v: string) => {
    setText(v); setState('');
    clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => { await notePut({ id: refId, text: v, updatedAt: new Date().toISOString() }); setState(t('saved')); }, 600);
  };
  const queue = async () => {
    if (!fix.trim()) return;
    const pos = feed.get().position;
    await outboxAdd({ kind: 'correction', refId, body: fix.trim(), lat: pos?.lat, lon: pos?.lon, createdAt: new Date().toISOString() });
    setFix(''); setState(t('queued'));
    syncOutbox();
  };
  return (
    <>
      <Section title={t('myNotes')}>
        <textarea aria-label={t('myNotes')} value={text} onChange={(e) => onChange(e.target.value)} placeholder={t('notesPh')} />
        <div className="status-line muted" aria-live="polite">{state}</div>
      </Section>
      <details className="hz">
        <summary><span>{t('reportFix')}</span></summary>
        <div className="body">
          <textarea aria-label={t('reportFix')} value={fix} onChange={(e) => setFix(e.target.value)} placeholder={t('reportPh')} />
          <div className="btns"><button className="btn ghost" onClick={queue}>{t('send')}</button></div>
        </div>
      </details>
    </>
  );
}

export function SpeciesView({ id }: { id: string }) {
  const d = useStore(data);
  const s = d.species.get(id) as Species | undefined;
  const lang = getLang();
  const g = useGame();
  useEffect(() => { if (s) readSpecies(s.id); }, [id]);
  if (!s) return <><Back to="index" /><p>{t('noResults')}</p></>;
  const primary = lang === 'id' ? s.names.id : s.names.en;
  const secondary = lang === 'id' ? s.names.en : s.names.id;
  const looks = s.lookalikes.map((l) => d.species.get(l)).filter(Boolean) as Species[];
  return (
    <article>
      <Back to="index" />
      <Photo id={s.id} alt={primary} />
      <h1>{primary}</h1>
      <p className="muted" style={{ margin: '6px 0 0' }}>{[secondary, ...(s.names.alt || [])].join(', ')}</p>
      <p className="sci" style={{ margin: '2px 0 0' }}>{s.sci} — {L(groupLabel[s.group])}</p>
      <Verdict status={s.status} why={L(s.summary)} />
      {s.protected && <div className="card protected"><b>{t('protectedBadge')}</b><p className="small">{t('protectedNote')}</p></div>}
      <a className="card mini-kawan" href={href('k/' + s.id)}>
        <Kawan sp={s} stage={stageOf(g.creatures[s.id]) || 1} size={72} />
        <span><b>{stageOf(g.creatures[s.id]) ? kawanName(s, stageOf(g.creatures[s.id]), lang) : t('seenNotFriend')}</b><br /><span className="small muted">{stageOf(g.creatures[s.id]) ? t('howGrow') : t('befriendCta')}</span></span>
      </a>
      {s.famine > 0 && <p className="small muted">{t('famineValue')} <Famine value={s.famine} /> {s.famine}/5</p>}

      <Section title={t('parts')}>
        <ul className="parts">
          {Object.entries(s.parts).map(([p, st]) => <li key={p}><span>{L(partLabel[p]) || p}</span><Pill status={st} /></li>)}
        </ul>
      </Section>

      <Section title={t('identify')}><p>{L(s.identify)}</p></Section>
      <WhereChips s={s} />
      {s.prepare && <Section title={t('prepare')}><p>{L(s.prepare)}</p></Section>}
      <HazardCards keys={s.hazards} />

      {looks.length > 0 && (
        <Section title={t('lookalikes')}>
          <ul className="list">
            {looks.map((l) => (
              <li key={l.id}><a className={`row c-${l.status}`} href={href('s/' + l.id)}><span className="bar" /><span><span className="t">{lang === 'id' ? l.names.id : l.names.en}</span><span className="s"><i>{l.sci}</i></span></span><Pill status={l.status} /></a></li>
            ))}
          </ul>
        </Section>
      )}
      <Sources keys={s.sources} />
      <Notes refId={'species:' + s.id} />
      <p className="foot">{t('disclaimer')}</p>
    </article>
  );
}

export function SubstanceView({ id }: { id: string }) {
  const d = useStore(data);
  const s = d.substances.get(id) as Substance | undefined;
  if (!s) return <><Back to="index" /><p>{t('noResults')}</p></>;
  return (
    <article>
      <Back to="index?tab=subs" />
      <h1>{L(s.names)}</h1>
      <Verdict status={s.status} why={L(s.summary)} order={subOrder} />
      <Section title={t('safeUse')}><p>{L(s.use)}</p></Section>
      <HazardCards keys={s.hazards} />
      <Sources keys={s.sources} />
      <Notes refId={'substance:' + s.id} />
    </article>
  );
}
