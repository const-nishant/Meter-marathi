import { useState } from 'react'
import { TurnError, sendReport, type Report } from '../lib/api'
import { getDeviceId } from '../lib/device'

export const REPORT_LABEL = 'यह जाँच गलत थी'

export function reportErrorText(code: string) {
  return code === 'rate_limited'
    ? 'अभी नहीं भेज पाए। एक मिनट रुककर बटन फिर से दबाएँ।'
    : 'यह हम तक नहीं पहुँचा। बटन फिर से दबाएँ।'
}

export function ReportButton(report: Omit<Report, 'deviceId'>) {
  const [deviceId] = useState(getDeviceId)
  const [status, setStatus] = useState<'ready' | 'sending' | 'sent'>('ready')
  const [error, setError] = useState<string | null>(null)

  if (!deviceId) return null

  async function send(deviceId: string) {
    if (status === 'sending') return
    setStatus('sending')
    setError(null)
    try {
      await sendReport({ ...report, deviceId })
      setStatus('sent')
    } catch (cause) {
      setStatus('ready')
      setError(cause instanceof TurnError ? cause.code : 'unknown')
    }
  }

  return (
    // Its own status, so a screen reader hears the outcome and not the whole card again.
    <div className="drill-report" role="status">
      {error && <p>{reportErrorText(error)}</p>}
      {status === 'sent' ? (
        <p>धन्यवाद! आपकी बात हम तक पहुँच गई।</p>
      ) : (
        // Not disabled while sending: that would drop the keyboard focus.
        <button type="button" aria-disabled={status === 'sending'} onClick={() => send(deviceId)}>
          {status === 'sending' ? 'भेज रहे हैं…' : REPORT_LABEL}
        </button>
      )}
    </div>
  )
}
