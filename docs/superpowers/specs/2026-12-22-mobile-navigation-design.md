# Mobile Ansicht: Navigation unten, kompakte Spielzeilen, schlanke Detailansicht

Stand: 22.12.2026. Navigation, Spielzeilen und Detailansicht wurden vom Nutzer anhand von Bildern ausgewählt. Die mit „Vorschlag“ markierten Punkte und der Entwurf als Ganzes warten auf Freigabe.

## Ziel

Auf dem Telefon soll kein Platz verschenkt werden. Auslöser war der Footer: 62 pt für selten gebrauchte Einstellungen, auf dem iPhone zeitweise 121 pt. Die Liste der Spiele beginnt heute erst bei 212 pt.

**Nicht-Ziele:** Desktop ab 961 px, beide Dashboard-Einbettungen, Team- und Spielerprofile, Backend und Worker bleiben unverändert.
**Misslungen wäre es**, wenn eine vorhandene Funktion verschwindet, Ausfälle der Datenquelle unsichtbar werden oder Tippflächen kleiner als 44 × 44 pt werden.

## Vorgehen

- **Gewählt (Vorschlag):** Eigene Telefonansicht auf Basis des vorhandenen Zustands (Filter, Datum, Einstellungen, Detailstapel). Gilt für die eigenständige App unter 961 px. Geringstes Risiko für Desktop und Dashboard.
- Gleiche Gestaltung auf allen Größen: einheitlicher, verändert aber das abgenommene Desktop-Layout und das Dashboard mit.
- Neuaufbau mit Router: sauberere Adressen, aber viel Umbau ohne sichtbaren Gewinn für diese Aufgabe.

## 1. Navigation unten (gewählt: Variante B)

- Vier Einträge mit Symbol und Text: Spiele, Live, Favoriten, Einstellungen. Höhe 50 pt plus unterer Systembereich, zusammen 70 pt auf dem iPhone 15.
- Spiele, Live und Favoriten setzen den vorhandenen Filter. Die Filterzeile oben entfällt auf dem Telefon.
- Live zeigt die Zahl laufender Spiele des gewählten Tages als rotes Zeichen, bei null keines.
- Vorschlag: Live springt immer auf heute, weil an anderen Tagen nichts läuft.
- Ein Tipp auf einen Eintrag schließt eine offene Suche. Bei offener Tastatur bleibt die Leiste wie bisher ausgeblendet; die Detailansicht liegt darüber.
- Der aktive Eintrag ist farblich und für Vorleseprogramme (`aria-current`) erkennbar.

## 2. Einstellungen (Vorschlag, als Bild gezeigt)

- Eigene Seite mit sichtbarer Navigation. Gruppen: Wettbewerbe (Auswahl, Reihenfolge), Mitteilungen, Darstellung (Design Auto/Hell/Dunkel, Sprache), Daten (zuletzt aktualisiert).
- Auswahl und Reihenfolge öffnen Unterseiten mit den vorhandenen Bedienelementen und einem Zurück-Knopf. Zurücksetzen bleibt in der Auswahl.
- Der Statustext der Mitteilungen bleibt erhalten. Gespeicherte Einstellungen bleiben gültig.
- Hinweise zu Offline, Ausfall und Teilausfall stehen weiterhin über der Spielliste, nicht nur in den Einstellungen.

## 3. Spielzeilen (gewählt: Stil 1 „Kompakt“)

- Zeile 48 pt: Heim rechtsbündig, Wappen 24 pt, Mitte 64 pt, Wappen, Gast, Stern.
- Mitte: vor dem Spiel die Anstoßzeit, sonst der Spielstand und darunter Minute, Halbzeit oder Ende. Live in Akzentfarbe, Minute rot. Verschoben und Abgesagt stehen ebenfalls in der Mitte.
- Sieger fett, Platzverweise neben dem Namen, Hinweiszeile unter der Paarung bleiben.
- Ligazeile 36 pt sichtbar, Tippflächen reichen darüber hinaus auf 44 pt. Ein Tipp auf den Liganamen klappt weiterhin ein und aus; Pfeil und Zahl der Spiele erscheinen nur bei eingeklappten Ligen.
- Rennen und Kampfsport ohne zweite Seite behalten die Zeit links. Darts behält seine zweizeilige Darstellung mit Sätzen und Legs, weil diese Werte nicht in die schmale Mitte passen.

## 4. Detailansicht (gewählt: Variante A „Schlank“)

- Kopfzeile 44 pt: links zurück mit dem Namen des Ursprungs (Spiele, Live, Favoriten), Mitte Flagge und Wettbewerb, rechts Stern für dieses Spiel (Vorschlag, neu in der Detailansicht).
- Darunter Wappen 44 pt mit vollem Namen, Spielstand 38 pt, Minute. Die doppelte Überschrift mit beiden Vereinen entfällt sichtbar und bleibt für Vorleseprogramme erhalten.
- Tiefer liegende Seiten (Verein, Spieler) behalten „eine Ebene zurück“ links und „Schließen“ rechts.
- Verlauf: Minute in der Mitte, Heim links, Gast rechts, Reihenfolge wie bisher ab Anpfiff. Stadion, Zuschauer und Schiedsrichter als ruhige Tabelle darunter.
- Reiter bleiben beim Scrollen oben stehen.

## 5. Kleine Korrekturen

- Dunkle Wappen (z. B. Tottenham) erhalten im Dunkelmodus eine feine helle Kontur.
- Hover-Farben gelten nur für Geräte mit Maus, damit Pfeile und Zeilen nach dem Antippen nicht markiert bleiben.
- iOS 27.3 meldet nach manchen Aktionen, vermutlich nach dem Drehen, eine um 59 pt zu kleine Höhe ([WebKit 313800](https://bugs.webkit.org/show_bug.cgi?id=313800)). Der Bereich lässt sich nach den Berichten nicht mit Inhalt füllen. Der Seitenhintergrund bekommt deshalb die Farbe der Navigation, damit kein abgesetzter Streifen entsteht. Prüfung nur auf dem echten Gerät möglich.

## Abnahme

- 320, 393 und 430 px, Querformat, hell und dunkel, Deutsch und Englisch; dazu Desktop und beide Einbettungen im Vergleich zu vorher.
- Rückwege, Suche, Favoriten, Einklappen, Offline- und Fehlerhinweise funktionieren wie bisher.
- `npm test`, `npm run build` und `dotnet build backend/App.Api` laufen durch.
- Veröffentlichung (Merge nach `main`) erst nach Sichtung der Bilder und ausdrücklicher Zustimmung.

## Offen für die Umsetzung

Aufteilung der Komponenten, genaue Farbwerte im hellen Design und Übergänge entscheidet die Umsetzung anhand des vorhandenen Codes.
