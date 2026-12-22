import { useRef } from 'react'
import type { ReactNode } from 'react'
import { useReportedHeight } from '../../components/useReportedHeight'
import type { Language } from '../../types/platform'

export type MobileSection = 'all' | 'live' | 'favorites' | 'settings'

const sections: MobileSection[] = ['all', 'live', 'favorites', 'settings']

export const mobileSectionLabels: Record<'de' | 'en', Record<MobileSection, string>> = {
  de: { all: 'Spiele', live: 'Live', favorites: 'Favoriten', settings: 'Einstellungen' },
  en: { all: 'Matches', live: 'Live', favorites: 'Favourites', settings: 'Settings' },
}

const icons: Record<MobileSection, ReactNode> = {
  all: <path d="M4 6h16M4 12h16M4 18h16" />,
  live: <><circle cx="12" cy="12" r="2.5" /><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.7 4.7a10.3 10.3 0 0 0 0 14.6M19.3 4.7a10.3 10.3 0 0 1 0 14.6" /></>,
  favorites: <path d="M12 3.2l2.7 5.5 6 .9-4.35 4.25 1 6L12 17l-5.35 2.85 1-6L3.3 9.6l6-.9z" />,
  settings: <><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>,
}

interface MobileNavProps {
  language: Language
  active: MobileSection
  /** Running matches of the shown day; none shows no badge. */
  liveCount: number
  onSelect: (section: MobileSection) => void
  onHeightChange: (height: number) => void
}

/** The main navigation of the phone view, within reach of the thumb. */
export function MobileNav({ language, active, liveCount, onSelect, onHeightChange }: MobileNavProps) {
  const lang = language === 'de' ? 'de' : 'en'
  const bar = useRef<HTMLElement>(null)
  useReportedHeight(bar, onHeightChange)
  return (
    <nav ref={bar} className="sp-utility-bar mobile-nav" aria-label={lang === 'de' ? 'Hauptnavigation' : 'Main navigation'}>
      {sections.map((section) => {
        const badge = section === 'live' && liveCount > 0
        const label = mobileSectionLabels[lang][section]
        return (
          <button key={section} type="button" aria-current={active === section ? 'page' : undefined}
            aria-label={badge ? `${label}, ${liveCount} ${lang === 'de' ? liveCount === 1 ? 'laufendes Spiel' : 'laufende Spiele' : liveCount === 1 ? 'running match' : 'running matches'}` : undefined}
            onClick={() => onSelect(section)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{icons[section]}</svg>
            <span>{label}</span>
            {badge && <b>{liveCount}</b>}
          </button>
        )
      })}
    </nav>
  )
}
