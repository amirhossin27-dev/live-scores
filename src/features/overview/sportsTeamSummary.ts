import type { SportsTeamTransfer, SportsTrophy } from './sportsApi'
import { sportsCatalog } from './sportsCatalog'

const normalize = (name: string) => name.toLowerCase().replace(/[\s-]/g, '')
const domestic = new Set(sportsCatalog
  .filter(({ group }) => group === 'leagues' || group === 'cups')
  .flatMap(({ name }) => [normalize(name.de), normalize(name.en)]))

// The club feed only names the competition. Keep unrecognised trophies in the total.
function titleScope(name: string, league: string | null) {
  if (/\b(uefa|fifa|conmebol|concacaf|afc|caf|ofc|champions league|champions cup|europa league|conference league|world cup|european cup|cup winners.? cup|libertadores|sudamericana|intercontinental|intertoto|weltpokal|europapokal|klub-weltmeisterschaft|world clubs cup|nations league)\b/i.test(name)) return 'international'
  if (domestic.has(normalize(name)) || (league && normalize(name) === normalize(league)) ||
    /^(cup|league cup|liga pokal|ligapokal|dfl[ -]?supercup|german championship|meisterschaft|community shield|carabao cup|supercoppa italiana|supercopa de españa|coupe de la ligue|trophée des champions|knvb beker|primeira liga|taça de portugal|mls cup)$/i.test(name)) return 'domestic'
  return 'other'
}

export function titleTotals(trophies: SportsTrophy[], league: string | null) {
  const counts = { total: 0, domestic: 0, international: 0, other: 0 }
  for (const trophy of trophies) {
    const wins = trophy.won || trophy.seasonsWon.length
    counts.total += wins
    counts[titleScope(trophy.competition, league)] += wins
  }
  return counts
}

// Transfer dates are calendar dates. Reading the ISO fields avoids shifting July 1 in western time zones.
export function transferSeason(date: string, clubSeason: string | null) {
  const year = Number(date.slice(0, 4))
  if (/^\d{4}$/.test(clubSeason?.trim() ?? '')) return String(year)
  const start = Number(date.slice(5, 7)) < 7 ? year - 1 : year
  return `${start}/${String(start + 1).slice(-2)}`
}

export function transferSummary(moves: SportsTeamTransfer[]) {
  const groups: Record<SportsTeamTransfer['direction'], SportsTeamTransfer[]> = { in: [], out: [], extension: [] }
  let spent = 0
  let income = 0
  let unknown = 0
  for (const move of moves) {
    groups[move.direction].push(move)
    if (move.direction === 'extension' || move.feeKind === 'free') continue
    if ((move.feeKind !== 'fee' && move.feeKind !== 'loan') || move.fee === null) {
      unknown++
    } else if (move.direction === 'in') {
      spent += move.fee
    } else {
      income += move.fee
    }
  }
  return { groups, spent, income, balance: income - spent, unknown }
}
