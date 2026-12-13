import { Route, Routes } from 'react-router-dom';
import Layout from './komponenten/Layout';
import Tabelle from './seiten/Tabelle';
import { ladeSeite } from './utils/ladeSeite';

/**
 * Code Splitting (Modul 07): Die Startseite (Tabelle) wird sofort geladen, weil sie
 * beim ersten Aufruf sichtbar ist. Alle anderen Seiten werden mit React.lazy() erst
 * nachgeladen, wenn man sie öffnet – so ist das erste JavaScript-Paket kleiner.
 * Die Ladeanzeige währenddessen kommt aus der Suspense-Grenze im Layout;
 * ladeSeite() ergänzt React.lazy() um einen Hinweis, falls das Nachladen scheitert.
 */
const AktuellerSpieltag = ladeSeite(() => import('./seiten/AktuellerSpieltag'));
const Spieltag = ladeSeite(() => import('./seiten/Spieltag'));
const TeamDetail = ladeSeite(() => import('./seiten/TeamDetail'));
const Duell = ladeSeite(() => import('./seiten/Duell'));
const NichtGefunden = ladeSeite(() => import('./seiten/NichtGefunden'));

// Routen der Anwendung – alle Seiten teilen sich das Layout
function App(): React.JSX.Element {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Tabelle />} />
        <Route path="/spieltag" element={<AktuellerSpieltag />} />
        <Route path="/spieltag/:nr" element={<Spieltag />} />
        <Route path="/team/:id" element={<TeamDetail />} />
        <Route path="/duell" element={<Duell />} />
        <Route path="*" element={<NichtGefunden />} />
      </Route>
    </Routes>
  );
}

export default App;
