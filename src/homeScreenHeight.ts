/*
 * iOS opens a home screen app one status bar too short, sometimes at launch and sometimes after a rotation: 793 instead of
 * 852 points on an iPhone 15. The missing strip at the bottom belongs to the system and cannot be painted. iOS gives it
 * back once the page is taller than the window, which the rule for body in focus.css takes care of. Where that is not enough,
 * this module takes the extra height away and returns it, so that iOS measures the page again.
 * https://bugs.webkit.org/show_bug.cgi?id=313800
 */
const logKey = 'live-scores.screen-log'
const logLength = 12
/** A window this much shorter than the screen counts as short. */
const tolerance = 20
/** iOS needs up to a second to settle; after that every step asks once more. */
const firstCheck = 300
const attempts = [1200, 2400, 3800]
const lastCheck = 5000
/** Growing back reports a new size as well: such an echo does not start another round. */
const quietTime = 5000

type Reason = 'start' | 'turn' | 'back' | 'size'

export function readScreenLog(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(logKey) ?? '[]')
    return Array.isArray(stored) ? stored.filter((line): line is string => typeof line === 'string').slice(-logLength) : []
  } catch {
    return []
  }
}

/** iOS keeps reporting the size of the upright screen, whichever way the phone is held. */
function screenHeight() {
  const edges = [screen.width, screen.height]
  return innerWidth > innerHeight ? Math.min(...edges) : Math.max(...edges)
}

const isShort = () => screenHeight() - innerHeight > tolerance
const isTyping = () => document.activeElement?.matches('input, textarea, select') ?? false

function note(reason: Reason, tries: number) {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;height:100vh;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);box-sizing:border-box'
  document.body.append(probe)
  const { paddingTop, paddingBottom } = getComputedStyle(probe)
  const large = Math.round(probe.getBoundingClientRect().height)
  probe.style.height = '100dvh'
  const visible = Math.round(probe.getBoundingClientRect().height)
  probe.remove()
  const time = new Date().toLocaleTimeString('de-DE')
  const line = `${time} ${reason} ${Math.round(innerHeight)}/${screenHeight()} dvh${visible} vh${large} t${parseInt(paddingTop, 10) || 0} b${parseInt(paddingBottom, 10) || 0}${tries ? ` x${tries}` : ''}`
  try {
    localStorage.setItem(logKey, JSON.stringify([...readScreenLog(), line].slice(-logLength)))
  } catch {
    // The readings only help to find the cause; the app works without them.
  }
}

/** Watches the window of the home screen app on iOS. Returns a function that ends it. */
export function watchHomeScreenHeight(): () => void {
  if ((navigator as { standalone?: boolean }).standalone !== true) return () => undefined
  let timers: number[] = []
  let busyUntil = 0

  function nudge() {
    document.body.style.setProperty('min-height', '0px')
    // iOS has to see the page without the extra height once, so it returns two frames later.
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.style.removeProperty('min-height')))
  }

  function check(reason: Reason) {
    timers.forEach(clearTimeout)
    let tries = 0
    busyUntil = Date.now() + lastCheck + quietTime
    timers = [
      window.setTimeout(() => note(reason, 0), firstCheck),
      ...attempts.map(delay => window.setTimeout(() => {
        if (!isShort() || isTyping()) return
        tries += 1
        nudge()
      }, delay)),
      window.setTimeout(() => { if (tries) note(reason, tries) }, lastCheck),
    ]
  }

  const onTurn = () => check('turn')
  const onVisible = () => { if (document.visibilityState === 'visible') check('back') }
  const onResize = () => { if (Date.now() > busyUntil && isShort() && !isTyping()) check('size') }
  // The list, the settings and the match view scroll on their own. The page around them stays where it is.
  const onScroll = () => { if (scrollY !== 0 && !isTyping()) scrollTo(0, 0) }

  window.addEventListener('orientationchange', onTurn)
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('resize', onResize)
  window.addEventListener('scroll', onScroll)
  document.addEventListener('focusout', onScroll)
  check('start')
  return () => {
    timers.forEach(clearTimeout)
    window.removeEventListener('orientationchange', onTurn)
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('resize', onResize)
    window.removeEventListener('scroll', onScroll)
    document.removeEventListener('focusout', onScroll)
  }
}
