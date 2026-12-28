import { Chess } from 'chess.js'
import { isBookPosition } from './import.mjs'
import { moveAccuracy } from '../src/game-report.mjs'

// Move-by-move review: classifies every move in a game and explains it in plain language.

const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const pieceWord = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }

export function centipawns(score) {
  if (score.type === 'mate') return (score.value > 0 ? 1 : -1) * (10000 - Math.min(999, Math.abs(score.value)))
  return score.value
}

// Win probability (0–100) for the side the score belongs to.
export function winPercent(score) {
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * centipawns(score))) - 1)
}

function material(chess, color) {
  return chess.board().flat().filter(piece => piece?.color === color).reduce((sum, piece) => sum + values[piece.type], 0)
}

export function playLine(fen, pv, limit = 6) {
  const chess = new Chess(fen)
  const line = []
  for (const uci of (pv || []).slice(0, limit)) {
    try { line.push(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })) }
    catch { break }
  }
  return line
}

// Net material change for `color` along the first plies of a line.
function lineMaterial(fen, pv, color, plies) {
  const start = new Chess(fen)
  const line = playLine(fen, pv, plies)
  if (!line.length) return { change: 0, line }
  const end = new Chess(line.at(-1).after)
  const them = color === 'w' ? 'b' : 'w'
  const change = (material(end, color) - material(start, color)) - (material(end, them) - material(start, them))
  return { change, line }
}

function biggestCapture(line, byColor) {
  return line.filter(move => move.color === byColor && move.captured)
    .sort((first, second) => values[second.captured] - values[first.captured])[0]
}

// The most valuable piece the move leaves for the opponent to take at a profit: the piece that moved,
// or one left behind (Chess.com counts both as a sacrifice). Like Chess.com, a piece "offered" to a
// pinned attacker still counts; a king only attacks an undefended piece. Returns null when nothing is offered.
export function sacrificedPiece(move) {
  const chess = new Chess(move.after)
  const them = chess.turn()
  const gained = move.captured ? values[move.captured] : 0
  let offered = null
  for (const piece of chess.board().flat()) {
    if (!piece || piece.color !== move.color || piece.type === 'p' || piece.type === 'k') continue
    if (values[piece.type] <= gained || (offered && values[offered] >= values[piece.type])) continue
    const defended = chess.attackers(piece.square, move.color).length > 0
    // In check, only captures that also answer the check are possible.
    const takers = (chess.inCheck()
      ? chess.moves({ verbose: true }).filter(reply => reply.to === piece.square).map(reply => reply.piece)
      : chess.attackers(piece.square, them).map(square => chess.get(square).type))
      .filter(type => type !== 'k' || !defended)
    if (!takers.length) continue
    const cheapest = Math.min(...takers.map(type => values[type]))
    if (!defended || cheapest < values[piece.type]) offered = piece.type
  }
  return offered
}

function scoreText(score) {
  if (score.type === 'mate') return (score.value > 0 ? '+' : '−') + 'M' + Math.abs(score.value)
  return (score.value >= 0 ? '+' : '−') + (Math.abs(score.value) / 100).toFixed(1)
}

// A best move is "great" when it was the only one that kept the result: every other move loses at least
// this much win probability. Plain recaptures and positions that are already decided don't count.
const greatMargin = 12
export function greatCandidate(move, previous, line) {
  if (line.pv[0] !== move.lan || (previous?.captured && previous.to === move.to)) return false
  const chance = winPercent(line)
  return chance > 12 && chance < 97 && new Chess(move.before).moves().length > 2
}
export const isGreat = (best, second) => !!second && winPercent(best) - winPercent(second) >= greatMargin

function classify({ move, drop, best, before, after, inBook, legal, offered, great }) {
  if (legal === 1) return 'forced'
  if (inBook) return 'book'
  if (best === move.lan || drop <= 0.6) {
    // Like Chess.com, a sound sacrifice counts even when you are already winning, but not when lost.
    const notLost = winPercent(before) > 15
    if (notLost && drop <= 1.5 && offered) return 'brilliant'
    return great ? 'great' : 'best'
  }
  const matedBefore = before.type === 'mate' && before.value < 0
  if (after.type === 'mate' && after.value < 0 && !matedBefore) return 'blunder'
  if (before.type === 'mate' && before.value > 0 && before.value <= 3 && !(after.type === 'mate' && after.value > 0)) return 'miss'
  if (drop <= 2.5) return 'excellent'
  if (drop <= 6) return 'good'
  if (drop <= 11) return 'inaccuracy'
  if (winPercent(after) >= 55) return 'miss'
  if (drop <= 22) return 'mistake'
  return 'blunder'
}

