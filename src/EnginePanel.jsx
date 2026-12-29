import React, { useEffect, useState } from 'react'
import { Chess } from 'chess.js'
import { scoreLabel } from './EvalBar.jsx'
import { numberedLine } from './game-report.mjs'
import { t } from './i18n.mjs'

// Loads a value for `key` after a short pause, so stepping quickly through moves doesn't queue a search for each one.
function useCached(cache, key, load) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!key) return
    let active = true
    const timer = setTimeout(async () => {
      try {
        if (!cache.has(key)) {
          if (cache.size >= 512) cache.delete(cache.keys().next().value)
          cache.set(key, load())
        }
        const value = await cache.get(key)
        if (active) setResult({ key, value })
      } catch {
        cache.delete(key)
        if (active) setResult({ key, value: { error: true } })
      }
    }, cache.has(key) ? 0 : 180)
    return () => { active = false; clearTimeout(timer) }
  }, [key])
  return key && result?.key === key ? result.value : null
}

const lineCache = new Map()
const gradeCache = new Map()

// Stockfish's three best moves in the position: { depth, lines: [{ score, moves, san }] }, or null while it thinks.
export const useEngineLines = (fen, enabled = true) => useCached(lineCache, enabled ? fen : null, () => window.study.engineLines(fen))

// The evaluation of the position after `last`, and how good `last` was.
export function useMoveFeedback(fen, last, enabled = true) {
  return useCached(gradeCache, !enabled ? null : last ? last.before + ':' + last.lan : fen, async () => {
    const { score, grade } = await window.study.localPosition(last?.before || fen, last?.lan)
    return { score, best: grade ? new Chess(last.before).move(grade.best).san : null, bestUci: grade?.best,
      cls: !grade ? null : grade.best === last.lan ? 'best' : grade.good ? 'good' : grade.quality.toLowerCase() }
  })
}

function verdict(score) {
  const n = Math.abs(score.value)
  if (score.type === 'mate') return score.value > 0 ? t('White mates in {n}', { n }) : t('Black mates in {n}', { n })
  if (n < 40) return t('Equal position')
  if (score.value > 0) return t(n < 120 ? 'White is slightly better' : n < 300 ? 'White is clearly better' : 'White is winning')
  return t(n < 120 ? 'Black is slightly better' : n < 300 ? 'Black is clearly better' : 'Black is winning')
}

export function EnginePanel({ fen, engine, onPlay }) {
  if (engine?.error) return <p className="engine-note">{t('Move analysis failed.')}</p>
  if (engine && !engine.lines.length) return <p className="engine-note">{t('The game is over in this position.')}</p>
  const top = engine?.lines[0]
  return <div className="engine-panel" aria-live="polite" aria-busy={!engine}>
    <div className="engine-score">
      <strong>{top ? scoreLabel(top.score, 'w') : '…'}</strong>
      <span>{top ? verdict(top.score) : t('Evaluating position…')}</span>
      <small>Stockfish{engine ? ' · ' + t('Depth {n}', { n: engine.depth }) : ''}</small>
    </div>
    <div className="engine-lines">{(engine?.lines || [null, null, null]).map((line, index) => line
      ? <button key={index} type="button" className="engine-line" onClick={() => onPlay(line.moves)} title={t('Play this line on the board')}>
        <strong>{scoreLabel(line.score, 'w')}</strong><span>{numberedLine(fen, line.san)}</span></button>
      : <div key={index} className="engine-line waiting" />)}</div>
  </div>
}
