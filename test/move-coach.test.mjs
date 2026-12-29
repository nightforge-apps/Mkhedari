import assert from 'node:assert/strict'
import test from 'node:test'
import { Chess } from 'chess.js'
import { coachMove, positionLevel } from '../src/move-coach.mjs'
import { reviewSections } from '../src/explain.mjs'
import { setLanguage, t } from '../src/i18n.mjs'

const cp = value => ({ type: 'cp', value })
const mate = value => ({ type: 'mate', value })
const say = advice => advice.why.map(item => t(item.text, item.vars)).join(' ')
const after = (...moves) => { const chess = new Chess(); moves.forEach(move => chess.move(move)); return chess.fen() }
test.beforeEach(() => setLanguage('en'))

test('a blunder into mate names the mate, the better move and a habit', () => {
  const blunder = { fen: after('e4', 'e5', 'Bc4', 'Nc6', 'Qh5'), move: 'g8f6', cls: 'blunder', best: { uci: 'g7g6', san: 'g6' },
    bestPv: ['g7g6', 'h5f3', 'g8f6'], replyPv: ['g8f6', 'h5f7'], before: cp(20), after: mate(1) }
  const mine = coachMove(blunder)
  assert.equal(say(mine), 'This allows checkmate on the very next move: Qxf7#.')
  assert.equal(mine.better.move, 'g6')
  assert.ok(mine.better.points.length)
  assert.match(mine.tip, /checks your opponent can give/)
  // Habits are for the reader's own mistakes.
  assert.equal(coachMove({ ...blunder, mine: false }).tip, null)
})

test('a lost piece is described from the reader’s side', () => {
  const hanging = { fen: '4k3/8/8/2p5/8/1N6/8/4K3 w - - 0 1', move: 'b3d4', cls: 'blunder', best: { uci: 'b3c5', san: 'Nxc5' },
    bestPv: ['b3c5'], replyPv: ['b3d4', 'c5d4'], before: cp(300), after: cp(-200) }
  assert.equal(say(coachMove(hanging)), 'The knight is not safe on d4: the opponent takes it with cxd4.')
  assert.equal(say(coachMove({ ...hanging, mine: false })), 'The knight is not safe on d4: you can take it with cxd4.')
  setLanguage('ka')
  assert.equal(say(coachMove(hanging)), 'd4-ზე მხედარი უსაფრთხოდ არ დგას: მოწინააღმდეგე მას იღებს სვლით cxd4.')
})

test('an even trade at the end of a line is not reported as a loss', () => {
  // The line stops right after ...Nxe4, before White takes back.
  const advice = coachMove({ fen: '4k3/8/5n2/8/8/2N5/8/4K2R w K - 0 1', move: 'c3e4', cls: 'inaccuracy', replyPv: ['c3e4', 'f6e4'], before: cp(500), after: cp(400) })
  assert.match(say(advice), /knight is not safe on e4/)
  const defended = coachMove({ fen: '4k3/8/5n2/8/8/2NP4/8/4K2R w K - 0 1', move: 'c3e4', cls: 'inaccuracy', replyPv: ['c3e4', 'f6e4'], before: cp(500), after: cp(400) })
  assert.doesNotMatch(say(defended), /not safe|lose/)
})

test('missed mates and missed material are named', () => {
  const missedMate = coachMove({ fen: '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', move: 'a1a2', cls: 'miss', best: { uci: 'a1a8', san: 'Ra8#' }, bestPv: ['a1a8'],
    replyPv: ['a1a2', 'h7h6'], before: mate(1), after: cp(500) })
  assert.equal(say(missedMate), 'You had a forced checkmate in 1 here.')
  const missedPiece = coachMove({ fen: '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', move: 'e1e2', cls: 'miss', best: { uci: 'd1d5', san: 'Rxd5' }, bestPv: ['d1d5'],
    replyPv: ['e1e2', 'd5f6'], before: cp(800), after: cp(200), mine: false })
  assert.equal(say(missedPiece), 'The opponent missed a chance to win the knight.')
})

test('good moves get reasons instead of a generic line', () => {
  const advice = coachMove({ fen: after('e4', 'e5'), move: 'g1f3', cls: 'best', replyPv: ['g1f3', 'b8c6', 'f1b5'], before: cp(30), after: cp(30) })
  assert.match(say(advice), /Attacks the undefended pawn on e5/)
  assert.equal(advice.better, null)
  const check = { fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', move: 'a1a8', cls: 'best', replyPv: ['a1a8'], before: cp(500), after: cp(500) }
  assert.match(say(coachMove(check)), /the opponent must answer/)
  assert.match(say(coachMove({ ...check, mine: false })), /you must answer/)
  assert.equal(coachMove({ ...check, move: 'a1b2' }), null)
})

test('details speak to the reader as well', () => {
  const sections = reviewSections(after('e4'), 'e7e5', { cls: 'best', replyPv: ['e7e5', 'g1f3'] }, {}, false)
  assert.ok(sections.flatMap(section => section.points).some(item => item.text === 'Your best answer is {move}.'))
})

test('the position is rated for the chosen side', () => {
  assert.equal(positionLevel(cp(350), 'w'), 'Winning')
  assert.equal(positionLevel(cp(350), 'b'), 'Losing')
  assert.equal(positionLevel(cp(-100), 'b'), 'Better')
  assert.equal(positionLevel(cp(10), 'b'), 'Equal')
  assert.equal(positionLevel(mate(-3), 'w'), 'Losing')
})
