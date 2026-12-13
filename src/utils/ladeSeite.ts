import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import SeiteNichtGeladen from '../seiten/SeiteNichtGeladen';

/**
 * React.lazy() mit Fehlerbehandlung: Schlägt das Nachladen einer Seite fehl
 * (z. B. Verbindung weg oder nach einem neuen Deployment geänderte Dateinamen),
 * erscheint statt einer weißen Seite ein verständlicher Hinweis mit Neu-laden-Knopf.
 */
export function ladeSeite(
  importiere: () => Promise<{ default: ComponentType }>,
): LazyExoticComponent<ComponentType> {
  return lazy(() => importiere().catch(() => ({ default: SeiteNichtGeladen })));
}
