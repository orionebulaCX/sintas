import { useEffect, useState, type ReactNode } from 'react';
import { L, statusLabel, statusShort, t } from './i18n';
import { data } from './lib/data';
import { settings } from './lib/settings';
import type { Status, SubStatus } from './types';

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
export const Icon = {
  home: () => <svg viewBox="0 0 24 24" {...P} aria-hidden><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v10h13V10" /></svg>,
  leaf: () => <svg viewBox="0 0 24 24" {...P} aria-hidden><path d="M5 19C5 10 10 5 20 4c0 10-5 15-14 15" /><path d="M5 19 13 11" /></svg>,
  kawan: () => <svg viewBox="0 0 24 24" {...P} aria-hidden><path d="M12 4c4.5 0 7.5 3.4 7.5 8.2 0 4.6-3.3 7.8-7.5 7.8s-7.5-3.2-7.5-7.8C4.5 7.4 7.5 4 12 4z" /><circle cx="9.3" cy="12" r="1" fill="currentColor" /><circle cx="14.7" cy="12" r="1" fill="currentColor" /><path d="M12 4c0-1.5 1-2.5 2.5-2.5" /></svg>,
  book: () => <svg viewBox="0 0 24 24" {...P} aria-hidden><path d="M4 5.5C7 4 10 4 12 6c2-2 5-2 8-.5V19c-3-1.5-6-1.5-8 .5-2-2-5-2-8-.5z" /><path d="M12 6v13.5" /></svg>,
  wave: () => <svg viewBox="0 0 24 24" {...P} aria-hidden><path d="M2 16c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" /><path d="M12 3v7M12 13.5v.01" /></svg>,
  mountain: () => <svg viewBox="0 0 24 24" {...P} aria-hidden><path d="m3 19 6.5-11 4 6.5 2.5-3.5L21 19z" /><path d="m8 10.5 1.5 1.2L11 10" /></svg>,
  sos: () => <svg viewBox="0 0 24 24" {...P} aria-hidden><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /><path d="m5.6 5.6 3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6" /></svg>,
  search: () => <svg viewBox="0 0 24 24" {...P} aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>,
  gear: () => <svg viewBox="0 0 24 24" {...P} aria-hidden><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>,
  back: () => <svg viewBox="0 0 24 24" {...P} width="20" height="20" aria-hidden><path d="M15 18 9 12l6-6" /></svg>,
};

export const statusOrder: Status[] = ['edible', 'processing', 'caution', 'toxic', 'deadly'];
export const subOrder: SubStatus[] = ['safe', 'caution', 'toxic', 'deadly'];

export function Pill({ status, short = true }: { status: Status | SubStatus; short?: boolean }) {
  return <span className={`pill c-${status}`}>{L((short ? statusShort : statusLabel)[status])}</span>;
}

export function Verdict({ status, why, order = statusOrder }: { status: Status | SubStatus; why?: string; order?: string[] }) {
  return (
    <section className={`verdict c-${status}`} aria-label={L(statusLabel[status])}>
      <div className="word">{L(statusLabel[status])}</div>
      {why && <div className="why">{why}</div>}
      <div className="rail" style={{ ['--n' as string]: order.length }} aria-hidden>
        {order.map((s) => <span key={s} className={s === status ? 'here' : ''} />)}
      </div>
      <div className="rail-labels" style={{ ['--n' as string]: order.length }} aria-hidden>
        {order.map((s) => <span key={s}>{L(statusShort[s])}</span>)}
      </div>
    </section>
  );
}

export function Famine({ value }: { value: number }) {
  return (
    <span className="famine" role="img" aria-label={`${t('famineValue')} ${value}/5`}>
      {[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= value ? 'on' : ''} />)}
    </span>
  );
}

export function Back({ to = '' }: { to?: string }) {
  return <a className="backlink" href={'#/' + to} onClick={(e) => { if (history.length > 1) { e.preventDefault(); history.back(); } }}><Icon.back />{t('back')}</a>;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section><h2>{title}</h2>{children}</section>;
}

export function timeAgo(iso: string) {
  const s = (Date.now() - +new Date(iso)) / 1000;
  const lang = document.documentElement.lang || 'id';
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  if (!isFinite(s)) return '';
  if (Math.abs(s) < 60) return rtf.format(-Math.round(s), 'second');
  if (Math.abs(s) < 3600) return rtf.format(-Math.round(s / 60), 'minute');
  if (Math.abs(s) < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
  return rtf.format(-Math.round(s / 86400), 'day');
}

/**
 * Real photo (Wikimedia Commons / iNaturalist) with its credit line. Photos ship
 * inside the APK; on the web they are cached after first view. If the bundled
 * file is missing (entry added by a data update), try the update server once,
 * then render nothing so the caller's fallback (Kawan art) shows.
 */
export function Photo({ id, alt, variant = 'hero' }: { id: string; alt: string; variant?: 'hero' | 'thumb' }) {
  const meta = data.get().pack?.photos?.[id];
  const [src, setSrc] = useState<string | null>(meta ? meta.file : null);
  useEffect(() => setSrc(meta ? meta.file : null), [id, meta?.file]);
  if (!meta || !src) return null;
  const onError = () => {
    const base = settings.get().updateUrl;
    const remote = base ? new URL('../' + meta.file, base).href : '';
    setSrc(remote && src !== remote ? remote : null);
  };
  if (variant === 'thumb') return <img className="thumb" src={src} alt="" loading="lazy" decoding="async" onError={onError} />;
  return (
    <figure className="photo">
      <img src={src} alt={alt} width={meta.w} height={meta.h} loading="lazy" decoding="async" onError={onError} />
      <figcaption><a href={meta.url} target="_blank" rel="noreferrer">{t('photoBy')}: {meta.credit} · {meta.license}</a></figcaption>
    </figure>
  );
}
export const hasPhoto = (id: string) => !!data.get().pack?.photos?.[id];
