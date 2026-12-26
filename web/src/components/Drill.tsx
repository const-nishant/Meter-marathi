import { useEffect, useReducer, useRef, useState } from 'react'
import type { Lesson } from '../../../shared/types'
import { TurnError, sendTurn } from '../lib/api'
import { START, drillReducer, type DrillState } from '../lib/drill'
import { MicButton } from './MicButton'
import './Drill.css'

const TOO_SLOW = 'जवाब जाँचने में बहुत समय लगा। फिर से बोलें।'
const errorTexts: Record<string, string> = {
  network: 'इंटरनेट नहीं चल रहा। फिर से कोशिश करें।',
  timeout: TOO_SLOW,
  stt_timeout: TOO_SLOW,
  stt_failed: 'आवाज़ समझ नहीं आई। फिर से बोलें।',
  too_large: 'जवाब बहुत लंबा था। छोटा जवाब बोलें।',
}

export function turnErrorText(code: string) {
  return errorTexts[code] ?? 'कुछ गड़बड़ हुई। फिर से कोशिश करें।'
}

const resultTitles: Partial<Record<DrillState['step'], string>> = {
  passed: '✓ सही जवाब!',
  retry: 'एक बार फिर बोलें',
  missed: 'कोई बात नहीं, आगे बढ़ते हैं',
}

const SLOW = 0.7

type Playable = Pick<HTMLAudioElement, 'playbackRate' | 'currentTime' | 'play'>

export function playFromStart(audio: Playable, speed: number) {
  audio.playbackRate = speed
  audio.currentTime = 0
  // A refused play() needs no message: the line is on screen and the button stays.
  audio.play().catch(() => {})
}

function usePassengerAudio(src: string) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [missing, setMissing] = useState<string | null>(null)

  useEffect(() => {
    const element = new Audio(src)
    element.onerror = () => setMissing(src)
    audio.current = element
    return () => {
      element.onerror = null
      element.pause()
    }
  }, [src])

  return {
    available: missing !== src,
    play: (speed = 1) => audio.current && playFromStart(audio.current, speed),
    stop: () => audio.current?.pause(),
  }
}

export function Drill({ lesson }: { lesson: Lesson }) {
  const [state, dispatch] = useReducer(drillReducer, START)
  const { step, attempt, reply, error } = state
  const turn = lesson.turns[state.turn]
  const answered = step === 'passed' || step === 'missed'
  const passenger = usePassengerAudio(turn.audio)

  async function send(audio: Blob) {
    dispatch({ type: 'sent' })
    try {
      const result = await sendTurn({ audio, lessonId: lesson.id, turnId: turn.id, attempt })
      dispatch({ type: 'replied', reply: result })
    } catch (cause) {
      dispatch({ type: 'failed', code: cause instanceof TurnError ? cause.code : 'unknown' })
    }
  }

  if (step === 'done') {
    return (
      <section className="drill drill-done">
        <h2>अभ्यास पूरा हुआ!</h2>
        <button type="button" className="drill-main" onClick={() => dispatch({ type: 'restart' })}>
          फिर से अभ्यास करें
        </button>
        <a href="/">होम पेज</a>
      </section>
    )
  }

  return (
    <section className="drill">
      <p className="drill-progress">
        सवाल {state.turn + 1} / {lesson.turns.length}
      </p>

      <div className="drill-passenger">
        <p>सवारी कहती है</p>
        <p className="drill-marathi" lang="mr">
          {turn.line}
        </p>
        {passenger.available && (
          <div className="drill-listen">
            <button type="button" onClick={() => passenger.play()}>
              ▶ सुनें
            </button>
            <button type="button" onClick={() => passenger.play(SLOW)}>
              धीरे सुनें
            </button>
          </div>
        )}
      </div>

      {!answered && (
        <details key={turn.id} className="drill-hint">
          <summary>हिंदी में मदद</summary>
          <p>{turn.hintHi}</p>
        </details>
      )}

      <div className="drill-result" role="status">
        {step === 'checking' && <p>जवाब जाँच रहे हैं…</p>}
        {error && <p className="drill-error">{turnErrorText(error)}</p>}
        {reply && (
          <div className={`drill-reply drill-${step}`}>
            <h2>{resultTitles[step]}</h2>
            {reply.transcript && (
              <p>
                आपने कहा: <span lang="mr">{reply.transcript}</span>
              </p>
            )}
            {reply.feedbackHi && <p>{reply.feedbackHi}</p>}
            {reply.sayThis && (
              <p>
                ऐसे बोलें: <strong lang="mr">{reply.sayThis}</strong>
              </p>
            )}
          </div>
        )}
      </div>

      {!answered && (
        // The mic must not pick up the passenger's own line.
        <div onPointerDownCapture={passenger.stop} onKeyDownCapture={passenger.stop}>
          <MicButton key={turn.id} onRecorded={send} disabled={step === 'checking'} />
        </div>
      )}
      {(answered || step === 'retry' || error) && (
        <button
          type="button"
          className={answered ? 'drill-main' : 'drill-skip'}
          onClick={() => dispatch({ type: 'next', turnCount: lesson.turns.length })}
        >
          आगे बढ़ें
        </button>
      )}
    </section>
  )
}
