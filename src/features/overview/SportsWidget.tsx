import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, DragEvent, ReactNode } from 'react'
import './sports.css'
import './compactOverview.css'
import { DatePicker } from '../../components/DatePicker'
import type { Language } from '../../types/platform'
import { Flag } from './Flag'
import { pdcId } from '../../../shared/scoreboard'
import { PdcColumns, PdcCredit, PdcMatches, PdcRow } from './Pdc'
import { MatchDetails } from './MatchDetails'
import { localeFor } from './overviewCopy'
import { CompetitionPanel } from './CompetitionPanel'
import { SearchProfile, SportsSearch, type MatchResult, type SearchResult } from './SportsSearch'
import { ScoreLayout, useWideScreen } from '../../components/ScoreLayout'
import { SportsUtilityBar } from './SportsUtilityBar'
import type { SportsMatch, SportsSide } from './sportsApi'
import { competitionById, competitionCountry, competitionName, groupLabels, hasStandings, maxCompetitions, presetSelection, sportsCatalog, sportsGroups } from './sportsCatalog'
import type { SportsCompetition } from './sportsCatalog'
import { useSportsScores } from './sportsHooks'
import { teamName } from './sportsNames'
import { favoriteKey, readFavoriteCompetitions, readSportsFavorites, saveFavoriteCompetitions, saveSportsFavorites, readSportsSelection, saveSportsSelection } from './sportsPrefs'
import type { SportsFavorite } from './sportsPrefs'
import { NotificationSettings } from '../notifications/NotificationSettings'
import { usePushSync } from '../notifications/usePushSync'
import { readViewOptions } from '../../runtime.mjs'

