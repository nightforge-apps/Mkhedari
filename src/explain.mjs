// Explains a chess move in plain language by reading the board: what it captures, threatens or
// leaves hanging, its tactical patterns, its positional ideas, and (when Stockfish data is given)
// how the engine judges it. Pure and synchronous, so every screen can call it on demand.
//
// Each point is { text, vars, tone } where `text` is an English template translated with t().
// Piece names are passed as { piece: 'n' } so each language can decline them.

import { Chess } from 'chess.js'

const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const files = 'abcdefgh'
const center = ['d4', 'e4', 'd5', 'e5']
const homeSquares = { w: { n: ['b1', 'g1'], b: ['c1', 'f1'] }, b: { n: ['b8', 'g8'], b: ['c8', 'f8'] } }
export const piece = type => ({ piece: type })
const other = color => color === 'w' ? 'b' : 'w'
const point = (text, vars = {}, tone = 'info') => ({ text, vars, tone })

function toMove(chess, move) {
  if (typeof move !== 'string') return chess.move(move)
  if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)) return chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] })
  return chess.move(move)
}

function pieces(chess, color) {
  return chess.board().flat().filter(item => item && (!color || item.color === color))
}

// Who could capture on `square`: cheapest first. Pins and x-rays are ignored, as in a quick count.
function takers(chess, square, color) {
  return chess.attackers(square, color).map(from => ({ square: from, type: chess.get(from).type })).sort((a, b) => value[a.type] - value[b.type])
}

// Static exchange: material `color` gains by starting a capture sequence on `square` (0 if it should not).
export function exchange(chess, square, color) {
  const target = chess.get(square)
  if (!target || target.color === color) return 0
  const sides = { [color]: takers(chess, square, color), [target.color]: takers(chess, square, target.color) }
  if (!sides[color].length) return 0
  const gain = [value[target.type]]
  let victim = sides[color].shift().type
  let side = target.color
  let depth = 0
  while (sides[side].length) {
    // A king cannot capture onto a square the other side still attacks: that capture is undone.
    if (victim === 'k') { depth -= 1; break }
    depth += 1
    gain[depth] = value[victim] - gain[depth - 1]
    victim = sides[side].shift().type
    side = other(side)
  }
  if (depth < 0) return 0
  for (; depth > 0; depth--) gain[depth - 1] = -Math.max(-gain[depth - 1], gain[depth])
  return Math.max(0, gain[0])
}

// Pieces of `color` that the other side can win right now.
function hanging(chess, color) {
  return pieces(chess, color).filter(item => item.type !== 'k')
    .map(item => ({ ...item, loss: exchange(chess, item.square, other(color)) })).filter(item => item.loss > 0)
}

function asTurn(fen, color) {
  const parts = fen.split(' ')
  parts[1] = color
  parts[3] = '-'
  try { return new Chess(parts.join(' ')) } catch { return null }
}

// Squares a piece attacks (works for either side, whoever is to move).
function attacksFrom(chess, square) {
  const target = chess.get(square)
  if (!target) return []
  const result = []
  for (const file of files) for (let rank = 1; rank <= 8; rank++) {
    const to = file + rank
    if (to !== square && chess.attackers(to, target.color).includes(square)) result.push(to)
  }
  return result
}

const directions = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] }
directions.q = [...directions.b, ...directions.r]

// Pins and skewers by `color`'s long-range pieces: [{ by, front, back, kind }].
function lines(chess, color) {
  const found = []
  for (const slider of pieces(chess, color).filter(item => directions[item.type])) {
    for (const [df, dr] of directions[slider.type]) {
      let f = files.indexOf(slider.square[0]) + df
      let r = Number(slider.square[1]) + dr
      const hit = []
      while (f >= 0 && f < 8 && r >= 1 && r <= 8 && hit.length < 2) {
        const square = files[f] + r
        const there = chess.get(square)
        if (there) hit.push({ ...there, square })
        f += df; r += dr
      }
      if (hit.length < 2 || hit[0].color === color || hit[1].color === color) continue
      const [front, back] = hit
      if (front.type === 'k' || front.type === 'p') continue
      if (value[back.type] > value[front.type]) found.push({ by: slider, front, back, kind: 'pin' })
      else if (value[front.type] > value[back.type] && value[front.type] >= 5) found.push({ by: slider, front, back, kind: 'skewer' })
    }
  }
  return found
}
const lineKey = item => item.by.square + item.front.square + item.back.square

