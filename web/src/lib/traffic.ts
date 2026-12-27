const KEY = 'traffic'

export const LEAD_MS = 500
const FADE_IN_S = 0.4
const FADE_OUT_S = 0.6
// Silent before the mic opens, but not so sudden that it clicks.
const CUT_S = 0.005

// Low, so that a cheap phone builds the loop quickly. Traffic has little above 4 kHz anyway.
const RATE = 8000
const LOOP_S = 8
const HORN_AT_S = 5

// The clips peak at 0.93 of full scale, so line and noise together must share the rest.
export const LINE_VOLUME = 0.85
const PEAK = 1 - LINE_VOLUME
// 11 dB below the average clip, and 9 dB in the part that a phone speaker plays well.
const LOUDNESS = 0.046

export function readTraffic() {
  try {
    return localStorage.getItem(KEY) === 'on'
  } catch {
    return false
  }
}

// If it cannot be saved, the choice lasts until the page is closed.
export function saveTraffic(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {}
}

const wave = (hertz: number, second: number) => Math.sin(2 * Math.PI * hertz * second)

// Two short beeps.
function horn(second: number) {
  const beep = second < 0.2 ? second / 0.12 : (second - 0.2) / 0.3
  if (beep < 0 || beep > 1) return 0
  return Math.sin(Math.PI * beep) * (wave(430, second) + wave(540, second) / 2)
}

// Tyres, two passing engines and one soft horn.
export function trafficSamples(random = Math.random) {
  const length = RATE * LOOP_S
  const samples = new Float32Array(length).map(() => random() * 2 - 1)
  let swell = 0
  let throb = 0
  let hiss = 0
  let road = 0
  let engine = 0
  let boom = 0

  // The filters first run over the end of the loop, so that its start follows without a jump.
  // The waves fit the loop a whole number of times, for the same reason.
  for (let i = -RATE; i < length; i++) {
    const second = i / RATE
    // The slow waves do not need every step, and sines are slow on a cheap phone.
    if (i % 16 === 0) {
      const near = 1 + wave(1 / LOOP_S, second)
      const far = 1 + wave(3 / LOOP_S, second)
      swell = 0.8 + (near + far) / 4
      throb = near * (1 + wave(27, second)) + far * (1 + wave(41, second))
    }

    hiss += (samples[(i + length) % length] - hiss) * 0.55
    road += (hiss - road) * 0.55
    engine += (road - engine) * 0.25
    const mix = road * swell + engine * (1 + throb) * 0.3 + horn(second - HORN_AT_S) / 3
    // A phone cannot play the deepest part, which would only use up the volume.
    boom += (mix - boom) * 0.1
    if (i >= 0) samples[i] = mix - boom
  }

  const power = samples.reduce((sum, sample) => sum + sample ** 2, 0) / length
  const scale = LOUDNESS / Math.sqrt(power)
  return samples.map((sample) => Math.max(-PEAK, Math.min(PEAK, sample * scale)))
}

export interface Voice {
  fade: () => void
  stop: () => void
}

export function createTraffic() {
  let context: AudioContext | undefined
  let loop: AudioBuffer | undefined
  let latest: AudioBufferSourceNode | undefined

  function prepare() {
    context ??= new AudioContext()
    if (!loop) {
      const samples = trafficSamples()
      loop = context.createBuffer(1, samples.length, RATE)
      loop.copyToChannel(samples, 0)
    }
    return context
  }

  function start(): Voice {
    const audio = prepare()
    // This may never settle, so nothing waits for it.
    audio.resume().catch(() => {})

    const source = audio.createBufferSource()
    const volume = audio.createGain()
    const { gain } = volume
    source.buffer = loop!
    source.loop = true
    source.connect(volume).connect(audio.destination)
    // A resting context uses no battery.
    source.onended = () => {
      if (source === latest) audio.suspend().catch(() => {})
    }
    latest = source

    gain.value = 0
    gain.linearRampToValueAtTime(1, audio.currentTime + FADE_IN_S)
    source.start(0, Math.random() * LOOP_S)

    let ending = Infinity
    function end(seconds: number) {
      // A stopped line also reports its end, which must not turn the stop into a fade.
      if (seconds >= ending) return
      ending = seconds
      const now = audio.currentTime
      const { value } = gain
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(value, now)
      gain.linearRampToValueAtTime(0, now + seconds)
      source.stop(now + seconds)
    }

    return { fade: () => end(FADE_OUT_S), stop: () => end(CUT_S) }
  }

  // Call this on a tap: a browser allows no sound before one.
  return () => {
    try {
      return start()
    } catch {
      return null
    }
  }
}

type Line = Pick<
  HTMLAudioElement,
  'playbackRate' | 'currentTime' | 'volume' | 'play' | 'pause' | 'addEventListener'
>

// The player plays and stops this like any other clip.
export function withTraffic(line: Line, startNoise: () => Voice | null) {
  let voice: Voice | null = null
  let lead: ReturnType<typeof setTimeout> | undefined

  function end() {
    voice?.fade()
    line.volume = 1
  }

  return {
    playbackRate: 1,
    currentTime: 0,
    async play() {
      line.playbackRate = this.playbackRate
      line.currentTime = this.currentTime
      voice = startNoise()
      if (!voice) return line.play()

      lead = setTimeout(() => {
        line.volume = LINE_VOLUME
        for (const event of ['pause', 'ended', 'error']) line.addEventListener(event, end, { once: true })
        // A refused play() reports no end.
        line.play().catch(end)
      }, LEAD_MS)
    },
    pause() {
      clearTimeout(lead)
      voice?.stop()
      line.pause()
      line.volume = 1
    },
  }
}
