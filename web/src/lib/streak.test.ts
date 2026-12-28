import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dayNumber } from './daily'
import { daysText, finishDay, readStreak } from './streak'

const blocked = () => {
  throw new DOMException('blocked', 'SecurityError')
}

let saved: string | null
beforeEach(() => {
  saved = null
  vi.stubGlobal('localStorage', {
    getItem: () => saved,
    setItem: (_key: string, value: string) => {
      saved = value
    },
  })
})
afterEach(() => vi.unstubAllGlobals())

const DAY = dayNumber(new Date(2026, 11, 30))

describe('days in a row', () => {
  it('starts at nothing', () => {
    expect(readStreak(DAY)).toEqual({ done: false, days: 0 })
  })

  it('counts a day once', () => {
    expect(finishDay(DAY)).toEqual({ done: true, days: 1 })
    expect(finishDay(DAY)).toEqual({ done: true, days: 1 })
    expect(readStreak(DAY)).toEqual({ done: true, days: 1 })
  })

  it('goes on the next day, also over the end of a year', () => {
    for (const date of [new Date(2026, 11, 30), new Date(2026, 11, 31)]) finishDay(dayNumber(date))
    const newYear = dayNumber(new Date(2027, 0, 1))

    expect(readStreak(newYear)).toEqual({ done: false, days: 2 })
    expect(finishDay(newYear)).toEqual({ done: true, days: 3 })
  })

  it('starts again after a missed day', () => {
    finishDay(DAY)
    finishDay(DAY + 1)

    expect(readStreak(DAY + 3)).toEqual({ done: false, days: 0 })
    expect(finishDay(DAY + 3)).toEqual({ done: true, days: 1 })
  })

  it('starts again when the saved day is in the future', () => {
    finishDay(DAY + 40)

    expect(readStreak(DAY)).toEqual({ done: false, days: 0 })
    expect(finishDay(DAY)).toEqual({ done: true, days: 1 })
  })

  it('saves a day and a count, nothing else', () => {
    finishDay(DAY)

    expect(JSON.parse(saved!)).toEqual({ day: DAY, count: 1 })
  })

  it.each([
    'not json',
    'null',
    '7',
    '[]',
    `{"day":${DAY}}`,
    `{"day":${DAY},"count":"4"}`,
    `{"day":${DAY},"count":-2}`,
    `{"day":${DAY},"count":1.5}`,
    `{"day":${DAY},"count":null}`,
    `{"day":"${DAY}","count":4}`,
  ])('starts again when the saved value is %s', (value) => {
    saved = value

    expect(readStreak(DAY)).toEqual({ done: false, days: 0 })
    expect(finishDay(DAY)).toEqual({ done: true, days: 1 })
  })

  it.each([
    ['there is no storage', undefined],
    ['storage is blocked', { getItem: blocked, setItem: blocked }],
    ['storage is full', { getItem: () => null, setItem: blocked }],
  ])('still counts today when %s', (_name, storage) => {
    vi.stubGlobal('localStorage', storage)

    expect(readStreak(DAY)).toEqual({ done: false, days: 0 })
    expect(finishDay(DAY)).toEqual({ done: true, days: 1 })
  })
})

describe('daysText', () => {
  it('speaks of a row only from the second day', () => {
    expect(daysText(1)).toBe('1 दिन पूरा।')
    expect(daysText(2)).toBe('लगातार 2 दिन पूरे।')
  })
})
