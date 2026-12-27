import type { Lesson } from '../shared/types'

const TTS_URL = 'https://api.sarvam.ai/text-to-speech'

export interface Files {
  exists: (path: string) => boolean
  write: (path: string, bytes: Uint8Array) => void
}

// Paths are the lessons' own `audio` values. Files already there are left alone.
export async function makePassengerAudio(
  lessons: Lesson[],
  apiKey: string,
  speaker: string,
  files: Files,
) {
  const made: string[] = []
  const failed: string[] = []

  // One at a time, to stay inside the rate limit.
  for (const { line, audio } of lessons.flatMap((lesson) => lesson.turns)) {
    if (files.exists(audio)) continue
    const res = await fetch(TTS_URL, {
      method: 'POST',
      headers: { 'api-subscription-key': apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({
        text: line,
        model: 'bulbul:v4-flash',
        language_code: 'mr-IN',
        speaker,
        output_audio_codec: 'mp3',
      }),
    })
    const base64 = res.ok ? ((await res.json()) as { audios?: string[] }).audios?.[0] : undefined
    if (!base64) {
      failed.push(`${audio} (${res.status})`)
      continue
    }
    files.write(audio, Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)))
    made.push(audio)
  }

  return { made, failed }
}
