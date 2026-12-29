import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { lessons } from './lessons'
import times from './wordTimes.json'
import { followWords, wordAt, wordStarts } from './words'

const turns = lessons.flatMap(({ lesson }) => lesson.turns)
const [turn] = lessons[0].lesson.turns

function seconds(audio: string) {
  const mp3 = readFileSync(new URL(`../../public${audio}`, import.meta.url))
  // Every clip is 128 kbit/s. Another format would need another sum.
  expect([...mp3.subarray(0, 3)]).toEqual([0xff, 0xf3, 0xc0])
  return (mp3.length * 8) / 128_000
}

describe('word times', () => {
  it.each(Object.entries(times))('%s has one start per word, in order, inside the clip', (audio, starts) => {
    const line = turns.find((turn) => turn.audio === audio)?.line

    expect(starts).toHaveLength(line?.split(' ').length ?? 0)
    expect(starts).toEqual([...new Set(starts)].sort((a, b) => a - b))
    expect(starts[0]).toBeGreaterThanOrEqual(0)
    expect(starts.at(-1)).toBeLessThan(seconds(audio))
  })

  // A lesson added later may come without times. Its lines then play with no highlight.
  it.each([
    'destination',
    'route',
    'payment',
    'cng',
    'help',
    'surprise',
    'bargaining',
    'numbers',
    'time',
    'trouble',
    'places',
  ])('covers every line of %s', (id) => {
    const lesson = lessons.find(({ lesson }) => lesson.id === id)?.lesson

    expect(lesson?.turns.map(wordStarts)).not.toContain(null)
  })
})

describe('wordStarts', () => {
  it('has nothing for a line without times', () => {
    expect(wordStarts({ ...turn, audio: '/audio/new/t1.mp3' })).toBeNull()
  })

  it('has nothing once the line has another number of words', () => {
    expect(wordStarts(turn)).toHaveLength(5)
    expect(wordStarts({ ...turn, line: `${turn.line} बसू?` })).toBeNull()
  })
})

describe('wordAt', () => {
  it('finds the word being spoken', () => {
    const at = (time: number) => wordAt([0.1, 0.5, 1.2], time)

    expect([0, 0.1, 0.49, 0.5, 1.19, 1.2, 9].map(at)).toEqual([-1, 0, 0, 1, 1, 2, 2])
  })
})

describe('followWords', () => {
  let frames: Map<number, () => void>

  function start(paused = false) {
    let id = 0
    frames = new Map()
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => (frames.set(++id, run), id))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
    const clip = Object.assign(new EventTarget(), {
      currentTime: 0,
      paused,
      playbackRate: 0.7,
      error: null,
    })
    const shown: number[] = []
    const stop = followWords(clip, [0.1, 0.5], (word) => shown.push(word))
    return { clip, shown, stop }
  }

  function frame() {
    const [[id, run]] = frames
    frames.delete(id)
    run()
  }

  afterEach(() => vi.unstubAllGlobals())

  it('follows the time of the clip', () => {
    const { clip, shown } = start()
    for (const time of [0.2, 0.6]) {
      clip.currentTime = time
      frame()
    }

    expect(shown).toEqual([-1, 0, 1])
  })

  it.each([
    ['is paused or ends', { paused: true }],
    ['is replayed at another speed', { playbackRate: 1 }],
    ['fails', { error: {} as MediaError }],
  ])('leaves nothing lit when the clip %s', (_name, change) => {
    const { clip, shown } = start()
    clip.currentTime = 0.6
    frame()
    Object.assign(clip, change)
    frame()

    expect(shown).toEqual([-1, 1, -1])
    expect(frames.size).toBe(0)
  })

  // With the traffic noise on, the line starts a moment after the tap.
  function startLate(change = {}) {
    const late = start(true)
    return {
      ...late,
      play() {
        Object.assign(late.clip, { paused: false, currentTime: 0.6 }, change)
        late.clip.dispatchEvent(new Event('play'))
      },
    }
  }

  it('waits for a line that starts later', () => {
    const { shown, play } = startLate()
    play()

    expect(shown.at(-1)).toBe(1)
    expect(frames.size).toBe(1)
  })

  it.each([
    ['it was told to stop', (stop: () => void) => stop(), {}],
    ['the line then plays at another speed', () => {}, { playbackRate: 1 }],
  ])('stays dark after waiting when %s', (_name, before, change) => {
    const { shown, stop, play } = startLate(change)
    before(stop)
    play()

    expect(shown).not.toContain(1)
    expect(frames.size).toBe(0)
  })

  it('leaves nothing lit when it is told to stop', () => {
    const { clip, shown, stop } = start()
    clip.currentTime = 0.6
    frame()
    stop()

    expect(shown.at(-1)).toBe(-1)
    expect(frames.size).toBe(0)
  })
})
