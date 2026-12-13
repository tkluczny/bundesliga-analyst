import type { IncomingMessage, ServerResponse } from 'node:http';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { verarbeiteKiAnfrage, type KiUmgebung } from './api/ki.ts';

/**
 * Stellt die serverlose KI-Funktion (api/ki.ts) auch lokal unter /api/ki bereit.
 * Auf Vercel übernimmt das die Plattform; lokal reicht so weiterhin "npm run dev".
 * Der Key wird aus der .env gelesen (GEMINI_API_KEY, ohne VITE_-Präfix,
 * damit er nicht ins Browser-Bundle gelangt).
 */
function kiFunktionLokal(umgebung: KiUmgebung): Plugin {
  return {
    name: 'ki-funktion-lokal',
    configureServer(server) {
      server.middlewares.use(
        '/api/ki',
        (req: IncomingMessage, res: ServerResponse, weiter: (fehler?: unknown) => void) => {
          void (async () => {
            // Bricht der Browser ab, wird auch die Anfrage an Gemini abgebrochen
            const abbruch = new AbortController();
            res.on('close', () => abbruch.abort());

            const teile: Buffer[] = [];
            for await (const teil of req) teile.push(teil as Buffer);

            const anfrage = new Request('http://localhost/api/ki', {
              method: req.method,
              headers: { 'Content-Type': req.headers['content-type'] ?? 'application/json' },
              body: req.method === 'POST' ? Buffer.concat(teile) : undefined,
              signal: abbruch.signal,
            });

            const antwort = await verarbeiteKiAnfrage(anfrage, umgebung);
            res.statusCode = antwort.status;
            antwort.headers.forEach((wert, name) => res.setHeader(name, wert));

            if (antwort.body) {
              const reader = antwort.body.getReader();
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                res.write(value);
              }
            }
            res.end();
          })().catch((fehler: unknown) => {
            if (!res.writableEnded && !res.destroyed) weiter(fehler);
          });
        },
      );
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // '' = alle Variablen der .env laden, nicht nur die mit VITE_-Präfix
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [
      react(),
      kiFunktionLokal({
        // Fallback auf den alten Variablennamen aus ESA 2, damit bestehende .env-Dateien weiter funktionieren
        apiKey: env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY,
        modell: env.GEMINI_MODEL,
      }),
    ],
  };
});
