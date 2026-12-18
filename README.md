# Live Scores

Eigenstaendige iPhone-Web-App und eingebettete Dashboard-Ansicht. Die App ist die fuehrende Quelle der Oberflaeche; das Company Dashboard zeigt die veroeffentlichte Version und enthaelt keine zweite Kopie dieser Ansicht.

- App: https://amirhossin27-dev.github.io/live-scores/
- Kompakt: https://amirhossin27-dev.github.io/live-scores/?embed=1&view=compact&lang=de
- Repository: https://github.com/amirhossin27-dev/live-scores

## Lokal starten

Voraussetzungen: Node.js 24+, .NET SDK 10.

```powershell
npm ci
dotnet run --project backend/App.Api --urls http://localhost:5181
# In einem zweiten Terminal:
npm run dev
```

Die lokale App nutzt die API automatisch. Fuer eine andere Adresse: `.env.example` nach `.env.local` kopieren und VITE_API_BASE_URL setzen.

## Pruefen

```powershell
npm test
npm run test:backend
npm run build
dotnet build backend/App.Api -c Release
```

Für lokale Tests mit den ergänzenden Profilen aus OpenFootballBase wird zuerst der Datenexport ausgeführt. Voraussetzung ist Python 3.11 oder neuer mit `duckdb==2.0.1`. GitHub Pages erzeugt die Dateien vor dem Build automatisch.

```powershell
python scripts/export-open-football-base.py
npm run build
```

Falls das Archiv `data-1.46.2` mit HTTP 404 antwortet, übernimmt das Skript die beiden bereits veröffentlichten Profilexporte für 2026/27 von GitHub Pages. Es prüft beide SHA-256-Werte vor dem Schreiben. Ist auch diese Quelle nicht verfügbar, kann ein vorhandenes Originalarchiv mit `--archive` verwendet werden.

