// The coach: says in a few sentences why a move was good or bad, what was better, and what to remember.
// It combines Stockfish's lines (what really happens next) with explain.mjs (what a move does on the board),
// and speaks to the player: `mine` tells whether they or their opponent made the move.

import { Chess } from 'chess.js'
import { exchange, explainMove, fromOtherSide, piece, playUci } from './explain.mjs'

const worth = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const badMoves = ['inaccuracy', 'mistake', 'miss', 'blunder']
const point = (text, vars = {}, tone = 'info') => ({ text, vars, tone })

function playAll(fen, ucis) {
  const moves = []
  for (const uci of ucis || []) {
    const move = playUci(moves.at(-1)?.after || fen, uci)
    if (!move) break
    moves.push(move)
  }
  return moves
}

function lead(fen, color) {
  return new Chess(fen).board().flat().filter(Boolean).reduce((sum, item) => sum + (item.color === color ? 1 : -1) * worth[item.type], 0)
}

// Material `color` gains over a line. A line cut off in the middle of a trade is settled first.
function gain(fen, moves, color) {
  const last = moves.at(-1)
  if (!last) return 0
  const change = lead(last.after, color) - lead(fen, color)
  if (!last.captured) return change
  const end = new Chess(last.after)
  const pending = exchange(end, last.to, end.turn())
  return change + (end.turn() === color ? pending : -pending)
}

const biggestCapture = (moves, color) => moves.filter(move => move.color === color && move.captured)
  .sort((a, b) => worth[b.captured] - worth[a.captured])[0]

// Mate distance for `color`: positive when they give mate, negative when they get mated, 0 when there is none.
const mateFor = (score, color) => score?.type === 'mate' ? score.value * (color === 'w' ? 1 : -1) : 0

const decisive = /^(Checkmate|Stalemate|Threatens checkmate|Fork|Skewer|Discovered|Promotes)/
// The strongest reasons in favour of a move. Risks are left out: Stockfish already weighed them.
export function reasons(fen, uci, limit) {
  const rank = item => decisive.test(item.text) ? 0 : item.tone === 'good' ? 1 : 2
  return explainMove(fen, uci, { sound: true })
    .filter(item => ['good', 'info'].includes(item.tone) && !/^(Leaves the|The \{piece\} on|The piece is offered)/.test(item.text))
    .sort((a, b) => rank(a) - rank(b)).slice(0, limit)
}

export const positionLevel = (score, color) => {
  const mate = mateFor(score, color)
  const value = !score ? 0 : mate ? mate * 10000 : score.value * (color === 'w' ? 1 : -1)
  return value >= 300 ? 'Winning' : value >= 40 ? 'Better' : value > -40 ? 'Equal' : value > -300 ? 'Worse' : 'Losing'
}

