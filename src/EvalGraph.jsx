import React, { useState } from 'react'
import { ClassIcon, moveClasses } from './classes.jsx'
import { scoreLabel } from './EvalBar.jsx'
import { whiteShare } from './game-report.mjs'
import { t } from './i18n.mjs'

const marked = ['brilliant', 'great', 'inaccuracy', 'mistake', 'miss', 'blunder']

// The evaluation over the whole game: light is White's share. Dots mark the moves worth a look.
export function EvalGraph({ scores, review, cursor, onSeek }) {
  const [hover, setHover] = useState(null)
  const last = scores.length - 1
  const x = ply => last ? ply / last * 100 : 0
  const y = ply => 100 - whiteShare(scores[ply])
  const line = scores.map((_, ply) => x(ply).toFixed(2) + ',' + y(ply).toFixed(2)).join(' ')
  const plyAt = event => {
    const box = event.currentTarget.getBoundingClientRect()
    return Math.max(0, Math.min(last, Math.round((event.clientX - box.left) / box.width * last)))
  }
  const describe = ply => ply ? Math.ceil(ply / 2) + (ply % 2 ? '. ' : '… ') + review[ply - 1].san : t('Starting position')
  return <div className="eval-graph" role="slider" tabIndex={0} aria-label={t('Evaluation')} aria-valuemin={0} aria-valuemax={last} aria-valuenow={cursor}
    aria-valuetext={describe(cursor) + ', ' + scoreLabel(scores[cursor], 'w')}
    onPointerDown={event => { if (event.button) return; event.currentTarget.setPointerCapture(event.pointerId); onSeek(plyAt(event)) }}
    onPointerMove={event => { const ply = plyAt(event); setHover(ply); if (event.buttons === 1) onSeek(ply) }}
    onPointerLeave={() => setHover(null)}>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={'0,100 ' + line + ' 100,100'} />
      <line x1="0" x2="100" y1="50" y2="50" vectorEffect="non-scaling-stroke" />
      <polyline points={line} vectorEffect="non-scaling-stroke" />
    </svg>
    <span className="graph-cursor" style={{ left: x(cursor) + '%' }} />
    {review.map((item, index) => marked.includes(item.cls) && <span key={index} className={'graph-dot' + (cursor === index + 1 ? ' current' : '')}
      style={{ left: x(index + 1) + '%', top: 'clamp(5px, ' + y(index + 1) + '%, calc(100% - 5px))', background: moveClasses[item.cls].color }} />)}
    {hover !== null && <span className={'graph-tip' + (x(hover) > 50 ? ' left' : '')} style={{ left: x(hover) + '%' }}>
      {hover > 0 && <ClassIcon cls={review[hover - 1].cls} size={16} />}{describe(hover)} <strong>{scoreLabel(scores[hover], 'w')}</strong></span>}
  </div>
}
