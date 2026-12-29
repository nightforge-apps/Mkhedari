import React, { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { Chess } from 'chess.js'
import { ClassIcon, moveClasses } from './classes.jsx'
import { playSound, usePreferences } from './preferences.jsx'
import { t } from './i18n.mjs'

const pieceNames = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const assets = import.meta.env.BASE_URL
export const pieceImage = (piece, set) => assets + 'pieces/' + set + '/' + piece.color + piece.type.toUpperCase() + '.svg'

function squareXY(square, orientation) {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  return orientation === 'w' ? { x: file, y: 7 - rank } : { x: 7 - file, y: rank }
}

function squareAt(x, y, orientation) {
  if (x < 0 || x > 7 || y < 0 || y > 7) return null
  return orientation === 'w' ? 'abcdefgh'[x] + (8 - y) : 'abcdefgh'[7 - x] + (y + 1)
}

const distance = (a, b) => Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) + Math.abs(Number(a[1]) - Number(b[1]))

// Keep each piece's identity between positions so it can slide from its old square to its new one.
let nextPieceId = 1
function trackPieces(previous, chess) {
  const pool = previous.filter(piece => !piece.gone)
  const result = []
  const pending = []
  for (const piece of chess.board().flat().filter(Boolean)) {
    const index = pool.findIndex(old => old.square === piece.square && old.color === piece.color && old.type === piece.type)
    if (index >= 0) result.push({ ...piece, id: pool.splice(index, 1)[0].id })
    else pending.push(piece)
  }
  for (const piece of pending) {
    let candidates = pool.filter(old => old.color === piece.color && old.type === piece.type)
    if (!candidates.length) candidates = pool.filter(old => old.color === piece.color && old.type === 'p')
    const match = candidates.sort((a, b) => distance(a.square, piece.square) - distance(b.square, piece.square))[0]
    if (match) {
      pool.splice(pool.indexOf(match), 1)
      result.push({ ...piece, id: match.id, moved: true })
    } else result.push({ ...piece, id: nextPieceId++, fresh: previous.length > 0 })
  }
  for (const old of pool) result.push({ ...old, gone: true, moved: false, fresh: false })
  // A stable order keeps React from re-inserting a moved piece's element, which would cancel its slide.
  return result.sort((a, b) => a.id - b.id)
}

function arrowShape(from, to, orientation) {
  const a = squareXY(from, orientation)
  const b = squareXY(to, orientation)
  const x1 = a.x * 100 + 50
  const y1 = a.y * 100 + 50
  const length = Math.hypot(b.x * 100 - a.x * 100, b.y * 100 - a.y * 100)
  const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI
  const tip = length - 8
  const head = 36
  const shaft = 8
  const wing = 22
  const points = [[18, -shaft], [tip - head, -shaft], [tip - head, -wing], [tip, 0], [tip - head, wing], [tip - head, shaft], [18, shaft]]
  return { points: points.map(point => point.join(',')).join(' '), transform: 'translate(' + x1 + ' ' + y1 + ') rotate(' + angle + ')' }
}

export function MiniBoard({ fen, move, orientation = 'w' }) {
  const { pieces, board } = usePreferences()
  const position = useMemo(() => new Chess(fen).board().flat().filter(Boolean), [fen])
  const cell = square => {
    const { x, y } = squareXY(square, orientation)
    return { gridColumn: x + 1, gridRow: y + 1 }
  }
  return <span className="board-thumbnail" aria-hidden="true">
    {board.lastMove && move && [move.from, move.to].map(square => {
      const { x, y } = squareXY(square, orientation)
      return <span key={square} className={'square last ' + ((x + y) % 2 ? 'dark' : 'light')} style={cell(square)} />
    })}
    {position.map(piece => <img key={piece.square} style={cell(piece.square)} src={pieceImage(piece, pieces.set)}
      alt="" loading="lazy" draggable="false" />)}
  </span>
}

