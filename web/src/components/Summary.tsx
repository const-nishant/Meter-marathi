import { useEffect, useRef } from 'react'
import type { Lesson } from '../../../shared/types'
import type { LineResult } from '../lib/drill'
import { saveProgress } from '../lib/progress'
import { saveRide, type Source } from '../lib/ride'
import { link, t } from '../lib/i18n'
import './Practice.css'

export interface NextLesson {
  label: string
  href: string
}

interface Props {
  lesson: Lesson
  results: LineResult[]
  nextLesson?: NextLesson
  sources?: Source[]
  onRestart: () => void
}

const outcomes: [LineResult['outcome'], string][] = [
  ['first', 'पहली बार में सही'],
  ['retry', 'दोबारा बोलकर सही'],
  ['missed', 'और अभ्यास चाहिए'],
]

function praise(right: number, total: number) {
  if (right === total) return t('शाबाश! सभी जवाब सही रहे।')
  if (right === 0) return t('अच्छी शुरुआत है! नीचे के वाक्य बोलकर देखें।')
  return t('बढ़िया! {total} में से {right} जवाब सही रहे।', { total, right })
}

export function Summary({ lesson, results, nextLesson, sources, onRestart }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const count = (outcome: LineResult['outcome']) =>
    results.filter((result) => result.outcome === outcome).length
  const practice = lesson.turns.flatMap(({ id, line, examples }, i) =>
    results[i].outcome === 'missed' ? [{ id, line, phrase: results[i].sayThis || examples[0] }] : [],
  )

  // The button that led here is gone, so focus moves to the start of the summary.
  useEffect(() => heading.current?.focus(), [])
  useEffect(() => (sources ? saveRide(sources, results) : saveProgress(lesson, results)), [])

  return (
    <section className="drill drill-done">
      <h2 ref={heading} tabIndex={-1}>
        {t('अभ्यास पूरा हुआ!')}
      </h2>
      <p>{praise(results.length - practice.length, results.length)}</p>

      <dl className="drill-counts">
        {outcomes.map(([outcome, label]) => (
          <div key={outcome}>
            <dt>{t(label)}</dt>
            <dd>{count(outcome)}</dd>
          </div>
        ))}
      </dl>

      {practice.length > 0 && (
        <>
          <h3>{t('इन्हें बोलकर देखें')}</h3>
          <ul className="drill-practice">
            {practice.map(({ id, line, phrase }) => (
              <li key={id}>
                <p>
                  {t('सवारी कहती है:')} <span lang="mr">{line}</span>
                </p>
                <p>
                  {t('ऐसे बोलें:')} <strong lang="mr">{phrase}</strong>
                </p>
              </li>
            ))}
          </ul>
        </>
      )}

      {count('first') < results.length && (
        <a className="practice-link" href={link('/practice/')}>
          {t('मुश्किल वाक्यों का अभ्यास करें')}
        </a>
      )}

      {nextLesson && (
        <a className="drill-main" href={nextLesson.href}>
          {t('अगला अभ्यास:')} {nextLesson.label}
        </a>
      )}
      <button type="button" className={nextLesson ? undefined : 'drill-main'} onClick={onRestart}>
        {t('फिर से अभ्यास करें')}
      </button>
      <a href={link('/')}>{t('होम पेज')}</a>
    </section>
  )
}
