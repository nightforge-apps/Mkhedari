import { familyOf } from './opening-library.mjs'
import { firstBlackOpening } from './starter.mjs'
import { lessons } from './study-data.mjs'

export const guidedOpenings = [...lessons, firstBlackOpening]
const guidedFamily = lesson => lesson === firstBlackOpening ? 'Italian Game' : lesson.name.replaceAll('’', "'")

export function withOpeningBranches(families) {
  const byName = new Map(families.map(family => [family.name, family]))
  return families.map(family => {
    const branches = [' Accepted', ' Declined'].map(suffix => byName.get(family.name + suffix)).filter(Boolean)
    const ecos = [family, ...branches].flatMap(item => item.eco.split('–')).sort()
    const lineCount = [family, ...branches].reduce((total, item) => total + item.lines.length, 0)
    return { ...family, branches, lineCount, eco: ecos[0] === ecos.at(-1) ? ecos[0] : ecos[0] + '–' + ecos.at(-1) }
  })
}

const beginnerOrder = ['Italian Game', 'London System', 'Scotch Game', 'Caro-Kann Defense',
  "Queen's Gambit", 'Scandinavian Defense', 'Slav Defense', 'French Defense']
const repertoireOrder = ['Italian Game', 'Sicilian Defense', 'Ruy Lopez', "Queen's Gambit",
  'Caro-Kann Defense', 'French Defense', "King's Indian Defense", 'English Opening']

export function recommendedOpenings(families, record, foundation) {
  const available = new Set(families.map(family => family.name))
  const played = record.list.filter(family => available.has(family.name)).slice(0, 5).map(family => family.name)
  return [...new Set([...played, ...(foundation ? beginnerOrder : repertoireOrder)])].filter(name => available.has(name)).slice(0, 8)
}

export function openingSide(family, record) {
  const played = record.families.get(family)
  if (played && played.w.played !== played.b.played) return played.w.played > played.b.played ? 'w' : 'b'
  const guided = guidedOpenings.find(lesson => guidedFamily(lesson) === family)
  return guided ? (guided.white ? 'w' : 'b') : 'w'
}

function italianChapter(variation) {
  if (variation.startsWith('Evans Gambit')) return 'Evans Gambit'
  if (variation.includes('Giuoco Pianissimo')) return 'Giuoco Pianissimo'
  if (variation.startsWith('Scotch Gambit')) return 'Scotch Gambit'
  if (/^(Two Knights Defense|Scotch Invitation Declined)/.test(variation)) return 'Two Knights Defense'
  if (/^(Giuoco Piano|Classical Variation|Bird's Attack|Deutz Gambit|Jerome Gambit|Rosentreter Gambit)/.test(variation)) return 'Giuoco Piano'
  return variation.split(',')[0]
}

// An example game continues a named line, so it is long enough to practise.
export const withExample = (line, id, examples) => ({ ...line, namedPlies: line.moves.length,
  moves: examples[id] ? [...line.moves, ...examples[id]] : line.moves })

export function openingChapters(family, examples = {}) {
  const groups = new Map()
  const guided = guidedOpenings.filter(lesson => guidedFamily(lesson) === family.name)
  const intro = guided.map(lesson => ({ ...withExample(lesson, lesson.moves.join(' '), examples), guided: true }))
  for (const line of family.lines) {
    const branch = family.name === 'Italian Game' ? italianChapter(line.variation) : line.variation.split(',')[0]
    const entry = withExample(line, line.id, examples)
    if (!branch || line.id === family.root.id) {
      intro.push(entry)
      continue
    }
    const group = groups.get(branch) || []
    group.push(entry)
    groups.set(branch, group)
  }
  const chapters = [...groups.entries()].filter(([, group]) => group.length > 1)
    .sort(([, a], [, b]) => b.length - a.length).map(([name, entries]) => ({ name, entries }))
  const other = [...groups.values()].filter(group => group.length === 1).flat()
  const own = [
    { name: 'Opening setup', entries: intro },
    ...chapters,
    ...(other.length ? [{ name: 'Other variations', entries: other }] : [])
  ]
  const branches = (family.branches || []).flatMap(branch => openingChapters(branch, examples).map(chapter => ({
    ...chapter, id: branch.name + ': ' + chapter.name, branch: branch.name
  })))
  return [...own.map(chapter => ({ ...chapter, id: chapter.name })), ...branches]
}

export function openingLessonId(entry, side) {
  return entry.guided && entry.white === (side === 'w') ? entry.id : 'opening:' + side + ':' + entry.id
}

export function openingLesson(entry, side) {
  const white = side === 'w'
  return {
    ...entry,
    id: openingLessonId(entry, side),
    white,
    course: true,
    notes: entry.guided && entry.white === white ? entry.notes : {}
  }
}

export function openingCompletionCount(completed) {
  return Object.keys(completed).filter(id => {
    if (!completed[id]) return false
    if (id.startsWith('line:')) {
      const line = id.slice('line:'.length)
      return !completed['opening:w:' + line] && !completed['opening:b:' + line]
    }
    return id.startsWith('opening:') || guidedOpenings.some(lesson => lesson.id === id)
  }).length
}

export function gameOpeningFamily(name) {
  const guided = guidedOpenings.find(lesson => lesson.name === name)
  return guided ? guidedFamily(guided) : familyOf(name)
}
