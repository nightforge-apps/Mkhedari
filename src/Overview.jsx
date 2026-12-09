import React, { useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ArrowDownToLine, Check, ChevronRight, Crosshair, Download, Flame, History, Play, Search, Star, Target, Trophy, X } from 'lucide-react'
import { Board } from './Board.jsx'
import { endgames, lessons, topics, trainingFocus } from './study-data.mjs'
import { phases, puzzleRecord, themes, today, trackPuzzleRecord } from './puzzle-data.mjs'
import { onboardingOptions } from './coach.mjs'
import { firstBlackOpening, starterLessons } from './starter.mjs'
import { BookOpen, CircleCheck, Crown, Puzzle, ShieldCheck } from 'lucide-react'
import { formatDate, formatNumber, t, tn, translateText } from './i18n.mjs'
import { dailyActivity, dayStreak, shareMix, weeklyActivity } from './activity.mjs'
import { usePreferences } from './preferences.jsx'
import { dailyPuzzleGoal } from './settings.mjs'

export const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1)
export const colorName = color => t(color === 'w' ? 'White' : 'Black')
export const modeName = mode => t(capitalize(mode))
export const outcomeName = outcome => t(outcome)
export const versus = game => game.timeClass === 'sample' ? t(game.opponent) : t('vs. {name}', { name: game.opponent })

const preview = new Chess()
preview.loadPgn('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6')

export function PageTitle({ title, subtitle, children }) {
  return <header className="page-title"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{children}</header>
}

const sameDay = time => time && today(time) === today()

function planTasks({ coach, drills, attempts, puzzles, completed, onCoachPractice, onGames, onPuzzles, onLesson }) {
  return coach.recommendations.map(item => {
    if (item.kind === 'learn') return { icon: BookOpen, title: t('Learn chess'), text: t(item.label),
      done: starterLessons.some(lesson => sameDay(completed[lesson.id])), action: () => onLesson('openings', item.lessonId), label: t('Start lesson') }
    if (item.kind === 'puzzles') {
      const record = trackPuzzleRecord(puzzles, item.track, coach.puzzleTargets[item.track])
      const tried = record.days[today()]?.n || 0
      const easy = ['starter', 'beginner'].includes(coach.level)
      const style = item.track !== 'mix' ? item.track : easy ? 'easy' : 'mix'
      const focus = themes[item.focus]?.label || phases[item.focus]?.label
      const titles = { rapid: '{n} rapid puzzles', blitz: '{n} blitz puzzles', bullet: '{n} bullet puzzles', easy: '{n} easy puzzles', mix: '{n} puzzles' }
      return { icon: Puzzle, title: t(titles[style], { n: item.count }),
        text: t('{done} of {total} today', { done: Math.min(tried, item.count), total: item.count }) + (focus ? ' · ' + t('Focus: {theme}', { theme: t(focus) }) : ''),
        done: tried >= item.count, action: () => onPuzzles(item.track === 'mix' ? { kind: 'mix' } : { kind: 'track', value: item.track }),
        label: t('Solve'), progress: Math.min(1, tried / item.count) }
    }
    if (item.kind === 'practice') {
      const positions = drills.filter(drill => drill.game.timeClass === item.mode)
      const solved = positions.filter(drill => sameDay(attempts[drill.id]?.lastSolvedAt)).length
      const due = positions.filter(drill => (attempts[drill.id]?.dueAt || 0) <= Date.now()).length
      const goal = Math.min(item.count, due + solved)
      return { icon: Target, title: goal ? tn(goal, 'Fix {n} {mode} mistake', 'Fix {n} {mode} mistakes', { mode: modeName(item.mode) }) : t('{mode} review', { mode: modeName(item.mode) }),
        text: goal ? t('{done} of {total} today', { done: Math.min(solved, goal), total: goal }) : positions.length ? t('All caught up for now') : t('Analyze a finished {mode} game to get practice positions', { mode: modeName(item.mode) }),
        done: positions.length > 0 && solved >= goal, action: positions.length ? () => onCoachPractice(item.mode) : onGames,
        label: t(positions.length ? 'Practice' : 'Your games') }
    }
    const opening = item.kind === 'opening'
    return { icon: opening ? BookOpen : Crown, title: t(opening ? 'Opening line' : 'Endgame technique'), text: t(item.label),
      done: (opening ? [...lessons, firstBlackOpening] : endgames).some(lesson => sameDay(completed[lesson.id])),
      action: () => onLesson(opening ? 'openings' : 'endgames', item.lessonId), label: t(opening ? 'Learn' : 'Train') }
  })
}

