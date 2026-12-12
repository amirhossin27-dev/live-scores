import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { SideDrawer } from '../../components/SideDrawer'
import { useScoreLayout } from '../../components/ScoreLayout'
import { DetailBack, DetailBoundary, DetailStack, useDetailNavigation, useDetailTitle } from '../../components/DetailNavigation'
import { NationalTeamProfile } from './NationalTeamProfile'
import './sportsDetailPanel.css'
import type { Language } from '../../types/platform'
import { localeFor } from './overviewCopy'
import { FootballIcon } from './FootballIcon'
import { LineupPitch } from './LineupPitch'
import './matchStatistics.css'
import { MatchPlayerProfile, MatchTeamProfile } from './MatchProfiles'
import { Broadcasts } from './Broadcasts'
import { CountryFlag } from './CountryFlag'
import { TeamProfile } from './TeamProfile'
import { StandingsBody } from './Standings'
import { SportsTabs } from './SportsTabs'
import { findMatch } from './sportsApi'
import type { SportsCountry, SportsEvent, SportsLineup, SportsMatch, SportsMatchDetails, SportsPlayer, SportsSide, SportsStat } from './sportsApi'
import { competitionLabelOf, hasStandings } from './sportsCatalog'
import { OpenMatchContext } from './sportsMatchNav'
import type { MatchTarget } from './sportsMatchNav'
import { findPlayer, isCoachDismissal } from './sportsPlayers'
import { useMatchDetails, useStandings } from './sportsHooks'
import { teamName } from './sportsNames'
import { standingsViews } from './sportsStandings'

const copy = {
  de: {
    close: 'Übersicht',
    loading: 'Spieldaten werden geladen …',
    down: 'Die Spieldaten sind gerade nicht erreichbar.',
    retry: 'Erneut versuchen',
    stats: 'Statistik',
    moments: 'Spielverlauf',
    lineups: 'Aufstellung',
    noStats: 'Für dieses Spiel gibt es (noch) keine Statistik.',
    noMoments: 'Noch keine Tore, Karten oder Wechsel.',
    noLineups: 'Die Aufstellungen sind noch nicht bekannt.',
    bench: 'Ersatzbank',
    coach: 'Trainer',
    venue: 'Stadion',
    attendance: (count: string) => `${count} Zuschauer`,
    live: 'Live',
    ended: 'Ende',
    halftime: 'Halbzeit',
    scheduled: 'Anstoß',
    postponed: 'Verschoben',
    canceled: 'Abgesagt',
    assist: 'Vorlage',
    on: 'Eingewechselt',
    off: 'Ausgewechselt',
    profile: (name: string) => `Profil von ${name}`,
    goal: 'Tor',
    penalty: 'Elfmeter',
    ownGoal: 'Eigentor',
    yellow: 'Gelbe Karte',
    yellowRed: 'Gelb-Rote Karte',
    red: 'Rote Karte',
    substitution: 'Wechsel',
    halftimeBreak: 'Halbzeit',
    extraTimeBreak: 'Verlängerung',
    everyThirty: 'live alle 30 s',
    table: 'Tabelle',
    scorers: 'Top Scorers',
    bracket: 'Turnierbaum',
    stream: 'Stream',
    referee: 'Schiedsrichter',
    openTeam: (name: string) => `Verein: ${name}`,
    backToMatch: 'Zurück zum Spiel',
    back: 'Zurück',
    searching: 'Spiel wird gesucht …',
    notListed: 'Für dieses Spiel gibt es keine Spielinfo: der Wettbewerb ist nicht in den Live-Scores.',
    nationalLoading: 'Nationalmannschaft wird geladen …',
    nationalFailed: 'Die Nationalmannschaft konnte nicht geladen werden.',
  },
  en: {
    close: 'Overview',
    loading: 'Loading match data …',
    down: 'The match data is not reachable right now.',
    retry: 'Try again',
    stats: 'Statistics',
    moments: 'Timeline',
    lineups: 'Line-Up',
    noStats: 'There are no statistics for this match (yet).',
    noMoments: 'No goals, cards or substitutions yet.',
    noLineups: 'The line-ups are not known yet.',
    bench: 'Bench',
    coach: 'Coach',
    venue: 'Venue',
    attendance: (count: string) => `Attendance ${count}`,
    live: 'Live',
    ended: 'FT',
    halftime: 'HT',
    scheduled: 'Kick-off',
    postponed: 'Postponed',
    canceled: 'Canceled',
    assist: 'Assist',
    on: 'Subbed on',
    off: 'Subbed off',
    profile: (name: string) => `Profile of ${name}`,
    goal: 'Goal',
    penalty: 'Penalty',
    ownGoal: 'Own goal',
    yellow: 'Yellow card',
    yellowRed: 'Second yellow card',
    red: 'Red card',
    substitution: 'Substitution',
    halftimeBreak: 'Half-time',
    extraTimeBreak: 'Extra time',
    everyThirty: 'live every 30 s',
    table: 'Table',
    scorers: 'Top Scorers',
    bracket: 'Bracket',
    stream: 'Stream',
    referee: 'Referee',
    openTeam: (name: string) => `Team: ${name}`,
    backToMatch: 'Back to the match',
    back: 'Back',
    searching: 'Looking for the match …',
    notListed: 'There is no match info for this match: the competition is not in the live scores.',
    nationalLoading: 'Loading national team …',
    nationalFailed: 'The national team could not be loaded.',
  },
}

