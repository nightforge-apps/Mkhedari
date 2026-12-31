import React, { useMemo, useState } from 'react'
import { ArrowRight, Crosshair, FileText, Flame, Play, RefreshCw } from 'lucide-react'
import { Chess } from 'chess.js'
import { timeAgo } from './Account.jsx'
import { siteNames } from './accounts.mjs'
import { dailyActivity, dayStreak, shareMix, weeklyActivity } from './activity.mjs'
import { MiniBoard } from './Board.jsx'
import { formatName, GameTable } from './GameTable.jsx'
import { formatDate, formatNumber, t, tn } from './i18n.mjs'
import { initialFen } from './local-match.mjs'
import { PlanCard } from './Improve.jsx'
import { NavIcon } from './nav-icons.jsx'
import { cleanError, outcomeName, Segmented, siteName, siteOptions, versus } from './Overview.jsx'
import { usePreferences } from './preferences.jsx'
import { puzzleRecord, themes } from './puzzle-data.mjs'
import { dailyPuzzleGoal } from './settings.mjs'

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
            style={{ height: bar.n ? `max(6px, calc((100% - 46px) * ${bar.n / max}))` : undefined }} />
          <span className="bar-label">{label}</span>
        </div>
      })}
    </div>
  </section>
}

// The mix fades from the strongest theme to the faintest; colour stays reserved for the board.
const mixTones = ['strong', 'mid', 'soft', 'muted', 'faint', 'faint']

export function MixPanel({ drills, puzzleThemes }) {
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
        : tn(mix.total, '{n} puzzle theme tried', '{n} puzzle themes tried')}</small></div></div>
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

function greeting(name) {
  const hour = new Date().getHours()
  const text = t(hour < 5 || hour >= 18 ? 'Good evening' : hour < 12 ? 'Good morning' : 'Good afternoon')
  return name ? text + ', ' + name : text
}

// The newest game without a report, or the newest game when everything has been analyzed.
function LatestGame({ game, report, busy, onOpen, onAnalyze }) {
  const final = useMemo(() => {
    const chess = new Chess()
    chess.loadPgn(game.pgn)
    return { fen: chess.fen(), move: chess.history({ verbose: true }).at(-1) }
  }, [game.pgn])
  const accuracy = report?.accuracy?.[game.color]
  return <section className="panel latest-game">
    <div className="latest-copy">
      <span className="eyebrow">{t(report ? 'Latest report' : 'Next game to review')}</span>
      <h2><span className={'result-word ' + game.outcome.toLowerCase()}>{outcomeName(game.outcome)}</span> {versus(game)}</h2>
      <p>{[game.opening?.name || t('Unclassified opening'), formatName(game), siteName(game), game.endTime && timeAgo(game.endTime * 1000)].filter(Boolean).join(' · ')}</p>
      <div className="actions">{report
        ? <button className="button primary large" onClick={onOpen}>{t('Open report')}</button>
        : <button className="button primary large" onClick={onAnalyze} disabled={busy}><Crosshair size={18} /> {t('Analyze game')}</button>}
        {accuracy != null ? <span className="latest-accuracy">{t('Accuracy')} <strong>{accuracy}%</strong></span>
          : !report && <button className="button ghost large" onClick={onOpen}>{t('Look through the moves')}</button>}</div>
    </div>
    <div className="latest-board"><MiniBoard fen={final.fen} move={final.move} orientation={game.color} /></div>
  </section>
}

function ConnectPanel({ busy, onImport, onAnalysis, onSample }) {
  const [site, setSite] = useState('chesscom')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const label = t('{site} username', { site: siteNames[site] })
  async function submit(event) {
    event.preventDefault()
    setError('')
    try { await onImport(site, name) }
    catch (failure) { setError(cleanError(failure)) }
  }
  return <section className="panel connect-panel">
    <NavIcon id="analysis" />
    <div className="connect-copy"><h2>{t('Review your games with Stockfish')}</h2><p>{t('Enter your Chess.com or Lichess username to load your recent finished games.')}</p></div>
    <Segmented value={site} options={siteOptions} label={t('Site')} onChange={next => { if (!busy) { setSite(next); setError('') } }} />
    <form onSubmit={submit}>
      <input aria-label={label} placeholder={label} value={name} onChange={event => setName(event.target.value)} required maxLength={30} spellCheck="false" autoComplete="off" disabled={busy} />
      <button className="button primary large" disabled={busy || !name.trim()}>{busy ? <><span className="spinner" /> {t('Importing…')}</> : t('Fetch my games')}</button>
    </form>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions"><button className="button secondary" onClick={onAnalysis}><FileText size={16} /> {t('Import PGN')}</button>
      <button className="button ghost" onClick={onSample}><Play size={15} /> {t('Try a sample')}</button></div>
  </section>
}

