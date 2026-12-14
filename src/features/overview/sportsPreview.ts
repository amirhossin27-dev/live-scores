import { useEffect, useState } from 'react'
import type { SportsEvent, SportsEventKind, SportsMatchDetails, SportsStandings, SportsStat, SportsTableGroup } from './sportsApi'
import { normalizeSportsSeason } from './sportsSeasons'

// Only contact the public feed while the richer API is pending. The full response takes priority.
function usePreview<Feed, T>(path: string | null, loading: boolean, parse: (data: Feed) => T | null) {
  const [preview, setPreview] = useState<{ path: string; data: T } | null>(null)
  useEffect(() => {
    if (!path || !loading) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      if (document.visibilityState === 'hidden') return
      try {
        const response = await fetch('https://site.api.espn.com' + path, {
          credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
        })
        if (!response.ok) return
        const data = parse(await response.json() as Feed)
        if (data && !controller.signal.aborted) setPreview({ path, data })
      } catch { /* The main request handles errors and retries independently. */ }
    }, 900)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [path, loading, parse])
  return path && preview?.path === path ? preview.data : null
}

interface Entry {
  team: { displayName: string }
  stats: { name: string; displayValue?: string; value?: number }[]
}
interface TableNode {
  name?: string
  standings?: { entries?: Entry[]; seasonDisplayName?: string }
  children?: TableNode[]
}

export function parseTable(root: TableNode): Pick<SportsStandings, 'table' | 'season'> | null {
  const groups: SportsTableGroup[] = []
  let season: string | null = null
  function visit(node: TableNode) {
    if (node.standings?.entries?.length) {
      const rows = node.standings.entries.map(({ team, stats }) => {
        const values = new Map(stats.map(s => [s.name, s.displayValue]))
        const rank = stats.find(s => s.name === 'rank')?.value
        if (!rank || !team.displayName || !values.has('points')) throw new Error('Incomplete table')
        return {
          rank, name: team.displayName, logo: null, highlight: false, zone: null,
          values: ['gamesPlayed', 'wins', 'ties', 'losses', 'goals', 'pointDifferential', 'points'].map(key =>
            key === 'goals' ? `${values.get('pointsFor') || '–'}:${values.get('pointsAgainst') || '–'}` : values.get(key) || '–'),
        }
      })
      season ??= normalizeSportsSeason(node.standings.seasonDisplayName?.split(' ')[0])
      groups.push({ name: node.name ?? null, rows: rows.sort((a, b) => a.rank - b.rank) })
    }
    node.children?.forEach(visit)
  }
  visit(root)
  if (!groups.length) return null
  if (groups.length === 1) groups[0].name = null
  return { season, table: { groups, source: 'espn', zones: [], columns: ['gamesPlayed', 'wins', 'ties', 'losses', 'goals', 'goalDifference', 'points'] } }
}

const football = /^soccer\/[a-z0-9][a-z0-9._-]*$/
export function useTablePreview(competition: string, loading: boolean): SportsStandings | null {
  const path = football.test(competition) ? `/apis/v2/sports/${competition}/standings` : null
  const result = usePreview(path, loading, parseTable)
  return result && { competition, ...result, bracket: null }
}

interface Participant { athlete?: { displayName: string }; coach?: { displayName: string } }
interface Team { team: { id: string }; homeAway?: string; score?: string; linescores?: { displayValue: string }[] }
interface Summary {
  header: { competitions: { id: string; competitors: Team[]; status?: { type?: { state?: string; shortDetail?: string } } }[] }
  keyEvents?: { type: { type: string }; team?: { id: string }; shootout?: boolean; participants?: Participant[]; clock?: { displayValue: string } }[]
  boxscore?: { teams?: (Team & { statistics: { name: string; label?: string; displayValue: string }[] })[] }
  gameInfo?: { venue?: { fullName?: string; address?: { city?: string } }; attendance?: number }
}

function eventKind(type: string): SportsEventKind | null {
  if (type.includes('own-goal')) return 'own-goal'
  if (type.startsWith('penalty') && type.includes('scored')) return 'penalty'
  if (type.startsWith('penalty') && (type.endsWith('-missed') || type.endsWith('-saved'))) return 'missed-penalty'
  if (type.startsWith('goal')) return 'goal'
  if (type.includes('yellow-red')) return 'yellow-red'
  if (type.includes('red-card')) return 'red'
  if (type.includes('yellow-card')) return 'yellow'
  return type === 'substitution' ? type : null
}

export function parseSummary(summary: Summary) {
  const game = summary.header.competitions[0]
  const home = game.competitors.find(team => team.homeAway === 'home')
  const away = game.competitors.find(team => team.homeAway === 'away')
  if (!home?.team.id || !away?.team.id) return null
  const events: SportsEvent[] = []
  for (const item of summary.keyEvents ?? []) {
    const kind = eventKind(item.type.type)
    const side = item.team?.id === home.team.id ? 'home' : item.team?.id === away.team.id ? 'away' : null
    if (!side || !kind || item.shootout) continue
    const [first, second] = item.participants ?? []
    const player = first?.coach?.displayName ?? first?.athlete?.displayName ?? null
    const isCoach = !!first?.coach
    const secondYellow = kind === 'red' && player && events.some(e => e.kind === 'yellow' && e.side === side && e.player === player && e.isCoach === isCoach)
    events.push({ kind: secondYellow ? 'yellow-red' : kind, side, minute: item.clock?.displayValue ?? '', player, isCoach, other: second?.athlete?.displayName ?? null })
  }
  const figures = (id: string) => summary.boxscore?.teams?.find(t => t.team.id === id)?.statistics ?? []
  const opponents = new Map(figures(away.team.id).map(s => [s.name, s.displayValue]))
  const stats: SportsStat[] = figures(home.team.id).flatMap(s => {
    const value = opponents.get(s.name)
    return value && s.displayValue ? [{ key: s.name, label: s.label ?? s.name, home: s.displayValue, away: value }] : []
  })
  const info = summary.gameInfo
  const type = game.status?.type
  const status = type?.state === 'in' ? 'live' : type?.state === 'post' ? 'finished' : undefined
  return {
    id: game.id, stats, events, lineups: [],
    status, statusText: type?.shortDetail, homeScore: home.score, awayScore: away.score,
    homePeriods: home.linescores?.map(s => s.displayValue) ?? [], awayPeriods: away.linescores?.map(s => s.displayValue) ?? [],
    venue: info?.venue?.fullName ?? null, city: info?.venue?.address?.city ?? null, attendance: info?.attendance || null,
  } satisfies Partial<SportsMatchDetails> & { homeScore?: string; awayScore?: string }
}

export function useMatchPreview(competition: string, id: string, loading: boolean) {
  const path = football.test(competition) && /^\d+$/.test(id) ? `/apis/site/v2/sports/${competition}/summary?event=${id}` : null
  const result = usePreview(path, loading, parseSummary)
  return result?.id === id ? result : null
}
