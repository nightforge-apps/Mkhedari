import assert from 'node:assert/strict'
import test from 'node:test'
import { Chess } from 'chess.js'
import { importGames } from '../desktop/import.mjs'
import { fetchOlderLichess } from '../desktop/lichess.mjs'
import { oldestGame } from '../src/accounts.mjs'
import { goodMoves, moveTally, newBoard, playOn, startLines, takeBack } from '../src/next-move.mjs'
import { guidedOpenings } from '../src/opening-courses.mjs'
import { dueLines, isOpeningLine, lessonById, reviewLine } from '../src/opening-review.mjs'
import { monthlyProgress, progressTrend, trendText } from '../src/progress.mjs'
import { timeHabits, timeNotes, moveTimes } from '../src/time-use.mjs'

const day = 86400000

test('finished opening lines come back, later each time they are known', () => {
  const now = 100 * day
  const completed = { italian: now - 3 * day, 'opening:b:e4 c5': now - 2 * day, 'learn-pawn': now - 9 * day, 'opening:w:d4': now }
  assert.ok(isOpeningLine(guidedOpenings[0].id))
  assert.equal(isOpeningLine('learn-pawn'), false)
  const id = guidedOpenings[0].id
  completed[id] = now - 3 * day
  assert.deepEqual(dueLines(completed, {}, now).map(item => item.id), [id, 'opening:b:e4 c5'])
  let reviews = reviewLine({}, completed, id, true, now)
  assert.deepEqual([reviews[id].streak, reviews[id].dueAt], [2, now + 3 * day])
  // Repeating it at once changes nothing; a mistake brings it back tomorrow.
  assert.equal(reviewLine(reviews, completed, id, true, now + 1), reviews)
  reviews = reviewLine(reviews, completed, id, false, now + 3 * day)
  assert.deepEqual([reviews[id].streak, reviews[id].dueAt], [1, now + 4 * day])
  assert.deepEqual(dueLines(completed, reviews, now + 3 * day).map(item => item.id), ['opening:b:e4 c5', 'opening:w:d4'])
})

test('a saved id leads back to its opening line', () => {
  const catalog = { lines: [{ id: 'e4 c5', name: 'Sicilian Defense', moves: ['e4', 'c5'] }], examples: { 'e4 c5': ['Nf3', 'd6'] } }
  const line = lessonById('opening:b:e4 c5', catalog)
  assert.deepEqual([line.id, line.white, line.moves], ['opening:b:e4 c5', false, ['e4', 'c5', 'Nf3', 'd6']])
  const [guided] = guidedOpenings
  assert.equal(lessonById(guided.id, catalog).white, guided.white)
  const other = 'opening:' + (guided.white ? 'b' : 'w') + ':' + guided.id
  assert.deepEqual([lessonById(other, catalog).id, lessonById(other, catalog).white], [other, !guided.white])
  assert.equal(lessonById('opening:w:a3 a6', catalog), null)
})

const game = (id, date, extra) => ({ id, color: 'w', endTime: new Date(date).getTime() / 1000, pgn: '', ...extra })
const report = (accuracy, blunders) => ({ accuracy: { w: accuracy, b: 50 }, moves: [...Array(blunders).fill({ color: 'w', cls: 'blunder' }), { color: 'b', cls: 'blunder' }] })

test('progress compares the newest month with the ones before', () => {
  const now = new Date(2026, 11, 20).getTime()
  const games = [game('a', '2026-10-05T12:00'), game('b', '2026-10-06T12:00'), game('c', '2026-10-07T12:00'),
    game('d', '2026-12-01T12:00'), game('e', '2026-12-02T12:00'), game('f', '2026-12-03T12:00'), game('g', '2026-12-04T12:00')]
  const reports = { a: report(60, 3), b: report(70, 2), c: report(80, 4), d: report(80, 1), e: report(84, 1), f: report(76, 1) }
  const months = monthlyProgress(games, reports, now)
  assert.deepEqual(months.map(month => [new Date(month.time).getMonth(), month.games, month.accuracy, month.blunders]), [[9, 3, 70, 3], [10, 0, null, null], [11, 3, 80, 1]])
  assert.deepEqual(trendText(progressTrend(months)).map(item => item.vars), [{ n: 10 }, { now: 1, before: 3 }])
  assert.equal(progressTrend(months.slice(0, 2)), null)
  assert.deepEqual(monthlyProgress([], {}, now), [])
})

const clock = seconds => '{ [%clk 0:' + String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0') + '] }'
function timed(mine, control = '600') {
  const chess = new Chess()
  const sans = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O'].slice(0, mine.length * 2)
  const clocks = mine.flatMap(([left]) => [left, 500])
  const text = sans.map((san, ply) => (ply % 2 ? '' : ply / 2 + 1 + '. ') + chess.move(san).san + ' ' + clock(clocks[ply])).join(' ')
  return { game: { id: 'g' + mine.join(), color: 'w', outcome: 'Loss', pgn: '[TimeControl "' + control + '"]\n\n' + text + ' 0-1' },
    report: { moves: sans.map((san, ply) => ({ ply, san, color: ply % 2 ? 'b' : 'w', cls: ply % 2 ? 'best' : mine[ply / 2][1] || 'best', drop: 20 })) } }
}

