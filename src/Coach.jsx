import React from 'react'
import { ArrowUpRight, Lightbulb } from 'lucide-react'
import { ClassIcon, moveClasses } from './classes.jsx'
import { t } from './i18n.mjs'
import { positionLevel } from './move-coach.mjs'
import { Logo } from './nav-icons.jsx'

const sentences = points => points.map(item => t(item.text, item.vars)).join(' ')

// The coach's verdict on one move: why it was good or bad, the better move, and a habit to keep.
// `position` is { before, after, color } and shows how the move changed the reader's position.
export function CoachCard({ san, cls, score, note, advice, position, children }) {
  const levels = position && [position.before, position.after].map(item => positionLevel(item, position.color))
  return <div className="move-card coach-card" aria-live="polite">
    <div className="move-card-head">
      <div className="coach-portrait"><Logo />{cls && <ClassIcon cls={cls} size={20} />}</div>
      <div className="coach-title"><small>{note ? t('Coach') + ' · ' + t(note) : t('Coach')}</small>
        <strong>{cls ? t('{move} ' + moveClasses[cls].headline, { move: san }) : san}</strong></div>
      <span>{score}</span>
    </div>
    {advice && <p className="coach-why">{sentences(advice.why)}</p>}
    {levels && levels[0] !== levels[1] && <p className="coach-shift">{t('Your position: {before} → {after}', { before: t(levels[0]), after: t(levels[1]) })}</p>}
    {advice?.better && <div className="coach-line better"><ArrowUpRight size={17} aria-hidden="true" />
      <p><strong>{t('Better was {move}.', { move: advice.better.move })}</strong> {sentences(advice.better.points)}</p></div>}
    {advice?.tip && <div className="coach-line"><Lightbulb size={17} aria-hidden="true" /><p>{t(advice.tip)}</p></div>}
    {children}
  </div>
}
