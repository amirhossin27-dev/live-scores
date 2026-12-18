import { pdcId, type SportsCompetitionScores, type SportsMatch, type SportsSide } from '../../shared/scoreboard'
import type { Store } from './store'

// OpenLigaDB community competitions use different shortcuts each year. Only verified PDC editions.
const editions = [
  { start: '20251211', end: '20260103', path: 'PDCWM/2026' },
  { start: '20261211', end: '20270103', path: 'PDCDWM/2027' },
]
export function edition(day: string) {
  return editions.find(({ start, end }) => day >= start && day <= end)
}

interface Player { teamName: string; teamIconUrl?: string | null }
interface Fixture {
  matchID: number
  matchDateTimeUTC: string
  matchIsFinished: boolean
  group: { groupOrderID: number }
  team1: Player
  team2: Player
  matchResults: { resultTypeID: number; pointsTeam1: number; pointsTeam2: number }[]
  goals?: { comment?: string | null }[]
  lastUpdateDateTime: string
}

// Interpret flag metadata only. Never fetch or expose arbitrary third-party image URLs.
const flags: Record<string, string> = {
  Argentina: 'ar', Australia: 'au', Austria: 'at', Belgium: 'be', Canada: 'ca', England: 'gb-eng',
  Germany: 'de', Hong_Kong: 'hk', Hungary: 'hu', India: 'in', Ireland: 'ie', Japan: 'jp', Kenya: 'ke',
  Latvia: 'lv', Lithuania: 'lt', Macau: 'mo', New_Zealand: 'nz', Northern_Ireland: 'gb-nir', Norway: 'no',
  Poland: 'pl', Portugal: 'pt', Scotland: 'gb-sct', South_Africa: 'za', Spain: 'es', Sweden: 'se',
  Czech_Republic: 'cz', Netherlands: 'nl', "People's_Republic_of_China": 'cn', Philippines: 'ph',
  United_States: 'us', Wales: 'gb-wls', Switzerland: 'ch', France: 'fr', Finland: 'fi', Denmark: 'dk',
}
function flag(url?: string | null) {
  if (!url) return null
  try {
    const file = decodeURIComponent(new URL(url).pathname.split('/').pop()!)
    const country = /^Flag_of_(?:the_)?(.+?)(?:_\(.*\))?\.svg$/i.exec(file)?.[1]
    return country && Object.hasOwn(flags, country) ? flags[country] : null
  } catch { return null }
}

function player(team: Player, score: number | undefined, other: number | undefined, finished: boolean): SportsSide {
  const name = team.teamName.trim()
  if (!name) throw new Error('Missing PDC player')
  const [first, ...rest] = name.split(/\s+/)
  return { name, shortName: rest.length ? rest.join(' ') + ' ' + first[0] + '.' : name, logo: null,
    score: score == null ? null : String(score), winner: finished && score != null && other != null ? score > other : null }
}

// "(3:2f, 2:1, 0:0)" = one finished set, current legs, then a placeholder.
// Comments are optional free text. Reject unrecognised or contradictory breakdowns.
function legScores(text: string | null | undefined, home: number, away: number, finished: boolean): number[][] {
  if (!text || typeof text !== 'string' || !/^\(\s*\d:\d[fF]?(?:,\s*\d:\d[fF]?){0,12}\s*\)$/.test(text.trim())) return []
  const sets = [...text.matchAll(/(\d):(\d)(f?)/gi)]
  const done = home + away
  const completed = sets.slice(0, done)
  if (sets.some(([, a, b]) => +a > 6 || +b > 6) || completed.length !== done || completed.some(([, a, b, f]) => !f || a === b)
    || completed.filter(([, a, b]) => a > b).length !== home || sets.slice(done).some(s => s[3])) return []
  return sets.slice(0, done + Number(!finished)).map(([, a, b]) => [+a, +b])
}

export function parsePdc(row: Fixture): SportsMatch {
  const result = row.matchResults.find(r => r.resultTypeID === 2)
  const home = result?.pointsTeam1, away = result?.pointsTeam2
  const finished = row.matchIsFinished
  const round = row.group.groupOrderID
  const start = row.matchDateTimeUTC
  if (!Number.isInteger(row.matchID) || !Number.isFinite(Date.parse(start)) || !Number.isInteger(round) || round < 1 || round > 7
    || typeof finished !== 'boolean' || (finished && !result)
    || (result && ![home, away].every(n => Number.isInteger(n) && n! >= 0 && n! <= 7))) throw new Error('Invalid PDC fixture')
  // OpenLigaDB timestamps are local German wall time without a zone, always CET in these editions.
  const updated = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?$/.test(row.lastUpdateDateTime)
    ? row.lastUpdateDateTime + '+01:00' : null
  const legs = result ? legScores(row.goals?.at(-1)?.comment, home!, away!, finished) : []
  return { id: String(row.matchID), start, status: finished ? 'finished' : result ? 'live' : 'scheduled',
    statusText: '', title: null, detail: null,
    home: player(row.team1, home, away, finished), away: player(row.team2, away, home, finished),
    darts: { round, updated, legs, flags: [flag(row.team1.teamIconUrl), flag(row.team2.teamIconUrl)] } }
}

