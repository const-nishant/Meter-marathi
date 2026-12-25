import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RecorderError, startRecording } from './recorder'
import { MIN_HOLD_MS, createHoldRecorder } from './useRecorder'

vi.mock('./recorder', async (original) => ({
  ...(await original<typeof import('./recorder')>()),
  startRecording: vi.fn(),
}))

const sound = new Blob(['sound'])
let now: number
let stopMic: ReturnType<typeof vi.fn<() => void>>
let finish: (audio: Blob) => void
let allowMic: () => void
let onAudio: ReturnType<typeof vi.fn<(audio: Blob) => void>>

const settle = () => new Promise((resolve) => setTimeout(resolve))

function setup() {
  const recorder = createHoldRecorder(onAudio)
  const unsubscribe = recorder.subscribe(() => {})
  return { recorder, unsubscribe }
}

beforeEach(() => {
  now = 1000
  vi.spyOn(Date, 'now').mockImplementation(() => now)
  onAudio = vi.fn()
  const audio = new Promise<Blob>((resolve) => (finish = resolve))
  stopMic = vi.fn(() => finish(sound))
  vi.mocked(startRecording).mockReset().mockImplementation(
    () => new Promise((resolve) => (allowMic = () => resolve({ audio, stop: stopMic }))),
  )
})

describe('createHoldRecorder', () => {
  it('records while held and returns the audio on release', async () => {
    const { recorder } = setup()
    recorder.press()
    expect(recorder.getState().status).toBe('starting')
    allowMic()
    await settle()
    expect(recorder.getState().status).toBe('recording')

    now += MIN_HOLD_MS
    recorder.release()
    await settle()

    expect(onAudio).toHaveBeenCalledExactlyOnceWith(sound)
    expect(recorder.getState()).toEqual({ status: 'idle', error: null })
  })

  it('returns the audio when the time limit stops it while still held', async () => {
    const { recorder } = setup()
    recorder.press()
    allowMic()
    await settle()

    now += 25_000
    finish(sound)
    await settle()
    recorder.release()
    await settle()

    expect(onAudio).toHaveBeenCalledOnce()
    expect(recorder.getState().status).toBe('idle')
  })

  it('does not record when released before the microphone is ready', async () => {
    const { recorder } = setup()
    recorder.press()
    recorder.release()
    allowMic()
    await settle()

    expect(stopMic).toHaveBeenCalled()
    expect(onAudio).not.toHaveBeenCalled()
    expect(recorder.getState()).toEqual({ status: 'idle', error: 'too_short' })
  })

  it('ignores a quick tap', async () => {
    const { recorder } = setup()
    recorder.press()
    allowMic()
    await settle()
    now += MIN_HOLD_MS - 1
    recorder.release()
    await settle()

    expect(onAudio).not.toHaveBeenCalled()
    expect(recorder.getState().error).toBe('too_short')
  })

  it('opens the microphone once when pressed twice', async () => {
    const { recorder } = setup()
    recorder.press()
    recorder.press()

    expect(startRecording).toHaveBeenCalledOnce()
  })

  it('stops on a new press if the release was missed', async () => {
    const { recorder } = setup()
    recorder.press()
    allowMic()
    await settle()
    now += MIN_HOLD_MS
    recorder.press()
    await settle()

    expect(onAudio).toHaveBeenCalledOnce()
    expect(startRecording).toHaveBeenCalledOnce()
  })

  it('shows a refused microphone and clears it on the next press', async () => {
    vi.mocked(startRecording).mockRejectedValueOnce(new RecorderError('denied'))
    const { recorder } = setup()
    recorder.press()
    await settle()
    expect(recorder.getState()).toEqual({ status: 'idle', error: 'denied' })

    recorder.press()
    expect(recorder.getState()).toEqual({ status: 'starting', error: null })
  })

  it('stops and drops the audio when the button goes away', async () => {
    const { recorder, unsubscribe } = setup()
    recorder.press()
    allowMic()
    await settle()
    now += MIN_HOLD_MS
    unsubscribe()
    await settle()

    expect(stopMic).toHaveBeenCalled()
    expect(onAudio).not.toHaveBeenCalled()
  })
})
