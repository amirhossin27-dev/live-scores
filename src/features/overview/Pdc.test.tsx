import { act, cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ScoreLayout } from '../../components/ScoreLayout'
import type { SportsMatch } from './sportsApi'
import { PdcDetails, PdcMatches } from './Pdc'
import { pdcRanking } from './pdcRankings'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('uses the pre-WM ranking of the edition, including the January final, and preserves missing ranks', () => {
  const prior = pdcRanking('2026-01-03T20:15:00Z')!
  const current = pdcRanking('2026-12-18T16:00:00+01:00')!
  expect(prior.rank('Martin Schindler')).toBe(13)
  expect(current.rank('Martin Schindler')).toBe(12)
  expect(current.rank('Mario Vandenbogaerde')).toBe(71)
  expect(current.rank('William O’Connor')).toBe(29)
  expect(current.rank('Lihao Wen')).toBeUndefined()
  expect(current.rank('Wen')).toBeUndefined()
  expect(pdcRanking('2027-01-03T19:00:00Z')).toBe(current)
  expect(pdcRanking('2027-12-18T20:00:00Z')).toBeUndefined()
})

it('fits full names, then initials, then two rows, and returns to full names when space grows', () => {
  let width = 480
  let resize = () => {}
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resize = callback }
    observe() {}
    disconnect() {}
  })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return new DOMRect(0, 0, this.matches('.pdc-measure.full') ? 420 : this.matches('.pdc-measure.short') ? 355 : width, 60)
  })
  const match: SportsMatch = {
    id: '1', status: 'finished', start: '2026-12-18T16:00:00Z', title: null, detail: null, statusText: '',
    darts: { round: 1, legs: [], flags: ['de', 'be'] },
    home: { name: 'Martin Schindler', shortName: null, logo: null, score: '3', winner: true },
    away: { name: 'Mario Vandenbogaerde', shortName: null, logo: null, score: '1', winner: false },
  }
  const { container } = render(<ScoreLayout.Provider value="desktop">
    <PdcMatches.Provider value={{ matches: [match], stale: false }}>
      <PdcDetails match={match} language="de" closeLabel="Schließen" onClose={() => {}} />
    </PdcMatches.Provider>
  </ScoreLayout.Provider>)
  const names = () => Array.from(container.querySelectorAll('.pdc-player .pdc-name > span:not(.sp-sr):not(.pdc-rank)'), el => el.textContent)
  const ranks = () => Array.from(container.querySelectorAll('.pdc-player .pdc-rank'), el => el.textContent)
  expect(names()).toEqual(['Martin Schindler', 'Mario Vandenbogaerde'])
  width = 370
  act(resize)
  expect(names()).toEqual(['M. Schindler', 'M. Vandenbogaerde'])
  expect(ranks()).toEqual(['(12)', '(71)'])
  width = 300
  act(resize)
  expect(container.querySelector('.pdc-stacked')).toBeTruthy()
  expect(names()).toEqual(['Martin Schindler', 'Mario Vandenbogaerde'])
  expect(ranks()).toEqual(['(12)', '(71)'])
  width = 480
  act(resize)
  expect(container.querySelector('.pdc-result > .pdc-pair.full')).toBeTruthy()
})
