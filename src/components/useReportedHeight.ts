import { useLayoutEffect } from 'react'
import type { RefObject } from 'react'

/** Reports the measured height of a bar fixed to the lower edge, including wrapped text and device insets. */
export function useReportedHeight(ref: RefObject<HTMLElement | null>, onHeightChange: (height: number) => void) {
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => {
      const height = Math.ceil(element.getBoundingClientRect().height)
      if (height > 0) onHeightChange(height)
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(element)
    window.addEventListener('resize', measure)
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure) }
  }, [ref, onHeightChange])
}
