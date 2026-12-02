import { useStore } from '../lib/store';
import { data } from '../lib/data';
import { Back } from '../components';
import { t, getLang } from '../i18n';
import { walk, startWalk, stopWalk } from '../game/walk';
import { useCrisis, useGame } from '../game/state';
import { Egg } from './Today';

export default function Walk() {
  const w = useStore(walk);
  const g = useGame();
  const d = useStore(data);
  const crisis = useCrisis();
  const lang = getLang();
  const walkEggs = g.eggs.filter((e) => e.kind === 'walk');
  const hatched = w.lastReward?.hatched ? d.species.get(w.lastReward.hatched) : undefined;
  return (
    <>
      <Back />
      <h1>{t('walkTitle')}</h1>
      {crisis.on ? <div className="notice c-deadly">{t('walkPaused')}</div> : (
        <>
          <div className="walknum">{w.sessionKm.toFixed(2)}<span style={{ fontSize: 24 }}> km</span></div>
          <p className="muted" style={{ textAlign: 'center', margin: 0 }}>{t('thisWalk')} — {g.walkedKm.toFixed(1)} km {t('totalWalk')}</p>
          <div className="btns" style={{ justifyContent: 'center', margin: '18px 0' }}>
            {w.active ? <button className="btn" onClick={stopWalk}>{t('stopWalk')}</button> : <button className="btn" onClick={startWalk}>{t('startWalk')}</button>}
          </div>
          {w.active && <p className="small muted" style={{ textAlign: 'center' }}>{t('gpsAcc')}: {w.accuracy ? `±${w.accuracy} m` : '…'}</p>}
          {w.error && <p className="small" style={{ textAlign: 'center' }}>{w.error === 'denied' ? t('enablePerm') : w.error}</p>}
          {hatched && <div className="explain" style={{ textAlign: 'center' }}>{t('hatchedMsg')} {lang === 'id' ? hatched.names.id : hatched.names.en}</div>}
        </>
      )}
      <div className="eggs" style={{ marginTop: 16 }}>
        {walkEggs.map((e) => (
          <div key={e.id} className="egg"><Egg size={70} progress={e.progress / e.goal} /><b>{e.goal} km</b><span className="muted">{Math.max(0, e.goal - e.progress).toFixed(2)} {t('kmLeft')}</span></div>
        ))}
      </div>
      <div className="notice c-caution">{t('walkSafety')}</div>
    </>
  );
}
