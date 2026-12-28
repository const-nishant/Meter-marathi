import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LEAD_MS,
  LINE_VOLUME,
  createTraffic,
  readTraffic,
  saveTraffic,
  trafficSamples,
  withTraffic,
} from './traffic'

const decibels = (ratio: number) => 20 * Math.log10(ratio)
const loudness = (samples: Float32Array) =>
  Math.sqrt(samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length)

// Pseudo-random, so that every run tests the same noise.
function seeded(seed = 1) {
  return () => {
    seed = (seed * 48271) % 2147483647
    return seed / 2147483647
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('trafficSamples', () => {
  const samples = trafficSamples(seeded())

  it('is clearly there, but well below the passenger', () => {
    // The average of the 21 passenger clips, pauses left out.
    const passenger = 0.186 * LINE_VOLUME
    const below = decibels(passenger / loudness(samples))

    expect(below).toBeGreaterThan(10)
    expect(below).toBeLessThan(12)
  })

  it('leaves room for the loudest passenger, so the sum never clips', () => {
    const peak = samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0)

    expect(peak + LINE_VOLUME).toBeLessThan(1.0001)
  })

  it('has no jump where the loop starts again', () => {
    const steps = samples.map((sample, i) => Math.abs(sample - samples.at(i - 1)!))
    const [seam, ...others] = steps

    expect(seam).toBeLessThan(others.reduce((max, step) => Math.max(max, step), 0))
  })
})

function mockAudioContext() {
  const contexts: ReturnType<typeof context>[] = []
  const voices: ReturnType<typeof voice>[] = []

  const voice = () => ({
    source: {
      buffer: null,
      loop: false,
      onended: null as null | (() => void),
      connect: (next: unknown) => next,
      start: vi.fn(),
      stop: vi.fn(),
    },
    gain: {
      value: 1,
      setValueAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
    },
  })
  const context = () => ({
    currentTime: 10,
    destination: {},
    resume: vi.fn(async () => {}),
    suspend: vi.fn(async () => {}),
    createBuffer: vi.fn(() => ({ copyToChannel: vi.fn() })),
    createBufferSource: () => {
      voices.push(voice())
      return voices.at(-1)!.source
    },
    createGain: () => ({ gain: voices.at(-1)!.gain, connect: (next: unknown) => next }),
  })

  vi.stubGlobal(
    'AudioContext',
    vi.fn(function () {
      contexts.push(context())
      return contexts.at(-1)
    }),
  )
  return { contexts, voices }
}

describe('createTraffic', () => {
  it('waits for the first play, then builds one context and one loop', () => {
    const { contexts, voices } = mockAudioContext()
    const start = createTraffic()
    expect(contexts).toHaveLength(0)

    start()
    start()
    expect(contexts).toHaveLength(1)
    expect(contexts[0].createBuffer).toHaveBeenCalledTimes(1)
    expect(voices).toHaveLength(2)
    expect(voices[0].source.loop).toBe(true)
  })

  it('swells up from silence', () => {
    const { voices } = mockAudioContext()

    createTraffic()()
    const [[level, end]] = voices[0].gain.linearRampToValueAtTime.mock.calls
    expect(voices[0].gain.value).toBe(0)
    expect(level).toBe(1)
    expect(end).toBeGreaterThan(10.2)
    expect(end).toBeLessThanOrEqual(10 + LEAD_MS / 1000)
  })

  it('fades out slowly, but stops at once', () => {
    const { voices } = mockAudioContext()
    const start = createTraffic()
    start()!.fade()
    start()!.stop()

    const [faded, stopped] = voices.map(({ gain, source }) => {
      const [level, end] = gain.linearRampToValueAtTime.mock.lastCall!
      expect(level).toBe(0)
      expect(source.stop).toHaveBeenCalledWith(end)
      return end - 10
    })
    expect(faded).toBeGreaterThan(0.3)
    expect(stopped).toBeLessThanOrEqual(0.01)
  })

  it('can cut a fade short, but never drags out a stop', () => {
    const { voices } = mockAudioContext()
    const voice = createTraffic()()!

    voice.fade()
    voice.stop()
    const cut = voices[0].source.stop.mock.lastCall![0]
    expect(cut).toBeLessThanOrEqual(10.01)

    voice.fade()
    expect(voices[0].source.stop).toHaveBeenLastCalledWith(cut)
    expect(voices[0].source.stop).toHaveBeenCalledTimes(2)
  })

  it('rests the context when the last noise has ended', () => {
    const { contexts, voices } = mockAudioContext()
    const start = createTraffic()
    start()
    start()

    voices[0].source.onended!()
    expect(contexts[0].suspend).not.toHaveBeenCalled()

    voices[1].source.onended!()
    expect(contexts[0].suspend).toHaveBeenCalledTimes(1)

    start()
    expect(contexts[0].resume).toHaveBeenCalledTimes(3)
  })

  it.each([
    ['is missing', () => vi.stubGlobal('AudioContext', undefined)],
    [
      'fails',
      () =>
        vi.stubGlobal(
          'AudioContext',
          vi.fn(function () {
            throw new DOMException('no', 'NotSupportedError')
          }),
        ),
    ],
  ])('makes no noise when Web Audio %s', (_name, setUp) => {
    setUp()

    expect(createTraffic()()).toBeNull()
  })
})

describe('withTraffic', () => {
  const noise = () => ({ fade: vi.fn(), stop: vi.fn() })

  function line(play = vi.fn(async () => {})) {
    return Object.assign(new EventTarget(), {
      playbackRate: 1,
      currentTime: 3,
      volume: 1,
      play,
      pause: vi.fn(),
    })
  }

  beforeEach(() => {
    vi.useFakeTimers()
  })

  it('starts the noise a moment before the line, at the chosen speed', () => {
    const passenger = line()
    const start = vi.fn(noise)
    const clip = withTraffic(passenger, start)
    clip.playbackRate = 0.7
    clip.currentTime = 0

    clip.play()
    expect(start).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(LEAD_MS - 1)
    expect(passenger.play).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(passenger.play).toHaveBeenCalledTimes(1)
    expect(passenger).toMatchObject({ playbackRate: 0.7, currentTime: 0, volume: LINE_VOLUME })
  })

  it.each(['ended', 'pause', 'error'])('fades the noise after the line: %s', (event) => {
    const passenger = line()
    const voice = noise()

    withTraffic(passenger, () => voice).play()
    vi.advanceTimersByTime(LEAD_MS)
    expect(voice.fade).not.toHaveBeenCalled()

    passenger.dispatchEvent(new Event(event))
    expect(voice.fade).toHaveBeenCalled()
    expect(passenger.volume).toBe(1)
  })

  it('stops the noise and the line together', () => {
    const passenger = line()
    const voice = noise()
    const clip = withTraffic(passenger, () => voice)

    clip.play()
    vi.advanceTimersByTime(LEAD_MS)
    clip.pause()
    expect(voice.stop).toHaveBeenCalled()
    expect(passenger.pause).toHaveBeenCalled()
    expect(passenger.volume).toBe(1)
  })

  it('never starts a line that was stopped before it began', () => {
    const passenger = line()
    const voice = noise()
    const clip = withTraffic(passenger, () => voice)

    clip.play()
    vi.advanceTimersByTime(LEAD_MS / 2)
    clip.pause()
    vi.advanceTimersByTime(LEAD_MS * 2)
    expect(voice.stop).toHaveBeenCalled()
    expect(passenger.play).not.toHaveBeenCalled()
  })

  it('does not leave the noise on when the phone refuses to play the line', async () => {
    const refused = vi.fn(async () => {
      throw new DOMException('no tap yet', 'NotAllowedError')
    })
    const voice = noise()

    withTraffic(line(refused), () => voice).play()
    await vi.advanceTimersByTimeAsync(LEAD_MS)
    expect(voice.fade).toHaveBeenCalled()
  })

  it('plays the line at once and at full volume when there is no noise', () => {
    const passenger = line()

    withTraffic(passenger, () => null).play()
    expect(passenger.play).toHaveBeenCalledTimes(1)
    expect(passenger.volume).toBe(1)
  })
})

describe('saved traffic choice', () => {
  const blocked = () => {
    throw new DOMException('blocked', 'SecurityError')
  }

  function mockStorage(value: string | null = null) {
    vi.stubGlobal('localStorage', {
      getItem: () => value,
      setItem: (_key: string, next: string) => {
        value = next
      },
    })
  }

  it('starts off and remembers the choice', () => {
    mockStorage()
    expect(readTraffic()).toBe(false)

    saveTraffic(true)
    expect(readTraffic()).toBe(true)

    saveTraffic(false)
    expect(readTraffic()).toBe(false)
  })

  it.each(['', 'yes', 'null', '{"on":true}'])('ignores a bad value: %j', (value) => {
    mockStorage(value)
    expect(readTraffic()).toBe(false)
  })

  it.each([
    ['there is no storage', () => vi.stubGlobal('localStorage', undefined)],
    [
      'storage is blocked',
      () => vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked }),
    ],
  ])('stays off when %s', (_name, setUp) => {
    setUp()

    expect(() => saveTraffic(true)).not.toThrow()
    expect(readTraffic()).toBe(false)
  })
})
