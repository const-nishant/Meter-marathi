import { useEffect, useReducer, useRef, useState } from 'react'
import type { Lesson, TurnResponse } from '../../../shared/types'
import { TurnError, sendTurn, type JudgedTurn, type Spoken } from '../lib/api'
import { fetchSoon } from '../lib/clips'
import { START, drillReducer, type DrillState } from '../lib/drill'
import { readLevel, saveLevel, type Level } from '../lib/level'
import { nextMood, type Mood } from '../lib/moods'
import type { Source } from '../lib/ride'
import { LevelSwitch } from './LevelSwitch'
import { MicButton } from './MicButton'
import { OwnVoice, replyAudio } from './OwnVoice'
import { DAY_USED_UP } from '../lib/errors'
import { Passenger } from './Passenger'
import { ReportButton } from './ReportButton'
import { Summary, type NextLesson } from './Summary'
import { TrafficSwitch, useTraffic } from './TrafficSwitch'
import { t } from '../lib/i18n'
import './Drill.css'

const TOO_SLOW = 'जवाब जाँचने में बहुत समय लगा। फिर से बोलें।'
const errorTexts: Record<string, string> = {
  network: 'इंटरनेट नहीं चल रहा। फिर से कोशिश करें।',
  timeout: TOO_SLOW,
  stt_timeout: TOO_SLOW,
  stt_failed: 'आवाज़ समझ नहीं आई। फिर से बोलें।',
  too_large: 'जवाब बहुत लंबा था। छोटा जवाब बोलें।',
  daily_limit: DAY_USED_UP,
  rate_limited: 'अभी बहुत ज़्यादा जवाब आ रहे हैं। एक मिनट रुककर फिर से बोलें।',
}

export function turnErrorText(code: string) {
  return t(errorTexts[code] ?? 'कुछ गड़बड़ हुई। फिर से कोशिश करें।')
}

const resultTitles: Partial<Record<DrillState['step'], string>> = {
  passed: '✓ सही जवाब!',
  retry: 'एक बार फिर बोलें',
  missed: 'कोई बात नहीं, आगे बढ़ते हैं',
}

type Playable = Pick<HTMLAudioElement, 'playbackRate' | 'currentTime' | 'play'>

export function playFromStart(audio: Playable, speed: number) {
  audio.playbackRate = speed
  audio.currentTime = 0
  // A refused play() needs no message: the text and the play button are still there.
  audio.play().catch(() => {})
}

type Clip = Playable & Pick<HTMLAudioElement, 'pause'>

export interface Player {
  play(audio: Clip, speed?: number): void
  stop(): void
  // For a voice that arrives late: it must not talk over the driver or another clip.
  whenFree(): (audio: Clip) => void
}

// One player for the passenger and the correction, so they never sound together.
export function createPlayer(): Player {
  let current: Clip | null = null
  let uses = 0

  function stop() {
    uses++
    current?.pause()
  }

  function play(audio: Clip, speed = 1) {
    stop()
    current = audio
    playFromStart(audio, speed)
  }

  return {
    play,
    stop,
    whenFree() {
      const before = uses
      return (audio: Clip) => {
        if (uses === before) play(audio)
      }
    },
  }
}

export function useAudio(src: string | null, player: Player) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [missing, setMissing] = useState<string | null>(null)

  useEffect(() => {
    if (!src) return
    const element = new Audio(src)
    element.onerror = () => setMissing(src)
    audio.current = element
    return () => {
      element.onerror = null
      element.pause()
    }
  }, [src])

  return {
    element: audio,
    available: src !== null && missing !== src,
    play: (speed = 1) => {
      if (audio.current) player.play(audio.current, speed)
    },
  }
}

// Plays a voice once when it arrives, which can be after the text is shown.
export function useVoice(ready: string | null, later: Spoken<object>['voice'], player: Player) {
  const [src, setSrc] = useState(ready)
  const [playIfFree] = useState(player.whenFree)
  const voice = useAudio(src, player)

  useEffect(() => {
    let shown = true
    later?.then((audio) => shown && setSrc(audio))
    return () => {
      shown = false
    }
  }, [])
  useEffect(() => {
    if (voice.element.current) playIfFree(voice.element.current)
  }, [src])

  return voice
}

interface ReplyCardProps {
  step: DrillState['step']
  reply: Spoken<TurnResponse>
  player: Player
  // Without it, the card has no "This was wrong" button.
  judged?: JudgedTurn
  // The driver's own recording, and the clip of the phrase to say.
  recording?: Blob | null
  model?: string | null
  // What the phrase to say means, in the driver's language.
  meaning?: string
}

