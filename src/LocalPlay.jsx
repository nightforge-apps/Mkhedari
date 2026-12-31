import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeftRight, ChevronLeft, ChevronRight, Crosshair, Flag, Handshake, Play, Plus, RotateCcw, Undo2 } from 'lucide-react'
import { Board } from './Board.jsx'
import { cleanError, PageTitle, Segmented } from './Overview.jsx'
import { t } from './i18n.mjs'
import { initialFen, sideToMove, timeLeft, yourSide } from './local-match.mjs'

export const strengths = [250, 400, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2500, 2800, 3200]
export const levelRating = level => level ? Math.max(250, Math.min(2800, Math.round(level.rating / 50) * 50)) : 800
export const defaultPlay = { rating: 'auto', color: 'random', minutes: 10 }
// The rating and side for a new game. `auto` follows the player's own level.
export function chosenOpponent({ rating, color }, level) {
  const you = color === 'random' ? (Math.random() < .5 ? 'w' : 'b') : color
  return { rating: rating === 'auto' ? levelRating(level) : rating, color: you === 'w' ? 'b' : 'w' }
}

// Asks Stockfish for its move whenever it is its turn. This runs for the whole app, so its clock never waits for an open page.
export function useStockfish(match, dispatch) {
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const { opponent, moves, result } = match
  const thinking = !!opponent && !result && sideToMove(match) === opponent.color
  useEffect(() => {
    if (!thinking) return
    let timer = null
    let live = true
    const began = Date.now()
    setError('')
    window.study.opponentMove(moves.map(move => move.lan), opponent.rating).then(uci => {
      if (!live) return
      // An instant answer is hard to follow, so it takes about as long as a quick human move.
      timer = setTimeout(() => dispatch({ type: 'move', after: moves.at(-1)?.after || initialFen, now: Date.now(),
        move: { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] } }), Math.max(0, 450 + Math.random() * 650 - (Date.now() - began)))
    }, failure => { if (live) setError(cleanError(failure)) })
    return () => { live = false; clearTimeout(timer) }
  }, [match.id, thinking, moves, attempt])
  return { thinking, error, retry: () => setAttempt(value => value + 1) }
}

