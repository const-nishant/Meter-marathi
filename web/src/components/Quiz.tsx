import { useState } from 'react'
import { topics, type Topic } from '../lib/quiz'
import { createPlayer, useAudio, type Player } from './Drill'
import { link, t } from '../lib/i18n'
import './Extras.css'

export interface QuizLine {
  line: string
  audio: string
  topic: string
}

export const score = (items: QuizLine[], picked: string[]) =>
  items.filter((item, i) => item.topic === picked[i]).length

export function QuizAnswer({ item, picked }: { item: QuizLine; picked: string }) {
  const right = topics.find((topic) => topic.id === item.topic)!

  return (
    <div className={picked === item.topic ? 'answer right' : 'answer wrong'}>
      <h2>{picked === item.topic ? t('✓ सही') : `${right.icon} ${t('{topic} की बात थी', { topic: t(right.label) })}`}</h2>
      <p lang="mr">{item.line}</p>
    </div>
  )
}

function Listen({ src, player }: { src: string; player: Player }) {
  const audio = useAudio(src, player)

  return (
    <button type="button" className="big main" onClick={() => audio.play()}>
      {t('▶ सुनें')}
    </button>
  )
}

export function Quiz({ items }: { items: QuizLine[] }) {
  const [player] = useState(createPlayer)
  const [picked, setPicked] = useState<string[]>([])
  const [at, setAt] = useState(0)
  const item = items[at]

  if (!item) {
    return (
      <div role="status">
        <h2>
          {t('{total} में से {right} सही', { total: items.length, right: score(items, picked) })}
        </h2>
        <a className="big main" href={link('/quiz/')}>
          {t('फिर से खेलें')}
        </a>
      </div>
    )
  }

  const answer = picked[at]

  return (
    <>
      <p>
        {t('सवाल')} {at + 1} / {items.length}
      </p>
      <Listen key={item.audio} src={item.audio} player={player} />
      <div className="topics">
        {topics.map(({ id, icon, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={answer === id}
            disabled={answer !== undefined}
            onClick={() => setPicked([...picked, id as Topic])}
          >
            <span aria-hidden="true">{icon}</span> {t(label)}
          </button>
        ))}
      </div>
      <div role="status">{answer && <QuizAnswer item={item} picked={answer} />}</div>
      {answer && (
        <button type="button" className="big" onClick={() => setAt(at + 1)}>
          {t('आगे बढ़ें')}
        </button>
      )}
    </>
  )
}
