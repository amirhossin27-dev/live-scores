import { createContext, useContext, useSyncExternalStore } from 'react'

// Embeds use the host's available space and keep their modal navigation.
export const ScoreLayout = createContext<'embedded' | 'phone' | 'desktop'>('embedded')
export const useScoreLayout = () => useContext(ScoreLayout)

const query = '(min-width: 961px)'
function subscribe(notify: () => void) {
  const media = window.matchMedia?.(query)
  media?.addEventListener?.('change', notify)
  return () => media?.removeEventListener?.('change', notify)
}
const wide = () => Boolean(window.matchMedia?.(query).matches)
export function useWideScreen() {
  return useSyncExternalStore(subscribe, wide, () => false)
}
