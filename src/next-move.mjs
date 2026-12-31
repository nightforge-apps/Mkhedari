import { Chess } from 'chess.js'
import { guidedOpenings } from './opening-courses.mjs'

// The next move board: you play both sides, every move is graded, and the good moves of each position are explained.

// Openings to start from, besides the starting position.
export const startLines = guidedOpenings.map(({ id, name, moves }) => ({ id, name, moves }))

export function newBoard(line = []) {
  const chess = new Chess()
  for (const san of line) chess.move(san)
  const moves = chess.history({ verbose: true })
  return { moves, ply: moves.length, from: moves.length, grades: {} }
}

export function playOn(board, move) {
  const { moves, ply, grades } = board
  if (moves[ply]?.lan === move.lan) return { ...board, ply: ply + 1 }
  return { ...board, moves: [...moves.slice(0, ply), move], ply: ply + 1, grades: Object.fromEntries(Object.entries(grades).filter(([index]) => index < ply)) }
}

// Drops the last shown move and everything after it, to try again. The moves the board began with stay.
export function takeBack(board) {
  const ply = Math.max(board.from, board.ply - 1)
  return { ...board, moves: board.moves.slice(0, ply), ply, grades: Object.fromEntries(Object.entries(board.grades).filter(([index]) => index < ply)) }
}

const forMover = (score, turn) => (score.type === 'mate' ? Math.sign(score.value) * (10000 - Math.abs(score.value)) : score.value) * (turn === 'w' ? 1 : -1)

// The engine's lines that are about as good as the best one: at most 60 centipawns behind it.
export function goodMoves(lines, turn) {
  if (!lines?.length) return []
  const best = forMover(lines[0].score, turn)
  return lines.filter(line => best - forMover(line.score, turn) <= 60)
}

// How many of the graded moves of each side were good.
export function moveTally({ moves, grades }) {
  const tally = { w: { good: 0, n: 0 }, b: { good: 0, n: 0 } }
  for (const [index, cls] of Object.entries(grades)) {
    const side = tally[moves[index]?.color]
    if (!side) continue
    side.n += 1
    if (cls === 'best' || cls === 'good') side.good += 1
  }
  return tally
}