test('time notes name the long think and the mistake in time trouble', () => {
  const { game, report } = timed([[598], [590], [350], [30], [8, 'blunder'], [5]])
  const notes = timeNotes(game, moveTimes(game, report))
  assert.equal(notes.length, 1)
  assert.match(notes[0].text, /^You spent \{time\}/)
  assert.deepEqual(notes[0].vars, { time: 320, n: 4, left: 8, move: 'd3' })

  const quick = timed([[598], [596, 'mistake'], [500], [498], [496], [494]])
  assert.deepEqual(timeNotes(quick.game, moveTimes(quick.game, quick.report)).map(note => note.vars),
    [{ time: 96, n: 3, move: 'Bc4' }, { moves: '2. Nf3' }, { left: 494 }])
  // Some programs wrap long lines, also inside a comment.
  assert.ok(moveTimes({ ...game, pgn: game.pgn.replaceAll('%clk ', '%clk\n') }, report))
  // With an increment the time added back counts as spent.
  const added = timed([[600], [600], [590]], '600+5')
  assert.deepEqual(moveTimes(added.game, added.report).moves.map(move => move.seconds), [5, 15])
  assert.equal(moveTimes({ ...game, pgn: '[TimeControl "1/86400"]\n\n1. e4 *' }, report), null)
  assert.equal(moveTimes({ ...game, pgn: '[TimeControl "600"]\n\n1. e4 *' }, report), null)
})

test('time habits count mistakes made with little time over all games', () => {
  const games = [timed([[598], [300], [40, 'mistake'], [20, 'blunder'], [10, 'miss'], [5, 'blunder']]), timed([[598], [596, 'mistake'], [500]])]
  const habits = timeHabits(games.map(item => item.game), Object.fromEntries(games.map(item => [item.game.id, item.report])))
  assert.deepEqual([habits.games, habits.mistakes, habits.low, habits.hasty], [2, 5, 4, 1])
  assert.match(habits.advice, /clock is almost empty/)
  assert.equal(timeHabits([], {}), null)
})

test('the next move board grades both sides and lets you try again', () => {
  let board = newBoard()
  const move = san => new Chess(board.moves[board.ply - 1]?.after).move(san)
  board = playOn(board, move('e4'))
  board = playOn({ ...board, grades: { 0: 'best' } }, move('f6'))
  board = { ...board, grades: { ...board.grades, 1: 'mistake' } }
  assert.deepEqual(moveTally(board), { w: { good: 1, n: 1 }, b: { good: 0, n: 1 } })
  const again = takeBack(board)
  assert.deepEqual([again.ply, again.grades], [1, { 0: 'best' }])
  // Stepping forward keeps the game, another move replaces the rest.
  assert.equal(playOn({ ...board, ply: 1 }, board.moves[1]).moves.length, 2)
  const line = newBoard(startLines[0].moves)
  assert.equal(takeBack(line).ply, line.from)
})

test('good moves are the ones close to the best, seen by the side to move', () => {
  const lines = [-50, -10, 40].map(value => ({ score: { type: 'cp', value }, moves: ['a7a6'] }))
  assert.equal(goodMoves(lines, 'b').length, 2)
  assert.equal(goodMoves([{ score: { type: 'mate', value: 2 } }, { score: { type: 'cp', value: 900 } }], 'w').length, 1)
  assert.deepEqual(goodMoves(undefined, 'w'), [])
})

const pgn = '[White "me"]\n[Black "you"]\n[Result "1-0"]\n\n1. e4 e5 1-0'
test('older Chess.com games start before the oldest one here', async () => {
  const root = 'https://api.chess.com/pub/player/me/games'
  const asked = []
  const entry = (n, end) => ({ rules: 'chess', pgn, url: 'https://www.chess.com/game/live/' + n, end_time: end, time_class: 'rapid', white: { username: 'me' }, black: { username: 'you' } })
  const at = (month, date) => Date.UTC(2026, month - 1, date) / 1000
  const { games } = await importGames('me', async url => {
    asked.push(url.slice(root.length + 1))
    if (url.endsWith('/archives')) return { archives: ['2026/08', '2026/10', '2026/11'].map(month => root + '/' + month) }
    return { games: url.endsWith('10') ? [entry(3, at(10, 20)), entry(2, at(10, 5))] : [entry(1, at(8, 5))] }
  }, at(10, 20))
  assert.deepEqual(asked, ['archives', '2026/10', '2026/08'])
  assert.deepEqual(games.map(game => game.id.slice(-1)), ['2', '1'])
})

test('older Lichess games are asked for by the start of the oldest one', async () => {
  const saved = [{ id: 'https://lichess.org/aaaaaaaa', endTime: 1700000900, pgn: '[UTCDate "2023.11.14"]\n[UTCTime "22:13:20"]\n\n1. e4 *' }, { id: 'https://www.chess.com/game/live/1', endTime: 5 }]
  assert.equal(oldestGame(saved, 'lichess'), 1700000000)
  assert.equal(oldestGame(saved, 'chesscom'), 5)
  assert.equal(oldestGame([], 'lichess'), null)
  let path
  const { games } = await fetchOlderLichess('Me', async asked => {
    path = asked
    return JSON.stringify({ id: 'bbbbbbbb', variant: 'standard', speed: 'blitz', status: 'mate', lastMoveAt: 1690000000000, pgn, players: { white: { user: { id: 'me' } }, black: { user: { id: 'you' } } } })
  }, 1700000000)
  assert.match(path, /^api\/games\/user\/Me\?max=25.*&until=1699999999999$/)
  assert.deepEqual(games.map(game => game.id), ['https://lichess.org/bbbbbbbb'])
})
