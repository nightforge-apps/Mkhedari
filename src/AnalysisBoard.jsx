import React, { useEffect, useState } from 'react'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { Board } from './Board.jsx'
import { PageTitle } from './Overview.jsx'
import { t } from './i18n.mjs'

function LichessTracker({ account, save, open }) {
  const [name, setName] = useState(account?.name || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function sync() {
    setBusy(true)
    setError('')
    try { save(await window.study.lichess(name.trim())) }
    catch (failure) {
      setError(failure.message.includes('404') ? 'Account not found.' : failure.message.includes('429') ? 'Try again in a few minutes.' : 'Could not refresh Lichess.')
    } finally { setBusy(false) }
  }
  useEffect(() => {
    if (account && Date.now() - account.syncedAt > 3600000) void sync()
  }, [])
  return <section className="match-sheet analysis-tracker">
    <h2>Lichess{account && ' · ' + account.name}</h2>
    <form onSubmit={event => { event.preventDefault(); void sync() }}>
      <input aria-label={t('Lichess username')} placeholder={t('Lichess username')} value={name} required pattern="[a-zA-Z0-9_\-]{2,30}" maxLength={30}
        disabled={busy} onChange={event => setName(event.target.value)} />
      <button className="button secondary" disabled={busy}><RefreshCw size={15}/>{busy ? t('Importing…') : t('Sync new games')}</button>
    </form>
    {account && <div className="tracker-games">
      <span>{Object.entries(account.ratings).map(([mode, value]) => t(mode[0].toUpperCase() + mode.slice(1)) + ' ' + value).join(' · ')}</span>
      {account.games.length ? <select aria-label={t('Recent games')} value="" onChange={e => open(account.games.find(game => game.id === e.target.value))}>
        <option value="" disabled>{t('Recent games')}</option>{account.games.map(game => <option value={game.id} key={game.id}>{game.title}</option>)}
      </select> : <span>{t('No recent games.')}</span>}
    </div>}
    {error && <p role="alert">{t(error)}</p>}
  </section>
}

export function AnalysisBoard({ session, setSession, library, account, saveAccount, saveGame }) {
  const { moves, ply, title } = session
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [flipped, setFlipped] = useState(false)
  const last = moves[ply - 1]
  const fen = last?.after || moves[0]?.before || DEFAULT_POSITION
  const position = new Chess(fen)
  const go = index => setSession(previous => ({ ...previous, ply: index }))
  useEffect(() => {
    if (!last) return
    let active = true
    const timer = setTimeout(async () => {
      try {
        const result = await window.study.localMove(last.before, last.lan)
        const best = new Chess(last.before).move(result.best).san
        if (active) setFeedback({ last, best, quality: result.best === last.lan ? 'Best' : result.good ? 'Good move' : result.quality || 'Inaccuracy' })
      } catch { if (active) setFeedback({ last, error: true }) }
    }, 180)
    return () => { active = false; clearTimeout(timer) }
  }, [last])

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
      setSession({ moves: history, ply: 0, title })
      setError('')
      setText('')
    } catch { setError('Could not read this PGN.') }
  }
  const status = position.isCheckmate() ? 'Checkmate' : position.isDraw() ? 'Draw' : position.turn() === 'w' ? 'White to move' : 'Black to move'
  return <div className="match-page analysis-page">
    <PageTitle title={t('Analysis board')} />
    <LichessTracker account={account} save={saveAccount} open={game => load(game.pgn)} />
    <div className="study-grid match-layout">
      <div className="match-position">
        <div className="table-status"><span className={'side-stone ' + position.turn()} /><strong>{t(status)}</strong></div>
        <Board fen={fen} orientation={flipped ? 'b' : 'w'} last={last ? [last.from,last.to] : []}
          onMove={position.isGameOver() ? undefined : move => setSession({ ...session, moves: [...moves.slice(0, ply), move], ply: ply + 1 })} />
        <div className="match-tools">
          <button className="icon-button" disabled={!ply} aria-label={t('Previous move')} onClick={() => go(ply - 1)}><ChevronLeft /></button>
          <span>{last?.san || t('Starting position')}</span>
          <button className="icon-button" disabled={ply === moves.length} aria-label={t('Next move')} onClick={() => go(ply + 1)}><ChevronRight /></button>
          <button className="button ghost flip" onClick={() => setFlipped(!flipped)}>{t('Flip board')}</button>
        </div>
      </div>
      <div className="match-details">
        <section className="match-sheet" aria-live="polite"><h2>Stockfish</h2>
          {!last ? <p>{t('Play a move or step through a game.')}</p> : feedback?.last !== last ? <p>{t('Analyzing move…')}</p> :
            feedback.error ? <p>{t('Move analysis failed.')}</p> : <><p><strong>{last.san} · {t(feedback.quality)}</strong></p>
              {feedback.best !== last.san && <p>{t('Best was {move}.', { move: feedback.best })}</p>}</>}
        </section>
        <section className="match-sheet"><div className="section-head"><h2>{title || t('Moves')}</h2>
          <button className="button ghost" onClick={() => setSession({ moves: [], ply: 0 })}>{t('New game')}</button></div>
          <div className="move-grid">{moves.map((move, i) => <button key={i} className={'move' + (ply === i+1 ? ' active' : '')}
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
