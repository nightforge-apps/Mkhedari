import assert from 'node:assert/strict'
import test from 'node:test'
import { Chess } from 'chess.js'
import { removeAccount, restoreStudy, trackAccount } from '../src/accounts.mjs'
import { initialFen, matchGame, newMatch, updateMatch } from '../src/local-match.mjs'
import { moveTimes } from '../src/time-use.mjs'
import { bookMove, closeOpponent, drawMove, opponentMove, playedHere, spreadAt } from '../desktop/play.mjs'

const stockfish = (match, move, now) => updateMatch(match, { type: 'move', move, after: match.moves.at(-1)?.after || initialFen, now })

test('against Stockfish you move only your own pieces, and a late answer is ignored', () => {
  let match = newMatch(0, 1, { opponent: { rating: 800, color: 'b' } })
  match = updateMatch(match, { type: 'move', move: 'e4', now: 2 })
  assert.equal(updateMatch(match, { type: 'move', move: 'e5', now: 3 }), match)
  assert.equal(updateMatch(match, { type: 'move', move: 'e5', after: initialFen, now: 3 }), match)
  match = stockfish(match, 'e5', 3)
  assert.deepEqual(match.moves.map(move => move.san), ['e4', 'e5'])
  // Taking back returns to your previous turn, also while Stockfish is thinking.
  assert.equal(updateMatch(match, { type: 'undo', now: 4 }).moves.length, 0)
  const waiting = updateMatch(match, { type: 'move', move: 'Nf3', now: 4 })
  assert.equal(updateMatch(waiting, { type: 'undo', now: 5 }).moves.length, 2)
  // Resigning is always yours, whoever is to move.
  assert.deepEqual(updateMatch(waiting, { type: 'resign', now: 5 }).result, { reason: 'Resignation', winner: 'b' })
})

test('a game can continue from an earlier one, but not be taken back beyond it', () => {
  let match = newMatch(0, 1, { opponent: { rating: 800, color: 'w' }, line: ['e4', 'e5', 'Nf3'] })
  assert.equal(match.from, 3)
  assert.equal(updateMatch(match, { type: 'undo', now: 2 }), match)
  match = stockfish(updateMatch(match, { type: 'move', move: 'Nc6', now: 2 }), 'Bc4', 3)
  assert.equal(updateMatch(match, { type: 'undo', now: 4 }).moves.length, 3)
  // Without a move by Stockfish there is nothing to review.
  assert.equal(matchGame(updateMatch(newMatch(0, 1, { opponent: { rating: 800, color: 'w' }, line: ['e4'] }), { type: 'resign', now: 2 }), 'You'), null)
})

test('a finished game keeps its clock times and stays when accounts change', () => {
  let match = newMatch(5, 0, { opponent: { rating: 1000, color: 'b' } })
  const moves = [['f3', 4000], ['e5', 5000], ['g4', 65000], ['Qh4#', 66500]]
  for (const [san, now] of moves) match = match.moves.length % 2 ? stockfish(match, san, now) : updateMatch(match, { type: 'move', move: san, now })
  assert.deepEqual(match.result, { winner: 'b', reason: 'Checkmate' })
  const game = matchGame(match, 'Giorgi', 1700000000000)
  assert.equal(game.outcome, 'Loss')
  assert.match(game.pgn, /\[BlackElo "1000"\]/)
  const report = { moves: moves.map(([san], ply) => ({ ply, san, color: ply % 2 ? 'b' : 'w', cls: 'best', drop: 0 })) }
  assert.deepEqual(moveTimes(game, report).moves.map(move => [move.san, move.seconds, move.left]), [['g4', 60, 236]])

  const study = { ...restoreStudy({ username: 'first' }), games: [game], openingReviews: { ruy: { streak: 2 } } }
  const second = trackAccount(study, 'second', null)
  assert.deepEqual(second.games, [game])
  assert.deepEqual(second.openingReviews, {})
  assert.deepEqual(trackAccount(second, 'first', null).openingReviews, { ruy: { streak: 2 } })
  assert.deepEqual(removeAccount(study, 'first').games, [game])
})

test('weaker levels choose worse moves more often', () => {
  assert.ok(spreadAt(250) > spreadAt(800) && spreadAt(800) > spreadAt(1319))
  const lines = [{ type: 'cp', value: 100, pv: ['e2e4'] }, { type: 'cp', value: -200, pv: ['a2a3'] }, { type: 'mate', value: -1, pv: ['f2f3'] }]
  const share = rating => Array.from({ length: 1000 }, (_, i) => drawMove(lines, spreadAt(rating), () => (i + .5) / 1000)).filter(move => move === 'e2e4').length
  assert.ok(share(250) < share(800) && share(800) < share(1300))
  assert.ok(share(1300) > 950)
  assert.equal(drawMove(lines, 100, () => .999999), 'a2a3')
})

test('the opening book plays real openings', () => {
  assert.equal(bookMove(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'zz']), null)
  const chess = new Chess()
  for (let ply = 0; ply < 5; ply++) chess.move(bookMove(chess.history(), () => .4))
  assert.equal(chess.history().length, 5)
})

test('Stockfish answers at every level, and only games it really played can be saved', { timeout: 60000 }, async () => {
  const ruy = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1', 'f8e7', 'f1e1']
  try {
    for (const rating of [250, 1000, 1500, 3200]) {
      const chess = new Chess()
      for (const uci of ruy) chess.move(uci)
      chess.move(await opponentMove(ruy, rating))
      assert.equal(chess.history().length, ruy.length + 1)
    }
    const chess = new Chess()
    chess.move('f3')
    chess.move(await opponentMove(['f2f3'], 3200))
    const save = result => { chess.setHeader('White', 'You'); chess.setHeader('Black', 'Stockfish'); chess.setHeader('Result', result); return chess.pgn() }
    assert.equal(playedHere(save('*')), null)
    assert.equal(playedHere(save('0-1')).length, 2)
    assert.equal(playedHere('[White "You"]\n[Black "Stockfish"]\n[Result "1-0"]\n\n1. h4 h5 1-0'), null)
    assert.throws(() => opponentMove(['e2e4; quit'], 800), /Invalid move/)
    assert.throws(() => opponentMove([], 9000), /Invalid move/)
  } finally { closeOpponent() }
})
