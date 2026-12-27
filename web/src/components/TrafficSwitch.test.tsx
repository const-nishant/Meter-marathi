import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import lesson from '../../../lessons/destination.json'
import { LEAD_MS, withTraffic } from '../lib/traffic'
import { Drill, createPlayer } from './Drill'
import { Passenger } from './Passenger'
import { TrafficSwitch } from './TrafficSwitch'

const LABEL = 'ट्रैफ़िक का शोर'

describe('TrafficSwitch', () => {
  it('says whether it is on', () => {
    const show = (on: boolean) =>
      renderToStaticMarkup(<TrafficSwitch on={on} onChange={() => {}} />)

    expect(show(false)).toMatch(new RegExp(`role="switch" aria-checked="false"[^>]*>${LABEL}`))
    expect(show(true)).toMatch(new RegExp(`role="switch" aria-checked="true"[^>]*>${LABEL}`))
  })

  it('is off at first, right after the listen buttons', () => {
    const html = renderToStaticMarkup(<Drill lesson={lesson} />)
    const at = html.indexOf('role="switch" aria-checked="false"')

    expect(at).toBeGreaterThan(html.indexOf('धीरे सुनें'))
    expect(at).toBeLessThan(html.indexOf('drill-hint'))
  })

  it('is not there when the line has no audio', () => {
    const show = (available: boolean) =>
      renderToStaticMarkup(
        <Passenger
          turn={lesson.turns[0]}
          level="beginner"
          mood={null}
          answered={false}
          audio={{ available, play: () => {}, element: { current: null } }}
        >
          <TrafficSwitch on={false} onChange={() => {}} />
        </Passenger>,
      )

    expect(show(true)).toContain(LABEL)
    expect(show(false)).not.toContain(LABEL)
  })
})

describe('the player with traffic', () => {
  const clip = () =>
    Object.assign(new EventTarget(), {
      playbackRate: 1,
      currentTime: 0,
      volume: 1,
      play: vi.fn(async () => {}),
      pause: vi.fn(),
    })

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('stops the noise whenever it stops the passenger', () => {
    const voice = { fade: vi.fn(), stop: vi.fn() }
    const player = createPlayer()

    player.play(withTraffic(clip(), () => voice), 1.25)
    player.stop()
    expect(voice.stop).toHaveBeenCalledTimes(1)
  })

  it('never lets the noise run under the correction', () => {
    const voice = { fade: vi.fn(), stop: vi.fn() }
    const passenger = clip()
    const correction = clip()
    const player = createPlayer()

    player.play(withTraffic(passenger, () => voice))
    correction.play.mockImplementation(async () => {
      expect(voice.stop).toHaveBeenCalled()
    })
    player.play(correction)
    vi.advanceTimersByTime(LEAD_MS * 2)
    expect(correction.play).toHaveBeenCalledTimes(1)
    expect(passenger.play).not.toHaveBeenCalled()
  })
})
