import type { KeyboardEvent, PointerEvent } from 'react'
import type { RecorderReason } from '../lib/recorder'
import { useRecorder, type RecorderState } from '../lib/useRecorder'
import { htmlLang, t } from '../lib/i18n'
import './MicButton.css'

const statusText: Record<RecorderState['status'], string> = {
  idle: 'दबाकर रखें और बोलें',
  starting: 'माइक चालू हो रहा है…',
  recording: 'बोलिए… बोलकर बटन छोड़ दें',
}

export const errorText: Record<RecorderReason, string> = {
  unsupported: 'यह ब्राउज़र रिकॉर्ड नहीं कर सकता। Chrome में खोलें।',
  denied: 'माइक बंद है। ब्राउज़र की सेटिंग में माइक की अनुमति दें।',
  no_mic: 'माइक नहीं मिला।',
  too_short: 'बोलते समय बटन दबाकर रखें।',
  empty: 'आवाज़ नहीं आई। फिर से बोलें।',
  failed: 'रिकॉर्डिंग नहीं हो पाई। फिर से कोशिश करें।',
}

interface Props {
  onRecorded: (audio: Blob) => void
  disabled?: boolean
}

export function MicButton({ onRecorded, disabled = false }: Props) {
  const { status, error, press, release } = useRecorder(onRecorded)

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return
    // Keeps the recording going if the finger slides off the button.
    event.currentTarget.setPointerCapture(event.pointerId)
    press()
  }

  function onKey(event: KeyboardEvent) {
    if (event.key !== ' ' && event.key !== 'Enter') return
    event.preventDefault()
    if (event.type === 'keyup') release()
    else if (!event.repeat) press()
  }

  return (
    <div className="mic" lang={htmlLang()}>
      <button
        type="button"
        className="mic-button"
        data-status={status}
        aria-label={t(statusText.idle)}
        disabled={disabled}
        onPointerDown={onPointerDown}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={onKey}
        onKeyUp={onKey}
        onBlur={release}
        onContextMenu={(event) => event.preventDefault()}
      >
        <svg viewBox="0 0 24 24" width="48" height="48" fill="currentColor" aria-hidden="true">
          <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V22h2v-3.1a7 7 0 0 0 6-6.9h-2Z" />
        </svg>
      </button>
      <p className="mic-text" role="status">
        {t(error ? errorText[error] : statusText[status])}
      </p>
    </div>
  )
}
