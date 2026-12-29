import { describe, expect, it } from 'vitest'
import { drillPages, lessons } from './lessons'

const files = Object.keys(import.meta.glob('../../../lessons/*.json'))
const fileIds = files.map((path) => path.match(/([^/]+)\.json$/)?.[1])

describe('lessons', () => {
  it('has every file in the lessons folder, starting with the destination', () => {
    const ids = lessons.map(({ lesson }) => lesson.id)

    expect([...ids].sort()).toEqual([...fileIds].sort())
    expect(ids[0]).toBe('destination')
  })

  it('lists bargaining before the surprise question', () => {
    const ids = lessons.map(({ lesson }) => lesson.id)

    expect(ids.slice(-2)).toEqual(['bargaining', 'surprise'])
  })

  it.each(lessons)('has a Hindi label for $lesson.id', ({ lesson, label }) => {
    expect(label).toMatch(/[\u0900-\u097F]/)
    expect(label).not.toBe(lesson.title)
  })
})

describe('drillPages', () => {
  it('opens the destination lesson at /drill/', () => {
    const page = drillPages().find(({ params }) => params.lesson === undefined)

    expect(page?.props.lesson.id).toBe('destination')
  })

  it('leads from each lesson to the one after it', () => {
    const nextLinks = drillPages().map(({ props }) => props.next?.href)
    const links = lessons.map(({ href }) => href)

    expect(nextLinks).toEqual([links[1], ...links.slice(1), undefined])
  })

  it('has a page behind each link', () => {
    for (const { lesson, href } of lessons) {
      const page = drillPages().find(({ params }) => `/drill/${params.lesson}/` === href)

      expect(page?.props.lesson).toBe(lesson)
    }
  })
})
