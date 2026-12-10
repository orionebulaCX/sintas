import { useEffect, useState } from 'react';
import { useRoute } from './router';
import { Icon } from './components';
import { t } from './i18n';
import { loadSettings, settings } from './lib/settings';
import { loadData } from './lib/data';
import { loadCachedFeed, refreshFeeds } from './lib/feeds/client';
import { maybeAutoUpdate } from './lib/updater';
import { syncOutbox } from './lib/sync';
import { onResume } from './lib/platform';
import { useStore } from './lib/store';
import Today from './pages/Today';
import { Collection, KawanDetail } from './pages/KawanPages';
import Quiz from './pages/Quiz';
import Walk from './pages/Walk';
import { loadGame } from './game/state';
import IndexPage from './pages/IndexPage';
import { SpeciesView, SubstanceView } from './pages/Detail';
import { PlaceView, HabitatView } from './pages/Nature';
import { OrchidsPage, OrchidView } from './pages/Orchids';
import { GuideList, GuideView } from './pages/Guides';
import Alerts from './pages/Alerts';
import SOSPage from './pages/SOS';
import SettingsPage from './pages/Settings';
import Ration from './pages/Ration';

function backgroundSync() {
  if (!navigator.onLine) return;
  refreshFeeds();
  maybeAutoUpdate();
  syncOutbox();
}

export default function App() {
  const [ready, setReady] = useState(false);
  const route = useRoute();
  useStore(settings); // re-render on language/theme change

  useEffect(() => {
    (async () => {
      await loadSettings();
      await loadData();
      await loadGame();
      await loadCachedFeed();
      setReady(true);
      backgroundSync();
    })();
    window.addEventListener('online', backgroundSync);
    onResume(backgroundSync);
    const iv = window.setInterval(() => { if (document.visibilityState === 'visible') refreshFeeds(); }, 10 * 60e3);
    return () => { window.removeEventListener('online', backgroundSync); clearInterval(iv); };
  }, []);

  if (!ready) return <div className="splash">Sintas</div>;

  const [p0, p1] = route.path;
  let page;
  switch (p0) {
    case 'index': page = <IndexPage route={route} />; break;
    case 's': page = <SpeciesView id={p1} />; break;
    case 'x': page = <SubstanceView id={p1} />; break;
    case 'p': page = <PlaceView id={p1} />; break;
    case 'h': page = <HabitatView id={p1} />; break;
    case 'orchids': page = <OrchidsPage route={route} />; break;
    case 'o': page = <OrchidView name={p1} />; break;
    case 'guides': page = <GuideList />; break;
    case 'g': page = <GuideView id={p1} />; break;
    case 'alerts': page = <Alerts />; break;
    case 'sos': page = <SOSPage />; break;
    case 'settings': page = <SettingsPage />; break;
    case 'ration': page = <Ration />; break;
    case 'kawan': page = <Collection />; break;
    case 'k': page = <KawanDetail id={p1} />; break;
    case 'quiz': page = <Quiz mode={p1 === 'k' ? 'k' : 'daily'} id={route.path[2]} />; break;
    case 'walk': page = <Walk />; break;
    default: page = <Today />;
  }
  const active = ['s', 'x', 'p', 'h', 'o', 'orchids', 'g', 'guides', 'index'].includes(p0) ? 'explore' : ['k', 'kawan'].includes(p0) ? 'kawan' : p0 === 'alerts' || p0 === 'sos' ? p0 : 'today';
  const tabs: [string, string, () => JSX.Element, string?][] = [
    ['today', '#/', Icon.home], ['explore', '#/index', Icon.leaf], ['kawan', '#/kawan', Icon.kawan], ['alerts', '#/alerts', Icon.wave], ['sos', '#/sos', Icon.sos, 'sos'],
  ];
  return (
    <div className="app">
      <main id="main" key={route.path.join("/")}>{page}</main>
      <nav className="tabs" aria-label="Sintas">
        {tabs.map(([k, h, I, cls]) => (
          <a key={k} href={h} className={`tab ${cls || ''}`} aria-current={active === k ? 'page' : undefined}><I /><span>{t(k)}</span></a>
        ))}
      </nav>
    </div>
  );
}
