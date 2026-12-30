import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ArrowLeft, Clock3, Crown, Eye, Flame, Lightbulb, Puzzle, RotateCcw, Percent,
  Swords, Target, Trophy, Zap } from 'lucide-react'
import { Board } from './Board.jsx'
import { PageTitle, siteOptions } from './Overview.jsx'
import puzzles from './puzzles.json'
import { phases, pickPuzzle, puzzleRecord, puzzleTiming, puzzleTracks, themeGroups, themes, today, trackPuzzleRecord } from './puzzle-data.mjs'
import { playSound, usePreferences } from './preferences.jsx'
import { dailyPuzzleGoal } from './settings.mjs'
import { formatNumber, t, tn } from './i18n.mjs'
import { Explanation, moveSection } from './Explanation.jsx'
import { explainMove, headline } from './explain.mjs'

// The whole solution, move by move: each of your moves with its ideas, then the opponent's reply.
function solutionSections(fen, solution) {
  const chess = new Chess(fen)
  const sections = []
  solution.forEach((uci, index) => {
    const before = chess.fen()
    const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    if (index === 0) return
    if (index % 2 === 1) sections.push({ title: '{move}', vars: { move: move.san }, points: explainMove(before, uci, { sound: true }).slice(0, 4) })
    else sections.at(-1)?.points.push({ text: 'The opponent replies {move}.', vars: { move: move.san }, tone: 'info' },
      ...headline(before, uci, 1).map(item => ({ ...item, sub: true })))
  })
  return sections
}

const phaseIcons = { opening: Zap, middlegame: Swords, endgame: Crown }

function toMove(uci) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }
}

export function filterName(filter) {
  if (!filter || filter.kind === 'mix') return t('Rated training')
  if (filter.kind === 'track') return t('{track} training', { track: t(puzzleTracks[filter.value].label) })
  if (filter.kind === 'lesson') return t('Practice: {lesson}', { lesson: t(filter.title) })
  return t(phases[filter.value]?.label || themes[filter.value]?.label || filter.value)
}

