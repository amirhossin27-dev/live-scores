import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { DetailBack, useDetailNavigation, useDetailTitle } from '../../components/DetailNavigation'
import type { Language } from '../../types/platform'
import { PlayerProfile } from './PlayerProfile'
import { TeamProfile } from './TeamProfile'
import type { SportsLineup, SportsPlayer, SportsSide } from './sportsApi'
import { countryName } from './sportsCountries'
import { teamName } from './sportsNames'
import { Rating } from './sportsRating'

const copy = {
  de: {
    player: 'Spielerprofil', team: 'Teamprofil', matchData: 'Daten aus diesem Spiel',
    unavailable: 'Das vollständige Profil ist für dieses Spiel nicht verfügbar.',
    shirt: 'Rückennummer', country: 'Nationalität', rating: 'Note',
    on: 'Eingewechselt', off: 'Ausgewechselt', formation: 'Formation', coach: 'Trainer',
    starters: 'Startelf', bench: 'Ersatzbank', backToTeam: (name: string) => `Zurück zu ${name}`,
  },
  en: {
    player: 'Player profile', team: 'Team profile', matchData: 'Data from this match',
    unavailable: 'The full profile is unavailable for this match.',
    shirt: 'Shirt number', country: 'Nationality', rating: 'Rating',
    on: 'Subbed on', off: 'Subbed off', formation: 'Formation', coach: 'Coach',
    starters: 'Starting XI', bench: 'Bench', backToTeam: (name: string) => `Back to ${name}`,
  },
}

interface MatchProfileProps {
  language: Language
  locale: string
  backLabel: string
}

function MatchProfilePreview({ title, backLabel, notice, children }: { title: string; backLabel: string; notice: string; children: ReactNode }) {
  const navigation = useDetailNavigation()!
  useDetailTitle(title)
  return <section className="pp">
    <DetailBack label={backLabel} onBack={navigation.back} />
    {children}
    <p className="md-empty">{notice}</p>
  </section>
}

export function MatchPlayerProfile({ player, club, language, locale, backLabel }: MatchProfileProps & { player: SportsPlayer; club: string }) {
  const navigation = useDetailNavigation()!
  const t = copy[language]
  const facts: [string, ReactNode][] = []
  if (player.jersey) facts.push([t.shirt, player.jersey])
  if (player.country) facts.push([t.country, countryName(player.country, language)])
  if (player.rating !== null) facts.push([t.rating, <Rating value={player.rating} locale={locale} />])
  if (player.subIn !== null) facts.push([t.on, `${player.subIn}′`])
  if (player.subOut !== null) facts.push([t.off, `${player.subOut}′`])
  const fallback = <>
    <header className="pp-head"><div><h3>{player.name}</h3><p>{[club, t.matchData].filter(Boolean).join(' · ')}</p></div></header>
    {facts.length > 0 && <dl className="pp-facts">
      {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>}
  </>

  return player.profileId
    ? <PlayerProfile id={player.profileId} name={player.name} language={language} locale={locale} backLabel={backLabel} onBack={navigation.back} fallback={fallback} />
    : <MatchProfilePreview title={t.player} backLabel={backLabel} notice={t.unavailable}>{fallback}</MatchProfilePreview>
}

interface MatchTeamProfileProps extends MatchProfileProps {
  team: SportsSide
  profileId?: string | null
  competition: string
  lineup?: SportsLineup
}

export function MatchTeamProfile({ team, profileId, competition, lineup, language, locale, backLabel }: MatchTeamProfileProps) {
  const navigation = useDetailNavigation()!
  const teamRef = useMemo(() => profileId ? { id: profileId } : null, [profileId])
  const t = copy[language]
  const name = teamName(team.name, language)
  const playerBack = t.backToTeam(name)
  const openPlayer = (player: SportsPlayer) => navigation.push({ backLabel: playerBack, content: <MatchPlayerProfile player={player} club={name} language={language} locale={locale} backLabel={playerBack} /> })
  const groups = lineup ? [[t.starters, lineup.starters], [t.bench, lineup.bench]] as const : []
  const fallback = <>
    <header className="tp-head">
      {team.logo && <img className="tp-crest" src={team.logo} alt="" referrerPolicy="no-referrer" />}
      <div><h3>{name}</h3><p>{competition} · {t.matchData}</p></div>
    </header>
    {(lineup?.formation || lineup?.coach) && <dl className="pp-facts tp-facts">
      {lineup.formation && <div><dt>{t.formation}</dt><dd>{lineup.formation}</dd></div>}
      {lineup.coach && <div><dt>{t.coach}</dt><dd>{lineup.coach}</dd></div>}
    </dl>}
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
  </>

  return teamRef
    ? <TeamProfile team={teamRef} language={language} locale={locale} backLabel={backLabel} onBack={navigation.back} fallback={fallback} />
    : <MatchProfilePreview title={t.team} backLabel={backLabel} notice={t.unavailable}>{fallback}</MatchProfilePreview>
}
