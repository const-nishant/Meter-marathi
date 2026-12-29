import { useState, type ChangeEvent } from 'react'
import type { ReadResponse } from '../../../shared/types'
import { TurnError, type Spoken } from '../lib/api'
import { readErrorText, sendPhoto, shrinkPhoto } from '../lib/read'
import { createPlayer, useVoice } from './Drill'
import { t } from '../lib/i18n'
import './ReadBoard.css'

export function ReadResult({ result }: { result: Spoken<ReadResponse> }) {
  const [player] = useState(createPlayer)
  const spoken = useVoice(result.audio, result.voice, player)

  return (
    <div className="read-result">
      <p className="read-marathi" lang="mr">
        {result.marathi}
      </p>
      <p>{result.hindi ?? t('मतलब अभी नहीं मिल पाया।')}</p>
      {spoken.available && (
        <button type="button" onClick={() => spoken.play()}>
          {t('▶ हिंदी में सुनें')}
        </button>
      )}
    </div>
  )
}

export function ReadBoard() {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Spoken<ReadResponse> | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const photo = input.files?.[0]
    // So that choosing the same photo again counts as a change.
    input.value = ''
    if (!photo) return

    setBusy(true)
    setError(null)
    setResult(null)
    try {
      setResult(await sendPhoto(await shrinkPhoto(photo)))
    } catch (cause) {
      setError(cause instanceof TurnError ? cause.code : 'unknown')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="read">
      <label className="read-pick" aria-disabled={busy}>
        {t('📷 बोर्ड की फ़ोटो लें')}
        <input type="file" accept="image/*" capture="environment" onChange={choose} disabled={busy} />
      </label>
      <div role="status">
        {busy && <p>{t('बोर्ड पढ़ रहे हैं…')}</p>}
        {error && <p className="read-error">{readErrorText(error)}</p>}
        {result && <ReadResult result={result} />}
      </div>
    </section>
  )
}
