import type { Level } from '../lib/level'
import { t } from '../lib/i18n'
import './Level.css'

const choices: [Level, string][] = [
  ['beginner', 'आसान'],
  ['confident', 'मुश्किल'],
]

interface Props {
  level: Level
  onChange: (level: Level) => void
}

export function LevelSwitch({ level, onChange }: Props) {
  return (
    <div className="level" role="group" aria-label={t('अभ्यास का स्तर')}>
      {choices.map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={level === value}
          onClick={() => onChange(value)}
        >
          {t(label)}
        </button>
      ))}
    </div>
  )
}
