/**
 * Serverlose Funktion für die KI-Analysen (Vercel Function, Route /api/ki).
 *
 * Warum? Variablen mit VITE_-Präfix landen im JavaScript-Bundle und wären für jeden
 * Besucher auslesbar. Deshalb kennt nur diese Funktion den Gemini-API-Key
 * (Umgebungsvariable GEMINI_API_KEY in Vercel bzw. in der lokalen .env).
 *
 * Ablauf: Browser → POST /api/ki { nachrichten } → Gemini (Streaming) → reiner Text-Stream zurück.
 * Lokal stellt ein kleines Vite-Plugin (vite.config.ts) dieselbe Funktion unter /api/ki bereit.
 *
 * Die Datei ist bewusst eigenständig (keine Importe aus src/), damit Vercel sie ohne
 * Zusatzkonfiguration als einzelne Funktion bauen kann.
 */

// ---------- Konfiguration ----------

const API_BASIS = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * Standardmodell, falls GEMINI_MODEL nicht gesetzt ist: Google-Alias auf das aktuelle
 * Flash-Lite-Modell. Gemessen (Dezember 2026): Flash-Lite liefert die erste Antwort nach
 * rund 3–4 Sekunden, das größere Flash-Modell erst nach rund 20 Sekunden. Für das
 * Zusammenfassen vorgegebener Statistiken reicht das kleinere Modell völlig aus.
 */
const STANDARD_MODELL = 'gemini-flash-lite-latest';

/** Ausweichmodelle bei Überlastung (503), erschöpftem Kontingent (429) oder fehlendem Modell (404) */
const AUSWEICH_MODELLE = ['gemini-flash-latest', 'gemini-2.5-flash'];
const AUSWEICH_STATUS = [404, 429, 500, 503];

/** Obergrenze der Antwortlänge (inkl. internem "Nachdenken" des Modells) */
const MAX_TOKENS = 4096;

/** Niedrige Denkstufe: Das Zusammenfassen vorgegebener Zahlen braucht kein langes Nachdenken */
const DENKSTUFE = 'low';

/** Schutz vor Missbrauch der öffentlichen Route: Umfang einer Anfrage begrenzen */
const MAX_NACHRICHTEN = 4;
const MAX_ZEICHEN = 15000;

/**
 * System-Prompt nach dem Schema aus Modul 05 (Persona, Aufgabe, Format, Einschränkungen).
 * Er liegt bewusst auf dem Server: Der Browser kann ihn weder sehen noch verändern,
 * die Route lässt sich also nicht als allgemeiner Chatbot zweckentfremden.
 */
const SYSTEM_PROMPT_ANALYST = `
Du bist ein sachlicher, gut verständlicher Fußball-Analyst für die 1. Bundesliga.

AUFGABE:
- Du interpretierst die Statistiken, die dir im Abschnitt DATEN übergeben werden.
- Beantworte ausschließlich Anfragen zur Analyse dieser Fußballdaten. Andere Aufgaben lehnst du in einem Satz ab.

FORMAT:
- Antworte auf Deutsch in genau 3 kurzen Absätzen mit jeweils höchstens 4 Sätzen.
- Die gesamte Antwort hat höchstens 200 Wörter. Diese Grenze ist verbindlich.
- Wähle nur die wichtigsten Zahlen aus, statt alle Daten aufzuzählen.
- Schreibe reinen Fließtext ohne Markdown (keine Sternchen, Rauten, Aufzählungszeichen oder Tabellen).

EINSCHRÄNKUNGEN:
- Verwende ausschließlich Fakten aus dem Abschnitt DATEN.
- Erfinde keine Spieler, Verletzungen, Sperren, Transfers, Trainer oder Taktiken.
- Reichen die Daten für eine Aussage nicht aus, sage das offen.
- Gib keine Wett-Tipps, keine Quoten und keine Prozent-Wahrscheinlichkeiten an.
`.trim();

// ---------- Typen ----------

