import { useMemo, useState } from 'react';
import { data } from '../lib/data';
import { useStore } from '../lib/store';
import { go, href } from '../router';
import { Back } from '../components';
import { t, getLang, L } from '../i18n';
import { Kawan, kawanName } from '../game/Kawan';
import { befriendSet, dailySet, type Question } from '../game/quiz';
import { answer, befriend, completeDaily, BADGES, type Reward } from '../game/state';

export default function Quiz({ mode, id }: { mode: 'daily' | 'k'; id?: string }) {
  const d = useStore(data);
  const lang = getLang();
  const sp = id ? d.species.get(id) : undefined;
  const [seed, setSeed] = useState(0);
  const qs: Question[] = useMemo(() => (mode === 'daily' ? dailySet() : sp ? befriendSet(sp) : []), [mode, id, seed]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [xp, setXp] = useState(0);
  const [events, setEvents] = useState<string[]>([]);
  const [done, setDone] = useState<null | { win: boolean }>(null);

  if (!qs.length) return <><Back /><p>{t('noResults')}</p></>;
  const q = qs[i];

  const note = (r: Reward) => {
    const ev: string[] = [];
    if (r.hatched) { const h = d.species.get(r.hatched); if (h) ev.push(`${t('hatchedMsg')} ${lang === 'id' ? h.names.id : h.names.en}`); }
    if (r.evolvedTo && q.speciesId) { const s = d.species.get(q.speciesId); if (s) ev.push(`${kawanName(s, r.evolvedTo, lang)} ${t('evolved')}`); }
    for (const b of r.badges || []) ev.push(`${t('badgeEarned')} ${lang === 'id' ? BADGES[b].id : BADGES[b].en}`);
    if (ev.length) setEvents((e) => [...e, ...ev]);
    setXp((x) => x + r.xp);
  };

  const choose = async (k: number) => {
    if (picked !== null) return;
    setPicked(k);
    const ok = k === q.answer;
    setResults((r) => [...r, ok]);
    note(await answer(ok, q.speciesId));
  };

  const nextQ = async () => {
    if (i < qs.length - 1) { setI(i + 1); setPicked(null); return; }
    const all = [...results];
    if (mode === 'daily') { note(await completeDaily()); setDone({ win: true }); }
    else { const win = all.every(Boolean); if (win && sp) note(await befriend(sp.id)); setDone({ win }); }
  };

  const retry = () => { setSeed(seed + 1); setI(0); setPicked(null); setResults([]); setDone(null); setEvents([]); setXp(0); };

  if (done) {
    const score = results.filter(Boolean).length;
    return (
      <div className="quiz">
        <div className="reveal">
          {sp ? <Kawan sp={sp} stage={done.win ? 1 : 0} size={220} /> : <div style={{ font: '600 64px Fredoka', color: 'var(--brand)', margin: '30px 0 10px' }}>{score}/{qs.length}</div>}
        </div>
        <h1 style={{ textAlign: 'center' }}>{mode === 'k' ? (done.win ? t('newFriend') : t('tryAgain')) : t('dailyDone')}</h1>
        <p style={{ textAlign: 'center' }} className="muted">{mode === 'k' && !done.win ? t('ranAway') : `${score}/${qs.length} ${t('score')} — +${xp} ${t('xpGained')}`}</p>
        {events.map((e, k) => <div key={k} className="explain" style={{ textAlign: 'center' }}>{e}</div>)}
        <div className="btns" style={{ justifyContent: 'center', marginTop: 20 }}>
          {mode === 'k' && !done.win && <button className="btn" onClick={retry}>{t('tryAgain')}</button>}
          {mode === 'k' && sp && <a className="btn ghost" href={href('s/' + sp.id)}>{t('viewEntry')}</a>}
          <button className={mode === 'k' && !done.win ? 'btn ghost' : 'btn'} onClick={() => go('')}>{t('backToday')}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="quiz">
      <Back />
      {sp && <div className="kawan-hero"><Kawan sp={sp} stage={1} size={110} /></div>}
      <div className="qdots" aria-label={`${i + 1}/${qs.length}`}>
        {qs.map((_, k) => <i key={k} className={k < results.length ? (results[k] ? 'ok' : 'bad') : k === i ? 'cur' : ''} />)}
      </div>
      <div className="qprompt">{q.prompt}</div>
      {q.detail && <div className="qdetail">{q.detail}</div>}
      <div className="opts" role="group">
        {q.options.map((o, k) => (
          <button key={k} className={`opt ${picked !== null && k === q.answer ? 'right' : ''} ${picked === k && k !== q.answer ? 'wrong' : ''}`} disabled={picked !== null} onClick={() => choose(k)}>{o}</button>
        ))}
      </div>
      {picked !== null && (
        <>
          <div className="explain" aria-live="polite"><b>{picked === q.answer ? t('correct') : t('wrong')}</b> {q.explain}</div>
          <div className="btns" style={{ marginTop: 14 }}>
            <button className="btn cta" onClick={nextQ}>{i < qs.length - 1 ? t('next') : t('finish')}</button>
            {q.guideId && <a className="btn ghost" href={href('g/' + q.guideId)}>{t('readGuide')}</a>}
          </div>
        </>
      )}
      <p className="small muted" style={{ marginTop: 'auto', paddingTop: 20 }}>{L({ en: 'Questions come from the offline database.', id: 'Soal diambil dari basis data offline.' })}</p>
    </div>
  );
}
