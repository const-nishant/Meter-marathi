import { useEffect, useReducer, useRef, useState } from 'react'
import type { Lesson } from '../../../shared/types'
import { TurnError, sendTurn } from '../lib/api'
import { START, drillReducer } from '../lib/drill'
import { MicButton } from './MicButton'
import './Drill.css'

const errorTexts: Record<string, string> = {
  network: 'इंटरनेट नहीं चल रहा। फिर से कोशिश करें।',
  stt_timeout: 'जवाब जाँचने में बहुत समय लगा। फिर से बोलें।',
  stt_failed: 'आवाज़ समझ नहीं आई। फिर से बोलें।',
  too_large: 'जवाब बहुत लंबा था। छोटा जवाब बोलें।',
}

export function turnErrorText(code: string) {
  return errorTexts[code] ?? 'कुछ गड़बड़ हुई। फिर से कोशिश करें।'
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
    // A refused play() needs no message: the line is on screen and the button stays.
    play: () => void audio.current?.play().catch(() => {}),
    stop: () => audio.current?.pause(),
  }
}

export function Drill({ lesson }: { lesson: Lesson }) {
  const [state, dispatch] = useReducer(drillReducer, START)
  const { step, attempt, reply, error } = state
  const turn = lesson.turns[state.turn]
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
          <button type="button" onClick={passenger.play}>
            ▶ सुनें
          </button>
        )}
      </div>

      <div className="drill-result" role="status">
        {step === 'checking' && <p>जवाब जाँच रहे हैं…</p>}
        {error && <p className="drill-error">{turnErrorText(error)}</p>}
        {reply && (
          <div className={`drill-reply drill-${step}`}>
            <h2>{step === 'passed' ? '✓ सही जवाब!' : 'एक बार फिर बोलें'}</h2>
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

      {step !== 'passed' && (
        // The mic must not pick up the passenger's own line.
        <div onPointerDownCapture={passenger.stop} onKeyDownCapture={passenger.stop}>
          <MicButton key={turn.id} onRecorded={send} disabled={step === 'checking'} />
        </div>
      )}
      {(step === 'passed' || step === 'retry' || error) && (
        <button
          type="button"
          className={step === 'passed' ? 'drill-main' : 'drill-skip'}
          onClick={() => dispatch({ type: 'next', turnCount: lesson.turns.length })}
        >
          आगे बढ़ें
        </button>
      )}
    </section>
  )
}
