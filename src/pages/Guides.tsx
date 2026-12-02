import { useEffect, useState } from 'react';
import { data } from '../lib/data';
import { useStore } from '../lib/store';
import { noteGet, notePut } from '../lib/db';
import { href } from '../router';
import { Back, Section } from '../components';
import { L, t, guideCatLabel } from '../i18n';
import type { Guide } from '../types';
import { prepTick } from '../game/state';

const CATS = ['disaster', 'firstaid', 'water', 'food', 'basics', 'shelter', 'signal'];

export function GuideList({ embedded = false }: { embedded?: boolean }) {
  const d = useStore(data);
  const all = [...d.guides.values()];
  return (
    <>
      {!embedded && <h1 style={{ marginTop: 12 }}>{t('guides')}</h1>}
      {CATS.map((c) => {
        const gs = all.filter((g) => g.cat === c);
        if (!gs.length) return null;
        return (
          <section key={c}>
            <h2>{L(guideCatLabel[c])}</h2>
            <ul className="list">
              {gs.map((g) => (
                <li key={g.id}><a className="row" href={href('g/' + g.id)} style={{ gridTemplateColumns: '28px 1fr' }}><span aria-hidden style={{ fontSize: 22 }}>{g.icon}</span><span className="t">{L(g.title)}</span></a></li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function Checklist({ g }: { g: Guide }) {
  const key = 'checklist:' + g.id;
  const [done, setDone] = useState<Record<string, boolean>>({});
  useEffect(() => { noteGet(key).then((n) => setDone(n?.checklist || {})); }, [key]);
  const steps = L(g.steps);
  const toggle = async (i: number) => {
    const next: Record<string, boolean> = { ...done, [i]: !done[i] };
    setDone(next);
    await notePut({ id: key, text: '', checklist: next, updatedAt: new Date().toISOString() });
    if (next[i]) await prepTick(steps.filter((_, j) => next[j]).length, steps.length);
  };
  const n = steps.filter((_, i) => done[i]).length;
  return (
    <>
      <p className="muted">{n} {t('of')} {steps.length} {t('done')}</p>
      {steps.map((s, i) => (
        <label key={i} className={`check ${done[i] ? 'done' : ''}`}><input type="checkbox" checked={!!done[i]} onChange={() => toggle(i)} /><span>{s}</span></label>
      ))}
      <div className="btns"><button className="btn ghost" onClick={async () => { setDone({}); await notePut({ id: key, text: '', checklist: {}, updatedAt: new Date().toISOString() }); }}>{t('reset')}</button></div>
    </>
  );
}

export function GuideView({ id }: { id: string }) {
  const d = useStore(data);
  const g = d.guides.get(id);
  if (!g) return <><Back to="guides" /><p>{t('noResults')}</p></>;
  const src = g.sources.map((k) => d.sources.get(k)).filter(Boolean);
  return (
    <article>
      <Back to="guides" />
      <h1><span aria-hidden>{g.icon} </span>{L(g.title)}</h1>
      {g.intro && <div className="notice c-caution" style={{ marginTop: 16 }}>{L(g.intro)}</div>}
      <div style={{ marginTop: 18 }} className="prose">
        {g.id === 'go-bag' ? <Checklist g={g} /> : <ol>{L(g.steps).map((s, i) => <li key={i}>{s}</li>)}</ol>}
      </div>
      {g.warn && <div className="notice c-deadly">{L(g.warn)}</div>}
      {src.length > 0 && <Section title={t('sources')}><ul className="srcs">{src.map((s) => <li key={s!.key}>{s!.url ? <a href={s!.url} target="_blank" rel="noreferrer">{s!.title}</a> : s!.title}</li>)}</ul></Section>}
    </article>
  );
}
