import { useDetailNavigation } from '../../components/DetailNavigation'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { SideDrawer } from '../../components/SideDrawer'
import './sportsDetailPanel.css'
import type { Language } from '../../types/platform'
import { MatchLayers } from './MatchDetails'
import { localeFor } from './overviewCopy'
import type { SportsStandings } from './sportsApi'
import type { SportsCompetition } from './sportsCatalog'
import { competitionCountry, competitionName } from './sportsCatalog'
import { useStandings } from './sportsHooks'
import { useTablePreview } from './sportsPreview'
import { standingsViews } from './sportsStandings'
import type { StandingsView } from './sportsStandings'
import { StandingsBody } from './Standings'
import { SportsTabs } from './SportsTabs'
import { TeamProfile } from './TeamProfile'

const copy = {
  de: {
    table: 'Tabelle',
    scorers: 'Top Scorers',
    bracket: 'Turnierbaum',
    close: 'Übersicht',
    loading: 'Tabelle wird geladen …',
    preview: 'ESPN-Vorschau · Live-Tabelle wird geladen …',
    down: 'Die Tabelle ist gerade nicht erreichbar.',
    retry: 'Erneut versuchen',
    none: 'Für diesen Wettbewerb gibt es (noch) keine Tabelle und keinen Turnierbaum.',
    backToTable: 'Zurück zur Tabelle',
  },
  en: {
    table: 'Table',
    scorers: 'Top Scorers',
    bracket: 'Bracket',
    close: 'Overview',
    loading: 'Loading the table …',
    preview: 'ESPN preview · Loading live standings …',
    down: 'The table is not reachable right now.',
    retry: 'Try again',
    none: 'This competition has no table and no bracket (yet).',
    backToTable: 'Back to the table',
  },
}

/** The view a competition opens on: the tree once its knock-out stage has begun, else the table. */
function firstView(standings: SportsStandings, views: StandingsView[]): StandingsView {
  if (views.length < 2) return views[0] ?? 'table'
  const begun = standings.bracket?.rounds.some((round) => round.matchups.some((tie) => tie.games.some((game) => game.status !== 'scheduled')))
  return begun ? 'bracket' : 'table'
}

interface PanelProps {
  competition: SportsCompetition
  language: Language
  onClose: () => void
}

/**
 * The table, the top scorers and the knock-out tree of a competition in a side panel; opened from the title of a competition in the live scores.
 * Matches opened from the form of a team or from a team page lie over the table until "back".
 */
export function CompetitionPanel({ competition, language, onClose }: PanelProps) {
  const t = copy[language === 'de' ? 'de' : 'en']
  return <MatchLayers language={language} frame={(content) => <SideDrawer className="sports-detail-drawer" title={competitionName(competition, language)} subtitle={competitionCountry(competition, language)} closeLabel={t.close} onClose={onClose}>{content}</SideDrawer>}><CompetitionContent competition={competition} language={language} /></MatchLayers>
}
function CompetitionContent({ competition, language }: Omit<PanelProps, 'onClose'>) {
  const t = copy[language === 'de' ? 'de' : 'en']
  const { standings: full, loading, retry } = useStandings(competition.id, null)
  const preview = useTablePreview(competition.id, loading)
  const standings = full ?? preview
  const [chosen, setChosen] = useState<StandingsView | null>(null)
  const navigation = useDetailNavigation()!
  const openTeam = (id: string) => navigation.push({ backLabel: t.backToTable, content: <TeamProfile team={{ id }} language={language} locale={localeFor(language)} backLabel={t.backToTable} onBack={navigation.back} /> })
  const views = standingsViews(standings)
  const football = competition.id.startsWith('soccer/')
  const view = chosen && views.includes(chosen) ? chosen : standings ? firstView(standings, views) : 'table'

  let body: ReactNode
  if (!standings) {
    body = loading
      ? <p className="md-empty" aria-live="polite">{t.loading}</p>
      : <div className="md-empty" aria-live="polite"><span>{t.down}</span> <button type="button" className="sp-text-button" onClick={retry}>{t.retry}</button></div>
  } else if (views.length === 0) {
    body = <p className="md-empty">{t.none}</p>
  } else {
    body = <StandingsBody standings={standings} view={view} language={language} onOpenTeam={football ? openTeam : undefined} />
  }

  return <SportsTabs tabs={views.map((item) => ({ id: item, label: t[item] }))} active={view} label={competitionName(competition, language)} onSelect={setChosen}>
    {!full && preview && view === 'table' && <p className="sp-notice" role="status">
      {loading ? t.preview : t.down} {!loading && <button type="button" className="sp-text-button" onClick={retry}>{t.retry}</button>}
    </p>}
    {body}
  </SportsTabs>
}
