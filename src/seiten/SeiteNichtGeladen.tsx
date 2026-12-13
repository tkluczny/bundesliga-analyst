import FehlerMeldung from '../komponenten/FehlerMeldung';
import { useSeitentitel } from '../hooks/useSeitentitel';

// Wird angezeigt, wenn eine per React.lazy() nachgeladene Seite nicht geladen werden konnte
function SeiteNichtGeladen(): React.JSX.Element {
  useSeitentitel('Seite konnte nicht geladen werden');

  return (
    <FehlerMeldung
      meldung="Diese Seite konnte gerade nicht geladen werden. Bitte die Internetverbindung prüfen und es erneut versuchen."
      onNeuVersuch={() => window.location.reload()}
    />
  );
}

export default SeiteNichtGeladen;
