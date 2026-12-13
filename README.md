# ⚽ Bundesliga-Analyst

Eine React-Anwendung, die aktuelle Daten der **1. Fußball-Bundesliga** übersichtlich aufbereitet
und mit einer **KI** einordnet: Tabelle, Spieltage und Teamstatistiken kommen live aus der
OpenLigaDB, eine LLM-API schreibt daraus Formanalysen und Duell-Vorschauen – ausschließlich auf
Basis dieser echten Daten.

**🔗 Live-Version: <https://bundesliga-analyst.vercel.app>**

Abschlussprojekt (ESA 2 + ESA 3) · Front-End Development (SED502) · Ferdinand Porsche FernFH

## Screenshots

| Desktop | Mobil |
|---|---|
| ![Teamseite mit KI-Formanalyse auf dem Desktop](docs/screenshots/desktop.png) | ![Teamseite von Borussia Dortmund auf dem Smartphone](docs/screenshots/mobil.png) |

### Lighthouse (deployte Version)

Gemessen am 13.12.2026 auf <https://bundesliga-analyst.vercel.app> (Startseite, Mobil):

| Performance | Accessibility | Best Practices | SEO |
|:---:|:---:|:---:|:---:|
| **100** | **100** | 96 | **100** |

![Lighthouse-Ergebnis mit Performance- und Accessibility-Score](docs/screenshots/lighthouse.png)

Der Abzug bei *Best Practices* stammt von Konsolenfehlern beim Laden einiger Vereinswappen:
Wikimedia beantwortete die vielen Bildanfragen des Messservers zeitweise mit HTTP 429
(„Too Many Requests“). Die App selbst erzeugt keine Konsolenfehler.

## Wofür und für wen?

Für Fußballinteressierte, die sich vor einem Spieltag schnell ein Bild machen wollen: Wie steht
mein Verein da, wie ist die Form, wie gingen die letzten Duelle gegen den nächsten Gegner aus?
Statt Zahlen selbst zu vergleichen, fasst die KI die Statistik in wenigen Absätzen verständlich
zusammen.

## Funktionen

| Seite | Route | Inhalt |
|---|---|---|
| **Tabelle** | `/` | Aktuelle Tabelle mit Wappen, Bilanz, Tordifferenz und markierten Tabellenzonen |
| **Spieltag** | `/spieltag` → `/spieltag/:nr` | Alle Spiele eines Spieltags mit End- und Halbzeitergebnis, Blättern zwischen Spieltagen; `/spieltag` leitet automatisch zum aktuellen Spieltag weiter |
| **Team** | `/team/:id` | Tabellenplatz, Gesamt-/Heim-/Auswärtsbilanz, Formkurve, letzte Spiele, Torschützen, nächstes Spiel und **KI-Formanalyse** |
| **Duell-Vorschau** | `/duell` | Formular mit Validierung (Heim- und Gastteam, Schwerpunkt), Vergleich beider Teams und der direkten Duelle sowie **KI-Duellvorschau** |
| 404 | `*` | Hinweis bei unbekannten Adressen |

## Technologien und APIs

