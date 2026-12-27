import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import lesson from '../../../lessons/destination.json'
import { Drill, ReplyCard, createPlayer, playFromStart, turnErrorText } from './Drill'

const clip = () => ({ playbackRate: 1, currentTime: 0, play: vi.fn(async () => {}), pause: vi.fn() })

const card = (feedbackAudio: string | null) =>
  renderToStaticMarkup(
    <ReplyCard
      step="retry"
      reply={{
        transcript: 'हो',
        verdict: 'retry',
        feedbackHi: 'बैठने को भी कहें।',
        sayThis: 'हो, बसा.',
        feedbackAudio,
      }}
      player={createPlayer()}
    />,
  )

describe('Drill', () => {
  it('starts at the first line with the mic ready', () => {
    const html = renderToStaticMarkup(<Drill lesson={lesson} />)

    expect(html).toContain(lesson.turns[0].line)
    expect(html).not.toContain(lesson.turns[1].line)
    expect(html).toContain(`1 / ${lesson.turns.length}`)
    expect(html).toContain('class="mic-button"')
    expect(html).not.toContain('disabled')
  })

  it('offers a slow replay next to the normal one', () => {
    const html = renderToStaticMarkup(<Drill lesson={lesson} />)

    expect(html).toContain('▶ सुनें')
    expect(html).toContain('धीरे सुनें')
  })

  it('replays from the start at the chosen speed', () => {
    const play = vi.fn(async () => {})
    const audio = { playbackRate: 1, currentTime: 2, play }

    playFromStart(audio, 0.7)
    expect(audio).toMatchObject({ playbackRate: 0.7, currentTime: 0 })

    audio.currentTime = 2
    playFromStart(audio, 1)
    expect(audio).toMatchObject({ playbackRate: 1, currentTime: 0 })
    expect(play).toHaveBeenCalledTimes(2)
  })

  it('never plays the passenger and the correction together', () => {
    const player = createPlayer()
    const passenger = clip()
    const correction = clip()

    player.play(passenger)
    player.play(correction)
    expect(passenger.pause).toHaveBeenCalled()
    expect(correction.play).toHaveBeenCalled()
    expect(correction.pause).not.toHaveBeenCalled()

    player.stop()
    expect(correction.pause).toHaveBeenCalled()
  })

  it('stays quiet when the phone refuses to play', async () => {
    const refused = async () => {
      throw new DOMException('no tap yet', 'NotAllowedError')
    }

    createPlayer().play({ ...clip(), play: refused })
    // An unhandled refusal would fail the test run here.
    await new Promise((done) => setTimeout(done))
  })

  it('offers the spoken correction again, only when there is one', () => {
    expect(card('data:audio/mpeg;base64,AAAA')).toContain('▶ हिंदी में सुनें')
    expect(card(null)).toContain('बैठने को भी कहें।')
    expect(card(null)).not.toContain('<button')
  })

  it('keeps the Hindi hint closed until the driver asks for it', () => {
    const html = renderToStaticMarkup(<Drill lesson={lesson} />)

    expect(html).toContain('<details class="drill-hint"><summary>')
    expect(html).toContain(lesson.turns[0].hintHi)
    expect(html).not.toContain(lesson.turns[1].hintHi)
  })

  it('does not blame the internet when a reply takes too long', () => {
    expect(turnErrorText('timeout')).toBe(turnErrorText('stt_timeout'))
    expect(turnErrorText('timeout')).not.toBe(turnErrorText('network'))
  })

  it('asks for a minute of patience after too many replies', () => {
    expect(turnErrorText('rate_limited')).toContain('एक मिनट')
  })

  it('has a Hindi message for every error, known or not', () => {
    const codes = ['network', 'stt_timeout', 'stt_failed', 'too_large', 'something_new']

    for (const code of codes) expect(turnErrorText(code)).toMatch(/[\u0900-\u097F]/)
  })
})
