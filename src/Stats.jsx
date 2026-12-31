import React, { useMemo, useState } from 'react'
import { RefreshCw, UserRound } from 'lucide-react'
import { Avatar } from './Account.jsx'
import { gameSite } from './accounts.mjs'
import { MixPanel } from './Home.jsx'
import { Empty, PageTitle, Segmented, capitalize, siteOptions } from './Overview.jsx'
import { puzzleRecord, puzzleTracks, trackPuzzleRecord } from './puzzle-data.mjs'
import { endgames, trainingFocus } from './study-data.mjs'
import { starterLessons } from './starter.mjs'
import { openingCompletionCount } from './opening-courses.mjs'
import { formatDate, formatNumber, locale, t } from './i18n.mjs'
import { ProgressPanel, TimePanel } from './Progress.jsx'

const countryName = code => new Intl.DisplayNames([locale()], { type: 'region' }).of(code)
const standardModes = ['chess_rapid', 'chess_blitz', 'chess_bullet', 'chess_classical', 'chess_daily', 'chess_correspondence']
const variantNames = { chess960: 'Chess960', kingofthehill: 'King of the Hill', threecheck: 'Three-check', crazyhouse: 'Crazyhouse', bughouse: 'Bughouse' }
const format = value => value == null ? '—' : formatNumber(value)
const day = timestamp => timestamp ? formatDate(timestamp * 1000, { dateStyle: 'medium' }) : null

function MetricList({ items, className = '' }) {
  return <dl className={'metric-list ' + className}>{items.map(([label, value]) => <div key={label}>
    <dt>{t(label)}</dt><dd>{value ?? '—'}</dd>
  </div>)}</dl>
}

function Profile({ site, username, account, onManage }) {
  const country = account?.country
  const region = country && (/^[A-Z]{2}$/i.test(country) ? countryName(country.toUpperCase()) : country)
  const fields = [
    ['Location', [account?.location, region].filter(Boolean).join(', ')],
    ['Joined', day(account?.joined)], ['Last active', day(account?.lastOnline)],
    ['Followers', account?.followers == null ? null : format(account.followers)],
    ['Games played', account?.games == null ? null : format(account.games)],
    ['League', account?.league], ['Account', account?.status?.split(':').map(part => t(capitalize(part))).join(' · ')],
    ['FIDE rating', account?.publicStats?.fide]
  ].filter(([, value]) => value != null && value !== '')

  return <section className="panel section-panel stats-profile">
    <div className="account-hero">
      <Avatar account={account} username={username} size={64} />
      <div>
        <h2>{account?.title && <span className="title-badge">{account.title}</span>}{account?.username || username}</h2>
        {account?.name && <span>{account.name}</span>}
        <small>{site}{account?.verified ? ' · ' + t('Verified') : ''}</small>
      </div>
      <button className="button secondary" type="button" onClick={onManage}>{t('Manage account')}</button>
    </div>
    {fields.length > 0 && <MetricList items={fields} className="stats-profile-fields" />}
  </section>
}

