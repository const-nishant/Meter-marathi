import { expect, it } from 'vitest'
import { turnErrorText } from '../components/Drill'
import { sayErrorText } from '../components/Say'
import { readErrorText } from './read'

it.each([
  ['the drill', turnErrorText],
  ['the say screen', sayErrorText],
  ['the sign reader', readErrorText],
])('tells the driver on %s when the day is used up', (_where, text) => {
  expect(text('daily_limit')).toBe('आज की सीमा पूरी हो गई है। सुबह 5:30 के बाद फिर से कोशिश करें।')
})
