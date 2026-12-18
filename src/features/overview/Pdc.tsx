import { createContext, useContext, type ReactNode } from 'react'
import { SideDrawer } from '../../components/SideDrawer'
import type { Language } from '../../types/platform'
import type { SportsMatch, SportsSide } from './sportsApi'
import { CountryFlag } from './CountryFlag'
import { localeFor } from './overviewCopy'
import './pdc.css'

// Open search results and mobile drawers otherwise keep the original snapshot.
export const PdcMatches = createContext<{ matches: SportsMatch[]; stale: boolean }>({ matches: [], stale: false })

function roundLabel(round: number, de: boolean) {
  return (de ? ['1. Runde', '2. Runde', '3. Runde', 'Achtelfinale', 'Viertelfinale', 'Halbfinale', 'Finale']
    : ['Round 1', 'Round 2', 'Round 3', 'Round of 16', 'Quarter-finals', 'Semi-finals', 'Final'])[round - 1]
}

function bestOf(round: number) {
  return [5, 5, 7, 7, 9, 11, 13][round - 1]
}

function setNumber(match: SportsMatch) {
  return Number(match.home?.score) + Number(match.away?.score) + 1
}

function when(match: SportsMatch, language: Language) {
  if (match.status === 'live') return (language === 'de' ? 'Satz ' : 'Set ') + setNumber(match)
  if (match.status === 'finished') return language === 'de' ? 'Beendet' : 'Final'
  return new Intl.DateTimeFormat(localeFor(language), { hour: '2-digit', minute: '2-digit' }).format(new Date(match.start))
}

function Player({ side, iso, language, full }: { side: SportsSide; iso: string | null; language: Language; full?: boolean }) {
  return <span className={side.winner ? 'pdc-player won' : 'pdc-player'} title={side.name}>
    <CountryFlag country={{ name: '', iso, code: null, flag: null }} language={language} rectangular />
    <span>{full ? side.name : side.shortName || side.name}</span>
  </span>
}

export function PdcCredit({ language }: { language: Language }) {
  return <div className="pdc-credit">{language === 'de' ? 'Daten von' : 'Data from'} <a href="https://www.openligadb.de/" target="_blank" rel="noreferrer">OpenLigaDB</a> · <a href="https://www.openligadb.de/lizenz" target="_blank" rel="noreferrer">ODbL 1.0</a></div>
}

export function PdcColumns({ match, language }: { match: SportsMatch; language: Language }) {
  const de = language === 'de'
  const round = match.darts!.round
  return <div className="pdc-head"><span>{roundLabel(round, de)} · Best of {bestOf(round)}</span><span>{de ? 'Sätze' : 'Sets'}</span><span>Legs</span></div>
}

interface RowProps {
  match: SportsMatch
  language: Language
  star: ReactNode
  selected?: boolean
  onOpen?: () => void
  context?: string
}

export function PdcRow({ match, language, star, selected, onOpen, context }: RowProps) {
  const { home, away, darts } = match
  if (!home || !away || !darts) return null
  const live = match.status === 'live'
  const pair = live ? darts.legs[setNumber(match) - 1] : undefined
  return <li className={`pdc-row is-${match.status}${selected ? ' is-selected' : ''}`}>
    {context && <div className="pdc-context">{context}<PdcColumns match={match} language={language} /></div>}
    {star}
    <button className="pdc-open" type="button" onClick={onOpen} aria-current={selected || undefined}>
      <span className="pdc-when">{when(match, language)}</span>
      {[home, away].map((side, i) => <span className="pdc-line" key={i}>
        <Player side={side} iso={darts.flags[i]} language={language} />
        <b>{side.score ?? '–'}</b><span>{pair?.[i]}</span>
      </span>)}
    </button>
    {context && <PdcCredit language={language} />}
  </li>
}

export function PdcDetails({ match: original, language, closeLabel, onClose }: {
  match: SportsMatch; language: Language; closeLabel: string; onClose: () => void
}) {
  const { matches, stale } = useContext(PdcMatches)
  const latest = matches.find(m => m.id === original.id)
  const match = latest ?? original
  const { darts, home, away } = match
  if (!darts || !home || !away) return null
  const de = language === 'de'
  const live = match.status === 'live'
  const format = bestOf(darts.round)
  const updated = darts.updated && Number.isFinite(Date.parse(darts.updated))
    ? new Intl.DateTimeFormat(localeFor(language), { hour: '2-digit', minute: '2-digit' }).format(new Date(darts.updated)) : null
  const scores = darts.legs
  const current = setNumber(match)
  const totals = [0, 1].map(i => scores.reduce((sum, pair) => sum + pair[i], 0))
  const date = new Intl.DateTimeFormat(localeFor(language), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(match.start))
  return <SideDrawer className="sports-detail-drawer" title={de ? 'PDC-Weltmeisterschaft' : 'PDC World Championship'}
    subtitle={roundLabel(darts.round, de) + ' · Best of ' + format} closeLabel={closeLabel} onClose={onClose}>
    <div className="pdc-detail">
      {(stale || !latest) && <p role="status">{de ? 'Gespeicherter Stand · Aktualisierung ausstehend' : 'Saved scores · Awaiting update'}</p>}
      <div className={live ? 'pdc-live' : ''}>{live && latest && !stale && '● Live · '}{when(match, language)}</div>
      <div className="pdc-pair">
        <Player side={home} iso={darts.flags[0]} language={language} full />
        <div><b>{home.score ?? '–'} : {away.score ?? '–'}</b>{de ? 'Sätze' : 'Sets'}</div>
        <Player side={away} iso={darts.flags[1]} language={language} full />
      </div>
      {scores.length > 0 && <>
        <h3>{de ? 'Satzverlauf' : 'Set scores'}</h3>
        <table>
          <thead><tr><th>{de ? 'Satz' : 'Set'}</th><th>{home.shortName || home.name}</th><th>{away.shortName || away.name}</th></tr></thead>
          <tbody>{scores.map(([a, b], i) => {
            const active = live && current === i + 1
            return <tr key={i} className={active ? 'pdc-live' : ''}>
              <th>{i + 1}{active && latest && !stale && ' · Live'}</th>
              <td className={!active && a > b ? 'won' : ''}>{a}</td><td className={!active && b > a ? 'won' : ''}>{b}</td>
            </tr>
          })}</tbody>
          {(!live || current === scores.length) && <tfoot><tr><th>Legs</th><td>{totals[0]}</td><td>{totals[1]}</td></tr></tfoot>}
        </table>
      </>}
      {live && updated && <p>{de ? 'Letzte Ergebnismeldung' : 'Last score update'} · {updated}</p>}
      <p>{date} · Alexandra Palace, London</p>
      <p>{de ? `Wer zuerst ${(format + 1) / 2} Sätze gewinnt, gewinnt das Spiel.` : `First to ${(format + 1) / 2} sets wins the match.`}</p>
      <PdcCredit language={language} />
    </div>
  </SideDrawer>
}