function GameRatings({ account, title, empty }) {
  const legacy = Object.fromEntries(Object.entries(account?.ratings || {}).map(([mode, current]) => ['chess_' + mode, { current }]))
  const ratings = account?.publicStats?.ratingsByMode ?? legacy
  const modes = [...standardModes, ...Object.keys(ratings).filter(mode => !standardModes.includes(mode))]
    .filter(mode => ratings[mode])

  return <section className="panel section-panel">
    <div className="section-head"><h2>{t(title)}</h2>
      {account?.publicStats && <small className="muted">{t('Synced {time}', { time: formatDate(account.publicStats.fetchedAt, { dateStyle: 'medium', timeStyle: 'short' }) })}</small>}
    </div>
    {modes.length ? <div className="stats-table-wrap" tabIndex={0} role="region" aria-label={t('Game ratings and results')}>
      <table className="stats-table">
        <thead><tr>{['Mode', 'Current', 'Best', 'Wins', 'Losses', 'Draws', 'Win rate'].map(label => <th key={label} scope="col">{t(label)}</th>)}</tr></thead>
        <tbody>{modes.map(mode => {
          const [rules, speed] = mode.split('_')
          const { current, provisional, best, record, lastPlayed } = ratings[mode]
          const { win, loss, draw } = record || {}
          const total = win == null || loss == null || draw == null ? 0 : win + loss + draw
          return <tr key={mode}>
            <th scope="row">{rules === 'chess' ? t(capitalize(speed)) : `${t(variantNames[rules] || capitalize(rules))} ${t(capitalize(speed))}`}
              {lastPlayed && <small className="muted">{day(lastPlayed)}</small>}
            </th>
            <td className="stats-current-rating" title={provisional ? t('Provisional rating') : undefined}>{format(current)}{provisional && '?'}</td><td>{format(best)}</td>
            <td>{format(win)}</td><td>{format(loss)}</td><td>{format(draw)}</td><td>{total ? `${Math.round(win / total * 100)}%` : '—'}</td>
          </tr>
        })}</tbody>
      </table>
    </div> : <p>{t(empty)}</p>}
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

function LichessPuzzles({ stats }) {
  const puzzles = stats?.puzzles
  return <section className="panel section-panel">
    <div className="section-head"><h2>{t('Lichess puzzles')}</h2></div>
    {puzzles ? <MetricList items={[
      ['Current puzzle rating', format(puzzles.current)], ['Puzzles played', format(puzzles.solved)],
      ['Best Puzzle Storm', format(puzzles.storm)], ['Best Puzzle Streak', format(puzzles.streak)], ['Best Puzzle Racer', format(puzzles.racer)]
    ]} /> : <p>{t(stats ? 'No Lichess puzzles played yet.' : 'Sync Lichess to load your public puzzle stats.')}</p>}
  </section>
}

export function PlayerStats({ study, coach, drills, busy, lichessBusy, onConnect, onSync, onSyncLichess, onManage }) {
  const { username, account, games, reports, attempts, completed, lichess } = study
  const [site, setSite] = useState(!username && lichess ? 'lichess' : 'chesscom')
  const onLichess = site === 'lichess'
  const puzzles = puzzleRecord(study.puzzles, coach.puzzleTargets.mix)
  const imported = useMemo(() => games.filter(game => gameSite(game) === site), [games, site])
  const positions = drills.filter(drill => gameSite(drill.game) === site)
  const due = positions.filter(drill => (attempts[drill.id]?.dueAt || 0) <= Date.now()).length
  const focus = trainingFocus(positions)[0]

  return <>
    <PageTitle title={t('Stats')}>
      <Segmented value={site} onChange={setSite} options={siteOptions} label={t('Linked accounts')} />
      {!onLichess && username && <button className="button secondary" type="button" disabled={busy} onClick={onSync}>
        {busy ? <span className="spinner" /> : <RefreshCw size={16} />}{t(busy ? 'Syncing…' : 'Sync Chess.com')}
      </button>}
      {onLichess && lichess && <button className="button secondary" type="button" disabled={lichessBusy} onClick={onSyncLichess}>
        {lichessBusy ? <span className="spinner" /> : <RefreshCw size={16} />}{t(lichessBusy ? 'Syncing…' : 'Sync Lichess')}
      </button>}
    </PageTitle>
    <div className="player-stats">
      {onLichess ? lichess ? <>
        <Profile site="Lichess" username={lichess.name} account={lichess.profile} onManage={() => onManage('lichess')} />
        <GameRatings account={lichess.profile || lichess} title="Lichess game ratings"
          empty={lichess.profile ? 'Lichess has no rated games for this profile yet.' : 'Sync Lichess to load your ratings.'} />
      </> : <Empty icon={UserRound} title={t('Connect your Lichess account')}
        text={t('Enter your username once to see your public profile, ratings, and results here.')}
        action={t('Connect Lichess')} onAction={() => onConnect('lichess')} />
      : username ? <>
        <Profile site="Chess.com" username={username} account={account} onManage={() => onManage('chesscom')} />
        <GameRatings account={account} title="Chess.com game ratings"
          empty={account?.publicStats ? 'Chess.com has no rated games for this profile yet.' : 'Sync Chess.com to load your ratings.'} />
      </> : <Empty icon={UserRound} title={t('Connect your Chess.com account')}
        text={t('Enter your username once to see your public profile, ratings, and results here.')}
        action={t('Connect Chess.com')} onAction={() => onConnect('chesscom')} />}
      {(onLichess ? lichess : username) && <>
        <ProgressPanel games={imported} reports={reports} />
        <TimePanel games={imported} reports={reports} />
      </>}
      <div className="stats-columns">
        {onLichess ? lichess && <LichessPuzzles stats={lichess.profile?.publicStats} /> : username && <ChessComPuzzles stats={account?.publicStats} />}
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
