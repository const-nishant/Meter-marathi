import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dailyLines, dayNumber, pickDaily } from '../lib/daily'
import { lessons } from '../lib/lessons'
import { Daily } from './Daily'

const all = lessons.map(({ lesson }) => lesson)
const TODAY = new Date(2026, 11, 27, 9)
const day = dayNumber(TODAY)
const { lessonId, turn } = pickDaily(dailyLines(all), day)

const daily = (storage: Record<string, string> = {}, lessons = all) => {
  vi.stubGlobal('localStorage', { getItem: (key: string) => storage[key] ?? null })
  return renderToStaticMarkup(<Daily lessons={lessons} />)
}
const saved = (day: number, count: number) => ({ daily: JSON.stringify({ day, count }) })

beforeEach(() => {
  vi.useFakeTimers({ now: TODAY })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Daily', () => {
  it('asks the line of the day', () => {
    const html = daily()

    expect(html).toContain(turn.line)
    expect(html).toContain('▶ सुनें')
    expect(html).toContain('class="mic-button"')
    expect(html).toContain('आज का सवाल बाकी है।')
    expect(html).toContain('href="/"')
  })

  it('has another line the next day', () => {
    vi.setSystemTime(new Date(2026, 11, 28))

    expect(daily()).toContain(pickDaily(dailyLines(all), day + 1).turn.line)
  })

  it('keeps to the level the driver chose', () => {
    expect(daily()).toContain(turn.hintHi)
    expect(daily({ level: 'confident' })).not.toContain(turn.hintHi)
  })

  it('shows the days in a row before today is done', () => {
    expect(daily(saved(day - 1, 3))).toContain('लगातार 3 दिन पूरे।')
    expect(daily(saved(day - 2, 3))).not.toContain('लगातार')
  })

  it('does not ask again when today is done', () => {
    const html = daily(saved(day, 4))

    expect(html).toContain('आज का सवाल हो गया')
    expect(html).toContain('लगातार 4 दिन पूरे।')
    expect(html).toContain(`href="/drill/${lessonId}/"`)
    expect(html).toContain('href="/"')
    expect(html).not.toContain('mic-button')
  })

  it('stays done when a lesson is added or removed on the same day', () => {
    const html = daily(saved(day, 4), all.slice(1))

    expect(html).toContain('लगातार 4 दिन पूरे।')
    expect(html).not.toContain('mic-button')
  })
})