function TodayPlan({ tasks }) {
  const finished = tasks.filter(task => task.done).length
  return <section className="panel section-panel plan-panel">
    <div className="section-head"><div><h2>{t('Today’s plan')}</h2><small className="muted">{t('{done} of {total} done', { done: finished, total: tasks.length })}</small></div>
      <div className="plan-progress"><span style={{ width: finished / tasks.length * 100 + '%' }} /></div></div>
    <div className="plan-list" style={{ '--plan-size': tasks.length }}>{tasks.map(task => <button key={task.title} className={'plan-item' + (task.done ? ' done' : '')} onClick={task.action}>
      <span className="plan-icon">{task.done ? <CircleCheck size={20} /> : <task.icon size={19} />}</span>
      <span className="plan-text"><strong>{task.title}</strong><small>{task.text}</small>
        {task.progress !== undefined && !task.done && <span className="plan-bar"><span style={{ width: task.progress * 100 + '%' }} /></span>}</span>
      <span className="plan-action">{task.label} <ChevronRight size={15} /></span>
    </button>)}</div>
  </section>
}

function CoachSummary({ coach, username, onboarding, onOnboarding }) {
  return <section className="panel section-panel coach-summary">
    <div className="section-head"><div><h2>{t('Here’s your plan')}</h2>
      <small className="muted">{t(capitalize(coach.level))} · {t('{mode} focus', { mode: modeName(coach.mainTimeControl) })}</small>
    </div><Target size={20} /></div>
    {!username && <div className="coach-onboarding"><strong>{t('How much chess have you played?')}</strong>
      <div className="actions">{onboardingOptions.map(option => <button key={option.id} className={'button ' + (onboarding === option.id ? 'primary' : 'secondary')}
        aria-pressed={onboarding === option.id} onClick={() => onOnboarding(option.id)}>{t(option.label)}</button>)}</div></div>}
    {username && <dl className="metric-list coach-ratings">{Object.entries(coach.ratings).map(([mode, data]) => <div key={mode}>
      <dt>{modeName(mode)}</dt><dd>{data.rating ?? '—'}</dd></div>)}</dl>}
    {coach.weaknesses.length > 0 && <div className="coach-evidence">
      {coach.weaknesses.slice(0, 3).map(({ theme, mode, source, count, total }) => <div className="focus-row" key={theme + mode + source}>
        <strong>{t(theme)}</strong><small>{source === 'games'
          ? tn(total, '{count} of your last analyzed {mode} game', '{count} of your last {n} analyzed {mode} games', { count, mode: modeName(mode) })
          : tn(total, '{count} missed in {n} puzzle attempt', '{count} missed in {n} puzzle attempts', { count })}</small>
      </div>)}
    </div>}
  </section>
}

// The mix fades from the strongest theme to the faintest; colour stays reserved for the board.
const mixTones = ['strong', 'mid', 'soft', 'muted', 'faint', 'faint']

function GoalRing({ value, done }) {
  return <span className={'goal-ring-large' + (done ? ' done' : '')} style={{ '--goal': value }} aria-hidden="true">
    {done && <Check size={18} strokeWidth={3} />}</span>
}

function HomeHero({ tasks, focus, hasGames, solvedToday, goal, onImport, onSample, onPractice }) {
  const next = tasks.find(task => !task.done)
  const met = solvedToday >= goal
  return <section className="panel home-hero">
    <div className="home-hero-copy">
      <span className="hero-chip">{t(next ? 'Up next' : 'All done for today')}</span>
      <h2>{next ? next.title : t('Today’s plan is complete')}</h2>
      <p>{next ? next.text : focus ? t(topics[focus.theme]) : t('Import your recent Chess.com games and turn the positions that cost you into short, repeatable drills.')}</p>
      <div className="actions">
        {next && <button className="button primary" onClick={next.action}><next.icon size={16} /> {next.label}</button>}
        {!hasGames ? <button className="button secondary" onClick={onImport}><ArrowDownToLine size={16} /> {t('Import from Chess.com')}</button>
          : focus ? <button className="button secondary" onClick={onPractice}><Target size={16} /> {t('Start practice')}</button> : null}
        {!hasGames && !next && <button className="button ghost" onClick={onSample}><Play size={15} /> {t('Try a sample')}</button>}
      </div>
      <div className="hero-goal">
        <GoalRing value={Math.min(1, solvedToday / goal)} done={met} />
        <div><strong>{tn(goal, '{done} of {n} puzzle today', '{done} of {n} puzzles today', { done: Math.min(solvedToday, goal) })}</strong>
          <small>{met ? t('Daily goal met') : tn(goal - solvedToday, '{n} more to reach your daily goal', '{n} more to reach your daily goal')}</small></div>
      </div>
    </div>
    <figure className="hero-board"><Board fen={preview.fen()} last={['d7', 'd6']} />
      <figcaption><span>{t('Italian Game')}</span><span>5… d6</span></figcaption>
    </figure>
  </section>
}

