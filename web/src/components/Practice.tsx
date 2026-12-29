import { useEffect, useReducer, useRef, useState } from 'react'
import type { Lesson } from '../../../shared/types'
import { TurnError, sendTurn } from '../lib/api'
import { fetchSoon } from '../lib/clips'
import { START, practiceReducer, weakPhrases } from '../lib/practice'
import { readProgress, savePractised } from '../lib/progress'
import { ReplyCard, createPlayer, turnErrorText, useAudio } from './Drill'
import { MicButton } from './MicButton'
import { link, t } from '../lib/i18n'
import './Practice.css'

function finishText(right: number, total: number) {
  if (right === total) return t('शाबाश! सभी वाक्य सही रहे।')
  if (right === 0) return t('कोई बात नहीं। थोड़ा-थोड़ा अभ्यास करते रहें।')
  return t('बढ़िया! {total} में से {right} सही। बाकी भी आ जाएँगे।', { total, right })
}

export function Finish({ right, total }: { right: number; total: number }) {
  const heading = useRef<HTMLHeadingElement>(null)

  // The button that led here is gone, so focus moves to the start of the result.
  useEffect(() => heading.current?.focus(), [])

  return (
    <section className="drill drill-done">
      <h2 ref={heading} tabIndex={-1}>
        {t('अभ्यास पूरा हुआ!')}
      </h2>
      <p>{finishText(right, total)}</p>
      {right < total && (
        <a className="drill-main" href={link('/practice/')}>
          {t('फिर से अभ्यास करें')}
        </a>
      )}
      <a className={right < total ? undefined : 'drill-main'} href={link('/')}>
        {t('होम पेज')}
      </a>
    </section>
  )
}

export function Practice({ lessons }: { lessons: Lesson[] }) {
  const [phrases] = useState(() => weakPhrases(readProgress(), lessons))
  const [state, dispatch] = useReducer(practiceReducer, START)
  const { step, attempt, reply, error } = state
  const phrase = phrases.at(state.phrase)
  const [player] = useState(createPlayer)
  const passenger = useAudio(phrase?.turn.audio ?? null, player)

  useEffect(() => {
    if (step === 'checking') fetchSoon(phrases.at(state.phrase + 1)?.turn.audio)
  }, [step])

  if (phrases.length === 0) {
    return (
      <section className="drill drill-done">
        <h2>{t('अभी यहाँ कोई वाक्य नहीं है')}</h2>
        <p>{t('अभ्यास में जो वाक्य मुश्किल लगेंगे, वे यहाँ मिलेंगे।')}</p>
        <a className="drill-main" href={link('/drill/')}>
          {t('अभ्यास शुरू करें')}
        </a>
        <a href={link('/')}>{t('होम पेज')}</a>
      </section>
    )
  }
  if (!phrase) return <Finish right={state.right} total={phrases.length} />

  const { lessonId, turn } = phrase

  function next() {
    player.stop()
    dispatch({ type: 'next' })
  }

  async function send(audio: Blob) {
    dispatch({ type: 'sent' })
    try {
      const result = await sendTurn({ audio, lessonId, turnId: turn.id, attempt })
      if (result.verdict === 'pass') savePractised(lessonId, turn.id)
      dispatch({ type: 'replied', reply: result })
    } catch (cause) {
      dispatch({ type: 'failed', code: cause instanceof TurnError ? cause.code : 'unknown' })
    }
  }

  return (
    <section className="drill">
      <p className="drill-progress">
        {t('वाक्य')} {state.phrase + 1} / {phrases.length}
      </p>

      <div className="drill-passenger">
        <p>{t('सवारी कहती है')}</p>
        <p lang="mr">{turn.line}</p>
        {turn.meaning && <p className="drill-meaning">{turn.meaning}</p>}
        {passenger.available && (
          <div className="drill-listen">
            <button type="button" onClick={() => passenger.play()}>
              {t('▶ सुनें')}
            </button>
          </div>
        )}
      </div>

      <div className="practice-say">
        <p>{t('ऐसे बोलें')}</p>
        <p className="practice-phrase" lang="mr">
          {turn.examples[0]}
        </p>
        {turn.replyMeaning && <p className="drill-meaning">{turn.replyMeaning}</p>}
      </div>

      <div className="drill-result" role="status">
        {step === 'checking' && <p>{t('जवाब जाँच रहे हैं…')}</p>}
        {error && <p className="drill-error">{turnErrorText(error)}</p>}
        {reply && <ReplyCard step={step} reply={reply} player={player} />}
      </div>

      {step !== 'passed' && (
        // The mic must not pick up our own audio.
        <div onPointerDownCapture={player.stop} onKeyDownCapture={player.stop}>
          <MicButton
            key={`${lessonId}/${turn.id}`}
            onRecorded={send}
            disabled={step === 'checking'}
          />
        </div>
      )}
      {step !== 'checking' && (
        <button
          type="button"
          className={step === 'passed' ? 'drill-main' : undefined}
          onClick={next}
        >
          {t('आगे बढ़ें')}
        </button>
      )}
    </section>
  )
}
