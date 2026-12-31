import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { Engine } from './engine.mjs'

// Stockfish as an opponent of a chosen rating. From 1320 up Stockfish limits its own strength. Below that, a shallow
// search scores every legal move and one is drawn at random: the weaker the player, the more often a worse move wins.

export const lowestOwnElo = 1320
const depth = 4
// How many centipawns worse a move can be and still come up often, at 250 and at 1320. Measured by letting neighbouring
// levels play each other and Stockfish at 1320; the gaps are then narrowed, because engines exaggerate them against engines.
const [weakest, strongest] = [[250, 280], [lowestOwnElo, 76]]

export function spreadAt(rating) {
  const share = Math.min(1, Math.max(0, (rating - weakest[0]) / (strongest[0] - weakest[0])))
  return weakest[1] * (strongest[1] / weakest[1]) ** share
}

const value = score => score.type === 'mate' ? (score.value > 0 ? 1 : -1) * (3000 - 50 * Math.min(20, Math.abs(score.value)))
  : Math.max(-2000, Math.min(2000, score.value))

// Draws one of `lines` ({ type, value, pv }): a move that is `spread` centipawns worse comes up e times less often.
export function drawMove(lines, spread, random = Math.random) {
  const best = Math.max(...lines.map(value))
  const weights = lines.map(line => Math.exp((value(line) - best) / spread))
  let left = random() * weights.reduce((sum, weight) => sum + weight, 0)
  return lines[Math.max(0, weights.findIndex(weight => (left -= weight) < 0))].pv[0]
}

// Openings come from the named lines, so games start like human ones. Moves that lead to more named lines come up more often.
let book = null
export function bookMove(sans, random = Math.random) {
  book ||= 'abcde'.split('').flatMap(volume => readFileSync(new URL('../data/' + volume + '.tsv', import.meta.url), 'utf8').trimEnd().split('\n').slice(1)
    .map(row => row.split('\t')[2].trim().replace(/\d+\.\s*/g, '')))
  const prefix = sans.length ? sans.join(' ') + ' ' : ''
  const next = book.filter(line => line.startsWith(prefix) && line.length > prefix.length).map(line => line.slice(prefix.length).split(' ')[0])
  return next[Math.floor(random() * next.length)] ?? null
}
const bookPlies = rating => rating < 500 ? 3 : rating < 900 ? 5 : rating < 1400 ? 7 : 10

export async function chooseMove(engine, { fen, moves }, rating, random = Math.random) {
  const chess = new Chess(fen)
  for (const uci of moves) chess.move(uci)
  if (chess.isGameOver()) return null
  if (fen === new Chess().fen() && moves.length < bookPlies(rating)) {
    const san = bookMove(chess.history(), random)
    if (san) return chess.move(san).lan
  }
  const history = { fen, moves }
  if (rating >= lowestOwnElo) {
    await engine.setStrength(rating < 3190 ? rating : null)
    return engine.playMove(history, rating < 2400 ? 150000 : 500000)
  }
  await engine.setStrength(null)
  return drawMove(await engine.search(history, { count: chess.moves().length, depth, nodes: 60000 }), spreadAt(rating), random)
}

const startFen = new Chess().fen()
const uciPattern = /^[a-h][1-8][a-h][1-8][qrbn]?$/
export const ratings = { min: 250, max: 3200 }
let engine = null
let queue = Promise.resolve()
// Every line Stockfish answered with, so a finished game can be told apart from one played elsewhere.
const answered = new Set()

// Stockfish's reply to a game played from the starting position. `moves` are in coordinates, such as 'e2e4'.
export function opponentMove(moves, rating) {
  if (!Array.isArray(moves) || moves.length > 1000 || !moves.every(move => typeof move === 'string' && uciPattern.test(move))
    || !Number.isFinite(rating) || rating < ratings.min || rating > ratings.max) throw new Error('Invalid move.')
  const run = async () => {
    if (!engine || engine.failure) {
      engine?.close()
      engine = new Engine()
      await engine.ready()
    }
    const move = await chooseMove(engine, { fen: startFen, moves }, rating)
    if (move) answered.add([...moves, move].join(' '))
    return move
  }
  const result = queue.then(run, run)
  queue = result.catch(() => {})
  return result
}

// Whether `pgn` is a finished game in which this app's Stockfish made the last move of its side. Returns the moves, or null.
export function playedHere(pgn) {
  if (typeof pgn !== 'string' || pgn.length > 180000) return null
  const chess = new Chess()
  try { chess.loadPgn(pgn) } catch { return null }
  const { White, Black, Result } = chess.getHeaders()
  if (![White, Black].includes('Stockfish') || !['1-0', '0-1', '1/2-1/2'].includes(Result)) return null
  const moves = chess.history({ verbose: true })
  const lans = moves.map(move => move.lan)
  return [lans, lans.slice(0, -1)].some(line => answered.has(line.join(' '))) ? moves : null
}

export function closeOpponent() {
  engine?.close()
  engine = null
}