type Copy = (typeof copy)['de']

/** The football figures worth showing, in this order; ESPN's percentages of shots, passes and so on are rounded to one digit and left out. */
const footballStats: Record<string, { de: string; en: string; percent?: boolean }> = {
  possessionPct: { de: 'Ballbesitz', en: 'Possession', percent: true },
  totalShots: { de: 'Torschüsse', en: 'Shots' },
  shotsOnTarget: { de: 'Schüsse aufs Tor', en: 'Shots on target' },
  blockedShots: { de: 'Geblockte Schüsse', en: 'Blocked shots' },
  wonCorners: { de: 'Ecken', en: 'Corners' },
  saves: { de: 'Paraden', en: 'Saves' },
  offsides: { de: 'Abseits', en: 'Offsides' },
  foulsCommitted: { de: 'Fouls', en: 'Fouls' },
  yellowCards: { de: 'Gelbe Karten', en: 'Yellow cards' },
  redCards: { de: 'Rote Karten', en: 'Red cards' },
  totalPasses: { de: 'Pässe', en: 'Passes' },
  accuratePasses: { de: 'Angekommene Pässe', en: 'Accurate passes' },
  totalCrosses: { de: 'Flanken', en: 'Crosses' },
  totalLongBalls: { de: 'Lange Bälle', en: 'Long balls' },
  totalTackles: { de: 'Tacklings', en: 'Tackles' },
  interceptions: { de: 'Abgefangene Bälle', en: 'Interceptions' },
  totalClearance: { de: 'Klärungen', en: 'Clearances' },
}

const numberPattern = /^-?\d+(\.\d+)?$/

interface StatLine {
  key: string
  label: string
  home: string
  away: string
  /** Share of the home side for the bar, or null when the values are no plain numbers ("19/34", "30:40"). */
  share: number | null
}

function statLines(details: SportsMatchDetails, football: boolean, language: Language, locale: string): StatLine[] {
  const lang = language === 'de' ? 'de' : 'en'
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const byKey = new Map(details.stats.map((stat) => [stat.key, stat]))
  const chosen: { stat: SportsStat; label: string; percent: boolean }[] = football
    ? Object.entries(footballStats).flatMap(([key, meta]) => {
      const stat = byKey.get(key)
      return stat ? [{ stat, label: meta[lang], percent: meta.percent ?? false }] : []
    })
    : details.stats.map((stat) => ({ stat, label: stat.label, percent: false }))

  return chosen.map(({ stat, label, percent }) => {
    const numeric = numberPattern.test(stat.home) && numberPattern.test(stat.away)
    const home = Number(stat.home)
    const away = Number(stat.away)
    const show = (value: string, number: number) => (numeric ? `${format.format(number)}${percent ? ' %' : ''}` : value)
    return {
      key: stat.key,
      label,
      home: show(stat.home, home),
      away: show(stat.away, away),
      share: numeric && home >= 0 && away >= 0 ? (home + away === 0 ? 0.5 : home / (home + away)) : null,
    }
  })
}

