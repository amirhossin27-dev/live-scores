import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Language } from '../../types/platform'
import { readScreenLog } from '../../homeScreenHeight'
import { maxCompetitions } from './sportsCatalog'

export type SettingsPage = 'main' | 'choice' | 'order'

const copy = {
  de: {
    settings: 'Einstellungen',
    competitions: 'Wettbewerbe',
    choice: 'Auswahl',
    chosen: (count: number) => `${count} von ${maxCompetitions} aktiv`,
    order: 'Reihenfolge',
    appearance: 'Darstellung',
    data: 'Daten',
    updated: 'Zuletzt aktualisiert',
    readings: 'Messwerte zum unteren Rand',
  },
  en: {
    settings: 'Settings',
    competitions: 'Competitions',
    choice: 'Selection',
    chosen: (count: number) => `${count} of ${maxCompetitions} active`,
    order: 'Order',
    appearance: 'Appearance',
    data: 'Data',
    updated: 'Last updated',
    readings: 'Readings of the bottom edge',
  },
}

interface MobileSettingsProps {
  language: Language
  page: SettingsPage
  onPage: (page: SettingsPage) => void
  /** Names of the chosen competitions in their order. */
  chosen: string[]
  notifications: ReactNode
  appearance: ReactNode
  status: ReactNode
  /** The pages behind the two lines of the competitions. */
  choice: ReactNode
  order: ReactNode
}

const arrow = <svg className="ms-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>

/** Settings of the phone view: grouped lines, with the long lists of the competitions on pages of their own. */
export function MobileSettings({ language, page, onPage, chosen, notifications, appearance, status, choice, order }: MobileSettingsProps) {
  const t = copy[language === 'de' ? 'de' : 'en']
  const host = useRef<HTMLDivElement>(null)
  const previous = useRef(page)
  // Only the home screen app on iOS notes readings: they show where the empty strip at the bottom comes from.
  const [readings, setReadings] = useState(readScreenLog)
  useLayoutEffect(() => {
    if (previous.current === page) return
    const left = previous.current
    previous.current = page
    if (host.current) host.current.scrollTop = 0
    const target = page === 'main' ? `[data-page="${left}"]` : '.ms-back'
    host.current?.querySelector<HTMLButtonElement>(target)?.focus({ preventScroll: true })
  }, [page])

  return (
    <div ref={host} className="ms">
      {page === 'main' ? (
        <>
          <h2 className="ms-title">{t.settings}</h2>
          <section>
            <h3>{t.competitions}</h3>
            <div className="ms-card">
              <button type="button" className="ms-line" data-page="choice" onClick={() => onPage('choice')}>
                <span>{t.choice}<small>{t.chosen(chosen.length)}</small></span>{arrow}
              </button>
              {chosen.length > 1 && (
                <button type="button" className="ms-line" data-page="order" onClick={() => onPage('order')}>
                  <span>{t.order}<small>{chosen.slice(0, 6).join(', ')}</small></span>{arrow}
                </button>
              )}
            </div>
          </section>
          {notifications}
          <section>
            <h3>{t.appearance}</h3>
            <div className="ms-card">{appearance}</div>
          </section>
          <section>
            <h3>{t.data}</h3>
            <div className="ms-card">
              <div className="ms-line"><span>{t.updated}</span>{status}</div>
              {readings.length > 0 && (
                <details className="ms-readings" onToggle={() => setReadings(readScreenLog())}>
                  <summary className="ms-line">{t.readings}{arrow}</summary>
                  <ol>{[...readings].reverse().map((line, index) => <li key={index}>{line}</li>)}</ol>
                </details>
              )}
            </div>
          </section>
        </>
      ) : (
        <>
          <header className="ms-header">
            <button type="button" className="ms-back" onClick={() => onPage('main')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>{t.settings}
            </button>
            <h2>{page === 'choice' ? t.choice : t.order}</h2>
          </header>
          {page === 'choice' ? choice : order}
        </>
      )}
    </div>
  )
}
