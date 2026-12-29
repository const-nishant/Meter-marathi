import { sendRead } from './api'
import { t } from './i18n'
import { DAY_USED_UP } from './errors'

const MAX_SIDE = 1600

export function shrunk(width: number, height: number) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

// A phone photo is several MB. A smaller one uploads faster and reads just as well.
export async function shrinkPhoto(photo: File): Promise<Blob> {
  try {
    const image = await createImageBitmap(photo)
    const canvas = document.createElement('canvas')
    Object.assign(canvas, shrunk(image.width, image.height))
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    image.close()
    const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85))
    return small ?? photo
  } catch {
    // The server still checks the size and type of what arrives.
    return photo
  }
}

export const sendPhoto = sendRead

const errors: Record<string, string> = {
  no_text: 'फ़ोटो में मराठी लिखा नहीं मिला। पास से, सीधी फ़ोटो लें।',
  too_large: 'फ़ोटो बहुत बड़ी है। दूसरी फ़ोटो लें।',
  bad_request: 'यह फ़ोटो नहीं पढ़ी जा सकती। दूसरी फ़ोटो लें।',
  daily_limit: DAY_USED_UP,
  rate_limited: 'बहुत जल्दी-जल्दी कोशिश हुई। एक मिनट रुकें।',
  network: 'इंटरनेट नहीं चल रहा। फिर से कोशिश करें।',
  timeout: 'बहुत समय लगा। फिर से कोशिश करें।',
  read_failed: 'फ़ोटो पढ़ी नहीं जा सकी। फिर से कोशिश करें।',
}

export function readErrorText(code: string) {
  return t(errors[code] ?? 'कुछ गड़बड़ हुई। फिर से कोशिश करें।')
}