function statusLabel(details: SportsMatchDetails, t: Copy, time: Intl.DateTimeFormat) {
  switch (details.status) {
    case 'live':
      return details.statusText === 'HT' ? t.halftime : details.statusText || t.live
    case 'finished':
      return details.statusText && details.statusText !== 'FT' ? details.statusText : t.ended
    case 'postponed':
      return t.postponed
    case 'canceled':
      return t.canceled
    default:
      return `${t.scheduled} ${time.format(new Date(details.start))}`
  }
}

function Crest({ side }: { side: SportsSide }) {
  return side.logo ? <img className="md-crest" src={side.logo} alt="" referrerPolicy="no-referrer" /> : <span className="md-crest is-empty" aria-hidden="true" />
}

function EventIcon({ event, t }: { event: SportsEvent; t: Copy }) {
  const label = { goal: t.goal, penalty: t.penalty, 'own-goal': t.ownGoal, yellow: t.yellow, 'yellow-red': t.yellowRed, red: t.red, substitution: t.substitution }[event.kind]
  if (event.kind === 'goal' || event.kind === 'penalty' || event.kind === 'own-goal') {
    return <span className={`md-icon is-${event.kind}`} role="img" aria-label={label} title={label}><FootballIcon size={18} variant={event.kind === 'own-goal' ? 'own-goal' : 'goal'} /></span>
  }
  if (event.kind === 'substitution') return <span className="md-icon is-substitution" role="img" aria-label={label} title={label}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 10a7 7 0 0 1 12-4l2 2m0-5v5h-5" stroke="var(--success)" /><path d="M19 14a7 7 0 0 1-12 4l-2-2m0 5v-5h5" stroke="#ef4444" /></svg></span>
  return <span className={`md-icon is-${event.kind}`} role="img" aria-label={label} title={label} />
}

/** "45'+2'" is 45, "67'" is 67: the minute without the added time. */
function minuteOf(minute: string) {
  const value = Number.parseInt(minute, 10)
  return Number.isNaN(value) ? null : value
}

/** 1 = first half (up to 45 + added time), 2 = second half (up to 90 + added time), 3 = extra time. */
function phaseOf(minute: string) {
  const value = minuteOf(minute)
  if (value === null) return null
  return value <= 45 ? 1 : value <= 90 ? 2 : 3
}

/** A timeline name links to the player when it matches the line-up. */
function Person({ name, sides, lineups, t, onOpen }: { name: string | null; sides: ('home' | 'away')[]; lineups: SportsLineup[]; t: Copy; onOpen: (player: SportsPlayer) => void }) {
  if (!name) return <>–</>
  const player = findPlayer(lineups, sides, name)
  return player
    ? <button type="button" className="md-person" title={t.profile(name)} onClick={() => onOpen(player)}>{name}</button>
    : <>{name}</>
}

interface MomentsProps {
  recent?: boolean
  events: SportsEvent[]
  t: Copy
  details: SportsMatchDetails
  onOpenPlayer: (player: SportsPlayer) => void
}

