import { useEffect, useState } from 'react'
import type { SayResponse } from '../../../shared/types'
import { TurnError, sendSay } from '../lib/api'
import { DAY_USED_UP } from '../lib/errors'
import { createPlayer, useAudio, type Player } from './Drill'
import { MicButton } from './MicButton'
import { SLOW } from './Passenger'
import './Drill.css'

const TOO_SLOW = 'बहुत समय लगा। फिर से बोलें।'
const errorTexts: Record<string, string> = {
  not_heard: 'आवाज़ नहीं आई। फिर से बोलें।',
  stt_failed: 'आवाज़ समझ नहीं आई। फिर से बोलें।',
  stt_timeout: TOO_SLOW,
  timeout: TOO_SLOW,
  translate_failed: 'मराठी वाक्य नहीं बन पाया। फिर से बोलें।',
  too_large: 'बात बहुत लंबी थी। छोटा वाक्य बोलें।',
  daily_limit: DAY_USED_UP,
  rate_limited: 'बहुत जल्दी-जल्दी कोशिश हुई। एक मिनट रुककर फिर से बोलें।',
  network: 'इंटरनेट नहीं चल रहा। फिर से कोशिश करें।',
}

export function sayErrorText(code: string) {
  return errorTexts[code] ?? 'कुछ गड़बड़ हुई। फिर से कोशिश करें।'
}

interface ResultProps {
  result: SayResponse
  player: Player
}

export function SayResult({ result, player }: ResultProps) {
  const spoken = useAudio(result.audio, player)

  // Each sentence gets a new card, so this plays it once when it arrives.
  useEffect(() => spoken.play(), [])

  return (
    <div className="drill-passenger">
      <p>आपने कहा: {result.heard}</p>
      <p className="drill-marathi" lang="mr">
        {result.marathi}
      </p>
      {spoken.available && (
        <div className="drill-listen">
          <button type="button" onClick={() => spoken.play()}>
            ▶ सुनें
          </button>
          <button type="button" onClick={() => spoken.play(SLOW)}>
            धीरे सुनें
          </button>
        </div>
      )}
    </div>
  )
}

export function Say() {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<SayResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [player] = useState(createPlayer)

  async function send(audio: Blob) {
    setBusy(true)
    setResult(null)
    setError(null)
    try {
      setResult(await sendSay(audio))
    } catch (cause) {
      setError(cause instanceof TurnError ? cause.code : 'unknown')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="drill">
      {/* The mic must not pick up our own audio. */}
      <div onPointerDownCapture={player.stop} onKeyDownCapture={player.stop}>
        <MicButton onRecorded={send} disabled={busy} />
      </div>
      <div role="status">
        {busy && <p>मराठी वाक्य बना रहे हैं…</p>}
        {error && <p className="drill-error">{sayErrorText(error)}</p>}
        {result && <SayResult result={result} player={player} />}
      </div>
    </section>
  )
}
