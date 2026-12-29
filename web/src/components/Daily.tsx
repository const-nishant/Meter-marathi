import { useEffect, useReducer, useState } from 'react'
import type { Lesson } from '../../../shared/types'
import { TurnError, sendTurn } from '../lib/api'
import { dailyLines, dayNumber, pickDaily, whenShown } from '../lib/daily'
import { START, drillReducer } from '../lib/drill'
import { readLevel } from '../lib/level'
import type { Phrase } from '../lib/practice'
import { daysText, finishDay, readStreak } from '../lib/streak'
import { ReplyCard, createPlayer, turnErrorText, useAudio } from './Drill'
import { MicButton } from './MicButton'
import { Passenger } from './Passenger'
import { link, t } from '../lib/i18n'
import './Daily.css'

const DONE = '✓ आज का सवाल हो गया!'

function Links({ lessonId }: { lessonId: string }) {
  return (
    <>
      <a className="drill-main" href={link(`/drill/${lessonId}/`)}>
        {t('पूरा अभ्यास करें')}
      </a>
      <a className="daily-home" href={link('/')}>
        {t('होम पेज')}
      </a>
    </>
  )
}

function Question({ day, line }: { day: number; line: Phrase }) {
  const { lessonId, turn } = line
  const [state, dispatch] = useReducer(drillReducer, START)
  const { step, attempt, reply, error } = state
  const answered = step === 'passed' || step === 'missed'
  const [streak, setStreak] = useState(() => readStreak(day))
  const [level] = useState(readLevel)
  const [player] = useState(createPlayer)
  const passenger = useAudio(turn.audio, player)

  // Both tries used also counts as done: the days are for practising, not for being right.
  useEffect(() => {
    if (answered) setStreak(finishDay(day))
  }, [answered, day])

  // The saved lesson results stay as they are: they belong to the drill and the practice page.
  async function send(audio: Blob) {
    dispatch({ type: 'sent' })
    try {
      const result = await sendTurn({ audio, lessonId, turnId: turn.id, attempt })
      dispatch({ type: 'replied', reply: result })
    } catch (cause) {
      dispatch({ type: 'failed', code: cause instanceof TurnError ? cause.code : 'unknown' })
    }
  }

  if (streak.done && !reply) {
    return (
      <section className="drill drill-done">
        <h2>{t(DONE)}</h2>
        <p>{daysText(streak.days)} {t('कल नया सवाल मिलेगा।')}</p>
        <Links lessonId={lessonId} />
      </section>
    )
  }

  return (
    <section className="drill">
      {!streak.done && (
        <p className="drill-progress">
          {t('आज का सवाल बाकी है।')} {streak.days > 0 && daysText(streak.days)}
        </p>
      )}

      <Passenger turn={turn} level={level} mood={null} answered={answered} audio={passenger} />

      <div className="drill-result" role="status">
        {step === 'checking' && <p>{t('जवाब जाँच रहे हैं…')}</p>}
        {error && <p className="drill-error">{turnErrorText(error)}</p>}
        {reply && (
          <ReplyCard
            step={step}
            reply={reply}
            player={player}
            meaning={turn.replyMeaning}
            judged={{ lessonId, turnId: turn.id, attempt: state.judgedAttempt }}
          />
        )}
        {streak.done && (
          <div className="daily-days">
            <p>
              <strong>{t(DONE)}</strong>
            </p>
            <p>{daysText(streak.days)} {t('कल नया सवाल मिलेगा।')}</p>
          </div>
        )}
      </div>

      {answered ? (
        <Links lessonId={lessonId} />
      ) : (
        <>
          {/* The mic must not pick up our own audio. */}
          <div onPointerDownCapture={player.stop} onKeyDownCapture={player.stop}>
            <MicButton onRecorded={send} disabled={step === 'checking'} />
          </div>
          <a className="daily-home" href={link('/')}>
            {t('होम पेज')}
          </a>
        </>
      )}
    </section>
  )
}

export function Daily({ lessons }: { lessons: Lesson[] }) {
  const [day, setDay] = useState(() => dayNumber())

  useEffect(() => whenShown(() => setDay(dayNumber())), [])

  return <Question key={day} day={day} line={pickDaily(dailyLines(lessons), day)} />
}
