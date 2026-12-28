import { Chess } from 'chess.js'
import { Engine, EnginePool } from './engine.mjs'
import { greatCandidate, isGreat, playLine, reviewMoves, sacrificedPiece, winPercent } from './review.mjs'
import { phaseOf } from '../src/game-report.mjs'

const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' }

// Search budgets per analysis depth, in positions Stockfish examines:
// scan: every position; recheck: your doubtful moves and sacrifices; turning: candidate turning points;
// great: the two best moves, wherever the best one was played.
export const depthBudgets = {
  fast: { scan: 12000, recheck: 150000, turning: 50000, played: 20000, great: 24000 },
  normal: { scan: 30000, recheck: 500000, turning: 90000, played: 30000, great: 50000 },
  deep: { scan: 120000, recheck: 1500000, turning: 300000, played: 120000, great: 200000 }
}

function centipawns(score) {
  if (score.type === 'mate') return (score.value > 0 ? 1 : -1) * (10000 - Math.min(999, Math.abs(score.value)))
  return score.value
}

function fromColor(score, color) {
  if (color === 'w') return score
  return { ...score, value: -score.value }
}

function loss(before, after) {
  // Damp changes when a position was already overwhelmingly won or lost.
  const chance = score => Math.tanh(centipawns(score) / 410)
  return (chance(before) - chance(after)) / 2
}

function positionDetails(fen, pv, color) {
  const chess = new Chess(fen)
  const line = []
  let material = 0
  for (const uci of pv.slice(0, 5)) {
    const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    const sign = move.color === color ? 1 : -1
    material += sign * ((values[move.captured] || 0) + (move.promotion ? values[move.promotion] - 1 : 0))
    line.push({ san: move.san, material, captured: move.captured })
  }
  return line
}

function remainingClocks(game) {
  const clocks = new Map()
  for (const { fen, comment } of game.getComments()) {
    const match = comment.match(/\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/)
    if (match) clocks.set(fen, Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]))
  }
  return clocks
}

function describe(move, phase, best, played) {
  const bestLine = positionDetails(move.before, best.pv, move.color)
  const playedLine = positionDetails(move.before, played.pv, move.color)
  const alternative = bestLine.map(item => item.san)
  const consequence = playedLine.map(item => item.san)
  const reply = playedLine[1]
  const materialAfterReply = (playedLine[2] || reply)?.material
  const materialAfterNextReply = (playedLine[4] || playedLine[2] || reply)?.material
  let theme = phase === 'Endgame' ? 'Endgame decisions' : phase === 'Opening' ? 'Opening decisions' : 'Critical decisions'
  let takeaway = 'Compare the first opponent reply in each line, then replay the difference on the board.'
  if (best.type === 'mate' && best.value > 0 && (played.type !== 'mate' || played.value <= 0)) {
    theme = 'Missed mate'
    takeaway = best.value === 1 ? 'Look for a check that ends the game immediately.' : 'Look for forcing checks that limit the king’s replies.'
  } else if (played.type === 'mate' && played.value <= 0 && (best.type !== 'mate' || best.value > 0)) {
    theme = 'Mate threats'
    takeaway = 'Before committing, check every forcing reply near your king.'
  } else if (reply?.captured && materialAfterReply <= -2 && materialAfterNextReply <= -2) {
    theme = 'Material loss'
    takeaway = 'Check what your opponent can capture after your move and whether you get enough material back.'
  }
  const explanation = reply
    ? 'After ' + move.san + ', Stockfish replies ' + reply.san +
      (theme === 'Material loss' ? ', taking a ' + names[reply.captured] : '') + '.'
    : move.san + ' ends the line immediately.'
  return { theme, takeaway, explanation, alternative, consequence, bestMove: alternative[0] }
}

