import { useRef } from 'react'
import type { ReactNode } from 'react'
import { useReportedHeight } from '../../components/useReportedHeight'

interface SportsUtilityBarProps {
  label: string
  status: ReactNode
  children: ReactNode
  onHeightChange: (height: number) => void
}

/** Its measured height is reserved by the overview, including wrapped text and device insets. */
export function SportsUtilityBar({ label, status, children, onHeightChange }: SportsUtilityBarProps) {
  const bar = useRef<HTMLElement>(null)
  useReportedHeight(bar, onHeightChange)
  return <nav ref={bar} className="sp-utility-bar" aria-label={label}>
    <div className="sp-utility-inner">{status}<div className="sp-utility-controls">{children}</div></div>
  </nav>
}
