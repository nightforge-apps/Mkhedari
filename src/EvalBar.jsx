import React, { useRef } from 'react'
import { whiteShare } from './game-report.mjs'
import { t } from './i18n.mjs'

export function scoreLabel(score, color) {
  if (!score) return '—'
  const value = score.value * (color === 'b' ? -1 : 1)
  if (score.type === 'mate') return (value < 0 ? '−' : '') + 'M' + Math.abs(value)
  if (!value) return '0.0'
  return (value > 0 ? '+' : '−') + (Math.abs(value) / 100).toFixed(2)
}

// While `pending`, the bar rests at the last score, so it glides straight to the next one.
export function EvalBar({ score: latest, orientation, pending = false }) {
  const shown = useRef(null)
  if (!pending) shown.current = latest
  const score = shown.current
  const share = whiteShare(score)
  const white = orientation === 'w'
  const label = !score ? '' : score.type === 'mate' ? 'M' + Math.abs(score.value) : (Math.abs(score.value) / 100).toFixed(1)
  const leader = !score ? null : (score.type === 'mate' ? score.value > 0 : score.value >= 0) ? 'w' : 'b'
  return <div className={'eval-bar' + (white ? '' : ' flipped')} aria-label={t('Evaluation') + ' ' + scoreLabel(score, 'w')}>
    <div className="eval-white" style={{ height: share + '%', '--white-share': share + '%' }} />
    {label && <span className={'eval-label ' + (leader === orientation ? 'near' : 'far') + ' ' + leader}>{label}</span>}
  </div>
}

