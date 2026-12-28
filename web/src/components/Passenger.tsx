import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Turn } from '../../../shared/types'
import type { Level } from '../lib/level'
import type { Mood } from '../lib/moods'
import { useSpokenWord } from '../lib/words'
import { SpokenLine } from './SpokenLine'
import './Level.css'

export const SLOW = 0.7

interface Props {
  turn: Turn
  level: Level
  mood: Mood | null
  answered: boolean
  audio: {
    available: boolean
    play: (speed?: number) => void
    element: RefObject<HTMLAudioElement | null>
  }
  children?: ReactNode
}

export function Passenger({ turn, level, mood, answered, audio, children }: Props) {
  const [asked, setAsked] = useState(false)
  const text = useRef<HTMLParagraphElement>(null)
  const spoken = useSpokenWord(turn)
  const shownMood = level === 'confident' ? mood : null
  // Without sound, the text is all the driver has.
  const hidden = level === 'confident' && audio.available && !answered && !asked

  // The button that was tapped is gone, so focus moves to the text.
  useEffect(() => {
    if (asked) text.current?.focus()
  }, [asked])

  function playSlowly() {
    audio.play(SLOW)
    spoken.follow(audio.element.current)
  }

  return (
    <>
      <div className="drill-passenger">
        <p>{shownMood?.text ?? 'सवारी कहती है'}</p>
        {hidden ? (
          <button type="button" className="level-show" onClick={() => setAsked(true)}>
            लिखा हुआ देखें
          </button>
        ) : (
          <p ref={text} className="drill-marathi" lang="mr" tabIndex={asked ? -1 : undefined}>
            <SpokenLine line={turn.line} word={spoken.word} />
          </p>
        )}
        {audio.available && (
          <div className="drill-listen">
            <button type="button" onClick={() => audio.play(shownMood?.speed)}>
              ▶ सुनें
            </button>
            <button type="button" onClick={playSlowly}>
              धीरे सुनें
            </button>
          </div>
        )}
        {audio.available && children}
      </div>

      {level === 'beginner' && !answered && (
        <details className="drill-hint">
          <summary>हिंदी में मदद</summary>
          <p>{turn.hintHi}</p>
        </details>
      )}
    </>
  )
}
