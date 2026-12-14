import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { parseSummary, parseTable, useMatchPreview, useTablePreview } from './sportsPreview'
import { loadMatchDetails, loadPlayerProfile, loadStandings, loadTeam } from './sportsApi'

const league = 'soccer/ger.1'
const header = { competitions: [{ id: '123', competitors: [
  { team: { id: '1' }, homeAway: 'home' }, { team: { id: '2' }, homeAway: 'away' },
] }] }
const row = (name: string, value: number) => ({
  team: { displayName: name },
  stats: [{ name: 'rank', value }, { name: 'points', displayValue: '10' },
    { name: 'pointsFor', displayValue: '6' }, { name: 'pointsAgainst', displayValue: '2' }],
})
const standings = { seasonDisplayName: '2026-27 German Bundesliga', entries: [row('B', 2), row('A', 1)] }
const fetcher = vi.fn()
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetcher.mockReset())
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals() })

it('waits for the main API first and does not request previews for fast responses', async () => {
  const view = renderHook((pending: boolean) => useMatchPreview(league, '123', pending), { initialProps: true })
  await act(() => vi.advanceTimersByTimeAsync(899))
  view.rerender(false)
  await act(() => vi.advanceTimersByTimeAsync(1000))
  expect(fetcher).not.toHaveBeenCalled()
})

it('previews a slow game, isolates match IDs and cancels in-flight reads', async () => {
  fetcher.mockResolvedValueOnce(Response.json({ header })).mockReturnValue(new Promise(() => {}))
  const view = renderHook((id: string) => useMatchPreview(league, id, true), { initialProps: '123' })
  await act(() => vi.advanceTimersByTimeAsync(900))
  expect(view.result.current?.id).toBe('123')
  expect(fetcher.mock.calls[0][1]).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' })
  view.rerender('456')
  expect(view.result.current).toBeNull()
  await act(() => vi.advanceTimersByTimeAsync(900))
  view.unmount()
  expect(fetcher.mock.calls[1][1].signal.aborted).toBe(true)
})

it('shows misses and saves as missed penalties in the preview, excluding shootouts and awards', () => {
  const kick = (type: string, shootout = false) => ({
    type: { type }, shootout, team: { id: '1' }, clock: { displayValue: "84'" }, participants: [{ athlete: { displayName: 'Harry Kane' } }],
  })
  const data = parseSummary({ header, keyEvents: [
    kick('penalty---scored'), kick('penalty---missed'), kick('penalty---saved'), kick('penalty---saved', true), kick('penalty-awarded'),
  ] })
  expect(data?.events.map(event => event.kind)).toEqual(['penalty', 'missed-penalty', 'missed-penalty'])
  expect(data?.events[1]).toMatchObject({ side: 'home', minute: "84'", player: 'Harry Kane' })
})

it('keeps shootouts and unrelated teams out of the timeline and aligns statistics by team', () => {
  const card = { type: { type: 'yellow-card' }, team: { id: '2' }, participants: [{ athlete: { displayName: 'Player' } }] }
  const stat = (id: string, displayValue: string) => ({ team: { id }, statistics: [{ name: 'totalShots', displayValue }] })
  const data = parseSummary({ header, keyEvents: [
    card, { ...card, type: { type: 'red-card' } }, { ...card, shootout: true }, { ...card, team: { id: '3' } },
  ], boxscore: { teams: [stat('2', '4'), stat('1', '8')] } })
  expect(data?.events.map(e => [e.kind, e.side])).toEqual([['yellow', 'away'], ['yellow-red', 'away']])
  expect(data?.stats[0]).toMatchObject({ home: '8', away: '4' })
})

it('shows only the current competition, ordered by rank, without inventing live changes', async () => {
  fetcher.mockResolvedValueOnce(Response.json({ children: [{ standings }] }))
  const view = renderHook((id: string) => useTablePreview(id, true), { initialProps: league })
  await act(() => vi.advanceTimersByTimeAsync(1150))
  expect(view.result.current?.season).toBe('2026/2027')
  expect(view.result.current?.table?.groups[0].rows[0]).toMatchObject({ name: 'A', values: ['–', '–', '–', '–', '6:2', '–', '10'] })
  expect(view.result.current?.table?.live).toBeFalsy()
  view.rerender('soccer/eng.1')
  expect(view.result.current).toBeNull()
  expect(parseTable({})).toBeNull()
})

it('does not cache errors, aborted responses or different languages, seasons and games together', async () => {
  fetcher.mockResolvedValueOnce(Response.json({}, { status: 502 })).mockImplementation(async () => Response.json({ table: {}, status: 'live' }))
  await expect(loadPlayerProfile('7', 'de')).rejects.toThrow()
  await loadPlayerProfile('7', 'de')
  await loadPlayerProfile('7', 'de')
  await loadPlayerProfile('7', 'en')
  await loadTeam({ id: '8' })
  await loadTeam({ id: '8' })
  expect(fetcher).toHaveBeenCalledTimes(4)
  await loadStandings(league, null)
  await loadStandings(league, null)
  await loadStandings(league, null, undefined, '2022/2023')
  await loadMatchDetails(league, '123')
  await loadMatchDetails(league, '123')
  expect(fetcher).toHaveBeenCalledTimes(7)
  const controller = new AbortController()
  const request = loadMatchDetails(league, '456', controller.signal)
  controller.abort()
  await expect(request).rejects.toThrow()
  await loadMatchDetails(league, '456')
  expect(fetcher).toHaveBeenCalledTimes(9)
  await vi.advanceTimersByTimeAsync(15_000)
  await loadMatchDetails(league, '123')
  await loadTeam({ id: '8' })
  expect(fetcher).toHaveBeenCalledTimes(10)
})