function Tile({ icon: Icon, label, value, note }) {
  return <div className="panel stat-tile">
    <span className="tile-label"><Icon size={15} aria-hidden="true" /> {label}</span>
    <strong>{value}</strong>
    {note && <small>{note}</small>}
  </div>
}

function TrainingChart({ days }) {
  const [range, setRange] = useState('days')
  const bars = range === 'days' ? dailyActivity(days) : weeklyActivity(days)
  const total = bars.reduce((sum, bar) => sum + bar.n, 0)
  const max = Math.max(1, ...bars.map(bar => bar.n))
  const subtitle = range === 'days'
    ? tn(total, '{n} puzzle in the last 7 days', '{n} puzzles in the last 7 days') + ' · ' + t('avg {n} a day', { n: formatNumber(Math.round(total / 7 * 10) / 10) })
    : tn(total, '{n} puzzle in the last 8 weeks', '{n} puzzles in the last 8 weeks') + ' · ' + t('avg {n} a week', { n: formatNumber(Math.round(total / 8 * 10) / 10) })
  return <section className="panel section-panel chart-panel">
    <div className="section-head"><div><h2>{t('Your training')}</h2><small className="muted">{subtitle}</small></div>
      <Segmented value={range} onChange={setRange} label={t('Chart range')}
        options={[['days', t('7 days')], ['weeks', t('8 weeks')]]} /></div>
    <div className="bar-chart" role="img" aria-label={subtitle}>
      {bars.map(bar => {
        const label = range === 'days' ? formatDate(bar.time, { weekday: 'short' }) : formatDate(bar.time, { month: 'short', day: 'numeric' })
        return <div key={bar.time} className={'bar-column' + (bar.current ? ' current' : '')} title={label + ': ' + tn(bar.n, '{n} puzzle', '{n} puzzles')}>
          <span className="bar-value">{bar.n || ''}</span>
          <span className={'bar' + (bar.current ? ' today' : '') + (bar.n ? '' : ' no-data')}
            style={{ height: bar.n ? Math.max(6, bar.n / max * 100) + '%' : undefined }} />
          <span className="bar-label">{label}</span>
        </div>
      })}
    </div>
  </section>
}

function MixPanel({ drills, puzzleThemes, onStats }) {
  const positions = {}
  for (const drill of drills) positions[drill.theme] = (positions[drill.theme] || 0) + 1
  const fromGames = drills.length > 0
  const counts = fromGames ? positions
    : Object.fromEntries(Object.entries(puzzleThemes).filter(([key]) => themes[key]).map(([key, value]) => [key, value.n]))
  const mix = shareMix(counts)
  const name = key => key === 'other' ? t('Other') : t(fromGames ? key : themes[key].label)
  return <section className="panel section-panel mix-panel">
    <div className="section-head"><div><h2>{t(fromGames ? 'Your mistake mix' : 'Your puzzle mix')}</h2>
      <small className="muted">{fromGames ? tn(mix.total, '{n} position from analyzed games', '{n} positions from analyzed games')
        : tn(mix.total, '{n} puzzle theme tried', '{n} puzzle themes tried')}</small></div>
      <button className="button ghost" onClick={onStats}>{t('Stats')}</button></div>
    {mix.items.length ? <>
      <div className="mix-strip" aria-hidden="true">{mix.items.map((item, index) =>
        <span key={item.key} className={'tone-' + mixTones[index]} style={{ flexGrow: item.share }} />)}</div>
      <div className="mix-list">{mix.items.map((item, index) => <div className="mix-row" key={item.key}>
        <span className={'mix-dot tone-' + mixTones[index]} />
        <span className="mix-name">{name(item.key)}</span>
        <span className="mix-bar"><span className={'tone-' + mixTones[index]} style={{ width: item.share / mix.items[0].share * 100 + '%' }} /></span>
        <span className="mix-share">{Math.round(item.share * 100)}%</span>
      </div>)}</div>
    </> : <p className="mix-empty">{t('Analyze games or solve puzzles to see which themes come up most.')}</p>}
  </section>
}