/** Goals, cards and substitutions; a line "Half-time" (with the score at the break) parts the two halves, "Extra time" the extra time. */
function Moments({ events, t, details, onOpenPlayer, recent }: MomentsProps) {
  if (events.length === 0) return <p className="md-empty">{t.noMoments}</p>
  const halftimeScore = details.homePeriods.length > 0 && details.awayPeriods.length > 0 ? `${details.homePeriods[0]}:${details.awayPeriods[0]}` : null
  // the break is there once the match has reached it: a moment after it, the half-time itself, the second half or the end
  const running = details.status === 'live' ? (details.statusText === 'HT' ? 2 : phaseOf(details.statusText) ?? 1) : details.status === 'finished' ? 2 : 1
  const items: ReactNode[] = []
  const score = { home: 0, away: 0 }
  const isGoal = (event: SportsEvent) => ['goal', 'penalty', 'own-goal'].includes(event.kind)
  // Some feeds omit events or include a shootout. Never infer intermediate scores from a partial list.
  const complete = (['home', 'away'] as const).every(side =>
    String(events.filter(event => isGoal(event) && event.side === side).length) === details[side].score)
  let phase = 1
  const breakLine = (next: number) => (
    <li key={`break-${next}`} className="md-break" aria-label={next === 2 ? t.halftimeBreak : t.extraTimeBreak}>
      <span>{next === 2 ? t.halftimeBreak : t.extraTimeBreak}{next === 2 && halftimeScore ? <b>{halftimeScore}</b> : null}</span>
    </li>
  )
  events.forEach((event, index) => {
    // the source writes changes at the break as 45': they belong after the half-time line
    const eventPhase = event.kind === 'substitution' && /^45'?$/.test(event.minute.trim()) ? 2 : phaseOf(event.minute) ?? phase
    while (phase < eventPhase) {
      phase += 1
      items.push(breakLine(phase))
    }
    // an own goal is written to the side that profits from it: the scorer is in the other line-up
    const sides: ('home' | 'away')[] = event.kind === 'own-goal' ? [event.side === 'home' ? 'away' : 'home', event.side] : [event.side]
    const person = (name: string | null) => <Person name={name} sides={sides} lineups={details.lineups} t={t} onOpen={onOpenPlayer} />
    // a substitution in one line: the player coming on, then the one going off
    const coach = isCoachDismissal(event, details.lineups)
    const who = event.kind === 'substitution' ? (
      <span className="md-who is-sub">
        <strong className="md-sub-on" title={t.on}>{person(event.player)}</strong>
        {event.other && <span className="md-sub-off" title={t.off}>{person(event.other)}</span>}
      </span>
    ) : (
      <span className="md-who">
        <strong>{coach ? event.player || t.coach : person(event.player)}</strong>
        {coach && event.player && <small>{t.coach}</small>}
        {(event.kind === 'goal' || event.kind === 'penalty') && event.other && <small className="md-assist" title={t.assist}>({person(event.other)})</small>}
      </span>
    )
    if (isGoal(event)) score[event.side]++
    items.push(
      <li key={`${event.minute}-${event.kind}-${index}`} className={`md-moment is-${event.side}`}>
        <span className="md-minute">{event.minute}</span>
        <EventIcon event={event} t={t} />
        {recent && <Crest side={details[event.side]} />}
        {who}
        {recent && complete && isGoal(event) && <b className="md-running-score">{score.home} : {score.away}</b>}
      </li>,
    )
  })
  if (phase === 1 && running >= 2) items.push(breakLine(2))
  return <ol className={recent ? 'md-moments md-recent' : 'md-moments'}>{recent ? items.reverse().slice(0, 6) : items}</ol>
}

/** Referee (with his nationality) and stadium (with the flag of its country) at the bottom of the timeline, one compact line. */
function MatchFacts({ details, t, language }: { details: SportsMatchDetails; t: Copy; language: Language }) {
  const place = [details.venue, details.city].filter(Boolean).join(', ')
  if (!details.referee && !place) return null
  return (
    <dl className="md-facts">
      {details.referee && (
        <div>
          <dt>{t.referee}</dt>
          <dd>{details.referee.name}<CountryFlag country={details.referee.country ?? null} language={language} /></dd>
        </div>
      )}
      {place && (
        <div>
          <dt>{t.venue}</dt>
          <dd>{place}<CountryFlag country={details.venueCountry ?? null} language={language} /></dd>
        </div>
      )}
    </dl>
  )
}

type Tab = 'overview' | 'stats' | 'moments' | 'lineups' | 'table' | 'scorers' | 'bracket' | 'stream'

interface MatchViewProps {
  competition: string
  competitionLabel: string
  match: SportsMatch
  language: Language
  /** Shown as "back" when the match was opened from a table, a team page or a profile. */
  onBack?: () => void
  backLabel?: string
}

