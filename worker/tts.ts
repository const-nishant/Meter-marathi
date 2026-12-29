const TTS_URL = 'https://api.sarvam.ai/text-to-speech'
// The drill gives up after 30 s, and listening and judging can already take 18 s.
const TIMEOUT_MS = 5_000

const HINDI = { language_code: 'hi-IN', speaker: 'aparna_hi_customer' }
const MARATHI = { language_code: 'mr-IN', speaker: 'ishita_mr_conversational' }

export const speakHindi = (text: string, apiKey: string, timeoutMs = TIMEOUT_MS) =>
  speak(text, HINDI, apiKey, timeoutMs)

export const speakMarathi = (text: string, apiKey: string, timeoutMs = TIMEOUT_MS) =>
  speak(text, MARATHI, apiKey, timeoutMs)

// The audio is a nice extra: any failure gives null and the driver still gets the text.
async function speak(
  text: string,
  voice: typeof HINDI,
  apiKey: string,
  timeoutMs: number,
): Promise<string | null> {
  try {
    const res = await fetch(TTS_URL, {
      method: 'POST',
      headers: { 'api-subscription-key': apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({
        text,
        model: 'bulbul:v4-flash',
        ...voice,
        output_audio_codec: 'mp3',
      }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    const { audios } = (await res.json()) as { audios?: string[] }
    if (res.ok && audios?.[0]) return `data:audio/mpeg;base64,${audios[0]}`
    console.error('speech failed', res.status)
  } catch (error) {
    console.error('speech failed', error instanceof Error ? error.name : 'unknown')
  }
  return null
}
