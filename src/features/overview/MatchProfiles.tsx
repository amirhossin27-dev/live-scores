import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { DetailBack, useDetailNavigation, useDetailTitle } from '../../components/DetailNavigation'
import type { Language } from '../../types/platform'
import { PlayerProfile } from './PlayerProfile'
import { TeamProfile } from './TeamProfile'
import { findOpenFootballBasePlayer, useOpenFootballBaseClub } from './openFootballBase'
import type { OpenFootballBaseDataset, OpenFootballBaseMatch, OpenFootballBaseSource } from './openFootballBase'
import type { SportsLineup, SportsPlayer, SportsSide } from './sportsApi'
import { countryName } from './sportsCountries'
import { teamName } from './sportsNames'
import { Rating } from './sportsRating'

const copy = {
  de: {
    player: 'Spielerprofil', team: 'Teamprofil', matchData: 'Daten aus diesem Spiel',
    unavailable: 'Das vollständige Profil ist für dieses Spiel nicht verfügbar.',
    loading: 'Ergänzende Profildaten werden geladen …',
    shirt: 'Rückennummer', country: 'Nationalität', rating: 'Note',
    on: 'Eingewechselt', off: 'Ausgewechselt', formation: 'Formation', coach: 'Trainer',
    starters: 'Startelf', bench: 'Ersatzbank', backToTeam: (name: string) => `Zurück zu ${name}`,
    position: 'Position', birthDate: 'Geburtsdatum', birthPlace: 'Geburtsort', height: 'Größe',
    positions: { GK: 'Tor', DF: 'Abwehr', MF: 'Mittelfeld', FW: 'Angriff' },
    career: 'Vereinsstationen', loan: 'Leihe', stadium: 'Stadion', founded: 'Gegründet',
    squad: (season: string) => `Saisonkader ${season}`, snapshot: 'Datenstand', wikipedia: 'Wikipedia-Autorinnen und -Autoren',
  },
  en: {
    player: 'Player profile', team: 'Team profile', matchData: 'Data from this match',
    unavailable: 'The full profile is unavailable for this match.',
    loading: 'Loading additional profile data …',
    shirt: 'Shirt number', country: 'Nationality', rating: 'Rating',
    on: 'Subbed on', off: 'Subbed off', formation: 'Formation', coach: 'Coach',
    starters: 'Starting XI', bench: 'Bench', backToTeam: (name: string) => `Back to ${name}`,
    position: 'Position', birthDate: 'Date of birth', birthPlace: 'Place of birth', height: 'Height',
    positions: { GK: 'Goalkeeper', DF: 'Defence', MF: 'Midfield', FW: 'Attack' },
    career: 'Club career', loan: 'Loan', stadium: 'Stadium', founded: 'Founded',
    squad: (season: string) => `Squad ${season}`, snapshot: 'Snapshot', wikipedia: 'Wikipedia contributors',
  },
}

interface MatchProfileProps {
  language: Language
  locale: string
  backLabel: string
  match: OpenFootballBaseMatch
}

function MatchProfilePreview({ title, backLabel, children }: { title: string; backLabel: string; children: ReactNode }) {
  const navigation = useDetailNavigation()!
  useDetailTitle(title)
  return <section className="pp">
    <DetailBack label={backLabel} onBack={navigation.back} />
    {children}
  </section>
}

function ProfileSources({ dataset, sources, language, locale }: { dataset: OpenFootballBaseDataset; sources: (OpenFootballBaseSource | null)[]; language: Language; locale: string }) {
  const t = copy[language]
  const pages = new Map(sources.filter((source): source is OpenFootballBaseSource => source !== null).map((source) => [source.url, source.title]))
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(dataset.generatedAt))
  return <p className="pp-season-note">
    <a href={dataset.release} target="_blank" rel="noreferrer">OpenFootballBase</a> · {t.snapshot} {date} · <a href={dataset.license} target="_blank" rel="noreferrer">CC BY-SA 4.0</a>
    {pages.size > 0 && <><br />{t.wikipedia} {Array.from(pages, ([url, title]) => <span key={url}> · <a href={url} target="_blank" rel="noreferrer">{title}</a></span>)}</>}
  </p>
}

type PlayerProps = MatchProfileProps & { player: SportsPlayer; club: string }

export function MatchPlayerProfile(props: PlayerProps) {
  const { player, language, locale, backLabel } = props
  const navigation = useDetailNavigation()!
  const title = copy[language].player
  const renderFallback = (notice?: ReactNode, pending = false) => <MatchPlayerData {...props} error={notice} pending={pending} />
  return player.profileId
    ? <PlayerProfile id={player.profileId} name={player.name} language={language} locale={locale} backLabel={backLabel} onBack={navigation.back} renderFallback={renderFallback} />
    : <MatchProfilePreview title={title} backLabel={backLabel}>{renderFallback()}</MatchProfilePreview>
}

