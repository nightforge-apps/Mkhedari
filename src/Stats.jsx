import React from 'react'
import { RefreshCw, UserRound } from 'lucide-react'
import { Avatar } from './Account.jsx'
import { MixPanel } from './Home.jsx'
import { Empty, PageTitle, capitalize } from './Overview.jsx'
import { puzzleRecord, puzzleTracks, trackPuzzleRecord } from './puzzle-data.mjs'
import { endgames, trainingFocus } from './study-data.mjs'
import { starterLessons } from './starter.mjs'
import { openingCompletionCount } from './opening-courses.mjs'
import { formatDate, formatNumber, locale, t } from './i18n.mjs'

const countryName = code => new Intl.DisplayNames([locale()], { type: 'region' }).of(code)
const standardModes = ['chess_rapid', 'chess_blitz', 'chess_bullet', 'chess_daily']
const variantNames = { chess960: 'Chess960', kingofthehill: 'King of the Hill', threecheck: 'Three-check', crazyhouse: 'Crazyhouse', bughouse: 'Bughouse' }
const format = value => value == null ? '—' : formatNumber(value)
const day = timestamp => timestamp ? formatDate(timestamp * 1000, { dateStyle: 'medium' }) : null

function MetricList({ items, className = '' }) {
  return <dl className={'metric-list ' + className}>{items.map(([label, value]) => <div key={label}>
    <dt>{t(label)}</dt><dd>{value ?? '—'}</dd>
  </div>)}</dl>
}

function Profile({ username, account, onManage }) {
  const country = account?.country
  const region = country && (/^[A-Z]{2}$/i.test(country) ? countryName(country.toUpperCase()) : country)
  const fields = [
    ['Location', [account?.location, region].filter(Boolean).join(', ')],
    ['Joined', day(account?.joined)], ['Last active', day(account?.lastOnline)],
    ['Followers', account?.followers == null ? null : format(account.followers)],
    ['League', account?.league], ['Account', account?.status?.split(':').map(part => t(capitalize(part))).join(' · ')],
    ['FIDE rating', account?.publicStats?.fide]
  ].filter(([, value]) => value != null && value !== '')

  return <section className="panel section-panel stats-profile">
    <div className="account-hero">
      <Avatar account={account} username={username} size={64} />
      <div>
        <h2>{account?.title && <span className="title-badge">{account.title}</span>}{account?.username || username}</h2>
        {account?.name && <span>{account.name}</span>}
        <small>Chess.com{account?.verified ? ' · ' + t('Verified') : ''}</small>
      </div>
      <button className="button secondary" type="button" onClick={onManage}>{t('Manage account')}</button>
    </div>
    {fields.length > 0 && <MetricList items={fields} className="stats-profile-fields" />}
  </section>
}

function GameRatings({ account }) {
  const legacy = Object.fromEntries(Object.entries(account?.ratings || {}).map(([mode, current]) => ['chess_' + mode, { current }]))
  const ratings = account?.publicStats?.ratingsByMode ?? legacy
  const modes = [...standardModes, ...Object.keys(ratings).filter(mode => !standardModes.includes(mode))]
    .filter(mode => ratings[mode])

  return <section className="panel section-panel">
    <div className="section-head"><h2>{t('Chess.com game ratings')}</h2>
      {account?.publicStats && <small className="muted">{t('Synced {time}', { time: formatDate(account.publicStats.fetchedAt, { dateStyle: 'medium', timeStyle: 'short' }) })}</small>}
    </div>
    {modes.length ? <div className="stats-table-wrap" tabIndex={0} role="region" aria-label={t('Game ratings and results')}>
      <table className="stats-table">
        <thead><tr>{['Mode', 'Current', 'Best', 'Wins', 'Losses', 'Draws', 'Win rate'].map(label => <th key={label} scope="col">{t(label)}</th>)}</tr></thead>
        <tbody>{modes.map(mode => {
          const [rules, speed] = mode.split('_')
          const { current, best, record, lastPlayed } = ratings[mode]
          const { win, loss, draw } = record || {}
          const total = win == null || loss == null || draw == null ? 0 : win + loss + draw
          return <tr key={mode}>
            <th scope="row">{rules === 'chess' ? t(capitalize(speed)) : `${t(variantNames[rules] || capitalize(rules))} ${t(capitalize(speed))}`}
              {lastPlayed && <small className="muted">{day(lastPlayed)}</small>}
            </th>
            <td className="stats-current-rating">{format(current)}</td><td>{format(best)}</td>
            <td>{format(win)}</td><td>{format(loss)}</td><td>{format(draw)}</td><td>{total ? `${Math.round(win / total * 100)}%` : '—'}</td>
          </tr>
        })}</tbody>
      </table>
    </div> : <p>{t(account?.publicStats ? 'Chess.com has no rated games for this profile yet.' : 'Sync Chess.com to load your ratings.')}</p>}
  </section>
}