export async function analyzeGame(pgn, color, onProgress = () => {}, depth = 'normal', engineCount) {
  const budget = depthBudgets[depth] || depthBudgets.normal
  if (!['w', 'b'].includes(color) || typeof pgn !== 'string' || pgn.length > 180000) {
    throw new Error('This game could not be analyzed.')
  }
  const game = new Chess()
  game.loadPgn(pgn)
  const history = game.history({ verbose: true })
  if (!history.length || !['1-0', '0-1', '1/2-1/2'].includes(game.getHeaders().Result)) {
    throw new Error('Analysis requires a finished game.')
  }
  const fen = history[0].before
  const position = new Chess(fen)
  const moves = history.map(move => move.lan)
  const clocks = remainingClocks(game)
  const context = ply => ({ fen, moves: moves.slice(0, ply) })
  const pool = new EnginePool(engineCount)
  const inStage = (stage, items, task) => pool.map(items, task, done => onProgress({ done, total: items.length, stage }))
  try {
    await pool.ready()
    const phases = []
    const known = []
    for (let ply = 0; ply <= moves.length; ply += 1) {
      phases.push(phaseOf(position, ply))
      if (position.isCheckmate()) known[ply] = { type: 'mate', value: -1, pv: [] }
      else if (position.isDraw()) known[ply] = { type: 'cp', value: 0, pv: [] }
      if (ply < moves.length) position.move(history[ply].san)
    }
    // Neighbouring positions stay together: what the engine learns in one helps with the next.
    const stretches = []
    for (let ply = 0; ply <= moves.length; ply += 8) stretches.push(phases.slice(ply, ply + 8).map((_, index) => ply + index))
    const raws = (await inStage('Scanning positions', stretches, async (engine, plies) => {
      const found = []
      for (const ply of plies) {
        const score = known[ply] || (await engine.search(context(ply), { nodes: budget.scan }))[0]
        if (!score) throw new Error('Stockfish did not return an evaluation.')
        found.push(score)
      }
      return found
    })).flat()
    const turnAt = ply => ply < history.length ? history[ply].color : (history.at(-1).color === 'w' ? 'b' : 'w')
    const scores = raws.map((score, ply) => fromColor(score, turnAt(ply)))

    // A quick scan misjudges quiet moves and sacrifices whose point lies deeper. Look again, much
    // deeper, at your moves that the scan calls less than best or that give material away.
    const recheck = history.map((move, ply) => ({ move, ply })).filter(({ move, ply }) => {
      if (move.color !== color || !raws[ply].pv.length || !raws[ply + 1].pv.length) return false
      const drop = winPercent(raws[ply]) - winPercent({ ...raws[ply + 1], value: -raws[ply + 1].value })
      return (drop > 0.6 && drop < 15) || (drop <= 0.6 && sacrificedPiece(move))
    })
    await inStage('Checking key moves', recheck, async (engine, { ply }) => {
      for (const at of [ply, ply + 1]) {
        const [score] = await engine.search(context(at), { nodes: budget.recheck })
        if (!score) continue
        raws[at] = score
        scores[at] = fromColor(score, turnAt(at))
      }
    })

    const candidates = history.map((move, ply) => ({
      move, ply, impact: loss(fromColor(scores[ply], color), fromColor(scores[ply + 1], color))
    })).filter(({ move, impact }) => move.color === color && impact >= 0.065)
      .sort((first, second) => second.impact - first.impact).slice(0, 12)

    const moments = (await inStage('Checking turning points', candidates, async (engine, { move, ply }) => {
      const [best, ...others] = await engine.search(context(ply), { count: 3, nodes: budget.turning })
      if (!best || best.pv[0] === move.lan) return null
      const [actual] = await engine.search(context(ply), { nodes: budget.played, restrict: move.lan })
      if (!actual) return null
      const impact = loss(best, actual)
      if (impact < 0.08 || centipawns(best) - centipawns(actual) < 65) return null

      const acceptable = [best, ...others].filter(line => loss(best, line) <= 0.035 &&
        centipawns(best) - centipawns(line) <= 60)
      return {
        ...describe(move, phases[ply], best, actual),
        ply, moveNumber: Number(move.before.split(' ')[5]), fen: move.before,
        played: move.san, phase: phases[ply], impact,
        clockLeft: clocks.get(move.after) ?? null,
        bestScore: { type: best.type, value: best.value }, actualScore: { type: actual.type, value: actual.value },
        accepted: acceptable.map(line => line.pv[0]), bestPv: best.pv.slice(0, 5), actualPv: actual.pv.slice(0, 5)
      }
    })).filter(Boolean)
    const topMoments = moments.sort((first, second) => second.impact - first.impact).slice(0, 5)

    // A best move is great when nothing else would have done. That needs the second-best move too.
    const great = new Set()
    const onlyMoves = history.map((move, ply) => ({ move, ply }))
      .filter(({ move, ply }) => raws[ply].pv.length && greatCandidate(move, history[ply - 1], raws[ply]))
    await inStage('Looking for great moves', onlyMoves, async (engine, { move, ply }) => {
      const [best, second] = await engine.search(context(ply), { count: 2, nodes: budget.great })
      if (best?.pv[0] === move.lan && isGreat(best, second)) great.add(ply)
    })
    const { moves: review, accuracy } = reviewMoves(history, raws, great)

    // Every other mistake you made also becomes a practice position.
    const covered = new Set(topMoments.map(moment => moment.ply))
    const drills = []
    for (const item of review) {
      if (item.color !== color || covered.has(item.ply) || !item.best || !['mistake', 'blunder', 'miss'].includes(item.cls)) continue
      const move = history[item.ply]
      const best = raws[item.ply]
      const next = raws[item.ply + 1]
      const actual = { type: next.type, value: -next.value, pv: [move.lan, ...next.pv] }
      drills.push({
        ...describe(move, phases[item.ply], best, actual),
        ply: item.ply, moveNumber: Number(move.before.split(' ')[5]), fen: move.before,
        played: move.san, phase: phases[item.ply], impact: loss(best, actual),
        clockLeft: clocks.get(move.after) ?? null,
        bestScore: { type: best.type, value: best.value }, actualScore: { type: actual.type, value: actual.value },
        accepted: [best.pv[0]], bestPv: best.pv.slice(0, 5), actualPv: actual.pv.slice(0, 5)
      })
    }
    return {
      version: 4,
      depth: depthBudgets[depth] ? depth : 'normal',
      moves: review,
      accuracy,
      drills,
      moments: topMoments,
      scores: scores.map(score => ({ type: score.type, value: score.value })),
      analyzedAt: Date.now()
    }
  } finally {
    pool.close()
  }
}

