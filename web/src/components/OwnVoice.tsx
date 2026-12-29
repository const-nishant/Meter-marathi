import { useEffect, useState } from 'react'
import { useAudio, type Player } from './Drill'
import './Extras.css'

// The model reply's clip sits next to the passenger's clip for the same line.
export const replyAudio = (lineAudio: string) => lineAudio.replace(/\.mp3$/, '-reply.mp3')

interface Props {
  recording: Blob
  model: string | null
  player: Player
}

// The recording stays in memory, and is let go with the reply it belongs to.
export function OwnVoice({ recording, model, player }: Props) {
  const [url] = useState(() => URL.createObjectURL(recording))
  const mine = useAudio(url, player)
  const right = useAudio(model, player)

  useEffect(() => () => URL.revokeObjectURL(url), [])

  return (
    <p className="own-voice">
      <button type="button" onClick={() => mine.play()}>
        ▶ अपनी आवाज़ सुनें
      </button>
      {right.available && (
        <button type="button" onClick={() => right.play()}>
          ▶ सही वाक्य सुनें
        </button>
      )}
    </p>
  )
}
