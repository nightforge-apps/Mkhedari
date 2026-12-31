// Accuracy and blunders per game by month, from analyzed games.

const monthStart = (time, offset = 0) => { const date = new Date(time); return new Date(date.getFullYear(), date.getMonth() + offset, 1).getTime() }

export function monthlyProgress(games, reports, now = Date.now(), count = 12) {
  const months = new Map()
  for (const game of games) {
    const report = reports[game.id]
    const accuracy = report?.accuracy?.[game.color]
    if (!game.endTime || accuracy == null || !Array.isArray(report.moves)) continue
    const key = monthStart(game.endTime * 1000)
    const month = months.get(key) || { games: 0, accuracy: 0, blunders: 0 }
    month.games += 1
    month.accuracy += accuracy
    month.blunders += report.moves.filter(move => move.color === game.color && move.cls === 'blunder').length
    months.set(key, month)
  }
  const shown = Array.from({ length: count }, (_, index) => monthStart(now, index - count + 1))
  const first = shown.findIndex(time => months.has(time))
  return first < 0 ? [] : shown.slice(first).map(time => {
    const month = months.get(time)
    return { time, games: month?.games || 0, accuracy: month ? month.accuracy / month.games : null, blunders: month ? month.blunders / month.games : null }
  })
}

const least = 3
// The newest month with at least three analyzed games against all the months before it, or null without enough games.
export function progressTrend(months) {
  const last = months.findLastIndex(month => month.games >= least)
  const earlier = months.slice(0, Math.max(0, last)).filter(month => month.games)
  const games = earlier.reduce((sum, month) => sum + month.games, 0)
  if (games < least) return null
  const mean = key => earlier.reduce((sum, month) => sum + month[key] * month.games, 0) / games
  return { accuracy: { now: months[last].accuracy, before: mean('accuracy') }, blunders: { now: months[last].blunders, before: mean('blunders') } }
}

const rounded = value => Math.round(value * 10) / 10
// The trend in one or two sentences: [{ text, vars }].
export function trendText(trend) {
  if (!trend) return [{ text: 'Analyze at least three games from two different months to see whether you are improving.' }]
  const gain = Math.round(trend.accuracy.now) - Math.round(trend.accuracy.before)
  const now = rounded(trend.blunders.now)
  const before = rounded(trend.blunders.before)
  return [
    gain > 0 ? { text: 'Your accuracy is {n} points higher than in the months before.', vars: { n: gain } }
      : gain < 0 ? { text: 'Your accuracy is {n} points lower than in the months before.', vars: { n: -gain } }
        : { text: 'Your accuracy is the same as in the months before.' },
    now < before ? { text: 'You blunder less: {now} a game instead of {before}.', vars: { now, before } }
      : now > before ? { text: 'You blunder more: {now} a game instead of {before}.', vars: { now, before } }
        : { text: 'You blunder as often as before: {now} a game.', vars: { now } }
  ]
}
