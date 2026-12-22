import type { ReactNode } from 'react'
import { useContext, useId, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useDetailNavigation } from './DetailNavigation'
import { useModal } from './useModal'
import { DetailOrigin, useScoreLayout } from './ScoreLayout'
import './SideDrawer.css'

interface SideDrawerProps {
  title: string
  subtitle?: string
  /** Shown on the phone instead of title and subtitle; the title keeps naming the panel for screen readers. */
  phoneTitle?: ReactNode
  /** Optional control at the right end of the phone header. */
  phoneAction?: ReactNode
  closeLabel: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** Optional class for a feature-specific panel layout. */
  className?: string
  /** Wider panel for editing masks. */
  wide?: boolean
  /** When false, Escape and a click on the backdrop do not close the panel (editing masks keep unsaved input). */
  dismissible?: boolean
  /** Called on a click on the backdrop even when the panel is not dismissible (the mask decides, e.g. asks about unsaved input). */
  onBackdropClose?: () => void
  /** Optional second half shown left of the panel (e.g. a process chart); the panel then spans most of the screen. */
  aside?: ReactNode
}

/** Panel that slides in from the right edge, like the detail panels of GitHub; closes on Escape or a click on the backdrop. */
export function SideDrawer({ title, subtitle, phoneTitle, phoneAction, closeLabel, onClose, children, footer, className = '', wide = false, dismissible = true, onBackdropClose, aside }: SideDrawerProps) {
  const titleId = useId()
  const layout = useScoreLayout()
  const docked = layout === 'desktop'
  const origin = useContext(DetailOrigin)
  const start = layout === 'phone' ? origin : null

  const marker = useRef<HTMLSpanElement>(null)
  const backdrop = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    // Body portals retain the app's explicit inset overrides in both embed modes.
    for (const edge of ['top', 'right', 'bottom', 'left']) {
      const property = `--app-safe-${edge}`
      let ancestor: HTMLElement | null = marker.current
      while (ancestor) {
        const value = getComputedStyle(ancestor).getPropertyValue(property).trim()
        if (value) { backdrop.current?.style.setProperty(property, value); break }
        ancestor = ancestor.parentElement
      }
    }
  })
  const navigation = useDetailNavigation()
  const heading = navigation?.title ?? title
  function dismiss() {
    if (!dismissible) return
    if (navigation?.depth) navigation.back()
    else onClose()
  }
  useModal(backdrop, !docked, dismiss)

  const panel = (
      <aside className={`side-drawer${wide ? ' is-wide' : ''}${aside ? ' is-split' : ''}${className ? ` ${className}` : ''}`}
        data-layout={layout} role={docked ? 'region' : 'dialog'} aria-modal={docked ? undefined : true} aria-labelledby={titleId} tabIndex={-1}
        onKeyDown={docked ? event => {
          if (event.key === 'Escape' && !event.defaultPrevented && event.currentTarget.contains(event.target as Node)) dismiss()
        } : undefined}>
        {aside && <section className="side-drawer-aside">{aside}</section>}
        <div className="side-drawer-main">
          {start && !navigation?.depth ? (
            <header className="side-drawer-header is-start">
              <button type="button" className="side-drawer-back" aria-label={start.back} onClick={onClose}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
                <span>{start.label}</span>
              </button>
              <div>
                <h2 id={titleId} className={phoneTitle ? 'sp-sr' : undefined}>{heading}</h2>
                {phoneTitle ? <p className="side-drawer-place">{phoneTitle}</p> : subtitle && <p>{subtitle}</p>}
              </div>
              <div className="side-drawer-action">{phoneAction}</div>
            </header>
          ) : <header className="side-drawer-header">
            {navigation?.depth ? (
              <button type="button" className="side-drawer-back" aria-label={navigation.backLabel} title={navigation.backLabel} onClick={navigation.back}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
              </button>
            ) : null}
            <div>
              <h2 id={titleId} title={heading}>{heading}</h2>
              {!navigation?.depth && subtitle && <p>{subtitle}</p>}
            </div>
            <button type="button" className="side-drawer-close" onClick={onClose}>{closeLabel}</button>
          </header>}
          <div className="side-drawer-body">{children}</div>
          {footer && <footer className="side-drawer-footer">{footer}</footer>}
        </div>
      </aside>
  )
  if (docked) return panel
  return <><span ref={marker} hidden />{createPortal(
    <div ref={backdrop} className="side-drawer-backdrop" onMouseDown={(event) => {
      if (event.target !== event.currentTarget) return
      if (onBackdropClose) onBackdropClose()
      else if (dismissible) onClose()
    }}>
      {panel}
    </div>, document.body,
  )}</>
}
