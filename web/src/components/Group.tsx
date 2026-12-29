import { useState } from 'react'
import type { GroupResponse, Lesson } from '../../../shared/types'
import { TurnError, sendGroup } from '../lib/api'
import { cardStats } from '../lib/card'
import { DAY_USED_UP } from '../lib/errors'
import { readProgress } from '../lib/progress'
import { t } from '../lib/i18n'
import './Extras.css'

const KEY = 'group'

export const groupText = ({ drivers, said }: GroupResponse) =>
  t('इस ग्रुप में {drivers} चालक, कुल {said} वाक्य सही बोले।', { drivers, said })

function savedCode() {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function Group({ lessons }: { lessons: Lesson[] }) {
  const [code, setCode] = useState(savedCode)
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)

  async function join() {
    setBusy(true)
    setResult('')
    try {
      const { said } = cardStats(readProgress(), lessons, 0)
      setResult(groupText(await sendGroup(code, said)))
      try {
        localStorage.setItem(KEY, code)
      } catch {}
    } catch (cause) {
      const limit = cause instanceof TurnError && cause.code === 'daily_limit'
      setResult(t(limit ? DAY_USED_UP : 'नहीं हो पाया। थोड़ी देर में फिर से कोशिश करें।'))
    }
    setBusy(false)
  }

  return (
    <>
      <label>
        {t('ग्रुप कोड (4 से 8 अंक या अंग्रेज़ी अक्षर)')}
        <input
          className="code"
          value={code}
          maxLength={8}
          autoCapitalize="characters"
          autoComplete="off"
          onChange={(event) =>
            setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
          }
        />
      </label>
      <button type="button" className="big main" disabled={busy || code.length < 4} onClick={join}>
        {t('मेरी गिनती जोड़ें')}
      </button>
      <p role="status">{result}</p>
    </>
  )
}
