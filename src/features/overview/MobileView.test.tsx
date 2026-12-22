import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../App'
import { loadSportsScores, loadMatchDetails } from './sportsApi'
import type { SportsMatch, SportsMatchDetails } from './sportsApi'

const side = (name: string, score: string | null = null) => ({ name, shortName: null, logo: null, score, winner: null })
const today = new Date()
const code = (offset: number) => {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset)
  return `${day.getFullYear()}${String(day.getMonth() + 1).padStart(2, '0')}${String(day.getDate()).padStart(2, '0')}`
}
const running: SportsMatch = { id: 'a', start: today.toISOString(), status: 'live', statusText: "67'", title: null, detail: null, home: side('Bayern Munich', '2'), away: side('Borussia Dortmund', '1') }
const planned: SportsMatch = { id: 'b', start: today.toISOString(), status: 'scheduled', statusText: '', title: null, detail: null, home: side('RB Leipzig', '0'), away: side('VfB Stuttgart', '0') }
const later: SportsMatch = { ...planned, id: 'c', home: side('Hamburg SV'), away: side('Mainz') }

vi.mock('./sportsApi', async importOriginal => ({
  ...await importOriginal<typeof import('./sportsApi')>(),
  loadSportsScores: vi.fn(),
  loadMatchDetails: vi.fn(),
  searchSports: vi.fn(async () => []),
}))

const nav = () => within(screen.getByRole('navigation', { name: /Hauptnavigation|Main navigation/ }))
const tab = (name: RegExp | string) => nav().getByRole('button', { name })

beforeEach(() => {
  localStorage.clear()
  history.replaceState({}, '', '/')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })))
  vi.mocked(loadSportsScores).mockImplementation(async (ids, date) => ({
    date, failed: [], competitions: ids.map(id => ({ id, name: id, matches: id !== 'soccer/ger.1' ? [] : date === code(0) ? [running, planned] : [later] })),
  }))
  vi.mocked(loadMatchDetails).mockResolvedValue({
    id: 'a', competition: 'soccer/ger.1', start: running.start, status: 'live', statusText: "67'", home: running.home!, away: running.away!,
    homePeriods: ['1', '1'], awayPeriods: ['1', '0'], venue: 'Allianz Arena', city: 'München', attendance: 75000, stats: [],
    events: [{ kind: 'goal', minute: "12'", side: 'home', player: 'Harry Kane', other: null }], lineups: [], referee: { name: 'Felix Zwayer', country: null },
  } as SportsMatchDetails)
})
afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); delete document.documentElement.dataset.theme })

describe('screen readings', () => {
  it('shows them in the settings once the home screen app has noted some', async () => {
    render(<App />)
    await screen.findByText('Bayern München')
    fireEvent.click(tab('Einstellungen'))
    expect(screen.queryByText('Messwerte zum unteren Rand')).toBeNull()
    cleanup()
    localStorage.setItem('live-scores.screen-log', JSON.stringify(['16:20:05 start 793/852 dvh793 vh852 t59 b34']))
    render(<App />)
    await screen.findByText('Bayern München')
    fireEvent.click(tab('Einstellungen'))
    expect(screen.getByText('Messwerte zum unteren Rand')).toBeTruthy()
    expect(screen.getByText('16:20:05 start 793/852 dvh793 vh852 t59 b34')).toBeTruthy()
  })
})

