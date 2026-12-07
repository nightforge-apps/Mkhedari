import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ArrowLeft, BookOpen, Check, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CircleHelp, Clock3, Crosshair,
  Download, Flag, Layers, Lightbulb, ShieldCheck, Star, Zap, Loader2, Play, RotateCcw, Swords, Target, TrendingUp } from 'lucide-react'
import { Board, MiniBoard } from './Board.jsx'
import { colorName, modeName, outcomeName, PageTitle, Segmented, versus } from './Overview.jsx'
import { formatDate, formatNumber, t, tn, translateText } from './i18n.mjs'
import { endgames, topics } from './study-data.mjs'
import { ClassIcon, moveClasses } from './classes.jsx'
import { playSound, usePreferences } from './preferences.jsx'
import { lessonPuzzles, starterLessons } from './starter.mjs'
import { LibraryIndex, OpeningCards, OpeningCourse, OpeningLesson, openingChapterTitle, useOpeningCatalog, YourOpenings } from './OpeningLibrary.jsx'
import { continuations, openingRecord } from './opening-library.mjs'
import { gameOpeningFamily, guidedOpenings, openingChapters, openingLesson, openingSide, recommendedOpenings } from './opening-courses.mjs'
import { Explanation, moveSection, shortMoveIdea } from './Explanation.jsx'
import { headline, reviewSections } from './explain.mjs'

function scoreLabel(score, color) {
  if (!score) return '—'
  const value = score.value * (color === 'b' ? -1 : 1)
  if (score.type === 'mate') return (value < 0 ? '−' : '') + 'M' + Math.abs(value)
  if (!value) return '0.0'
  return (value > 0 ? '+' : '−') + (Math.abs(value) / 100).toFixed(2)
}

function toMove(uci) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }
}

function clockLabel(seconds) {
  const whole = Math.floor(seconds)
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0')
}

// White's share of the evaluation bar, 0–100.
function whiteShare(score) {
  if (!score) return 50
  if (score.type === 'mate') return score.value > 0 ? 100 : score.value < 0 ? 0 : 50
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * score.value)) - 1)
}

function EvalBar({ score, orientation }) {
  const share = whiteShare(score)
  const white = orientation === 'w'
  const label = !score ? '' : score.type === 'mate' ? 'M' + Math.abs(score.value) : (Math.abs(score.value) / 100).toFixed(1)
  const leader = !score ? null : (score.type === 'mate' ? score.value > 0 : score.value >= 0) ? 'w' : 'b'
  return <div className={'eval-bar' + (white ? '' : ' flipped')} aria-label={t('Evaluation') + ' ' + scoreLabel(score, 'w')}>
    <div className="eval-white" style={{ height: share + '%', '--white-share': share + '%' }} />
    {label && <span className={'eval-label ' + (leader === orientation ? 'near' : 'far') + ' ' + leader}>{label}</span>}
  </div>
}

