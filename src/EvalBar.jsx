import React from 'react'
import { t } from './i18n.mjs'

export function scoreLabel(score, color) {
  if (!score) return '—'
  const value = score.value * (color === 'b' ? -1 : 1)
  if (score.type === 'mate') return (value < 0 ? '−' : '') + 'M' + Math.abs(value)
  if (!value) return '0.0'
  return (value > 0 ? '+' : '−') + (Math.abs(value) / 100).toFixed(2)
}

// White's share of the evaluation bar, 0–100.
function whiteShare(score) {
  if (!score) return 50
  if (score.type === 'mate') return score.value > 0 ? 100 : score.value < 0 ? 0 : 50
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * score.value)) - 1)
}

export function EvalBar({ score, orientation }) {
  const share = whiteShare(score)
  const white = orientation === 'w'
  const label = !score ? '' : score.type === 'mate' ? 'M' + Math.abs(score.value) : (Math.abs(score.value) / 100).toFixed(1)
  const leader = !score ? null : (score.type === 'mate' ? score.value > 0 : score.value >= 0) ? 'w' : 'b'
  return <div className={'eval-bar' + (white ? '' : ' flipped')} aria-label={t('Evaluation') + ' ' + scoreLabel(score, 'w')}>
    <div className="eval-white" style={{ height: share + '%', '--white-share': share + '%' }} />
    {label && <span className={'eval-label ' + (leader === orientation ? 'near' : 'far') + ' ' + leader}>{label}</span>}
  </div>
}