export function Segmented({ value, options, onChange, label }) {
  return <div className="segmented" role="radiogroup" aria-label={label}>{options.map(([id, text]) =>
    <button key={id} type="button" role="radio" aria-checked={value === id} className={value === id ? 'active' : ''} onClick={() => onChange(id)}>{text}</button>)}</div>
}

export function Overview({ games, reports, drills, due, username, account, puzzles, completed, coach, onboarding, attempts, onOnboarding, onImport, onSample, onGames, onGame,
  onPractice, onCoachPractice, onOpenings, onLesson, onPuzzles, onStats }) {
  const settings = usePreferences()
  const imported = games.filter(game => game.timeClass !== 'sample')
  const reviewed = imported.filter(game => reports[game.id]).length
  const [focus] = trainingFocus(drills)
  const stats = puzzleRecord(puzzles, coach.puzzleTargets.mix)
  const week = dailyActivity(stats.days)
  const streak = dayStreak(stats.days)
  const goal = dailyPuzzleGoal(settings, coach.level)
  const tasks = planTasks({ coach, drills, attempts, puzzles, completed, onCoachPractice, onGames, onPuzzles, onLesson })
  const name = account?.username || username
  return <>
    <PageTitle title={t('Chess study')}
      subtitle={[name, capitalize(formatDate(Date.now(), { weekday: 'long', month: 'long', day: 'numeric' })),
        tn(imported.length, '{n} game', '{n} games'), t('{n} analyzed', { n: reviewed })].filter(Boolean).join(' · ')} />
    <div className="home-top">
      <HomeHero tasks={tasks} focus={focus} hasGames={imported.length > 0} solvedToday={week.at(-1).n} goal={goal}
        onImport={onImport} onSample={onSample} onPractice={onPractice} />
      <div className="tile-grid">
        <Tile icon={Trophy} label={t('Puzzle rating')} value={stats.rating}
          note={tn(stats.solved, '{n} puzzle solved', '{n} puzzles solved')} />
        <Tile icon={CircleCheck} label={t('Solved this week')} value={week.reduce((sum, day) => sum + day.ok, 0)}
          note={tn(week.reduce((sum, day) => sum + day.n, 0), '{n} attempt', '{n} attempts')} />
        <Tile icon={Target} label={t('Drills due')} value={due}
          note={tn(drills.length, '{n} saved position', '{n} saved positions')} />
        <Tile icon={Flame} label={t('Current streak')} value={tn(streak.current, '{n} day', '{n} days')}
          note={t('best {n}', { n: streak.best })} />
      </div>
    </div>
    <div className="home-lower">
      <TrainingChart days={stats.days} />
      <MixPanel drills={drills} puzzleThemes={stats.themes} onStats={onStats} />
    </div>
    <TodayPlan tasks={tasks} />
    <CoachSummary coach={coach} username={username} onboarding={onboarding} onOnboarding={onOnboarding} />
  </>
}

export function Empty({ icon: Icon, title, text, action, onAction, children }) {
  return <div className="panel empty"><span className="stat-icon"><Icon size={23} /></span><h2>{title}</h2><p>{text}</p>
    <div className="actions"><button className="button primary" onClick={onAction}>{action}</button>{children}</div></div>
}

