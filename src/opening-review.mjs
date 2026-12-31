import { schedule } from './study-data.mjs'
import { guidedOpenings, openingLesson, withExample } from './opening-courses.mjs'

// Finished opening lines come back like the positions you got wrong: after 1, 3, 7, 14, 30 and then 60 days.

const day = 86400000
const guided = id => guidedOpenings.find(lesson => lesson.id === id)
export const isOpeningLine = id => /^opening:[wb]:/.test(id) || !!guided(id)

// Lines finished before reviews existed count as learned on the day they were finished.
export function lineReview(id, completed, reviews = {}) {
  return reviews[id] || (completed[id] ? { streak: 1, dueAt: Number(completed[id]) + day, attempts: 1, lastSolvedAt: Number(completed[id]) } : null)
}

// `clean` means no wrong move and no help. Anything else starts the line over, so it returns tomorrow.
export function reviewLine(reviews = {}, completed, id, clean, now = Date.now()) {
  const previous = lineReview(id, completed, reviews)
  // Playing a line again before it is due does not move it further away.
  if (clean && previous && previous.dueAt > now) return reviews
  return { ...reviews, [id]: schedule(clean ? previous : { attempts: previous?.attempts }, true, now) }
}

// The opening lines to repeat now, the longest overdue first.
export function dueLines(completed, reviews, now = Date.now()) {
  return Object.keys(completed).filter(id => completed[id] && isOpeningLine(id))
    .map(id => ({ id, ...lineReview(id, completed, reviews) })).filter(item => item.dueAt <= now).sort((first, second) => first.dueAt - second.dueAt)
}

// The lesson behind a saved id, or null when the library no longer has that line.
export function lessonById(id, { lines, examples }) {
  const [, side, line] = id.match(/^opening:([wb]):(.+)$/) || []
  const own = guided(line || id)
  const entry = own ? { ...withExample(own, own.moves.join(' '), examples), guided: true } : withLine(lines, line, examples)
  return entry && openingLesson(entry, side || (own.white ? 'w' : 'b'))
}

function withLine(lines, id, examples) {
  const line = id && lines.find(item => item.id === id)
  return line ? withExample(line, id, examples) : null
}
