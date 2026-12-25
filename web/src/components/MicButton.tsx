import { useEffect, useRef, useState } from 'react'
import {
  RecorderError,
  startRecording,
  type RecorderReason,
  type Recording,
} from '../lib/recorder'
import './MicButton.css'

type Status = 'idle' | 'starting' | 'recording'

const statusText: Record<Status, string> = {
  idle: 'बोलने के लिए दबाएँ',
  starting: 'माइक चालू हो रहा है…',
  recording: 'बोलिए… रोकने के लिए दबाएँ',
}

export const errorText: Record<RecorderReason, string> = {
  unsupported: 'यह ब्राउज़र रिकॉर्ड नहीं कर सकता। Chrome में खोलें।',
  denied: 'माइक बंद है। ब्राउज़र की सेटिंग में माइक की अनुमति दें।',
  no_mic: 'माइक नहीं मिला।',
  empty: 'आवाज़ नहीं आई। फिर से बोलें।',
  failed: 'रिकॉर्डिंग नहीं हो पाई। फिर से कोशिश करें।',
}

interface Props {
  onRecorded: (audio: Blob) => void
  disabled?: boolean
}

export function MicButton({ onRecorded, disabled = false }: Props) {
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<RecorderReason | null>(null)
  const recording = useRef<Recording | null>(null)
  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      recording.current?.stop()
    }
  }, [])

  async function record() {
    setError(null)
    setStatus('starting')
    try {
      const current = await startRecording()
      recording.current = current
      if (mounted.current) setStatus('recording')
      else current.stop()

      const audio = await current.audio
      if (mounted.current) onRecorded(audio)
    } catch (cause) {
      setError(cause instanceof RecorderError ? cause.reason : 'failed')
    } finally {
      recording.current = null
      setStatus('idle')
    }
  }

  const text = error ? errorText[error] : statusText[status]

  return (
    <div className="mic" lang="hi">
      <button
        type="button"
        className="mic-button"
        data-status={status}
        aria-label={statusText[status]}
        disabled={disabled || status === 'starting'}
        onClick={() => (status === 'recording' ? recording.current?.stop() : record())}
      >
        <svg viewBox="0 0 24 24" width="48" height="48" fill="currentColor" aria-hidden="true">
          {status === 'recording' ? (
            <rect x="6" y="6" width="12" height="12" rx="2" />
          ) : (
            <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V22h2v-3.1a7 7 0 0 0 6-6.9h-2Z" />
          )}
        </svg>
      </button>
      <p className="mic-text" role="status">
        {text}
      </p>
    </div>
  )
}
