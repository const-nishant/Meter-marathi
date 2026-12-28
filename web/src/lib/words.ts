import { useEffect, useRef, useState } from 'react'
import type { Turn } from '../../../shared/types'
// Seconds from the start of each clip, one per word, measured from the clip itself.
// When a line or its clip changes, measure it again or remove it here.
import times from './wordTimes.json'

export function wordStarts({ line, audio }: Pick<Turn, 'line' | 'audio'>) {
  const starts = (times as Record<string, number[] | undefined>)[audio]
  return starts?.length === line.split(' ').length ? starts : null
}

// -1 before the first word.
export function wordAt(starts: number[], time: number) {
  return starts.filter((start) => start <= time).length - 1
}

type Clip = Pick<
  HTMLAudioElement,
  | 'currentTime'
  | 'paused'
  | 'playbackRate'
  | 'error'
  | 'addEventListener'
  | 'removeEventListener'
>

// Shows each word as it is spoken, and -1 when the clip stops for any reason.
export function followWords(clip: Clip, starts: number[], show: (word: number) => void) {
  const speed = clip.playbackRate
  let frame = 0

  function follow() {
    if (clip.paused || clip.error || clip.playbackRate !== speed) return show(-1)
    show(wordAt(starts, clip.currentTime))
    frame = requestAnimationFrame(follow)
  }
  // With the traffic noise on, the line starts a moment after the tap.
  if (clip.paused) clip.addEventListener('play', follow, { once: true })
  else follow()

  return () => {
    clip.removeEventListener('play', follow)
    cancelAnimationFrame(frame)
    show(-1)
  }
}

export function useSpokenWord(turn: Turn) {
  const [word, setWord] = useState(-1)
  const stop = useRef(() => {})

  useEffect(() => () => stop.current(), [])

  function follow(clip: Clip | null) {
    stop.current()
    const starts = wordStarts(turn)
    if (clip && starts) stop.current = followWords(clip, starts, setWord)
  }

  return { word, follow }
}
