import { useId } from 'react'
import type { Language } from '../types/platform'

export type Theme = 'auto' | 'dark' | 'light'

function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void }) {
  const name = useId()
  return (
    <div className="ms-line" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      <div className="ms-segments">
        {options.map(([id, text]) => (
          <label key={id}>
            <input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </div>
  )
}

interface AppearanceSettingsProps {
  language: Language
  theme: Theme
  onLanguage: (language: Language) => void
  onTheme: (theme: Theme) => void
}

/** Theme and language as lines of the phone settings. */
export function AppearanceSettings({ language, theme, onLanguage, onTheme }: AppearanceSettingsProps) {
  const de = language === 'de'
  return (
    <>
      <Segments label="Design" value={theme} onChange={onTheme} options={[['auto', 'Auto'], ['light', de ? 'Hell' : 'Light'], ['dark', de ? 'Dunkel' : 'Dark']]} />
      <Segments label={de ? 'Sprache' : 'Language'} value={language} onChange={onLanguage} options={[['de', 'Deutsch'], ['en', 'English']]} />
    </>
  )
}
