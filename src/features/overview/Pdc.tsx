import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { SideDrawer } from '../../components/SideDrawer'
import type { Language } from '../../types/platform'
import type { SportsMatch, SportsSide } from './sportsApi'
import { CountryFlag } from './CountryFlag'
import { localeFor } from './overviewCopy'
import { pdcRanking } from './pdcRankings'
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

function Player({ side, iso, language }: { side: SportsSide; iso: string | null; language: Language }) {
  return <span className={side.winner ? 'pdc-player won' : 'pdc-player'} title={side.name}>
    <CountryFlag country={{ name: '', iso, code: null, flag: null }} language={language} rectangular />
    <span>{side.shortName || side.name}</span>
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

type NameLayout = 'full' | 'short' | 'rows'

function RankedName({ side, rank, short, de }: {
  side: SportsSide; rank?: number; short: boolean; de: boolean
}) {
  const name = short ? side.name.replace(/^(\S)\S*\s+/u, '$1. ') : side.name
  return <span className="pdc-name" title={side.name}>
    {short && <span className="sp-sr">{side.name}</span>}
    <span aria-hidden={short || undefined}>{name}</span>{rank != null && <>{'\u00a0'}<span className="pdc-rank" title={de ? 'PDC-Weltranglistenplatz' : 'PDC world ranking'}>({rank})</span></>}
  </span>
}

function PdcResult({ match, language, status }: { match: SportsMatch; language: Language; status: ReactNode }) {
  const de = language === 'de'
  const sets = de ? 'Sätze' : 'Sets'
  const ranking = pdcRanking(match.start)
  const players = [match.home!, match.away!]
  const [layout, setLayout] = useState<NameLayout>('full')
  const box = useRef<HTMLDivElement>(null)

  // Measure both candidate widths independently of the visible layout, so that
  // a panel can grow back from rows to initials or full names without flicker.
  useLayoutEffect(() => {
    const host = box.current!
    const [full, short] = host.querySelectorAll<HTMLElement>('.pdc-measure')
    const fit = () => {
      const width = host.getBoundingClientRect().width
      setLayout(full.getBoundingClientRect().width <= width ? 'full'
        : short.getBoundingClientRect().width <= width ? 'short' : 'rows')
    }
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(fit)
    for (const element of [host, full, short]) observer.observe(element)
    return () => observer.disconnect()
  }, [match, language])

  const score = <b>{players[0].score ?? '–'} : {players[1].score ?? '–'}</b>
  function name(index: number, short: boolean) {
    const side = players[index]
    return <RankedName side={side} rank={ranking?.rank(side.name)} short={short} de={de} />
  }
  function player(index: number) {
    const iso = match.darts!.flags[index]
    return <span className="pdc-player">
      <CountryFlag country={{ name: '', iso, code: null, flag: null }} language={language} rectangular />
      {name(index, layout === 'short')}
    </span>
  }

  return <div ref={box} className="pdc-result">
    <div className="pdc-probes" aria-hidden="true">
      {['full', 'short'].map(mode => <span className={`pdc-measure pdc-pair ${mode}`} key={mode}>
        {name(0, mode === 'short')}{score}{name(1, mode === 'short')}
      </span>)}
    </div>
    {layout === 'rows' ? <div className="pdc-stacked">
      <div>{status}<span>{sets}</span></div>
      {players.map((side, i) => <div key={i}>{player(i)}<b>{side.score ?? '–'}</b></div>)}
    </div> : <>
      {status}
      <div className={`pdc-pair ${layout}`}>
        {player(0)}<div>{score}{sets}</div>{player(1)}
      </div>
    </>}
    {ranking && <p className="pdc-ranking-date">
      <a href={ranking.source} target="_blank" rel="noreferrer">
        {de ? 'PDC-Weltrangliste vor der WM' : 'Pre-tournament PDC rankings'}
      </a> · {new Intl.DateTimeFormat(localeFor(language), { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(ranking.asOf))}
    </p>}
  </div>
}

export function PdcDetails({ match: original, language, closeLabel, onClose, star }: {
  match: SportsMatch; language: Language; closeLabel: string; onClose: () => void; star?: ReactNode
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
    subtitle={roundLabel(darts.round, de) + ' · Best of ' + format} closeLabel={closeLabel} onClose={onClose} phoneAction={star}>
    <div className="pdc-detail">
      {(stale || !latest) && <p role="status">{de ? 'Gespeicherter Stand · Aktualisierung ausstehend' : 'Saved scores · Awaiting update'}</p>}
      <PdcResult match={match} language={language} status={
        <div className={live ? 'pdc-live' : ''}>{live && latest && !stale && '● Live · '}{when(match, language)}</div>
      } />
      {scores.length > 0 && <>
        <h3>{de ? 'Satzverlauf' : 'Set scores'}</h3>
        <table>
          <thead><tr><th>{de ? 'Satz' : 'Set'}</th><th title={home.name}>{home.shortName || home.name}</th><th title={away.name}>{away.shortName || away.name}</th></tr></thead>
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
