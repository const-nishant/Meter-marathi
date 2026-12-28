import { afterEach, describe, expect, it, vi } from 'vitest'
import { dailyLines, dayNumber, pickDaily, whenShown } from './daily'
import { lessons } from './lessons'

const lines = dailyLines(lessons.map(({ lesson }) => lesson))
const key = ({ lessonId, turn }: (typeof lines)[number]) => `${lessonId}/${turn.id}`

describe('dayNumber', () => {
  it('is the same from midnight to midnight', () => {
    const day = dayNumber(new Date(2026, 11, 27))

    expect(dayNumber(new Date(2026, 11, 27, 23, 59, 59, 999))).toBe(day)
    expect(dayNumber(new Date(2026, 11, 28))).toBe(day + 1)
  })

  it.each([
    ['the end of a month', new Date(2026, 3, 30, 23, 59), new Date(2026, 4, 1, 0, 1)],
    ['the end of a year', new Date(2026, 11, 31, 23, 59), new Date(2027, 0, 1, 0, 1)],
    ['a leap day', new Date(2028, 1, 29, 12), new Date(2028, 2, 1, 1)],
  ])('goes up by one at %s', (_name, before, after) => {
    expect(dayNumber(after)).toBe(dayNumber(before) + 1)
  })

  it('never skips or repeats a day', () => {
    const days = Array.from({ length: 800 }, (_, i) => dayNumber(new Date(2026, 0, 1 + i, i % 24)))

    expect(days).toEqual(days.map((_, i) => days[0] + i))
  })
})

describe('the line of the day', () => {
  const from = (day: number, count: number) =>
    Array.from({ length: count }, (_, i) => pickDaily(lines, day + i))

  it('uses every line once before any comes back', () => {
    const all = lessons.flatMap(({ lesson }) => lesson.turns.map(({ id }) => `${lesson.id}/${id}`))

    for (const start of [0, 20814, 20820]) {
      expect(from(start, all.length).map(key).sort()).toEqual([...all].sort())
    }
  })

  it('takes the lessons in turn, so the topic changes from day to day', () => {
    const ids = lessons.map(({ lesson }) => lesson.id)

    expect(lines.slice(0, ids.length).map(({ lessonId }) => lessonId)).toEqual(ids)
  })
})

describe('whenShown', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('runs at once and each time the page comes back, until it is stopped', () => {
    const page = new EventTarget()
    const doc = Object.assign(new EventTarget(), { hidden: false })
    vi.stubGlobal('window', page)
    vi.stubGlobal('document', doc)
    const run = vi.fn()

    const stop = whenShown(run)
    expect(run).toHaveBeenCalledTimes(1)
    page.dispatchEvent(new Event('pageshow'))
    expect(run).toHaveBeenCalledTimes(2)
    doc.hidden = true
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(run).toHaveBeenCalledTimes(2)
    doc.hidden = false
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(run).toHaveBeenCalledTimes(3)

    stop()
    page.dispatchEvent(new Event('pageshow'))
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(run).toHaveBeenCalledTimes(3)
  })
})