function mates(chess) {
  return chess.moves({ verbose: true }).filter(move => { const next = new Chess(move.after); return next.isCheckmate() })
}

function passed(chess, square, color) {
  const file = files.indexOf(square[0])
  const rank = Number(square[1])
  const ahead = color === 'w' ? r => r > rank : r => r < rank
  return !pieces(chess, other(color)).some(item => item.type === 'p' && Math.abs(files.indexOf(item.square[0]) - file) <= 1 && ahead(Number(item.square[1])))
}

function pawnsOnFile(chess, file, color) {
  return pieces(chess, color).filter(item => item.type === 'p' && item.square[0] === file).length
}

function mobility(chess, square) {
  const turn = asTurn(chess.fen(), chess.get(square).color)
  return turn ? turn.moves({ square, verbose: true }).length : 0
}

const moveNumber = fen => Number(fen.split(' ')[5]) || 1

// Explains `move` (SAN, UCI or a chess.js move) played in `fen`.
export function explainMove(fen, move, options = {}) {
  const before = new Chess(fen)
  const played = toMove(new Chess(fen), move)
  const after = new Chess(played.after)
  const me = played.color
  const them = other(me)
  const out = []
  const add = (text, vars, tone) => out.push(point(text, vars, tone))
  const opening = moveNumber(fen) <= 12

  // 1. What the move is.
  if (after.isCheckmate()) return [point('Checkmate. The king is attacked and has no way out.', {}, 'good')]
  if (after.isStalemate()) add('Stalemate: the opponent has no legal move and is not in check, so the game is a draw.', {}, 'bad')
  if (played.flags.includes('k') || played.flags.includes('q')) {
    add(played.flags.includes('k') ? 'Castles kingside: the king moves to safety and the rook comes toward the center.'
      : 'Castles queenside: the king steps aside and the rook lands on the central d-file.', {}, 'good')
  }
  if (played.promotion) add('Promotes the pawn to a {piece}.', { piece: piece(played.promotion) }, 'good')
  if (played.flags.includes('e')) add('Takes en passant: the pawn captures the pawn that just passed it.')

  if (played.captured) {
    const recapture = exchange(after, played.to, them)
    const gained = value[played.captured]
    const net = gained - recapture
    if (!recapture && !after.attackers(played.to, them).length) add('Takes the {captured} on {square} for free: nothing can take back.', { captured: piece(played.captured), square: played.to }, 'good')
    else if (!recapture) add('Takes the {captured} on {square}. The {piece} can be taken back, but that would cost the opponent more.', { captured: piece(played.captured), square: played.to, piece: piece(played.piece) }, 'good')
    else if (net > 0) add('Takes the {captured} on {square}. After the recapture you still come out ahead.', { captured: piece(played.captured), square: played.to }, 'good')
    else if (net === 0 && value[played.captured] === value[played.piece]) add(played.captured === 'q' ? 'Trades queens on {square}.' : 'Trades {captured} for {piece} on {square}: an even exchange.', { captured: piece(played.captured), piece: piece(played.piece), square: played.to })
    else if (net === 0) add('Takes the {captured} on {square}; the recapture makes it an even trade.', { captured: piece(played.captured), square: played.to })
    else if (options.sound) add('Gives the {piece} for the {captured} on purpose: the follow-up wins back more than it costs.', { captured: piece(played.captured), piece: piece(played.piece), square: played.to }, 'good')
    else add('Takes the {captured} on {square}, but the {piece} is lost to the recapture: a bad trade.', { captured: piece(played.captured), piece: piece(played.piece), square: played.to }, 'bad')
  }

  if (after.inCheck()) {
    const replies = after.moves().length
    add(replies === 1 ? 'Gives check, and the opponent has only one legal reply.' : replies === 2 ? 'Gives check, and the opponent has only two legal replies.' : 'Gives check, so the opponent must answer it first.', {}, 'good')
  }

  // 2. Tactics: what the move now attacks.
  const myHangingBefore = hanging(before, me)
  const theirTargets = hanging(after, them)
  const fromMoved = theirTargets.filter(item => after.attackers(item.square, me).includes(played.to))
  const attacked = attacksFrom(after, played.to).map(square => ({ square, ...after.get(square) })).filter(item => item.type && item.color === them)
  const forkTargets = attacked.filter(item => item.type === 'k' || value[item.type] > value[played.piece] || fromMoved.some(target => target.square === item.square))
  if (forkTargets.length >= 2 && !played.captured) {
    const [a, b] = forkTargets.sort((x, y) => value[y.type] - value[x.type])
    add('Fork: the {piece} attacks the {first} on {a} and the {second} on {b} at the same time.', { piece: piece(played.piece), first: piece(a.type), second: piece(b.type), a: a.square, b: b.square }, 'good')
  } else {
    const target = fromMoved.sort((x, y) => y.loss - x.loss)[0]
    // A defended piece still has to move when something cheaper attacks it.
    const chased = attacked.filter(item => item.type !== 'k' && value[item.type] > value[played.piece]).sort((x, y) => value[y.type] - value[x.type])[0]
    if (target) add(after.attackers(target.square, them).length ? 'Attacks the {target} on {square}, which is not defended well enough.' : 'Attacks the undefended {target} on {square}.',
      { target: piece(target.type), square: target.square }, 'good')
    else if (chased) add('Attacks the {target} on {square} with a cheaper piece, so it has to move.', { target: piece(chased.type), square: chased.square }, 'good')
  }
  // Discovered attacks: another piece's line opened by this move.
  const discovered = theirTargets.filter(item => !after.attackers(item.square, me).includes(played.to) &&
    !before.attackers(item.square, me).length)
  for (const target of discovered.slice(0, 1)) {
    const from = after.attackers(target.square, me)[0]
    add('Discovered attack: moving away opens the {by} on {from} onto the {target} on {square}.', { by: piece(after.get(from).type), from, target: piece(target.type), square: target.square }, 'good')
  }
  if (after.inCheck() && !after.attackers(after.board().flat().find(item => item?.type === 'k' && item.color === them).square, me).includes(played.to)) {
    add('Discovered check: the piece that moved uncovers a check from behind.', {}, 'good')
  }
  const pinsBefore = new Set(lines(before, me).map(lineKey))
  for (const item of lines(after, me).filter(item => !pinsBefore.has(lineKey(item))).slice(0, 1)) {
    if (item.kind === 'pin') add(item.back.type === 'k' ? 'Pins the {front} on {square} to the king: it cannot legally move.' : 'Pins the {front} on {square}: moving it would expose the {back}.',
      { front: piece(item.front.type), back: piece(item.back.type), square: item.front.square }, 'good')
    else add('Skewer: the {front} on {square} must move and leave the {back} behind it to be taken.', { front: piece(item.front.type), back: piece(item.back.type), square: item.front.square }, 'good')
  }
  if (!after.inCheck()) {
    const again = asTurn(played.after, me)
    const mine = again ? mates(again) : []
    if (mine.length) add('Threatens checkmate with {move} next.', { move: mine[0].san }, 'good')
  }

  // 3. Safety: what the opponent can do now.
  const theirMates = after.isGameOver() ? [] : mates(after)
  if (theirMates.length) add('Allows checkmate: {move}.', { move: theirMates[0].san }, 'bad')
  const myHangingAfter = hanging(after, me)
  const wasHanging = new Set(myHangingBefore.map(item => item.square))
  const newlyHanging = myHangingAfter.filter(item => !wasHanging.has(item.square) || item.square === played.to)
  const stillHanging = myHangingAfter.filter(item => wasHanging.has(item.square) && item.square !== played.to)
  const offered = newlyHanging.find(item => item.square === played.to)
  for (const item of newlyHanging.sort((a, b) => b.loss - a.loss).slice(0, 1)) {
    const by = takers(after, item.square, them)[0]
    if (item.square === played.to && !played.captured) add('The {piece} on {square} can be taken by the {by}: it is not safe there.', { piece: piece(item.type), square: item.square, by: piece(by.type) }, options.sound ? 'info' : 'bad')
    else if (item.square !== played.to) add('Leaves the {piece} on {square} unprotected: the {by} on {from} can take it.', { piece: piece(item.type), square: item.square, by: piece(by.type), from: by.square }, options.sound ? 'info' : 'bad')
  }
  // An ignored attack matters for pieces, and not at all when the move is the right one.
  for (const item of stillHanging.filter(item => value[item.type] >= 3 && !options.sound).slice(0, 1)) add('The {piece} on {square} was already under attack, and this move does not save it.', { piece: piece(item.type), square: item.square }, 'bad')
  const rescued = myHangingBefore.filter(item => !myHangingAfter.some(still => still.square === item.square) && item.square !== played.from)
  if (myHangingBefore.some(item => item.square === played.from) && !myHangingAfter.some(item => item.square === played.to)) {
    add('Moves the {piece} out of danger: it was under attack on {square}.', { piece: piece(played.piece), square: played.from }, 'good')
  } else for (const item of rescued.slice(0, 1)) add('Protects the {piece} on {square}, which was under attack.', { piece: piece(item.type), square: item.square }, 'good')
  if (options.sound && offered && !played.captured) add('The piece is offered on purpose: taking it runs into a strong reply.', {}, 'good')

  // 4. Positional ideas.
  const castleBefore = before.getCastlingRights(me)
  const castleAfter = after.getCastlingRights(me)
  if (played.piece === 'k' && !played.flags.includes('k') && !played.flags.includes('q') && (castleBefore.k || castleBefore.q) && opening) {
    add('The king moves, so it can no longer castle and may stay stuck in the center.', {}, 'bad')
  } else if (played.piece === 'r' && opening && ((castleBefore.k && !castleAfter.k) || (castleBefore.q && !castleAfter.q))) {
    add('Moving this rook gives up castling on that side.', {}, 'warn')
  }
  const canCastle = chess => { const turn = asTurn(chess.fen(), me); return turn ? turn.moves({ verbose: true }).filter(item => item.flags.includes('k') || item.flags.includes('q')).length : 0 }
  if (!played.flags.includes('k') && !played.flags.includes('q') && played.piece !== 'k' && canCastle(after) > canCastle(before)) add('Clears the way to castle next move.', {}, 'good')

  if (['n', 'b'].includes(played.piece) && homeSquares[me][played.piece].includes(played.from) && moveNumber(fen) <= 15) {
    add('Develops the {piece} from its starting square, bringing another piece into play.', { piece: piece(played.piece) }, 'good')
  }
  if (played.piece === 'p' && center.includes(played.to)) add('Puts a pawn in the center, where it claims space and controls key squares.', {}, 'good')
  else {
    const control = square => center.filter(to => after.attackers(to, me).includes(square))
    const gained = control(played.to).filter(to => !before.attackers(to, me).length)
    if (gained.length && played.piece !== 'k') add(gained.length === 1 ? 'Adds control of the central square {squares}.' : 'Adds control of the central squares {squares}.', { squares: gained.join(', ') })
  }
  if (played.piece === 'q' && moveNumber(fen) <= 7 && pieces(after, me).filter(item => ['n', 'b'].includes(item.type) && homeSquares[me][item.type].includes(item.square)).length >= 3) {
    add('The queen comes out early. The opponent can gain time by developing pieces that attack it.', {}, 'warn')
  }
  if (played.piece === 'n' && ['a', 'h'].includes(played.to[0]) && !played.captured) add('A knight on the edge of the board controls fewer squares than one in the center.', {}, 'warn')
  if (played.piece === 'b' && ['b2', 'g2', 'b7', 'g7'].includes(played.to) && opening) add('Fianchetto: the bishop sits on the long diagonal, aiming at the center.', {}, 'good')
  if (played.piece === 'r' && !pieces(after).some(item => item.type === 'p' && item.square[0] === played.to[0])) add('Puts the rook on the open {file}-file, where it has room to work.', { file: played.to[0] }, 'good')
  else if (played.piece === 'r' && !pawnsOnFile(after, played.to[0], me) && played.from[0] !== played.to[0]) add('Puts the rook on the half-open {file}-file, pressing against the opponent’s pawn.', { file: played.to[0] }, 'good')
  if (played.piece === 'p') {
    if (passed(after, played.to, me) && !passed(before, played.from, me)) add('Creates a passed pawn: no enemy pawn can stop it on its way to promotion.', {}, 'good')
    else if (passed(after, played.to, me) && ['7', '2'].includes(played.to[1]) && Number(played.to[1]) === (me === 'w' ? 7 : 2)) add('The passed pawn is one step from promoting.', {}, 'good')
    if (played.captured && pawnsOnFile(after, played.to[0], me) >= 2) add('The capture leaves doubled pawns on the {file}-file.', { file: played.to[0] }, 'warn')
  }
  if (played.captured && played.captured !== 'p') {
    const theirFile = played.to[0]
    if (played.piece !== 'p' && pawnsOnFile(after, theirFile, them) >= 2 && pawnsOnFile(before, theirFile, them) < 2) add('The opponent will have doubled pawns if they recapture with a pawn.', {}, 'info')
  }
  // Lines opened for the other long-range pieces.
  if (played.piece === 'p' && opening) {
    const freed = pieces(before, me).filter(item => ['b', 'q'].includes(item.type) && item.square !== played.from)
      .map(item => ({ ...item, gain: mobility(after, item.square) - mobility(before, item.square) })).filter(item => item.gain >= 3).sort((a, b) => b.gain - a.gain)
    if (freed.length) add('Opens a line for the {piece} on {square}.', { piece: piece(freed[0].type), square: freed[0].square })
  }
  if (!after.isGameOver()) {
    const theirMovesBefore = asTurn(fen, them)?.moves({ verbose: true }) || []
    const denied = [...new Set(theirMovesBefore.filter(item => item.piece !== 'p' && !item.captured && after.attackers(item.to, me).includes(played.to) &&
      !before.attackers(item.to, me).length).map(item => item.to))]
    if (denied.length && played.piece === 'p') add(denied.length === 1 ? 'Takes the {squares} square away from the opponent’s pieces.' : 'Takes the squares {squares} away from the opponent’s pieces.', { squares: denied.slice(0, 3).join(', ') })
  }
  if (!out.length || out.every(item => item.tone === 'info')) {
    const was = played.piece === 'k' || played.piece === 'p' ? 0 : mobility(before, played.from)
    const now = played.piece === 'k' || played.piece === 'p' ? 0 : mobility(after, played.to)
    if (now > was + 1) add('A quiet move that activates the {piece}: it now reaches {now} squares instead of {was}.', { piece: piece(played.piece), now, was })
    else if (played.piece === 'p' && !out.length) add('A quiet pawn move that prepares the next steps without changing the material balance.')
    else if (!out.length) add('A quiet move: no captures or direct threats, it repositions the {piece}.', { piece: piece(played.piece) })
  }
  return out
}