function MatchPlayerData({ player, club, match, language, locale, error, pending }: PlayerProps & { error?: ReactNode; pending: boolean }) {
  const t = copy[language]
  const { dataset, club: sourceClub, loading } = useOpenFootballBaseClub(match, pending ? '' : club)
  const source = sourceClub ? findOpenFootballBasePlayer(sourceClub, player, match.start.slice(0, 10)) : null
  const facts: [string, ReactNode][] = []
  if (player.jersey) facts.push([t.shirt, player.jersey])
  if (player.country) facts.push([t.country, countryName(player.country, language)])
  if (player.rating !== null) facts.push([t.rating, <Rating value={player.rating} locale={locale} />])
  if (player.subIn !== null) facts.push([t.on, `${player.subIn}′`])
  if (player.subOut !== null) facts.push([t.off, `${player.subOut}′`])
  if (source) {
    const position = source.position && t.positions[source.position]
    if (!player.country && source.nationality) facts.push([t.country, teamName(source.nationality, language)])
    if (position) facts.push([t.position, position])
    if (source.birthDate) facts.push([t.birthDate, new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(source.birthDate))])
    if (source.birthPlace) facts.push([t.birthPlace, source.birthPlace])
    if (source.heightCm) facts.push([t.height, `${source.heightCm} cm`])
  }
  return <>
    <header className="pp-head"><div><h3>{player.name}</h3><p>{[teamName(club, language), source ? null : t.matchData].filter(Boolean).join(' · ')}</p></div></header>
    {facts.length > 0 && <dl className="pp-facts">
      {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>}
    {source && source.career.length > 0 && <section className="tp-section">
      <h4>{t.career}</h4>
      <table className="tp-squad" aria-label={t.career}>
        <tbody>{source.career.map((entry, index) => <tr key={index}>
          <td>{entry.years}</td>
          <th scope="row" className="is-left">{entry.club}{entry.loan && ` (${t.loan})`}</th>
        </tr>)}</tbody>
      </table>
    </section>}
    {source && dataset
      ? <ProfileSources dataset={dataset} sources={[source.source, ...source.career.map((entry) => entry.source)]} language={language} locale={locale} />
      : <ProfileAvailability language={language} loading={loading} error={error} />}
  </>
}

function ProfileAvailability({ language, loading, error }: { language: Language; loading: boolean; error?: ReactNode }) {
  const t = copy[language]
  return loading ? <p className="md-empty" aria-live="polite">{t.loading}</p> : error ?? <p className="md-empty" aria-live="polite">{t.unavailable}</p>
}

interface MatchTeamProfileProps extends MatchProfileProps {
  team: SportsSide
  profileId?: string | null
  competition: string
  lineup?: SportsLineup
}

export function MatchTeamProfile(props: MatchTeamProfileProps) {
  const { profileId, language, locale, backLabel } = props
  const navigation = useDetailNavigation()!
  const teamRef = useMemo(() => profileId ? { id: profileId } : null, [profileId])
  const title = copy[language].team
  const renderFallback = (notice?: ReactNode, pending = false) => <MatchTeamData {...props} error={notice} pending={pending} />
  return teamRef
    ? <TeamProfile team={teamRef} language={language} locale={locale} backLabel={backLabel} onBack={navigation.back} renderFallback={renderFallback} />
    : <MatchProfilePreview title={title} backLabel={backLabel}>{renderFallback()}</MatchProfilePreview>
}

function MatchTeamData({ team, competition, lineup, match, language, locale, error, pending }: MatchTeamProfileProps & { error?: ReactNode; pending: boolean }) {
  const navigation = useDetailNavigation()!
  const t = copy[language]
  const name = teamName(team.name, language)
  const { dataset, club: source, loading } = useOpenFootballBaseClub(match, pending ? '' : team.name)
  const playerBack = t.backToTeam(name)
  const openPlayer = (player: SportsPlayer) => navigation.push({ backLabel: playerBack, content: <MatchPlayerProfile player={player} club={team.name} match={match} language={language} locale={locale} backLabel={playerBack} /> })
  const groups = lineup ? [[t.starters, lineup.starters], [t.bench, lineup.bench]] as const : []
  const squad = source?.players.filter((member) => member.attested) ?? []
  return <>
    <header className="tp-head">
      {team.logo && <img className="tp-crest" src={team.logo} alt="" referrerPolicy="no-referrer" />}
      <div><h3>{name}</h3><p>{source ? competition : `${competition} · ${t.matchData}`}</p></div>
    </header>
    {(lineup?.formation || lineup?.coach || source?.stadium || source?.founded) && <dl className="pp-facts tp-facts">
      {source?.stadium && <div><dt>{t.stadium}</dt><dd>{source.stadium}</dd></div>}
      {source?.founded && <div><dt>{t.founded}</dt><dd>{source.founded}</dd></div>}
      {lineup?.formation && <div><dt>{t.formation}</dt><dd>{lineup.formation}</dd></div>}
      {lineup?.coach && <div><dt>{t.coach}</dt><dd>{lineup.coach}</dd></div>}
    </dl>}
    {dataset && squad.length > 0 && <details className="pp-career-stints">
      <summary>{t.squad(dataset.season)}</summary>
      <table className="tp-squad" aria-label={t.squad(dataset.season)}>
        <colgroup><col className="is-shirt" /><col /></colgroup>
        <tbody>{squad.map((member, index) => <tr key={index}>
          <td className="tp-shirt">{member.shirt}</td><th scope="row" className="is-left">{member.name}</th>
        </tr>)}</tbody>
      </table>
    </details>}
    {groups.filter(([, players]) => players.length > 0).map(([label, players]) => <section key={label} className="tp-section">
      <h4>{label}</h4>
      <table className="tp-squad" aria-label={label}>
        <colgroup><col className="is-shirt" /><col /></colgroup>
        <tbody>
          {players.map((player) => <tr key={`${player.jersey}-${player.name}`}>
            <td className="tp-shirt">{player.jersey}</td>
            <th scope="row" className="is-left"><button type="button" className="tp-player-link" onClick={() => openPlayer(player)}>{player.name}</button></th>
          </tr>)}
        </tbody>
      </table>
    </section>)}
    {source && dataset
      ? <ProfileSources dataset={dataset} sources={[source.source, ...squad.map((member) => member.source)]} language={language} locale={locale} />
      : <ProfileAvailability language={language} loading={loading} error={error} />}
  </>
}