function explain({ move, cls, bestSan, bestPv, replyPv, before, after, offered }) {
  const san = move.san
  const them = move.color === 'w' ? 'b' : 'w'
  if (new Chess(move.after).isCheckmate()) return 'Checkmate — the game is over.'
  if (cls === 'forced') return 'This was the only legal move.'
  if (cls === 'book') return 'A known move from opening theory.'

  if (cls === 'great') return 'The only move that works here. Everything else gives something away.'
  if (['brilliant', 'best', 'excellent', 'good'].includes(cls)) {
    let why = ''
    if (cls === 'brilliant') why = 'It offers the ' + pieceWord[offered] + ', and taking it does not work for the opponent.'
    else if (after.type === 'mate' && after.value > 0) why = 'It forces mate in ' + after.value + '.'
    else if (move.captured) why = 'It wins the ' + pieceWord[move.captured] + (san.includes('+') ? ' with check.' : '.')
    else if (san.startsWith('O-O')) why = 'Castling brings the king to safety and connects the rooks.'
    else if (san.includes('+')) why = 'It checks the king and keeps the initiative.'
    else if (move.promotion) why = 'It promotes the pawn to a ' + pieceWord[move.promotion] + '.'
    else if (['n', 'b'].includes(move.piece) && /[18]/.test(move.from[1]) && Number(move.before.split(' ')[5]) <= 12) {
      why = 'It develops a piece toward the center.'
    }
    const fallback = {
      brilliant: 'A strong sacrifice.',
      best: 'This is the move Stockfish picks in this position.',
      excellent: 'A strong move, very close to the engine’s top choice.',
      good: 'A solid move that keeps the balance of the position.'
    }[cls]
    const extra = cls !== 'best' && cls !== 'brilliant' && bestSan ? ' Stockfish slightly preferred ' + bestSan + '.' : ''
    return (why || fallback) + extra
  }

  const replies = playLine(move.after, replyPv, 4)
  let why = ''
  if (after.type === 'mate' && after.value < 0) {
    why = 'It allows mate in ' + Math.abs(after.value) + (replies[0] ? ', starting with ' + replies[0].san : '') + '.'
  } else if (before.type === 'mate' && before.value > 0) {
    why = 'It misses a forced mate in ' + before.value + '.'
  } else {
    const lost = lineMaterial(move.after, replyPv, move.color, 4)
    const won = lineMaterial(move.before, bestPv, move.color, 5)
    const taken = biggestCapture(lost.line, them)
    if (replies[0]?.captured && replies[0].to === move.to && lost.change <= -2) {
      why = 'It leaves the ' + pieceWord[move.piece] + ' to be taken by ' + replies[0].san + '.'
    } else if (lost.change <= -2 && taken) {
      why = 'After ' + replies[0].san + ', you lose the ' + pieceWord[taken.captured] + '.'
    } else if (won.change >= 2 && bestSan) {
      why = bestSan + ' would have won material.'
    } else if (replies[0]) {
      why = 'It lets the opponent play ' + replies[0].san + ', and the evaluation goes from ' + scoreText(before) + ' to ' + scoreText(after) + '.'
    }
  }
  const fallback = { inaccuracy: 'There was a more precise move.', mistake: 'This lets the advantage slip.', miss: 'A winning chance was missed here.', blunder: 'This seriously damages the position.' }[cls]
  return (why || fallback) + (bestSan ? ' Best was ' + bestSan + '.' : '')
}

// `raws[ply]` is Stockfish's line for the position before move `ply`, scored for the side to move.
// `great` holds the plies whose best move was the only good one.
export function reviewMoves(history, raws, great = new Set()) {
  const review = []
  const drops = { w: [], b: [] }
  let inBook = true
  for (const [ply, move] of history.entries()) {
    const line = raws[ply]
    const next = raws[ply + 1]
    const before = { type: line.type, value: line.value }
    const after = { type: next.type, value: -next.value }
    const drop = Math.max(0, winPercent(before) - winPercent(after))
    drops[move.color].push(drop)
    const best = line.pv[0] || null
    const bestMove = best && best !== move.lan ? playLine(move.before, [best], 1)[0] : null
    inBook = inBook && ply < 24 && isBookPosition(move.after)
    const offered = sacrificedPiece(move)
    const cls = classify({ move, drop, best, before, after, inBook, legal: new Chess(move.before).moves().length, offered, great: great.has(ply) })
    const bestPv = line.pv.slice(0, 6)
    const replyPv = next.pv.slice(0, 5)
    review.push({
      ply, san: move.san, lan: move.lan, color: move.color, cls, drop: Math.round(drop * 10) / 10,
      best: bestMove ? { uci: best, san: bestMove.san } : null,
      bestPv, replyPv: [move.lan, ...replyPv],
      text: explain({ move, cls, bestSan: bestMove?.san, bestPv, replyPv, before, after, offered })
    })
  }
  const accuracy = {}
  for (const side of ['w', 'b']) {
    accuracy[side] = drops[side].length
      ? Math.round(drops[side].reduce((sum, drop) => sum + moveAccuracy(drop), 0) / drops[side].length * 10) / 10 : null
  }
  return { moves: review, accuracy }
}