// How a score (centipawns or mate, from White’s side) reads in words.
export function evaluation(score) {
  if (!score) return null
  if (score.type === 'mate') return point(score.value > 0 ? 'White can force mate in {n}.' : 'Black can force mate in {n}.', { n: Math.abs(score.value) }, 'info')
  const cp = score.value
  const pawns = (Math.abs(cp) / 100).toFixed(1)
  if (Math.abs(cp) < 40) return point('The position is about equal ({score}).', { score: (cp >= 0 ? '+' : '−') + pawns })
  const level = Math.abs(cp) < 120 ? 0 : Math.abs(cp) < 300 ? 1 : 2
  const text = cp > 0 ? ['White is slightly better ({score}).', 'White is clearly better ({score}).', 'White is winning ({score}).'][level]
    : ['Black is slightly better ({score}).', 'Black is clearly better ({score}).', 'Black is winning ({score}).'][level]
  return point(text, { score: (cp >= 0 ? '+' : '−') + pawns })
}

// Points call the side that didn't move "the opponent". When that side is the reader, these sentences say "you" instead.
const toReader = {
  'Stalemate: the opponent has no legal move and is not in check, so the game is a draw.': 'Stalemate: you have no legal move and are not in check, so the game is a draw.',
  'Takes the {captured} on {square}. The {piece} can be taken back, but that would cost the opponent more.': 'Takes the {captured} on {square}. You can take the {piece} back, but that would cost you more.',
  'Takes the {captured} on {square}. After the recapture you still come out ahead.': 'Takes the {captured} on {square}, and comes out ahead even after you recapture.',
  'Gives check, and the opponent has only one legal reply.': 'Gives check, and you have only one legal reply.',
  'Gives check, and the opponent has only two legal replies.': 'Gives check, and you have only two legal replies.',
  'Gives check, so the opponent must answer it first.': 'Gives check, so you must answer it first.',
  'The queen comes out early. The opponent can gain time by developing pieces that attack it.': 'The queen comes out early. You can gain time by developing pieces that attack it.',
  'Puts the rook on the half-open {file}-file, pressing against the opponent’s pawn.': 'Puts the rook on the half-open {file}-file, pressing against your pawn.',
  'The opponent will have doubled pawns if they recapture with a pawn.': 'You will have doubled pawns if you recapture with a pawn.',
  'Takes the {squares} square away from the opponent’s pieces.': 'Takes the {squares} square away from your pieces.',
  'Takes the squares {squares} away from the opponent’s pieces.': 'Takes the squares {squares} away from your pieces.'
}
export const fromOtherSide = points => points.map(item => toReader[item.text] ? { ...item, text: toReader[item.text] } : item)

