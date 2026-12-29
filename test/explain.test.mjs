import assert from 'node:assert/strict'
import test from 'node:test'
import { Chess } from 'chess.js'
import { evaluation, exchange, explainMove, reviewSections } from '../src/explain.mjs'
import { setLanguage, t } from '../src/i18n.mjs'

const start = new Chess().fen()
const texts = (fen, move, options) => explainMove(fen, move, options).map(item => item.text)
const has = (fen, move, pattern, options) => assert.ok(texts(fen, move, options).some(text => pattern.test(text)), `${move}: ${texts(fen, move, options).join(' | ')}`)

test('counts exchanges on a square', () => {
  assert.equal(exchange(new Chess('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1'), 'd5', 'w'), 1)
  // A defended pawn attacked by a knight is not worth taking.
  assert.equal(exchange(new Chess('4k3/8/4p3/3p4/8/4N3/8/4K3 w - - 0 1'), 'd5', 'w'), 0)
  // A king cannot take a defended piece.
  assert.equal(exchange(new Chess('8/8/8/4k3/3P4/2P5/8/4K3 b - - 0 1'), 'd4', 'b'), 0)
})

test('explains opening ideas', () => {
  has(start, 'e4', /pawn in the center/)
  has(start, 'e4', /Opens a line/)
  has(start, 'Nf3', /Develops the \{piece\}/)
  has('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Qh5', /queen comes out early/)
  has('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'O-O', /Castles kingside/)
  has('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPPKPPP/RNBQ1BNR b kq - 1 2', 'Nf6', /Develops/)
  has('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Ke2', /can no longer castle/)
})

test('finds tactics: forks, pins, checks and mate', () => {
  has('2r1k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'Nd6+', /^Fork/)
  has('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'Bb5', /^Pins the \{front\} on \{square\} to the king/)
  has('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 2 3', 'Qxf7#', /^Checkmate/)
  has('rnbqkbnr/pppp1ppp/8/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 2 3', 'Qh5', /Threatens checkmate with \{move\}/)
})

test('warns about hanging pieces and bad trades', () => {
  has('4k3/8/8/2p5/8/1N6/8/4K3 w - - 0 1', 'Nd4', /can be taken by the/)
  has('4k3/3p4/2p5/8/8/8/3Q4/4K3 w - - 0 1', 'Qxd7+', /a bad trade/)
  has('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'exd5', /for free/)
})

test('a sound sacrifice is described as one', () => {
  const fen = '2bq3k/r1ppnPp1/p2r3p/1p6/5N2/1P3N2/1PPQ1PPP/3RR1K1 w - - 1 20'
  has(fen, 'Qxd6', /bad trade/)
  has(fen, 'Qxd6', /on purpose/, { sound: true })
})

test('review sections add the engine view', () => {
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
  const sections = reviewSections(fen, 'a2a3', { cls: 'inaccuracy', best: { uci: 'e2e4' }, bestPv: ['e2e4', 'e7e5', 'g1f3'], replyPv: ['a2a3', 'e7e5'] },
    { after: { type: 'cp', value: 10 } })
  const engine = sections.find(section => section.title === 'How Stockfish sees it').points.map(item => item.text)
  assert.ok(engine.includes('The position is about equal ({score}).'))
  assert.ok(engine.includes('Stockfish preferred {move}.'))
  assert.ok(engine.includes('The opponent’s best answer is {move}.'))
  assert.equal(evaluation({ type: 'cp', value: -450 }).text, 'Black is winning ({score}).')
})

test('declines piece names in Georgian', () => {
  const [point] = explainMove('4k3/8/8/2p5/8/1N6/8/4K3 w - - 0 1', 'Nd4')
  setLanguage('ka')
  assert.match(t(point.text, point.vars), /მხედარი/)
  const fork = explainMove('2r1k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'Nd6+').find(item => item.text.startsWith('Fork'))
  assert.match(t(fork.text, fork.vars), /e8-ზე მდგომ მეფეს და c8-ზე მდგომ ეტლს/)
  setLanguage('en')
  assert.match(t(fork.text, fork.vars), /knight attacks the king on e8 and the rook on c8/)
})