/** Statistics, timeline, line-ups, table and streams of one match: the content of the match panel, also as a layer of another panel. */
export function MatchView(props: MatchViewProps) {
  return <DetailBoundary><MatchContent {...props} /></DetailBoundary>
}
function MatchContent({ competition, competitionLabel, match, language, onBack, backLabel }: MatchViewProps) {
  const focus = useScoreLayout() !== 'embedded'
  const t = copy[language === 'de' ? 'de' : 'en']
  const locale = localeFor(language)
  const { details, failed, loading, retry } = useMatchDetails(competition, match.id)
  // The table and the tree of the competition, with the two teams and the tie of this match marked.
  const { standings } = useStandings(hasStandings(competition) ? competition : null, match.id)
  const football = competition.startsWith('soccer/')
  const [chosenTab, setChosenTab] = useState<Tab | null>(null)
  const navigation = useDetailNavigation()!
  const openTeam = (id: string, label = t.backToMatch) => navigation.push({ backLabel: label, content: <TeamProfile team={{ id }} language={language} locale={locale} backLabel={label} onBack={navigation.back} /> })
  const openCountry = (country: SportsCountry) => navigation.push({ backLabel: t.backToMatch, content: <NationalTeamProfile country={country} language={language} backLabel={t.backToMatch} /> })
  const time = useMemo(() => new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), [locale])

  // Until the details are there, the line of the scoreboard fills the head of the panel.
  const home = details?.home ?? match.home
  const away = details?.away ?? match.away
  const homeName = home ? teamName(home.name, language) : ''
  const awayName = away ? teamName(away.name, language) : ''
  const profileMatch = { competition, start: details?.start ?? match.start }
  const openPlayer = (player: SportsPlayer) => {
    const lineup = details?.lineups.find(({ starters, bench, coachId }) => starters.includes(player) || bench.includes(player) || (player.profileId && player.profileId === coachId))
    const club = lineup?.side === 'home' ? home : lineup?.side === 'away' ? away : null
    navigation.push({ backLabel: t.backToMatch, content: <MatchPlayerProfile player={player} club={club?.name ?? ''} match={profileMatch} language={language} locale={locale} backLabel={t.backToMatch} /> })
  }
  const lines = details ? statLines(details, football, language, locale) : []
  // Keep the dashboard's compact timeline and every sport-specific tab.
  const standingsTabs = standingsViews(standings).map((view) => ({ id: view as Tab, label: t[view] }))
  const tabs: { id: Tab; label: string }[] = [
    ...(football && focus ? [{ id: 'overview' as const, label: language === 'de' ? 'Übersicht' : 'Overview' }] : []),
    ...(football
      ? [{ id: 'moments' as const, label: t.moments }, { id: 'stats' as const, label: t.stats }, { id: 'lineups' as const, label: t.lineups }]
      : [{ id: 'stats' as const, label: t.stats }]),
    ...standingsTabs,
    // where the match is shown on TV or as a stream
    { id: 'stream' as const, label: t.stream },
  ]
  const tab = tabs.find((item) => item.id === chosenTab)?.id ?? tabs[0].id

  let body: ReactNode
  if (tab === 'stream') {
    body = <Broadcasts competition={competition} matchId={match.id} language={language} />
  } else if ((tab === 'table' || tab === 'scorers' || tab === 'bracket') && standings) {
    body = <StandingsBody standings={standings} view={tab} language={language} focus onOpenTeam={football ? openTeam : undefined} />
  } else if (!details) {
    body = loading
      ? <p className="md-empty" aria-live="polite">{t.loading}</p>
      : <div className="md-empty" aria-live="polite"><span>{t.down}</span> <button type="button" className="sp-text-button" onClick={retry}>{t.retry}</button></div>
  } else if (tab === 'stats' || tab === 'overview') {
    const stats = lines.length === 0 ? <p className="md-empty">{t.noStats}</p> : (
      <ul className="md-stats md-stats-compact" aria-label={t.stats}>
        {(tab === 'overview' ? lines.slice(0, 3) : lines).map((line) => (
          <li key={line.key} className={`md-stat${line.key === 'possessionPct' || line.key === 'totalShots' || line.key === 'shotsOnTarget' ? ' is-key-stat' : ''}`}>
            <b className={line.share !== null && line.share > 0.5 ? 'is-leading' : undefined}>{line.home}</b>
            <span>{line.label}</span>
            <b className={line.share !== null && line.share < 0.5 ? 'is-leading' : undefined}>{line.away}</b>
            {line.share !== null && (
              <span className="md-bar" aria-hidden="true">
                <i className={line.share >= 0.5 ? 'is-ahead' : ''} style={{ width: `${line.share * 100}%` }} />
                <i className={line.share <= 0.5 ? 'is-ahead' : ''} style={{ width: `${(1 - line.share) * 100}%` }} />
              </span>
            )}
          </li>
        ))}
      </ul>
    )
    body = tab === 'stats' ? stats : <div className="md-overview">
      <h3>{t.moments}<button type="button" onClick={() => setChosenTab('moments')}>{language === 'de' ? 'Alle ansehen' : 'View all'} ›</button></h3>
      <Moments recent events={details.events} t={t} details={details} onOpenPlayer={openPlayer} />
      {lines.length > 0 && <><h3>{t.stats}<button type="button" onClick={() => setChosenTab('stats')}>{language === 'de' ? 'Alle ansehen' : 'View all'} ›</button></h3>{stats}</>}
      <MatchFacts details={details} t={t} language={language} />
    </div>
  } else if (tab === 'moments') {
    body = <><Moments events={details.events} t={t} details={details} onOpenPlayer={openPlayer} /><MatchFacts details={details} t={t} language={language} /></>
  } else {
    body = <>
      <LineupPitch lineups={details.lineups} events={details.events} homeName={homeName} awayName={awayName} language={language} locale={locale} onOpenPlayer={openPlayer} onOpenCountry={openCountry} />
    </>
  }

  const scored = (details?.status ?? match.status) === 'live' || (details?.status ?? match.status) === 'finished'
  // Football names the stadium at the top of the timeline (with the referee); the other sports at the bottom.
  const place = details && !football ? [details.venue, details.city].filter(Boolean).join(', ') : ''
  const teamButton = (side: 'home' | 'away', team: SportsSide | null, name: string) => {
    const content = <>{team && <Crest side={team} />}<strong>{name}</strong></>
    const id = side === 'home' ? details?.homeTeamId : details?.awayTeamId
    const lineup = details?.lineups.find((item) => item.side === side)
    return football && details && team
      ? <button type="button" className="md-side md-team-link" title={t.openTeam(name)} onClick={() => navigation.push({
        backLabel: t.backToMatch,
        content: <MatchTeamProfile team={team} profileId={id} competition={competitionLabel} lineup={lineup} match={profileMatch} language={language} locale={locale} backLabel={t.backToMatch} />,
      })}>{content}</button>
      : <span className="md-side" title={name}>{content}</span>
  }

  return (
    <>
      <DetailBack onBack={onBack} label={backLabel ?? t.back} />
      <div className={`md-head is-${details?.status ?? match.status}${tab === 'overview' ? '' : ' is-condensed'}`}>
        {teamButton('home', home, homeName)}
        <span className="md-result">
          <b>{scored ? `${home?.score ?? '–'} : ${away?.score ?? '–'}` : '– : –'}</b>
          <small>{details ? statusLabel(details, t, time) : ''}</small>
          {tab === 'overview' && details && details.homePeriods.length > 0 && details.awayPeriods.length > 0 &&
            (details.status === 'finished' || details.statusText === 'HT' || (phaseOf(details.statusText) ?? 1) > 1) &&
            <span className="md-half-score">{language === 'de' ? 'HZ' : 'HT'} {details.homePeriods[0]} : {details.awayPeriods[0]}</span>}
        </span>
        {teamButton('away', away, awayName)}
      </div>

      <SportsTabs tabs={tabs} active={tab} label={competitionLabel} onSelect={(id) => { setChosenTab(id) }}>
        {body}
      </SportsTabs>

      {failed && details && <p className="sp-notice">{t.down}</p>}
      {(place || !!details?.attendance || details?.status === 'live') && <p className="sp-foot md-foot">
        {[place ? `${t.venue}: ${place}` : null, details?.attendance ? t.attendance(new Intl.NumberFormat(locale).format(details.attendance)) : null, details?.status === 'live' ? t.everyThirty : null].filter(Boolean).join(' · ')}
      </p>}
    </>
  )
}

