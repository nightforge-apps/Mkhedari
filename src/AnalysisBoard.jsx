import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { ChevronLeft, ChevronRight, RefreshCw, Undo2 } from 'lucide-react'
import { Board } from './Board.jsx'
import { CoachCard } from './Coach.jsx'
import { EnginePanel, useEngineLines, useMoveFeedback } from './EnginePanel.jsx'
import { EvalBar, scoreLabel } from './EvalBar.jsx'
import { gameSite } from './accounts.mjs'
import { gameMode, outcomeName, PageTitle, siteOptions, versus } from './Overview.jsx'
import { t } from './i18n.mjs'
import { coachMove } from './move-coach.mjs'

const historyKeys = { ArrowLeft: 'previous', ArrowRight: 'next', Home: 'first', End: 'last' }

// Opens one of the imported games on the free analysis board.
function YourGames({ games, names, busy, onSync, onConnect, open }) {
  return <section className="match-sheet analysis-tracker">
    <h2>{t('Your games')}</h2>
    <div className="tracker-games">
      {siteOptions.map(([site, label]) => {
        const list = games.filter(game => gameSite(game) === site)
        return !names[site] ? <button key={site} className="button secondary" onClick={() => onConnect(site)}>{t(site === 'lichess' ? 'Connect Lichess' : 'Connect Chess.com')}</button>
          : list.length ? <select key={site} aria-label={label} value="" onChange={event => open(list.find(game => game.id === event.target.value))}>
            <option value="" disabled>{label + ' · ' + names[site]}</option>
            {list.slice(0, 50).map(game => <option key={game.id} value={game.id}>{[versus(game), outcomeName(game.outcome), gameMode(game)].join(' · ')}</option>)}
          </select> : <span key={site}>{label} · {t('No recent games.')}</span>
      })}
      {(names.chesscom || names.lichess) && <button className="button secondary" disabled={busy} onClick={onSync}><RefreshCw size={15} className={busy ? 'spin' : ''} /> {t('Sync new games')}</button>}
    </div>
  </section>
}

