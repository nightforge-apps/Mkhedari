import assert from 'node:assert/strict'
import test from 'node:test'
import { Chess } from 'chess.js'
import { countClasses, gameInfo, gameSummary, numberedLine, phaseAccuracy, readTimeControl, replayGame, whiteShare } from '../src/game-report.mjs'
import { greatCandidate, isGreat } from '../desktop/review.mjs'

const pgn = `[White "Ana"]
[Black "Beka"]
[Result "1-0"]
[WhiteElo "1500"]
[BlackElo "?"]
[TimeControl "180+2"]

1. e4 {[%clk 0:02:59.5]} d5 {[%clk 0:02:58]} 2. exd5 {[%clk 0:02:57]} Qxd5 {[%clk 0:02:50]} 3. Nc3 {[%clk 0:02:55]} 1-0`
const game = { id: 'g', pgn, color: 'w', outcome: 'Win' }

test('reads time controls the way Chess.com writes them', () => {
  assert.equal(readTimeControl('600+5').label, '10+5')
  assert.equal(readTimeControl('600').label, '10+0')
  assert.equal(readTimeControl('30').label, '30s+0')
  assert.equal(readTimeControl('90+1').label, '1.5+1')
  assert.deepEqual(readTimeControl('1/259200'), { days: 3 })
  for (const text of ['-', '', null, 'blitz']) assert.equal(readTimeControl(text), null)
})

test('takes players and ratings from the PGN and skips unknown ratings', () => {
  const info = gameInfo(game)
  assert.deepEqual(info.you, { name: 'Ana', rating: 1500 })
  assert.deepEqual(info.opponent, { name: 'Beka', rating: null })
  assert.equal(info.result, '1-0')
})

test('replays clocks, captures and material for every ply', () => {
  const { moves, states } = replayGame(game)
  assert.equal(states.length, moves.length + 1)
  assert.deepEqual(states[0].clocks, { w: 180, b: 180 })
  assert.deepEqual(states[1].clocks, { w: 179.5, b: 180 })
  assert.deepEqual(states[3].captured, { w: ['p'], b: [] })
  assert.equal(states[3].balance, 1)
  assert.equal(states[4].balance, 0)
  assert.deepEqual(states.at(-1).clocks, { w: 175, b: 170 })
})

test('games without clocks show no clocks', () => {
  const { states } = replayGame({ ...game, pgn: '[TimeControl "600"]\n\n1. e4 e5 *' })
  assert.deepEqual(states.at(-1).clocks, { w: null, b: null })
})

test('summarises the result, the more accurate side and the turning point', () => {
  const review = [
    { ply: 0, color: 'w', cls: 'best', drop: 0, san: 'e4' },
    { ply: 1, color: 'b', cls: 'blunder', drop: 40, san: 'f5' }
  ]
  const report = { accuracy: { w: 98, b: 60 }, moves: review }
  assert.deepEqual(gameSummary(game, report), [
    { text: 'A clean win without a serious slip.', vars: undefined },
    { text: 'It turned most on your opponent’s move {n}, {move}.', vars: { n: 1, move: 'f5' } }
  ])
  assert.equal(gameSummary({ ...game, color: 'b', outcome: 'Loss' }, report)[0].text, 'Your opponent was more accurate from start to finish.')
  assert.equal(gameSummary({ ...game, outcome: 'Draw' }, { accuracy: { w: 80, b: 81 }, moves: [] })[0].text, 'An even game with a fair result.')
  assert.deepEqual(countClasses(review), { best: { w: 1, b: 0 }, blunder: { w: 0, b: 1 } })
  const phases = phaseAccuracy([{ before: new Chess().fen() }, { before: new Chess().fen() }], review)
  assert.equal(phases[0].w, 100)
  assert.ok(phases[0].b < 30)
  assert.deepEqual(phases[2], { phase: 'Endgame', w: null, b: null })
})

test('numbers engine lines from either side to move', () => {
  assert.equal(numberedLine(new Chess().fen(), ['e4', 'e5', 'Nf3']), '1. e4 e5 2. Nf3')
  assert.equal(numberedLine('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', ['e5', 'Nf3']), '1… e5 2. Nf3')
  assert.equal(whiteShare({ type: 'cp', value: 0 }), 50)
  assert.equal(whiteShare({ type: 'mate', value: -2 }), 0)
})

test('a great move is the best move when every other move is clearly worse', () => {
  assert.equal(isGreat({ type: 'cp', value: 100 }, { type: 'cp', value: -150 }), true)
  assert.equal(isGreat({ type: 'cp', value: 60 }, { type: 'cp', value: 40 }), false)
  assert.equal(isGreat({ type: 'cp', value: 60 }, undefined), false)

  const chess = new Chess()
  const [e4, d5, exd5, queenTakes] = ['e4', 'd5', 'exd5', 'Qxd5'].map(san => chess.move(san))
  const line = move => ({ pv: [move.lan], type: 'cp', value: 20 })
  assert.equal(greatCandidate(e4, undefined, line(e4)), true)
  assert.equal(greatCandidate(d5, e4, line(e4)), false, 'only the engine’s first choice counts')
  assert.equal(greatCandidate(queenTakes, exd5, line(queenTakes)), false, 'taking back is not great')
})
