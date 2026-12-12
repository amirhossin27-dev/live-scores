import { describe, expect, it } from 'vitest'
import type { SportsTeamTransfer } from './sportsApi'
import { titleTotals, transferSeason, transferSummary } from './sportsTeamSummary'

describe('club summaries', () => {
  it('uses the feed totals even for partial histories and keeps unclassified cups separate', () => {
    const trophy = { won: 2, seasonsWon: ['2023'], seasonsRunnerUp: [], runnerUp: 0 }
    const names = ['DFB Pokal', 'UEFA Super Cup', 'Bundesliga', 'Copa Libertadores', 'New Trophy']
    expect(titleTotals(names.map(competition => ({ ...trophy, competition })), null))
      .toEqual({ total: 10, domestic: 4, international: 4, other: 2 })
  })

  it('keeps winter transfers with the preceding summer and respects calendar-year seasons', () => {
    expect(transferSeason('2026-06-30', '2026/2027')).toBe('2025/26')
    expect(transferSeason('2026-07-01T00:00:00Z', '2026/2027')).toBe('2026/27')
    expect(transferSeason('2027-01-02', null)).toBe('2026/27')
    expect(transferSeason('2027-01-02', '2027')).toBe('2027')
  })

  it('counts known loan fees, skips renewals and flags missing amounts separately from free transfers', () => {
    const base: SportsTeamTransfer = {
      date: '2026-07-01', player: 'A', playerId: null, position: null, from: null, to: null,
      direction: 'in', fee: null, feeKind: 'unknown', until: null, marketValue: null,
    }
    const summary = transferSummary([
      { ...base, feeKind: 'free' },
      { ...base, feeKind: 'loan', fee: 100000 },
      { ...base, direction: 'out', feeKind: 'fee', fee: 500000 },
      { ...base, feeKind: 'loan' },
      { ...base, direction: 'out', feeKind: 'undisclosed' },
      { ...base, direction: 'extension', feeKind: 'extension' },
    ])
    expect(summary).toMatchObject({ spent: 100000, income: 500000, balance: 400000, unknown: 2 })
    expect(summary.groups.in).toHaveLength(3)
  })
})