function ChessComPuzzles({ stats }) {
  const puzzles = stats?.puzzles
  const rush = result => result && (result.attempts == null ? format(result.score) : `${format(result.score)} / ${format(result.attempts)}`)
  return <section className="panel section-panel">
    <div className="section-head"><h2>{t('Chess.com puzzles')}</h2></div>
    {puzzles ? <>
      <MetricList items={[
        ['Current puzzle rating', format(puzzles.current)], ['Highest puzzle rating', format(puzzles.highest)],
        ['Lowest puzzle rating', format(puzzles.lowest)], ['Best Puzzle Rush', rush(puzzles.rushBest)],
        ...(puzzles.rushDaily ? [['Daily Puzzle Rush', rush(puzzles.rushDaily)]] : [])
      ]} />
      {puzzles.current == null && <small className="muted stats-note">{t('Chess.com’s public API doesn’t include your current puzzle rating.')}</small>}
    </> : <p>{t('Sync Chess.com to load your public puzzle stats.')}</p>}
    {(stats?.lessons?.highest != null || stats?.lessons?.lowest != null) && <MetricList className="stats-extra" items={[
      ['Highest lesson rating', format(stats.lessons.highest)], ['Lowest lesson rating', format(stats.lessons.lowest)]
    ]} />}
  </section>
}

export function PlayerStats({ study, coach, drills, busy, onConnect, onSync, onManage }) {
  const { username, account, games, reports, attempts, completed } = study
  const puzzles = puzzleRecord(study.puzzles, coach.puzzleTargets.mix)
  const imported = games.filter(game => game.timeClass !== 'sample')
  const positions = drills.filter(drill => drill.game.timeClass !== 'sample')
  const due = positions.filter(drill => (attempts[drill.id]?.dueAt || 0) <= Date.now()).length
  const focus = trainingFocus(positions)[0]

  return <>
    <PageTitle title={t('Stats')}>
      {username && <button className="button secondary" type="button" disabled={busy} onClick={onSync}>
        {busy ? <span className="spinner" /> : <RefreshCw size={16} />}{t(busy ? 'Syncing…' : 'Sync Chess.com')}
      </button>}
    </PageTitle>
    <div className="player-stats">
      {username ? <>
        <Profile username={username} account={account} onManage={onManage} />
        <GameRatings account={account} />
      </> : <Empty icon={UserRound} title={t('Connect your Chess.com account')}
        text={t('Enter your username once to see your public profile, ratings, and results here.')}
        action={t('Connect Chess.com')} onAction={onConnect} />}
      <div className="stats-columns">
        {username && <ChessComPuzzles stats={account?.publicStats} />}
        <section className="panel section-panel">
          <div className="section-head"><h2>{t('Mkhedari puzzles')}</h2></div>
          <MetricList items={[
            ['Mix puzzle rating', format(puzzles.rating)], ['Solved', format(puzzles.solved)],
            ['Attempts', format(puzzles.attempts)], ['Solve rate', puzzles.attempts ? `${Math.round(puzzles.solved / puzzles.attempts * 100)}%` : null],
            ['Mix streak', format(puzzles.streak)], ['Best streak', format(puzzles.best)]
          ]} />
          {['rapid', 'blitz', 'bullet'].some(track => study.puzzles?.tracks?.[track]) && <MetricList className="stats-extra" items={
            ['rapid', 'blitz', 'bullet'].filter(track => study.puzzles.tracks[track]).map(track => {
              const record = trackPuzzleRecord(study.puzzles, track)
              const speed = record.speedCount ? ' · ' + t('{n}/100 speed', { n: Math.round(record.speedTotal / record.speedCount) }) : ''
              return [puzzleTracks[track].label, `${format(record.rating)} · ${t('{n} solved', { n: format(record.solved) })}${speed}`]
            })} />}
        </section>
      </div>
      <MixPanel drills={positions} puzzleThemes={puzzles.themes} />
      <section className="panel section-panel">
        <div className="section-head"><h2>{t('Study progress')}</h2></div>
        <MetricList className="stats-study-fields" items={[
          ['Games imported', format(imported.length)], ['Games analyzed', format(imported.filter(game => reports[game.id]).length)],
          ['Practice positions', format(positions.length)], ['Positions due', format(due)],
          ['Learn chess completed', `${starterLessons.filter(lesson => completed[lesson.id]).length} / ${starterLessons.length}`],
          ['Openings completed', format(openingCompletionCount(completed))],
          ['Endgames completed', `${endgames.filter(lesson => completed[lesson.id]).length} / ${endgames.length}`]
        ]} />
        {focus && <p className="stats-note">{t('Most frequent review theme')} <strong>{t(focus.theme)}</strong></p>}
      </section>
    </div>
  </>
}
