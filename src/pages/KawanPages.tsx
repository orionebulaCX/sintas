import { useEffect, useState } from 'react';
import { data } from '../lib/data';
import { useStore } from '../lib/store';
import { href } from '../router';
import { Back, Pill } from '../components';
import { L, t, getLang, groupLabel } from '../i18n';
import { Kawan, kawanName, stageName } from '../game/Kawan';
import { BADGES, STAGE_XP, levelOf, levelTitle, logSighting, readSpecies, setCompanion, stageOf, useGame, type Reward } from '../game/state';
import { Egg } from './Today';
import type { Species } from '../types';

function Stars({ n }: { n: number }) {
  return <span className="stars" aria-label={`${n}/3`}>{[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span>;
}

export function Collection() {
  const d = useStore(data);
  const g = useGame();
  const lang = getLang();
  const [flt, setFlt] = useState<'all' | 'friends' | 'new' | 'warn'>('all');
  const all = [...d.species.values()];
  const friends = all.filter((s) => g.creatures[s.id]?.friend).length;
  const lv = levelOf(g.xp);
  const list = all
    .filter((s) => flt === 'all' || (flt === 'friends' ? g.creatures[s.id]?.friend : flt === 'new' ? !g.creatures[s.id]?.friend : s.status === 'toxic' || s.status === 'deadly'))
    .sort((a, b) => (stageOf(g.creatures[b.id]) - stageOf(g.creatures[a.id])) || (+!!g.creatures[b.id]?.seen - +!!g.creatures[a.id]?.seen) || a.names.id.localeCompare(b.names.id));

  return (
    <>
      <h1 style={{ marginTop: 12 }}>{t('kawan')}</h1>
      <section className="card" style={{ marginTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
          <b style={{ fontFamily: 'Fredoka', fontSize: 18 }}>{t('lv')} {lv.level} — {levelTitle(lv.level, lang)}</b>
          <span className="small muted">{g.xp} XP</span>
        </div>
        <div className="bar-xp" style={{ marginTop: 8 }}><span style={{ width: `${Math.min(100, (lv.into / lv.span) * 100)}%` }} /></div>
        <p className="small muted" style={{ margin: '8px 0 0' }}>{friends} / {all.length} {t('friendsCount')} — {g.walkedKm.toFixed(1)} km</p>
      </section>

      <h2>{t('eggs')}</h2>
      <div className="eggs">
        {g.eggs.map((e) => (
          <a key={e.id} className="egg" href={e.kind === 'walk' ? '#/walk' : '#/quiz/daily'} style={{ textDecoration: 'none' }}>
            <Egg size={64} progress={e.progress / e.goal} />
            <b>{e.kind === 'walk' ? `${e.goal} km` : `${e.goal} ✓`}</b>
            <span className="muted">{e.kind === 'walk' ? `${Math.max(0, e.goal - e.progress).toFixed(2)} ${t('kmLeft')}` : `${Math.max(0, e.goal - e.progress)} ${t('answersLeft')}`}</span>
          </a>
        ))}
      </div>

      <div className="chips" style={{ marginTop: 22 }}>
        {(['all', 'friends', 'new', 'warn'] as const).map((k) => (
          <button key={k} className="chip" aria-pressed={flt === k} onClick={() => setFlt(k)}>{t({ all: 'fltAll', friends: 'fltFriends', new: 'fltNew', warn: 'fltWarn' }[k])}</button>
        ))}
      </div>
      <div className="kgrid" style={{ marginTop: 14 }}>
        {list.map((s) => {
          const c = g.creatures[s.id]; const st = stageOf(c); const show = st || (c?.seen ? 1 : 0);
          return (
            <a key={s.id} className={`kcard ${show ? '' : 'unknown'}`} href={href('k/' + s.id)} style={!st && c?.seen ? { opacity: 0.7 } : undefined}>
              <Kawan sp={s} stage={show as 0 | 1} size={92} />
              <span className="nm">{show ? (lang === 'id' ? s.names.id : s.names.en) : '???'}</span>
              {st ? <Stars n={st} /> : <span className="small muted">{c?.seen ? t('fltNew') : L(groupLabel[s.group])}</span>}
            </a>
          );
        })}
      </div>

      <h2>{t('badges')}</h2>
      <div className="badges">
        {Object.entries(BADGES).map(([k, b]) => (
          <div key={k} className={`badge ${g.badges[k] ? '' : 'locked'}`}><b>{lang === 'id' ? b.id : b.en}</b>{L(b.hint)}</div>
        ))}
      </div>
    </>
  );
}

export function KawanDetail({ id }: { id: string }) {
  const d = useStore(data);
  const g = useGame();
  const lang = getLang();
  const sp = d.species.get(id) as Species | undefined;
  const [msg, setMsg] = useState('');
  useEffect(() => { if (sp) readSpecies(sp.id).then((r) => r.evolvedTo && setMsg(`${kawanName(sp, r.evolvedTo, lang)} ${t('evolved')}`)); }, [id]);
  if (!sp) return <><Back to="kawan" /><p>{t('noResults')}</p></>;
  const c = g.creatures[sp.id]; const st = stageOf(c);
  const shownStage = st || 1;
  const nextXp = st === 1 ? STAGE_XP[2] : st === 2 ? STAGE_XP[3] : 0;
  const prevXp = st === 2 ? STAGE_XP[2] : 0;
  const onLog = async () => {
    const r: Reward = await logSighting(sp.id);
    setMsg(`${t('logged')} +${r.xp} XP${r.evolvedTo ? ' — ' + kawanName(sp, r.evolvedTo, lang) + ' ' + t('evolved') : ''}`);
  };

  return (
    <article>
      <Back to="kawan" />
      <div className="kawan-hero"><Kawan sp={sp} stage={shownStage} size={230} title={kawanName(sp, shownStage, lang)} /></div>
      <h1 style={{ textAlign: 'center' }}>{st ? kawanName(sp, st, lang) : lang === 'id' ? sp.names.id : sp.names.en}</h1>
      <p className="sci" style={{ textAlign: 'center', margin: '4px 0 8px' }}>{sp.sci}</p>
      <p style={{ textAlign: 'center' }}><Pill status={sp.status} short={false} /></p>

      <section className="card" style={{ marginTop: 14 }}>
        {st ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>{stageName(st, lang)}</b><span className="small muted">{c!.xp} XP</span></div>
            {st < 3 ? <><div className="bar-xp" style={{ margin: '8px 0' }}><span style={{ width: `${Math.min(100, ((c!.xp - prevXp) / (nextXp - prevXp)) * 100)}%` }} /></div><p className="small muted" style={{ margin: 0 }}>{nextXp - c!.xp} XP {t('toNext')}</p></>
              : <p className="small muted" style={{ margin: '6px 0 0' }}>{t('maxStage')}</p>}
          </>
        ) : (
          <><b>{t('seenNotFriend')}</b><p className="small muted" style={{ margin: '6px 0 12px' }}>{t('befriendHint')}</p><a className="btn cta" href={href('quiz/k/' + sp.id)}>{t('befriendCta')}</a></>
        )}
      </section>

      <p style={{ marginTop: 16 }}>{L(sp.summary)}</p>
      <div className="btns">
        <a className="btn" href={href('s/' + sp.id)}>{t('viewEntry')}</a>
        {st > 0 && (g.companion === sp.id ? <span className="lvchip">{t('isCompanion')}</span> : <button className="btn ghost" onClick={() => setCompanion(sp.id)}>{t('setCompanion')}</button>)}
      </div>
      <div className="notice c-caution">
        <p style={{ margin: '0 0 10px' }}>{t('logNote')}</p>
        <button className="btn ghost" onClick={onLog}>{t('logSighting')}</button>
      </div>
      <div className="status-line" aria-live="polite">{msg}</div>
      <h2>{t('howGrow')}</h2>
      <p className="muted">{t('growText')}</p>
    </article>
  );
}
