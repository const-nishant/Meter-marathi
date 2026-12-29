import type { Lesson } from '../../../shared/types'

// Lesson titles are Marathi, so each lesson gets a Hindi label here. Lessons are listed in this order.
const labels: Record<string, string> = {
  destination: 'सवारी को कहाँ जाना है',
  route: 'किस रास्ते से जाना है',
  payment: 'पैसे लेना और यूपीआई',
  cng: 'पहले सीएनजी भरवाना है',
  help: 'सवारी की मदद करना',
  numbers: 'भाड़ा और गिनती',
  time: 'समय और दूरी',
  trouble: 'मुसीबत आ जाए तो',
  places: 'आस-पास की जगहें',
  bargaining: 'किराये पर मोलभाव',
  surprise: 'अचानक सवाल',
}

const order = Object.keys(labels)
const position = ({ id }: Lesson) => (id in labels ? order.indexOf(id) : order.length)

const files = import.meta.glob<Lesson>('../../../lessons/*.json', {
  eager: true,
  import: 'default',
})

export const lessons = Object.values(files)
  .sort((a, b) => position(a) - position(b))
  .map((lesson) => ({
    lesson,
    label: labels[lesson.id] ?? lesson.title,
    href: `/drill/${lesson.id}/`,
  }))

// /drill/ opens the first lesson. Each lesson also has its own page, such as /drill/route/.
export function drillPages() {
  const pages = lessons.map((entry, i) => ({
    params: { lesson: entry.lesson.id },
    props: { ...entry, next: lessons.at(i + 1) },
  }))
  return [{ params: { lesson: undefined }, props: pages[0].props }, ...pages]
}
