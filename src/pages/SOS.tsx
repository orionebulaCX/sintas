import { useEffect, useRef, useState } from 'react';
import { data } from '../lib/data';
import { feed, setPosition } from '../lib/feeds/client';
import { useStore } from '../lib/store';
import { copyText, getPosition } from '../lib/platform';
import { L, t } from '../i18n';
import { timeAgo } from '../components';

// SOS in Morse: [on?, units]. 1 unit = 220 ms.
const UNIT = 220;
const SOS: [boolean, number][] = [];
for (const [len] of [[1], [3], [1]]) { for (let i = 0; i < 3; i++) SOS.push([true, len], [false, 1]); SOS[SOS.length - 1] = [false, 3]; }
SOS[SOS.length - 1] = [false, 7];

function useMorse(active: boolean, onTick: (on: boolean) => void) {
  useEffect(() => {
    if (!active) return;
    let i = 0; let timer = 0;
    const step = () => { const [on, units] = SOS[i % SOS.length]; onTick(on); i++; timer = window.setTimeout(step, units * UNIT); };
    step();
    return () => { clearTimeout(timer); onTick(false); };
  }, [active]);
}

const dms = (v: number, pos: string, neg: string) => {
  const a = Math.abs(v); const d = Math.floor(a); const m = Math.floor((a - d) * 60); const s = ((a - d - m / 60) * 3600).toFixed(1);
  return `${d}°${m}′${s}″${v >= 0 ? pos : neg}`;
};

export default function SOSPage() {
  const d = useStore(data);
  const f = useStore(feed);
  const [strobe, setStrobe] = useState(false);
  const [lit, setLit] = useState(false);
  const [whistle, setWhistle] = useState(false);
  const [msg, setMsg] = useState('');
  const audio = useRef<{ ctx: AudioContext; osc: OscillatorNode; gain: GainNode } | null>(null);

  useMorse(strobe, setLit);
  useMorse(whistle, (on) => { const a = audio.current; if (a) a.gain.gain.setTargetAtTime(on ? 0.9 : 0, a.ctx.currentTime, 0.005); });

  const startWhistle = () => {
    if (whistle) { audio.current?.osc.stop(); audio.current?.ctx.close(); audio.current = null; setWhistle(false); return; }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx(); const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.type = 'square'; osc.frequency.value = 3100; gain.gain.value = 0;
    osc.connect(gain).connect(ctx.destination); osc.start();
    audio.current = { ctx, osc, gain }; setWhistle(true);
  };
  useEffect(() => () => { audio.current?.osc.stop(); audio.current?.ctx.close(); }, []);

  const fix = f.position;
  const locate = async () => {
    setMsg('…');
    try { await setPosition(await getPosition()); setMsg(''); } catch (e) { setMsg((e as Error).message === 'denied' ? t('enablePerm') : (e as Error).message); }
  };
  const coordText = fix ? `${fix.lat.toFixed(6)}, ${fix.lon.toFixed(6)}` : '';
  const sms = fix ? `SOS. ${coordText} (±${Math.round(fix.acc || 0)} m) https://maps.google.com/?q=${fix.lat.toFixed(6)},${fix.lon.toFixed(6)}` : '';
  const id = d.pack?.contacts.find((c) => c.code === 'ID');
  const intl = d.pack?.contacts.find((c) => c.code === 'INTL');

  return (
    <>
      <h1 style={{ marginTop: 12 }}>SOS</h1>
      <div className="sosgrid">
        <button className="sosbtn" onClick={() => setStrobe(true)}>{t('sosStrobe')}<small>··· ––– ···</small></button>
        <button className="sosbtn alt" onClick={startWhistle} aria-pressed={whistle}>{whistle ? t('stop') : t('sosWhistle')}<small>3100 Hz</small></button>
      </div>

      <section>
        <h2>{t('myPosition')}</h2>
        {fix ? (
          <>
            <div className="coords">{coordText}</div>
            <p className="muted small">{dms(fix.lat, 'N', 'S')} {dms(fix.lon, 'E', 'W')} — ±{Math.round(fix.acc || 0)} m — {timeAgo(fix.at)}</p>
            <div className="btns">
              <button className="btn" onClick={async () => setMsg((await copyText(sms)) ? t('copied') : '')}>{t('copy')}</button>
              <a className="btn ghost" href={`sms:?body=${encodeURIComponent(sms)}`}>{t('smsHelp')}</a>
              <button className="btn ghost" onClick={locate}>{t('getFix')}</button>
            </div>
          </>
        ) : (
          <div className="btns"><button className="btn" onClick={locate}>{t('getFix')}</button></div>
        )}
        <p className="small muted">{t('gpsNote')} {msg}</p>
      </section>

      <section>
        <h2>{t('emergencyNumbers')}</h2>
        {[id, intl].filter(Boolean).map((c) => (
          <div key={c!.code}>
            <h3 style={{ marginTop: 14 }}>{L(c!.name)}</h3>
            <ul className="numbers">
              {c!.numbers.map((n) => (
                <li key={c!.code + n.number} className={n.primary ? 'primary' : ''}>
                  <a href={`tel:${n.number}`}><span className="n">{n.number}</span><span>{L(n.label)}</span><span className="muted small">{t('call')}</span></a>
                </li>
              ))}
            </ul>
            <p className="small muted" style={{ marginTop: 8 }}>{L(c!.notes)}</p>
          </div>
        ))}
      </section>

      {strobe && (
        <div className={`strobe ${lit ? 'on' : ''}`} role="dialog" aria-label={t('sosStrobe')}>
          <button onClick={() => setStrobe(false)}>{t('stop')}</button>
        </div>
      )}
    </>
  );
}
