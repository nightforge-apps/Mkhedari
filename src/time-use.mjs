import { gameInfo } from './game-report.mjs'

// How a player used the clock, from the clock times in the PGN and the graded moves of a report.

const slips = ['mistake', 'miss', 'blunder']

// Your moves with the seconds each one took and the seconds left after it, or null without clock times.
// The first move is left out: sites start the clock at different moments.
export function moveTimes(game, report) {
  const control = gameInfo(game).timeControl
  if (!control?.base || !Array.isArray(report?.moves)) return null
  const clocks = [...game.pgn.matchAll(/\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/g)].map(([, h, m, s]) => h * 3600 + m * 60 + Number(s))
  if (clocks.length !== report.moves.length) return null
  return {
    ...control,
    moves: report.moves.filter(move => move.ply >= 2 && move.color === game.color).map(({ ply, san, cls, drop }) => ({
      ply, san, cls, drop, number: Math.floor(ply / 2) + 1, slip: slips.includes(cls),
      seconds: Math.max(0, clocks[ply - 2] - clocks[ply] + control.increment), left: clocks[ply]
    }))
  }
}

// Little time left: a tenth of the starting time, between 10 and 60 seconds.
export const lowTime = base => Math.max(10, Math.min(60, base / 10))
const isLow = (move, { base }) => move.left <= lowTime(base)
const isHasty = (move, { base }) => move.seconds <= Math.max(2, Math.min(5, base / 200)) && move.left > base / 4

const longest = moves => moves.reduce((top, move) => !top || move.seconds > top.seconds ? move : top, null)

// What the clock says about one game, at most three sentences: [{ text, vars }]. `time` and `left` are in seconds.
export function timeNotes(game, times) {
  if (!times?.moves.length) return []
  const { moves, base } = times
  const notes = []
  const trouble = moves.filter(move => move.slip && isLow(move, times)).sort((first, second) => second.drop - first.drop)[0]
  const think = longest(trouble ? moves.filter(move => move.ply < trouble.ply) : moves)
  const long = think && think.seconds >= Math.max(10, base * .06)
  if (trouble && long) {
    notes.push({ text: 'You spent {time} on move {n}. Later, with only {left} left, you played {move}, and it cost you.',
      vars: { time: think.seconds, n: think.number, left: trouble.left, move: trouble.san } })
  } else if (trouble) {
    notes.push({ text: 'With only {left} left you played {move} on move {n}, and it cost you.', vars: { left: trouble.left, move: trouble.san, n: trouble.number } })
  } else if (long) {
    notes.push({ text: think.slip ? 'Your longest think was {time} on move {n}, but {move} was still a mistake.' : 'Your longest think was {time} on move {n}, and {move} was a sound move.',
      vars: { time: think.seconds, n: think.number, move: think.san } })
  }
  const hasty = moves.filter(move => move.slip && isHasty(move, times))
  if (hasty.length) {
    notes.push({ text: 'You played these mistakes within seconds, with plenty of time left: {moves}.', vars: { moves: hasty.slice(0, 4).map(move => move.number + '. ' + move.san).join(', ') } })
  }
  const end = moves.at(-1).left
  if (game.outcome === 'Loss' && !trouble && end > base / 2) notes.push({ text: 'You lost with {left} still on your clock. Use it when the position gets difficult.', vars: { left: end } })
  return notes
}

const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null

// The same over many games, or null when none of them has clock times and a report.
export function timeHabits(games, reports) {
  const all = games.map(game => moveTimes(game, reports[game.id])).filter(times => times?.moves.length)
  if (!all.length) return null
  const mistakes = all.flatMap(times => times.moves.filter(move => move.slip).map(move => ({ low: isLow(move, times), hasty: isHasty(move, times) })))
  const seconds = test => mean(all.flatMap(times => times.moves.filter(test).map(move => move.seconds)))
  const habits = {
    games: all.length, mistakes: mistakes.length, low: mistakes.filter(move => move.low).length, hasty: mistakes.filter(move => move.hasty).length,
    early: seconds(move => move.number <= 10), late: seconds(move => move.number > 10), left: mean(all.map(times => Math.min(1, times.moves.at(-1).left / times.base)))
  }
  const share = count => habits.mistakes >= 5 ? count / habits.mistakes : 0
  return { ...habits, advice: share(habits.low) >= .3 && habits.low >= habits.hasty
    ? 'Many of your mistakes come when your clock is almost empty. Play the first moves faster, or choose a time control with an increment.'
    : share(habits.hasty) >= .3 ? 'Many of your mistakes are played within seconds while you still have time. Look once more at checks and captures before you move.'
      : habits.mistakes >= 5 ? 'Most of your mistakes have nothing to do with the clock. Work on tactics and on the positions in Practice.'
        : 'Analyze more games to see how the clock affects your moves.' }
}