const copy = {
  de: {
    eyebrow: 'Sport',
    title: 'Live-Ergebnisse',
    live: 'Live',
    all: 'Alle',
    settings: 'Wettbewerbe auswählen',
    previous: 'Vorheriger Tag',
    next: 'Nächster Tag',
    today: 'Heute',
    backToday: 'Zurück zu heute',
    yesterday: 'Gestern',
    tomorrow: 'Morgen',
    loading: 'Ergebnisse werden geladen …',
    retry: 'Erneut versuchen',
    tools: 'App-Werkzeuge',
    openSearch: 'Suche öffnen',
    closeSearch: 'Suche schließen',
    loadingShort: 'Lädt …',
    unavailableShort: 'Kein Datenstand',
    savedShort: (stamp: string) => `Gespeichert · ${stamp}`,
    offlineShort: (stamp: string) => `Offline · ${stamp}`,
    refreshing: 'Wird aktualisiert …',
    saved: (stamp: string) => `Gespeicherte Ergebnisse vom ${stamp}.`,
    offlineSaved: (stamp: string) => `Offline · gespeicherte Ergebnisse vom ${stamp}.`,
    offlineEmpty: 'Du bist offline. Für diesen Spieltag sind keine Ergebnisse gespeichert.',
    slow: 'Der Abruf dauert länger. Bereits gespeicherte Ergebnisse erscheinen beim nächsten Öffnen sofort.',
    down: 'Die Ergebnisse sind gerade nicht erreichbar.',
    stale: 'Aktualisierung fehlgeschlagen – zuletzt geladene Ergebnisse.',
    partial: (count: number) => `${count} ${count === 1 ? 'Wettbewerb konnte' : 'Wettbewerbe konnten'} nicht aktualisiert werden.`,
    noSelection: 'Keine Wettbewerbe ausgewählt.',
    noMatches: 'An diesem Tag keine Spiele in deinen Wettbewerben.',
    skipped: 'Heute keine Spiele – der nächste Tag mit Spielen wird gezeigt.',
    noLive: 'Gerade läuft nichts live.',
    pick: 'Wettbewerbe auswählen',
    updated: (time: string) => `Stand ${time}`,
    winner: 'Sieg',
    postponed: 'Verschoben',
    canceled: 'Abgesagt',
    halftime: 'HZ',
    ended: 'Ende',
    extraTime: 'n. V.',
    penalties: 'n. E.',
    settingsIntro: (count: number) => `Wähle die Wettbewerbe, deren Ergebnisse du sehen willst (${count} von ${maxCompetitions}). Die Auswahl gilt nur für diesen Browser.`,
    boxing: 'Boxen ist nicht dabei: Dafür gibt es keine frei verfügbare Datenquelle.',
    reset: 'Standard',
    done: 'Fertig',
    order: 'Reihenfolge',
    orderHint: 'Ziehe die Wettbewerbe an die gewünschte Stelle oder nutze die Pfeile. Die Reihenfolge bleibt in diesem Browser gespeichert.',
    moveUp: (name: string) => `${name} nach oben`,
    moveDown: (name: string) => `${name} nach unten`,
    moved: (name: string, place: number, count: number) => `${name} steht jetzt an Stelle ${place} von ${count}.`,
    choose: 'Wettbewerbe',
    group: 'Spielplan',
    details: (home: string, away: string) => `Statistik ${home} gegen ${away}`,
    favorites: 'Favoriten',
    addFavorite: (name: string) => `${name} als Favorit merken`,
    removeFavorite: (name: string) => `${name} aus den Favoriten nehmen`,
    noFavorites: 'An diesem Tag spielt keiner deiner Favoriten.',
    addFavoriteLeague: (name: string) => `${name} als Favorit merken (alle Spiele)`,
    removeFavoriteLeague: (name: string) => `${name} aus den Favoriten nehmen`,
    red: (count: number) => (count === 1 ? 'Rote Karte' : `${count} Rote Karten`),
    yellowRed: (count: number) => (count === 1 ? 'Gelb-Rote Karte' : `${count} Gelb-Rote Karten`),
    openTable: (name: string) => `Tabelle: ${name}`,
    bracket: 'Turnierbaum',
    openBracket: (name: string) => `Turnierbaum: ${name}`,
    openTeam: (name: string) => `Verein: ${name}`,
    pickDay: 'Tag im Kalender wählen',
    close: 'Schließen',
  },
  en: {
    eyebrow: 'Sport',
    title: 'Live Scores',
    live: 'Live',
    all: 'All',
    settings: 'Choose competitions',
    previous: 'Previous day',
    next: 'Next day',
    today: 'Today',
    backToday: 'Back to today',
    yesterday: 'Yesterday',
    tomorrow: 'Tomorrow',
    loading: 'Loading scores …',
    retry: 'Try again',
    tools: 'App tools',
    openSearch: 'Open search',
    closeSearch: 'Close search',
    loadingShort: 'Loading …',
    unavailableShort: 'No saved results',
    savedShort: (stamp: string) => `Saved · ${stamp}`,
    offlineShort: (stamp: string) => `Offline · ${stamp}`,
    refreshing: 'Updating …',
    saved: (stamp: string) => `Saved results from ${stamp}.`,
    offlineSaved: (stamp: string) => `Offline · saved results from ${stamp}.`,
    offlineEmpty: 'You are offline. No results are saved for this matchday.',
    slow: 'This request is taking longer. Saved results will appear immediately on your next visit.',
    down: 'The scores are not reachable right now.',
    stale: 'Refresh failed – showing the scores loaded last.',
    partial: (count: number) => `Could not refresh ${count} ${count === 1 ? 'competition' : 'competitions'}.`,
    noSelection: 'No competitions selected.',
    noMatches: 'No matches on this day in your competitions.',
    skipped: 'No matches today – showing the next day with matches.',
    noLive: 'Nothing is live right now.',
    pick: 'Choose competitions',
    updated: (time: string) => `Updated ${time}`,
    winner: 'Winner',
    postponed: 'Postponed',
    canceled: 'Canceled',
    halftime: 'HT',
    ended: 'FT',
    extraTime: 'AET',
    penalties: 'Pens',
    settingsIntro: (count: number) => `Choose the competitions whose scores you want to see (${count} of ${maxCompetitions}). The choice only applies to this browser.`,
    boxing: 'Boxing is not included: there is no freely available data source for it.',
    reset: 'Default',
    done: 'Done',
    order: 'Order',
    orderHint: 'Drag the competitions to the place you want or use the arrows. The order is kept in this browser.',
    moveUp: (name: string) => `Move ${name} up`,
    moveDown: (name: string) => `Move ${name} down`,
    moved: (name: string, place: number, count: number) => `${name} is now at place ${place} of ${count}.`,
    choose: 'Competitions',
    group: 'Schedule',
    details: (home: string, away: string) => `Statistics ${home} vs ${away}`,
    favorites: 'Favourites',
    addFavorite: (name: string) => `Add ${name} to the favourites`,
    removeFavorite: (name: string) => `Remove ${name} from the favourites`,
    noFavorites: 'None of your favourites plays on this day.',
    addFavoriteLeague: (name: string) => `Add ${name} to the favourites (all matches)`,
    removeFavoriteLeague: (name: string) => `Remove ${name} from the favourites`,
    red: (count: number) => (count === 1 ? 'Red card' : `${count} red cards`),
    yellowRed: (count: number) => (count === 1 ? 'Second yellow card' : `${count} second yellow cards`),
    openTable: (name: string) => `Table: ${name}`,
    bracket: 'Bracket',
    openBracket: (name: string) => `Bracket: ${name}`,
    openTeam: (name: string) => `Team: ${name}`,
    pickDay: 'Pick a day in the calendar',
    close: 'Close',
  },
}

type Copy = (typeof copy)['de']

// The arrows and the calendar reach a year back and ahead; a day without matches is skipped up to a week ahead.
const maxOffset = 365
const autoSkipDays = 7

const teamSports = ['soccer', 'basketball', 'football', 'hockey', 'baseball']

function hasMatchDetails(competition: string) {
  return competition === pdcId || teamSports.includes(competition.split('/')[0])
}

