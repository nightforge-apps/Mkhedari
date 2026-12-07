import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeftRight, ChevronLeft, ChevronRight, Flag, Handshake, Plus, RotateCcw } from 'lucide-react'
import { Board } from './Board.jsx'
import { PageTitle } from './Overview.jsx'
import { t } from './i18n.mjs'
import { initialFen, timeLeft } from './local-match.mjs'

function resultTitle(result) {
  if (!result.winner) return t('Draw')
  return t(result.winner === 'w' ? 'White wins' : 'Black wins')
}
function clockText(ms) {
  const seconds = Math.ceil(ms / 1000)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

function MatchDialog({ kind, match, send, close }) {
  const ref = useRef(null)
  const [minutes, setMinutes] = useState(match.minutes)
  useEffect(() => { ref.current.showModal() }, [])
  const white = match.ply % 2 === 0
  const title = kind === 'new' ? t('New game') : kind === 'resign'
    ? t(white ? 'Resign as White?' : 'Resign as Black?') : t(white ? 'White offers a draw' : 'Black offers a draw')
  function confirm() {
    send({ type: kind, minutes })
    close()
  }
  return <dialog ref={ref} aria-labelledby="match-question" onCancel={close}>
    <h2 id="match-question">{title}</h2>
    {kind === 'new' ? <>
      {!!match.moves.length && !match.result && <p>{t('Starting a new game will end this game.')}</p>}
      <label className="clock-choice">{t('Time per player')}
        <select className="setting-select" value={minutes} onChange={e => setMinutes(Number(e.target.value))}>
          <option value={0}>{t('Untimed')}</option>
          {[1, 3, 5, 10].map(n => <option key={n} value={n}>{t('{n} min', { n })}</option>)}
        </select>
      </label>
    </> : <p>{kind === 'resign' ? t(white ? 'Black will win this game.' : 'White will win this game.')
      : t(white ? 'Black can accept or continue playing.' : 'White can accept or continue playing.')}</p>}
    <div className="actions"><button className="button secondary" autoFocus onClick={close}>{t('Cancel')}</button>
      <button className="button primary" onClick={confirm}>{t(kind === 'new' ? 'Start game' : kind === 'draw' ? 'Accept draw' : 'Resign')}</button></div>
  </dialog>
}

export function LocalPlay({ match, dispatch, flipped, setFlipped }) {
  const [dialog, setDialog] = useState(null)
  const [now, setNow] = useState(Date.now)
  const list = useRef(null)
  const { moves, ply, result, minutes } = match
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
    send({ type: 'new', minutes })
  }
  return <div className="match-page">
    <PageTitle title={t('Local game')} subtitle={t('Two players on one board')} />
    <div className="study-grid match-layout">
      <div className="match-position">
        <div className="table-status" role="status"><span className={'side-stone ' + side} />
          <strong>{result && live ? resultTitle(result) : turn}</strong>
          <span>{result && live ? t(result.reason) : last?.san.endsWith('+') ? t('Check') : ''}</span>
        </div>
        <Board fen={last?.after || initialFen} orientation={flipped ? 'b' : 'w'} last={last ? [last.from, last.to] : []}
          label="Local chessboard" onMove={!result && (!minutes || live) ? move => send({ type: 'move', move: move.san }) : undefined} />
        <div className="match-tools">
          <button className="icon-button" title={t('Previous move')} aria-label={t('Previous move')} disabled={!ply} onClick={() => send({ type: 'view', ply: ply - 1 })}><ChevronLeft /></button>
          <span>{last ? Math.ceil(ply / 2) + (ply % 2 ? '. ' : '… ') + last.san : t('Starting position')}</span>
          <button className="icon-button" title={t('Next move')} aria-label={t('Next move')} disabled={live} onClick={() => send({ type: 'view', ply: ply + 1 })}><ChevronRight /></button>
          <button className="button ghost flip" onClick={() => setFlipped(!flipped)}><ArrowLeftRight />{t('Flip board')}</button>
        </div>
      </div>
      <div className="match-details">
        {!!minutes && <div className="match-clocks">{['w','b'].map(color => {
          const left = timeLeft(match, color, now)
          const running = !result && (moves.length % 2 ? 'b' : 'w') === color
          return <div key={color} className={(running ? 'running ' : '') + (left <= 10000 ? 'low-time' : '')}>
            <span>{t(color === 'w' ? 'White' : 'Black')}</span><strong>{clockText(left)}</strong>
          </div>
        })}</div>}
        {result && <section className="match-result" role="status"><h2>{resultTitle(result)}</h2>
          <p>{t(result.reason)} · {result.winner === 'w' ? '1–0' : result.winner === 'b' ? '0–1' : '½–½'}</p>
        </section>}
        <div className="match-actions">
          {result && <button className="button primary" onClick={rematch}><RotateCcw />{t('Rematch')}</button>}
          <button className="button secondary" onClick={() => setDialog('new')}><Plus />{t('New game')}</button>
          {!result && <>
            <button className="button ghost" disabled={!live} onClick={() => setDialog('draw')}><Handshake />{t('Offer draw')}</button>
            <button className="button ghost" disabled={!live} onClick={() => setDialog('resign')}><Flag />{t('Resign')}</button>
          </>}
        </div>
        <section className="match-sheet"><h2>{t('Moves')}</h2>
          {!moves.length ? <p>{t('Move a white piece to begin.')}</p> : <>
            {!live && <p>{t(result || minutes ? 'Use Next move to return to the game.' : 'Play from here to replace the following moves, or step forward.')}</p>}
            <div className="move-grid" ref={list}>{moves.map((move, index) => <button key={index} className={'move' + (ply === index + 1 ? ' active' : '')}
              aria-current={ply === index + 1 ? 'step' : undefined} onClick={() => send({ type: 'view', ply: index + 1 })}>
              <span>{Math.floor(index / 2) + 1}{index % 2 ? '…' : '.'}</span> {move.san}
            </button>)}</div>
          </>}
        </section>
      </div>
    </div>
    {dialog && <MatchDialog kind={dialog} match={match} send={send} close={() => setDialog(null)} />}
  </div>
}