- **React 19** mit **TypeScript**, Build-Tool **Vite**
- **React Router** für die Navigation zwischen den Seiten
- **OpenLigaDB** (<https://www.openligadb.de>) – freie REST-API für Fußballdaten, ohne API-Key;
  Daten unter der Open Database License (ODbL)
- **Google Gemini API** (`streamGenerateContent`) mit **Streaming** für die KI-Texte
- **Vercel** für das Hosting und eine **serverlose Funktion** (`api/ki.ts`), die den API-Key schützt
- Eigenes CSS (Mobile First, CSS-Variablen, Grid und Flexbox), keine UI-Bibliothek

## Installation und Start

Voraussetzung: Node.js (LTS) und ein kostenloser Gemini-API-Key aus
[Google AI Studio](https://aistudio.google.com/apikey).

```bash
npm install
```

Danach die Datei `.env.example` kopieren, die Kopie `.env` nennen und den eigenen Key eintragen
(bewusst **ohne** `VITE_`-Präfix, damit der Key nicht ins Browser-Bundle gelangt):

```
GEMINI_API_KEY=...
```

Optional lässt sich mit `GEMINI_MODEL` ein anderes Modell wählen (Standard: `gemini-flash-lite-latest`).

```bash
npm run dev      # Entwicklungsserver unter http://localhost:5173
npm run build    # Typprüfung (tsc) und Produktions-Build
npm run lint     # Statische Code-Analyse (oxlint)
```

`npm run dev` stellt über ein kleines Vite-Plugin auch die KI-Funktion unter `/api/ki` bereit –
lokal ist also kein zusätzliches Werkzeug nötig. Ohne Key funktionieren Tabelle, Spieltage und
Statistiken trotzdem; die KI-Bereiche zeigen dann einen verständlichen Hinweis.

## Deployment (Vercel)

1. Repository in Vercel importieren (*Add New → Project*), Framework-Vorgabe **Vite** übernehmen.
2. Unter *Settings → Environment Variables* `GEMINI_API_KEY` (und optional `GEMINI_MODEL`)
   eintragen – der Key liegt damit nur auf dem Server, nie im Repository oder im Browser.
3. Jeder `git push` auf `main` löst automatisch ein neues Deployment aus.
4. Nach einer Änderung an einer Umgebungsvariable muss einmal neu gebaut werden
   (*Deployments → … → Redeploy*), sonst nutzt die Funktion noch den alten Wert.

Der Build (`tsc -b && vite build`) läuft lokal und auf Vercel ohne Fehler und ohne Warnungen.
Die beiden gelben Hinweise im Vercel-Build-Log (`npm warn Unknown env config "cache-dir"`)
stammen aus der Build-Umgebung von Vercel selbst, nicht aus dem Projekt.

`vercel.json` löst das **SPA-Routing-Problem**: Alle Adressen außer `/api/…` werden auf
`index.html` umgeleitet, damit z. B. ein direkter Aufruf oder Neuladen von `/team/40` nicht mit
404 endet. Zusätzlich werden die Dateien unter `/assets` ein Jahr lang im Browser zwischengespeichert
(ihre Namen enthalten einen Hash und ändern sich bei jeder neuen Version).

## Projektstruktur

```
api/
└── ki.ts          Serverlose Funktion: hält den API-Key, setzt den System-Prompt, ruft Gemini auf
src/
├── komponenten/   Wiederverwendbare UI-Bausteine (Layout, Tabelle, Spielkarte, KI-Bereich, Formular …)
├── seiten/        Eine Komponente pro Route (Tabelle, Spieltag, TeamDetail, Duell …), per React.lazy() geladen
├── hooks/         Custom Hooks: useFetch, useAIStream, useSeitentitel
├── typen/         TypeScript-Interfaces für API-Daten, App-Daten und KI-Nachrichten
├── utils/         API-Zugriff, Streaming, Statistik-Berechnung, Prompts, Formatierung
├── App.tsx        Routen mit Code Splitting
└── main.tsx       Einstiegspunkt mit BrowserRouter
vercel.json        SPA-Routing und Caching auf Vercel
vite.config.ts     Vite-Konfiguration inkl. lokaler Bereitstellung der KI-Funktion
```

## Technische Entscheidungen

**Datenquelle OpenLigaDB.** Sie liefert alle Bundesliga-Daten kostenlos, ohne Registrierung und
erlaubt Aufrufe direkt aus dem Browser. Weil das Projekt ehrenamtlich betrieben wird, speichert
`fetchJSON` Antworten zwei Minuten zwischen; „Erneut versuchen“ holt bewusst frische Daten.

**Drei Zustände über einen Custom Hook.** `useFetch<T>(url)` wird in fünf Seiten verwendet
(Tabelle, Spieltag, aktueller Spieltag, Team, Duell) und liefert `daten`, `isLaden`,
`fehler` und `neuLaden`. Mit `url = null` wird bewusst noch nichts geladen (z. B. bevor das
Duell-Formular abgeschickt ist). Laufende Anfragen werden beim Seitenwechsel per
`AbortController` abgebrochen (Cleanup im `useEffect`). Die Antwort wird zusammen mit ihrer URL
gespeichert – so kann nie eine veraltete Antwort zur falschen Seite angezeigt werden.

**Statistik selbst berechnet.** Bilanz, Heim/Auswärts, Formkurve, Torschützen und direkte Duelle
werden in `utils/statistik.ts` mit `filter`, `map` und `reduce` aus den Spieldaten berechnet.
Duplikate, die in der OpenLigaDB vorkommen können, werden beim Direktvergleich entfernt.

**KI mit echtem Mehrwert statt Chatbox.** Die KI bekommt nicht nur eine Frage, sondern alle
berechneten Kennzahlen als strukturierten Datenblock. Der System-Prompt (Persona, Aufgabe,
Format, Einschränkungen) verbietet, Fakten zu erfinden, und schließt Wett-Tipps aus. Dadurch sind
die Texte überprüfbar: Jede Aussage muss sich auf die angezeigten Zahlen stützen.

**API-Key hinter einer serverlosen Funktion (ESA 3).** In ESA 2 rief der Browser Gemini direkt
auf; der Key stand als `VITE_`-Variable im JavaScript-Bundle und wäre auf einer öffentlichen Seite
für jeden auslesbar gewesen. Jetzt schickt der Browser nur noch die Daten an die eigene Route
`/api/ki`. Die Funktion `api/ki.ts` liest `GEMINI_API_KEY` aus den Umgebungsvariablen, setzt den
System-Prompt selbst (der Browser kann ihn weder sehen noch ändern), begrenzt Anzahl und Länge
der Nachrichten und gibt nur den reinen Antworttext als Stream zurück. So lässt sich die Route
nicht als kostenloser Allzweck-Chatbot missbrauchen. Lokal stellt ein Vite-Plugin dieselbe
Funktion bereit, sodass Entwicklung und Produktion denselben Code nutzen.

**Streaming robust umgesetzt.** Die Funktion liest die Server-Sent Events von Gemini mit einem
Zeilenpuffer, weil ein Datenpaket mitten in einer Zeile enden kann (sonst gehen Wörter verloren),
und filtert interne „Denk“-Teile des Modells heraus. Im Browser liest `utils/aiStream.ts` den
Text-Stream; `useAIStream` kapselt Zustand, Abbruch und Fehler, die Tokens werden mit der
funktionalen Update-Form `setText(alt => alt + token)` angehängt. Kommt 45 Sekunden lang kein
Text (oder dauert die Antwort länger als 120 Sekunden), bricht die App mit einem verständlichen
Hinweis ab, statt endlos zu laden.

**Benutzerfreundliche Fehlermeldungen.** Weder die Fußball-API noch Gemini zeigen ihre rohen
Fehlertexte in der Oberfläche. `fetchJSON` und die KI-Funktion übersetzen jeden Fehlerfall
(keine Verbindung, Server nicht erreichbar, Daten nicht lesbar, KI überlastet, Kontingent
erschöpft, Zeitlimit) in einen deutschen Satz mit Handlungsempfehlung; technische Details landen
nur im Server-Log.

**Code Splitting.** Die Startseite (Tabelle) wird sofort geladen, alle anderen Seiten
(Spieltag, aktueller Spieltag, Team, Duell, 404) per `React.lazy()` erst beim Aufruf. Eine
`Suspense`-Grenze im Layout zeigt währenddessen eine Ladeanzeige, Kopf- und Fußzeile bleiben
stehen. Schlägt das Nachladen fehl (z. B. nach einem neuen Deployment), zeigt `ladeSeite()` einen
Hinweis mit Neu-laden-Knopf statt einer weißen Seite.

**KI-Anbieter austauschbar.** Die App arbeitet intern mit einem anbieterneutralen
Nachrichtenformat (`user`/`assistant`). Nur `api/ki.ts` kennt die Gemini-API und wandelt das Format
um. Ursprünglich war OpenAI geplant; der Wechsel zu Gemini betraf nur eine Datei. Als Modell ist
ein Google-Alias voreingestellt (`gemini-flash-lite-latest`), damit die App nicht ausfällt, wenn
Google ältere Modellversionen abschaltet.

**Antwortzeit und Ausfallsicherheit der KI.** Beim Testen traten zwei Probleme auf: Das Modell
„dachte“ standardmäßig so gründlich nach, dass selbst eine Ein-Wort-Antwort über 20 Sekunden
brauchte, und zeitweise meldete Google für `gemini-flash-latest` „high demand“ (HTTP 503) – in der
App hüpften die Ladepunkte dann scheinbar endlos. Gelöst wurde das (heute in `api/ki.ts`):
Die Anfrage setzt eine niedrige Denkstufe (`thinkingConfig.thinkingLevel: 'low'`), weil für das
Zusammenfassen vorgegebener Zahlen kein tiefes Nachdenken nötig ist. Ist ein Modell überlastet,
das Kontingent erschöpft oder das Modell nicht verfügbar (503, 429, 500, 404), probiert die App
automatisch Ausweichmodelle. Kennt ein Modell die Denkstufe nicht, wird die Anfrage ohne sie
wiederholt. Eine erneute Messung in ESA 3 (Antwort-Header `X-KI-Modell` zeigt das verwendete
Modell) ergab: `gemini-flash-latest` brauchte selbst für einen einzigen Satz rund 19 Sekunden,
`gemini-flash-lite-latest` rund 4 Sekunden. Seitdem ist Flash-Lite das Standardmodell;
`gemini-flash-latest` und `gemini-2.5-flash` dienen als Ausweichmodelle.

**Barrierefreiheit von Beginn an.** Semantisches HTML, Skip-Link, `aria-label` an der
Navigation, Tabellen mit `caption` und `scope`, Formular mit `label`, `aria-invalid` und
`aria-describedby` für Fehlermeldungen, `role="status"`/`role="alert"` für Lade- und
Fehlerzustände, `aria-live` für die KI-Antwort, sichtbarer Fokus und Rücksicht auf
`prefers-reduced-motion`. Informationen werden nie nur über Farbe vermittelt (z. B. Formkurve mit
Buchstaben, Tabellenzonen mit Screenreader-Text).

**Responsive Design und Qualitätsprüfung (ESA 3).** Mobile First mit Breakpoint bei 768 px; unter
400 px blendet die Tabelle die Spalte „Spiele“ aus und rückt enger zusammen, damit Tordifferenz und
Punkte ohne seitliches Scrollen sichtbar bleiben. Geprüft wurde automatisiert (Playwright) bei
320, 375, 768 und 1280 px auf allen Seiten: kein horizontaler Scrollbalken. Ein axe-Test
(WCAG 2.2 A/AA inkl. Farbkontrast) fand keine Verstöße, alle interaktiven Elemente sind per
Tab-Taste mit sichtbarem Fokus erreichbar. Für bessere Lighthouse-Werte reserviert der
Inhaltsbereich seine Höhe (keine Layout-Verschiebung beim Laden), die Verbindung zur Fußball-API
wird per `preconnect` vorbereitet, und Wappen werden mit fester Größe und `loading="lazy"`
eingebunden.

**Sicherheit des API-Keys.** Lokal liegt der Key in `.env` (über `.gitignore` ausgeschlossen),
auf Vercel als Umgebungsvariable. Im Repository liegt nur `.env.example`, im Browser-Bundle gar
nichts mehr. Die Route `/api/ki` nimmt nur POST-Anfragen mit begrenztem Umfang an.

## Aufgabenverteilung

Einzelarbeit von Thomas Kluczny (ESA 2 und ESA 3). Alle Teile – Konzept, Umsetzung, Test,
Deployment und Dokumentation – liegen in einer Hand.

## Dokumentation des KI-Einsatzes

### KI in der Anwendung

- **Modell:** Google Gemini laut `GEMINI_MODEL` (Standard: Alias `gemini-flash-lite-latest`;
  bei Überlastung automatisch `gemini-flash-latest` bzw. `gemini-2.5-flash`), Endpunkt
  `streamGenerateContent` mit Server-Sent Events, niedrige Denkstufe für kurze Antwortzeiten
- **Zweck:** Formanalyse eines Teams und neutrale Duell-Vorschau
- **Aufruf:** nur über die eigene serverlose Funktion `api/ki.ts`; der Browser sieht weder Key
  noch System-Prompt
- **Gesendete Daten:** ausschließlich öffentliche Fußballstatistiken aus der OpenLigaDB und der
  feste System-Prompt – keine personenbezogenen Daten der Nutzerinnen und Nutzer. (Im Gratis-Tarif
  darf Google Eingaben zur Verbesserung seiner Dienste nutzen; deshalb werden keine persönlichen
  Daten übertragen.)
- **Kennzeichnung:** Alle KI-Texte sind sichtbar als „KI-generiert“ markiert und mit dem Hinweis
  versehen, dass KI Fehler machen kann
- **Kostenkontrolle:** kostenloses Kontingent der Gemini-API, Antwortlänge über `maxOutputTokens`
  begrenzt; die KI wird nur auf
  Knopfdruck aufgerufen, nicht automatisch beim Laden

### KI bei der Entwicklung

| Werkzeug | Wofür | Umgang mit dem Ergebnis |
|---|---|---|
| **Claude (Anthropic)** | Themenfindung und Konzept, Projektstruktur, Erstellung des Großteils des Quellcodes (Komponenten, Hooks, Streaming, Statistik, CSS), Prüfung der API-Struktur, Entwurf dieser README | Code Schritt für Schritt übernommen, lokal getestet und nachvollzogen; Konzeptentscheidungen (Thema, Liga, Funktionsumfang, KI-Anbieter) selbst getroffen |
| **Claude (Anthropic), ESA 3** | Umbau auf die serverlose KI-Funktion, Code Splitting, Fehlerbehandlung mit Zeitlimit, Vercel-Konfiguration, automatisierte Prüfungen (Playwright, axe, Lighthouse), Entwurf der README-Ergänzungen | Entscheidungen zu Plattform (Vercel) und Schutz des Keys (serverlose Funktion statt Key im Browser) selbst getroffen; Deployment, Umgebungsvariablen und Lighthouse-Messung auf der Live-URL selbst durchgeführt |

Konkrete Fälle, in denen Vorlagen nicht unverändert übernommen, sondern angepasst wurden:

- Der `useAI`-Hook aus Modul 05 hängt die Benutzernachricht mehrfach an den Verlauf an. Der
  eigene Hook `useAIStream` sendet stattdessen die vollständig aufgebauten Nachrichten genau
  einmal.
- Die Streaming-Funktion aus Modul 05 verarbeitet jedes Datenpaket isoliert. Ergänzt wurde ein
  Zeilenpuffer, damit an Paketgrenzen zerschnittene Zeilen nicht verloren gehen, sowie ein
  Abbruch per `AbortController`.
- Die Beispiele in Modul 05 nutzen das OpenAI-Format. Für Gemini wurde der Aufruf auf
  `streamGenerateContent?alt=sse` umgestellt, der Key wird im Header `x-goog-api-key` statt in der
  URL übergeben, und leere oder blockierte Antworten erzeugen eine verständliche Fehlermeldung.

### Eigene Tests und Erfahrungen

- **Getestet** wurden alle Seiten lokal mit echten Daten der Saison 2026/27: Tabelle, Blättern
  zwischen Spieltagen, Teamseiten (z. B. FC Bayern München, Hamburger SV), die Duell-Vorschau
  (z. B. 1. FC Köln gegen Bayer 04 Leverkusen) sowie das Formular mit ungültigen Eingaben
  (kein Team gewählt, zweimal dasselbe Team).
- **KI-Texte nachgeprüft:** Die Aussagen der KI wurden stichprobenartig mit den angezeigten Zahlen
  verglichen – etwa Punkte aus Siegen und Remis, die Reihenfolge der Formkurve oder die Summe der
  direkten Duelle. Erfundene Fakten sind dabei nicht aufgefallen; die Vorgabe „nur gelieferte
  Daten verwenden“ im System-Prompt hat sich bewährt.
- **Problem beim Testen:** Die KI-Analyse schien zunächst endlos zu laden. Die Ursache lag nicht
  im eigenen Code, sondern bei der API (lange Denkzeit des Modells, zeitweise Überlastung). Die
  Lösung – niedrige Denkstufe und Ausweichmodelle – ist oben unter „Antwortzeit und
  Ausfallsicherheit der KI“ beschrieben.
- **Erkenntnis:** KI-generierter Code spart viel Zeit, muss aber verstanden und mit echten Daten
  getestet werden. Fehler zeigen sich oft erst im Zusammenspiel mit externen Diensten.
- **Sicherheit:** Beim Erstellen von Screenshots wurde der API-Key einmal versehentlich sichtbar.
  Der Key wurde daraufhin in Google AI Studio gelöscht und durch einen neuen ersetzt.

## Persönlicher Rückblick

<!-- max. 200 Wörter – bitte selbst lesen und in eigenen Worten anpassen -->

In diesem Semester bin ich von einer statischen HTML-Seite (ESA 1) zu einer live geschalteten
React-Anwendung mit TypeScript, externer API und KI-Funktion gekommen. Am meisten gelernt habe ich
über das Zusammenspiel der Teile: Komponenten und Props, Hooks mit sauberem Abhängigkeits-Array,
die drei Ladezustände, Routing, Git mit Remote-Repository und zuletzt Deployment mit
Umgebungsvariablen. Besonders aufschlussreich war, wie viel bei externen Diensten schiefgehen
kann: Die KI wirkte anfangs „kaputt“, obwohl der eigene Code stimmte – Messen statt Raten hat das
Problem gelöst. Auch beim API-Key habe ich gelernt, dass `.gitignore` allein nicht reicht: Ein
Screenshot mit sichtbarem Key und die Frage, wo der Key im Browser landet, haben mir gezeigt,
warum eine serverlose Funktion nötig ist.

Beim nächsten Projekt würde ich die technischen Grundentscheidungen (KI-Anbieter, Hosting, Schutz
des Keys) früher treffen, statt sie nachträglich umzubauen. Außerdem würde ich KI-generierten Code
noch konsequenter Schritt für Schritt nachvollziehen und von Anfang an automatisierte Tests
schreiben, damit ich Änderungen selbstständiger und sicherer umsetzen kann.

## Bekannte Grenzen

- Die OpenLigaDB wird von Freiwilligen gepflegt; Ergebnisse können mit Verzögerung erscheinen.
- Die direkten Duelle umfassen nur Bundesliga-Spiele, die in der OpenLigaDB erfasst sind.
- KI-Texte können trotz Daten-Vorgabe ungenau sein und ersetzen keine eigene Recherche.
  Das schnelle Flash-Lite-Modell hält Längenvorgaben nicht immer exakt ein und macht vereinzelt
  kleine Tippfehler – dafür antwortet es in wenigen Sekunden statt in 20.
- Die KI-Route hat keine Begrenzung pro Besucher (Rate Limit); bei sehr vielen Anfragen ist das
  Gratis-Kontingent schneller erschöpft. Die App zeigt dann einen Hinweis.
- Automatisierte Tests sind nicht Teil des Repositorys; geprüft wurde mit Playwright-, axe- und
  Lighthouse-Läufen während der Entwicklung.

## Datenquelle und Lizenz

Fußballdaten: [OpenLigaDB](https://www.openligadb.de), lizenziert unter der
[Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/).
Vereinswappen werden über die von der OpenLigaDB gelieferten Links (Wikimedia) eingebunden.