describe('phone calendar', () => {
  it('opens as a sheet and shows the matches of the chosen day', async () => {
    render(<App />)
    await screen.findByText('Bayern München')
    fireEvent.click(screen.getByRole('button', { name: 'Tag im Kalender wählen' }))
    const sheet = screen.getByRole('dialog', { name: 'Tag im Kalender wählen' })
    expect(sheet.classList.contains('is-sheet')).toBe(true)
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
    fireEvent.click(within(sheet).getByRole('button', { name: new Intl.DateTimeFormat('de-DE', { dateStyle: 'full' }).format(tomorrow) }))
    expect(await screen.findByText('Hamburg SV')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('phone navigation', () => {
  it('offers four sections instead of the filter line and the footer tools', async () => {
    render(<App />)
    await screen.findByText('Bayern München')
    expect(nav().getAllByRole('button').map(button => button.querySelector('span')?.textContent)).toEqual(['Spiele', 'Live', 'Favoriten', 'Einstellungen'])
    expect(tab('Spiele').getAttribute('aria-current')).toBe('page')
    expect(tab('Live, 1 laufendes Spiel').querySelector('b')?.textContent).toBe('1')
    expect(document.querySelector('.sp-filter')).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'App-Werkzeuge' })).toBeNull()
    fireEvent.click(tab(/^Live/))
    expect(tab(/^Live/).getAttribute('aria-current')).toBe('page')
    expect(screen.queryByText('RB Leipzig')).toBeNull()
    fireEvent.click(tab('Favoriten'))
    expect(screen.getByText('An diesem Tag spielt keiner deiner Favoriten.')).toBeTruthy()
  })

  it('shows today behind Live and returns to the chosen day', async () => {
    render(<App />)
    await screen.findByText('Bayern München')
    fireEvent.click(screen.getByRole('button', { name: 'Nächster Tag' }))
    await screen.findByText('Hamburg SV')
    expect(tab('Live').querySelector('b')).toBeNull()
    fireEvent.click(tab('Live'))
    expect(await screen.findByText('Bayern München')).toBeTruthy()
    expect(vi.mocked(loadSportsScores).mock.lastCall?.[1]).toBe(code(0))
    fireEvent.click(tab('Spiele'))
    expect(await screen.findByText('Hamburg SV')).toBeTruthy()
  })

  it('keeps a day chosen while Live is shown', async () => {
    render(<App />)
    await screen.findByText('Bayern München')
    fireEvent.click(screen.getByRole('button', { name: 'Nächster Tag' }))
    await screen.findByText('Hamburg SV')
    fireEvent.click(tab('Live'))
    await screen.findByText('Bayern München')
    fireEvent.click(screen.getByRole('button', { name: 'Vorheriger Tag' }))
    fireEvent.click(tab('Spiele'))
    await waitFor(() => expect(vi.mocked(loadSportsScores).mock.lastCall?.[1]).toBe(code(-1)))
  })

  it('closes an open search when another section is chosen', async () => {
    render(<App />)
    await screen.findByText('Bayern München')
    fireEvent.click(screen.getByRole('button', { name: 'Suche öffnen' }))
    expect(screen.getByRole('combobox')).toBeTruthy()
    fireEvent.click(tab('Einstellungen'))
    expect(screen.queryByRole('combobox')).toBeNull()
    fireEvent.click(tab('Spiele'))
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.getByText('Bayern München')).toBeTruthy()
  })

  it('counts the matches of a collapsed competition', async () => {
    render(<App />)
    const league = await screen.findByRole('button', { name: 'Deutschland · Bundesliga', expanded: true })
    expect(league.querySelector('.sp-comp-total')).toBeNull()
    fireEvent.click(league)
    expect(league.querySelector('.sp-comp-total')?.textContent).toBe('2')
  })

  it('marks only matches with a result as scored', async () => {
    render(<App />)
    const line = async (name: string) => (await screen.findByText(name)).closest('li')!
    expect((await line('Bayern München')).classList.contains('has-score')).toBe(true)
    expect((await line('RB Leipzig')).classList.contains('has-score')).toBe(false)
  })
})

describe('phone settings', () => {
  it('groups appearance, notifications and the state of the data on one page', async () => {
    render(<App />)
    await screen.findByText('Bayern München')
    fireEvent.click(tab('Einstellungen'))
    expect(screen.getByRole('heading', { name: 'Einstellungen' })).toBeTruthy()
    expect(tab('Einstellungen').getAttribute('aria-current')).toBe('page')
    expect(within(screen.getByRole('status')).getByText(/^\d\d:\d\d$/)).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'Dunkel' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('live-scores.theme')).toBe('dark')
    fireEvent.click(screen.getByRole('radio', { name: 'English' }))
    expect(localStorage.getItem('live-scores.language')).toBe('en')
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeTruthy()
  })

  it('opens selection and order as pages and leads back', async () => {
    render(<App />)
    await screen.findByText('Bayern München')
    fireEvent.click(tab('Einstellungen'))
    fireEvent.click(screen.getByRole('button', { name: /^Auswahl/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Deutschland · 2. Bundesliga' }))
    const main = () => within(document.querySelector<HTMLElement>('.ms')!)
    fireEvent.click(main().getByRole('button', { name: 'Einstellungen' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Auswahl/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Reihenfolge/ }))
    expect(screen.getByRole('button', { name: 'Deutschland · Bundesliga nach unten' })).toBeTruthy()
    expect(screen.queryByText('Deutschland · 2. Bundesliga')).toBeNull()
    fireEvent.click(tab('Einstellungen'))
    expect(screen.getByRole('button', { name: /^Reihenfolge/ })).toBeTruthy()
  })

  it('leads from an empty selection straight to the competitions', async () => {
    render(<App />)
    await screen.findByText('Bayern München')
    fireEvent.click(tab('Einstellungen'))
    fireEvent.click(screen.getByRole('button', { name: /^Auswahl/ }))
    for (const box of screen.getAllByRole<HTMLInputElement>('checkbox')) if (box.checked) fireEvent.click(box)
    fireEvent.click(tab('Spiele'))
    fireEvent.click(await screen.findByRole('button', { name: 'Wettbewerbe auswählen' }))
    expect(screen.getByRole('checkbox', { name: 'Deutschland · Bundesliga' })).toBeTruthy()
  })
})

describe('phone match view', () => {
  const open = async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Statistik Bayern München gegen Borussia Dortmund' }))
    return within(await screen.findByRole('dialog', { name: 'Bayern München – Borussia Dortmund' }))
  }

  it('leads back to the section it was opened from', async () => {
    const panel = await open()
    fireEvent.click(panel.getByRole('button', { name: 'Zurück zu Spiele' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(tab(/^Live/))
    fireEvent.click(screen.getByRole('button', { name: 'Statistik Bayern München gegen Borussia Dortmund' }))
    expect(await screen.findByRole('button', { name: 'Zurück zu Live' })).toBeTruthy()
  })

  it('names the search as the way back for a match found there', async () => {
    render(<App />)
    await screen.findByText('Bayern München')
    fireEvent.click(screen.getByRole('button', { name: 'Suche öffnen' }))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Munchen' } })
    fireEvent.click(screen.getByRole('option', { name: /Bayern München – Borussia Dortmund/ }))
    const back = await screen.findByRole('button', { name: 'Zurück zu den Suchergebnissen' })
    expect(back.textContent).toBe('Suche')
  })

  it('marks the match as a favourite from its header', async () => {
    const panel = await open()
    fireEvent.click(panel.getByRole('button', { name: 'Bayern München – Borussia Dortmund als Favorit merken' }))
    expect(panel.getByRole('button', { name: 'Bayern München – Borussia Dortmund aus den Favoriten nehmen', pressed: true })).toBeTruthy()
    fireEvent.click(panel.getByRole('button', { name: 'Zurück zu Spiele' }))
    fireEvent.click(tab('Favoriten'))
    expect(screen.getByText('Bayern München')).toBeTruthy()
  })

  it('lists the attendance with the facts of the match', async () => {
    const panel = await open()
    expect((await panel.findByText('Zuschauer')).nextElementSibling?.textContent).toBe('75.000')
    expect(panel.queryByText(/75\.000 Zuschauer/)).toBeNull()
  })

  it('keeps one step back and the full close on deeper pages', async () => {
    const panel = await open()
    fireEvent.click(await panel.findByRole('button', { name: 'Bayern München' }))
    expect(await panel.findByRole('button', { name: 'Zurück zum Spiel' })).toBeTruthy()
    fireEvent.click(panel.getByRole('button', { name: 'Schließen' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows the kick-off in place of an empty score', async () => {
    vi.mocked(loadMatchDetails).mockReturnValue(new Promise(() => {}))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Statistik RB Leipzig gegen VfB Stuttgart' }))
    const panel = await screen.findByRole('dialog')
    expect(panel.querySelector('.md-result b')?.textContent).toMatch(/^\d\d:\d\d$/)
  })
})