function PlayCard({ rating, onPlay }) {
  const [minutes, setMinutes] = useState(10)
  return <section className="panel play-card">
    <h2 className="card-label"><NavIcon id="play" /> {t('Play')}</h2>
    <MiniBoard fen={initialFen} />
    <p>{t('Stockfish at strength {n}', { n: rating })}</p>
    <select className="setting-select" aria-label={t('Time per player')} value={minutes} onChange={event => setMinutes(Number(event.target.value))}>
      {[1, 3, 5, 10].map(n => <option key={n} value={n}>{t('{n} min', { n })}</option>)}<option value={0}>{t('Untimed')}</option></select>
    <button className="button secondary large" onClick={() => onPlay('stockfish', minutes)}>{t('Play Stockfish')}</button>
    <button className="button ghost" onClick={() => onPlay('local', minutes)}>{t('Two players')}</button>
  </section>
}

export function Home({ games, reports, drills, due, attempts, name, linked, puzzles, coach, job, syncing, onImport, onAnalysis, onSample, onGames, onGame, onAnalyze,
  onManage, onSync, onPlay, playRating, onPractice, onDrill, onPuzzles, level, completed, improve, onPlan }) {
  const settings = usePreferences()
  const imported = games.filter(game => game.timeClass !== 'sample')
  const featured = imported.find(game => !reports[game.id]) || imported[0]
  const stats = puzzleRecord(puzzles, coach.puzzleTargets.mix)
  const solvedToday = dailyActivity(stats.days).at(-1).n
  const streak = dayStreak(stats.days).current
  const goal = dailyPuzzleGoal(settings, coach.level)
  const next = drills.find(drill => (attempts[drill.id]?.dueAt || 0) <= Date.now())
  const busy = !!job || syncing
  return <div className="home">
    <header className="home-head"><h1>{greeting(name)}</h1>
      <span className="streak-pill" title={t('Days in a row with at least one puzzle')}><Flame size={19} fill="currentColor" aria-hidden="true" /> {tn(streak, '{n} day streak', '{n} day streak')}</span></header>
    {featured ? <LatestGame game={featured} report={reports[featured.id]} busy={busy} onOpen={() => onGame(featured)} onAnalyze={() => onAnalyze(featured)} />
      : <ConnectPanel busy={busy} onImport={onImport} onAnalysis={onAnalysis} onSample={onSample} />}
    <PlanCard level={level} completed={completed} improve={improve} onOpen={onPlan} onBrowse={() => onPlan()} />
    <div className="home-main">
      <section className="recent-games">
        <div className="recent-head"><h2><NavIcon id="games" /> {t('My recent games')}</h2>
          {linked && <><button className="text-button accent" onClick={onManage}>{t('Manage account')}</button>
            <button className="text-button" onClick={onSync} disabled={busy}><RefreshCw size={16} className={syncing ? 'spin' : ''} /> {t('Sync games')}</button></>}</div>
        <div className="panel">{games.length ? <><GameTable games={games.slice(0, 5)} reports={reports} onGame={onGame} />
          <button className="button secondary view-more" onClick={onGames}>{t('View all games')} <ArrowRight size={17} /></button></>
          : <p className="no-results">{t('Your finished games will appear here after you import them.')}</p>}</div>
      </section>
      <PlayCard rating={playRating} onPlay={onPlay} />
    </div>
    <div className="home-cards">
      <section className="panel home-card">
        <h2 className="card-label"><NavIcon id="puzzles" /> {t('Puzzles')}</h2>
        <strong className="card-figure">{stats.rating}</strong><p>{t('Puzzle rating')} · {tn(stats.solved, '{n} puzzle solved', '{n} puzzles solved')}</p>
        <div className="card-goal"><span>{tn(goal, '{done} of {n} puzzle today', '{done} of {n} puzzles today', { done: Math.min(solvedToday, goal) })}</span>
          <div className="progress-track"><div style={{ width: Math.min(1, solvedToday / goal) * 100 + '%' }} /></div></div>
        <button className="button secondary" onClick={() => onPuzzles({ kind: 'mix' })}>{t('Start solving')}</button>
      </section>
      <section className="panel home-card">
        <h2 className="card-label"><NavIcon id="practice" /> {t('Practice')}</h2>
        {next ? <div className="card-position"><MiniBoard fen={next.fen} orientation={next.game.color} />
          <div><strong>{t('Fix your own mistakes')}</strong><p>{t(next.theme)} · {t('you played {move}', { move: next.played })}</p><small>{t('{n} due', { n: due })}</small></div></div>
          : <div><strong>{t('Fix your own mistakes')}</strong><p>{drills.length ? t('All caught up for now') : t('Analyze a game and its mistakes become practice positions.')}</p></div>}
        <button className="button secondary" onClick={() => next ? onDrill(next.id) : onPractice()}>{t(next ? 'Solve this position' : 'Practice')}</button>
      </section>
      <TrainingChart days={stats.days} />
    </div>
  </div>
}