function isoDay(day: Date) {
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

/** Whole days from `from` to the calendar day `iso` (YYYY-MM-DD), by the local calendar (summer time does not shift it). */
function daysUntil(from: Date, iso: string) {
  const [year, month, date] = iso.split('-').map(Number)
  return Math.round((Date.UTC(year, month - 1, date) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / 86_400_000)
}

function dayCode(day: Date) {
  const month = String(day.getMonth() + 1).padStart(2, '0')
  const date = String(day.getDate()).padStart(2, '0')
  return `${day.getFullYear()}${month}${date}`
}

function whenLabel(match: SportsMatch, time: Intl.DateTimeFormat, t: Copy) {
  switch (match.status) {
    case 'live':
      return match.statusText === 'HT' ? t.halftime : match.statusText || t.live
    case 'finished':
      return match.statusText === 'AET' ? t.extraTime : match.statusText === 'FT-Pens' ? t.penalties : match.statusText && match.statusText !== 'FT' ? match.statusText : t.ended
    case 'postponed':
      return t.postponed
    case 'canceled':
      return t.canceled
    default:
      return time.format(new Date(match.start))
  }
}

function Logo({ side }: { side: SportsSide }) {
  return side.logo ? <img className="sp-logo" src={side.logo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="sp-logo is-empty" aria-hidden="true">{side.name.charAt(0)}</span>
}

function Star({ on, name, t, onToggle, league = false }: { on: boolean; name: string; t: Copy; onToggle: () => void; league?: boolean }) {
  const label = league ? (on ? t.removeFavoriteLeague(name) : t.addFavoriteLeague(name)) : on ? t.removeFavorite(name) : t.addFavorite(name)
  return (
    <button type="button" className={`sp-star${on ? ' is-on' : ''}`} aria-pressed={on} aria-label={label} title={label} onClick={onToggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.5 6 .9-4.35 4.25 1 6L12 17l-5.35 2.85 1-6L3.3 9.6l6-.9z" /></svg>
    </button>
  )
}

/** Sending-offs of a football team next to its name: a red card, or a yellow and red one for a second yellow. */
function SendOffs({ side, t }: { side: SportsSide; t: Copy }) {
  const red = side.redCards ?? 0
  const yellowRed = side.yellowRedCards ?? 0
  if (red + yellowRed === 0) return null
  const label = [yellowRed > 0 ? t.yellowRed(yellowRed) : null, red > 0 ? t.red(red) : null].filter(Boolean).join(', ')
  const cards = [...Array.from({ length: Math.min(yellowRed, 3) }, () => 'is-yellow-red'), ...Array.from({ length: Math.min(red, 3) }, () => 'is-red')]
  return (
    <span className="sp-cards" role="img" aria-label={label} title={label}>
      {cards.map((kind, index) => <i key={index} className={`sp-card ${kind}`} />)}
    </span>
  )
}

interface MatchRowProps {
  selected?: boolean
  match: SportsMatch
  time: Intl.DateTimeFormat
  t: Copy
  language: Language
  favorite: boolean
  onToggleFavorite: () => void
  /** Opens the match (football on its timeline); the whole line is the button, team names included. */
  onOpen?: () => void
  /** In the favourites group: the competition, shown under the line. */
  context?: string
}

function MatchRow({ match, time, t, language, favorite, onToggleFavorite, onOpen, context, selected }: MatchRowProps) {
  if (match.darts && match.home && match.away) {
    return <PdcRow match={match} language={language} selected={selected} onOpen={onOpen} context={context}
      star={<Star on={favorite} name={match.home.name + ' – ' + match.away.name} t={t} onToggle={onToggleFavorite} />} />
  }
  const when = whenLabel(match, time, t)
  const status = `sp-match is-${match.status}${favorite ? ' is-favorite' : ''}`

  // A race weekend has no second side: the Grand Prix, the session that is running, and the winner once it is over.
  if (!match.away) {
    const sub = [context, match.detail, match.home ? `${t.winner}: ${teamName(match.home.name, language)}` : null].filter(Boolean).join(' · ')
    const name = match.title ?? match.home?.name ?? ''
    return (
      <li className={`${status} is-single`}>
        <span className="sp-when">{when}</span>
        <span className="sp-single">
          <strong>{name}</strong>
          {sub && <small>{sub}</small>}
        </span>
        <Star on={favorite} name={name} t={t} onToggle={onToggleFavorite} />
      </li>
    )
  }

  const { home } = match
  const away = match.away
  if (!home) return null
  const note = [context, match.title, match.detail].filter(Boolean).join(' · ')
  // The source sends 0 : 0 for a match that has not started: only running and finished matches show a score.
  const scored = (match.status === 'live' || match.status === 'finished') && (home.score !== null || away.score !== null)
  return (
    <li className={`${status}${onOpen ? ' is-clickable' : ''}${selected ? ' is-selected' : ''}`}>
      {onOpen && <button type="button" className="sp-open" aria-current={selected || undefined} aria-label={t.details(teamName(home.name, language), teamName(away.name, language))} onClick={onOpen} />}
      <span className="sp-when">{when}</span>
      <span className={`sp-team is-home${home.winner ? ' is-winner' : ''}`}>
        <SideName side={home} language={language} />
        <SendOffs side={home} t={t} />
        <Logo side={home} />
      </span>
      <span className="sp-score">
        {scored ? <><b>{home.score ?? '–'}</b><i>:</i><b>{away.score ?? '–'}</b></> : <><b>–</b><i>:</i><b>–</b></>}
      </span>
      <span className={`sp-team is-away${away.winner ? ' is-winner' : ''}`}>
        <Logo side={away} />
        <SideName side={away} language={language} />
        <SendOffs side={away} t={t} />
      </span>
      <Star on={favorite} name={`${teamName(home.name, language)} – ${teamName(away.name, language)}`} t={t} onToggle={onToggleFavorite} />
      {note && <small className="sp-note">{note}</small>}
    </li>
  )
}

function SideName({ side, language }: { side: SportsSide; language: Language }) {
  const full = teamName(side.name, language)
  const short = side.shortName && teamName(side.shortName, language)
  if (!short || short.length >= full.length) return <span className="sp-name" title={full}>{full}</span>
  return <span className="sp-name" title={full}><span className="sp-long">{full}</span><span className="sp-short">{short}</span></span>
}

interface OrderProps {
  language: Language
  selection: string[]
  t: Copy
  onMove: (id: string, to: number) => void
}

/** The chosen competitions in the order of the live scores: drag a line to its place, or move it with the arrows. */
function CompetitionOrder({ language, selection, t, onMove }: OrderProps) {
  const [drag, setDrag] = useState<{ id: string; overId: string | null; after: boolean } | null>(null)
  const [note, setNote] = useState('')
  const chosen = selection.map((id) => competitionById(id)).filter((item): item is SportsCompetition => item !== undefined)
  if (chosen.length < 2) return null
  const label = (competition: SportsCompetition) => `${competitionCountry(competition, language)} · ${competitionName(competition, language)}`

  function move(competition: SportsCompetition, to: number) {
    onMove(competition.id, to)
    setNote(t.moved(label(competition), Math.max(0, Math.min(chosen.length - 1, to)) + 1, chosen.length))
  }

  function dragOver(event: DragEvent<HTMLLIElement>, id: string) {
    if (!drag || drag.id === id) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const rect = event.currentTarget.getBoundingClientRect()
    const after = event.clientY > rect.top + rect.height / 2
    if (drag.overId !== id || drag.after !== after) setDrag({ ...drag, overId: id, after })
  }

  function drop() {
    if (drag?.overId && drag.overId !== drag.id) {
      const from = selection.indexOf(drag.id)
      const over = selection.indexOf(drag.overId)
      const competition = competitionById(drag.id)
      if (from >= 0 && over >= 0 && competition) {
        const insertAt = over + (drag.after ? 1 : 0)
        move(competition, insertAt > from ? insertAt - 1 : insertAt)
      }
    }
    setDrag(null)
  }

  return (
    <fieldset className="sp-group sp-order-group">
      <legend>{t.order}</legend>
      <p className="sp-hint">{t.orderHint}</p>
      <ol className="sp-order" onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDrag((current) => (current ? { ...current, overId: null } : current))
      }}>
        {chosen.map((competition, index) => {
          const dropClass = drag?.overId === competition.id ? (drag.after ? ' drop-after' : ' drop-before') : ''
          return (
            <li
              key={competition.id}
              className={`sp-order-row${drag?.id === competition.id ? ' is-dragging' : ''}${dropClass}`}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move'
                // Firefox only starts a drag when some data is set.
                event.dataTransfer.setData('text/plain', competition.id)
                setDrag({ id: competition.id, overId: null, after: false })
              }}
              onDragOver={(event) => dragOver(event, competition.id)}
              onDrop={(event) => {
                event.preventDefault()
                drop()
              }}
              onDragEnd={() => setDrag(null)}
            >
              <span className="sp-grip" aria-hidden="true">⋮⋮</span>
              <span className="sp-order-place">{index + 1}</span>
              <Flag code={competition.flag} />
              <span className="sp-order-name" title={label(competition)}>{label(competition)}</span>
              <button type="button" className="sp-order-move" disabled={index === 0} aria-label={t.moveUp(label(competition))} title={t.moveUp(label(competition))} onClick={() => move(competition, index - 1)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
              </button>
              <button type="button" className="sp-order-move" disabled={index === chosen.length - 1} aria-label={t.moveDown(label(competition))} title={t.moveDown(label(competition))} onClick={() => move(competition, index + 1)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
              </button>
            </li>
          )
        })}
      </ol>
      <p className="sp-sr" aria-live="polite">{note}</p>
    </fieldset>
  )
}

interface SettingsProps {
  language: Language
  selection: string[]
  t: Copy
  onToggle: (id: string) => void
  onMove: (id: string, to: number) => void
  favorites: SportsFavorite[]
  favoriteLeagues: string[]
  onReset: () => void
  onClose: () => void
}

function SportsSettings({ language, selection, t, favorites, favoriteLeagues, onToggle, onMove, onReset, onClose }: SettingsProps) {
  const lang = language === 'de' ? 'de' : 'en'
  return (
    <div className="sp-settings">
      <div className="sp-settings-exit" data-title={language === 'de' ? 'Wettbewerbe' : 'Competitions'}><button type="button" className="sp-text-button is-primary" onClick={onClose}>{t.done}</button></div>
      <NotificationSettings language={language} favorites={favorites} competitions={favoriteLeagues} />
      <p className="sp-intro">{t.settingsIntro(selection.length)}</p>
      <CompetitionOrder language={language} selection={selection} t={t} onMove={onMove} />
      {sportsGroups.map((group) => (
        <fieldset key={group} className="sp-group">
          <legend>{groupLabels[group][lang]}</legend>
          <div className="sp-options">
            {sportsCatalog.filter((competition) => competition.group === group).map((competition) => {
              const checked = selection.includes(competition.id)
              const label = `${competitionCountry(competition, language)} · ${competitionName(competition, language)}`
              return (
                <label key={competition.id} className={`sp-option${checked ? ' is-on' : ''}`} title={label}>
                  <input type="checkbox" checked={checked} disabled={!checked && selection.length >= maxCompetitions} onChange={() => onToggle(competition.id)} />
                  <Flag code={competition.flag} />
                  <span>{label}</span>
                </label>
              )
            })}
          </div>
          {group === 'fighting' && <p className="sp-hint">{t.boxing}</p>}
        </fieldset>
      ))}
      <div className="sp-settings-foot">
        <button type="button" className="sp-text-button" onClick={onReset}>{t.reset}</button>
      </div>
    </div>
  )
}

/** Live scores of the competitions the user picked (preset: the Flashscore leagues, cups, European and national tournaments, Formula 1, UFC). */
export function SportsWidget({ language, now, compact = false, appearanceControls }: { language: Language; now: Date; compact?: boolean; appearanceControls?: ReactNode }) {
  const t = copy[language === 'de' ? 'de' : 'en']
  const openLabel = language === 'de' ? 'Live Scores in neuem Tab öffnen' : 'Open Live Scores in a new tab'
  const locale = localeFor(language)
  const [selection, setSelection] = useState(readSportsSelection)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const hasUtility = appearanceControls !== undefined
  const wide = useWideScreen()
  const desktop = hasUtility && wide
  const [searchProfile, setSearchProfile] = useState<SearchResult | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [utilityHeight, setUtilityHeight] = useState(76)
  const [searchExpanded, setSearchExpanded] = useState(false)
  const searchTrigger = useRef<HTMLButtonElement>(null)
  const settingsTrigger = useRef<HTMLButtonElement>(null)
  const settingsPane = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const restoreSettings = useRef(false)
  const previousScroll = useRef({ page: 0, list: 0 })
  useLayoutEffect(() => {
    if (settingsOpen) {
      if (!hasUtility) settingsPane.current?.scrollIntoView?.({ block: 'start' })
      settingsPane.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
    } else if (restoreSettings.current) {
      restoreSettings.current = false
      if (document.scrollingElement) document.scrollingElement.scrollTop = previousScroll.current.page
      if (list.current) list.current.scrollTop = previousScroll.current.list
      settingsTrigger.current?.focus({ preventScroll: true })
    }
  }, [settingsOpen, hasUtility, desktop])

  const [filter, setFilter] = useState<'all' | 'live' | 'favorites'>('all')
  const [favorites, setFavorites] = useState<SportsFavorite[]>(() => readSportsFavorites(now.getTime()))
  const listId = useId()
  const [toggledLeagues, setToggledLeagues] = useState<string[]>([])
  function toggleLeague(id: string) {
    setToggledLeagues(previous => previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id])
  }
  const isExpanded = (id: string) => hasUtility !== toggledLeagues.includes(id)
  const [favoriteLeagues, setFavoriteLeagues] = useState<string[]>(readFavoriteCompetitions)
  const [embedded] = useState(() => readViewOptions(window.location.href).embedded)
  usePushSync(favorites, favoriteLeagues, !embedded)
  const [offset, setOffset] = useState(0)
  // Until the user picks a day, a day without matches is skipped: the next day with matches is shown.
  const [auto, setAuto] = useState(true)
  const [opened, setOpened] = useState<{ competition: string; label: string; match: SportsMatch } | null>(null)
  const [standingsOf, setStandingsOf] = useState<SportsCompetition | null>(null)

  const day = useMemo(() => {
    const result = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
    return { code: dayCode(result), date: result }
  }, [now, offset])
  // The scores do not depend on the order of the competitions: moving one must not start a new request.
  const requestedKey = [...selection].sort().join('|')
  const requested = useMemo(() => (requestedKey ? requestedKey.split('|') : []), [requestedKey])
  const { scores, updatedAt, failed, loading, retry, cached, refreshing, offline, slow } = useSportsScores(requested, day.code)

  const time = useMemo(() => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }), [locale])
  const dayFormat = useMemo(() => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }), [locale])
  const savedTime = useMemo(() => new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }), [locale])
  const fullDayFormat = useMemo(() => new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }), [locale])

  const sections = useMemo(() => {
    const received = new Map((scores?.competitions ?? []).map((competition) => [competition.id, competition]))
    // in the order the user set (a new choice comes last)
    return selection
      .map((id) => competitionById(id))
      .filter((competition): competition is SportsCompetition => competition !== undefined)
      .map((competition) => ({ competition, matches: received.get(competition.id)?.matches ?? [] }))
      .filter((section) => section.matches.length > 0)
  }, [scores, selection])
  if (auto && scores && !cached && !refreshing && !offline && !failed && scores.failed.length === 0 && sections.length === 0 && offset < autoSkipDays) setOffset(offset + 1)
  const liveCount = sections.reduce((sum, section) => sum + section.matches.filter((match) => match.status === 'live').length, 0)
  const favoriteKeys = useMemo(() => new Set(favorites.map((item) => favoriteKey(item.competition, item.id))), [favorites])
  const isFavorite = (competitionId: string, match: SportsMatch) => favoriteKeys.has(favoriteKey(competitionId, match.id))
  // Behind the star: the favourite competitions with all their matches, and the single favourite matches of the other
  // competitions as one group, in the order of the kick-off.
  const leagueSections = sections.filter((section) => favoriteLeagues.includes(section.competition.id))
  const favoriteMatches = sections
    .filter((section) => !favoriteLeagues.includes(section.competition.id))
    .flatMap(({ competition, matches }) => matches.filter((match) => isFavorite(competition.id, match)).map((match) => ({ competition, match })))
    .sort((left, right) => left.match.start.localeCompare(right.match.start))
  const favoriteCount = favoriteMatches.length + leagueSections.reduce((sum, section) => sum + section.matches.length, 0)
  const shown = filter === 'live'
    ? sections.map((section) => ({ ...section, matches: section.matches.filter((match) => match.status === 'live') })).filter((section) => section.matches.length > 0)
    : filter === 'favorites' ? leagueSections : sections

  function toggleFavorite(competitionId: string, match: SportsMatch) {
    const key = favoriteKey(competitionId, match.id)
    const next = favoriteKeys.has(key)
      ? favorites.filter((item) => favoriteKey(item.competition, item.id) !== key)
      : [...favorites, { competition: competitionId, id: match.id, start: match.start }]
    setFavorites(next)
    saveSportsFavorites(next)
  }

  function toggleFavoriteLeague(id: string) {
    const next = favoriteLeagues.includes(id) ? favoriteLeagues.filter((item) => item !== id) : [...favoriteLeagues, id]
    setFavoriteLeagues(next)
    saveFavoriteCompetitions(next)
  }

  const label = (competition: (typeof sections)[number]['competition']) => `${competitionCountry(competition, language)} · ${competitionName(competition, language)}`
  const searchGames = hasUtility && searchExpanded ? sections.flatMap(({ competition, matches }) =>
    hasMatchDetails(competition.id) ? matches.flatMap<MatchResult>(match => {
      if (!match.home || !match.away) return []
      const competitionLabel = label(competition)
      return [{
        kind: 'match', id: favoriteKey(competition.id, match.id), competition: competition.id, competitionLabel, match,
        name: `${teamName(match.home.name, language)} – ${teamName(match.away.name, language)}`,
        description: `${competitionLabel} · ${whenLabel(match, time, t)}`,
        logo: match.home.logo, country: null,
      }]
    }) : []) : undefined
  // Only a deliberate selection may open a modal. A desktop preview never takes focus.
  const candidates = desktop ? [
    ...(filter === 'favorites' ? favoriteMatches : []),
    ...shown.filter(({ competition }) => isExpanded(competition.id))
      .flatMap(({ competition, matches }) => matches.map(match => ({ competition, match }))),
  ].filter(({ competition, match }) => match.home && match.away && hasMatchDetails(competition.id)) : []
  const explicit = candidates.find(({ competition, match }) => competition.id === opened?.competition && match.id === opened.match.id)
  const preview = explicit ?? (dismissed || failed || offline || cached ? null : candidates.find(({ match }) => match.status === 'live') ?? candidates[0])
  const profile = desktop && searchExpanded ? searchProfile : null
  const active = desktop
    ? preview && !settingsOpen && !standingsOf && !profile
      ? { competition: preview.competition.id, label: label(preview.competition), match: preview.match } : null
    : opened
  const split = desktop && Boolean(active || settingsOpen || standingsOf || profile)
  function resetDetail() {
    setOpened(null)
    setStandingsOf(null)
    setSearchProfile(null)
    setDismissed(false)
  }
  useLayoutEffect(() => { resetDetail() }, [day.code, filter, desktop, language])
  function row(competition: (typeof sections)[number]['competition'], match: SportsMatch, inFavorites: boolean) {
    return (
      <MatchRow
        key={`${inFavorites ? 'fav' : competition.id}-${match.id}`}
        match={match}
        selected={desktop && (profile?.kind === 'match'
          ? profile.id === favoriteKey(competition.id, match.id)
          : active?.competition === competition.id && active.match.id === match.id)}
        time={time}
        t={t}
        language={language}
        favorite={isFavorite(competition.id, match)}
        onToggleFavorite={() => toggleFavorite(competition.id, match)}
        context={inFavorites ? label(competition) : undefined}
        // Team sports have statistics; a race weekend or a fight card has none at the source.
        onOpen={match.away && hasMatchDetails(competition.id) ? () => {
          resetDetail()
          if (settingsOpen) closeSettings()
          setOpened({ competition: competition.id, label: label(competition), match })
        } : undefined}
      />
    )
  }

  function change(next: string[]) {
    setSelection(next)
    saveSportsSelection(next)
  }

  function toggle(id: string) {
    change(selection.includes(id) ? selection.filter((item) => item !== id) : [...selection, id])
  }

  function move(id: string, to: number) {
    const from = selection.indexOf(id)
    const target = Math.max(0, Math.min(selection.length - 1, to))
    if (from < 0 || from === target) return
    const next = selection.filter((item) => item !== id)
    next.splice(target, 0, id)
    change(next)
  }

  function closeSearch() {
    setSearchProfile(null)
    setSearchExpanded(false)
    searchTrigger.current?.focus({ preventScroll: true })
  }
  function closeSettings() {
    restoreSettings.current = true
    setSettingsOpen(false)
  }
  function toggleSettings() {
    if (settingsOpen) { closeSettings(); return }
    if (searchExpanded) closeSearch()
    previousScroll.current = { page: document.scrollingElement?.scrollTop ?? 0, list: list.current?.scrollTop ?? 0 }
    setSettingsOpen(true)
  }

  let body: ReactNode
  if (selection.length === 0) {
    body = <div className="sp-state"><span>{t.noSelection}</span><button type="button" className="sp-text-button" onClick={toggleSettings}>{t.pick}</button></div>
  } else if (loading) {
    body = <div className="sp-state" aria-live="polite"><span>{t.loading}</span>{slow && <small className="sp-slow">{t.slow}</small>}</div>
  } else if (offline && !scores) {
    body = <div className="sp-state" aria-live="polite"><span>{t.offlineEmpty}</span></div>
  } else if (!scores || sections.length === 0 && scores.failed.length > 0) {
    body = <div className="sp-state" aria-live="polite"><span>{t.down}</span><button type="button" className="sp-text-button" onClick={retry}>{t.retry}</button></div>
  } else if (filter === 'favorites' && favoriteCount === 0) {
    body = <div className="sp-state" aria-live="polite"><span>{t.noFavorites}</span></div>
  } else if (filter !== 'favorites' && shown.length === 0) {
    body = <div className="sp-state" aria-live="polite"><span>{filter === 'live' ? t.noLive : t.noMatches}</span></div>
  } else {
    body = (
      <div className="sp-list" ref={list}>
        {filter === 'favorites' && favoriteMatches.length > 0 && (
          <section className="sp-comp is-favorites" aria-label={t.favorites}>
            <h3 className="sp-comp-title">
              <span className="sp-star is-on is-title" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3.2l2.7 5.5 6 .9-4.35 4.25 1 6L12 17l-5.35 2.85 1-6L3.3 9.6l6-.9z" /></svg></span>
              <b>{t.favorites}</b>
              <span className="sp-count">{favoriteMatches.length}</span>
            </h3>
            <ul className="sp-matches">
              {favoriteMatches.map(({ competition, match }) => row(competition, match, true))}
            </ul>
          </section>
        )}
        {shown.map(({ competition, matches }) => {
          const expanded = isExpanded(competition.id)
          const matchesId = `${listId}-${competition.id}`
          const isCup = competition.group === 'cups'
          const open = (isCup ? t.openBracket : t.openTable)(label(competition))
          return (
            <section key={competition.id} className="sp-comp" aria-label={`${competitionCountry(competition, language)} ${competitionName(competition, language)}`}>
              <h3 className="sp-comp-title is-button">
                <button type="button" className="sp-comp-open" aria-label={label(competition)}
                  aria-expanded={expanded} aria-controls={matchesId} onClick={() => toggleLeague(competition.id)}>
                  <svg className="sp-comp-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
                  <Flag code={competition.flag} />
                  <span className="sp-comp-label"><span className="sp-comp-country">{competitionCountry(competition, language)}</span><b>{competitionName(competition, language)}</b></span>
                </button>
                {hasStandings(competition.id) && (
                  <button type="button" className="sp-comp-table" aria-label={open} title={open} onClick={() => { resetDetail(); if (settingsOpen) closeSettings(); setStandingsOf(competition) }}>
                    {isCup ? t.bracket : language === 'de' ? 'Tabelle' : 'Table'}
                  </button>
                )}
                <Star league on={favoriteLeagues.includes(competition.id)} name={label(competition)} t={t} onToggle={() => toggleFavoriteLeague(competition.id)} />
              </h3>
              {expanded && matches[0]?.darts && <PdcColumns match={matches[0]} language={language} />}
              <ul className="sp-matches" id={matchesId} hidden={!expanded}>
                {matches.map((match, index) => {
                  const newRound = index > 0 && match.darts && matches[index - 1].darts?.round !== match.darts.round
                  const game = row(competition, match, false)
                  return newRound ? [<li key={`round-${match.id}`}><PdcColumns match={match} language={language} /></li>, game] : game
                })}
              </ul>
              {expanded && competition.id === pdcId && <PdcCredit language={language} />}
            </section>
          )
        })}
      </div>
    )
  }

  const settingsControl = <button ref={settingsTrigger} type="button" className={`sp-icon-button${settingsOpen ? ' active' : ''}`} aria-expanded={settingsOpen} title={t.settings} aria-label={t.settings} onClick={toggleSettings}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></svg>
  </button>
  const stamp = updatedAt !== null ? savedTime.format(new Date(updatedAt)) : ''
  const statusText = updatedAt !== null
    ? offline ? t.offlineShort(stamp) : cached ? t.savedShort(stamp) : t.updated(time.format(new Date(updatedAt)))
    : loading ? t.loadingShort : t.unavailableShort
  const statusDescription = updatedAt !== null
    ? offline ? t.offlineSaved(stamp) : cached ? t.saved(stamp) : t.updated(stamp)
    : offline ? t.offlineEmpty : failed ? t.down : t.loading
  const status = <div className={`sp-utility-status${cached || offline || failed ? ' is-stale' : ''}`} role="status" aria-label={statusDescription} title={statusDescription}>
    <span className={`sp-dot${liveCount > 0 && !cached && !offline && !failed ? ' is-live' : ''}`} aria-hidden="true" />
    <span>{statusText}</span>{refreshing && <span className="sp-sr">{t.refreshing}</span>}
  </div>

  const settings = settingsOpen && (
    <div ref={settingsPane} className={compact ? 'sp-compact-settings' : 'sp-settings-pane'}>
      <SportsSettings language={language} selection={selection} t={t} favorites={favorites} favoriteLeagues={favoriteLeagues} onToggle={toggle} onMove={move} onReset={() => change(presetSelection)} onClose={closeSettings} />
    </div>
  )
  return (
    <PdcMatches.Provider value={{
      matches: sections.find(s => s.competition.id === pdcId)?.matches ?? [],
      stale: !!(offline || failed || scores?.failed.includes(pdcId) || (cached && !scores?.failed.length)),
    }}>
    <ScoreLayout.Provider value={desktop ? 'desktop' : hasUtility ? 'phone' : 'embedded'}>
    <article style={{ '--sp-utility-height': `${hasUtility ? utilityHeight : 0}px` } as CSSProperties} className={`panel start-sports sp-overview${hasUtility ? ' has-utility' : ''}${cached || offline ? ' is-snapshot' : ''}${split ? ' has-detail' : ''}`} aria-label={`${t.eyebrow} · ${t.title}`}>
      {compact ? (
        <header className="panel-header">
          <h2>{t.title}</h2>
          {settingsControl}
          <a className="sp-open-app" href="./" target="_blank" rel="noopener noreferrer" aria-label={openLabel} title={openLabel}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>
          </a>
        </header>
      ) : <h2 className="sp-sr">{t.title}</h2>}

      <div className="sp-board">
      {settingsOpen && !desktop ? settings : (
        <>
          <div className="sp-toolbar sp-toolbar-compact">
            <div className="sp-date-row">
            <div className="sp-days" role="group" aria-label={t.group}>
              <button type="button" className="sp-step" disabled={offset <= -maxOffset} aria-label={t.previous} onClick={() => { setAuto(false); setOffset((value) => value - 1) }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg></button>
              <DatePicker
                className="sp-day"
                label={t.pickDay}
                language={language}
                value={isoDay(day.date)}
                min={isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - maxOffset))}
                max={isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + maxOffset))}
                showIcon
                onChange={(iso) => {
                  if (!iso) return
                  setAuto(false)
                  setOffset(Math.max(-maxOffset, Math.min(maxOffset, daysUntil(now, iso))))
                }}
              >
                <span className="sp-date-label">{offset === 0 ? <>{t.today}{hasUtility && <small className="sp-current-date"> · {dayFormat.format(day.date)}</small>}</> : <><span className="sp-date-weekday">{fullDayFormat.format(day.date).replace(dayFormat.format(day.date), '')}</span><span>{dayFormat.format(day.date)}</span></>}</span>
              </DatePicker>
              <button type="button" className="sp-step" disabled={offset >= maxOffset} aria-label={t.next} onClick={() => { setAuto(false); setOffset((value) => value + 1) }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg></button>
            </div>
            {offset !== 0 && <button type="button" className="sp-today" aria-label={t.backToday} onClick={() => { setAuto(false); setOffset(0) }}>{t.today}</button>}
            <button ref={searchTrigger} type="button" className="sp-icon-button sp-search-toggle" aria-label={searchExpanded ? t.closeSearch : t.openSearch} aria-expanded={searchExpanded} onClick={() => { if (settingsOpen) closeSettings(); if (searchExpanded) closeSearch(); else setSearchExpanded(true) }}>
              {searchExpanded ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>}
            </button>
            {!hasUtility && !compact && settingsControl}
            </div>
            {searchExpanded && <SportsSearch key={desktop ? 'desktop' : 'modal'} language={language} autoFocus games={searchGames} onCollapse={closeSearch} onDock={desktop ? setSearchProfile : undefined} />}
            <div className="sp-filter" role="group" aria-label={t.title}>
              <button type="button" className={filter === 'all' ? 'active' : ''} aria-label={t.all} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{t.all}{hasUtility && scores && <b>{sections.reduce((count, section) => count + section.matches.length, 0)}</b>}</button>
              <button type="button" className={filter === 'live' ? 'active is-live' : ''} aria-pressed={filter === 'live'} onClick={() => setFilter('live')}>{t.live} <b>{liveCount}</b></button>
              <button type="button" className={filter === 'favorites' ? 'active is-favorites' : ''} aria-pressed={filter === 'favorites'} aria-label={t.favorites} title={t.favorites} onClick={() => setFilter('favorites')}>{t.favorites} <b>{favoriteCount}</b></button>
            </div>
          </div>
          {auto && offset > 0 && shown.length > 0 && <p className="sp-notice is-info" aria-live="polite">{t.skipped}</p>}
          {offline && scores && updatedAt !== null && <p className="sp-notice is-info" aria-live="polite">{t.offlineSaved(savedTime.format(new Date(updatedAt)))}</p>}

          {failed && scores && !offline && <p className="sp-notice" aria-live="polite">{t.stale} <button type="button" className="sp-text-button" disabled={refreshing || offline} onClick={retry}>{t.retry}</button></p>}
          {scores && scores.failed.length > 0 && <p className="sp-notice">{t.partial(scores.failed.length)}</p>}
          {body}

        </>
      )}
      </div>
      {hasUtility ? <>
        <div className="sp-utility-spacer" aria-hidden="true" style={{ height: utilityHeight }} />
        <SportsUtilityBar label={t.tools} status={status} onHeightChange={setUtilityHeight}>{appearanceControls}{settingsControl}</SportsUtilityBar>
      </> : <div className="sp-inline-status">{status}</div>}
      <div className="sp-detail-pane" onFocusCapture={() => {
        // Keep the preview stable during score refreshes once the user explores it.
        if (desktop && active && !explicit) setOpened(active)
      }}>
        {desktop && settings}
        {!settingsOpen && (profile
          ? <SearchProfile key={`${profile.kind}-${profile.id}`} result={profile} language={language} onClose={() => { setSearchProfile(null); searchTrigger.current?.closest('.sp-toolbar')?.querySelector('input')?.focus() }} />
          : standingsOf
            ? <CompetitionPanel key={standingsOf.id} competition={standingsOf} language={language} onClose={() => setStandingsOf(null)} />
            : active && <MatchDetails key={favoriteKey(active.competition, active.match.id)} competition={active.competition} competitionLabel={active.label} match={active.match} language={language} onClose={() => { setOpened(null); setDismissed(true) }} />)}
      </div>
    </article>
    </ScoreLayout.Provider>
    </PdcMatches.Provider>
  )
}
