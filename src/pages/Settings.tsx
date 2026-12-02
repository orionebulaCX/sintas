import { useEffect, useRef, useState } from 'react';
import { settings, updateSettings } from '../lib/settings';
import { data } from '../lib/data';
import { useStore } from '../lib/store';
import { checkForUpdate, exportAll, importFile, manifestUrl } from '../lib/updater';
import { syncOutbox } from '../lib/sync';
import { outboxAll, kvGet } from '../lib/db';
import { APP_VERSION, platformName, requestNotifyPermission, isNative } from '../lib/platform';
import { Back, Section, timeAgo } from '../components';
import { L, t } from '../i18n';

export default function SettingsPage() {
  const s = useStore(settings);
  const d = useStore(data);
  const [upd, setUpd] = useState('');
  const [busy, setBusy] = useState(false);
  const [imp, setImp] = useState('');
  const [sync, setSync] = useState('');
  const [pending, setPending] = useState(0);
  const [lastCheck, setLastCheck] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { outboxAll().then((o) => setPending(o.length)); kvGet<string>('lastUpdateCheck').then(setLastCheck); }, []);

  const doUpdate = async () => {
    setBusy(true); setUpd(t('refreshing'));
    const r = await checkForUpdate();
    setBusy(false); setLastCheck(new Date().toISOString());
    setUpd(r.status === 'updated' ? `${t('updated')} ${r.version}` : r.status === 'uptodate' ? t('upToDate') : r.status === 'nosource' ? t('updateSource') + ' ?' : r.status === 'appTooOld' ? `${r.version}: app update required` : `✖ ${r.message}`);
  };
  const onFile = async (file?: File) => {
    if (!file) return;
    const r = await importFile(await file.text());
    setImp(r.message ? `✖ ${r.message}` : `✓ ${r.packApplied ? `${t('dataVer')} ${r.version}` : `${t('dataVer')}: ${d.pack?.version}`} · ${r.notes} ${t('myNotes').split(' (')[0].toLowerCase()}`);
    if (fileRef.current) fileRef.current.value = '';
  };
  const doSync = async () => {
    setSync(t('refreshing'));
    const r = await syncOutbox();
    setPending(r.pending);
    setSync(r.skipped ? `${t('supaUrl')} / ${t('supaKey')} ?` : r.error ? `✖ ${r.error}` : `✓ ${r.sent}`);
  };

  return (
    <>
      <Back />
      <h1>{t('settings')}</h1>

      <label className="f">{t('language')}
        <select value={s.lang} onChange={(e) => updateSettings({ lang: e.target.value as 'id' | 'en' })}>
          <option value="id">Bahasa Indonesia</option><option value="en">English</option>
        </select>
      </label>
      <label className="f">{t('theme')}
        <select value={s.theme} onChange={(e) => updateSettings({ theme: e.target.value as 'light' | 'dark' })}>
          <option value="light">{t('themeSun')}</option><option value="dark">{t('themeDark')}</option>
        </select>
      </label>

      <Section title={t('alertSettings')}>
        <label className="f">{t('radius')}<input type="number" min={25} max={3000} step={25} value={s.radiusKm} onChange={(e) => updateSettings({ radiusKm: Math.max(25, +e.target.value || 500) })} /></label>
        <label className="f">{t('regionName')}<input value={s.region} placeholder="Jawa Barat" onChange={(e) => updateSettings({ region: e.target.value })} /></label>
        <label className="check"><input type="checkbox" checked={s.notify} onChange={async (e) => { await updateSettings({ notify: e.target.checked }); if (e.target.checked) requestNotifyPermission(); }} /><span>{t('notifyMe')}</span></label>
        <label className="f">{t('feedProxy')}<input value={s.feedProxyUrl} placeholder="https://…/api/disasters" onChange={(e) => updateSettings({ feedProxyUrl: e.target.value })} inputMode="url" /></label>
      </Section>

      <Section title={t('dataUpdates')}>
        <p>{t('dataVer')}: <b>{d.pack?.version}</b> — {d.pack?.counts.species} / {d.pack?.counts.hazards} / {d.pack?.counts.substances} / {d.pack?.counts.guides}</p>
        <label className="f">{t('updateSource')}<input value={s.updateUrl} placeholder={manifestUrl() || 'https://your-site.vercel.app/data/manifest.json'} onChange={(e) => updateSettings({ updateUrl: e.target.value })} inputMode="url" /></label>
        <label className="check"><input type="checkbox" checked={s.autoUpdate} onChange={(e) => updateSettings({ autoUpdate: e.target.checked })} /><span>{t('autoUpdate')}</span></label>
        <div className="btns"><button className="btn" disabled={busy} onClick={doUpdate}>{t('checkUpdate')}</button></div>
        <div className="status-line" aria-live="polite">{upd || (lastCheck ? `${t('lastUpdated')} ${timeAgo(lastCheck)}` : '')}</div>
      </Section>

      <Section title={t('shareOffline')}>
        <p className="muted">{t('shareHint')}</p>
        <div className="btns">
          <button className="btn" onClick={() => exportAll()}>{t('exportData')}</button>
          <button className="btn ghost" onClick={() => fileRef.current?.click()}>{t('importData')}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
        <div className="status-line" aria-live="polite">{imp}</div>
      </Section>

      {!isNative && <SavePhotos />}
      <Section title={t('cloudSync')}>
        <label className="f">{t('supaUrl')}<input value={s.supabaseUrl} placeholder="https://xxxx.supabase.co" onChange={(e) => updateSettings({ supabaseUrl: e.target.value.trim() })} inputMode="url" /></label>
        <label className="f">{t('supaKey')}<input value={s.supabaseKey} onChange={(e) => updateSettings({ supabaseKey: e.target.value.trim() })} /></label>
        <div className="btns"><button className="btn ghost" onClick={doSync}>{t('syncNow')}</button></div>
        <div className="status-line" aria-live="polite">{pending} {t('pending')} {sync}</div>
      </Section>

      <Section title={t('about')}>
        <p className="muted">Sintas {APP_VERSION} ({platformName}) — {L(d.pack?.notes)}</p>
        <p>{t('disclaimer')}</p>
        <ul className="srcs">{d.pack?.sources.map((src) => <li key={src.key}>{src.url ? <a href={src.url} target="_blank" rel="noreferrer">{src.title}</a> : src.title}</li>)}</ul>
      </Section>
    </>
  );
}

/** Web/PWA only: pull every photo once so the service worker keeps it for offline use. */
function SavePhotos() {
  const d = useStore(data);
  const files = Object.values(d.pack?.photos || {}).map((p) => p.file);
  const [done, setDone] = useState(-1);
  if (!files.length) return null;
  const run = async () => {
    setDone(0);
    let n = 0;
    for (let i = 0; i < files.length; i += 6) {
      await Promise.all(files.slice(i, i + 6).map((f) => fetch(f).then(() => n++).catch(() => {})));
      setDone(n);
    }
  };
  return (
    <Section title={t('savePhotos')}>
      <p className="small muted">{t('savePhotosHint')}</p>
      <div className="btns"><button className="btn ghost" disabled={done >= 0 && done < files.length} onClick={run}>{t('savePhotos')}</button></div>
      {done >= 0 && <p className="small" aria-live="polite">{done} / {files.length} {t('photosSaved')}</p>}
    </Section>
  );
}
