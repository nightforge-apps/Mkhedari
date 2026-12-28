import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Chess } from 'chess.js'
import { analyzeGame } from '../desktop/analyze.mjs'
import { identifyOpening, importGames } from '../desktop/import.mjs'
import { endgames, lessons, sample, schedule, orderedDrills, trainingFocus } from '../src/study-data.mjs'

test('imports finished standard games in order, filters variants, and avoids duplicates', async () => {
  const base = 'https://api.chess.com/pub/player/player/games'
  const entry = {
    pgn: sample.pgn, url: 'https://www.chess.com/game/live/100', end_time: 1800,
    rules: 'chess', time_class: 'rapid', white: { username: 'Opponent' }, black: { username: 'Player' }
  }
  const calls = []
  const output = await importGames(' Player ', async url => {
    calls.push(url)
    if (url === base + '/archives') return { archives: [base + '/2026/10', 'https://example.com/2026/11', base + '/2026/11'] }
    return { games: [
      { ...entry, url: entry.url + '1', rules: 'chess960', end_time: 2000 },
      { ...entry, url: entry.url + '2', end_time: 1900, pgn: '[Result "*"]\n\n1. e4 *' },
      entry, entry
    ] }
  })
  assert.deepEqual(calls, [base + '/archives', base + '/2026/11', base + '/2026/10'])
  assert.equal(output.username, 'player')
  assert.equal(output.games.length, 1)
  assert.equal(output.games[0].color, 'b')
  assert.equal(output.games[0].outcome, 'Loss')
})

test('finds the same opening after a transposition', () => {
  function find(pgn) {
    const chess = new Chess()
    chess.loadPgn(pgn)
    return identifyOpening(chess.history({ verbose: true }))
  }
  const first = find('1. Nf3 d5 2. d4 Nf6 3. Bf4')
  const second = find('1. d4 Nf6 2. Nf3 d5 3. Bf4')
  assert.ok(first)
  assert.deepEqual(first, second)
})

test('Stockfish finds the mate threat from a finished game and records the clock', async () => {
  const annotated = sample.pgn.replace('3. Bc4 Nf6', '3. Bc4 Nf6 {[%clk 0:00:21.3]}')
  const report = await analyzeGame(annotated, 'b')
  assert.equal(report.scores.length, 8)
  const moment = report.moments[0]
  assert.equal(moment.moveNumber, 3)
  assert.equal(moment.played, 'Nf6')
  assert.equal(moment.theme, 'Mate threats')
  assert.equal(moment.clockLeft, 21.3)
  assert.deepEqual(moment.consequence, ['Nf6', 'Qxf7#'])
  assert.ok(moment.accepted.length > 0)
  assert.ok(!moment.accepted.includes('g8f6'))
  await assert.rejects(() => analyzeGame('[Result "*"]\n\n1. e4 *', 'w'), /finished game/)
})

test('all opening lessons are legal and give a prompt on every player turn', () => {
  for (const lesson of lessons) {
    const chess = new Chess()
    for (const [i, san] of lesson.moves.entries()) {
      if (chess.turn() === (lesson.white ? 'w' : 'b')) assert.ok(lesson.notes[i], lesson.id)
      assert.equal(chess.move(san).san, san, lesson.id)
    }
  }
})

test('endgame exercises have a checkmate or a promotion that avoids stalemate', () => {
  for (const lesson of endgames) {
    const chess = new Chess(lesson.fen)
    const side = lesson.white ? 'w' : 'b'
    for (const [i, san] of lesson.moves.entries()) {
      if (chess.turn() === side) assert.ok(lesson.notes[i], lesson.id + ' note ' + i)
      assert.equal(chess.move(san).san, san, lesson.id)
    }
    if (lesson.category !== 'Basic checkmate' && lesson.id !== 'underpromotion') continue
    if (lesson.id === 'underpromotion') {
      const queen = new Chess(lesson.fen)
      queen.move('c8=Q')
      assert.ok(queen.isStalemate())
      assert.ok(chess.moves().includes('Ka6'))
      assert.ok(!chess.isDraw())
    } else assert.ok(chess.isCheckmate(), lesson.id)
  }
})

test('review dates increase with successful repetitions and reset after a miss', () => {
  const day = 86400000
  const first = schedule(undefined, true, 0)
  assert.equal(first.dueAt, day)
  const second = schedule(first, true, day)
  assert.equal(second.dueAt, 4 * day)
  assert.deepEqual(schedule(second, false, 0), { dueAt: 600000, streak: 0, attempts: 3, lastSolvedAt: day })
  assert.equal(schedule({ streak: 1, attempts: 1 }, false, 100).lastSolvedAt, undefined)
  const moments = [{ ply: 2, impact: 0.3, theme: 'Material loss' }, { ply: 3, impact: 0.1, theme: 'Material loss' }]
  const queue = orderedDrills([sample], { [sample.id]: { moments } }, { [sample.id + '#2']: first }, 100)
  assert.equal(queue[0].ply, 3)
  assert.deepEqual(trainingFocus(queue), [{ theme: 'Material loss', count: 1 }])
})

