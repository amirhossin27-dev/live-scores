# Mobile Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Telefonansicht mit Navigation unten, kompakten Spielzeilen, schlanker Detailansicht und eigener Einstellungsseite.

**Architecture:** Der vorhandene Zustand in `SportsWidget` bleibt die einzige Quelle. `phone = hasUtility && !useWideScreen()` schaltet auf neue Darstellungskomponenten; alle neuen Regeln stehen in `mobile.css` und hängen an `.is-phone` oder `.sports-detail-drawer[data-layout=phone]`.

**Tech Stack:** React 19, TypeScript, Vite, Vitest/Testing Library, CSS.

**Spec:** `docs/superpowers/specs/2026-12-22-mobile-navigation-design.md`

## Global Constraints

- Desktop ab 961 px, volle Einbettung und Kompakteinbettung bleiben im DOM und im Bild unverändert.
- Tippflächen mindestens 44 × 44 pt. Deutsch und Englisch. Hell, dunkel und automatisch.
- Offline, Ausfall und Teilausfall bleiben über der Liste sichtbar. Keine Live-Daten im Service Worker.
- Keine neuen Abhängigkeiten.

## Review Focus

1. Live an einem anderen Tag: springt auf heute; zurück zu Spiele zeigt wieder den vorherigen Tag.
2. Keine Wettbewerbe ausgewählt: der Knopf in der leeren Liste öffnet direkt die Auswahl.
3. Offene Suche und Tipp auf die Navigation: Suche schließt, Ziel öffnet sich.
4. Spiel aus der Suche: Zurück heißt „Suche“, nicht „Spiele“.
5. Lange Namen, Basketball-Ergebnisse, Verschoben/Abgesagt: nichts läuft über den Rand.

### Task 1: Navigation und Einstellungen

**Files:** Create `src/components/useReportedHeight.ts`, `src/components/AppearanceSettings.tsx`, `src/features/overview/MobileNav.tsx`, `src/features/overview/MobileSettings.tsx`, `src/features/overview/SportsSettings.tsx`, `src/features/overview/mobile.css`, `src/features/overview/MobileView.test.tsx`; modify `SportsUtilityBar.tsx`, `SportsWidget.tsx`, `App.tsx`, `App.test.tsx`, `main.tsx`.

**Interfaces:**
- `MobileNav({ language, active, liveCount, onSelect, onHeightChange })`, `type MobileSection = 'all' | 'live' | 'favorites' | 'settings'`
- `MobileSettings({ page, onPage, appearance, updated, notifications, choice, order, … })`, `type SettingsPage = 'main' | 'choice' | 'order'`
- `SportsWidget` erhält zusätzlich `appearanceSettings?: ReactNode`

- [ ] Tests zuerst: vier Einträge und `aria-current`; keine Filterzeile und keine App-Werkzeuge; Live-Zahl; Live springt auf heute und zurück; Einstellungen mit Unterseiten; Suche schließt; leere Auswahl führt zur Auswahlseite
- [ ] Umsetzen, `npx vitest run src/App.test.tsx src/features/overview/MobileView.test.tsx`, Commit

### Task 2: Spielzeilen

**Files:** `SportsWidget.tsx` (`MatchRow`, Ligazeile), `mobile.css`.

- [ ] Klasse `has-score` nur bei vorhandenem Ergebnis, Zahl der Spiele nur bei eingeklappter Liga auf dem Telefon; Test; Commit

### Task 3: Detailansicht

**Files:** `SideDrawer.tsx`, `ScoreLayout.ts` (`DetailOrigin`), `sportsMatchNav.ts` (`MatchStar`), `MatchDetails.tsx`, `CompetitionPanel.tsx`, `SportsSearch.tsx`, `mobile.css`.

- [ ] Tests: Zurück mit Ursprung, Name des Dialogs unverändert, Stern schaltet Favorit, Unterseite zeigt Zurück und Schließen, Zuschauer in der Tabelle; Umsetzung; Commit

### Task 4: Korrekturen und Prüfung

- [ ] Hover-Regeln in `@media (hover: hover)`, Wappenkontur im Dunkelmodus, Seitenhintergrund wie Navigation
- [ ] Bilder bei 320, 393, 430 und 852 × 393 sowie Desktop und beide Einbettungen im Vergleich mit `main`
- [ ] `npm test`, `npm run build`, Pull Request
