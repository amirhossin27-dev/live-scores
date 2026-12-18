import { afterEach, expect, test, vi } from 'vitest'
import { pdcId } from '../../shared/scoreboard'
import { MemoryStore } from '../src/store'
import { parsePdc, PdcFeed, pdcDay } from '../src/pdc'
import { route, type WatcherApi } from '../src/router'

const match = {
  matchID: 89458, matchDateTimeUTC: '2026-12-18T22:00:00Z', lastUpdateDateTime: '2026-12-18T23:28:15.993',
  matchIsFinished: false, group: { groupOrderID: 1 },
  team1: { teamName: "William O'Connor", teamIconUrl: 'https://example.org/Flag_of_Ireland.svg' },
  team2: { teamName: 'Lihao Wen', teamIconUrl: 'https://example.org/Flag_of_the_People%27s_Republic_of_China.svg?q=x' },
  matchResults: [{ resultTypeID: 2, pointsTeam1: 1, pointsTeam2: 0 }],
  goals: [{ comment: '(3:2f, 2:1, 0:0)' }],
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

test('sets, live legs, players and flags are independent of future placeholders', () => {
  expect(parsePdc(match)).toMatchObject({
    id: '89458', status: 'live', home: { shortName: "O'Connor W.", score: '1', logo: null, winner: null },
    away: { shortName: 'Wen L.', score: '0' }, darts: { flags: ['ie', 'cn'], legs: [[3, 2], [2, 1]] },
  })
  for (const comment of ['', '(1:3f, 1:0)', '3:2', '(3:2f, 2:0f)']) {
    expect(parsePdc({ ...match, goals: [{ comment }] }).darts?.legs).toEqual([])
  }
  expect(parsePdc({ ...match, matchResults: [] })).toMatchObject({ status: 'scheduled', home: { score: null }, darts: { legs: [] } })
  expect(parsePdc({ ...match, matchIsFinished: true, goals: [{ comment: '(3:1f, 1:3f, 2:3f, 3:1f, 5:6f)' }],
    matchResults: [{ resultTypeID: 2, pointsTeam1: 2, pointsTeam2: 3 }] })).toMatchObject({
    status: 'finished', away: { winner: true }, darts: { legs: [[3, 1], [1, 3], [2, 3], [3, 1], [5, 6]] },
  })
})

test('filters by German tournament day and puts live matches first', () => {
  const games = [parsePdc({ ...match, matchResults: [], matchID: 2 }), parsePdc(match),
    parsePdc({ ...match, matchID: 3, matchDateTimeUTC: '2026-12-18T23:00:00Z' })]
  expect(pdcDay('20261218', games).matches.map(m => m.id)).toEqual(['89458', '2'])
  expect(pdcDay('20261219', games).matches.map(m => m.id)).toEqual(['3'])
})

test('one season fetch across days, rechecks only the stamp until it changes, backs off after failure', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-18T22:30:00Z'))
  const source = vi.fn().mockResolvedValueOnce(Response.json([match]))
    .mockResolvedValueOnce(Response.json(match.lastUpdateDateTime))
    .mockResolvedValueOnce(Response.json('2026-12-18T23:32:00'))
    .mockResolvedValueOnce(Response.json([{ ...match, goals: [{ comment: '(3:2f, 2:2)' }] }]))
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
  vi.stubGlobal('fetch', source)
  const store = new MemoryStore()
  const feed = new PdcFeed(store)
  await Promise.all([feed.day('20261218'), feed.day('20261219')])
  await new PdcFeed(store).day('20261218')
  expect(source).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(41000)
  await feed.day('20261218')
  expect(source.mock.calls[1][0]).toContain('/getlastchangedate/PDCDWM/2027/1')
  expect(source).toHaveBeenCalledTimes(2)
  vi.advanceTimersByTime(41000)
  expect((await feed.day('20261218')).matches[0].darts?.legs[1]).toEqual([2, 2])
  vi.advanceTimersByTime(41000)
  await expect(feed.day('20261218')).rejects.toThrow('429')
  vi.advanceTimersByTime(41000)
  await expect(feed.day('20261218')).rejects.toThrow('retry pending')
  expect(source).toHaveBeenCalledTimes(5)
})

test('routes only the WM to the shared feed and isolates failures from ESPN', async () => {
  const fetcher = vi.fn(async () => Response.json({ events: [] }))
  vi.stubGlobal('fetch', fetcher)
  const feed = vi.fn(async () => { throw new Error('test outage') })
  const req = (ids: string, day: string) => route(new Request('https://scores.example/api/sports/scores?date=' + day + '&competitions=' + ids), {} as WatcherApi, feed)
  expect((await req('darts/other', '20261218')).status).toBe(400)
  expect(await (await req(pdcId, '20260820')).json()).toMatchObject({ competitions: [{ id: pdcId, matches: [] }] })
  expect(feed).not.toHaveBeenCalled()
  expect(await (await req('soccer/ger.1,' + pdcId, '20261218')).json()).toMatchObject({ failed: [pdcId], competitions: [{ id: 'soccer/ger.1' }] })
  expect(fetcher).toHaveBeenCalledTimes(1)
  expect(feed).toHaveBeenCalledWith('20261218')
})
