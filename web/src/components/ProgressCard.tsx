import { useEffect, useRef, useState } from 'react'
import type { Lesson } from '../../../shared/types'
import { cardLines, cardStats } from '../lib/card'
import { dayNumber } from '../lib/daily'
import { readProgress } from '../lib/progress'
import { readStreak } from '../lib/streak'
import { t } from '../lib/i18n'
import './Extras.css'

const SIZE = 1080

function draw(canvas: HTMLCanvasElement, [title, ...lines]: string[]) {
  const context = canvas.getContext('2d')!
  context.fillStyle = '#f7b500'
  context.fillRect(0, 0, SIZE, SIZE)
  context.fillStyle = '#1a1a1a'
  context.textAlign = 'center'
  context.font = "bold 110px system-ui, 'Noto Sans Devanagari', sans-serif"
  context.fillText(title, SIZE / 2, 260)
  context.font = "64px system-ui, 'Noto Sans Devanagari', sans-serif"
  lines.forEach((line, i) => context.fillText(line, SIZE / 2, 470 + i * 130))
  context.font = "bold 56px system-ui, 'Noto Sans Devanagari', sans-serif"
  context.fillText(t('मीटर मराठी'), SIZE / 2, 990)
}

// The picture is made on the phone. It holds counts only, never a name.
export function ProgressCard({ lessons }: { lessons: Lesson[] }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [lines] = useState(() =>
    cardLines(cardStats(readProgress(), lessons, readStreak(dayNumber()).days)),
  )

  useEffect(() => draw(canvas.current!, lines), [])

  async function share() {
    const blob = await new Promise<Blob | null>((done) => canvas.current!.toBlob(done, 'image/png'))
    if (!blob) return
    const file = new File([blob], 'meter-marathi.png', { type: 'image/png' })

    if (navigator.canShare?.({ files: [file] })) {
      // Closing the share sheet rejects, and needs no message.
      await navigator.share({ files: [file] }).catch(() => {})
      return
    }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = file.name
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return (
    <>
      <canvas
        ref={canvas}
        className="card"
        width={SIZE}
        height={SIZE}
        role="img"
        aria-label={lines.join('। ')}
      />
      <button type="button" className="big main" onClick={share}>
        {t('परिवार को भेजें')}
      </button>
    </>
  )
}