test('a game gets the same report whatever the number of engines', async () => {
  const game = '[Result "0-1"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1'
  const stages = new Set()
  const [one, many] = await Promise.all([1, 5].map(count => analyzeGame(game, 'w', progress => {
    assert.ok(progress.done >= 0 && progress.done <= progress.total && progress.total > 0)
    stages.add(progress.stage)
  }, 'fast', count)))
  assert.ok(stages.has('Scanning positions') && stages.has('Checking turning points'))
  assert.deepEqual({ ...one, analyzedAt: 0 }, { ...many, analyzedAt: 0 })
})

test('labels every move and explains the blunder', async () => {
  const report = await analyzeGame(sample.pgn, 'b')
  assert.equal(report.version, 4)
  assert.equal(report.moves.length, 7)
  const blunder = report.moves.find(move => move.san === 'Nf6')
  assert.equal(blunder.cls, 'blunder')
  assert.match(blunder.text, /mate in 1/)
  assert.ok(blunder.best)
  assert.equal(report.moves.at(-1).cls, 'best')
  assert.ok(report.accuracy.b < report.accuracy.w)
})

test('bundled puzzles are legal and the rating adapts', async () => {
  const { readFileSync } = await import('node:fs')
  const { pickPuzzle, recordPuzzle, puzzleRecord } = await import('../src/puzzle-data.mjs')
  const puzzles = JSON.parse(readFileSync(new URL('../src/puzzles.json', import.meta.url)))
  assert.ok(puzzles.length > 3000)
  for (const [id, fen, moves] of puzzles.filter((_, index) => index % 7 === 0)) {
    const chess = new Chess(fen)
    for (const uci of moves.split(' ')) chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    assert.ok(id)
  }
  for (const phase of ['opening', 'middlegame', 'endgame']) {
    const pick = pickPuzzle(puzzles, { kind: 'phase', value: phase }, { rating: 1200, random: () => 0.5 })
    assert.ok(pick[4].split(' ').includes(phase))
    assert.ok(Math.abs(pick[3] - 1200) <= 125)
  }
  const puzzle = puzzles.find(item => item[3] > 1350 && item[3] < 1450)
  const won = recordPuzzle(undefined, puzzle, true, 0)
  assert.ok(won.rating > puzzleRecord().rating)
  assert.equal(won.streak, 1)
  const repeat = recordPuzzle(won, puzzle, false, 0)
  assert.equal(repeat.rating, won.rating)
  assert.equal(repeat.streak, 0)
})

test('the engine only accepts finished games that came from Chess.com', async () => {
  const { FairPlay } = await import('../desktop/fairplay.mjs')
  const { mkdtempSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const file = join(mkdtempSync(join(tmpdir(), 'fp-')), 'verified.json')
  const finished = '[White "alice"]\n[Black "bob"]\n[Result "1-0"]\n[Link "https://www.chess.com/game/live/42"]\n[EndDate "2026.11.29"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0'
  const ongoing = '[White "alice"]\n[Black "bob"]\n[Result "*"]\n[Link "https://www.chess.com/game/live/43"]\n\n1. e4 e5 2. Qh5 *'
  const forged = finished.replace('Nf6 4. Qxf7#', 'g6 4. Qf3')
  const requests = []
  const fetchJson = async url => {
    requests.push(url)
    return { games: [{ url: 'https://www.chess.com/game/live/42', end_time: 1, pgn: finished }] }
  }
  const fair = new FairPlay(file, fetchJson, [sample.pgn])
  assert.ok(await fair.verify(sample.pgn))
  assert.equal(await fair.verify(ongoing), false)
  assert.equal(await fair.verify(forged), false)
  assert.equal(await fair.verify('[Result "1-0"]\n\n1. e4 e5 1-0'), false)
  assert.ok(await fair.verify(finished))
  assert.deepEqual(requests.filter(url => url.endsWith('/2026/11')).length > 0, true)
  // Positions must actually occur in a verified game.
  const inGame = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3'
  assert.ok(await fair.verifyPosition(finished, inGame))
  assert.equal(await fair.verifyPosition(finished, '8/8/8/8/8/8/8/K6k w - - 0 1'), false)
  assert.equal(await fair.verifyPosition(ongoing, inGame), false)
  // Verified games are remembered without asking Chess.com again.
  const again = new FairPlay(file, async () => { throw new Error('should not fetch') })
  assert.ok(await again.verify(finished))
})
