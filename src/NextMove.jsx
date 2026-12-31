import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { ArrowLeftRight, ChevronLeft, ChevronRight, Eye, Lightbulb, Plus, Undo2 } from 'lucide-react'
import { Board } from './Board.jsx'
import { ClassIcon } from './classes.jsx'
import { CoachCard } from './Coach.jsx'
import { useEngineLines, useMoveFeedback } from './EnginePanel.jsx'
import { scoreLabel } from './EvalBar.jsx'
import { t } from './i18n.mjs'
import { coachMove, reasons } from './move-coach.mjs'
import { goodMoves, moveTally, newBoard, playOn, startLines, takeBack } from './next-move.mjs'
import { colorName, PageTitle } from './Overview.jsx'
import { Switch } from './Settings.jsx'

const bad = ['inaccuracy', 'mistake', 'miss', 'blunder']

// The strongest moves of a position, each with the reasons it is good. `played` marks the reader's own move.
function GoodMoves({ fen, engine, played, onPlay }) {
  if (engine?.error) return <p className="engine-note">{t('Move analysis failed.')}</p>
  const lines = goodMoves(engine?.lines, fen.split(' ')[1])
  if (!engine) return <p className="engine-note" role="status"><span className="spinner" /> {t('Stockfish is looking for the good moves…')}</p>
  return <div className="good-moves">{lines.map(line => {
    const [uci] = line.moves
    const [san] = line.san
    const points = reasons(fen, uci, 2)
    const text = points.length ? points.map(item => t(item.text, item.vars)).join(' ') : line.san[2] ? t('It prepares {move}.', { move: line.san[2] }) : ''
    const body = <><strong>{san}{uci === played && <ClassIcon cls="good" size={17} />}</strong><span>{text}</span><small>{scoreLabel(line.score, 'w')}</small></>
    return onPlay ? <button key={uci} type="button" onClick={() => onPlay(uci)} title={t('Play {move}.', { move: san })}>{body}</button> : <div key={uci}>{body}</div>
  })}</div>
}

