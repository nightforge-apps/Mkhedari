import React, { useMemo, useState } from 'react'
import { formatDate, formatNumber, t, tn } from './i18n.mjs'
import { monthlyProgress, progressTrend, trendText } from './progress.mjs'
import { moveTimes, timeHabits, timeNotes } from './time-use.mjs'

export function durationText(seconds) {
  const whole = Math.round(seconds)
  if (whole < 60) return t('{n} s', { n: whole })
  return whole % 60 ? t('{m} min {n} s', { m: Math.floor(whole / 60), n: whole % 60 }) : t('{n} min', { n: whole / 60 })
}

const monthName = time => formatDate(time, { month: 'short' })

// One line over the months. The axis is fitted to the values, because a few points of accuracy matter.
function MonthLine({ title, months, value, format, floor, ceiling, spread }) {
  const [active, setActive] = useState(null)
  const values = months.map(value).filter(item => item != null)
  const middle = (Math.min(...values) + Math.max(...values)) / 2
  const half = Math.max(spread, (Math.max(...values) - Math.min(...values)) * .7)
  const low = Math.max(floor, Math.min(middle - half, ceiling - 2 * half))
  const high = Math.min(ceiling, Math.max(middle + half, low + 2 * half))
  const x = index => (index + .5) / months.length * 100
  const y = item => (high - item) / (high - low) * 100
  const points = months.map((month, index) => ({ month, index, value: value(month) })).filter(point => point.value != null)
  const shown = active != null && points.find(point => point.index === active) || points.at(-1)
  return <figure className="month-line">
    <figcaption><span>{title}</span><strong>{format(shown.value)}</strong>
      <small>{monthName(shown.month.time)} · {tn(shown.month.games, '{n} analyzed game', '{n} analyzed games')}</small></figcaption>
    <div className="month-plot" onPointerLeave={() => setActive(null)}>
      {[high, (high + low) / 2, low].map(line => <span key={line} className="month-grid" style={{ top: y(line) + '%' }}><i>{format(line)}</i></span>)}
      <div className="month-area">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points={points.map(point => x(point.index) + ',' + y(point.value)).join(' ')} /></svg>
        {points.map(point => <span key={point.index} className={'month-dot' + (point === shown ? ' active' : '')} style={{ left: x(point.index) + '%', top: y(point.value) + '%' }} />)}
        {months.map((month, index) => <span key={month.time} className="month-hit" style={{ left: index / months.length * 100 + '%', width: 100 / months.length + '%' }}
          title={monthName(month.time) + (value(month) == null ? '' : ': ' + format(value(month)))} onPointerEnter={() => setActive(index)} />)}
      </div>
    </div>
    <div className="month-names" aria-hidden="true">{months.map((month, index) => <span key={month.time}>{months.length <= 6 || (months.length - 1 - index) % 2 === 0 ? monthName(month.time) : ''}</span>)}</div>
  </figure>
}

const accuracyText = value => Math.round(value) + '%'
const blunderText = value => formatNumber(Math.round(value * 10) / 10)

export function ProgressPanel({ games, reports }) {
  const months = useMemo(() => monthlyProgress(games, reports), [games, reports])
  const sentences = trendText(progressTrend(months))
  return <section className="panel section-panel progress-panel">
    <div className="section-head"><div><h2>{t('Am I getting better?')}</h2>
      <p>{sentences.map(({ text, vars }) => t(text, vars && Object.fromEntries(Object.entries(vars).map(([key, value]) => [key, formatNumber(value)])))).join(' ')}</p></div></div>
    {months.length > 0 && <>
      <div className="month-lines">
        <MonthLine title={t('Average accuracy')} months={months} value={month => month.accuracy} format={accuracyText} floor={0} ceiling={100} spread={6} />
        <MonthLine title={t('Blunders per game')} months={months} value={month => month.blunders} format={blunderText} floor={0} ceiling={Infinity} spread={.5} />
      </div>
      <details className="month-table"><summary>{t('Show as a table')}</summary>
        <div className="stats-table-wrap" tabIndex={0} role="region" aria-label={t('Am I getting better?')}><table className="stats-table">
          <thead><tr>{['Month', 'Games analyzed', 'Average accuracy', 'Blunders per game'].map(label => <th key={label} scope="col">{t(label)}</th>)}</tr></thead>
          <tbody>{months.filter(month => month.games).map(month => <tr key={month.time}><th scope="row">{formatDate(month.time, { month: 'long' })} {new Date(month.time).getFullYear()}</th>
            <td>{month.games}</td><td>{accuracyText(month.accuracy)}</td><td>{blunderText(month.blunders)}</td></tr>)}</tbody>
        </table></div></details>
    </>}
  </section>
}

export function TimePanel({ games, reports }) {
  const habits = useMemo(() => timeHabits(games, reports), [games, reports])
  const share = count => habits.mistakes ? Math.round(count / habits.mistakes * 100) + '% · ' + t('{n} of {total}', { n: count, total: habits.mistakes }) : '—'
  return <section className="panel section-panel">
    <div className="section-head"><div><h2>{t('How you use your time')}</h2>
      <p>{habits ? t(habits.advice) : t('Analyze games played with a clock to see where your time goes.')}</p></div></div>
    {habits && <dl className="metric-list stats-study-fields">{[
      [t('Mistakes with little time left'), share(habits.low)], [t('Mistakes played within seconds'), share(habits.hasty)],
      [t('Average time, moves 1–10'), habits.early == null ? '—' : durationText(habits.early)], [t('Average time after move 10'), habits.late == null ? '—' : durationText(habits.late)],
      [t('Clock left at the end'), Math.round(habits.left * 100) + '%'], [t('Games with clock times'), habits.games]
    ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
  </section>
}

// The clock in one game: what stood out, and a bar for each of your moves that opens it.
export function GameTime({ game, report, onMove }) {
  const times = useMemo(() => moveTimes(game, report), [game, report])
  const notes = useMemo(() => timeNotes(game, times), [game, times])
  if (!times?.moves.length) return null
  const most = Math.max(1, ...times.moves.map(move => move.seconds))
  return <div className="report-time"><h3>{t('Your time')}</h3>
    {notes.map(({ text, vars }) => <p key={text}>{t(text, { ...vars, ...(vars.time != null && { time: durationText(vars.time) }), ...(vars.left != null && { left: durationText(vars.left) }) })}</p>)}
    <div className="time-bars" role="group" aria-label={t('Time spent on each of your moves')}>{times.moves.map(move => {
      const label = move.number + '. ' + move.san + ' · ' + durationText(move.seconds) + ' · ' + t('{time} left', { time: durationText(move.left) })
      return <button type="button" key={move.ply} className={move.slip ? 'slip' : ''} title={label} aria-label={label} onClick={() => onMove(move.ply)}>
        <span style={{ height: Math.max(3, move.seconds / most * 100) + '%' }} /></button>
    })}</div>
    <small className="time-key"><i /> {t('Seconds per move')} <i className="slip" /> {t('Mistake')}</small>
  </div>
}