interface MatchLayersProps {
  language: Language
  children: ReactNode
  frame: (content: ReactNode) => ReactNode
}

function ResolvedMatch({ target, language }: { target: MatchTarget; language: Language }) {
  const t = copy[language === 'de' ? 'de' : 'en']
  const navigation = useDetailNavigation()!
  const [result, setResult] = useState<Awaited<ReturnType<typeof findMatch>> | null>(null)
  const [state, setState] = useState<'loading' | 'missing' | 'down'>('loading')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    findMatch(target.fotmob, controller.signal).then((link) => {
      if (!controller.signal.aborted) setResult(link)
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setState((error as { status?: number }).status === 404 ? 'missing' : 'down')
    })
    return () => controller.abort()
  }, [target, attempt])
  useDetailTitle(result?.match.home && result.match.away ? `${teamName(result.match.home.name, language)} – ${teamName(result.match.away.name, language)}` : (language === 'de' ? 'Spieldetails' : 'Match details'))
  if (result) return <MatchView competition={result.competition} competitionLabel={competitionLabelOf(result.competition, language)} match={result.match} language={language} onBack={navigation.back} backLabel={target.back} />
  return <>
    <DetailBack onBack={navigation.back} label={target.back} />
    {state === 'loading' && <p className="md-empty" aria-live="polite">{t.searching}</p>}
    {state === 'missing' && <p className="md-empty" aria-live="polite">{t.notListed}</p>}
    {state === 'down' && <div className="md-empty" aria-live="polite"><span>{t.down}</span> <button type="button" className="sp-text-button" onClick={() => { setState('loading'); setAttempt((value) => value + 1) }}>{t.retry}</button></div>}
  </>
}
function MatchNavigation({ language, children }: { language: Language; children: ReactNode }) {
  return <OpenMatchContext.Provider value={(target) => <ResolvedMatch target={target} language={language} />}>{children}</OpenMatchContext.Provider>
}
/** Match and profile visits share one stack, preserving the actual path and all covered state. */
export function MatchLayers({ language, children, frame }: MatchLayersProps) {
  // Place the match opener above every entry so fixtures in any profile use the same stack.
  return <DetailStack frame={(content) => <MatchNavigation language={language}>{frame(content)}</MatchNavigation>}>{children}</DetailStack>
}

interface MatchDetailsProps {
  competition: string
  competitionLabel: string
  match: SportsMatch
  language: Language
  onClose: () => void
}

/** The match panel, opened from a line of the live scores; matches opened inside it (form, team page, profile) lie over it. */
export function MatchDetails({ competition, competitionLabel, match, language, onClose }: MatchDetailsProps) {
  const t = copy[language === 'de' ? 'de' : 'en']
  const closeLabel = useScoreLayout() === 'embedded' ? t.close : language === 'de' ? 'Schließen' : 'Close'
  return (
    <MatchLayers
      language={language}
      frame={(content) => {
        // the title follows the match on top
        const shown = match
        const title = shown?.home && shown.away ? `${teamName(shown.home.name, language)} – ${teamName(shown.away.name, language)}` : competitionLabel
        const subtitle = competitionLabel
        return <SideDrawer className="sports-detail-drawer" title={title} subtitle={subtitle} closeLabel={closeLabel} onClose={onClose}>{content}</SideDrawer>
      }}
    >
      <MatchView competition={competition} competitionLabel={competitionLabel} match={match} language={language} />
    </MatchLayers>
  )
}