export function pdcDay(day: string, matches: SportsMatch[] = []): SportsCompetitionScores {
  // Both tournaments are entirely in winter. OpenLigaDB groups games by German calendar day.
  const selected = matches.filter(m => new Date(Date.parse(m.start) + 3600000).toISOString().slice(0, 10).replaceAll('-', '') === day)
  selected.sort((a, b) => Number(b.status === 'live') - Number(a.status === 'live') || Date.parse(a.start) - Date.parse(b.start))
  return { id: pdcId, name: 'PDC World Darts Championship', matches: selected }
}

const hour = 3600000
interface Season { matches: SportsMatch[]; stamps: Record<number, string>; refreshed: number }
interface Poll { next: number; failures: number }
async function read(path: string) {
  const response = await fetch('https://api.openligadb.de/' + path, {
    headers: { Accept: 'application/json', 'User-Agent': 'LiveScores/1.0 (+https://github.com/amirhossin27-dev/live-scores/issues)' },
    signal: AbortSignal.timeout(4500), redirect: 'manual',
  })
  if (!response.ok) throw new Error('OpenLigaDB HTTP ' + response.status)
  return response.json()
}
function activeRound(matches: SportsMatch[], now: number) {
  return matches.find(m => m.status !== 'finished' && Date.parse(m.start) <= now + 15 * 60000 && Date.parse(m.start) >= now - 5 * hour)?.darts?.round
}

/** One instance per tournament in a named Durable Object, shared by every client and date. */
export class PdcFeed {
  private pending?: Promise<Season>
  constructor(private store: Store) {}

  async day(day: string) {
    const tournament = edition(day)
    if (!tournament) return pdcDay(day)
    this.pending ??= this.refresh(tournament.path).finally(() => { this.pending = undefined })
    return pdcDay(day, (await this.pending).matches)
  }

  private async refresh(path: string): Promise<Season> {
    const now = Date.now()
    const poll = this.store.get<Poll>('poll')
    const cached = this.store.get<Season>('season')
    if (poll && now < poll.next) {
      if (poll.failures || !cached) throw new Error('OpenLigaDB retry pending')
      return cached
    }
    const jitter = Math.floor(Math.random() * 5000)
    try {
      let season = cached
      const round = cached && activeRound(cached.matches, now)
      // New rounds and fixtures may appear independently of the current round's change stamp.
      let reload = !cached || now - cached.refreshed >= 6 * hour
      if (cached && round && !reload) {
        const stamp = await read('getlastchangedate/' + path + '/' + round)
        if (typeof stamp !== 'string' || !Number.isFinite(Date.parse(stamp))) throw new Error('Invalid PDC timestamp')
        reload = Date.parse(stamp) !== Date.parse(cached.stamps[round])
      }
      if (!season || reload) {
        const rows = await read('getmatchdata/' + path) as Fixture[]
        if (!Array.isArray(rows) || !rows.length) throw new Error('Missing PDC schedule')
        const stamps: Record<number, string> = {}
        for (const row of rows) {
          const n = row.group.groupOrderID
          if (!stamps[n] || row.lastUpdateDateTime > stamps[n]) stamps[n] = row.lastUpdateDateTime
        }
        season = { matches: rows.map(parsePdc), stamps, refreshed: now }
        this.store.put('season', season)
      }
      const starts = season.matches.filter(m => m.status === 'scheduled').map(m => Date.parse(m.start) - now - 15 * 60000).filter(ms => ms > 0)
      const delay = activeRound(season.matches, now) ? 35000 : Math.max(35000, Math.min(6 * hour, ...starts, season.refreshed + 6 * hour - now))
      this.store.put('poll', { failures: 0, next: now + delay + jitter })
      return season
    } catch (error) {
      const failures = (poll?.failures ?? 0) + 1
      this.store.put('poll', { failures, next: now + Math.min(hour, 60000 * 2 ** (failures - 1)) + jitter })
      throw error
    }
  }
}
