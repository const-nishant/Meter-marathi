import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { playClips } from './clips'

const button = (src: string) =>
  Object.assign(new EventTarget(), { hidden: false, dataset: { audio: src } })
const tap = (target: EventTarget) => target.dispatchEvent(new Event('click'))

const setUp = (play = vi.fn(() => Promise.resolve())) => {
  const audio = Object.assign(new EventTarget(), { src: '', play })
  const buttons = [button('/a.mp3'), button('/b.mp3')]
  playClips(
    buttons as unknown as HTMLButtonElement[],
    audio as unknown as HTMLAudioElement,
  )
  return { audio, buttons }
}

beforeEach(() => vi.stubGlobal('navigator', { onLine: true }))
afterEach(() => vi.unstubAllGlobals())

describe('playClips', () => {
  it('plays every clip on the same player, so two never sound together', () => {
    const { audio, buttons } = setUp()

    expect(audio.play).not.toHaveBeenCalled()
    for (const [i, src] of ['/a.mp3', '/b.mp3'].entries()) {
      tap(buttons[i])
      expect(audio.src).toBe(src)
      expect(audio.play).toHaveBeenCalledTimes(i + 1)
    }
  })

  it('hides only the button of a missing clip', () => {
    const { audio, buttons } = setUp()
    tap(buttons[0])
    tap(buttons[1])
    audio.dispatchEvent(new Event('error'))

    expect(buttons.map(({ hidden }) => hidden)).toEqual([false, true])
  })

  it('keeps the button when the phone is offline, so the driver can try later', () => {
    vi.stubGlobal('navigator', { onLine: false })
    const { audio, buttons } = setUp()
    tap(buttons[0])
    audio.dispatchEvent(new Event('error'))

    expect(buttons[0].hidden).toBe(false)
  })

  it('ignores a refused play', async () => {
    const { buttons } = setUp(vi.fn(() => Promise.reject(new DOMException('', 'NotAllowedError'))))

    expect(() => tap(buttons[0])).not.toThrow()
    await Promise.resolve()
  })
})
