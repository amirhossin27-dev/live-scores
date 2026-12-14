import { DetailBack, useDetailNavigation, useDetailTitle } from '../../components/DetailNavigation'
import { TeamProfile } from './TeamProfile'
import { useState } from 'react'
import type { ReactNode } from 'react'
import type { Language } from '../../types/platform'
import { CountryFlag } from './CountryFlag'
import { countryName } from './sportsCountries'
import { TrophyIcon } from './TrophyIcon'
import { FootballIcon } from './FootballIcon'
import type { SportsCoachStint, SportsPersonTrophy, SportsPlayerMatch, SportsPlayerProfile, SportsSeasonStat, SportsText, SportsTransfer } from './sportsApi'
import { usePlayerMatches, usePlayerProfile, usePlayerSeason } from './sportsHooks'
import './playerProfile.css'
import { useOpenMatch } from './sportsMatchNav'
import { Rating } from './sportsRating'

const copy = {
  de: {
    back: 'Zurück zum Spiel',
    loading: 'Profil wird geladen …',
    down: 'Das Profil ist gerade nicht erreichbar.',
    retry: 'Erneut versuchen',
    years: (count: number) => `${count} Jahre`,
    height: 'Größe',
    foot: 'Fuß',
    shirt: 'Nummer',
    value: 'Marktwert',
    contract: 'Vertrag bis',
    coachSince: 'Trainer seit',
    fit: 'Keine aktuelle Verletzung bekannt.',
    back_on: (when: string) => `Rückkehr: ${when}`,
    recent: 'Letzte Spiele',
    career: 'Karriere',
    transfers: 'Transfers',
    injuries: 'Verletzungen',
    titles: 'Titel',
    coachCareer: 'Trainerkarriere',
    playerCareer: 'Spielerkarriere',
    coach: 'Trainer',
    noCareer: 'Keine Stationen bekannt.',
    noCoachCareer: 'Keine Trainerstationen bekannt.',
    noTransfers: 'Keine Transfers bekannt.',
    noTitles: 'Keine Titel bekannt.',
    opponent: 'Gegner',
    result: 'Ergebnis',
    minutesShort: 'Min.',
    events: 'Tore, Vorlagen, Karten',
    rating: 'Note',
    bench: 'Bank',
    minutes: (count: number) => `${count}′`,
    clubs: 'Vereine',
    national: 'Nationalmannschaft',
    today: 'heute',
    apps: 'Spiele',
    goals: 'Tore',
    assists: 'Vorlagen',
    club: 'Verein',
    matchesShort: 'Sp',
    matchesLong: 'Spiele',
    winsShort: 'S',
    winsLong: 'Siege',
    drawsShort: 'U',
    drawsLong: 'Unentschieden',
    lossesShort: 'N',
    lossesLong: 'Niederlagen',
    ppgShort: 'Ø Pkt',
    ppgLong: 'Punkte pro Spiel',
    record: (team: string) => `Bilanz bei ${team}`,
    youth: 'Jugend / Anfang',
    noFees: 'Ablösesummen sind für diesen Spieler nicht verfügbar.',
    free: 'ablösefrei',
    loan: 'Leihe',
    loanFee: (fee: string) => `Leihe · ${fee}`,
    loanEnd: 'Leihende',
    unknownFee: 'Ablöse unbekannt',
    bio: 'Steckbrief',
    average: 'Ø Note',
    matchFilter: 'Wettbewerb der Spiele',
    transferHistory: 'Transferhistorie',
    fee: 'Ablöse',
    competitions: 'Wettbewerbe',
    clubsAndCountry: 'Verein und Nationalteam',
    olderTitles: 'Weitere Saisons',
    homeLong: 'Heimspiel',
    awayLong: 'Auswärtsspiel',
    win: 'Sieg',
    draw: 'Unentschieden',
    loss: 'Niederlage',
    yellow: 'Gelbe Karte',
    red: 'Rote Karte',
    goal: 'Tor',
    assist: 'Vorlage',
    days: 'Tage',
    daysCount: (count: number) => `${count} ${count === 1 ? 'Tag' : 'Tage'}`,
    gamesMissed: 'Verpasste Spiele',
    stillOut: 'offen',
    injuryCount: 'Verletzungen',
    noInjuries: 'Es sind keine Verletzungen eingetragen.',
    injuriesMissing: 'Für diesen Spieler ist keine Verletzungshistorie verfügbar.',
    asCoach: 'Als Trainer',
    asPlayer: 'Als Spieler',
    times: (count: number) => `${count}×`,
    runnerUp: (seasons: string) => `Zweiter: ${seasons}`,
    openTeam: (name: string) => `Verein: ${name}`,
    openMatch: (opponent: string) => `Spielinfo: gegen ${opponent}`,
    backToProfile: 'Zurück zum Profil',
    season: 'Saison',
    competition: 'Wettbewerb',
    seasonLoading: 'Saison wird geladen …',
    seasonDown: 'Die Zahlen dieser Saison sind gerade nicht erreichbar.',
    seasonEmpty: 'Für diese Saison gibt es keine Zahlen.',
    statistics: 'Statistik',
    allCompetitions: 'Alle Wettbewerbe',
    seasonMatchesLoading: 'Saisonspiele werden geladen …',
    latestAvailable: 'Zuletzt verfügbare Spiele',
    seasonMatchesDown: 'Die Spiele dieser Saison sind gerade nicht erreichbar.',
    noSeasonMatches: 'Für diese Saison sind keine Spiele verfügbar.',
    matchesCount: (count: number) => `${count} ${count === 1 ? 'Spiel' : 'Spiele'}`,
    matchesRange: (start: number, end: number, total: number) => `${start}–${end} von ${total} Spielen`,
    previousMatches: 'Vorherige Spiele',
    nextMatches: 'Nächste Spiele',
    matchPages: 'Spielseiten',
    unknownStat: 'Nicht verfügbar',
    careerSeasonsMissing: 'Saisonbilanzen sind für dieses Profil nicht verfügbar. Die Vereinsstationen zeigen die Gesamtsummen.',
    careerStints: 'Vereinsstationen',
    seasonTotal: 'Saison gesamt',
    seasonDetails: 'Vereine und Nationalmannschaften',
  },
  en: {
    back: 'Back to the match',
    loading: 'Loading profile …',
    down: 'The profile is not reachable right now.',
    retry: 'Try again',
    years: (count: number) => `${count} years`,
    height: 'Height',
    foot: 'Foot',
    shirt: 'Shirt',
    value: 'Market value',
    contract: 'Contract until',
    coachSince: 'Coach since',
    fit: 'No current injury known.',
    back_on: (when: string) => `Expected back: ${when}`,
    recent: 'Recent matches',
    career: 'Career',
    transfers: 'Transfers',
    injuries: 'Injuries',
    titles: 'Titles',
    coachCareer: 'Coaching career',
    playerCareer: 'Playing career',
    coach: 'Coach',
    noCareer: 'No clubs known.',
    noCoachCareer: 'No coaching jobs known.',
    noTransfers: 'No transfers known.',
    noTitles: 'No titles known.',
    opponent: 'Opponent',
    result: 'Result',
    minutesShort: 'Min',
    events: 'Goals, assists, cards',
    rating: 'Rating',
    bench: 'Bench',
    minutes: (count: number) => `${count}'`,
    clubs: 'Clubs',
    national: 'National team',
    today: 'today',
    apps: 'Apps',
    goals: 'Goals',
    assists: 'Assists',
    club: 'Club',
    matchesShort: 'P',
    matchesLong: 'Matches',
    winsShort: 'W',
    winsLong: 'Wins',
    drawsShort: 'D',
    drawsLong: 'Draws',
    lossesShort: 'L',
    lossesLong: 'Losses',
    ppgShort: 'PPG',
    ppgLong: 'Points per game',
    record: (team: string) => `Record at ${team}`,
    youth: 'Youth / start',
    noFees: 'Fees are not available for this player.',
    free: 'free transfer',
    loan: 'Loan',
    loanFee: (fee: string) => `Loan · ${fee}`,
    loanEnd: 'End of loan',
    unknownFee: 'Fee unknown',
    bio: 'Player details',
    average: 'Avg. rating',
    matchFilter: 'Match competition',
    transferHistory: 'Transfer history',
    fee: 'Fee',
    competitions: 'Competitions',
    clubsAndCountry: 'Club and national team',
    olderTitles: 'Other seasons',
    homeLong: 'Home match',
    awayLong: 'Away match',
    win: 'Win',
    draw: 'Draw',
    loss: 'Loss',
    yellow: 'Yellow card',
    red: 'Red card',
    goal: 'Goal',
    assist: 'Assist',
    days: 'Days',
    daysCount: (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`,
    gamesMissed: 'Games missed',
    stillOut: 'open',
    injuryCount: 'Injuries',
    noInjuries: 'No injuries are recorded.',
    injuriesMissing: 'An injury history is not available for this player.',
    asCoach: 'As coach',
    asPlayer: 'As player',
    times: (count: number) => `${count}×`,
    runnerUp: (seasons: string) => `Runner-up: ${seasons}`,
    openTeam: (name: string) => `Team: ${name}`,
    openMatch: (opponent: string) => `Match info: against ${opponent}`,
    backToProfile: 'Back to the profile',
    season: 'Season',
    competition: 'Competition',
    seasonLoading: 'Loading the season …',
    seasonDown: 'The figures of this season are not reachable right now.',
    seasonEmpty: 'There are no figures for this season.',
    statistics: 'Statistics',
    allCompetitions: 'All competitions',
    seasonMatchesLoading: 'Loading season matches …',
    latestAvailable: 'Latest available matches',
    seasonMatchesDown: 'The matches of this season are not reachable right now.',
    noSeasonMatches: 'No matches are available for this season.',
    matchesCount: (count: number) => `${count} ${count === 1 ? 'match' : 'matches'}`,
    matchesRange: (start: number, end: number, total: number) => `${start}–${end} of ${total} matches`,
    previousMatches: 'Previous matches',
    nextMatches: 'Next matches',
    matchPages: 'Match pages',
    unknownStat: 'Not available',
    careerSeasonsMissing: 'Season summaries are not available for this profile. Club stints show their overall totals.',
    careerStints: 'Club stints',
    seasonTotal: 'Season total',
    seasonDetails: 'Clubs and national teams',
  },
}

type Copy = (typeof copy)['de']

// FotMob's keys with German words; anything unknown keeps the English text of the source.
const german: Record<string, string> = {
  keeper_long: 'Torwart', keeper: 'Torwart', centerback_long: 'Innenverteidiger', center_back_long: 'Innenverteidiger', rightback_long: 'Rechter Verteidiger',
  right_back_long: 'Rechter Verteidiger', leftback_long: 'Linker Verteidiger', left_back_long: 'Linker Verteidiger', right_wingback_long: 'Rechter Schienenspieler',
  left_wingback_long: 'Linker Schienenspieler', defensive_midfielder_long: 'Defensives Mittelfeld', central_midfielder_long: 'Zentrales Mittelfeld',
  attacking_midfielder_long: 'Offensives Mittelfeld', right_midfielder_long: 'Rechtes Mittelfeld', left_midfielder_long: 'Linkes Mittelfeld',
  right_winger_long: 'Rechtsaußen', left_winger_long: 'Linksaußen', striker_long: 'Stürmer', defender_long: 'Abwehr', midfielder_long: 'Mittelfeld',
  attacker_long: 'Angriff', keeper_short: 'Torwart', leftwinger: 'Linksaußen', rightwinger: 'Rechtsaußen', striker: 'Stürmer', centerback: 'Innenverteidiger',
  rightback: 'Rechter Verteidiger', leftback: 'Linker Verteidiger', defensivemidfielder: 'Defensives Mittelfeld', centralmidfielder: 'Zentrales Mittelfeld',
  attackingmidfielder: 'Offensives Mittelfeld', rightmidfielder: 'Rechtes Mittelfeld', leftmidfielder: 'Linkes Mittelfeld', rightwingback: 'Rechter Schienenspieler',
  leftwingback: 'Linker Schienenspieler', transfer_type_back_from_loan: 'Leihende', transfer_type_on_loan: 'Leihe', transfer_type_free_transfer: 'Ablösefrei', right: 'Rechts', left: 'Links', both: 'Beidfüßig', free_transfer: 'Ablösefrei', on_loan: 'Leihe', loan: 'Leihe',
  end_of_loan: 'Leihende', back_from_loan: 'Leihende', contract_expired: 'Vertragsende', transfer: 'Transfer', injured: 'Verletzt', doubtful: 'Fraglich',
  suspended: 'Gesperrt', rating: 'Note', matches_uppercase: 'Spiele', matches: 'Spiele', minutes_played: 'Minuten', goals: 'Tore', assists: 'Vorlagen',
  goals_conceded: 'Gegentore', clean_sheet: 'Weiße Westen', clean_sheets: 'Weiße Westen', clean_sheet_title: 'Weiße Westen', saved_penalties: 'Gehaltene Elfmeter', yellow_cards: 'Gelbe Karten',
  red_cards: 'Rote Karten', started: 'Startelf', starts: 'Startelf', player_started_matches: 'Startelf', coach: 'Trainer',
}

function say(text: SportsText | null, language: Language) {
  if (!text) return null
  return language === 'de' && text.key && german[text.key] ? german[text.key] : text.text
}

type Tab = 'recent' | 'career' | 'transfers' | 'injuries' | 'titles' | 'coaching'

/** The opening of a team page from a club name of the profile (football teams FotMob knows). */
type OpenTeam = ((id: string) => void) | undefined

function Crest({ logo }: { logo: string | null | undefined }) {
  return logo ? <img className="pp-crest" src={logo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="pp-crest is-empty" aria-hidden="true" />
}

/** A club with its crest; a button to the team page when FotMob's id is known. */
function Club({ name, logo, id, t, onOpenTeam, children }: { name: string; logo?: string | null; id?: string | null; t: Copy; onOpenTeam: OpenTeam; children?: ReactNode }) {
  const content = (
    <>
      <Crest logo={logo} />
      <span className="pp-club-text">
        <strong>{name}</strong>
        {children}
      </span>
    </>
  )
  return id && onOpenTeam
    ? <button type="button" className="pp-club is-link" title={t.openTeam(name)} onClick={() => onOpenTeam(id)}>{content}</button>
    : <span className="pp-club">{content}</span>
}

function ProfileHeader({ profile, t, language, locale }: { profile: SportsPlayerProfile; t: Copy; language: Language; locale: string }) {
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', notation: 'compact', maximumFractionDigits: 1 })
  const country = profile.country || profile.countryCode
    ? { name: profile.country || profile.countryCode || '', code: profile.countryCode, iso: null, flag: null }
    : null
  const info = [country && countryName(country, language), profile.age !== null && t.years(profile.age)].filter(Boolean)
  const since = profile.coachCareer?.find((stint) => stint.active)?.start
  const facts: [string, string | null | false | undefined][] = [
    [t.height, !profile.isCoach && profile.heightCm !== null ? `${profile.heightCm} cm` : ''],
    [t.foot, !profile.isCoach && say(profile.foot, language)],
    [t.coachSince, since && date.format(new Date(since))],
    [t.contract, profile.contractEnd && date.format(new Date(profile.contractEnd))],
  ]
  const availableFacts = facts.filter(([, value]) => value)
  const value = !profile.isCoach && profile.marketValue !== null
    ? <span>{t.value} <b>{money.format(profile.marketValue)}</b></span> : null
  return (
    <div>
      <header className="pp-head pp-identity">
        <ProfilePortrait key={profile.id} id={profile.id} name={profile.name} />
        <div>
          <h3>{profile.name}</h3>
          <p>{[profile.team, profile.isCoach ? t.coach : say(profile.position, language)].filter(Boolean).join(' · ')}</p>
          {info.length > 0 && <p className="pp-nationality"><CountryFlag country={country} language={language} rectangular />{info.join(' · ')}</p>}
        </div>
        {!profile.isCoach && profile.shirt && <b className="pp-number" aria-label={`${t.shirt} ${profile.shirt}`}>{profile.shirt}</b>}
      </header>
      {availableFacts.length ? <details className="pp-bio">
        <summary>{value}<strong>{t.bio}</strong></summary>
        <dl className="pp-facts">
          {availableFacts.map(([label, fact]) => <div key={label}><dt>{label}</dt><dd>{fact}</dd></div>)}
        </dl>
      </details> : value && <div className="pp-value">{value}</div>}
    </div>
  )
}

function Metrics({ items }: { items: [string, string | number][] }) {
  return <dl className="pp-metrics">{items.map(([label, value]) => (
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
  ))}</dl>
}

/** The result seen from the player's team: its own goals first, coloured by win, draw or loss. */
function outcome(match: SportsPlayerMatch) {
  const own = match.home ? match.homeScore : match.awayScore
  const other = match.home ? match.awayScore : match.homeScore
  if (own === null || other === null) return { score: '–:–', result: null }
  return { score: `${own}:${other}`, result: own > other ? 'win' as const : own < other ? 'loss' as const : 'draw' as const }
}

function MatchTable({ matches, t, locale, onOpenTeam }: { matches: SportsPlayerMatch[]; t: Copy; locale: string; onOpenTeam: OpenTeam }) {
  const day = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit' })
  const openMatch = useOpenMatch()
  if (matches.length === 0) return <p className="md-empty">{t.noSeasonMatches}</p>
  // the whole row opens the match info (the opponent's page opens from the match)
  const rowClick = (match: SportsPlayerMatch) => () => openMatch?.({ fotmob: match.id, back: t.backToProfile })
  return (
    <table className="pp-table pp-recent">
      <colgroup><col /><col className="is-events" /><col className="is-result" /><col className="is-minutes" /><col className="is-rating" /></colgroup>
      <thead>
        <tr>
          <th scope="col" className="is-left">{t.opponent}</th>
          <th scope="col"><span className="pp-sr">{t.events}</span></th>
          <th scope="col">{t.result}</th>
          <th scope="col">{t.minutesShort}</th>
          <th scope="col">{t.rating}</th>
        </tr>
      </thead>
      <tbody>
        {matches.map((match) => {
          const { score, result } = outcome(match)
          const when = new Date(match.date)
          const resultBox = <span className={`pp-result${result ? ` is-${result}` : ''}`} title={result ? t[result] : undefined}>{score}</span>
          return (
            <tr key={match.id} className={openMatch ? 'is-link' : undefined} onClick={rowClick(match)}>
              <td className="is-left">
                <Club name={match.opponent} logo={match.opponentLogo} id={openMatch ? null : match.opponentId} t={t} onOpenTeam={onOpenTeam}>
                  <small title={match.competition}><time dateTime={match.date}>{day.format(when)}</time> · {match.home ? t.homeLong : t.awayLong}</small>
                </Club>
              </td>
              <td>
                <span className="pp-did">
                  {Array.from({ length: Math.min(match.goals, 3) }, (_, index) => <span key={index} role="img" aria-label={t.goal} title={t.goal}><FootballIcon size={12} /></span>)}
                  {match.assists > 0 && <small className="pp-assist" title={t.assist}>{t.assist[0]}{match.assists > 1 ? match.assists : ''}</small>}
                  {match.redCards > 0 ? <span className="lp-card is-red" role="img" aria-label={t.red} title={t.red} /> : match.yellowCards > 0 && <span className="lp-card" role="img" aria-label={t.yellow} title={t.yellow} />}
                </span>
              </td>
              <td>{openMatch ? <button type="button" className="pp-match-link" aria-label={t.openMatch(match.opponent)} title={t.openMatch(match.opponent)}>{resultBox}</button> : resultBox}</td>
              <td className="pp-muted">{match.onBench && !match.minutes ? t.bench : match.minutes !== null ? t.minutes(match.minutes) : '–'}</td>
              <td>{match.rating !== null ? <Rating value={match.rating} locale={locale} /> : <span className="pp-muted">–</span>}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

const requiredFigures = [
  { key: 'goals', title: 'Goals', value: '–' },
  { key: 'assists', title: 'Assists', value: '–' },
  { key: 'red_cards', title: 'Red cards', value: '–' },
]
const figureAliases: Record<string, string> = {
  matches: 'matches_uppercase', clean_sheet: 'clean_sheets', clean_sheet_title: 'clean_sheets',
  redcards: 'red_cards', red_card: 'red_cards',
}

/** Keep the three requested figures visible, including real zeros. Unknown source values remain unknown. */
function headline(stats: SportsSeasonStat[]) {
  const available = new Map(stats.map((stat) => {
    const key = figureAliases[stat.key] ?? stat.key
    return [key, { ...stat, key }] as const
  }))
  const keeper = available.has('goals_conceded') || available.has('clean_sheets')
  const extraOrder = keeper
    ? ['matches_uppercase', 'goals_conceded', 'clean_sheets', 'minutes_played', 'rating']
    : ['matches_uppercase', 'minutes_played', 'rating', 'started', 'player_started_matches']
  const extras = extraOrder.flatMap((key) => available.has(key) ? [available.get(key)!] : []).slice(0, 3)
  const required = requiredFigures.map((stat) => available.get(stat.key) ?? stat)
  const figures = [...extras.filter((stat) => stat.key === 'matches_uppercase'), ...required, ...extras.filter((stat) => stat.key !== 'matches_uppercase')]
  return figures
}

function Figures({ stats, language, locale }: { stats: SportsSeasonStat[]; language: Language; locale: string }) {
  const t = copy[language === 'de' ? 'de' : 'en']
  return (
    <ul>
      {stats.map((stat) => (
        <li key={stat.key}>
          <b title={stat.value === '–' ? t.unknownStat : undefined}>{stat.key === 'rating' && Number.isFinite(Number(stat.value)) ? <Rating value={Number(stat.value)} locale={locale} /> : stat.value}</b>
          <span>{language === 'de' && german[stat.key] ? german[stat.key] : stat.title}</span>
        </li>
      ))}
    </ul>
  )
}

/** Season names from FotMob can use a slash or a dash, and a two- or four-digit end year. */
function seasonKey(name: string | null | undefined) {
  const parts = name?.match(/^(\d{4})[/-](\d{2}|\d{4})$/)
  return parts ? `${parts[1]}/${parts[2].slice(-2)}` : name ?? ''
}

function profileSeason(profile: SportsPlayerProfile) {
  return profile.seasons?.find((item) => item.competitions.some((competition) => competition.entry === profile.seasonEntry))?.name
    ?? profile.seasons?.find((item) => seasonKey(item.name) === seasonKey(profile.season))?.name
    ?? profile.season
    ?? profile.seasons?.[0]?.name
    ?? profile.careerSeasons?.[0]?.season
    ?? null
}

/** Compact competition figures follow the season selected directly beneath Recent matches. */
function SeasonFigures({ profile, seasonName, t, language, locale }: { profile: SportsPlayerProfile; seasonName: string | null; t: Copy; language: Language; locale: string }) {
  const season = profile.seasons?.find((item) => seasonKey(item.name) === seasonKey(seasonName))
  const own = profile.seasonEntry ?? null
  const defaultEntry = season?.competitions.find((competition) => competition.entry === own)?.entry ?? season?.competitions[0]?.entry ?? null
  const [selection, setSelection] = useState<{ season: string | null; entry: string } | null>(null)
  const chosen = selection?.season === seasonName && season?.competitions.some((competition) => competition.entry === selection.entry) ? selection.entry : defaultEntry
  const current = seasonKey(seasonName) === seasonKey(profileSeason(profile))
  const other = chosen !== null && (chosen !== own || !current) ? chosen : null
  const { stats, loading, failed, retry } = usePlayerSeason(profile.id, other)
  const sourceStats = other ? stats ?? [] : current ? profile.seasonStats : []
  const figures = headline(sourceStats)

  let body: ReactNode
  if (other && !stats) {
    body = <><Figures stats={figures} language={language} locale={locale} />{loading
      ? <p className="pp-season-note" role="status">{t.seasonLoading}</p>
      : failed ? <p className="pp-season-note" role="status">{t.seasonDown} <button type="button" className="sp-text-button" onClick={retry}>{t.retry}</button></p> : null}</>
  } else {
    body = <><Figures stats={figures} language={language} locale={locale} />{sourceStats.length === 0 && <p className="pp-season-note">{t.seasonEmpty}</p>}</>
  }

  return (
    <section className="pp-season pp-season-compact" aria-label={t.statistics}>
      <div className="pp-statistics-head">
        {season && chosen ? (
          <select aria-label={t.competition} value={chosen} onChange={(event) => setSelection({ season: seasonName, entry: event.target.value })}>
            {season.competitions.map((competition) => <option key={competition.entry} value={competition.entry}>{competition.name}</option>)}
          </select>
        ) : current && profile.seasonLeague ? <span>{profile.seasonLeague}</span> : null}
      </div>
      {body}
    </section>
  )
}

function RecentMatches({ profile, t, language, locale, onOpenTeam }: { profile: SportsPlayerProfile; t: Copy; language: Language; locale: string; onOpenTeam: OpenTeam }) {
  const ownSeason = profileSeason(profile)
  const [selection, setSelection] = useState<string | null>(null)
  const seasonName = selection ?? ownSeason
  const seasonNames = [...(profile.seasons ?? []).map((season) => season.name), ...(profile.careerSeasons ?? []).map((season) => season.season), ...(ownSeason ? [ownSeason] : [])]
  const seasons = seasonNames.filter((name, index) => seasonNames.findIndex((item) => seasonKey(item) === seasonKey(name)) === index).sort((left, right) => right.localeCompare(left, undefined, { numeric: true }))
  // Latest profile matches are a fallback while the complete current season loads; historical seasons never reuse them.
  const historical = seasonName !== null && seasonKey(seasonName) !== seasonKey(ownSeason)
  const { matches: loaded, loading, failed, retry } = usePlayerMatches(profile.id, seasonName)
  const fallback = !historical && loaded === null && profile.recentMatches.length > 0
  const matches = loaded ?? (historical ? [] : profile.recentMatches)
  const competitions = [...new Set(matches.map((match) => match.competition).filter(Boolean))]
  const [filter, setFilter] = useState<{ season: string | null; competition: string } | null>(null)
  const competition = filter?.season === seasonName && competitions.includes(filter.competition) ? filter.competition : null
  const shown = competition ? matches.filter((match) => match.competition === competition) : matches
  const [pagination, setPagination] = useState<{ key: string; page: number } | null>(null)
  const pageSize = 8
  const pageKey = `${seasonName}|${competition ?? ''}`
  const pages = Math.ceil(shown.length / pageSize)
  const page = pagination?.key === pageKey ? Math.min(pagination.page, Math.max(pages - 1, 0)) : 0
  const first = page * pageSize
  const visible = shown.slice(first, first + pageSize)
  const ratings = shown.flatMap((match) => match.rating === null ? [] : [match.rating])
  const average = ratings.length ? (ratings.reduce((sum, value) => sum + value, 0) / ratings.length)
    .toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '–'

  return (
    <>
      <div className="pp-season-toolbar">
        {seasons.length > 0 && <select aria-label={t.season} value={seasonName ?? ''} onChange={(event) => {
          setSelection(event.target.value)
          setFilter(null)
          setPagination(null)
        }}>
          {seasons.map((season) => <option key={season} value={season}>{season}</option>)}
        </select>}
        {competitions.length > 0 && <select aria-label={t.matchFilter} value={competition ?? ''} onChange={(event) => {
          setFilter({ season: seasonName, competition: event.target.value })
          setPagination(null)
        }}>
          <option value="">{t.allCompetitions}</option>
          {competitions.map((name) => <option key={name}>{name}</option>)}
        </select>}
      </div>
      {shown.length > 0 && <Metrics items={[
        [t.matchesLong, shown.length],
        [t.goals, shown.reduce((sum, match) => sum + match.goals, 0)],
        [t.assists, shown.reduce((sum, match) => sum + match.assists, 0)],
        [t.average, average],
      ]} />}
      <div className="pp-match-list" aria-busy={loading}>
        {loading && <p className="pp-season-note" role="status">{t.seasonMatchesLoading}</p>}
        {failed && <p className="pp-season-note" role="status">{t.seasonMatchesDown} <button type="button" className="sp-text-button" onClick={retry}>{t.retry}</button></p>}
        {fallback && <p className="pp-season-note">{t.latestAvailable}</p>}
        {(!loading && !failed || fallback) && <MatchTable matches={visible} t={t} locale={locale} onOpenTeam={onOpenTeam} />}
      </div>
      {shown.length > pageSize && (!loading && !failed || fallback) && <nav className="pp-match-pagination" aria-label={t.matchPages}>
        <span aria-live="polite">{t.matchesRange(first + 1, Math.min(first + pageSize, shown.length), shown.length)}</span>
        <div><button type="button" aria-label={t.previousMatches} disabled={page === 0} onClick={() => setPagination({ key: pageKey, page: page - 1 })}>‹</button><button type="button" aria-label={t.nextMatches} disabled={page + 1 >= pages} onClick={() => setPagination({ key: pageKey, page: page + 1 })}>›</button></div>
      </nav>}
      <details className="pp-statistics">
        <summary>{t.statistics}</summary>
        <SeasonFigures profile={profile} seasonName={seasonName} t={t} language={language} locale={locale} />
      </details>
    </>
  )
}

function period(start: string | null, end: string | null, active: boolean, t: Copy, format: Intl.DateTimeFormat) {
  return `${start ? format.format(new Date(start)) : '?'} – ${end ? format.format(new Date(end)) : active ? t.today : '?'}`
}

function CareerStints({ profile, t, locale, onOpenTeam }: { profile: SportsPlayerProfile; t: Copy; locale: string; onOpenTeam: OpenTeam }) {
  const month = new Intl.DateTimeFormat(locale, { month: '2-digit', year: 'numeric' })
  const groups: [string, typeof profile.career][] = [
    [t.clubs, profile.career.filter((entry) => entry.kind === 'club')],
    [t.national, profile.career.filter((entry) => entry.kind === 'national')],
  ]
  if (profile.career.length === 0) return <p className="md-empty">{t.noCareer}</p>
  return (
    <table className="pp-table pp-career">
      <colgroup><col /><col className="is-number" /><col className="is-number" /><col className="is-number" /></colgroup>
      <thead>
        <tr>
          <th scope="col" className="is-left">{t.club}</th>
          <th scope="col"><abbr title={t.apps}>{t.apps}</abbr></th>
          <th scope="col">{t.goals}</th>
          <th scope="col">{t.assists}</th>
        </tr>
      </thead>
      {groups.filter(([, entries]) => entries.length > 0).map(([title, entries]) => (
        <tbody key={title}>
          <tr className="pp-group"><th scope="rowgroup" colSpan={4}>{title}</th></tr>
          {entries.map((entry) => (
            <tr key={`${entry.team}-${entry.start}`} className={entry.active ? 'is-active' : undefined}>
              <th scope="row" className="is-left">
                <Club name={entry.team} logo={entry.logo} id={entry.kind === 'club' ? entry.teamId : null} t={t} onOpenTeam={onOpenTeam}>
                  <small>{period(entry.start, entry.end, entry.active, t, month)}</small>
                </Club>
              </th>
              <td>{entry.appearances ?? '–'}</td>
              <td>{entry.goals ?? '–'}</td>
              <td>{entry.assists ?? '–'}</td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  )
}

/** Season totals are only added from real season rows; career-long club totals are never split across years. */
function Career({ profile, t, locale, onOpenTeam }: { profile: SportsPlayerProfile; t: Copy; locale: string; onOpenTeam: OpenTeam }) {
  const seasons = profile.careerSeasons?.filter((season) => season.teams.length > 0) ?? []
  if (seasons.length === 0) return <>{!profile.isCoach && profile.career.length > 0 && <p className="pp-career-note">{t.careerSeasonsMissing}</p>}<CareerStints profile={profile} t={t} locale={locale} onOpenTeam={onOpenTeam} /></>
  const count = new Intl.NumberFormat(locale)
  const allTeams = seasons.flatMap((season) => season.teams)
  const summary = (teams: (typeof seasons)[number]['teams'], key: 'appearances' | 'goals' | 'assists') => teams.some((team) => team[key] === null) ? '–' : count.format(teams.reduce((total, team) => total + (team[key] ?? 0), 0))
  return (
    <div className="pp-career-seasons">
      <Metrics items={[[t.apps, summary(allTeams, 'appearances')], [t.goals, summary(allTeams, 'goals')], [t.assists, summary(allTeams, 'assists')]]} />
      <h4>{t.clubsAndCountry}</h4>
      <div className="pp-career-labels" aria-hidden="true"><span>{t.season}</span><span>{t.apps}</span><span>{t.goals}</span><span>{t.assists}</span></div>
      {[...seasons].sort((left, right) => right.season.localeCompare(left.season, undefined, { numeric: true })).map((season, index) => (
        <details key={season.season} className="pp-career-season" open={index === 0}>
          <summary>
            <Crest logo={season.teams.find((team) => team.kind === 'club')?.logo ?? season.teams[0].logo} />
            <span className="pp-career-season-name"><strong>{season.season}</strong><small>{[...new Set(season.teams.filter((team) => team.kind === 'club').map((team) => team.team))].join(' · ') || t.national}</small></span>
            <span className="pp-career-totals" aria-label={t.seasonTotal}>
              <span><b>{summary(season.teams, 'appearances')}</b><small className="pp-sr">{t.apps}</small></span>
              <span><b>{summary(season.teams, 'goals')}</b><small className="pp-sr">{t.goals}</small></span>
              <span><b>{summary(season.teams, 'assists')}</b><small className="pp-sr">{t.assists}</small></span>
            </span>
          </summary>
          <div className="pp-career-detail"><table className="pp-table pp-career" aria-label={`${season.season} · ${t.seasonDetails}`}>
            <colgroup><col /><col span={3} className="pp-career-stat" /></colgroup>
            <thead className="pp-sr"><tr><th scope="col">{t.club}</th><th scope="col">{t.apps}</th><th scope="col">{t.goals}</th><th scope="col">{t.assists}</th></tr></thead>
            <tbody>{season.teams.map((team, teamIndex) => <tr key={`${team.teamId ?? team.team}-${team.kind}-${teamIndex}`}>
              <th scope="row" className="is-left"><Club name={team.team} logo={team.logo} id={team.teamId} t={t} onOpenTeam={onOpenTeam}><small>{team.kind === 'national' ? t.national : t.club}</small></Club></th>
              <td>{team.appearances === null ? '–' : count.format(team.appearances)}</td><td>{team.goals === null ? '–' : count.format(team.goals)}</td><td>{team.assists === null ? '–' : count.format(team.assists)}</td>
            </tr>)}</tbody>
          </table></div>
        </details>
      ))}
      {profile.career.length > 0 && <details className="pp-career-stints"><summary>{t.careerStints}</summary><CareerStints profile={profile} t={t} locale={locale} onOpenTeam={onOpenTeam} /></details>}
    </div>
  )
}

function CoachCareer({ stints, t, locale, onOpenTeam }: { stints: SportsCoachStint[]; t: Copy; locale: string; onOpenTeam: OpenTeam }) {
  const month = new Intl.DateTimeFormat(locale, { month: '2-digit', year: 'numeric' })
  const decimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (stints.length === 0) return <p className="md-empty">{t.noCoachCareer}</p>
  return (
    <table className="pp-table pp-coaching">
      <colgroup><col /><col className="is-number" /><col className="is-number" /><col className="is-number" /><col className="is-number" /><col className="is-ppg" /></colgroup>
      <thead>
        <tr>
          <th scope="col" className="is-left">{t.club}</th>
          <th scope="col"><abbr title={t.matchesLong}>{t.matchesShort}</abbr></th>
          <th scope="col"><abbr title={t.winsLong}>{t.winsShort}</abbr></th>
          <th scope="col"><abbr title={t.drawsLong}>{t.drawsShort}</abbr></th>
          <th scope="col"><abbr title={t.lossesLong}>{t.lossesShort}</abbr></th>
          <th scope="col"><abbr title={t.ppgLong}>{t.ppgShort}</abbr></th>
        </tr>
      </thead>
      <tbody>
        {stints.map((stint) => (
          <tr key={`${stint.team}-${stint.start}`} className={stint.active ? 'is-active' : undefined}>
            <th scope="row" className="is-left">
              <Club name={stint.team} logo={stint.logo} id={stint.teamId} t={t} onOpenTeam={onOpenTeam}>
                <small>{period(stint.start, stint.end, stint.active, t, month)}</small>
              </Club>
            </th>
            <td>{stint.matches ?? '–'}</td>
            <td>{stint.wins ?? '–'}</td>
            <td>{stint.draws ?? '–'}</td>
            <td>{stint.losses ?? '–'}</td>
            <td className="pp-strong">{stint.pointsPerGame !== null ? decimal.format(stint.pointsPerGame) : '–'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The record at the club the coach manages now, as the figures under the head of a player's profile. */
function CoachRecord({ stint, t, locale }: { stint: SportsCoachStint; t: Copy; locale: string }) {
  if (stint.matches === null) return null
  const decimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const figures: [string, string][] = [
    [t.matchesLong, String(stint.matches)],
    [t.winsLong, String(stint.wins ?? '–')],
    [t.drawsLong, String(stint.draws ?? '–')],
    [t.lossesLong, String(stint.losses ?? '–')],
    [t.ppgLong, stint.pointsPerGame !== null ? decimal.format(stint.pointsPerGame) : '–'],
  ]
  return (
    <div className="pp-season">
      <small>{t.record(stint.team)}</small>
      <ul>
        {figures.map(([label, value]) => <li key={label}><b>{value}</b><span>{label}</span></li>)}
      </ul>
    </div>
  )
}

function feeText(move: SportsTransfer, t: Copy, money: (value: number) => string) {
  switch (move.feeKind) {
    case 'fee': return move.fee !== null ? money(move.fee) : t.unknownFee
    case 'free': return t.free
    case 'loan': return move.fee !== null ? t.loanFee(money(move.fee)) : t.loan
    case 'loan-end': return t.loanEnd
    case 'unknown': return '–'
    default: return null
  }
}

function TransferClub({ name, logo, flag }: { name: string; logo?: string | null; flag?: string | null }) {
  return <span className="pp-transfer-club">{(logo || flag) && <Crest logo={logo || flag} />}<strong>{name}</strong></span>
}

function Transfers({ profile, t, language, locale }: { profile: SportsPlayerProfile; t: Copy; language: Language; locale: string }) {
  if (!profile.transfers.length) return <p className="md-empty">{t.noTransfers}</p>
  const date = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
  const de = language === 'de'
  const money = (value: number) => {
    const scale = value >= 1_000_000 ? 1_000_000 : value >= 1000 ? 1000 : 1
    const number = (value / scale).toLocaleString(locale, { maximumFractionDigits: 2 })
    const unit = scale === 1_000_000 ? (de ? ' Mio.' : 'm') : scale === 1000 ? (de ? ' Tsd.' : 'k') : ''
    return de ? `${number}${unit} €` : `€${number}${unit}`
  }
  const moves = [...profile.transfers].sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
  return (
    <section className="pp-transfer-history">
      <h4>{t.transferHistory}</h4>
      <ol>
        {moves.map((move) => (
          <li key={`${move.date}-${move.from}-${move.to}`}>
            <div className="pp-transfer-date">
              {move.season && <>{move.season} · </>}<time dateTime={move.date}>{date.format(new Date(move.date))}</time>
              {move.detailUrl && <a href={move.detailUrl} target="_blank" rel="noopener noreferrer" aria-label={`Details: ${move.from ?? t.youth} → ${move.to}`}>↗</a>}
            </div>
            <div className="pp-transfer-line">
              <TransferClub name={move.from ?? t.youth} logo={move.fromLogo} flag={move.fromFlag} />
              <span aria-hidden="true">›</span>
              <TransferClub name={move.to} logo={move.toLogo} flag={move.toFlag} />
              <b className="pp-transfer-fee" title={t.fee}>{feeText(move, t, money) ?? (say(move.type, language) || '–')}</b>
            </div>
          </li>
        ))}
      </ol>
      {profile.transfersSource !== 'transfermarkt' && <p className="pp-note">{t.noFees}</p>}
    </section>
  )
}

function CurrentInjury({ profile, t, language }: { profile: SportsPlayerProfile; t: Copy; language: Language }) {
  return profile.injury
    ? <p className="pp-injury is-hurt">{say(profile.injury.status, language)}{profile.injury.expectedReturn && ` · ${t.back_on(profile.injury.expectedReturn)}`}</p>
    : <p className="pp-injury">{t.fit}</p>
}

function Injuries({ profile, t, language, locale }: { profile: SportsPlayerProfile; t: Copy; language: Language; locale: string }) {
  const date = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: '2-digit' })
  const history = profile.injuryHistory
  const total = (key: 'days' | 'gamesMissed') => history?.length && history.every((item) => item[key] !== null)
    ? history.reduce((sum, item) => sum + (item[key] ?? 0), 0) : '–'

  return (
    <div className="pp-injuries">
      <CurrentInjury profile={profile} t={t} language={language} />
      {!history ? <p className="pp-note">{t.injuriesMissing}</p>
        : !history.length ? <p className="md-empty">{t.noInjuries}</p>
        : <>
          <Metrics items={[[t.injuryCount, history.length], [t.days, total('days')], [t.gamesMissed, total('gamesMissed')]]} />
          <ul>
            {history.map((record, index) => (
              <li key={`${record.from}-${record.injury}-${index}`} className={record.until === null ? 'is-open' : undefined}>
                <span>
                  <strong>{record.injury}</strong>
                  <small>{record.from ? date.format(new Date(record.from)) : '?'} – {record.until ? date.format(new Date(record.until)) : t.stillOut}</small>
                </span>
                <span>
                  <strong>{record.days === null ? '–' : t.daysCount(record.days)}</strong>
                  <small>{record.gamesMissed === null ? '–' : t.matchesCount(record.gamesMissed)}</small>
                </span>
              </li>
            ))}
          </ul>
        </>}
    </div>
  )
}

type TitleWin = { season: string; trophy: SportsPersonTrophy }

// The feed splits the same competition by team. Keep the winning club with each season.
function titleGroups(trophies: SportsPersonTrophy[]) {
  const groups = new Map<string, { wins: Map<string, TitleWin>; runners: Set<string> }>()
  for (const trophy of trophies) {
    const key = trophy.competition.trim().toLowerCase()
    const group = groups.get(key) ?? { wins: new Map<string, TitleWin>(), runners: new Set<string>() }
    for (const season of trophy.seasonsWon) {
      if (season.trim()) group.wins.set(seasonKey(season.trim()), { season, trophy })
    }
    for (const season of trophy.seasonsRunnerUp) group.runners.add(season)
    groups.set(key, group)
  }
  const newestFirst = (a: TitleWin, b: TitleWin) =>
    seasonKey(b.season).localeCompare(seasonKey(a.season), undefined, { numeric: true })
  return [...groups.values()].filter((group) => group.wins.size)
    .map((group) => ({ wins: [...group.wins.values()].sort(newestFirst), runners: [...group.runners] }))
    .sort((a, b) => newestFirst(a.wins[0], b.wins[0]))
}

function TitleCard({ wins, runners, t, onOpenTeam }: { wins: TitleWin[]; runners: string[]; t: Copy; onOpenTeam: OpenTeam }) {
  const [expanded, setExpanded] = useState(false)
  const [latest, ...older] = wins
  const { competition } = latest.trophy
  const club = ({ trophy }: TitleWin) =>
    <Club name={trophy.team} logo={trophy.logo} id={trophy.teamId} t={t} onOpenTeam={onOpenTeam} />
  const expandable = older.length > 0 || runners.length > 0
  return (
    <li>
      <div className="pp-title-head">
        <TrophyIcon competition={competition} />
        <div className="pp-title-name"><strong>{competition}</strong>{club(latest)}</div>
        <div className="pp-title-last"><b>{t.times(wins.length)}</b><small>{latest.season}</small></div>
        {expandable && <button className="pp-title-toggle" type="button" aria-expanded={expanded}
          aria-label={`${competition} · ${t.olderTitles}`} onClick={() => setExpanded(!expanded)} />}
      </div>
      {expanded && <div className="pp-title-history">
        {older.map((win) => <div key={win.season}>{club(win)}<b>{win.season}</b></div>)}
        {runners.length > 0 && <small>{t.runnerUp(runners.join(', '))}</small>}
      </div>}
    </li>
  )
}

function Titles({ trophies, t, onOpenTeam }: { trophies: SportsPersonTrophy[]; t: Copy; onOpenTeam: OpenTeam }) {
  const groups = (['coach', 'player'] as const).map((role) => ({
    role, competitions: titleGroups(trophies.filter((trophy) => trophy.role === role)),
  })).filter((group) => group.competitions.length)
  if (!groups.length) return <p className="md-empty">{t.noTitles}</p>
  return groups.map(({ role, competitions }) => {
    const wins = competitions.flatMap((group) => group.wins)
    const teams = new Set(wins.map(({ trophy }) => trophy.teamId || trophy.team))
    return (
      <section key={role} className="pp-titles">
        {groups.length > 1 && <h4>{role === 'coach' ? t.asCoach : t.asPlayer}</h4>}
        <Metrics items={[[t.titles, wins.length], [t.competitions, competitions.length], [t.clubs, teams.size]]} />
        <ul>
          {competitions.map((group) => <TitleCard key={group.wins[0].trophy.competition} {...group} t={t} onOpenTeam={onOpenTeam} />)}
        </ul>
      </section>
    )
  })
}

interface PlayerProfileProps {
  id: string
  name: string
  language: Language
  locale: string
  onBack: () => void
  backLabel?: string
  renderFallback?: (notice: ReactNode, loading: boolean) => ReactNode
  /** A club name of the profile opens the team page. */
  onOpenTeam?: (id: string) => void
}

function ProfilePortrait({ id, name }: { id: string; name: string }) {
  const [failed, setFailed] = useState(false)
  return <span className="pp-portrait">{failed ? <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="22" r="12" fill="currentColor" /><path d="M10 60v-6a22 22 0 0 1 44 0v6Z" fill="currentColor" /></svg> : <img src={`https://images.fotmob.com/image_resources/playerimages/${encodeURIComponent(id)}.png`} alt={name} width={72} height={72} referrerPolicy="no-referrer" onError={() => setFailed(true)} />}</span>
}

/** The profile of a player or a coach, shown in the panel instead of the match or the team until "back". */
export function PlayerProfile({ id, name, language, locale, onBack, backLabel, renderFallback, onOpenTeam }: PlayerProfileProps) {
  const t = copy[language === 'de' ? 'de' : 'en']
  const navigation = useDetailNavigation()
  const openTeam = navigation ? (teamId: string) => {
    const label = language === 'de' ? `Zurück zu ${name}` : `Back to ${name}`
    navigation.push({ backLabel: label, content: <TeamProfile team={{ id: teamId }} language={language} locale={locale} backLabel={label} onBack={navigation.back} /> })
  } : onOpenTeam
  const { profile, loading, retry } = usePlayerProfile(id, language === 'de' ? 'de' : 'en')
  const [chosen, setChosen] = useState<Tab | null>(null)
  const coach = profile?.isCoach ?? false
  useDetailTitle(coach ? t.coach : (language === 'de' ? 'Spielerprofil' : 'Player profile'))
  const tabs: { id: Tab; label: string }[] = coach
    ? [{ id: 'coaching', label: t.coachCareer }, { id: 'career', label: t.playerCareer }, { id: 'titles', label: t.titles }]
    : [{ id: 'recent', label: t.recent }, { id: 'career', label: t.career }, { id: 'transfers', label: t.transfers }, { id: 'injuries', label: t.injuries }, { id: 'titles', label: t.titles }]
  const tab = tabs.find((item) => item.id === chosen)?.id ?? tabs[0].id

  let body: ReactNode
  if (!profile) {
    const error = <div className="md-empty" aria-live="polite"><span>{t.down}</span> <button type="button" className="sp-text-button" onClick={retry}>{t.retry}</button></div>
    const notice = loading ? <p className="md-empty" aria-live="polite">{t.loading}</p> : error
    body = renderFallback ? renderFallback(notice, loading) : notice
  } else {
    const current = profile.coachCareer?.find((stint) => stint.active)
    body = (
      <>
        <ProfileHeader profile={profile} t={t} language={language} locale={locale} />
        {coach && current && <CoachRecord stint={current} t={t} locale={locale} />}
        {!coach && profile.injury && tab !== 'injuries' && <CurrentInjury profile={profile} t={t} language={language} />}
        <div className="sp-filter md-tabs" role="tablist" aria-label={profile.name}>
          {tabs.map((item) => (
            <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={tab === item.id ? 'active' : ''} onClick={() => setChosen(item.id)}>{item.label}</button>
          ))}
        </div>
        <div role="tabpanel">
          {!coach && <section className="pp-recent-panel" hidden={tab !== 'recent'} key={profile.id}><RecentMatches profile={profile} t={t} language={language} locale={locale} onOpenTeam={openTeam} /></section>}
          {tab === 'career' && <Career profile={profile} t={t} locale={locale} onOpenTeam={openTeam} />}
          {tab === 'coaching' && <CoachCareer stints={profile.coachCareer ?? []} t={t} locale={locale} onOpenTeam={openTeam} />}
          {tab === 'transfers' && <Transfers profile={profile} t={t} language={language} locale={locale} />}
          {tab === 'injuries' && <Injuries profile={profile} t={t} language={language} locale={locale} />}
          {tab === 'titles' && <Titles trophies={profile.trophies ?? []} t={t} onOpenTeam={openTeam} />}
        </div>
      </>
    )
  }

  return (
    <div className="pp pp-profile" aria-label={name}>
      <DetailBack onBack={onBack} label={backLabel ?? t.back} />
      {body}
    </div>
  )
}
