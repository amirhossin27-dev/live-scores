import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readScreenLog, watchHomeScreenHeight } from './homeScreenHeight'

let stop: () => void = () => undefined
const setView = (width: number, height: number) => { vi.stubGlobal('innerWidth', width); vi.stubGlobal('innerHeight', height) }
const homeScreen = (value: boolean | undefined) => Object.defineProperty(navigator, 'standalone', { configurable: true, value })
/** Counts how often the page height is taken away and given back. */
function countNudges() {
  let count = 0
  const observer = vi.spyOn(document.body.style, 'setProperty').mockImplementation(() => { count += 1 })
  return { get count() { return count }, observer }
}

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  vi.stubGlobal('screen', { width: 393, height: 852 })
  vi.stubGlobal('scrollTo', vi.fn())
  homeScreen(true)
})
afterEach(() => {
  stop()
  stop = () => undefined
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  delete (navigator as unknown as Record<string, unknown>).standalone
  document.body.innerHTML = ''
  localStorage.clear()
})

describe('height of the home screen app', () => {
  it('does nothing in a browser tab', () => {
    homeScreen(undefined)
    setView(393, 700)
    const nudges = countNudges()
    stop = watchHomeScreenHeight()
    vi.advanceTimersByTime(10_000)
    expect(nudges.count).toBe(0)
    expect(readScreenLog()).toEqual([])
  })

  it('leaves a full window alone and notes its size', () => {
    setView(393, 852)
    const nudges = countNudges()
    stop = watchHomeScreenHeight()
    vi.advanceTimersByTime(10_000)
    expect(nudges.count).toBe(0)
    expect(readScreenLog()).toHaveLength(1)
    expect(readScreenLog()[0]).toMatch(/start 852\/852/)
  })

  it('asks iOS again while the window is one status bar short, then gives up', () => {
    setView(393, 793)
    const nudges = countNudges()
    stop = watchHomeScreenHeight()
    vi.advanceTimersByTime(20_000)
    expect(nudges.count).toBe(3)
    expect(readScreenLog()).toHaveLength(2)
    expect(readScreenLog()[1]).toMatch(/start 793\/852 .*x3$/)
  })

  it('stops asking as soon as the window is full', () => {
    setView(393, 793)
    const nudges = countNudges()
    nudges.observer.mockImplementation(() => setView(393, 852))
    stop = watchHomeScreenHeight()
    vi.advanceTimersByTime(20_000)
    expect(nudges.observer).toHaveBeenCalledTimes(1)
    expect(readScreenLog()[1]).toMatch(/start 852\/852 .*x1$/)
  })

  it('checks again after a rotation, measured against the short edge in landscape', () => {
    setView(393, 852)
    stop = watchHomeScreenHeight()
    vi.advanceTimersByTime(10_000)
    const nudges = countNudges()
    setView(852, 393)
    window.dispatchEvent(new Event('orientationchange'))
    vi.advanceTimersByTime(10_000)
    expect(nudges.count).toBe(0)
    expect(readScreenLog().at(-1)).toMatch(/turn 393\/393/)
    setView(393, 793)
    window.dispatchEvent(new Event('orientationchange'))
    vi.advanceTimersByTime(10_000)
    expect(nudges.count).toBe(3)
  })

  it('does not mistake the keyboard for a short window', () => {
    setView(393, 852)
    stop = watchHomeScreenHeight()
    vi.advanceTimersByTime(10_000)
    const nudges = countNudges()
    const input = document.body.appendChild(document.createElement('input'))
    input.focus()
    setView(393, 500)
    window.dispatchEvent(new Event('resize'))
    vi.advanceTimersByTime(10_000)
    expect(nudges.count).toBe(0)
  })

  it('keeps the page itself from scrolling out of place', () => {
    setView(393, 852)
    stop = watchHomeScreenHeight()
    vi.stubGlobal('scrollY', 40)
    window.dispatchEvent(new Event('scroll'))
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it('keeps the last readings across launches', () => {
    setView(393, 852)
    for (let launch = 0; launch < 20; launch++) {
      stop = watchHomeScreenHeight()
      vi.advanceTimersByTime(5_000)
      stop()
    }
    expect(readScreenLog()).toHaveLength(12)
  })
})
