// The languages a driver can learn Marathi from. The app explains in the chosen one.
export const languages = {
  hi: { name: 'हिंदी', english: 'Hindi', script: 'Devanagari' },
  bn: { name: 'বাংলা', english: 'Bengali', script: 'Bengali' },
  ta: { name: 'தமிழ்', english: 'Tamil', script: 'Tamil' },
  te: { name: 'తెలుగు', english: 'Telugu', script: 'Telugu' },
  kn: { name: 'ಕನ್ನಡ', english: 'Kannada', script: 'Kannada' },
  ml: { name: 'മലയാളം', english: 'Malayalam', script: 'Malayalam' },
  gu: { name: 'ગુજરાતી', english: 'Gujarati', script: 'Gujarati' },
  pa: { name: 'ਪੰਜਾਬੀ', english: 'Punjabi', script: 'Gurmukhi' },
  od: { name: 'ଓଡ଼ିଆ', english: 'Odia', script: 'Oriya' },
} as const

export type Lang = keyof typeof languages

export const isLang = (value: unknown): value is Lang =>
  typeof value === 'string' && Object.hasOwn(languages, value)
