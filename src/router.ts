import { useEffect, useState } from 'react';

export interface Route { path: string[]; query: URLSearchParams }
function parse(): Route {
  const h = location.hash.replace(/^#\/?/, '');
  const [p, q] = h.split('?');
  return { path: p.split('/').filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(q || '') };
}
export function useRoute() {
  const [r, setR] = useState(parse);
  useEffect(() => {
    const on = () => { setR(parse()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return r;
}
export const href = (path: string, query?: Record<string, string | undefined>) => {
  const q = query ? Object.entries(query).filter(([, v]) => v !== undefined && v !== '') : [];
  return '#/' + path + (q.length ? '?' + new URLSearchParams(q as [string, string][]).toString() : '');
};
export const go = (path: string, query?: Record<string, string | undefined>, replace = false) => {
  const h = href(path, query);
  if (replace) history.replaceState(null, '', h); else location.hash = h;
  if (replace) window.dispatchEvent(new HashChangeEvent('hashchange'));
};
