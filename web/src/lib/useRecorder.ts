import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { RecorderError, startRecording, type RecorderReason, type Recording } from './recorder'

export const MIN_HOLD_MS = 400

export interface RecorderState {
  status: 'idle' | 'starting' | 'recording'
  error: RecorderReason | null
}

const IDLE: RecorderState = { status: 'idle', error: null }

export function createHoldRecorder(onAudio: (audio: Blob) => void) {
  const listeners = new Set<() => void>()
  let state = IDLE
  let held = false
  let recording: Recording | null = null

  function setState(next: RecorderState) {
    state = next
    listeners.forEach((listener) => listener())
  }

  function release() {
    held = false
    recording?.stop()
  }

  async function press() {
    // A second press while recording means the release never reached us.
    if (state.status === 'recording') return release()
    held = true
    if (state.status === 'starting') return

    setState({ status: 'starting', error: null })
    let error: RecorderReason | null = null
    try {
      recording = await startRecording()
      const startedAt = Date.now()
      // The first press opens the permission prompt, so the finger may be gone by now.
      if (held) setState({ status: 'recording', error: null })
      else recording.stop()

      const audio = await recording.audio
      if (Date.now() - startedAt < MIN_HOLD_MS) throw new RecorderError('too_short')
      if (listeners.size > 0) onAudio(audio)
    } catch (cause) {
      error = cause instanceof RecorderError ? cause.reason : 'failed'
    } finally {
      recording = null
      held = false
      setState({ status: 'idle', error })
    }
  }

  function subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) release()
    }
  }

  return { press, release, subscribe, getState: () => state }
}

export function useRecorder(onAudio: (audio: Blob) => void) {
  const latest = useRef(onAudio)
  useEffect(() => {
    latest.current = onAudio
  })

  const [recorder] = useState(() => createHoldRecorder((audio) => latest.current(audio)))
  const state = useSyncExternalStore(recorder.subscribe, recorder.getState, () => IDLE)

  return { ...state, press: recorder.press, release: recorder.release }
}
