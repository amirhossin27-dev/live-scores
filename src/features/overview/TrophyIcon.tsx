import { useId } from 'react'

function trophyKind(name: string) {
  if (/bundesliga|meisterschaft/i.test(name)) return 'plate'
  if (/dfb[ -]?pokal/i.test(name)) return 'pokal'
  if (/super[ -]?cup|supercopa/i.test(name)) return 'super'
  if (/champions league|european cup$/i.test(name)) return 'euro'
  if (/world cup|weltpokal|intercontinental|klub-wm/i.test(name)) return 'world'
  return 'cup'
}

export function TrophyIcon({ competition }: { competition: string }) {
  const id = useId()
  const kind = trophyKind(competition)
  const gold = `url(#${id}gold)`
  const silver = `url(#${id}silver)`
  return (
    <svg className="tp-trophy" aria-hidden="true" viewBox="0 0 64 68">
      <defs>
        <linearGradient id={id + 'gold'}>
          <stop stopColor="#a8620d" />
          <stop offset=".23" stopColor="#f8c154" />
          <stop offset=".38" stopColor="#fff4b1" />
          <stop offset=".6" stopColor="#e6a233" />
          <stop offset=".78" stopColor="#ac630a" />
          <stop offset="1" stopColor="#ffe086" />
        </linearGradient>
        <linearGradient id={id + 'silver'}>
          <stop stopColor="#6c819b" />
          <stop offset=".27" stopColor="#d0dce8" />
          <stop offset=".46" stopColor="#ffffff" />
          <stop offset=".7" stopColor="#90a5bc" />
          <stop offset="1" stopColor="#d0dce8" />
        </linearGradient>
      </defs>
      {kind === 'plate' && <>
        <circle cx="32" cy="33" r="29" fill={silver} stroke="#8193a6" />
        <g fill="none" stroke="#718aa4">
          <circle cx="32" cy="33" r="24" strokeDasharray="2 2" strokeWidth="4" />
          <circle cx="32" cy="33" r="18" />
          <circle cx="32" cy="33" r="13" strokeWidth="3" />
          <circle cx="32" cy="33" r="7" strokeWidth="2" />
        </g>
        <path d="M32 6v8M32 52v8M5 33h8M51 33h8" stroke="#237664" strokeWidth="5" />
      </>}
      {kind === 'pokal' && <>
        <path fill={gold} stroke="#ac6f14" d="M12 5h40l-4 25q-2 8-11 11l1 7 11 8v7H15v-7l11-8 1-7q-9-3-11-11Z" />
        <path stroke="#b87b11" strokeWidth="2" d="M13 11h38M16 28h32M25 45h14M16 56h32" />
        <path stroke="#237664" strokeWidth="6" strokeDasharray="4 5" d="M17 18h32" />
        <circle cx="32" cy="32" r="4" fill="#498563" stroke="#fff1a7" />
      </>}
      {kind === 'euro' && <>
        <path d="M19 11C-3 -8 3 28 23 37M45 11C67 -8 61 28 41 37" fill="none" stroke="#8396ab" strokeWidth="5" />
        <path d="M19 11C-3 -8 3 28 23 37M45 11C67 -8 61 28 41 37" fill="none" stroke="#e0e9f1" strokeWidth="2" />
        <path d="M14 9h36C46 18 55 31 39 40Q30 49 45 56v6H19v-6Q34 49 25 40C9 31 18 18 14 9Z" fill={silver} stroke="#8292a3" />
        <path stroke="#7b91a7" strokeWidth="1.5" d="M15 13h34M19 57h26" />
        <circle cx="32" cy="25" r="6" fill="none" stroke="#93a3b6" />
      </>}
      {kind === 'world' && <>
        <path fill={gold} stroke="#91601f" d="M25 28h14l-2 20 9 10H18l9-10Z" />
        <circle cx="32" cy="20" r="17" fill={gold} stroke="#9e7028" />
        <path d="M15 20h34M18 11h28M18 29h28M32 3q-16 17 0 34q16-17 0-34" fill="none" stroke="#a57837" />
        <rect x="14" y="56" width="36" height="8" rx="2" fill="#465369" />
      </>}
      {kind === 'super' && <>
        <circle cx="32" cy="14" r="12" stroke="#abb8c4" fill={silver} />
        <path fill={gold} stroke="#b78135" d="M48 9Q51 25 25 38L17 58h25l-4-16Q53 28 48 9Z" />
        <path fill={silver} stroke="#7c8fa1" d="M13 12Q14 31 35 33L23 59H13l11-20Q9 30 13 12Z" />
        <path d="M13 58h32v6H13Z" fill="#44546b" />
      </>}
      {kind === 'cup' && <>
        <path d="M18 14Q-5 9 24 31M45 14Q68 9 39 31" fill="none" stroke="#93a2b3" strokeWidth="4" />
        <path d="M12 11h40Q48 29 36 33l-1 14 10 8v5H19v-5l10-8-1-14Q16 29 12 11" fill={silver} stroke="#7b90a6" />
        <path d="M16 59h32v5H16Z" fill="#49566b" />
      </>}
    </svg>
  )
}