export function playUci(fen, uci) {
  try { return toMove(new Chess(fen), uci) } catch { return null }
}

// The most useful points of a move, for a short summary of an alternative or a reply.
export function headline(fen, move, limit = 2) {
  const points = explainMove(fen, move)
  const order = { good: 0, bad: 1, warn: 2, info: 3 }
  return points.sort((a, b) => order[a.tone] - order[b.tone]).slice(0, limit)
}

// Sections for one move in a reviewed game. `info` is the report entry; `scores` are before/after (White’s view);
// `mine` tells whether the reader or their opponent made the move.
export function reviewSections(fen, move, info, scores = {}, mine = true) {
  const own = points => mine ? points : fromOtherSide(points)
  const answer = points => mine ? fromOtherSide(points) : points
  const sections = []
  const sound = info && ['brilliant', 'best', 'excellent', 'great'].includes(info.cls)
  const what = own(explainMove(fen, move, { sound }))
  if (what.length) sections.push({ title: 'What the move does', points: what })
  const engine = []
  const evaluationAfter = evaluation(scores.after)
  if (evaluationAfter) engine.push(evaluationAfter)
  const played = typeof move === 'string' ? playUci(fen, move) || new Chess(fen).move(move) : move
  if (info?.best && info.best.uci !== played?.lan) {
    const bestMove = playUci(fen, info.best.uci)
    if (bestMove) {
      engine.push(point('Stockfish preferred {move}.', { move: bestMove.san }, 'info'))
      for (const item of own(headline(fen, info.best.uci))) engine.push({ ...item, sub: true })
      const line = sanLine(fen, info.bestPv || [], 5)
      if (line.length > 1) engine.push(point('Best line: {line}', { line: line.join(' ') }, 'info'))
    }
  }
  if (played && info?.replyPv?.length > 1) {
    const reply = playUci(played.after, info.replyPv[1])
    if (reply) {
      engine.push(point(mine ? 'The opponent’s best answer is {move}.' : 'Your best answer is {move}.', { move: reply.san }, 'info'))
      for (const item of answer(headline(played.after, info.replyPv[1]))) engine.push({ ...item, sub: true })
    }
  }
  if (engine.length) sections.push({ title: 'How Stockfish sees it', points: engine })
  return sections
}

export function sanLine(fen, pv, limit = 6) {
  const chess = new Chess(fen)
  const out = []
  for (const uci of pv.slice(0, limit)) {
    try { out.push(toMove(chess, uci).san) } catch { break }
  }
  return out
}
