import { useState } from 'react'
import type { DragEvent } from 'react'
import type { Language } from '../../types/platform'
import { NotificationSettings } from '../notifications/NotificationSettings'
import { Flag } from './Flag'
import { competitionById, competitionCountry, competitionName, groupLabels, maxCompetitions, sportsCatalog, sportsGroups } from './sportsCatalog'
import type { SportsCompetition } from './sportsCatalog'
import type { SportsFavorite } from './sportsPrefs'
import type { SportsCopy as Copy } from './SportsWidget'

interface OrderProps {
  language: Language
  selection: string[]
  t: Copy
  onMove: (id: string, to: number) => void
  hint?: string
}

/** The chosen competitions in the order of the live scores: drag a line to its place, or move it with the arrows. */
export function CompetitionOrder({ language, selection, t, onMove, hint = t.orderHint }: OrderProps) {
  const [drag, setDrag] = useState<{ id: string; overId: string | null; after: boolean } | null>(null)
  const [note, setNote] = useState('')
  const chosen = selection.map((id) => competitionById(id)).filter((item): item is SportsCompetition => item !== undefined)
  if (chosen.length < 2) return null
  const label = (competition: SportsCompetition) => `${competitionCountry(competition, language)} · ${competitionName(competition, language)}`

  function move(competition: SportsCompetition, to: number) {
    onMove(competition.id, to)
    setNote(t.moved(label(competition), Math.max(0, Math.min(chosen.length - 1, to)) + 1, chosen.length))
  }

  function dragOver(event: DragEvent<HTMLLIElement>, id: string) {
    if (!drag || drag.id === id) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const rect = event.currentTarget.getBoundingClientRect()
    const after = event.clientY > rect.top + rect.height / 2
    if (drag.overId !== id || drag.after !== after) setDrag({ ...drag, overId: id, after })
  }

  function drop() {
    if (drag?.overId && drag.overId !== drag.id) {
      const from = selection.indexOf(drag.id)
      const over = selection.indexOf(drag.overId)
      const competition = competitionById(drag.id)
      if (from >= 0 && over >= 0 && competition) {
        const insertAt = over + (drag.after ? 1 : 0)
        move(competition, insertAt > from ? insertAt - 1 : insertAt)
      }
    }
    setDrag(null)
  }

  return (
    <fieldset className="sp-group sp-order-group">
      <legend>{t.order}</legend>
      <p className="sp-hint">{hint}</p>
      <ol className="sp-order" onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDrag((current) => (current ? { ...current, overId: null } : current))
      }}>
        {chosen.map((competition, index) => {
          const dropClass = drag?.overId === competition.id ? (drag.after ? ' drop-after' : ' drop-before') : ''
          return (
            <li
              key={competition.id}
              className={`sp-order-row${drag?.id === competition.id ? ' is-dragging' : ''}${dropClass}`}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move'
                // Firefox only starts a drag when some data is set.
                event.dataTransfer.setData('text/plain', competition.id)
                setDrag({ id: competition.id, overId: null, after: false })
              }}
              onDragOver={(event) => dragOver(event, competition.id)}
              onDrop={(event) => {
                event.preventDefault()
                drop()
              }}
              onDragEnd={() => setDrag(null)}
            >
              <span className="sp-grip" aria-hidden="true">⋮⋮</span>
              <span className="sp-order-place">{index + 1}</span>
              <Flag code={competition.flag} />
              <span className="sp-order-name" title={label(competition)}>{label(competition)}</span>
              <button type="button" className="sp-order-move" disabled={index === 0} aria-label={t.moveUp(label(competition))} title={t.moveUp(label(competition))} onClick={() => move(competition, index - 1)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
              </button>
              <button type="button" className="sp-order-move" disabled={index === chosen.length - 1} aria-label={t.moveDown(label(competition))} title={t.moveDown(label(competition))} onClick={() => move(competition, index + 1)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
              </button>
            </li>
          )
        })}
      </ol>
      <p className="sp-sr" aria-live="polite">{note}</p>
    </fieldset>
  )
}

interface ChoiceProps {
  language: Language
  selection: string[]
  t: Copy
  onToggle: (id: string) => void
  onReset: () => void
}

/** Every competition is a checkbox, grouped. */
export function CompetitionChoice({ language, selection, t, onToggle, onReset }: ChoiceProps) {
  const lang = language === 'de' ? 'de' : 'en'
  return (
    <>
      {sportsGroups.map((group) => (
        <fieldset key={group} className="sp-group">
          <legend>{groupLabels[group][lang]}</legend>
          <div className="sp-options">
            {sportsCatalog.filter((competition) => competition.group === group).map((competition) => {
              const checked = selection.includes(competition.id)
              const label = `${competitionCountry(competition, language)} · ${competitionName(competition, language)}`
              return (
                <label key={competition.id} className={`sp-option${checked ? ' is-on' : ''}`} title={label}>
                  <input type="checkbox" checked={checked} disabled={!checked && selection.length >= maxCompetitions} onChange={() => onToggle(competition.id)} />
                  <Flag code={competition.flag} />
                  <span>{label}</span>
                </label>
              )
            })}
          </div>
          {group === 'fighting' && <p className="sp-hint">{t.boxing}</p>}
        </fieldset>
      ))}
      <div className="sp-settings-foot">
        <button type="button" className="sp-text-button" onClick={onReset}>{t.reset}</button>
      </div>
    </>
  )
}

interface SettingsProps extends ChoiceProps {
  onMove: (id: string, to: number) => void
  favorites: SportsFavorite[]
  favoriteLeagues: string[]
  onClose: () => void
}

/** All settings on one page: the desktop column and the dashboard embeds. The phone splits them, see MobileSettings. */
export function SportsSettings({ language, selection, t, favorites, favoriteLeagues, onToggle, onMove, onReset, onClose }: SettingsProps) {
  return (
    <div className="sp-settings">
      <div className="sp-settings-exit" data-title={language === 'de' ? 'Wettbewerbe' : 'Competitions'}><button type="button" className="sp-text-button is-primary" onClick={onClose}>{t.done}</button></div>
      <NotificationSettings language={language} favorites={favorites} competitions={favoriteLeagues} />
      <p className="sp-intro">{t.settingsIntro(selection.length)}</p>
      <CompetitionOrder language={language} selection={selection} t={t} onMove={onMove} />
      <CompetitionChoice language={language} selection={selection} t={t} onToggle={onToggle} onReset={onReset} />
    </div>
  )
}
