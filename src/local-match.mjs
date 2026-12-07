import { Chess } from 'chess.js'

export const initialFen = new Chess().fen()
const opposite = color => color === 'w' ? 'b' : 'w'

export function newMatch(minutes = 0, now = Date.now()) {
  const time = minutes * 60000
  return { moves: [], ply: 0, minutes, clocks: { w: time, b: time }, started: now, result: null }
}

export function timeLeft(match, side, now) {
  const active = match.moves.length % 2 === 0 ? 'w' : 'b'
  const elapsed = match.minutes && !match.result && active === side ? Math.max(0, now - match.started) : 0
  return Math.max(0, match.clocks[side] - elapsed)
}

function outcome(game) {
  if (game.isCheckmate()) return { winner: opposite(game.turn()), reason: 'Checkmate' }
  if (game.isStalemate()) return { reason: 'Stalemate' }
  if (game.isInsufficientMaterial()) return { reason: 'Insufficient material' }
  if (game.isThreefoldRepetition()) return { reason: 'Threefold repetition' }
  if (game.isDrawByFiftyMoves()) return { reason: 'Fifty-move rule' }
  return null
}

export function updateMatch(match, action) {
  if (action.type === 'new') return newMatch(action.minutes, action.now)
  if (action.type === 'view') return { ...match, ply: Math.min(match.moves.length, Math.max(0, action.ply)) }
  if (match.result) return match
  const liveSide = match.moves.length % 2 ? 'b' : 'w'
  const left = timeLeft(match, liveSide, action.now)
  const clocks = { ...match.clocks, [liveSide]: left }
  if (match.minutes && left === 0) {
    return { ...match, clocks, ply: match.moves.length, result: { winner: opposite(liveSide), reason: 'Time expired' } }
  }
  if (action.type === 'tick') return match
  if (action.type === 'resign' || action.type === 'draw') {
    const side = match.ply % 2 ? 'b' : 'w'
    return { ...match, clocks, result: action.type === 'draw' ? { reason: 'Draw by agreement' } : { reason: 'Resignation', winner: opposite(side) } }
  }
  if (action.type !== 'move' || (match.minutes && match.ply !== match.moves.length)) return match
  // Replay the full line so chess.js retains castling rights and repetition history.
  const game = new Chess()
  const moves = match.moves.slice(0, match.ply)
  for (const move of moves) game.move(move.san)
  const played = game.move(action.move)
  moves.push({ san: played.san, from: played.from, to: played.to, after: played.after })
  return { ...match, moves, ply: moves.length, clocks, started: action.now, result: outcome(game) }
}