// Live check during practice: is `uci` about as strong as Stockfish's choice in `fen`?
let practiceEngine = null
let practiceQueue = Promise.resolve()

function queuePractice(run) {
  const result = practiceQueue.then(run, run)
  practiceQueue = result.catch(() => {})
  return result
}

async function practiceSearch(fen, options) {
  if (!practiceEngine || practiceEngine.failure) {
    practiceEngine?.close()
    practiceEngine = new Engine()
    await practiceEngine.ready()
  }
  const lines = await practiceEngine.search({ fen, moves: [] }, options)
  if (!lines[0]?.pv.length) throw new Error('Stockfish did not return an evaluation.')
  return options.count ? lines : lines[0]
}

async function gradeMove(move) {
  if (move.san.endsWith('#')) return { good: true, best: move.lan }
  const best = await practiceSearch(move.before, { nodes: 70000 })
  if (best.pv[0] === move.lan) return { good: true, best: best.pv[0] }
  const played = await practiceSearch(move.before, { nodes: 35000, restrict: move.lan })
  const good = loss(best, played) <= 0.035 && centipawns(best) - centipawns(played) <= 60
  // The opponent's best answer to the tried move, so the app can explain what goes wrong.
  const drop = winPercent(best) - winPercent(played)
  const quality = drop >= 20 ? 'Blunder' : drop >= 10 ? 'Mistake' : 'Inaccuracy'
  return { good, quality, best: best.pv[0], reply: played.pv[1] || null }
}

export function evaluateMove(fen, uci) {
  return queuePractice(() => gradeMove(new Chess(fen).move(uci)))
}

export function analyzePosition(fen, uci) {
  return queuePractice(async () => {
    const chess = new Chess(fen)
    const move = uci ? chess.move(uci) : null
    const line = chess.isCheckmate() ? { type: 'mate', value: -1, pv: [] }
      : chess.isDraw() ? { type: 'cp', value: 0, pv: [] }
        : await practiceSearch(chess.fen(), { nodes: 70000 })
    const score = fromColor({ type: line.type, value: line.value }, chess.turn())
    const continuation = positionDetails(chess.fen(), line.pv, chess.turn()).map(item => item.san)
    const grade = move && await gradeMove(move)
    return { score, continuation, grade }
  })
}

// Stockfish's top moves in a position, scored from White's side, for the Engine panel.
export function engineLines(fen, count = 3) {
  return queuePractice(async () => {
    const chess = new Chess(fen)
    if (chess.isGameOver()) return { lines: [], depth: 0 }
    const found = await practiceSearch(fen, { nodes: 220000, count })
    return {
      depth: found[0].depth,
      lines: found.map(line => ({
        score: fromColor({ type: line.type, value: line.value }, chess.turn()),
        moves: line.pv.slice(0, 10), san: playLine(fen, line.pv, 10).map(move => move.san)
      }))
    }
  })
}

export function closePracticeEngine() {
  practiceEngine?.close()
  practiceEngine = null
}