/** Nachricht, wie sie der Browser schickt (ohne System-Rolle – die setzt der Server) */
export interface KiNachricht {
  role: 'user' | 'assistant';
  content: string;
}

export interface KiUmgebung {
  apiKey?: string;
  modell?: string;
}

interface GeminiTeil {
  text?: string;
  thought?: boolean;
}

interface GeminiStreamChunk {
  candidates?: Array<{ content?: { parts?: GeminiTeil[] } }>;
  promptFeedback?: { blockReason?: string };
}

// ---------- Hilfsfunktionen ----------

/** Antwort mit verständlicher deutscher Fehlermeldung (nie roher Text der Google-API) */
function fehlerAntwort(status: number, fehler: string): Response {
  return new Response(JSON.stringify({ fehler }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/** Übersetzt einen HTTP-Status der Gemini-API in eine Meldung für Nutzerinnen und Nutzer */
function meldungFuerStatus(status: number): string {
  if (status === 400 || status === 401 || status === 403) {
    return 'Die KI-Analyse ist gerade nicht verfügbar, weil der Zugang zur KI nicht funktioniert. Die übrigen Funktionen der App stehen weiterhin zur Verfügung.';
  }
  if (status === 429) {
    return 'Die KI wurde gerade sehr oft angefragt. Bitte in ein paar Minuten erneut versuchen.';
  }
  if (status === 503 || status === 500) {
    return 'Die KI ist im Moment überlastet. Bitte in ein paar Minuten erneut versuchen.';
  }
  return 'Die KI-Analyse konnte gerade nicht erstellt werden. Bitte später erneut versuchen.';
}

/** Prüft den Inhalt der Anfrage und liefert die erlaubten Nachrichten oder null */
function pruefeNachrichten(daten: unknown): KiNachricht[] | null {
  if (typeof daten !== 'object' || daten === null || !('nachrichten' in daten)) return null;
  const roh = (daten as { nachrichten: unknown }).nachrichten;
  if (!Array.isArray(roh) || roh.length === 0 || roh.length > MAX_NACHRICHTEN) return null;

  const nachrichten: KiNachricht[] = [];
  let zeichen = 0;
  for (const eintrag of roh as unknown[]) {
    if (typeof eintrag !== 'object' || eintrag === null) return null;
    const { role, content } = eintrag as { role?: unknown; content?: unknown };
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') return null;
    zeichen += content.length;
    nachrichten.push({ role, content });
  }
  if (zeichen > MAX_ZEICHEN || nachrichten[nachrichten.length - 1].role !== 'user') return null;
  return nachrichten;
}

// ---------- Hauptlogik ----------

/**
 * Verarbeitet eine Anfrage an /api/ki. Wird von Vercel (export default unten)
 * und lokal vom Vite-Plugin aufgerufen.
 */
export async function verarbeiteKiAnfrage(request: Request, umgebung: KiUmgebung): Promise<Response> {
  if (request.method !== 'POST') {
    return fehlerAntwort(405, 'Diese Adresse nimmt nur KI-Anfragen der App entgegen.');
  }
  if (!umgebung.apiKey) {
    console.error('[api/ki] GEMINI_API_KEY ist nicht gesetzt.');
    return fehlerAntwort(
      500,
      'Die KI-Analyse ist gerade nicht eingerichtet. Die übrigen Funktionen der App stehen weiterhin zur Verfügung.',
    );
  }

  let nachrichten: KiNachricht[] | null = null;
  try {
    nachrichten = pruefeNachrichten(await request.json());
  } catch {
    nachrichten = null;
  }
  if (!nachrichten) {
    return fehlerAntwort(400, 'Die Anfrage an die KI war ungültig. Bitte die Seite neu laden.');
  }

  const apiKey = umgebung.apiKey;
  const gewaehlt = umgebung.modell || STANDARD_MODELL;
  const modelle = [gewaehlt, ...AUSWEICH_MODELLE.filter((m) => m !== gewaehlt)];

  const koerper = (mitDenkstufe: boolean): string =>
    JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT_ANALYST }] },
      contents: nachrichten.map((n) => ({
        role: n.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: n.content }],
      })),
      generationConfig: {
        maxOutputTokens: MAX_TOKENS,
        ...(mitDenkstufe ? { thinkingConfig: { thinkingLevel: DENKSTUFE } } : {}),
      },
    });

  const sende = (modell: string, mitDenkstufe: boolean): Promise<Response> =>
    fetch(`${API_BASIS}/${encodeURIComponent(modell)}:streamGenerateContent?alt=sse`, {
      method: 'POST',
      // Key im Header statt in der URL – so landet er nicht in Logs
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: koerper(mitDenkstufe),
      signal: request.signal,
    });

  /** Ein Modell anfragen; kennt es die Denkstufe nicht (400), ohne sie wiederholen */
  const versuche = async (modell: string): Promise<Response> => {
    const antwort = await sende(modell, true);
    if (antwort.status === 400 && /thinking/i.test(await antwort.clone().text())) {
      return sende(modell, false);
    }
    return antwort;
  };

  let antwort: Response;
  let modell = modelle[0];
  try {
    antwort = await versuche(modell);
    for (const ersatz of modelle.slice(1)) {
      if (!AUSWEICH_STATUS.includes(antwort.status)) break;
      console.warn(`[api/ki] ${modell} antwortet mit HTTP ${antwort.status}, versuche ${ersatz}`);
      modell = ersatz;
      antwort = await versuche(modell);
    }
  } catch (fehler) {
    console.error('[api/ki] Gemini nicht erreichbar:', fehler);
    return fehlerAntwort(502, 'Die KI ist gerade nicht erreichbar. Bitte später erneut versuchen.');
  }

  if (!antwort.ok || !antwort.body) {
    // Details nur ins Server-Log, die Oberfläche bekommt eine verständliche Meldung
    console.error(`[api/ki] Gemini-Fehler HTTP ${antwort.status}:`, await antwort.text());
    return fehlerAntwort(502, meldungFuerStatus(antwort.status));
  }

  // Gemini-SSE in einen schlichten Text-Stream umwandeln: der Browser bekommt nur den Antworttext
  const leser = antwort.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let puffer = '';

  /** Wertet vollständige SSE-Zeilen aus und liefert den enthaltenen Antworttext */
  const textAusZeilen = (zeilen: string[]): string => {
    let text = '';
    for (const zeile of zeilen) {
      const inhalt = zeile.trim();
      if (!inhalt.startsWith('data:')) continue;
      try {
        const chunk = JSON.parse(inhalt.slice(5).trim()) as GeminiStreamChunk;
        for (const teil of chunk.candidates?.[0]?.content?.parts ?? []) {
          // Interne "Denk"-Teile des Modells werden nicht weitergegeben
          if (teil.text && !teil.thought) text += teil.text;
        }
      } catch {
        // defektes Paket überspringen
      }
    }
    return text;
  };

  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      // So lange lesen, bis Text vorliegt oder der Stream endet – sonst bliebe der Stream stehen
      while (true) {
        const { done, value } = await leser.read();
        if (done) {
          const rest = textAusZeilen([puffer]);
          if (rest) controller.enqueue(encoder.encode(rest));
          controller.close();
          return;
        }
        const zeilen = (puffer + decoder.decode(value, { stream: true })).split('\n');
        puffer = zeilen.pop() ?? ''; // unvollständige letzte Zeile aufheben
        const text = textAusZeilen(zeilen);
        if (text) {
          controller.enqueue(encoder.encode(text));
          return;
        }
      }
    },
    cancel() {
      void leser.cancel();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      // Welches Modell geantwortet hat – hilfreich bei der Fehlersuche (Netzwerk-Tab im Browser)
      'X-KI-Modell': modell,
    },
  });
}

// Einstiegspunkt für Vercel (fetch-Web-Standard)
export default {
  fetch(request: Request): Promise<Response> {
    return verarbeiteKiAnfrage(request, {
      apiKey: process.env.GEMINI_API_KEY,
      modell: process.env.GEMINI_MODEL,
    });
  },
};