export function AnalysisBoard({ session, setSession, library, games, names, syncing, onSync, onConnect, saveGame }) {
  const { moves, ply, title, original } = session
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [flipped, setFlipped] = useState(false)
  const moveList = useRef(null)
  const positionPanel = useRef(null)
  const last = moves[ply - 1]
  const fen = last?.after || moves[0]?.before || DEFAULT_POSITION
  const evaluation = useMoveFeedback(fen, last)
  const engine = useEngineLines(fen)
  // Both sides are the reader's here, so the coach always speaks to whoever moved.
  const advice = useMemo(() => last && evaluation?.cls && engine ? coachMove({ fen: last.before, move: last.lan, cls: evaluation.cls, after: evaluation.score,
    best: { uci: evaluation.bestUci, san: evaluation.best }, replyPv: [last.lan, ...(engine.lines?.[0]?.moves || [])] }) : null, [last, evaluation, engine])
  const position = new Chess(fen)
  const orientation = flipped ? 'b' : 'w'
  const go = index => setSession(previous => ({ ...previous, ply: index }))

  useEffect(() => {
    function onKey(event) {
      const action = historyKeys[event.key]
      if (!action || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (document.querySelector('dialog[open]') || event.target.closest?.('input, textarea, select, .promotion') || event.target.isContentEditable) return
      event.preventDefault()
      setSession(previous => {
        const { moves, ply } = previous
        const next = action === 'first' ? 0 : action === 'last' ? moves.length
          : Math.max(0, Math.min(moves.length, ply + (action === 'previous' ? -1 : 1)))
        return next === ply ? previous : { ...previous, ply: next }
      })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setSession])

  useLayoutEffect(() => {
    const list = moveList.current
    const current = list?.querySelector('[aria-current="step"]')
    if (!list) return
    if (!ply) list.scrollTop = 0
    else if (current && current.offsetTop < list.scrollTop) list.scrollTop = current.offsetTop
    else if (current && current.offsetTop + current.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = current.offsetTop + current.offsetHeight - list.clientHeight
    }
  }, [moves, ply])

  function play(move) {
    if (moves[ply]?.lan === move.lan) {
      go(ply + 1)
      return
    }
    const mainLine = original || (session.imported ? { moves, ply } : null)
    setSession({
      ...session, moves: [...moves.slice(0, ply), move], ply: ply + 1,
      original: mainLine && { ...mainLine, ply: Math.min(mainLine.ply, ply) }
    })
  }

  function returnToGame() {
    setSession({ ...session, moves: original.moves, ply: original.ply, original: null })
    positionPanel.current?.focus({ preventScroll: true })
  }

  function load(pgn, store = false) {
    try {
      if (pgn.length > 180000) throw Error()
      const chess = new Chess()
      chess.loadPgn(pgn.trim())
      const history = chess.history({ verbose: true })
      if (!history.length) throw Error()
      const headers = chess.getHeaders()
      const title = headers.White && headers.White !== '?' ? headers.White + ' – ' + (headers.Black || '?') : history.slice(0, 6).map(move => move.san).join(' ')
      if (store) saveGame({ title, pgn: chess.pgn() })
      setSession({ moves: history, ply: 0, title, imported: true })
      positionPanel.current?.focus({ preventScroll: true })
      setError('')
      setText('')
    } catch { setError('Could not read this PGN.') }
  }
  const status = position.isCheckmate() ? 'Checkmate' : position.isDraw() ? 'Draw' : position.turn() === 'w' ? 'White to move' : 'Black to move'
  return <div className="match-page analysis-page">
    <PageTitle title={t('Analysis board')} />
    <YourGames games={games} names={names} busy={syncing} onSync={onSync} onConnect={onConnect} open={game => load(game.pgn)} />
    <div className="study-grid match-layout">
      <div className="match-position" ref={positionPanel} tabIndex={-1} onPointerDown={event => {
        // Pointer play leaves the history shortcuts active. Tab into the grid to play by keyboard.
        if (event.button === 0 && event.target.closest('.square[data-square]')) {
          event.preventDefault()
          event.currentTarget.focus({ preventScroll: true })
        }
      }}>
        <div className="table-status"><span className={'side-stone ' + position.turn()} /><strong>{t(status)}</strong></div>
        <div className="board-with-eval">
          <EvalBar score={evaluation?.score} pending={!evaluation} orientation={orientation} />
          <Board fen={fen} orientation={orientation} last={last ? [last.from, last.to] : []}
            badge={last && evaluation?.cls ? { square: last.to, cls: evaluation.cls } : null} tint={last && evaluation?.cls}
            arrows={engine?.lines?.length ? [{ from: engine.lines[0].moves[0].slice(0, 2), to: engine.lines[0].moves[0].slice(2, 4) }] : []}
            onMove={position.isGameOver() ? undefined : play} />
        </div>
        <div className="match-tools">
          <button className="icon-button" disabled={!ply} aria-label={t('Previous move')} title={t('Previous move') + ' (←)'}
            aria-keyshortcuts="ArrowLeft" onClick={() => go(ply - 1)}><ChevronLeft /></button>
          <span>{last?.san || t('Starting position')}</span>
          <button className="icon-button" disabled={ply === moves.length} aria-label={t('Next move')} title={t('Next move') + ' (→)'}
            aria-keyshortcuts="ArrowRight" onClick={() => go(ply + 1)}><ChevronRight /></button>
          <button className="button ghost flip" onClick={() => setFlipped(!flipped)}>{t('Flip board')}</button>
        </div>
      </div>
      <div className="match-details">
        {last && evaluation?.cls && <CoachCard san={last.san} cls={evaluation.cls} advice={advice} score={scoreLabel(evaluation.score, 'w')} />}
        <section className="match-sheet" aria-live="polite">
          <EnginePanel fen={fen} engine={engine} onPlay={([uci]) => play(new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }))} />
        </section>
        <section className="match-sheet"><div className="section-head"><h2>{title || t('Moves')}</h2>
          <button className="button ghost" onClick={() => setSession({ moves: [], ply: 0 })}>{t('New game')}</button></div>
          {original && <div className="analysis-variation">
            <strong>{t('Test variation')}</strong>
            <button className="button secondary" onClick={returnToGame}><Undo2 size={16} />{t('Return to original game')}</button>
          </div>}
          <div className="move-grid" ref={moveList}>{moves.map((move, i) => <button key={i} className={'move' + (ply === i+1 ? ' active' : '')}
            aria-current={ply === i+1 ? 'step' : undefined} onClick={() => go(i+1)}>{move.before.split(' ')[5]}{move.color === 'w' ? '. ' : '… '}{move.san}</button>)}</div>
        </section>
        <section className="match-sheet analysis-import"><h2>{t('Import PGN')}</h2>
          <textarea aria-label={t('Paste PGN')} placeholder={t('Paste PGN')} value={text} maxLength={180000} onChange={e => setText(e.target.value)} />
          <div className="match-actions"><button className="button primary" disabled={!text.trim()} onClick={() => load(text, true)}>{t('Import PGN')}</button>
            <label className="button secondary analysis-file">{t('Open PGN file')}<input type="file" accept=".pgn,.txt" onChange={async e => {
              const file = e.target.files[0]
              e.target.value = ''
              if (!file) return
              try { if (file.size > 720000) throw Error(); load(await file.text(), true) } catch { setError('Could not read this PGN.') }
            }} /></label></div>
          {error && <p role="alert">{t(error)}</p>}
          {!!library.length && <select aria-label={t('Imported games')} value="" onChange={e => load(library[Number(e.target.value)].pgn)}>
            <option value="" disabled>{t('Imported games')}</option>{library.map((game,i) => <option key={i} value={i}>{game.title}</option>)}</select>}
        </section>
      </div>
    </div>
  </div>
}