export function NextMove({ board, setBoard, turning, onTurning }) {
  const { moves, ply, from } = board
  const [help, setHelp] = useState({ fen: null, step: 0 })
  const [flipped, setFlipped] = useState(false)
  const [start, setStart] = useState('')
  const moveList = useRef(null)
  const position = useRef(null)
  const last = moves[ply - 1]
  const fen = last?.after || DEFAULT_POSITION
  const own = ply > from ? last : null
  const chess = useMemo(() => new Chess(fen), [fen])
  const turn = chess.turn()
  const over = chess.isGameOver()
  const feedback = useMoveFeedback(fen, own, !!own)
  const here = useEngineLines(fen)
  const before = useEngineLines(own?.before, !!own)
  // The lines appear only when asked for, so the reader looks for the move first.
  const step = help.fen === fen ? help.step : 0
  const best = here?.lines?.[0]?.moves[0]
  const orientation = (turning ? turn === 'b' : false) !== flipped ? 'b' : 'w'
  const advice = useMemo(() => own && feedback?.cls && here ? coachMove({ fen: own.before, move: own.lan, cls: feedback.cls, after: feedback.score,
    best: { uci: feedback.bestUci, san: feedback.best }, replyPv: [own.lan, ...(here.lines?.[0]?.moves || [])] }) : null, [own, feedback, here])
  const tally = moveTally(board)
  const go = next => setBoard(previous => ({ ...previous, ply: Math.max(0, Math.min(previous.moves.length, next)) }))
  const wrong = own && bad.includes(feedback?.cls)

  useEffect(() => {
    if (!own || !feedback?.cls) return
    setBoard(previous => previous.moves[ply - 1] !== own || previous.grades[ply - 1] === feedback.cls ? previous
      : { ...previous, grades: { ...previous.grades, [ply - 1]: feedback.cls } })
  }, [own, feedback])

  const keys = useRef(null)
  keys.current = event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')
      || event.target.closest?.('input, textarea, select, .promotion, [role=radiogroup]')) return
    const next = { ArrowLeft: ply - 1, ArrowRight: ply + 1, Home: 0, End: moves.length }[event.key]
    if (next === undefined) return
    event.preventDefault()
    go(next)
  }
  useEffect(() => {
    const onKey = event => keys.current(event)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useLayoutEffect(() => {
    const list = moveList.current
    const current = list?.querySelector('[aria-current="step"]')
    if (!list) return
    if (!current) list.scrollTop = 0
    else if (current.offsetTop < list.scrollTop) list.scrollTop = current.offsetTop
    else if (current.offsetTop + current.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = current.offsetTop + current.offsetHeight - list.clientHeight
  }, [moves, ply])

  const play = move => setBoard(previous => playOn(previous, move))
  const playUci = uci => play(new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }))
  const askFor = next => setHelp({ fen, step: next })
  const status = chess.isCheckmate() ? 'Checkmate' : over ? 'Draw' : turn === 'w' ? 'White to move' : 'Black to move'

  return <div className="match-page next-move-page">
    <PageTitle title={t('Next move board')} subtitle={t('Play both sides and learn from the coach why a move is good.')} />
    <div className="study-grid match-layout">
      <div className="match-position" ref={position} tabIndex={-1} onPointerDown={event => {
        // Pointer play leaves the arrow keys on the move list. Tab into the board to play by keyboard.
        if (event.button === 0 && event.target.closest('.square[data-square]')) {
          event.preventDefault()
          event.currentTarget.focus({ preventScroll: true })
        }
      }}>
        <div className="table-status" role="status"><span className={'side-stone ' + turn} /><strong>{t(status)}</strong>
          <span>{!over && chess.isCheck() ? t('Check') : ''}</span></div>
        <Board fen={fen} orientation={orientation} last={last ? [last.from, last.to] : []} label="Next move chessboard"
          badge={own && feedback?.cls ? { square: own.to, cls: feedback.cls } : null} tint={own && feedback?.cls}
          highlights={best && step === 1 ? [best.slice(0, 2)] : []}
          arrows={best && step >= 2 ? [{ from: best.slice(0, 2), to: best.slice(2, 4), color: 'var(--board-hint)' }] : []}
          onMove={over ? undefined : play} />
        <div className="match-tools">
          <button className="icon-button" disabled={!ply} aria-label={t('Previous move')} title={t('Previous move') + ' (←)'} onClick={() => go(ply - 1)}><ChevronLeft /></button>
          <span>{last ? Math.ceil(ply / 2) + (ply % 2 ? '. ' : '… ') + last.san : t('Starting position')}</span>
          <button className="icon-button" disabled={ply === moves.length} aria-label={t('Next move')} title={t('Next move') + ' (→)'} onClick={() => go(ply + 1)}><ChevronRight /></button>
          <button className="button ghost flip" onClick={() => setFlipped(!flipped)}><ArrowLeftRight />{t('Flip board')}</button>
        </div>
        <div className="board-option"><span>{t('Turn the board to the side to move')}</span>
          <Switch label="Turn the board to the side to move" checked={turning} onChange={value => { setFlipped(false); onTurning(value) }} /></div>
      </div>
      <div className="match-details">
        {own && <CoachCard san={own.san} cls={feedback?.cls} advice={advice} score={feedback?.score ? scoreLabel(feedback.score, 'w') : '…'}>
          {feedback?.error && <p>{t('Move analysis failed.')}</p>}
          {wrong && <div className="move-card-actions"><button type="button" onClick={() => setBoard(takeBack)}><Undo2 size={15} /> {t('Take it back and try again')}</button></div>}
        </CoachCard>}
        {!over && <section className="match-sheet next-turn">
          <h2>{t(turn === 'w' ? 'Find a good move for White' : 'Find a good move for Black')}</h2>
          {step < 3 && <p>{t('Look at checks, captures and threats for both sides, then play your move on the board.')}</p>}
          {step === 1 && best && <p className="hint"><Lightbulb size={16} /> {t('Look at the piece on {square}.', { square: best.slice(0, 2) })}</p>}
          {step === 2 && best && <p className="hint"><Lightbulb size={16} /> {t('Try {from} to {to}.', { from: best.slice(0, 2), to: best.slice(2, 4) })}</p>}
          {step === 3 && <GoodMoves fen={fen} engine={here} onPlay={playUci} />}
          {step < 3 && <div className="actions">
            {step < 2 && <button className="button secondary" disabled={!best} onClick={() => askFor(step + 1)}><Lightbulb size={16} /> {t(step ? 'Show the move' : 'Hint')}</button>}
            <button className="button ghost" onClick={() => askFor(3)}><Eye size={16} /> {t('Show the good moves')}</button></div>}
        </section>}
        {own && feedback?.cls && <section className="match-sheet">
          <h2>{t('Good moves in the previous position')}</h2>
          <GoodMoves fen={own.before} engine={before} played={own.lan} />
        </section>}
        <section className="match-sheet">
          <div className="section-head"><h2>{t('Moves')}</h2>
            <button className="button ghost" onClick={() => setBoard(newBoard(startLines.find(line => line.id === start)?.moves))}><Plus size={16} /> {t('New board')}</button></div>
          <label className="clock-choice">{t('Start from')}
            <select className="setting-select" value={start} onChange={event => {
              setStart(event.target.value)
              setBoard(newBoard(startLines.find(line => line.id === event.target.value)?.moves))
            }}><option value="">{t('Starting position')}</option>{startLines.map(line => <option key={line.id} value={line.id}>{t(line.name)}</option>)}</select></label>
          {(tally.w.n > 0 || tally.b.n > 0) && <dl className="move-tally">{['w', 'b'].map(color => <div key={color}><dt><span className={'side-stone ' + color} /> {colorName(color)}</dt>
            <dd>{t('{good} of {n} good moves', { good: tally[color].good, n: tally[color].n })}</dd></div>)}</dl>}
          <div className="move-grid" ref={moveList}>{moves.map((move, index) => <button key={index} className={'move' + (ply === index + 1 ? ' active' : '')}
            aria-current={ply === index + 1 ? 'step' : undefined} onClick={() => go(index + 1)}>
            <span>{Math.floor(index / 2) + 1}{index % 2 ? '…' : '.'}</span> {move.san}{bad.includes(board.grades[index]) && <ClassIcon cls={board.grades[index]} size={16} />}</button>)}</div>
        </section>
      </div>
    </div>
  </div>
}