export function PuzzleHome({ record, coach, onStart }) {
  const dailyGoal = dailyPuzzleGoal(usePreferences(), coach.level)
  const stats = puzzleRecord(record, coach.puzzleTargets.mix)
  const recommended = coach.recommendations.find(item => item.kind === 'puzzles').track
  const tracks = [...new Set([recommended, ...['rapid', 'blitz', 'bullet'].filter(mode => coach.activeModes.includes(mode)), 'mix'])]
  const day = stats.days[today()] || { ok: 0, n: 0 }
  const accuracy = stats.attempts ? Math.round(stats.solved / stats.attempts * 100) : null
  const counts = useMemo(() => {
    const result = {}
    for (const puzzle of puzzles) for (const theme of puzzle[4].split(' ')) result[theme] = (result[theme] || 0) + 1
    return result
  }, [])
  return <>
    <PageTitle title={t('Puzzles')} subtitle={t('{n} rated puzzles from real games, matched to your level.', { n: formatNumber(puzzles.length) })} />
    <div className="stats puzzle-stats">
      <div className="panel stat"><span className="stat-icon"><Trophy size={20} /></span><div><strong>{stats.rating}</strong><span>{t('Mix puzzle rating')}</span></div></div>
      <div className="panel stat"><span className="stat-icon"><Target size={20} /></span><div><strong>{Math.min(day.n, dailyGoal)} / {dailyGoal}</strong><span>{t('Today’s goal')}</span></div>
        <div className="goal-ring" style={{ '--goal': Math.min(1, day.n / dailyGoal) }} /></div>
      <div className="panel stat"><span className="stat-icon"><Flame size={20} /></span><div><strong>{stats.streak}</strong><span>{t('Mix streak · best {n} across tracks', { n: stats.best })}</span></div></div>
      <div className="panel stat"><span className="stat-icon"><Percent size={20} /></span><div><strong>{accuracy === null ? '—' : accuracy + '%'}</strong><span>{t('{n} solved or tried', { n: stats.attempts })}</span></div></div>
    </div>
    <div className="puzzle-track-grid">{tracks.map(track => {
      const config = puzzleTracks[track]
      const data = trackPuzzleRecord(record, track, coach.puzzleTargets[track])
      const siteRatings = siteOptions.filter(([site]) => coach.siteRatings[track]?.[site] != null).map(([site, label]) => coach.siteRatings[track][site] + ' ' + label).join(' · ')
      return <section className="panel section-panel puzzle-track" key={track}>
        <div className="section-head"><h2>{t(config.label)}</h2>{track === recommended && <small className="topic-label">{t('Recommended')}</small>}</div>
        <p>{t(config.description)}</p>
        <p><strong>{t('{n} puzzle rating', { n: data.rating })}</strong>{siteRatings && <small className="muted"> · {siteRatings}</small>}</p>
        <button className={'button ' + (track === recommended ? 'primary' : 'secondary')}
          onClick={() => onStart(track === 'mix' ? { kind: 'mix' } : { kind: 'track', value: track })}>
          <Puzzle size={16} /> {track === 'mix' ? t('Start solving') : t('Train {track}', { track: t(config.label) })}
        </button>
      </section>
    })}</div>
    <h2 className="section-title">{t('By game phase')}</h2>
    <div className="phase-grid">{Object.entries(phases).map(([id, phase]) => {
      const Icon = phaseIcons[id]
      const own = stats.themes[id]
      return <button key={id} className={'panel phase-card ' + id} onClick={() => onStart({ kind: 'phase', value: id })}>
        <span className="phase-icon"><Icon size={22} /></span>
        <h3>{t(phase.label)}</h3>
        <p>{t(phase.text)}</p>
        <span className="phase-meta">{tn(counts[id], '{n} puzzle', '{n} puzzles')}{own ? ' · ' + t('{n}% solved', { n: Math.round(own.ok / own.n * 100) }) : ''}</span>
      </button>
    })}</div>
    {themeGroups.map(group => <section key={group.label}>
      <h2 className="section-title">{t(group.label)}</h2>
      <div className="theme-grid">{group.themes.filter(theme => counts[theme]).map(theme => {
        const own = stats.themes[theme]
        const share = own ? own.ok / own.n : 0
        return <button key={theme} className="theme-tile" onClick={() => onStart({ kind: 'theme', value: theme })} title={t(themes[theme].text)}>
          <strong>{t(themes[theme].label)}</strong>
          <small>{own ? t('{done} of {total} solved', { done: own.ok, total: own.n }) : tn(counts[theme], '{n} puzzle', '{n} puzzles')}</small>
          <span className="theme-bar"><span style={{ width: share * 100 + '%' }} /></span>
        </button>
      })}</div>
    </section>)}
  </>
}

