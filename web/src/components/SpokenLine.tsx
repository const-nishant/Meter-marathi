import './SpokenLine.css'

// The spoken word is marked on a copy behind the line. The line itself never changes,
// so it cannot wrap differently and a screen reader always reads one sentence.
export function SpokenLine({ line, word }: { line: string; word: number }) {
  if (word < 0) return line
  const words = line.split(' ')
  return (
    <>
      {line}
      <span className="spoken-copy" aria-hidden="true">
        {words.slice(0, word).map((before) => `${before} `).join('')}
        <mark>{words[word]}</mark>
        {words.slice(word + 1).map((after) => ` ${after}`).join('')}
      </span>
    </>
  )
}
