import { Chess } from 'chess.js'

export const initialFen = new Chess().fen()
const opposite = color => color === 'w' ? 'b' : 'w'

// `opponent` is { rating, color } when Stockfish plays one side. `line` holds the moves of an earlier game to continue from.
export function newMatch(minutes = 0, now = Date.now(), { opponent = null, line = [] } = {}) {
  const time = minutes * 60000
  const game = new Chess()
  const moves = line.map(san => record(game.move(san)))
  return { id: now, opponent, from: moves.length, moves, ply: moves.length, minutes, clocks: { w: time, b: time }, started: now, result: null }
}

const record = ({ san, lan, from, to, after }, clock) => ({ san, lan, from, to, after, ...(clock !== undefined && { clock }) })
export const sideToMove = match => match.moves.length % 2 ? 'b' : 'w'
export const yourSide = match => opposite(match.opponent.color)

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
  if (action.type === 'new') return newMatch(action.minutes, action.now, action)
  if (action.type === 'view') return { ...match, ply: Math.min(match.moves.length, Math.max(0, action.ply)) }
  if (match.result) return match
  const liveSide = sideToMove(match)
  const left = timeLeft(match, liveSide, action.now)
  const clocks = { ...match.clocks, [liveSide]: left }
  if (match.minutes && left === 0) {
    return { ...match, clocks, ply: match.moves.length, result: { winner: opposite(liveSide), reason: 'Time expired' } }
  }
  if (action.type === 'tick') return match
  if (action.type === 'resign' || action.type === 'draw') {
    const side = match.opponent ? yourSide(match) : match.ply % 2 ? 'b' : 'w'
    return { ...match, clocks, result: action.type === 'draw' ? { reason: 'Draw by agreement' } : { reason: 'Resignation', winner: opposite(side) } }
  }
  if (action.type === 'undo' && match.opponent) {
    // Back to your previous turn. Not beyond the position the game began from.
    const length = match.moves.length - (liveSide === yourSide(match) ? 2 : 1)
    return match.minutes || length < match.from ? match : { ...match, moves: match.moves.slice(0, length), ply: length }
  }
  if (action.type !== 'move' || ((match.minutes || match.opponent) && match.ply !== match.moves.length)) return match
  // Stockfish's answer counts only in the position it was asked about, and you cannot move for it.
  if (match.opponent && (action.after === undefined ? liveSide === match.opponent.color : action.after !== (match.moves.at(-1)?.after || initialFen))) return match
  // Replay the full line so chess.js retains castling rights and repetition history.
  const game = new Chess()
  const moves = match.moves.slice(0, match.ply)
  for (const move of moves) game.move(move.san)
  const played = game.move(action.move)
  moves.push(record(played, match.minutes ? left : undefined))
  return { ...match, moves, ply: moves.length, clocks, started: action.now, result: outcome(game) }
}

const clockComment = ms => {
  const seconds = ms / 1000
  return '[%clk ' + Math.floor(seconds / 3600) + ':' + String(Math.floor(seconds / 60) % 60).padStart(2, '0') + ':' + (seconds % 60).toFixed(1).padStart(4, '0') + ']'
}

// A finished game against Stockfish in the shape of an imported one, or null when Stockfish never moved in it.
export function matchGame(match, name, now = Date.now()) {
  const { opponent, result, moves, minutes } = match
  if (!opponent || !result || !moves.slice(match.from).some((_, index) => ((match.from + index) % 2 ? 'b' : 'w') === opponent.color)) return null
  const you = yourSide(match)
  const score = !result.winner ? '1/2-1/2' : result.winner === 'w' ? '1-0' : '0-1'
  const chess = new Chess()
  const date = new Date(now)
  const pad = value => String(value).padStart(2, '0')
  const headers = {
    Event: 'Mkhedari', Site: 'Mkhedari', Date: [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('.'), Round: '-',
    White: you === 'w' ? name : 'Stockfish', Black: you === 'b' ? name : 'Stockfish', Result: score,
    [opponent.color === 'w' ? 'WhiteElo' : 'BlackElo']: String(opponent.rating), TimeControl: minutes ? String(minutes * 60) : '-', Termination: result.reason
  }
  for (const [key, value] of Object.entries(headers)) chess.setHeader(key, value)
  for (const move of moves) {
    chess.move(move.san)
    if (move.clock !== undefined) chess.setComment(clockComment(move.clock))
  }
  return {
    id: 'mkhedari:' + match.id, pgn: chess.pgn({ maxWidth: 120 }), opponent: 'Stockfish', color: you,
    outcome: !result.winner ? 'Draw' : result.winner === you ? 'Win' : 'Loss', timeClass: 'computer', opening: null, endTime: Math.floor(now / 1000)
  }
}