function resultTitle(result, opponent) {
  if (!result.winner) return t('Draw')
  if (opponent) return t(result.winner === opponent.color ? 'Stockfish wins' : 'You win')
  return t(result.winner === 'w' ? 'White wins' : 'Black wins')
}
function clockText(ms) {
  const seconds = Math.ceil(ms / 1000)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

const timeOptions = () => [<option key={0} value={0}>{t('Untimed')}</option>, ...[1, 3, 5, 10, 15, 30].map(n => <option key={n} value={n}>{t('{n} min', { n })}</option>)]

function OpponentFields({ value, level, onChange }) {
  return <>
    <label className="clock-choice">{t('Stockfish’s strength')}
      <select className="setting-select" value={value.rating} onChange={event => onChange({ ...value, rating: event.target.value === 'auto' ? 'auto' : Number(event.target.value) })}>
        <option value="auto">{level ? t('Your level · {n}', { n: levelRating(level) }) : t('Beginner · {n}', { n: levelRating() })}</option>
        {strengths.map(n => <option key={n} value={n}>{n === 3200 ? t('Full strength') : n}</option>)}
      </select></label>
    <label className="clock-choice">{t('Time per player')}
      <select className="setting-select" value={value.minutes} onChange={event => onChange({ ...value, minutes: Number(event.target.value) })}>{timeOptions()}</select></label>
    <div className="clock-choice">{t('Your side')}
      <Segmented value={value.color} onChange={color => onChange({ ...value, color })} label={t('Your side')}
        options={[['w', t('White')], ['random', t('Random')], ['b', t('Black')]]} /></div>
  </>
}

function MatchDialog({ kind, match, send, close, setup }) {
  const ref = useRef(null)
  const [minutes, setMinutes] = useState(match.minutes)
  useEffect(() => { ref.current.showModal() }, [])
  const white = match.opponent ? yourSide(match) === 'w' : match.ply % 2 === 0
  const title = kind === 'new' ? t('New game') : kind === 'resign'
    ? t(white ? 'Resign as White?' : 'Resign as Black?') : t(white ? 'White offers a draw' : 'Black offers a draw')
  function confirm() {
    if (kind === 'new' && setup) setup.onStart()
    else send({ type: kind, minutes })
    close()
  }
  return <dialog ref={ref} aria-labelledby="match-question" onCancel={close}>
    <h2 id="match-question">{title}</h2>
    {kind === 'new' ? <>
      {!!match.moves.length && !match.result && <p>{t('Starting a new game will end this game.')}</p>}
      {setup ? <OpponentFields {...setup} /> : <label className="clock-choice">{t('Time per player')}
        <select className="setting-select" value={minutes} onChange={e => setMinutes(Number(e.target.value))}>{timeOptions()}</select>
      </label>}
    </> : <p>{kind === 'resign' ? t(white ? 'Black will win this game.' : 'White will win this game.')
      : t(white ? 'Black can accept or continue playing.' : 'White can accept or continue playing.')}</p>}
    <div className="actions"><button className="button secondary" autoFocus onClick={close}>{t('Cancel')}</button>
      <button className="button primary" onClick={confirm}>{t(kind === 'new' ? 'Start game' : kind === 'draw' ? 'Accept draw' : 'Resign')}</button></div>
  </dialog>
}

// `setup` is given when Stockfish is the opponent: { value, level, onChange, onStart }.
export function LocalPlay({ mode, onMode, match, dispatch, flipped, setFlipped, setup, engine, savedGame, onReview }) {
  const [dialog, setDialog] = useState(null)
  const [now, setNow] = useState(Date.now)
  const list = useRef(null)
  const { moves, ply, result, minutes, opponent } = match
  const waiting = setup && !opponent
  const last = moves[ply - 1]
  const side = ply % 2 ? 'b' : 'w'
  const live = ply === moves.length
  const send = action => dispatch({ ...action, now: Date.now() })
  useEffect(() => {
    if (!minutes || result) return
    const tick = () => {
      const time = Date.now()
      setNow(time)
      dispatch({ type: 'tick', now: time })
    }
    tick()
    const timer = setInterval(tick, 200)
    return () => clearInterval(timer)
  }, [minutes, result, dispatch, match.started])
  useEffect(() => { if (result) setDialog(null) }, [result])
  useEffect(() => {
    const el = list.current
    const current = el?.querySelector('[aria-current="step"]')
    if (!current) return
    if (current.offsetTop < el.scrollTop) el.scrollTop = current.offsetTop
    else if (current.offsetTop + current.offsetHeight > el.scrollTop + el.clientHeight) el.scrollTop = current.offsetTop + current.offsetHeight - el.clientHeight
  }, [ply])

  const turn = t(side === 'w' ? 'White to move' : 'Black to move')
  function rematch() {
    setFlipped(!flipped)
    send({ type: 'new', minutes, opponent: opponent && { ...opponent, color: yourSide(match) } })
  }
  const canMove = !waiting && !result && (opponent ? live && side !== opponent.color : !minutes || live)
  const playerName = color => opponent ? (color === opponent.color ? 'Stockfish · ' + opponent.rating : t('You')) : t(color === 'w' ? 'White' : 'Black')
  return <div className="match-page">
    <PageTitle title={t('Play')} subtitle={t(setup ? 'Play Stockfish at your level, then review the game with the coach.' : 'Two players on one board')}>
      <Segmented value={mode} onChange={onMode} label={t('Opponent')} options={[['stockfish', 'Stockfish'], ['local', t('Two players')]]} />
    </PageTitle>
    <div className="study-grid match-layout">
      <div className="match-position">
        <div className="table-status" role="status"><span className={'side-stone ' + side} />
          <strong>{result && live ? resultTitle(result, opponent) : engine?.thinking && live ? t('Stockfish is thinking…') : opponent && live ? t('Your move') : turn}</strong>
          <span>{result && live ? t(result.reason) : last?.san.endsWith('+') ? t('Check') : ''}</span>
        </div>
        <Board fen={last?.after || initialFen} orientation={flipped ? 'b' : 'w'} last={last ? [last.from, last.to] : []}
          label="Local chessboard" onMove={canMove ? move => send({ type: 'move', move: move.san }) : undefined} />
        <div className="match-tools">
          <button className="icon-button" title={t('Previous move')} aria-label={t('Previous move')} disabled={!ply} onClick={() => send({ type: 'view', ply: ply - 1 })}><ChevronLeft /></button>
          <span>{last ? Math.ceil(ply / 2) + (ply % 2 ? '. ' : '… ') + last.san : t('Starting position')}</span>
          <button className="icon-button" title={t('Next move')} aria-label={t('Next move')} disabled={live} onClick={() => send({ type: 'view', ply: ply + 1 })}><ChevronRight /></button>
          <button className="button ghost flip" onClick={() => setFlipped(!flipped)}><ArrowLeftRight />{t('Flip board')}</button>
        </div>
      </div>
      <div className="match-details">
        {waiting && <section className="match-sheet match-setup"><h2>{t('New game')}</h2>
          <OpponentFields {...setup} />
          <button className="button primary large" onClick={setup.onStart}><Play />{t('Start game')}</button>
        </section>}
        {engine?.error && <div className="notice" role="alert">{engine.error} <button className="button secondary" onClick={engine.retry}>{t('Retry')}</button></div>}
        {!waiting && !!minutes && <div className="match-clocks">{['w','b'].map(color => {
          const left = timeLeft(match, color, now)
          const running = !result && (moves.length % 2 ? 'b' : 'w') === color
          return <div key={color} className={(running ? 'running ' : '') + (left <= 10000 ? 'low-time' : '')}>
            <span>{playerName(color)}</span><strong>{clockText(left)}</strong>
          </div>
        })}</div>}
        {opponent && !minutes && <p className="match-versus">{t(opponent.color === 'w' ? 'You play Black. Stockfish’s strength: {n}.' : 'You play White. Stockfish’s strength: {n}.', { n: opponent.rating })}</p>}
        {result && <section className="match-result" role="status"><h2>{resultTitle(result, opponent)}</h2>
          <p>{t(result.reason)} · {result.winner === 'w' ? '1–0' : result.winner === 'b' ? '0–1' : '½–½'}</p>
          {savedGame && <><p>{t('Saved to your games. The coach can explain every move and turn your mistakes into practice.')}</p>
            <button className="button primary" onClick={onReview}><Crosshair />{t('Review with the coach')}</button></>}
        </section>}
        {!waiting && <div className="match-actions">
          {result && <button className={'button ' + (savedGame ? 'secondary' : 'primary')} onClick={rematch}><RotateCcw />{t('Rematch')}</button>}
          <button className="button secondary" onClick={() => setDialog('new')}><Plus />{t('New game')}</button>
          {!result && <>
            {!opponent && <button className="button ghost" disabled={!live} onClick={() => setDialog('draw')}><Handshake />{t('Offer draw')}</button>}
            {opponent && !minutes && <button className="button ghost" disabled={!live || moves.length - (engine.thinking ? 1 : 2) < match.from} onClick={() => send({ type: 'undo' })}><Undo2 />{t('Take back')}</button>}
            <button className="button ghost" disabled={!live} onClick={() => setDialog('resign')}><Flag />{t('Resign')}</button>
          </>}
        </div>}
        {!waiting && <section className="match-sheet"><h2>{t('Moves')}</h2>
          {!moves.length ? <p>{t(engine?.thinking ? 'Stockfish begins with the white pieces.' : 'Move a white piece to begin.')}</p> : <>
            {!live && <p>{t(result || minutes || opponent ? 'Use Next move to return to the game.' : 'Play from here to replace the following moves, or step forward.')}</p>}
            <div className="move-grid" ref={list}>{moves.map((move, index) => <button key={index} className={'move' + (ply === index + 1 ? ' active' : '')}
              aria-current={ply === index + 1 ? 'step' : undefined} onClick={() => send({ type: 'view', ply: index + 1 })}>
              <span>{Math.floor(index / 2) + 1}{index % 2 ? '…' : '.'}</span> {move.san}
            </button>)}</div>
          </>}
        </section>}
      </div>
    </div>
    {dialog && <MatchDialog kind={dialog} match={match} send={send} close={() => setDialog(null)} setup={setup} />}
  </div>
}