Der Export beschränkt sich auf die Bundesliga und 2. Bundesliga der im Skript angegebenen Saison. Für eine Aktualisierung werden Release, SHA-256 und bei Saisonwechsel die Saison im Skript angepasst. Die Profile verlinken den Datenstand, die Wikipedia-Revisionen und die CC-BY-SA-4.0-Lizenz. [OpenFootballBase-Daten](https://github.com/florentfougeres/OpenFootballBase-Data)

## Kostenlos veroeffentlichen

GitHub Actions prueft Tests und Builds und veroeffentlicht `main` ueber GitHub Pages. Ein erstes Render-Deployment braucht einen persoenlichen Render-Login und die Verbindung dieses Repositories.

[API kostenlos bei Render bereitstellen](https://render.com/deploy?repo=https://github.com/amirhossin27-dev/live-scores)

Die Datei `render.yaml` legt ausschliesslich einen Service im Tarif **free** an, ohne Datenbank, Disk oder kostenpflichtige Zusatzdienste. Render kann nach Inaktivitaet schlafen; der erste Abruf braucht dann laenger. Das Stundenkontingent wird mit anderen kostenlosen Services im Workspace geteilt. Bei Erreichen eines kostenlosen Limits koennen Dienste pausieren. Kein Tarifupgrade ohne ausdrueckliche Zustimmung.

Nach dem Deployment die tatsaechliche `https://...onrender.com`-Adresse in `public/config.js` unter `apiBaseUrl` eintragen und committen. Diese Datei enthaelt nur oeffentliche Konfiguration, niemals Tokens oder Passwoerter. Die App wird automatisch neu veroeffentlicht. CORS ist auf `https://amirhossin27-dev.github.io` begrenzt; fuer andere Frontends `ALLOWED_ORIGINS` in Render anpassen.

## iPhone

App-Link in Safari oeffnen, Teilen -> Zum Home-Bildschirm -> ggf. Als Web-App oeffnen. Jede App hat ein eigenes Manifest, Icon und einen eigenen Service-Worker-Bereich. Der Offline-Cache speichert nur die Oberflaeche, niemals Live-Daten. Internet bleibt fuer Kurse/Ergebnisse erforderlich.

## Dashboard-Einbettung

Das Dashboard verwendet `?embed=1&view=compact&lang=de&theme=dark&parentOrigin=<Dashboard-Origin>`. Ohne `view=compact` erscheint die volle Ansicht. Elternfenster und App kommunizieren nur mit konkreter Herkunft, niemals mit `*`. Das Dashboard prueft sowohl Origin als auch das sendende iframe; Hoehen sind auf 240..2200 Pixel begrenzt. Der Host bietet immer einen separaten App-Link als Ausweichmoeglichkeit.

## Push-Mitteilungen

Bei Tor, aberkanntem Tor, Roter und Gelb-Roter Karte in Favoritenspielen (Fussball) schickt ein Cloudflare Worker (`worker/`, Gratistarif) eine Web-Push-Mitteilung, auch bei geschlossener App. Er prueft jede Minute per Cron, weckt Render nur rund um die Anstosszeiten und speichert Abos, Favoriten und Spielstaende in einem Durable Object. Auf dem iPhone geht das ab iOS 16.4 und nur in der vom Home-Bildschirm geoeffneten App. Einschalten unter Einstellungen; die Statuszeile darunter zeigt, ob der Waechter laeuft und das Geraet registriert ist.

Einmalige Einrichtung:

```powershell
cd worker
npm ci
npx wrangler login              # eigenes, kostenloses Cloudflare-Konto
npm run vapid                   # erzeugt das Schluesselpaar
npx wrangler secret put VAPID_PRIVATE_KEY   # privaten JWK einfuegen, nie committen
# oeffentlichen Schluessel in wrangler.jsonc (vars.VAPID_PUBLIC_KEY) eintragen
npm run deploy
```

Danach `pushWorkerUrl` (die `https://...workers.dev`-Adresse) und `vapidPublicKey` in `public/config.js` eintragen. Pruefen: `GET <pushWorkerUrl>/health` zeigt den letzten Cron-Lauf. Tests: `npm test --prefix worker`.

## Einstellungen und Daten

Favoriten, Watchlist und Zeichnungen bleiben im jeweiligen Browser; kein Login und keine geraeteuebergreifende Synchronisation. Die API liest ausschliesslich oeffentliche Sport-/Marktdaten. Keine Firmenkonten, Mitarbeiterdaten, Datenbanken oder geheimen Schluessel aus dem Company Dashboard sind enthalten. Die bisherigen teils inoffiziellen Datenquellen koennen Anfragen begrenzen oder ausfallen; Verfuegbarkeit und Echtzeit sind nicht garantiert.

## Darts – PDC-Weltmeisterschaft

Die Standardauswahl enthält die PDC-WM. Bei gespeicherter eigener Auswahl lässt sie sich unter **Wettbewerbe auswählen → Darts** aktivieren. Quelle der Darts-Daten ist [OpenLigaDB](https://www.openligadb.de/) unter [ODbL 1.0](https://www.openligadb.de/lizenz). Die Community meldet Spielplan, Sätze und teilweise Legs. Verzögerungen und Lücken sind möglich. Restpunkte und Wurfrecht sind nicht enthalten. Die [PDC nennt das Format je Runde](https://www.pdc.tv/news/2026/december/10/2026-27-paddy-power-world-darts-championship-preview).

In den Spielinfos steht die Platzierung vor Beginn der jeweiligen WM. Die Datei `src/features/overview/pdcRankings.ts` enthält die Ränge der Teilnehmer nach den Players Championship Finals [2025](https://dartsnews.com/pdc/pdc-order-of-merit-update-luke-littler-extends-lead-over-humphries-at-the-top-as-aspinall-climbs-back-into-top-16) und [2026](https://dartsnews.com/pdc/pdc-order-of-merit-update-michael-van-gerwen-back-in-top-six-as-martin-schindler-rockets-up-towards-top-10-after-historic-triumph). Spieler ohne bestätigte Platzierung erscheinen ohne Klammer. Für jede neue Ausgabe einen eigenen Stand mit den vollständigen Spielernamen aus OpenLigaDB hinterlegen. Die Spielinfos wählen anhand der verfügbaren Breite zwischen vollen Namen, abgekürzten Vornamen und zwei Zeilen mit je einem Spieler.

Der Worker bedient `darts/pdc-world` im normalen Tagesabruf. Ein eigenes benanntes Durable Object pro Ausgabe bündelt alle Abrufe gemäß den [Nutzungsbedingungen](https://www.openligadb.de/nutzungsbedingungen). Die Ligenkürzel wechseln. Für die WM 2025/26 gilt `PDCWM/2026`, für 2026/27 `PDCDWM/2027`. Für die nächste Ausgabe in `worker/src/pdc.ts` den Zeitraum und das verifizierte Kürzel ergänzen und Rundenformat sowie Leg-Kommentare prüfen.

**Lokaler Test** direkt im Verzeichnis `worker` mit `npx wrangler dev --local --port 8793`. Für die .NET-API vor dem Start `$env:SCORES_WORKER_URL='http://127.0.0.1:8793'` setzen. Mit `$env:VITE_API_BASE_URL='http://localhost:5181'` vor `npm run dev` nutzt auch die Tagesübersicht diese lokale API. Ohne diese Variablen nutzt die veröffentlichte App den öffentlichen Worker.

**Veröffentlichung** zuerst den Worker aktualisieren, anschließend die App und die .NET-API. Der vorherige Worker lehnt Anfragen mit der neuen Wettbewerbs-ID ab.

## Herkunft

Gezielte Auskopplung der vorhandenen Live Scores-Funktionen aus dem Company Dashboard (Stand 14.11.2026). Kuenftige Aenderungen erfolgen hier. Eine gemeinsame Daten-API allein uebertraegt keine UI-Aenderungen; die Dashboard-Einbettung tut dies nach Veroeffentlichung und Neuladen.