// `best` is { uci, san } when another move was better. `replyPv` starts with the move itself, as in the reports.
// `before` and `after` are scores from White's side.
// Returns { why, better: { move, points } | null, tip } with points as in explain.mjs, or null for an unreadable move.
export function coachMove({ fen, move, cls = null, best = null, bestPv = [], replyPv = [], before = null, after = null, mine = true }) {
  const played = playUci(fen, move)
  if (!played) return null
  const me = played.color
  const them = me === 'w' ? 'b' : 'w'
  const say = (yours, theirs, vars, tone) => point(mine ? yours : theirs, vars, tone)
  // Points are written for the side that moved ("the opponent" is the other one), so flip them when that isn't the reader.
  const own = points => mine ? points : fromOtherSide(points)
  const answer = points => mine ? fromOtherSide(points) : points
  const replies = playAll(played.after, replyPv.slice(1))
  const reply = replies[0]
  const why = []
  let tip = null

  if (new Chess(played.after).isCheckmate()) return { why: own(explainMove(fen, move)), better: null, tip }

  const stronger = best && best.uci !== played.lan ? best : null
  const bestLine = playAll(fen, bestPv.length ? bestPv : stronger ? [stronger.uci] : [])
  let better = null
  if (stronger && [...badMoves, 'good'].includes(cls)) {
    const points = own(reasons(fen, stronger.uci, 2))
    if (!points.length && bestLine[2]) points.push(point('It prepares {move}.', { move: bestLine[2].san }))
    better = { move: stronger.san, points }
  }

  if (badMoves.includes(cls)) {
    const mateBefore = mateFor(before, me)
    const mateAfter = mateFor(after, me)
    const result = gain(fen, [played, ...replies], me)
    const possible = gain(fen, bestLine, me)
    const lost = biggestCapture(replies, them)
    const missed = biggestCapture(bestLine, me)
    if (mateAfter < 0 && mateBefore >= 0 && reply) {
      const n = Math.abs(mateAfter)
      why.push(n === 1 ? point('This allows checkmate on the very next move: {move}.', { move: reply.san }, 'bad')
        : say('This lets the opponent force checkmate in {n}, starting with {move}.', 'This lets you force checkmate in {n}, starting with {move}.', { n, move: reply.san }, 'bad'))
      tip = 'Before every move, first look at the checks your opponent can give.'
    } else if (mateBefore > 0 && mateAfter <= 0) {
      why.push(say('You had a forced checkmate in {n} here.', 'The opponent had a forced checkmate in {n} here and missed it.', { n: mateBefore }, 'bad'))
      tip = 'When the enemy king is exposed, try every check before anything else.'
    } else if (result <= -2 && reply?.captured && reply.to === played.to) {
      why.push(say('The {piece} is not safe on {square}: the opponent takes it with {move}.', 'The {piece} is not safe on {square}: you can take it with {move}.',
        { piece: piece(played.promotion || played.piece), square: played.to, move: reply.san }, 'bad'))
      tip = 'Before you let go of a piece, check who can take it on its new square.'
    } else if (result <= -2 && lost) {
      // Name the piece only when it is really lost, not traded for something smaller.
      const whole = -result >= worth[lost.captured]
      why.push(whole ? say('After {move} you lose the {piece}.', 'After {move} the opponent loses the {piece}.', { move: reply.san, piece: piece(lost.captured) }, 'bad')
        : say('After {move} you lose material.', 'After {move} the opponent loses material.', { move: reply.san }, 'bad'))
      why.push(...answer(reasons(played.after, reply.lan, 1).filter(item => /^(Fork|Skewer|Discovered|Pins|Threatens)/.test(item.text))))
      tip = 'Before every move, look at your opponent’s checks, captures and threats.'
    } else if (possible >= 2 && possible > result + 1 && missed) {
      why.push(possible >= worth[missed.captured]
        ? say('You missed a chance to win the {piece}.', 'The opponent missed a chance to win the {piece}.', { piece: piece(missed.captured) }, 'bad')
        : say('You missed a chance to win material.', 'The opponent missed a chance to win material.', {}, 'bad'))
      tip = 'Look for undefended pieces, checks and captures before you play a quiet move.'
    } else {
      const flaw = explainMove(fen, move).find(item => item.tone === 'warn' || /^The king moves/.test(item.text))
      if (flaw) why.push(...own([flaw]))
      if (reply) {
        why.push(say('The opponent’s strongest answer is {move}.', 'Your strongest answer is {move}.', { move: reply.san }))
        why.push(...answer(reasons(played.after, reply.lan, 1)))
      }
      if (!why.length) why.push(point('There was a more precise move.'))
      const developed = ['n', 'b'].includes(played.piece) || /[kq]/.test(played.flags)
      if (Number(fen.split(' ')[5]) <= 10 && !developed) tip = 'In the opening, bring out your pieces and castle before you start anything else.'
    }
    return { why, better, tip: mine ? tip : null }
  }

  if (cls === 'forced') return { why: [point('This was the only legal move.')], better: null, tip }
  if (cls === 'book') why.push(point('A known move from opening theory.'))
  if (cls === 'great') why.push(point('The only move that works here. Everything else gives something away.', {}, 'good'))
  if (cls === 'brilliant') why.push(point('A strong sacrifice.', {}, 'good'), say('Taking the piece does not work for the opponent.', 'Taking the piece does not work for you.', {}, 'good'))
  const mate = mateFor(after, me)
  if (mate > 0) why.push(say('You now have a forced checkmate in {n}.', 'The opponent now has a forced checkmate in {n}.', { n: mate }, 'good'))
  const points = reasons(fen, move, 2)
  why.push(...own(points))
  // A quiet move makes sense through what it prepares.
  const next = replies[1]
  if (next && points.filter(item => item.tone === 'good').length < 2) {
    const [idea] = reasons(replies[0].after, next.lan, 1)
    const recapture = next.captured && next.to === reply.to
    if (idea?.tone === 'good' && !recapture) {
      why.push(say('If the opponent answers {reply}, your next idea is {move}.', 'If you answer {reply}, the opponent’s next idea is {move}.', { reply: reply.san, move: next.san }), ...own([idea]))
    }
  }
  return { why, better, tip }
}