export function ReplyCard(props: ReplyCardProps) {
  const { step, reply, player, judged, recording, model = null, meaning } = props
  const correction = useVoice(reply.feedbackAudio, reply.voice, player)

  return (
    <div className={`drill-reply drill-${step}`}>
      <h2>{t(resultTitles[step] ?? '')}</h2>
      {reply.transcript && (
        <p>
          {t('आपने कहा:')} <span lang="mr">{reply.transcript}</span>
        </p>
      )}
      {reply.feedbackHi && <p>{reply.feedbackHi}</p>}
      {correction.available && (
        <button type="button" onClick={() => correction.play()}>
          {t('▶ हिंदी में सुनें')}
        </button>
      )}
      {reply.sayThis && (
        <p>
          {t('ऐसे बोलें:')} <strong lang="mr">{reply.sayThis}</strong>
          {meaning && <small className="drill-meaning">{meaning}</small>}
        </p>
      )}
      {recording && <OwnVoice recording={recording} model={model} player={player} />}
      {judged && <ReportButton {...judged} verdict={reply.verdict} />}
    </div>
  )
}

interface DrillProps {
  lesson: Lesson
  nextLesson?: NextLesson
  // Where each line comes from, when the lesson is put together from others.
  sources?: Source[]
}

export function Drill({ lesson, nextLesson, sources }: DrillProps) {
  const [state, dispatch] = useReducer(drillReducer, START)
  const { step, attempt, reply, error } = state
  const turn = lesson.turns[state.turn]
  const answered = step === 'passed' || step === 'missed'
  const source = sources?.[state.turn] ?? { lessonId: lesson.id, turnId: turn?.id }
  const [player] = useState(createPlayer)
  const traffic = useTraffic(player)
  const passenger = useAudio(turn.audio, traffic.player)
  const [level, setLevel] = useState<Level>('beginner')
  const [mood, setMood] = useState<Mood | null>(null)
  const [recording, setRecording] = useState<Blob | null>(null)

  // The page is built for a beginner, so the saved level is read after it loads.
  useEffect(() => setLevel(readLevel()), [])

  // One mood for the whole run, picked when it is first needed.
  useEffect(() => {
    if (level === 'confident' && !mood) setMood(nextMood())
  }, [level, mood])

  // The next clip loads while this answer is checked, so it never slows down this one.
  useEffect(() => {
    if (step === 'checking') fetchSoon(lesson.turns[state.turn + 1]?.audio)
  }, [step])

  function changeLevel(level: Level) {
    setLevel(level)
    saveLevel(level)
  }

  function next() {
    player.stop()
    dispatch({ type: 'next', turnCount: lesson.turns.length })
  }

  function restart() {
    setMood(mood && nextMood(mood.id))
    dispatch({ type: 'restart' })
  }

  async function send(audio: Blob) {
    dispatch({ type: 'sent' })
    setRecording(audio)
    try {
      const result = await sendTurn({ audio, ...source, attempt })
      dispatch({ type: 'replied', reply: result })
    } catch (cause) {
      dispatch({ type: 'failed', code: cause instanceof TurnError ? cause.code : 'unknown' })
    }
  }

  if (step === 'done') {
    return (
      <Summary
        lesson={lesson}
        results={state.results}
        nextLesson={nextLesson}
        sources={sources}
        onRestart={restart}
      />
    )
  }

  return (
    <section className="drill">
      <div className="level-top">
        <p className="drill-progress">
          {t('सवाल')} {state.turn + 1} / {lesson.turns.length}
        </p>
        <LevelSwitch level={level} onChange={changeLevel} />
      </div>

      <Passenger
        key={turn.id}
        turn={turn}
        level={level}
        mood={mood}
        answered={answered}
        audio={passenger}
      >
        {traffic.supported && <TrafficSwitch on={traffic.on} onChange={traffic.change} />}
      </Passenger>

      <div className="drill-result" role="status">
        {step === 'checking' && <p>{t('जवाब जाँच रहे हैं…')}</p>}
        {error && <p className="drill-error">{turnErrorText(error)}</p>}
        {reply && (
          <ReplyCard
            step={step}
            reply={reply}
            player={player}
            judged={{ ...source, attempt: state.judgedAttempt }}
            recording={recording}
            meaning={reply.sayThis === turn.examples[0] ? turn.replyMeaning : undefined}
            model={reply.sayThis === turn.examples[0] ? replyAudio(turn.audio) : null}
          />
        )}
      </div>

      {!answered && (
        // The mic must not pick up our own audio.
        <div onPointerDownCapture={player.stop} onKeyDownCapture={player.stop}>
          <MicButton key={turn.id} onRecorded={send} disabled={step === 'checking'} />
        </div>
      )}
      {(answered || step === 'retry' || error) && (
        <button
          type="button"
          className={answered ? 'drill-main' : 'drill-skip'}
          onClick={next}
        >
          {t('आगे बढ़ें')}
        </button>
      )}
    </section>
  )
}
