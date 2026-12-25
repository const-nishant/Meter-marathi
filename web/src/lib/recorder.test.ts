import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_RECORDING_MS, startRecording } from './recorder'

let supported: string[]
let recorder: FakeRecorder
let stopTrack: ReturnType<typeof vi.fn>
let getUserMedia: ReturnType<typeof vi.fn>

class FakeRecorder extends EventTarget {
  static isTypeSupported = (type: string) => supported.includes(type)
  state = 'inactive'
  chunk = new Blob(['sound'])
  mimeType: string

  constructor(
    _stream: unknown,
    readonly options: MediaRecorderOptions,
  ) {
    super()
    this.mimeType = options.mimeType ?? ''
    recorder = this
  }

  start() {
    this.state = 'recording'
  }

  stop() {
    this.state = 'inactive'
    this.dispatchEvent(Object.assign(new Event('dataavailable'), { data: this.chunk }))
    this.dispatchEvent(new Event('stop'))
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  supported = ['audio/webm;codecs=opus', 'audio/mp4']
  stopTrack = vi.fn()
  getUserMedia = vi.fn(async () => ({ getTracks: () => [{ stop: stopTrack }] }))
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
  vi.stubGlobal('MediaRecorder', FakeRecorder)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('startRecording', () => {
  it('returns the audio and releases the microphone when stopped', async () => {
    const recording = await startRecording()
    recording.stop()

    const audio = await recording.audio
    expect(await audio.text()).toBe('sound')
    expect(audio.type).toBe('audio/webm')
    expect(stopTrack).toHaveBeenCalledOnce()
  })

  it('records MP4 where WebM is not supported', async () => {
    supported = ['audio/mp4']

    const recording = await startRecording()
    recording.stop()

    expect((await recording.audio).type).toBe('audio/mp4')
  })

  it('stops by itself before the 30 second limit', async () => {
    const recording = await startRecording()

    vi.advanceTimersByTime(MAX_RECORDING_MS - 1)
    expect(recorder.state).toBe('recording')
    vi.advanceTimersByTime(1)

    expect(recorder.state).toBe('inactive')
    expect((await recording.audio).size).toBeGreaterThan(0)
    expect(MAX_RECORDING_MS).toBeLessThan(30_000)
  })

  it('keeps the longest recording under the 1 MB upload limit', async () => {
    await startRecording()

    const bytes = (recorder.options.audioBitsPerSecond! / 8) * (MAX_RECORDING_MS / 1000)
    expect(bytes).toBeLessThan(1024 * 1024 * 0.5)
  })

  it('ignores a second stop', async () => {
    const recording = await startRecording()
    const stop = vi.spyOn(recorder, 'stop')
    recording.stop()
    recording.stop()

    await recording.audio
    expect(stop).toHaveBeenCalledOnce()
    expect(stopTrack).toHaveBeenCalledOnce()
  })

  it('reports an empty recording', async () => {
    const recording = await startRecording()
    recorder.chunk = new Blob([])
    recording.stop()

    await expect(recording.audio).rejects.toMatchObject({ reason: 'empty' })
    expect(stopTrack).toHaveBeenCalledOnce()
  })

  it('releases the microphone when recording breaks', async () => {
    const recording = await startRecording()
    recorder.dispatchEvent(new Event('error'))

    await expect(recording.audio).rejects.toMatchObject({ reason: 'failed' })
    expect(stopTrack).toHaveBeenCalledOnce()
  })

  it.each([
    ['NotAllowedError', 'denied'],
    ['NotFoundError', 'no_mic'],
    ['NotReadableError', 'failed'],
  ])('reports %s as %s', async (name, reason) => {
    getUserMedia.mockRejectedValue(new DOMException('no', name))

    await expect(startRecording()).rejects.toMatchObject({ reason })
  })

  it('releases the microphone when the recorder cannot start', async () => {
    vi.spyOn(FakeRecorder.prototype, 'start').mockImplementationOnce(() => {
      throw new DOMException('no', 'NotSupportedError')
    })

    await expect(startRecording()).rejects.toMatchObject({ reason: 'failed' })
    expect(stopTrack).toHaveBeenCalledOnce()
  })

  it('reports a browser that cannot record', async () => {
    vi.stubGlobal('navigator', {})

    await expect(startRecording()).rejects.toMatchObject({ reason: 'unsupported' })
  })
})
