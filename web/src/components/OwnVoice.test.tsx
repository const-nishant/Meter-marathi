import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { createPlayer } from './Drill'
import { OwnVoice, replyAudio } from './OwnVoice'
import source from './OwnVoice.tsx?raw'

it('offers the driver’s own voice and the model reply', () => {
  const html = renderToStaticMarkup(
    <OwnVoice recording={new Blob(['a'])} model="/audio/a/t1-reply.mp3" player={createPlayer()} />,
  )

  expect(html).toContain('सही वाक्य सुनें')
})

it('keeps the recording in memory only, and lets it go', () => {
  expect(source).toContain('URL.revokeObjectURL')
  expect(source).not.toMatch(/localStorage|indexedDB|fetch\(/)
})

it('finds the model reply next to the passenger’s line', () => {
  expect(replyAudio('/audio/route/t2.mp3')).toBe('/audio/route/t2-reply.mp3')
})
