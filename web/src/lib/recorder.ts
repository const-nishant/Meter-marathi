export const MAX_RECORDING_MS = 25_000
const BITS_PER_SECOND = 64_000
const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4']

export type RecorderReason = 'unsupported' | 'denied' | 'no_mic' | 'too_short' | 'empty' | 'failed'

export class RecorderError extends Error {
  readonly reason: RecorderReason

  constructor(reason: RecorderReason) {
    super(`Recording ${reason}`)
    this.reason = reason
  }
}

export interface Recording {
  audio: Promise<Blob>
  stop: () => void
}

export async function startRecording(): Promise<Recording> {
  if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') {
    throw new RecorderError('unsupported')
  }

  const stream = await openMicrophone()
  const release = () => stream.getTracks().forEach((track) => track.stop())

  try {
    const recorder = new MediaRecorder(stream, {
      mimeType: MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type)),
      audioBitsPerSecond: BITS_PER_SECOND,
    })
    const audio = collect(recorder).finally(release)
    recorder.start()

    const stop = () => {
      clearTimeout(timer)
      if (recorder.state !== 'inactive') recorder.stop()
    }
    const timer = setTimeout(stop, MAX_RECORDING_MS)

    return { audio, stop }
  } catch {
    release()
    throw new RecorderError('failed')
  }
}

async function openMicrophone(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch (error) {
    const name = error instanceof Error ? error.name : ''
    if (name === 'NotAllowedError') throw new RecorderError('denied')
    if (name === 'NotFoundError') throw new RecorderError('no_mic')
    throw new RecorderError('failed')
  }
}

function collect(recorder: MediaRecorder): Promise<Blob> {
  const chunks: Blob[] = []

  return new Promise((resolve, reject) => {
    recorder.addEventListener('dataavailable', (event) => chunks.push(event.data))
    recorder.addEventListener('error', () => reject(new RecorderError('failed')))
    recorder.addEventListener('stop', () => {
      const audio = new Blob(chunks, { type: recorder.mimeType.split(';')[0] })
      if (audio.size > 0) resolve(audio)
      else reject(new RecorderError('empty'))
    })
  })
}