export function ImportDialog({ username, onImport, onAnalysis, onClose }) {
  const [name, setName] = useState(username)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const dialog = useRef(null)
  useEffect(() => { dialog.current.showModal() }, [])

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try { await onImport(name) }
    catch (failure) {
      setError(translateText(failure.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')))
      setBusy(false)
    }
  }

  return <dialog ref={dialog} onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
    <form onSubmit={submit}>
      <div className="section-head"><div className="stat-icon"><ArrowDownToLine size={20} /></div>
        <button className="icon-button" type="button" onClick={onClose} aria-label={t('Close')} disabled={busy}><X size={21} /></button>
      </div>
      <button type="button" className="button secondary" disabled={busy} onClick={onAnalysis}>{t('PGN and Lichess')}</button>
      <h2>{t('Import from Chess.com')}</h2>
      <p>{t('Enter your public username to save the account, load its stats, and import up to 25 recent finished games.')}</p>
      <label htmlFor="username">{t('Chess.com username')}</label>
      <input id="username" autoFocus value={name} onChange={event => setName(event.target.value)} required
        spellCheck="false" autoComplete="off" maxLength={30} placeholder={t('Your username')} />
      {error && <p className="error" role="alert">{error}</p>}
      <p className="fair-note"><ShieldCheck size={14} /> {t('Mkhedari reads your public profile, stats, and finished games without signing in.')}</p>
      <button className="button primary" type="submit" disabled={busy || !name.trim()}>
        {busy ? <><span className="spinner" /> {t('Importing…')}</> : <>{t('Import games')}</>}
      </button>
    </form>
  </dialog>
}

function GameRow({ game, report, favorite, onClick }) {
  return <button className="game-row" onClick={onClick}>
    <span className={'game-piece ' + game.color}>{game.color === 'w' ? '♘' : '♞'}</span>
    <span className="game-detail"><strong>{versus(game)}</strong>
      <small>{game.opening?.name || t('Unclassified opening')} · {modeName(game.timeClass)}</small></span>
    <span className={'outcome ' + game.outcome.toLowerCase()}>{outcomeName(game.outcome)}</span>
    {favorite && <Star className="favorite-mark" size={15} fill="currentColor" aria-label={t('Favorite')} />}
    {report && <Check className="reviewed" size={17} aria-label={t('Analyzed')} />}
    <ChevronRight className="row-arrow" size={16} />
  </button>
}

export function Games({ games, reports, username, favorites = [], query = '', onClearQuery, onGame, onImport, onSample, onExport, job, progress, onBatch, onStop }) {
  const [filter, setFilter] = useState('all')
  const pending = games.filter(game => !reports[game.id] && game.timeClass !== 'sample')
  const search = query.trim().toLocaleLowerCase()
  const matches = game => !search || [versus(game), game.opponent, game.opening?.name, game.opening?.eco, modeName(game.timeClass), outcomeName(game.outcome)]
    .some(text => text?.toLocaleLowerCase().includes(search))
  const starred = new Set(favorites.map(game => game.id))
  const source = filter === 'favorites' ? favorites : games
  const filtered = source.filter(game => (filter === 'all' || filter === 'favorites' || (filter === 'reviewed' ? reports[game.id] : !reports[game.id])) && matches(game))
  return <>
    <PageTitle title={t('Your games')} subtitle={username ? t('Finished games imported for {name}', { name: username }) : t('Analyze finished games and find positions to practice.')}>
      <div className="actions">
        <button className="button secondary" disabled={!!job} onClick={onImport}><ArrowDownToLine size={16} /> {t('Import games')}</button>
        {pending.length > 0 && <button className="button primary" disabled={!!job} onClick={() => onBatch(pending, true)}>
          <Crosshair size={17} /> {tn(pending.length, 'Analyze {n} game', 'Analyze {n} games')}
        </button>}
      </div>
    </PageTitle>
    {!!job?.batch && <div className="panel batch-panel" role="status"><div><strong>{t('Analyzing game {index} of {total}', { index: job.index + 1, total: job.total })}</strong>
      <small>{t(progress?.stage || 'Starting Stockfish')}{progress && ' · ' + progress.done + '/' + progress.total}</small></div>
      <button className="button secondary" onClick={onStop}>{t('Stop after this game')}</button></div>}
    {games.length || favorites.length ? <section className="panel section-panel">
      <div className="games-toolbar">
        <Segmented value={filter} onChange={setFilter} label={t('Filter games')}
          options={[['all', t('All games')], ['pending', t('To analyze')], ['reviewed', t('Analyzed')], ['favorites', t('Favorites') + (favorites.length ? ' ' + favorites.length : '')]]} />
        {filter === 'favorites' && favorites.length > 0 && <button className="button ghost" onClick={() => onExport(favorites)}><Download size={16} /> {t('Save all as PGN')}</button>}
        {search && <button className="search-chip" onClick={onClearQuery}><Search size={13} /> {query} <X size={13} aria-label={t('Clear search')} /></button>}
      </div>
      {filtered.length ? filtered.map(game => <GameRow key={game.id} game={game} report={reports[game.id] || game.report} favorite={starred.has(game.id)} onClick={() => onGame(game)} />)
        : <p className="no-results">{t(filter === 'favorites' && !favorites.length ? 'No favorites yet. Open a game and choose Add to favorites to keep it here for good.' : 'No matching games. Change the filter or search again.')}</p>}
    </section> : <Empty icon={History} title={t('No games here yet')} text={t('Fetch your recent games with your Chess.com username.')}
      action={t('Import games')} onAction={onImport}><button className="button ghost" onClick={onSample}><Play size={15} /> {t('Try a sample')}</button></Empty>}
  </>
}