export function Board({ fen, orientation = 'w', last = [], onMove, label = 'Chessboard', arrows = [], badge = null, tint = null, highlights = [], targets = [] }) {
  const preferences = usePreferences()
  const options = preferences.board
  const set = preferences.pieces.set
  const chess = useMemo(() => new Chess(fen), [fen])
  const tracked = useRef({ fen: null, pieces: [] })
  if (tracked.current.fen !== fen) tracked.current = { fen, pieces: trackPieces(tracked.current.pieces, chess) }
  const pieces = tracked.current.pieces
  const area = useRef(null)
  const dropped = useRef(null)
  const promotionPress = useRef(null)
  const rightStart = useRef(null)
  const [selection, setSelection] = useState(null)
  const [promotion, setPromotion] = useState(null)
  const [drag, setDrag] = useState(null)
  const [focusSquare, setFocusSquare] = useState(orientation === 'w' ? 'e2' : 'e7')
  const [marks, setMarks] = useState(null)
  const active = selection?.fen === fen && onMove ? selection.square : null
  const choices = active ? chess.moves({ square: active, verbose: true }) : []
  const userMarks = marks?.fen === fen ? marks : { arrows: [], circles: [] }
  const ranks = orientation === 'w' ? '87654321' : '12345678'
  const files = orientation === 'w' ? 'abcdefgh' : 'hgfedcba'
  const checked = chess.inCheck() ? chess.board().flat().find(piece => piece?.type === 'k' && piece.color === chess.turn())?.square : null

  useEffect(() => {
    if (dropped.current && dropped.current.fen !== fen) dropped.current = null
  }, [fen])

  function play(move) {
    setSelection(null)
    setPromotion(null)
    playSound(/[+#]$/.test(move.san) ? 'check' : move.captured ? 'capture' : 'move', preferences.interface)
    onMove(move)
  }

  function attempt(from, to) {
    const options = chess.moves({ square: from, verbose: true }).filter(move => move.to === to)
    if (options.length > 1) {
      promotionPress.current = null
      setPromotion({ fen, options, to })
    }
    else if (options.length === 1) play(options[0])
    return options.length > 0
  }

  // Keyboard path: select a piece, then a destination.
  function choose(square) {
    if (active && attempt(active, square)) return
    if (chess.get(square)?.color === chess.turn() && active !== square) {
      setSelection({ fen, square })
      setPromotion(null)
    } else {
      setSelection(null)
      setPromotion(null)
    }
  }

  function moveFocus(event, square) {
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
    if (!delta) return
    event.preventDefault()
    const { x, y } = squareXY(square, orientation)
    const next = squareAt(x + delta[0], y + delta[1], orientation)
    if (next) area.current.querySelector('[data-square="' + next + '"]')?.focus()
  }

  function locate(event) {
    const rect = area.current.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    return { x, y, size: rect.width / 8, square: squareAt(Math.floor(x / rect.width * 8), Math.floor(y / rect.height * 8), orientation) }
  }

  function pointerDown(event) {
    const point = locate(event)
    if (event.button === 2) {
      if (options.arrows) rightStart.current = point.square
      return
    }
    if (event.button !== 0) return
    setMarks(null)
    if (!onMove || promotion?.fen === fen || !point.square) return
    if (active && active !== point.square && attempt(active, point.square)) return
    const piece = chess.get(point.square)
    if (piece && piece.color === chess.turn()) {
      setSelection({ fen, square: point.square })
      const id = pieces.find(item => !item.gone && item.square === point.square)?.id
      setDrag({ id, from: point.square, startX: point.x, startY: point.y, x: point.x, y: point.y, size: point.size,
        over: point.square, moved: false, wasSelected: active === point.square })
      area.current.setPointerCapture?.(event.pointerId)
    } else {
      setSelection(null)
    }
  }

  function pointerMove(event) {
    if (!drag) return
    const point = locate(event)
    const moved = drag.moved || Math.hypot(point.x - drag.startX, point.y - drag.startY) > 4
    setDrag({ ...drag, x: point.x, y: point.y, over: point.square, moved })
  }

  function pointerUp(event) {
    const point = locate(event)
    if (event.button === 2) {
      const start = rightStart.current
      rightStart.current = null
      if (!start || !point.square) return
      setMarks(previous => {
        const current = previous?.fen === fen ? previous : { fen, arrows: [], circles: [] }
        if (start === point.square) {
          const circles = current.circles.includes(start) ? current.circles.filter(item => item !== start) : [...current.circles, start]
          return { ...current, circles }
        }
        const key = start + point.square
        const exists = current.arrows.some(arrow => arrow.from + arrow.to === key)
        return { ...current, arrows: exists ? current.arrows.filter(arrow => arrow.from + arrow.to !== key)
          : [...current.arrows, { from: start, to: point.square }] }
      })
      return
    }
    if (!drag) return
    setDrag(null)
    if (drag.moved) {
      if (point.square && point.square !== drag.from) {
        dropped.current = { id: drag.id, fen }
        if (!attempt(drag.from, point.square)) dropped.current = null
      }
    } else if (drag.wasSelected) setSelection(null)
  }

  const legalTargets = drag?.moved ? chess.moves({ square: drag.from, verbose: true }).map(move => move.to) : null
  const promoting = onMove && promotion?.fen === fen ? promotion : null
  const promoteXY = promoting ? squareXY(promoting.to, orientation) : null

  return <div className={'board-frame coordinates-' + options.coordinates + (tint ? ' tinted' : '')} style={tint ? { '--tint': moveClasses[tint].color } : undefined}>
    <div className={'board-area' + (onMove ? ' interactive' : '') + (drag?.moved ? ' dragging' : '')} ref={area}
      onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
      onPointerCancel={() => setDrag(null)} onContextMenu={event => event.preventDefault()}>
      <div className="board" aria-label={t(label)}>
        {[...ranks].flatMap((rank, row) => [...files].map((file, column) => {
          const square = file + rank
          const piece = chess.get(square)
          const target = options.legalDots && choices.find(move => move.to === square)
          const possible = !!target
          const className = ['square', (row + column) % 2 ? 'dark' : 'light',
            options.lastMove && last.includes(square) && 'last', active === square && 'selected', possible && 'possible',
            target?.captured && 'capture', checked === square && 'check', options.arrows && highlights.includes(square) && 'hint', targets.includes(square) && 'lesson-target',
            drag?.moved && drag.over === square && legalTargets?.includes(square) && 'drop-target',
            onMove && piece?.color === chess.turn() && 'movable'].filter(Boolean).join(' ')
          const contents = <>
            {options.coordinates === 'inside' && !column && <span className="rank" aria-hidden="true">{rank}</span>}
            {options.coordinates === 'inside' && row === 7 && <span className="file" aria-hidden="true">{file}</span>}
          </>
          const name = square + (piece ? ' ' + t(piece.color === 'w' ? 'white' : 'black') + ' ' + t(pieceNames[piece.type]) : '') + (targets.includes(square) ? ' · ' + t('target') : '')
          return onMove
            ? <button type="button" key={square} className={className} aria-label={name} aria-pressed={active === square} data-square={square}
              tabIndex={promoting || focusSquare !== square ? -1 : 0} onFocus={() => setFocusSquare(square)} onKeyDown={event => moveFocus(event, square)}
              onClick={event => { if (event.detail === 0) choose(square) }}>{contents}</button>
            : <div key={square} className={className} title={name}>{contents}</div>
        }))}
      </div>
      {options.coordinates === 'outside' && <>
        <div className="board-ranks" aria-hidden="true">{[...ranks].map(rank => <span key={rank}>{rank}</span>)}</div>
        <div className="board-files" aria-hidden="true">{[...files].map(file => <span key={file}>{file}</span>)}</div>
      </>}
      <div className="pieces" aria-hidden="true">
        {pieces.map(piece => {
          const { x, y } = squareXY(piece.square, orientation)
          const dragging = drag?.moved && drag.id === piece.id && !piece.gone
          const style = dragging
            ? { transform: 'translate(' + (drag.x - drag.size / 2) + 'px, ' + (drag.y - drag.size / 2) + 'px) scale(1.04)', transition: 'none' }
            : { transform: 'translate(' + x * 100 + '%, ' + y * 100 + '%)' }
          if (!dragging && dropped.current?.id === piece.id && dropped.current.fen !== fen) style.transition = 'none'
          const className = 'piece' + (piece.gone ? ' gone' : '') + (piece.fresh ? ' fresh' : '') + (piece.moved ? ' moved' : '') + (dragging ? ' lifted' : '')
          return <img key={piece.id} className={className} style={style} src={pieceImage(piece, set)} alt="" draggable="false" />
        })}
      </div>
      {options.arrows && (arrows.length > 0 || userMarks.arrows.length > 0 || userMarks.circles.length > 0) &&
        <svg className="arrows" viewBox="0 0 800 800" aria-hidden="true">
          {userMarks.circles.map(square => {
            const { x, y } = squareXY(square, orientation)
            return <circle key={'c' + square} cx={x * 100 + 50} cy={y * 100 + 50} r="44" className="mark-circle" />
          })}
          {[...arrows, ...userMarks.arrows.map(arrow => ({ ...arrow, color: 'var(--board-mark)' }))].map((arrow, index) => {
            const shape = arrowShape(arrow.from, arrow.to, orientation)
            return <polygon key={index} points={shape.points} transform={shape.transform} fill={arrow.color || 'var(--board-arrow)'} opacity=".82" />
          })}
        </svg>}
      {badge && (() => {
        const { x, y } = squareXY(badge.square, orientation)
        return <div key={fen} className="square-badge" style={{ left: 'calc(' + (x + 1) * 12.5 + '% - 15px)', top: 'calc(' + y * 12.5 + '% - 9px)' }}>
          <ClassIcon cls={badge.cls} size={26} />
        </div>
      })()}
      {promoting && <div className="promotion" role="group" aria-label={t('Choose promotion')}
        style={{ left: promoteXY.x * 12.5 + '%', [promoteXY.y === 0 ? 'top' : 'bottom']: 0 }}
        onPointerDown={event => {
          event.stopPropagation()
          promotionPress.current = event.target.closest('button')
        }} onPointerUp={event => event.stopPropagation()}
        onClickCapture={event => {
          // A touch that opened the picker can synthesize a click underneath the same finger.
          if (event.detail && promotionPress.current !== event.target.closest('button')) event.stopPropagation()
          promotionPress.current = null
        }}>
        {['q', 'n', 'r', 'b'].map(type => {
          const move = promoting.options.find(option => option.promotion === type)
          return move && <button key={type} autoFocus={type === 'q'} type="button" aria-label={t(pieceNames[type])} onClick={() => play(move)}>
            <img src={pieceImage({ color: chess.turn(), type }, set)} alt="" draggable="false" />
          </button>
        })}
        <button type="button" className="promotion-cancel" aria-label={t('Cancel')} onClick={() => setPromotion(null)}><X size={18} /></button>
      </div>}
    </div>
  </div>
}