const summaryOrder = ['brilliant', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder']

export function Review({ game, report, progress, busy, favorite, onBack, onAnalyze, onPractice, onFavorite, onExport }) {
  const moves = useMemo(() => {
    const chess = new Chess()
    chess.loadPgn(game.pgn)
    return chess.history({ verbose: true })
  }, [game.pgn])
  const [cursor, setCursor] = useState(0)
  const [line, setLine] = useState(null)
  const [flipped, setFlipped] = useState(false)
  const moveList = useRef(null)
  const detailed = report?.version >= 2 && Array.isArray(report.moves)
  const current = detailed && cursor > 0 && !line ? report.moves[cursor - 1] : null
  const focus = report?.moments.find(moment => moment.ply === cursor)
  const suggested = report?.moments[0]
  const highlighted = cursor > 0 ? moves[cursor - 1] : null
  const drillPlies = new Set([...(report?.moments || []), ...(report?.drills || [])].map(item => item.ply))
  const compared = useMemo(() => {
    if (!line) return null
    const chess = new Chess(line.fen)
    const played = []
    for (const uci of line.moves.slice(0, line.cursor)) {
      try { played.push(chess.move(toMove(uci))) } catch { break }
    }
    return { fen: chess.fen(), last: played.at(-1) }
  }, [line])
  const boardMove = line ? compared?.last : highlighted
  const orientation = flipped ? (game.color === 'w' ? 'b' : 'w') : game.color
  const arrows = current?.best ? [{ from: current.best.uci.slice(0, 2), to: current.best.uci.slice(2, 4), color: 'var(--board-arrow)' }] : []
  const badge = current && highlighted ? { square: highlighted.to, cls: current.cls } : null

  function step(delta) {
    if (line) setLine(previous => ({ ...previous, cursor: Math.max(0, Math.min(previous.cursor + delta, previous.moves.length)) }))
    else setCursor(previous => Math.max(0, Math.min(previous + delta, moves.length)))
  }

  function jumpTo(cls, color) {
    const matches = report.moves.filter(item => item.cls === cls && item.color === color)
    if (!matches.length) return
    const next = matches.find(item => item.ply + 1 > cursor) || matches[0]
    setLine(null)
    setCursor(next.ply + 1)
  }

  useEffect(() => {
    function handleKey(event) {
      if (event.defaultPrevented || document.querySelector('dialog[open]')) return
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      if (event.key === 'Home') { setLine(null); setCursor(0) }
      else if (event.key === 'End') { setLine(null); setCursor(moves.length) }
      else step(event.key === 'ArrowLeft' ? -1 : 1)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [line, moves.length])

  useEffect(() => {
    const list = moveList.current
    const item = list?.querySelector('.move.active')
    if (!item) return
    const top = item.offsetTop
    if (top < list.scrollTop) list.scrollTop = top - 4
    else if (top + item.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + item.offsetHeight - list.clientHeight + 4
  }, [cursor])

  const counts = {}
  if (detailed) for (const item of report.moves) {
    counts[item.cls] = counts[item.cls] || { w: 0, b: 0 }
    counts[item.cls][item.color] += 1
  }
  const opponent = game.color === 'w' ? 'b' : 'w'

  return <>
    <button className="button ghost back" onClick={onBack}><ArrowLeft size={16} /> {t('Your games')}</button>
    <PageTitle title={versus(game)}
      subtitle={(game.opening?.name || t('Unclassified opening')) + ' · ' + modeName(game.timeClass) + ' · ' + colorName(game.color) + ' · ' + outcomeName(game.outcome)}>
      <div className="actions">
        <button className={'button secondary favorite-toggle' + (favorite ? ' on' : '')} aria-pressed={!!favorite} onClick={onFavorite}>
          <Star size={16} fill={favorite ? 'currentColor' : 'none'} /> {t(favorite ? 'In favorites' : 'Add to favorites')}</button>
        <button className="button ghost" onClick={onExport}><Download size={16} /> {t('Save as PGN')}</button>
      </div>
    </PageTitle>
    <div className="study-grid">
      <div>
        <div className="board-with-eval">
          {report && <EvalBar score={line ? null : report.scores[cursor]} orientation={orientation} />}
          <Board fen={compared?.fen || highlighted?.after || moves[0].before} last={boardMove ? [boardMove.from, boardMove.to] : []}
            orientation={orientation} label="Game position" arrows={arrows} badge={badge} />
        </div>
        <div className="panel board-toolbar">
          <span className="board-status">{line ? t(line.title) + ' · ' + line.cursor + '/' + line.moves.length : t('Ply {n} of {total}', { n: cursor, total: moves.length })}</span>
          <div className="toolbar-actions">
            <button className="icon-button" title={t('First move') + ' (Home)'} aria-label={t('First move')} disabled={!!line || !cursor} onClick={() => setCursor(0)}><ChevronsLeft size={18} /></button>
            <button className="icon-button" title={t('Previous move') + ' (←)'} aria-label={t('Previous move')} disabled={!(line ? line.cursor : cursor)} onClick={() => step(-1)}><ChevronLeft size={20} /></button>
            <button className="icon-button" title={t('Next move') + ' (→)'} aria-label={t('Next move')} disabled={line ? line.cursor === line.moves.length : cursor === moves.length}
              onClick={() => step(1)}><ChevronRight size={20} /></button>
            <button className="icon-button" title={t('Last move') + ' (End)'} aria-label={t('Last move')} disabled={!!line || cursor === moves.length} onClick={() => setCursor(moves.length)}><ChevronsRight size={18} /></button>
            <button className="icon-button" title={t('Flip board')} aria-label={t('Flip board')} onClick={() => setFlipped(!flipped)}><RotateCcw size={16} /></button>
          </div>
          {report && <span className="board-score" title={t('Stockfish estimate from your side')}>{line ? '—' : scoreLabel(report.scores[cursor], game.color)}</span>}
        </div>
      </div>
      <div className="study-side">
        <section className="panel section-panel moves-panel">
          <div className="section-head"><h2>{t('Moves')}</h2><Swords size={18} /></div>
          <div className="move-grid" ref={moveList}>{moves.map((move, index) => {
            const info = detailed ? report.moves[index] : null
            return <button key={index}
              aria-current={cursor === index + 1 && !line ? 'step' : undefined}
              className={'move' + (cursor === index + 1 && !line ? ' active' : '') + (info ? ' cls-' + info.cls : '')}
              onClick={() => { setLine(null); setCursor(index + 1) }}>
              <span>{move.before.split(' ')[5]}{move.color === 'w' ? '.' : '…'}</span> {move.san}
              {info && ['brilliant', 'best', 'inaccuracy', 'mistake', 'miss', 'blunder', 'book'].includes(info.cls) && <ClassIcon cls={info.cls} size={15} />}
            </button>
          })}</div>
        </section>
        <section className="panel section-panel coach">
          {!report ? <>
            <div className="section-head"><h2>{t('Game review')}</h2></div>
            <p>{t('Stockfish checks every move, labels it from Brilliant to Blunder, and explains what went right or wrong.')}</p>
            <p className="fair-note"><ShieldCheck size={14} /> {t('Analysis is only available for finished games.')}</p>
            <button className="button primary" onClick={onAnalyze} disabled={busy}>
              {busy && progress ? <span className="spinner" /> : <Crosshair size={17} />}
              {progress ? t(progress.stage) + ' · ' + progress.done + '/' + progress.total : t('Analyze game')}
            </button>
          </> : !detailed ? <>
            <div className="section-head"><h2>{t('Move-by-move feedback')}</h2></div>
            <p>{t('This game was analyzed before move-by-move feedback existed. Analyze it again to label every move.')}</p>
            <button className="button secondary" onClick={onAnalyze} disabled={busy}>
              {busy && progress ? <span className="spinner" /> : <Crosshair size={17} />}
              {progress ? t(progress.stage) + ' · ' + progress.done + '/' + progress.total : t('Analyze again')}
            </button>
          </> : line ? <>
            <div className="coach-head"><Play size={18} /><strong>{t(line.title)}</strong></div>
            <p>{t('Step through the line with the arrows, then return to the game.')}</p>
            {compared?.last && <Explanation sections={[moveSection(compared.last.before, compared.last.lan, '{move}', { san: compared.last.san })]} />}
            <button className="button ghost" onClick={() => setLine(null)}>{t('Return to game')}</button>
          </> : current ? <>
            <div className="coach-who">{current.color === game.color ? t('Your move') : t('{name}’s move', { name: t(game.opponent) })} · {Math.floor(current.ply / 2) + 1}{current.color === 'w' ? '.' : '…'}</div>
            <div className="coach-head" style={{ '--class-color': moveClasses[current.cls].color }}>
              <ClassIcon cls={current.cls} size={30} />
              <strong>{t('{move} ' + moveClasses[current.cls].headline, { move: current.san })}</strong>
              <span className="coach-score">{scoreLabel(report.scores[cursor], game.color)}</span>
            </div>
            <p>{translateText(current.text)}</p>
            <Explanation sections={reviewSections(moves[cursor - 1].before, moves[cursor - 1].lan, current, { after: report.scores[cursor] })} />
            <div className="actions">
              {current.best && <button className="button secondary" onClick={() =>
                setLine({ title: 'Best line', fen: moves[cursor - 1].before, moves: current.bestPv, cursor: 1 })}>
                {t('Show best line')}</button>}
              {current.replyPv?.length > 1 && <button className="button ghost" onClick={() =>
                setLine({ title: 'What happens next', fen: moves[cursor - 1].before, moves: current.replyPv, cursor: 2 })}>
                <Play size={15} /> {t('Show the follow-up')}</button>}
              {current.color === game.color && drillPlies.has(current.ply) &&
                <button className="button ghost" onClick={() => onPractice(current.ply)}><Target size={15} /> {t('Practice this')}</button>}
            </div>
          </> : <>
            <div className="section-head"><h2>{t('Game review')}</h2></div>
            <p>{t('Step through the game with ← and → or click any move to see how strong it was and why.')}</p>
            <button className="button primary" onClick={() => setCursor(1)}>{t('Start review')}</button>
          </>}
        </section>
        {!detailed && !line && cursor > 0 && <section className="panel section-panel explanation-panel">
          <h2>{t('About {move}', { move: moves[cursor - 1].san })}</h2>
          <Explanation sections={[moveSection(moves[cursor - 1].before, moves[cursor - 1].lan, null)]} />
          {!report && <p className="muted">{t('Analyze the game to add Stockfish’s verdict and its better moves.')}</p>}
        </section>}
        {detailed && <section className="panel section-panel summary-panel">
          <div className="summary-head"><span /><strong>{t('You')}</strong><strong>{game.timeClass === 'sample' ? t('Opponent') : game.opponent}</strong></div>
          <div className="summary-accuracy"><span>{t('Accuracy')}</span>
            <strong>{report.accuracy[game.color] ?? '—'}</strong><strong>{report.accuracy[opponent] ?? '—'}</strong></div>
          {summaryOrder.map(cls => <div key={cls} className="summary-row" style={{ '--class-color': moveClasses[cls].color }}>
            <span>{t(moveClasses[cls].label)}</span>
            {[game.color, opponent].map(side => <button key={side} disabled={!counts[cls]?.[side]} onClick={() => jumpTo(cls, side)}
              title={t('Jump to: {label}', { label: t(moveClasses[cls].label) })}>
              <ClassIcon cls={cls} size={17} /> {counts[cls]?.[side] || 0}</button>)}
          </div>)}
        </section>}
        {report && <section className="panel section-panel review-panel">
          <div className="section-head"><h2>{t('Turning points')}</h2><Flag size={19} /></div>
          {report.moments.length ? <div className="moment-list">{report.moments.map(moment => <button
            key={moment.ply} className={focus === moment ? 'moment active' : 'moment'}
            onClick={() => { setCursor(moment.ply); setLine(null) }}>
            <span><strong>{t(moment.theme)}</strong><small>{t('Move {n}', { n: moment.moveNumber })} · {moment.played}</small></span><ChevronRight size={16} />
          </button>)}</div> : <p>{t('No major turning points surfaced in your moves.')}</p>}
          {focus && <div className="moment-detail">
            <p>{translateText(focus.explanation)} {t(focus.takeaway)}</p>
            {focus.clockLeft !== null && focus.clockLeft !== undefined && <div className="topic-label">
              <Clock3 size={15} /> {t('{time} on your clock after {move}', { time: clockLabel(focus.clockLeft), move: focus.played })}
            </div>}
            {[
              ['Game move', focus.actualPv, focus.consequence],
              ['Stronger line', focus.bestPv, focus.alternative]
            ].map(([title, pv, san]) => <button className={'line-button' + (line?.title === title ? ' active' : '')} key={title}
              onClick={() => setLine({ title, fen: focus.fen, moves: pv, cursor: 1 })}>
              <span><small>{t(title)}</small><strong>{san.join(' ')}</strong></span><Play size={15} />
            </button>)}
            <div className="actions"><button className="button secondary" onClick={() => onPractice(focus.ply)}><Target size={16} /> {t('Practice position')}</button>
              {line && !detailed && <button className="button ghost" onClick={() => setLine(null)}>{t('Return to game')}</button>}</div>
          </div>}
          {!focus && suggested && <button className="button secondary" onClick={() => { setLine(null); setCursor(suggested.ply) }}>{t('Jump to the biggest mistake')}</button>}
        </section>}

      </div>
    </div>
  </>
}

function gameDate(game) {
  return game.endTime ? formatDate(game.endTime * 1000, { month: 'short', day: 'numeric' }) : ''
}

export function PracticeMenu({ games, reports, drills, attempts, due, coach, job, progress, onAll, onMode, onOpen, onAnalyze, onImport, onSample }) {
  const now = Date.now()
  const mode = coach.mainTimeControl
  const focus = coach.weaknessByMode[mode].find(item => item.source === 'games')
  const reviewed = drills.filter(drill => drill.game.timeClass === mode)
  const ready = reviewed.filter(drill => (attempts[drill.id]?.dueAt || 0) <= now).length
  return <>
    <PageTitle title={t('Practice')} subtitle={t('Pick one of your games and replay the positions where you went wrong.')} />
    {reviewed.length > 0 && <section className="panel practice-all">
      <span className="stat-icon"><Target size={21} /></span><div><strong>{t('{mode} review', { mode: modeName(mode) })}</strong>
        <p>{t('{n} due', { n: ready })}{focus ? ' · ' + t('Focus: {theme}', { theme: t(focus.theme) }) : ''}</p></div>
      <button className="button primary" onClick={() => onMode(mode)}>{t('Review {mode}', { mode: modeName(mode) })}</button>
    </section>}
    {drills.length > 0 && <section className="panel practice-all">
      <span className="stat-icon"><Layers size={21} /></span>
      <div><strong>{t('Mixed review')}</strong><p>{t('{n} due across all games', { n: due })} · {tn(drills.length, '{n} saved position', '{n} saved positions')}</p></div>
      <button className="button primary" onClick={onAll}>{t('Start mixed review')}</button>
    </section>}
    {games.length ? <section className="panel section-panel practice-games">
      <div className="section-head"><h2>{t('Your games')}</h2><small className="muted">{tn(games.length, '{n} game', '{n} games')}</small></div>
      {games.map(game => {
        const report = reports[game.id]
        const positions = drills.filter(drill => drill.game.id === game.id)
        const ready = positions.filter(drill => (attempts[drill.id]?.dueAt || 0) <= now).length
        const running = job?.id === game.id
        return <button key={game.id} className="game-row practice-row" onClick={() => report ? onOpen(game.id) : onAnalyze(game)} disabled={!report && !!job && !running}>
          <span className={'game-piece ' + game.color}>{game.color === 'w' ? '♘' : '♞'}</span>
          <span className="game-detail"><strong>{versus(game)}</strong>
            <small>{game.opening?.name || t('Unclassified opening')} · {modeName(game.timeClass)}{gameDate(game) && ' · ' + gameDate(game)}</small></span>
          <span className={'outcome ' + game.outcome.toLowerCase()}>{outcomeName(game.outcome)}</span>
          <span className="practice-status">
            {running ? <><Loader2 size={14} className="spin" /> {progress ? Math.round(progress.done / Math.max(1, progress.total) * 100) + '%' : t('Starting')}</>
              : !report ? <span className="chip">{t('Analyze')}</span>
              : positions.length ? <span className={'chip ' + (ready ? 'due' : 'done')}>{tn(positions.length, '{n} position', '{n} positions')}{ready ? ' · ' + t('{n} due', { n: ready }) : ''}</span>
              : <span className="chip clean"><Check size={13} /> {t('No mistakes')}</span>}
          </span>
          <ChevronRight className="row-arrow" size={16} />
        </button>
      })}
    </section> : <section className="panel empty"><span className="stat-icon"><Target size={23} /></span><h2>{t('No games to practice yet')}</h2>
      <p>{t('Import your Chess.com games, then choose one here to practice its mistakes.')}</p>
      <div className="actions"><button className="button primary" onClick={onImport}>{t('Import games')}</button>
        <button className="button ghost" onClick={onSample}><Play size={15} /> {t('Try a sample')}</button></div></section>}
  </>
}

export function PracticeWaiting({ game, report, progress, analyzing, busy, onAnalyze, onBack, onGame }) {
  return <>
    <button className="button ghost back" onClick={onBack}><ArrowLeft size={16} /> {t('All games')}</button>
    <PageTitle title={t('Practice')} subtitle={game ? versus(game) : t('Mixed review')} />
    <section className="panel empty">
      <span className="stat-icon">{analyzing ? <Loader2 size={23} className="spin" /> : report ? <Check size={23} /> : <Crosshair size={23} />}</span>
      {analyzing ? <><h2>{t('Analyzing this game…')}</h2>
        <p>{progress ? t(progress.stage) + ' · ' + progress.done + '/' + progress.total : t('Starting Stockfish')}</p>
        <div className="progress-track"><div style={{ width: (progress ? progress.done / Math.max(1, progress.total) * 100 : 3) + '%' }} /></div></>
        : report ? <><h2>{t('Nothing to practice here')}</h2><p>{t('Stockfish found no mistakes of yours worth drilling in this game.')}</p>
          <div className="actions"><button className="button primary" onClick={onGame}>{t('Review the game')}</button></div></>
        : game ? <><h2>{t('This game isn’t analyzed yet')}</h2><p>{t('Analyze it to turn your mistakes into practice positions.')}</p>
          <div className="actions"><button className="button primary" onClick={onAnalyze} disabled={busy}><Crosshair size={16} /> {t('Analyze game')}</button></div></>
        : <><h2>{t('No positions are saved yet')}</h2><p>{t('Analyze a game to fill your mixed review.')}</p></>}
    </section>
  </>
}

export function Practice({ drill, game, mode, queue, attempts, onSelect, onRecord, onNext, onGame, onBack }) {
  const settings = usePreferences()
  const [hint, setHint] = useState(false)
  const [status, setStatus] = useState('')
  const [finished, setFinished] = useState(false)
  const [checking, setChecking] = useState(false)
  const [fen, setFen] = useState(drill.fen)
  const [last, setLast] = useState([])
  const [mark, setMark] = useState(null)
  const [why, setWhy] = useState([])
  const notedFailure = useRef(false)
  const alive = useRef(true)
  useEffect(() => () => { alive.current = false }, [])

  function succeed(move, text) {
    playSound('correct', settings.interface)
    setStatus(text)
    setWhy([moveSection(drill.fen, move.lan, 'Why {move} works', { san: move.san, sound: true })])
    setFinished(true)
    setLast([move.from, move.to])
    setFen(move.after)
    setMark({ square: move.to, cls: 'best' })
    if (!notedFailure.current) onRecord(true)
  }

  function fail(move, verdict) {
    playSound('wrong', settings.interface)
    setStatus(t('{move} is not it. Look again — the search favored a different continuation.', { move: move.san }))
    const reply = verdict?.reply ? new Chess(move.after).move(toMove(verdict.reply)) : null
    setWhy([moveSection(drill.fen, move.lan, 'Why {move} falls short', { san: move.san }),
      reply && { title: 'The opponent answers {move}', vars: { move: reply.san }, points: headline(move.after, verdict.reply, 3) }].filter(Boolean))
    setMark({ square: move.to, cls: 'mistake' })
    if (!notedFailure.current) onRecord(false)
    notedFailure.current = true
    setTimeout(() => {
      if (!alive.current) return
      setFen(drill.fen)
      setLast([])
      setMark(null)
    }, 650)
  }

  async function attempt(move) {
    if (drill.accepted.includes(move.lan)) {
      succeed(move, t('Good find. {move} is one of Stockfish’s strongest choices.', { move: move.san }))
      return
    }
    // Show the move while Stockfish checks whether it is just as good.
    setFen(move.after)
    setLast([move.from, move.to])
    setChecking(true)
    setStatus(t('Checking {move} with Stockfish…', { move: move.san }))
    try {
      const verdict = await window.study.checkMove(drill.fen, move.lan, drill.game.pgn)
      if (!alive.current) return
      if (verdict.good) succeed(move, t('Good find. {move} works as well as Stockfish’s top choice.', { move: move.san }))
      else fail(move, verdict)
    } catch {
      if (alive.current) fail(move)
    } finally {
      if (alive.current) setChecking(false)
    }
  }

  function reveal() {
    const chess = new Chess(drill.fen)
    const move = chess.move(toMove(drill.bestPv[0]))
    setLast([move.from, move.to])
    setFen(chess.fen())
    setMark({ square: move.to, cls: 'best' })
    setStatus(t('Stockfish recommends {move}.', { move: move.san }))
    setWhy([])
    setFinished(true)
    if (!notedFailure.current) onRecord(false)
    notedFailure.current = true
  }

  const ready = queue.filter(item => (attempts[item.id]?.dueAt || 0) <= Date.now()).length
  const index = queue.findIndex(item => item.id === drill.id)
  const scopeName = game ? versus(game) : mode ? t('{mode} review', { mode: modeName(mode) }) : t('Mixed review')
  return <>
    <button className="button ghost back" onClick={onBack}><ArrowLeft size={16} /> {t('All games')}</button>
    <PageTitle title={t('Practice')} subtitle={scopeName + ' · ' + t('{n} due', { n: ready }) + ' · ' + tn(queue.length, '{n} saved position', '{n} saved positions')} />
    <div className="study-grid">
      <Board fen={fen} orientation={drill.game.color} last={last} onMove={finished || checking ? undefined : attempt}
        label="Practice chessboard" badge={mark} />
      <div className="study-side">
        <section className="panel section-panel lesson-panel">
          <div className="topic-label"><Target size={16} /> {t(drill.theme)} · {t('Position {n} of {total}', { n: index + 1, total: queue.length })}</div>
          <h2>{t(drill.game.color === 'w' ? 'White to move' : 'Black to move')}</h2>
          <p>{t('In this game you played {move} on move {n}.', { move: drill.played, n: drill.moveNumber })} {t('Find a stronger move. Drag a piece or click it, then click its new square.')}</p>
          {status && <p className={finished ? 'feedback success' : checking ? 'feedback checking' : 'feedback'} role="status">
            {checking && <Loader2 size={15} className="spin" />} {status}</p>}
          {hint && !finished && <p className="hint"><Lightbulb size={17} />{t(topics[drill.theme])}</p>}
          {!finished && <Explanation sections={why} />}
          {finished ? <>
            <Explanation sections={[...why, moveSection(drill.fen, drill.bestPv[0], 'Stockfish’s move {move}', { san: new Chess(drill.fen).move(toMove(drill.bestPv[0])).san, sound: true }),
              moveSection(drill.fen, drill.played, 'Your game move {move}')].filter(section => section && !why.some(item => item.vars?.move === section.vars?.move))} />
            <p>{translateText(drill.explanation)} {t(drill.takeaway)}</p>
            <div className="line-static"><small>{t('Stronger line')}</small><strong>{drill.alternative.join(' ')}</strong></div>
            <div className="actions">{queue.length > 1 && <button className="button primary" onClick={onNext}>{t('Next position')}</button>}
              <button className="button secondary" onClick={onGame}>{t('Review the game')}</button></div>
          </> : <div className="actions">{settings.training.hints && <button className="button secondary" onClick={() => setHint(!hint)} disabled={checking}><Lightbulb size={16} /> {t(hint ? 'Hide hint' : 'Hint')}</button>}
            <button className="button ghost" onClick={reveal} disabled={checking}>{t('Show solution')}</button></div>}
        </section>
        <section className="panel section-panel queue-panel">
          <div className="section-head"><h2>{t(game ? 'Positions in this game' : 'Review queue')}</h2><Clock3 size={18} /></div>
          {queue.slice(0, 30).map(item => <button key={item.id} className={item.id === drill.id ? 'moment active' : 'moment'} onClick={() => onSelect(item.id)}>
            <span><strong>{t(item.theme)}</strong><small>{game ? '' : t(item.game.opponent) + ' · '}{t('Move {n}', { n: item.moveNumber })} · {t('you played {move}', { move: item.played })}</small></span>
            <span className="queue-time">{t((attempts[item.id]?.dueAt || 0) <= Date.now() ? 'Due' : 'Later')}</span>
          </button>)}
        </section>
      </div>
    </div>
  </>
}

const foundationLevels = ['starter', 'beginner']
const experiencedLevels = ['club', 'advanced', 'expert']

export function Openings({ coach, complete, initialLesson, games = [], onComplete, onPuzzles, onLearningPuzzles, onGame, onImport, workspaceRef }) {
  const [view, setView] = useState(initialLesson ? 'lessons' : 'library')
  const [library, setLibrary] = useState({ query: '', first: 'all', sort: 'recommended', limit: 60 })
  const [course, setCourse] = useState(() => {
    const lesson = guidedOpenings.find(item => item.id === initialLesson)
    return lesson ? { family: gameOpeningFamily(lesson.name), entry: lesson.id, side: lesson.white ? 'w' : 'b', source: 'lessons', practicing: true } : null
  })
  const { catalog, failed, retry } = useOpeningCatalog()
  const record = useMemo(() => openingRecord(games), [games])
  const [active, setActive] = useState(() => starterLessons.find(lesson => lesson.id === initialLesson))
  const [learning, setLearning] = useState(() => initialLesson === 'learn' || initialLesson?.startsWith('learn-'))
  const foundation = foundationLevels.includes(coach.level)
  const experienced = experiencedLevels.includes(coach.level)
  const next = starterLessons.find(lesson => !complete[lesson.id])
  const family = catalog?.families.find(item => item.name === course?.family)
  const chapters = useMemo(() => family ? openingChapters(family, catalog.examples) : [], [family, catalog])
  const recommended = catalog ? recommendedOpenings(catalog.families, record, foundation) : []

  useEffect(() => {
    workspaceRef?.current?.scrollTo({ top: 0 })
  }, [workspaceRef, view, course?.family, course?.entry, course?.practicing, active, learning])

  function switchView(value) {
    if (value !== 'lessons') setCourse(null)
    setView(value)
  }

  function openCourse(name, entry = null, side = openingSide(name, record)) {
    if (!catalog?.families.some(item => item.name === name)) {
      setLibrary({ query: name, first: 'all', sort: 'recommended', limit: 60 })
      switchView('library')
      return
    }
    setCourse({ family: name, entry, side, chapter: null, source: course?.source || view })
    setView('lessons')
  }

  function openEntry(id) {
    setCourse({ ...course, entry: id, chapter: chapters.find(chapter => chapter.entries.some(entry => entry.id === id))?.id, practicing: false })
  }

  if (active) return <GuidedLesson key={active.id} lesson={active} backLabel={t(active.exercises ? 'Learn chess' : 'Lessons')}
    onBack={() => setActive(null)} onComplete={() => onComplete(active.id)} onPractice={() => onLearningPuzzles(lessonPuzzles(active))} />

  if (learning) return <>
    <button className="button ghost back" onClick={() => setLearning(false)}><ArrowLeft size={16} /> {t('Lessons')}</button>
    <PageTitle title={t('Learn chess')} subtitle={t('Learn the rules on the board, then apply them in three puzzles.')} />
    <LessonCards items={starterLessons} complete={complete} onSelect={setActive} recommended={next ? [next.id] : []} />
  </>

  const tabs = <Segmented value={view} onChange={switchView} label={t('Openings')}
    options={[['lessons', t('Lessons')], ['library', t('Library')], ['mine', t('Your openings')]]} />
  if (!catalog && view !== 'mine') return <><PageTitle title={t('Openings')}>{tabs}</PageTitle>{failed ? <div className="notice" role="alert">{t('The opening library could not be loaded.')} <button className="button secondary" onClick={retry}>{t('Retry')}</button></div>
    : <p className="muted" role="status">{t('Loading openings…')}</p>}</>
  if (family) {
    const entries = chapters.flatMap(chapter => chapter.entries)
    const index = entries.findIndex(entry => entry.id === course.entry)
    const entry = entries[index]
    if (entry) {
      const chapter = chapters.find(chapter => chapter.entries.includes(entry))
      const entryTitle = entry.guided ? t(entry.name) : t(entry.variation || 'Main line')
      const onNext = entries[index + 1] ? () => openEntry(entries[index + 1].id) : undefined
      if (course.practicing) {
        const lesson = { ...openingLesson(entry, course.side), name: entryTitle }
        return <GuidedLine key={lesson.id} lesson={lesson} backLabel={t('Back to lesson')}
          onBack={() => setCourse({ ...course, practicing: false })} onComplete={() => onComplete(lesson.id)} onNext={onNext} />
      }
      return <>
        <button className="button ghost back" onClick={() => setCourse({ ...course, entry: null, chapter: chapter.id })}><ArrowLeft size={16} /> {t(family.name)}</button>
        <PageTitle title={entryTitle} subtitle={[t(family.name), openingChapterTitle(chapter), entry.eco].join(' · ')}>{tabs}</PageTitle>
        <OpeningLesson key={entry.id} entry={entry} side={course.side} onSide={side => setCourse({ ...course, side })}
          completed={complete} catalog={catalog} record={record} games={games} onGame={onGame}
          onRelated={line => entries.some(item => item.id === line.id) ? openEntry(line.id) : openCourse(line.family, line.id, course.side)}
          onPractice={() => setCourse({ ...course, practicing: true })} onNext={onNext} />
      </>
    }
    const relatedNames = new Set(continuations(catalog.lines, family.root).map(line => line.family))
    relatedNames.delete(family.name)
    for (const branch of family.branches) relatedNames.delete(branch.name)
    const related = catalog.families.filter(item => relatedNames.has(item.name))
    return <>
      <button className="button ghost back" onClick={() => { setCourse(null); setView(course.source) }}><ArrowLeft size={16} />
        {t(course.source === 'mine' ? 'Your openings' : course.source === 'library' ? 'Library' : 'Lessons')}</button>
      <PageTitle title={t(family.name)} subtitle={family.eco + ' · ' + tn(entries.length, '{n} lesson', '{n} lessons')}>{tabs}</PageTitle>
      <OpeningCourse family={family} chapters={chapters} chapterId={course.chapter} onChapter={chapter => setCourse({ ...course, chapter })}
        side={course.side} onSide={side => setCourse({ ...course, side })} record={record} completed={complete} onOpen={openEntry}
        related={related} onRelated={name => openCourse(name, null, course.side)} />
    </>
  }
  if (view === 'library') return <>
    <PageTitle title={t('Openings')} subtitle={t('{n} named lines in {families} openings.', { n: formatNumber(catalog.lines.length), families: catalog.families.length })}>{tabs}</PageTitle>
    <LibraryIndex catalog={catalog} recommended={recommended} record={record} state={library} setState={setLibrary} onOpen={openCourse} />
  </>
  if (view === 'mine') return <>
    <PageTitle title={t('Openings')} subtitle={t('How you score with each opening in your imported games.')}>{tabs}</PageTitle>
    <YourOpenings catalog={catalog} record={record} onImport={onImport} onFamily={(name, side) => openCourse(name, null, side)} />
  </>

  return <>
    <PageTitle title={t('Openings')} subtitle={t('Choose an opening course and practice the variations with either side.')}>{tabs}</PageTitle>
    <section>
      <div className="opening-section-head"><h2 className="section-title">{t('Recommended for you')}</h2>
        <button className="button ghost" onClick={() => switchView('library')}>{t('All openings')} <ChevronRight size={16} /></button></div>
      <OpeningCards families={recommended.map(name => catalog.families.find(item => item.name === name))} record={record} onOpen={openCourse} />
    </section>
    {foundation && <section className="panel train-banner opening-training">
      <span className="stat-icon"><BookOpen size={20} /></span>
      <div><strong>{t('Learn chess')}</strong><p>{next ? t('Next lesson') + ' · ' + t(next.name) : t('Review the rules and opening principles.')}</p></div>
      <button className="button primary" onClick={() => setLearning(true)}>{t('Learn chess')}</button>
    </section>}
    {experienced && ['w', 'b'].some(color => coach.openings[color].length) && <section className="panel section-panel repertoire">
      <div className="section-head"><h2>{t('Your repertoire')}</h2><TrendingUp size={19} /></div>
      <div className="stats-columns">{['w', 'b'].filter(color => coach.openings[color].length).map(color => <div key={color}>
        <h3>{colorName(color)}</h3>
        {coach.openings[color].slice(0, 3).map(opening => <div className="repertoire-row" key={opening.name}>
          <strong>{opening.name}</strong><small className="muted">{t('{n} played', { n: opening.played })} · {t('{win} W / {draw} D / {loss} L', { win: opening.Win, draw: opening.Draw, loss: opening.Loss })}</small>
          <div className="actions"><button className="button ghost" onClick={() => openCourse(gameOpeningFamily(opening.name), null, color)}>{t('View lessons')}</button>
            <button className="button ghost" onClick={onPuzzles}>{t('Opening puzzles')}</button></div>
        </div>)}
      </div>)}</div>
    </section>}
    <section className="panel train-banner opening-training">
      <span className="stat-icon"><Zap size={20} /></span>
      <div><strong>{t('Opening puzzles')}</strong><p>{t('Punish early mistakes and traps from real games.')}</p></div>
      <button className="button secondary" onClick={onPuzzles}>{t('Solve opening puzzles')}</button>
    </section>
  </>
}

export function Endgames({ coach, complete, initialLesson, onComplete, onPuzzles }) {
  const [active, setActive] = useState(() => endgames.find(lesson => lesson.id === initialLesson))
  const experienced = experiencedLevels.includes(coach.level)
  const groups = experienced ? ['Rook endgames', 'Pawn endgames', 'Basic checkmate'] : ['Basic checkmate', 'Pawn endgames', 'Rook endgames']
  const recommended = experienced ? ['lucena', 'philidor'] : ['rook-mate', 'queen-mate', 'ladder-mate', 'square-rule']
  const weakness = coach.weaknesses.find(item => item.theme === 'Endgame decisions' && item.mode === coach.mainTimeControl)
    || coach.weaknesses.find(item => item.theme === 'Endgame decisions')
  if (active) return <GuidedLesson key={active.id} lesson={active} backLabel={t('All endgames')} onBack={() => setActive(null)} onComplete={() => onComplete(active.id)} />
  return <div className="endgame-catalog">
    <PageTitle title={t('Endgames')} subtitle={t('Learn the key techniques, then test them on real endgame puzzles.')} />
    {weakness && <section className="panel train-banner"><span className="stat-icon"><Target size={20} /></span>
      <div><strong>{t('Endgame focus')}</strong><p>{tn(weakness.total, 'Endgame mistakes in {count} of your last analyzed {mode} game.', 'Endgame mistakes in {count} of your last {n} analyzed {mode} games.', { count: weakness.count, mode: modeName(weakness.mode) })}</p></div>
      <button className="button secondary" onClick={() => onPuzzles(experienced ? 'rookEndgame' : 'endgame')}>{t('Practice endgames')}</button>
    </section>}
    {groups.map(category => <section key={category}>
      <h2 className="section-title">{t(category)}</h2>
      <LessonCards previewPosition items={endgames.filter(lesson => lesson.category === category)
        .sort((a, b) => Number(recommended.includes(b.id)) - Number(recommended.includes(a.id)))}
        complete={complete} onSelect={setActive} recommended={recommended} />
    </section>)}
    <h2 className="section-title">{t('Endgame puzzles')}</h2>
    <div className="theme-grid">{[['endgame', 'All endgames', 'Every endgame type, matched to your rating.'],
      ['pawnEndgame', 'Pawn endgames', 'Opposition, races, and breakthroughs.'], ['rookEndgame', 'Rook endgames', 'Active rooks and cutting off the king.'],
      ['bishopEndgame', 'Bishop endgames', 'Color complexes and passed pawns.'], ['knightEndgame', 'Knight endgames', 'Forks and outposts.'],
      ['queenEndgame', 'Queen endgames', 'Checks and mating nets.']].map(([value, label, text]) =>
      <button key={value} className="theme-tile" onClick={() => onPuzzles(value)}><strong>{t(label)}</strong><small>{t(text)}</small></button>)}</div>
  </div>
}

function yourMoves(lesson) {
  if (lesson.exercises) return lesson.exercises.length
  const side = lesson.white ? 'w' : 'b'
  const startsWithYou = new Chess(lesson.fen).turn() === side
  return lesson.moves.filter((_, index) => (index % 2 === 0) === startsWithYou).length
}

const categoryGlyph = { 'Basic checkmate': '♚', 'Pawn endgames': '♙', 'Rook endgames': '♜' }

function LessonCards({ items, complete, onSelect, recommended = [], previewPosition = false }) {
  return <div className="lesson-grid">{items.map(lesson => <button key={lesson.id} className={'panel lesson-card' + (complete[lesson.id] ? ' complete' : '')} onClick={() => onSelect(lesson)}>
      <div className="lesson-top">
        {previewPosition ? <MiniBoard fen={lesson.fen} orientation={lesson.white ? 'w' : 'b'} /> : <div className={'lesson-emblem ' + lesson.accent}>{lesson.fen ? categoryGlyph[lesson.category] || '♔' : lesson.white ? '♘' : '♞'}</div>}
        <div><div className="lesson-meta">{lesson.eco ? lesson.eco + ' · ' : ''}{lesson.exercises ? tn(yourMoves(lesson), '{n} step', '{n} steps') : tn(yourMoves(lesson), '{n} move', '{n} moves') + ' · ' + t(lesson.white ? 'as White' : 'as Black')}</div>
          <h2>{t(lesson.name)}</h2></div>
      </div>
      <p>{t(lesson.description)}</p>
      {recommended.includes(lesson.id) && <small className="topic-label">{t('Recommended for you')}</small>}
      <div className="lesson-link">{complete[lesson.id] ? <><Check size={16} /> {t('Completed · review')}</> : <>{t('Start lesson')}</>}</div>
    </button>)}</div>
}

function GuidedLesson(props) {
  return props.lesson.exercises ? <StarterExercises {...props} /> : <GuidedLine {...props} />
}

function StarterExercises({ lesson, backLabel, onBack, onPractice }) {
  const settings = usePreferences()
  const [index, setIndex] = useState(0)
  const [move, setMove] = useState(null)
  const [error, setError] = useState('')
  const [reveal, setReveal] = useState(false)
  const timer = useRef(null)
  const done = index >= lesson.exercises.length
  const step = lesson.exercises[Math.min(index, lesson.exercises.length - 1)]
  const origin = step.move.slice(0, 2)
  const target = step.move.slice(2, 4)

  useEffect(() => () => clearTimeout(timer.current), [])

  function play(played) {
    if (played.lan !== step.move) {
      playSound('wrong', settings.interface)
      setError(t(new Chess(played.after).isStalemate() ? 'That leaves no legal move and no check. It’s stalemate.' : 'That move is legal. Try the one described in the exercise.'))
      return
    }
    playSound('correct', settings.interface)
    setError('')
    setReveal(false)
    setMove(played)
    timer.current = setTimeout(() => {
      setIndex(index + 1)
      if (index + 1 < lesson.exercises.length) setMove(null)
    }, settings.interface.reduceMotion ? 0 : 450)
  }

  return <>
    <button className="button ghost back" onClick={onBack}><ArrowLeft size={16} /> {backLabel}</button>
    <PageTitle title={t(lesson.name)} subtitle={t(lesson.description)} />
    <div className="study-grid">
      <Board fen={move?.after || step.fen} last={move ? [move.from, move.to] : []} orientation={step.fen.split(' ')[1]}
        onMove={done || move ? undefined : play} label="Learn chess board" targets={!done && !move && step.target ? [target] : []}
        highlights={reveal ? [origin] : []} arrows={reveal ? [{ from: origin, to: target, color: 'var(--board-hint)' }] : []} />
      <section className="panel section-panel lesson-panel">
        <div className="topic-label"><BookOpen size={16} /> {t('Exercise {n} of {total}', { n: Math.min(index + 1, lesson.exercises.length), total: lesson.exercises.length })}</div>
        <h2>{t(done ? 'Ready to practice' : move ? 'Correct' : step.fen.split(' ')[1] === 'w' ? 'White to move' : 'Black to move')}</h2>
        <p>{t(done ? 'Finish the lesson with three related puzzles.' : step.note)}</p>
        {error && <p className="feedback" role="status">{error}</p>}
        {reveal && <p className="hint"><Lightbulb size={16} /> {t('Move {from} to {to}.', { from: origin, to: target })}</p>}
        <div className="actions">
          {done ? <button className="button primary" onClick={onPractice}>{t('Start three puzzles')}</button>
            : settings.training.hints && !move && <button className="button secondary" onClick={() => setReveal(!reveal)}><Lightbulb size={16} />{t(reveal ? 'Hide hint' : 'Hint')}</button>}
        </div>
      </section>
    </div>
  </>
}

export function GuidedLine({ lesson, backLabel, onBack, onComplete, onNext }) {
  const settings = usePreferences()
  const side = lesson.white ? 'w' : 'b'
  const first = new Chess(lesson.fen).turn() === side ? 0 : 1
  const frames = useMemo(() => {
    const chess = new Chess(lesson.fen)
    return [{ fen: chess.fen() }, ...lesson.moves.map(san => {
      const move = chess.move(san)
      return { fen: chess.fen(), move }
    })]
  }, [lesson])
  const [ply, setPly] = useState(first)
  const [feedback, setFeedback] = useState(null)
  const [replying, setReplying] = useState(false)
  const [reveal, setReveal] = useState(false)
  const replyTimer = useRef(null)
  useEffect(() => () => clearTimeout(replyTimer.current), [])
  const done = ply >= lesson.moves.length
  const last = frames[ply].move
  const nextMove = !done && !replying ? frames[ply + 1].move : null
  // Explain the latest moves on the board: your move and the reply to it.
  const recent = !lesson.course && ply >= 1
    ? (ply >= 2 && frames[ply].move.color !== side && frames[ply - 1].move.color === side ? [ply - 1, ply] : [ply]) : []
  const label = move => (move.color === 'w' ? move.before.split(' ')[5] + '. ' : move.before.split(' ')[5] + '… ') + move.san
  const explained = recent.map(index => moveSection(frames[index - 1].fen, frames[index].move.lan,
    frames[index].move.color === side ? 'Your move {move}' : 'Opponent’s move {move}', { san: label(frames[index].move), sound: true }))
  const hint = nextMove && (t(lesson.notes[ply]) || (lesson.course && shortMoveIdea(nextMove)))

  function play(move) {
    if (move.lan !== frames[ply + 1].move.lan) {
      if (lesson.fen && new Chess(move.after).isStalemate()) {
        setFeedback({ text: t('That is stalemate. Black’s king has no legal move and is out of check.') })
      } else {
        setFeedback({ text: t('Try the move that follows this lesson’s plan.') })
      }
      return
    }
    const next = Math.min(ply + 2, lesson.moves.length)
    const text = lesson.course ? t('Good move') : next > ply + 1
      ? t('Correct. You played {move} and your opponent replied {reply}.', { move: move.san, reply: lesson.moves[ply + 1] })
      : t('Correct. You played {move}.', { move: move.san })
    setFeedback({ text, correct: true })
    setReveal(false)
    setPly(ply + 1)
    if (next === ply + 1) {
      onComplete()
      return
    }
    // Let your move land before the opponent replies.
    setReplying(true)
    replyTimer.current = setTimeout(() => {
      setPly(next)
      setReplying(false)
      if (next === lesson.moves.length) onComplete()
    }, 450)
  }

  return <>
    <button className="button ghost back" onClick={onBack}><ArrowLeft size={16} /> {backLabel}</button>
    <PageTitle title={t(lesson.name)} subtitle={lesson.course ? t(side === 'w' ? 'Practice as White' : 'Practice as Black') : t(lesson.description)} />
    <div className="study-grid">
      <Board fen={frames[ply].fen} orientation={side} last={last ? [last.from, last.to] : []}
        onMove={done || replying ? undefined : play} label={lesson.fen ? 'Endgame lesson chessboard' : 'Opening lesson chessboard'} />
      <div className="study-side">
        <section className="panel section-panel lesson-panel">
          <div className="topic-label"><BookOpen size={16} /> {lesson.eco
            ? lesson.eco + ' · ' + Math.min(Math.floor(ply / 2) + 1, Math.ceil(lesson.moves.length / 2)) + ' / ' + Math.ceil(lesson.moves.length / 2)
            : t(lesson.category)}</div>
          <h2>{t(done ? 'Lesson complete' : frames[ply].fen.split(' ')[1] === 'w' ? 'White to move' : 'Black to move')}</h2>
          {feedback && <p className={'feedback' + (lesson.course && feedback.correct ? ' success' : '')} role="status">{feedback.text}</p>}
          {done && (lesson.summary || !lesson.course) && <p>{t(lesson.summary || 'Try the line again from the start, or pick another opening.')}</p>}
          {nextMove && (lesson.course ? <div className="opening-next-move">
            <h3>{t('Next move')}</h3>
            {hint && <p>{hint}</p>}
            {reveal && <strong>{t('Play {move}.', { move: nextMove.san })}</strong>}
          </div> : <>
            {hint && <p>{hint}</p>}
            {reveal && <p className="hint"><Lightbulb size={17} /> {t('Play {move}.', { move: nextMove.san })}</p>}
          </>)}
          <Explanation sections={explained} />
          <div className="actions">
            {done && onNext && <button className="button primary" onClick={onNext}>{t('Next lesson')} <ChevronRight size={16} /></button>}
            {nextMove && settings.training.hints && <button className="button secondary" onClick={() => setReveal(!reveal)}><CircleHelp size={16} />{t(reveal ? 'Hide move' : 'Show move')}</button>}
            <button className="button ghost" onClick={() => {
              clearTimeout(replyTimer.current)
              setReplying(false)
              setPly(first)
              setFeedback(null)
              setReveal(false)
            }}><RotateCcw size={16} /> {t('Restart')}</button>
          </div>
        </section>
        {lesson.course ? <details className="panel opening-history">
          <summary>{t('Moves played')}</summary>
          <p>{lesson.moves.slice(0, ply).join(' ') || t('Starting position')}</p>
        </details> : <section className="panel section-panel line-static"><small>{t('Moves played')}</small>
          <strong>{lesson.moves.slice(0, ply).join(' ') || t('Starting position')}</strong></section>}
      </div>
    </div>
  </>
}
