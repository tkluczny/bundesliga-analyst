import type { Nachricht } from '../typen/ai';

/**
 * Eigene serverlose Funktion (api/ki.ts). Nur sie kennt den Gemini-API-Key –
 * der Browser schickt die Daten dorthin und bekommt den Antworttext als Stream zurück.
 */
const KI_ROUTE = '/api/ki';

/** Kommt bis dahin kein erstes Wort, wird abgebrochen (statt endlos zu laden).
 *  Großzügig gewählt, weil bei Überlastung ein Ausweichmodell einspringen muss. */
const ZEITLIMIT_ERSTES_WORT_MS = 45_000;
/** Obergrenze für die gesamte Antwort */
const ZEITLIMIT_GESAMT_MS = 120_000;

const MELDUNG_ZEITLIMIT =
  'Die KI antwortet gerade nicht rechtzeitig. Bitte in ein paar Minuten erneut versuchen.';

/** Liest die verständliche Fehlermeldung der eigenen Funktion (Format { fehler: string }) */
async function fehlerText(antwort: Response): Promise<string> {
  try {
    const daten = (await antwort.json()) as { fehler?: unknown };
    if (typeof daten.fehler === 'string' && daten.fehler) return daten.fehler;
  } catch {
    // keine JSON-Antwort – dann die allgemeine Meldung unten
  }
  if (antwort.status === 404) {
    return 'Die KI-Analyse ist in dieser Umgebung nicht verfügbar. Bitte die App über „npm run dev“ starten.';
  }
  return 'Die KI-Analyse konnte gerade nicht erstellt werden. Bitte später erneut versuchen.';
}

/**
 * Sendet die Nachrichten an die eigene KI-Funktion und liefert die Antwort Stück für Stück.
 *
 * - Abbruch: über das AbortSignal (Knopf „Abbrechen“ oder Verlassen der Seite)
 * - Zeitlimit: kommt 45 s lang kein Text (bzw. dauert alles länger als 120 s),
 *   wird mit einer verständlichen Meldung abgebrochen
 * - System-Nachrichten werden nicht mitgeschickt: Den System-Prompt setzt der Server.
 */
export async function streamChat(
  nachrichten: Nachricht[],
  onToken: (token: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const zeitlimit = new AbortController();
  const gesamtSignal = AbortSignal.any([signal, zeitlimit.signal]);
  const timer = setTimeout(() => zeitlimit.abort(), ZEITLIMIT_ERSTES_WORT_MS);
  const gesamtTimer = setTimeout(() => zeitlimit.abort(), ZEITLIMIT_GESAMT_MS);

  /** Unterscheidet Abbruch durch Nutzer, Zeitlimit und Netzwerkfehler */
  const uebersetze = (fehler: unknown): unknown => {
    if (signal.aborted) return fehler; // vom Nutzer gewollt – unverändert weiterreichen
    if (zeitlimit.signal.aborted) return new Error(MELDUNG_ZEITLIMIT);
    return new Error('Die KI ist gerade nicht erreichbar. Bitte die Internetverbindung prüfen.');
  };

  try {
    let antwort: Response;
    try {
      antwort = await fetch(KI_ROUTE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nachrichten: nachrichten.filter((n) => n.role !== 'system') }),
        signal: gesamtSignal,
      });
    } catch (fehler) {
      throw uebersetze(fehler);
    }

    if (!antwort.ok) throw new Error(await fehlerText(antwort));

    const reader = antwort.body?.getReader();
    if (!reader) throw new Error('Die KI-Antwort konnte nicht gelesen werden. Bitte erneut versuchen.');

    const decoder = new TextDecoder();
    let hatText = false;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        if (text) {
          if (!hatText) {
            hatText = true;
            clearTimeout(timer); // erstes Wort da – ab jetzt gilt nur noch das Gesamtlimit
          }
          onToken(text);
        }
      }
    } catch (fehler) {
      throw uebersetze(fehler);
    }

    const rest = decoder.decode();
    if (rest) {
      hatText = true;
      onToken(rest);
    }
    if (!hatText) {
      throw new Error('Die KI hat keine Antwort geliefert. Bitte erneut versuchen.');
    }
  } finally {
    clearTimeout(timer);
    clearTimeout(gesamtTimer);
  }
}
