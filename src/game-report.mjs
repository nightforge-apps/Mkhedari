import { Chess } from 'chess.js'

// Everything the game report shows that can be worked out from the PGN and a saved report, without the engine.

const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
export const phaseNames = ['Opening', 'Middlegame', 'Endgame']

export function phaseOf(chess, ply) {
  const pieces = chess.board().flat().filter(Boolean)
  const nonPawnMaterial = pieces.reduce((sum, piece) => sum + (piece.type === 'p' ? 0 : values[piece.type]), 0)
  if (nonPawnMaterial <= 20 || (!pieces.some(piece => piece.type === 'q') && nonPawnMaterial <= 30)) return 'Endgame'
  return ply < 20 ? 'Opening' : 'Middlegame'
}

export function moveAccuracy(drop) {
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669))
}

// White's share of the evaluation, 0–100.
export function whiteShare(score) {
  if (!score) return 50
  if (score.type === 'mate') return score.value > 0 ? 100 : score.value < 0 ? 0 : 50
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * score.value)) - 1)
}

const header = (pgn, name) => pgn.match(new RegExp('^\\[' + name + ' "([^"]*)"\\]', 'm'))?.[1] ?? null

// Chess.com writes "600+5", "600", or "1/86400" for daily games (one move per day).
export function readTimeControl(text) {
  const daily = text?.match(/^1\/(\d+)$/)
  if (daily) return { days: Math.max(1, Math.round(Number(daily[1]) / 86400)) }
  // Lichess writes "14 days per move".
  const correspondence = text?.match(/^(\d+) days? per move$/)
  if (correspondence) return { days: Number(correspondence[1]) }
  const clock = text?.match(/^(\d+)(?:\+(\d+))?$/)
  if (!clock) return null
  const base = Number(clock[1])
  const minutes = base / 60
  const short = Number.isInteger(minutes) ? String(minutes) : base < 60 ? base + 's' : minutes.toFixed(1)
  return { base, increment: Number(clock[2] || 0), label: short + '+' + Number(clock[2] || 0) }
}

export function gameInfo(game) {
  const rating = value => /^\d+$/.test(value || '') && Number(value) > 0 ? Number(value) : null
  const players = {
    w: { name: header(game.pgn, 'White') || '?', rating: rating(header(game.pgn, 'WhiteElo')) },
    b: { name: header(game.pgn, 'Black') || '?', rating: rating(header(game.pgn, 'BlackElo')) }
  }
  return { players, you: players[game.color], opponent: players[game.color === 'w' ? 'b' : 'w'],
    result: header(game.pgn, 'Result'), timeControl: readTimeControl(header(game.pgn, 'TimeControl')) }
}

// Moves plus, for every ply, both clocks and what each side has captured so far.
export function replayGame(game) {
  const chess = new Chess()
  chess.loadPgn(game.pgn)
  const moves = chess.history({ verbose: true })
  const clocks = new Map()
  for (const { fen, comment } of chess.getComments()) {
    const match = comment?.match(/\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/)
    if (match) clocks.set(fen, Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]))
  }
  const base = clocks.size ? readTimeControl(header(game.pgn, 'TimeControl'))?.base ?? null : null
  const states = [{ clocks: { w: base, b: base }, captured: { w: [], b: [] }, balance: 0 }]
  for (const move of moves) {
    const previous = states.at(-1)
    const sign = move.color === 'w' ? 1 : -1
    const gain = (move.captured ? values[move.captured] : 0) + (move.promotion ? values[move.promotion] - 1 : 0)
    states.push({
      clocks: { ...previous.clocks, [move.color]: clocks.get(move.after) ?? previous.clocks[move.color] },
      captured: move.captured ? { ...previous.captured, [move.color]: [...previous.captured[move.color], move.captured]
        .sort((a, b) => values[a] - values[b]) } : previous.captured,
      balance: previous.balance + sign * gain
    })
  }
  return { moves, states }
}

// Accuracy in each phase, or null for a phase the player never moved in.
export function phaseAccuracy(moves, review) {
  const totals = {}
  review.forEach((item, ply) => {
    const phase = phaseOf(new Chess(moves[ply].before), ply)
    const cell = ((totals[phase] ||= {})[item.color] ||= { sum: 0, n: 0 })
    cell.sum += moveAccuracy(item.drop)
    cell.n += 1
  })
  return phaseNames.map(phase => ({ phase, ...Object.fromEntries(['w', 'b'].map(color => {
    const cell = totals[phase]?.[color]
    return [color, cell ? Math.round(cell.sum / cell.n) : null]
  })) }))
}

export function countClasses(review) {
  const counts = {}
  for (const item of review) {
    counts[item.cls] ||= { w: 0, b: 0 }
    counts[item.cls][item.color] += 1
  }
  return counts
}

const slips = ['mistake', 'miss', 'blunder']

// One or two sentences on how the game went, from your side: [{ text, vars }].
export function gameSummary(game, report) {
  const you = game.color
  const them = you === 'w' ? 'b' : 'w'
  const mine = report.accuracy[you] ?? 0
  const theirs = report.accuracy[them] ?? 0
  const gap = mine - theirs
  const errors = color => report.moves.filter(item => item.color === color && slips.includes(item.cls)).length
  const sentences = []
  const add = (text, vars) => sentences.push({ text, vars })
  if (game.outcome === 'Win') {
    if (!errors(you)) add('A clean win without a serious slip.')
    else if (gap >= 0) add('A deserved win. You played the more accurate moves.')
    else add('You won, although your opponent was more accurate overall.')
  } else if (game.outcome === 'Loss') {
    if (gap > 0) add('You were more accurate overall, but a few moments cost you the game.')
    else if (gap > -6) add('A close game. Your opponent handled the key moments better.')
    else add('Your opponent was more accurate from start to finish.')
  } else add(Math.abs(gap) <= 5 ? 'An even game with a fair result.' : gap > 0 ? 'A draw in which you played better.' : 'A draw you had to work for.')
  const turning = report.moves.reduce((worst, item) => slips.includes(item.cls) && (!worst || item.drop > worst.drop) ? item : worst, null)
  if (turning) add(turning.color === you ? 'It turned most on your move {n}, {move}.' : 'It turned most on your opponent’s move {n}, {move}.',
    { n: Math.floor(turning.ply / 2) + 1, move: turning.san })
  return sentences
}

// "1. e4 e5 2. Nf3" from the position in `fen`.
export function numberedLine(fen, sans) {
  let [, turn, , , , number] = fen.split(' ')
  number = Number(number)
  return sans.map((san, index) => {
    const label = turn === 'w' ? number + '. ' : index === 0 ? number + '… ' : ''
    if (turn === 'b') number += 1
    turn = turn === 'w' ? 'b' : 'w'
    return label + san
  }).join(' ')
}
