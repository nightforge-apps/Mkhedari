import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ArrowLeft, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Crosshair, Download, FlipVertical2, ListTree, Play, ShieldCheck, Star, Swords, Target, Undo2 } from 'lucide-react'
import { Avatar } from './Account.jsx'
import { Board, pieceImage } from './Board.jsx'
import { ClassIcon, moveClasses } from './classes.jsx'
import { CoachCard } from './Coach.jsx'
import { EnginePanel, useEngineLines, useMoveFeedback } from './EnginePanel.jsx'
import { EvalBar, scoreLabel } from './EvalBar.jsx'
import { EvalGraph } from './EvalGraph.jsx'
import { reviewSections } from './explain.mjs'
import { Explanation, moveSection } from './Explanation.jsx'
import { countClasses, gameInfo, gameSummary, phaseAccuracy, replayGame } from './game-report.mjs'
import { t, translateText } from './i18n.mjs'
import { coachMove } from './move-coach.mjs'
import { gameMode, outcomeName, Segmented, siteName, versus } from './Overview.jsx'
import { usePreferences } from './preferences.jsx'
import { GameTime } from './Progress.jsx'

const tally = ['book', 'brilliant', 'great', 'best', 'excellent', 'good', 'inaccuracy', 'mistake', 'miss', 'blunder']
const listed = ['brilliant', 'great', 'best', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder']
const glyphs = { w: { n: '♘', b: '♗', r: '♖', q: '♕', k: '♔' }, b: { n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' } }
const other = color => color === 'w' ? 'b' : 'w'

function clockLabel(seconds) {
  const whole = Math.floor(seconds)
  const pad = value => String(value).padStart(2, '0')
  const hours = Math.floor(whole / 3600)
  return (hours ? hours + ':' + pad(Math.floor(whole / 60) % 60) : Math.floor(whole / 60)) + ':' + pad(whole % 60)
}

function playUcis(fen, ucis) {
  const chess = new Chess(fen)
  const moves = []
  for (const uci of ucis) {
    try { moves.push(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })) } catch { break }
  }
  return moves
}

function PlayerStrip({ color, name, rating, account, state, active }) {
  const { set } = usePreferences().pieces
  const lead = color === 'w' ? state.balance : -state.balance
  const clock = state.clocks[color]
  return <div className="player-strip">
    <Avatar account={account} username={name} size={34} />
    <div className="player-text"><span><strong>{name}</strong>{rating && <small>({rating})</small>}</span>
      <span className="captured" aria-hidden="true">{state.captured[color].map((type, index, all) => <img key={index} className={index && all[index - 1] !== type ? 'gap' : ''}
        src={pieceImage({ color: other(color), type }, set)} alt="" />)}{lead > 0 && <small>+{lead}</small>}</span></div>
    {clock !== null && <span className={'player-clock ' + color + (active ? ' active' : '')}>{clockLabel(clock)}</span>}
  </div>
}

function AccuracyRing({ value }) {
  return <span className="accuracy-ring" style={{ '--share': (value ?? 0) / 100 }}><strong>{value ?? '—'}</strong></span>
}

function Summary({ game, info, report, moves, names, busy, progress, onJump, onMoment, onAnalyze, onReplay }) {
  const you = game.color
  const them = other(you)
  const counts = useMemo(() => countClasses(report.moves), [report])
  const phases = useMemo(() => phaseAccuracy(moves, report.moves), [report, moves])
  const turning = report.moments.reduce((worst, moment) => !worst || report.moves[moment.ply].drop > report.moves[worst.ply].drop ? moment : worst, null)
  const count = (cls, side) => <button type="button" disabled={!counts[cls]?.[side]} style={{ color: moveClasses[cls].color }} onClick={() => onJump(cls, side)}
    aria-label={names[side] + ' · ' + t('Jump to: {label}', { label: t(moveClasses[cls].label) }) + ' · ' + (counts[cls]?.[side] || 0)}>{counts[cls]?.[side] || 0}</button>
  return <div className="report-scroll">
    <p className="report-verdict">{gameSummary(game, report).map(({ text, vars }) => t(text, vars)).join(' ')}</p>
    <div className="report-accuracy">
      <AccuracyRing value={report.accuracy[you]} /><span>{t('Accuracy')}</span><AccuracyRing value={report.accuracy[them]} />
      <strong title={names[you]}>{names[you]}</strong><span className={'result-word ' + game.outcome.toLowerCase()}>{outcomeName(game.outcome)}</span><strong title={names[them]}>{names[them]}</strong>
      {(info.players[you].rating || info.players[them].rating) && <>
        <span className="rating-chip">{info.players[you].rating ?? '—'}</span><span>{t('Rating')}</span><span className="rating-chip">{info.players[them].rating ?? '—'}</span></>}
    </div>
    <div className="report-table">{phases.map(row => <div key={row.phase}><span>{row[you] ?? '—'}</span><span>{t(row.phase)}</span><span>{row[them] ?? '—'}</span></div>)}</div>
    <div className="report-table tally">{tally.map(cls => <div key={cls}>
      {count(cls, you)}<span><ClassIcon cls={cls} size={20} /> {t(moveClasses[cls].label)}</span>{count(cls, them)}</div>)}</div>
    <div className="report-moments"><h3>{t('Turning points')}</h3>
      {report.moments.length ? report.moments.map(moment => <button type="button" key={moment.ply} className="moment-row" onClick={() => onMoment(moment.ply)}>
        <ClassIcon cls={report.moves[moment.ply].cls} size={20} /><strong>{moment.moveNumber}{game.color === 'w' ? '. ' : '… '}{moment.played}</strong><span>{t(moment.theme)}</span><ChevronRight size={16} />
      </button>) : <p>{t('No major turning points surfaced in your moves.')}</p>}
      {turning && <button type="button" className="button secondary" onClick={() => onReplay(turning.ply)}><Swords size={16} /> {t('Replay from move {n} against Stockfish', { n: turning.moveNumber })}</button>}
    </div>
    <GameTime game={game} report={report} onMove={onMoment} />
    {report.version < 4 && <button type="button" className="button ghost rerun" onClick={onAnalyze} disabled={busy}>
      {progress ? <span className="spinner" /> : <Crosshair size={16} />} {progress ? t(progress.stage) : t('Analyze again to find great moves')}</button>}
  </div>
}

function AnalyzeCard({ outdated, busy, progress, onAnalyze }) {
  const share = progress?.total ? Math.round(progress.done / progress.total * 100) : 0
  return <div className="analyze-card">
    <h2>{t(outdated ? 'This report is out of date' : 'Game report')}</h2>
    <p>{t(outdated ? 'This game was analyzed before move-by-move feedback existed. Analyze it again to label every move.'
      : 'Stockfish grades every move, draws the evaluation graph and scores both players.')}</p>
    {progress ? <div role="status"><div className="progress-track"><div style={{ width: Math.max(3, share) + '%' }} /></div><small>{t(progress.stage)} · {share}%</small></div>
      : <button type="button" className="button primary" onClick={onAnalyze} disabled={busy}><Crosshair size={17} /> {t(outdated ? 'Analyze again' : 'Analyze game')}</button>}
    <p className="fair-note"><ShieldCheck size={14} /> {t('Analysis is only available for finished games.')}</p>
  </div>
}

export function Review({ game, report, account, progress, busy, favorite, onBack, onAnalyze, onPractice, onReplay, onFavorite, onExport }) {
  const { moves, states } = useMemo(() => replayGame(game), [game.pgn])
  const info = useMemo(() => gameInfo(game), [game.pgn, game.color])
  const detailed = report?.version >= 2 && Array.isArray(report.moves)
  const [cursor, setCursor] = useState(0)
  const [view, setView] = useState(detailed ? 'summary' : 'moves')
  const [variation, setVariation] = useState(null)
  const [explain, setExplain] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const moveList = useRef(null)
  const boardPanel = useRef(null)
  const sampleGame = game.timeClass === 'sample'
  const names = { [game.color]: sampleGame ? t('You') : info.you.name, [other(game.color)]: t(game.opponent) }
  const line = variation?.moves
  const last = variation ? line[variation.cursor - 1] : moves[cursor - 1]
  const fen = last?.after || (variation ? variation.fen : moves[0].before)
  const current = detailed && cursor > 0 && !variation ? report.moves[cursor - 1] : null
  const moment = current && [...report.moments, ...(report.drills || [])].find(item => item.ply === current.ply)
  const feedback = useMoveFeedback(fen, last, !!variation)
  const engine = useEngineLines(fen, view === 'engine' || !!variation?.own)
  const orientation = flipped ? other(game.color) : game.color
  const score = variation ? feedback?.score : report?.scores?.[cursor]
  // What the coach says about the shown move. In your own line it waits for Stockfish's grade and reply.
  const advice = useMemo(() => {
    if (current) return coachMove({ ...current, fen: moves[cursor - 1].before, move: current.lan, mine: current.color === game.color,
      before: report.scores[cursor - 1], after: report.scores[cursor] })
    if (!last || !variation || (variation.own && (!feedback?.cls || !engine))) return null
    return coachMove({ fen: last.before, move: last.lan, mine: last.color === game.color, after: feedback?.score,
      cls: variation.own ? feedback.cls : null, best: variation.own ? { uci: feedback.bestUci, san: feedback.best } : null,
      replyPv: variation.own ? [last.lan, ...(engine.lines?.[0]?.moves || [])] : line.slice(variation.cursor - 1).map(move => move.lan) })
  }, [current, last, variation, feedback, engine, report, game.color])
  const grade = variation ? (variation.own ? feedback?.cls : null) : current?.cls
  const gameOver = useMemo(() => new Chess(fen).isGameOver(), [fen])
  const hint = view === 'engine' ? engine?.lines?.[0]?.moves[0] : current?.best?.uci
  const arrows = hint ? [{ from: hint.slice(0, 2), to: hint.slice(2, 4) }] : []

  // Show the finished report as soon as an analysis completes.
  const analyzedAt = useRef(report?.analyzedAt)
  useEffect(() => {
    if (!detailed || analyzedAt.current === report.analyzedAt) return
    analyzedAt.current = report.analyzedAt
    setVariation(null)
    setView('summary')
  }, [report, detailed])

  function goTo(ply) {
    setVariation(null)
    setCursor(Math.max(0, Math.min(moves.length, ply)))
  }
  function step(delta) {
    if (!variation) goTo(cursor + delta)
    else if (variation.cursor + delta <= 0) setVariation(null)
    else setVariation({ ...variation, cursor: Math.min(line.length, variation.cursor + delta) })
  }
  function openMove(ply) {
    goTo(ply)
    if (view === 'summary') setView('moves')
  }
  function jumpTo(cls, color) {
    const matches = report.moves.filter(item => item.cls === cls && item.color === color)
    if (matches.length) goTo((matches.find(item => item.ply + 1 > cursor) || matches[0]).ply + 1)
  }
  function showLine(title, from, ucis, start = 1) {
    const played = playUcis(from, ucis)
    if (played.length) setVariation({ title, fen: from, moves: played, cursor: Math.min(start, played.length) })
  }
  // Playing the game's own move steps forward; anything else starts a line that Stockfish grades.
  function play(move) {
    const next = variation ? line[variation.cursor] : moves[cursor]
    if (view === 'summary') setView('moves')
    if (next?.lan === move.lan) step(1)
    else setVariation({ title: 'Your line', own: true, fen: variation?.fen || fen,
      moves: [...(variation ? line.slice(0, variation.cursor) : []), move], cursor: (variation?.cursor || 0) + 1 })
  }

  const keys = useRef(null)
  keys.current = event => {
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || document.querySelector('dialog[open]') || event.target.closest?.('input, textarea, select, .promotion, [role=radiogroup]')) return
    const action = { ArrowLeft: () => step(-1), ArrowRight: () => step(1), Home: () => goTo(0), End: () => goTo(moves.length) }[event.key]
    if (!action) return
    event.preventDefault()
    action()
  }
  useEffect(() => {
    const onKey = event => keys.current(event)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    const list = moveList.current
    const item = list?.querySelector('.move.active')
    if (!list) return
    if (!item) { list.scrollTop = 0; return }
    const row = item.parentElement
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop - 4
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight + 4
  }, [cursor, view])

  const rows = []
  moves.forEach((move, index) => {
    if (move.color === 'w' || !rows.length) rows.push({ number: move.before.split(' ')[5], w: null, b: null })
    rows.at(-1)[move.color] = index
  })
  const moveButton = index => {
    if (index === null) return <span />
    const move = moves[index]
    const cls = detailed ? report.moves[index].cls : null
    const active = cursor === index + 1 && !variation
    const glyph = move.piece !== 'p' && !move.san.startsWith('O') ? glyphs[move.color][move.piece] : null
    return <button type="button" className={'move' + (active ? ' active' : '')} aria-current={active ? 'step' : undefined} aria-label={move.san + (cls ? ' · ' + t(moveClasses[cls].label) : '')}
      onClick={() => goTo(index + 1)} style={['brilliant', 'great', 'mistake', 'miss', 'blunder'].includes(cls) ? { color: moveClasses[cls].color } : undefined}>
      <span>{glyph && <i aria-hidden="true">{glyph}</i>}{glyph ? move.san.slice(1) : move.san}</span>{listed.includes(cls) && <ClassIcon cls={cls} size={17} />}</button>
  }
  const strip = color => <PlayerStrip color={color} name={names[color]} rating={info.players[color].rating} account={color === game.color && !sampleGame ? account : null}
    state={states[cursor]} active={fen.split(' ')[1] === color} />
  const tabs = [detailed && ['summary', t('Report')], ['moves', t('Moves')], ['engine', t('Engine')]].filter(Boolean)
  const atStart = !variation && !cursor
  const atEnd = variation ? variation.cursor === line.length : cursor === moves.length
  const canPractice = current?.color === game.color && moment

  return <div className="game-report">
    <header className="report-header">
      <button type="button" className="icon-button" onClick={onBack} title={t('Your games')} aria-label={t('Back to your games')}><ArrowLeft size={18} /></button>
      <div><h1>{versus(game)}</h1><p>{[game.opening?.name || t('Unclassified opening'), gameMode(game), info.timeControl?.label, siteName(game)].filter(Boolean).join(' · ')}</p></div>
      <button type="button" className={'icon-button favorite-toggle' + (favorite ? ' on' : '')} aria-pressed={!!favorite} onClick={onFavorite}
        title={t(favorite ? 'In favorites' : 'Add to favorites')} aria-label={t(favorite ? 'In favorites' : 'Add to favorites')}><Star size={18} fill={favorite ? 'currentColor' : 'none'} /></button>
      <button type="button" className="icon-button" onClick={onExport} title={t('Save as PGN')} aria-label={t('Save as PGN')}><Download size={18} /></button>
      <button type="button" className="icon-button" onClick={() => setFlipped(!flipped)} title={t('Flip board')} aria-label={t('Flip board')}><FlipVertical2 size={18} /></button>
    </header>
    <div className="report-layout">
      <div className="report-board" ref={boardPanel} tabIndex={-1} onPointerDown={event => {
        // Keep the arrow keys on the game after playing with the mouse; Tab into the board to move by keyboard.
        if (event.button === 0 && event.target.closest('.square[data-square]')) {
          event.preventDefault()
          event.currentTarget.focus({ preventScroll: true })
        }
      }}>
        {strip(other(orientation))}
        <div className="board-with-eval">
          {(report || variation) && <EvalBar score={score} pending={!!variation && !feedback} orientation={orientation} />}
          <Board fen={fen} last={last ? [last.from, last.to] : []} orientation={orientation} label="Game position" arrows={arrows}
            badge={grade && last ? { square: last.to, cls: grade } : null} tint={grade} onMove={gameOver ? undefined : play} />
        </div>
        {strip(orientation)}
      </div>
      <section className="panel report-panel" aria-label={t('Game report')}>
        <Segmented value={view} onChange={setView} label={t('Game report')} options={tabs} />
        {detailed && <EvalGraph scores={report.scores} review={report.moves} cursor={cursor} onSeek={goTo} />}
        {view === 'summary' && detailed && <Summary game={game} info={info} report={report} moves={moves} names={names} busy={busy} progress={progress}
          onJump={jumpTo} onMoment={ply => openMove(ply + 1)} onAnalyze={onAnalyze} onReplay={ply => onReplay(moves.slice(0, ply).map(move => move.san))} />}
        {view !== 'summary' && !detailed && !variation && view !== 'engine' && <AnalyzeCard outdated={!!report} busy={busy} progress={progress} onAnalyze={onAnalyze} />}
        {view !== 'summary' && variation && <CoachCard san={last.san} cls={variation.own ? feedback?.cls : null} note={variation.title} advice={advice}
          score={feedback?.score ? scoreLabel(feedback.score, 'w') : '…'}>
          {explain && <Explanation sections={[moveSection(last.before, last.lan, '{move}', { san: last.san })]} />}
          <div className="move-card-actions"><button type="button" onClick={() => setVariation(null)}><Undo2 size={15} /> {t('Return to game')}</button>
            <button type="button" aria-expanded={explain} onClick={() => setExplain(!explain)}><ListTree size={15} /> {t('More details')}</button></div>
        </CoachCard>}
        {view === 'moves' && current && <CoachCard san={current.san} cls={current.cls} advice={advice} score={scoreLabel(report.scores[cursor], 'w')}
          position={{ before: report.scores[cursor - 1], after: report.scores[cursor], color: game.color }}>
          {explain && <>
            <Explanation sections={reviewSections(moves[cursor - 1].before, moves[cursor - 1].lan, current, { after: report.scores[cursor] }, current.color === game.color)} />
            {canPractice && <p>{translateText(moment.explanation)} {t(moment.takeaway)}</p>}</>}
          <div className="move-card-actions">
            <button type="button" aria-expanded={explain} onClick={() => setExplain(!explain)}><ListTree size={15} /> {t('More details')}</button>
            {current.best && <button type="button" onClick={() => showLine('Best line', moves[cursor - 1].before, current.bestPv)}><Play size={15} /> {t('Best line')}</button>}
            {!current.best && current.replyPv?.length > 1 && <button type="button" onClick={() => showLine('What happens next', moves[cursor - 1].before, current.replyPv, 2)}><Play size={15} /> {t('What happens next')}</button>}
            {canPractice && <button type="button" onClick={() => onPractice(current.ply)}><Target size={15} /> {t('Practice this')}</button>}
            {current.color === game.color && <button type="button" onClick={() => onReplay(moves.slice(0, current.ply).map(move => move.san))}><Swords size={15} /> {t('Replay from here')}</button>}
          </div>
        </CoachCard>}
        {view === 'moves' && detailed && !cursor && !variation && <p className="report-verdict">{t('Step through the game with ← and →, click any move, or play your own move on the board.')}</p>}
        {view === 'engine' && <EnginePanel fen={fen} engine={engine} onPlay={ucis => showLine('Engine line', fen, ucis)} />}
        {view !== 'summary' && <div className="report-moves" ref={moveList}>{rows.map((row, index) => <div key={index}><span>{row.number}.</span>{moveButton(row.w)}{moveButton(row.b)}</div>)}</div>}
        <footer key={view === 'summary' ? 'start' : 'step'} className="report-footer">{view === 'summary' ? <button type="button" className="button primary large" onClick={() => { setView('moves'); if (!cursor) goTo(1) }}>{t('Start review')} <ChevronRight size={18} /></button> : <>
          <button type="button" className="button secondary" title={t('First move') + ' (Home)'} aria-label={t('First move')} disabled={atStart} onClick={() => goTo(0)}><ChevronsLeft size={18} /></button>
          <button type="button" className="button secondary wide" title={t('Previous move') + ' (←)'} aria-label={t('Previous move')} disabled={atStart} onClick={() => step(-1)}><ChevronLeft size={18} /> {t('Back')}</button>
          <button type="button" className="button primary wide" title={t('Next move') + ' (→)'} aria-label={t('Next move')} disabled={atEnd} onClick={() => step(1)}>{t('Next')} <ChevronRight size={18} /></button>
          <button type="button" className="button secondary" title={t('Last move') + ' (End)'} aria-label={t('Last move')} disabled={!variation && atEnd} onClick={() => goTo(moves.length)}><ChevronsRight size={18} /></button>
        </>}</footer>
      </section>
    </div>
  </div>
}