// `set` runs a fixed set of puzzles from a training bundle: it picks them, counts them and ends the session.
export function PuzzleSession({ filter, set, record, coach, backLabel, onRecord, onBack, onFinishLesson }) {
  const settings = usePreferences()
  const track = filter?.kind === 'track' ? filter.value : 'mix'
  const seed = coach.puzzleTargets[track]
  const stats = trackPuzzleRecord(record, track, seed)
  const clockConfig = puzzleTracks[track].clock
  const clock = clockConfig && settings.training.timer ? { ...clockConfig, seconds: settings.training[clockConfig.setting] } : null
  const weaknesses = [...(coach.weaknessByMode[track] || []), ...coach.weaknesses].slice(0, 5).flatMap(item => item.tags)
  const easy = filter?.easy || coach.level === 'starter' || coach.level === 'beginner'
  function choosePuzzle(exclude) {
    if (set) return set.pick(exclude)
    return pickPuzzle(puzzles, filter, { rating: stats.rating, log: stats.log, track, weaknesses, easy, exclude })
  }
  const [puzzle, setPuzzle] = useState(() => choosePuzzle())
  const [lessonSeen, setLessonSeen] = useState([])
  const [state, setState] = useState(null)
  const [hint, setHint] = useState(0)
  const [result, setResult] = useState(null)
  const [remaining, setRemaining] = useState(null)
  const [notes, setNotes] = useState([])
  const timers = useRef([])
  const began = useRef(null)
  const recorded = useRef(false)
  const retrying = useRef(false)
  const solution = puzzle ? puzzle[2].split(' ') : []
  const solver = puzzle?.[1].split(' ')[1] === 'w' ? 'b' : 'w'
  const orientation = settings.board.orientation === 'white' ? 'w' : solver

  function later(fn, delay) {
    timers.current.push(setTimeout(fn, delay))
  }
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // Start: show the position, then play the opponent's move that sets up the puzzle.
  useEffect(() => {
    if (!puzzle) return
    timers.current.forEach(clearTimeout)
    timers.current = []
    recorded.current = false
    began.current = null
    setHint(0)
    setResult(null)
    setRemaining(null)
    setNotes([])
    setState({ fen: puzzle[1], ply: 0, last: [], status: 'intro', mark: null, failed: false })
    later(() => {
      began.current = performance.now()
      setState(previous => advance(previous, 0))
    }, 650)
  }, [puzzle])

  function advance(previous, ply) {
    const chess = new Chess(previous.fen)
    const move = chess.move(toMove(solution[ply]))
    return { ...previous, fen: chess.fen(), ply: ply + 1, last: [move.from, move.to], status: 'play', mark: null }
  }

  function finish(won, seconds = elapsed()) {
    if (recorded.current) return
    recorded.current = true
    playSound(won ? 'correct' : 'wrong', settings.interface)
    if (retrying.current) {
      setResult({ won, change: 0, retry: true })
      return
    }
    const timing = puzzleTiming(clock, seconds, won)
    const next = onRecord(puzzle, won, { track, seed, ...timing })
    set?.onResult(puzzle, won)
    setResult({ won, change: next.rating - stats.rating, ...timing })
  }

  const elapsed = () => began.current == null ? 0 : (performance.now() - began.current) / 1000

  function expire() {
    finish(false)
    timers.current.forEach(clearTimeout)
    setState(previous => ({ ...previous, status: 'timeout', failed: true }))
  }

  useEffect(() => {
    if (!clock || retrying.current || recorded.current || !['play', 'reply'].includes(state?.status)) return
    const update = () => {
      const left = Math.max(0, Math.ceil(clock.seconds - elapsed()))
      setRemaining(left)
      if (!left && clock.kind === 'hard' && !recorded.current) expire()
    }
    update()
    const timer = setInterval(update, 150)
    return () => clearInterval(timer)
  }, [puzzle, state?.status, clock?.kind, clock?.seconds])

  function play(move) {
    if (!state || state.status !== 'play') return
    const seconds = elapsed()
    if (clock?.kind === 'hard' && !retrying.current && !recorded.current && seconds >= clock.seconds) {
      expire()
      return
    }
    const expected = solution[state.ply]
    const mates = new Chess(move.after).isCheckmate()
    if (move.lan === expected || mates) {
      const ply = state.ply + 1
      const done = ply >= solution.length || mates
      setHint(0)
      setNotes([moveSection(state.fen, move.lan, 'Why {move} works', { san: move.san, sound: true })])
      setState({ ...state, fen: move.after, ply, last: [move.from, move.to], status: done ? 'solved' : 'reply', mark: { square: move.to, cls: 'best' } })
      if (done) finish(!state.failed && hint === 0, seconds)
      else later(() => setState(previous => ({ ...advance(previous, ply), status: 'play' })), 420)
    } else {
      const why = moveSection(state.fen, move.lan, 'Why {move} doesn’t work', { san: move.san })
      why?.points.push({ text: 'It does not exploit the weakness in this position; look for a more forcing move such as a check, capture or threat.', vars: {}, tone: 'bad' })
      setNotes([why].filter(Boolean))
      setState({ ...state, fen: move.after, last: [move.from, move.to], status: 'wrong', mark: { square: move.to, cls: 'mistake' }, failed: true, retry: state })
      if (!recorded.current) finish(false, seconds)
      later(() => setState(previous => previous.retry ? { ...previous.retry, failed: true, status: 'play', mark: null } : previous), 700)
    }
  }

  function showSolution() {
    if (!state) return
    if (!recorded.current) finish(false)
    let current = { ...state, failed: true, status: 'showing' }
    setState(current)
    solution.slice(state.ply).forEach((_, index) => later(() => setState(previous => {
      const next = advance(previous, previous.ply)
      return { ...next, status: next.ply >= solution.length ? 'shown' : 'showing' }
    }), 550 * (index + 1)))
  }

  function nextPuzzle() {
    retrying.current = false
    if (set?.finished) { set.onFinish(); return }
    const exclude = [...lessonSeen, ...(puzzle ? [puzzle[0]] : [])]
    if (set) setLessonSeen(exclude)
    if (filter?.kind === 'lesson') {
      if (exclude.length >= filter.count) { onFinishLesson(); return }
      setLessonSeen(exclude)
    }
    setPuzzle(choosePuzzle(exclude))
  }

  useEffect(() => {
    if (!settings.training.autoAdvance || state?.status !== 'solved' || result?.retry) return
    const timer = setTimeout(nextPuzzle, 1050)
    return () => clearTimeout(timer)
  }, [state?.status, settings.training.autoAdvance, result?.retry])

  useEffect(() => {
    function onKey(event) {
      if (document.querySelector('dialog[open]')) return
      if ((event.key === 'Enter' || event.key === 'ArrowRight') && state && ['solved', 'shown', 'timeout'].includes(state.status)) {
        event.preventDefault()
        nextPuzzle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const back = backLabel || t(filter.kind === 'lesson' ? 'Learn chess' : 'All puzzles')
  const title = set ? set.title : filterName(filter)
  if (!puzzle) return <>
    <button className="button ghost back" onClick={onBack}><ArrowLeft size={16} /> {back}</button>
    <PageTitle title={title} subtitle={t('No puzzles match this selection.')} />
  </>

  const expected = state && state.status === 'play' ? solution[state.ply] : null
  const done = state && ['solved', 'shown', 'timeout'].includes(state.status)
  const puzzleThemes = puzzle[4].split(' ').filter(theme => themes[theme])
  const phase = ['opening', 'middlegame', 'endgame'].find(name => puzzle[4].includes(name))
  const movesLeft = Math.ceil((solution.length - 1) / 2)

  return <>
    <button className="button ghost back" onClick={onBack}><ArrowLeft size={16} /> {back}</button>
    <PageTitle title={title} subtitle={set ? set.subtitle : filter.kind === 'lesson' ? t('Puzzle {n} of {total}', { n: lessonSeen.length + 1, total: filter.count }) : t('Puzzle rating {rating} · streak {streak}', { rating: stats.rating, streak: stats.streak })} />
    <div className="study-grid">
      <Board fen={state?.fen || puzzle[1]} orientation={orientation} last={state?.last || []}
        onMove={state?.status === 'play' ? play : undefined} label="Puzzle chessboard" badge={state?.mark}
        highlights={expected && hint >= 1 ? [expected.slice(0, 2)] : []}
        arrows={expected && hint >= 2 ? [{ from: expected.slice(0, 2), to: expected.slice(2, 4), color: 'var(--board-hint)' }] : []} />
      <div className="study-side">
        <section className={'panel section-panel puzzle-panel ' + (state?.status || '')}>
          <div className="puzzle-turn">
            <span className={'turn-dot ' + solver} />
            <div>
              <h2>{t(done ? (state.status === 'solved' && !state.failed && result?.won ? 'Solved' : state.status === 'solved' ? 'Solved with help'
                : state.status === 'timeout' ? 'Time’s up' : 'Solution shown')
                : state?.status === 'wrong' ? 'Not this move' : state?.status === 'intro' ? 'Get ready…' : 'Your turn')}</h2>
              <p>{done ? t('Press Enter or → for the next puzzle.')
                : state?.status === 'wrong' ? t('That move doesn’t work. Look again.')
                : t(solver === 'w' ? 'Find the best move for White.' : 'Find the best move for Black.') + (movesLeft > 1 ? ' ' + tn(movesLeft, '{n} move to find.', '{n} moves to find.') : '')}</p>
            </div>
          </div>
          {clock && !done && !recorded.current && !retrying.current && <p className={'puzzle-clock' + (remaining != null && remaining <= 10 ? ' low-time' : '')}><Clock3 size={16} />
            {remaining === 0 ? t('Over the time target') : t(clock.kind === 'soft' ? '{n} s · time target' : '{n} s · remaining', { n: remaining ?? clock.seconds })}</p>}
          {result && !result.retry && <div className={'rating-change ' + (result.change >= 0 ? 'up' : 'down')}>
            <Trophy size={16} /> {stats.rating} <strong>{result.change >= 0 ? '+' + result.change : '−' + Math.abs(result.change)}</strong>
          </div>}
          {result?.seconds != null && <p className={'puzzle-clock' + (remaining != null && remaining <= 10 ? ' low-time' : '')}><Clock3 size={16} /> {t('{n} s', { n: result.seconds })}
            {result.slow ? ' · ' + t('over target') : ''}{result.speed != null ? ' · ' + t('speed score {n}/100', { n: result.speed }) : ''}</p>}
          {expected && hint > 0 && !settings.board.arrows && <p className="hint"><Lightbulb size={16} />
            {hint === 1 ? t('Look at the piece on {square}.', { square: expected.slice(0, 2) }) : t('Try {from} to {to}.', { from: expected.slice(0, 2), to: expected.slice(2, 4) })}</p>}
          {!done && <Explanation sections={notes} />}
          <div className="actions">
            {done ? <button className="button primary" onClick={nextPuzzle}>
              {set?.finished ? set.finishLabel : t(filter?.kind === 'lesson' && lessonSeen.length + 1 === filter.count ? 'Complete lesson' : 'Next puzzle')}</button> : <>
              {settings.training.hints && !set?.test && <button className="button secondary" onClick={() => setHint(Math.min(2, hint + 1))} disabled={state?.status !== 'play' || hint >= 2}>
                <Lightbulb size={16} /> {t(hint === 0 ? 'Hint' : 'Show the move')}</button>}
              <button className="button ghost" onClick={showSolution} disabled={state?.status !== 'play'}><Eye size={16} /> {t('Solution')}</button>
            </>}
            {state?.status === 'timeout' && <button className="button secondary" onClick={showSolution}><Eye size={16} /> {t('Solution')}</button>}
            {done && <button className="button ghost" onClick={() => { retrying.current = true; setPuzzle([...puzzle]) }}><RotateCcw size={15} /> {t('Retry')}</button>}
          </div>
        </section>
        {done && <section className="panel section-panel explanation-panel">
          <h2>{t('Solution explained')}</h2>
          <Explanation sections={solutionSections(puzzle[1], solution)} />
        </section>}
        <section className="panel section-panel puzzle-info">
          <div className="info-row"><span>{t('Puzzle rating')}</span><strong>{done ? puzzle[3] : t('Hidden until solved')}</strong></div>
          <div className="info-row"><span>{t('Phase')}</span><strong>{t(phases[phase]?.label) || '—'}</strong></div>
          {puzzle[5] && <div className="info-row"><span>{t('Opening')}</span><strong>{puzzle[5]}</strong></div>}
          <div className="info-row themes-row"><span>{t('Themes')}</span>
            <div className="chips">{done ? puzzleThemes.map(theme => <span key={theme} className="chip">{t(themes[theme].label)}</span>)
              : <span className="chip muted-chip">{t('Revealed after solving')}</span>}</div></div>
          <small className="credit">{t('Puzzle {id} from the Lichess puzzle database (CC0).', { id: puzzle[0] })}</small>
        </section>
      </div>
    </div>
  </>
}
