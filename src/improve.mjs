// Training bundles from 100 to 2200, the level they are recommended by, and progress through them.
import { levelThresholds, modes, onboardingOptions } from './coach.mjs'
import { middlegames } from './middlegames.mjs'
import { readSettings } from './settings.mjs'
import { firstBlackOpening, starterLessons } from './starter.mjs'
import { endgames, lessons as openings } from './study-data.mjs'
import { puzzleTracks, themes } from './puzzle-data.mjs'

export const sections = {
  basics: { label: 'The basics', icon: 'play' }, tactics: { label: 'Tactics', icon: 'puzzles' }, openings: { label: 'Openings', icon: 'openings' },
  middlegame: { label: 'Middlegame', icon: 'practice' }, endgames: { label: 'Endgames', icon: 'endgames' }, test: { label: 'Final test', icon: 'improve' }
}
export const lessonsById = Object.fromEntries([...starterLessons, ...openings, firstBlackOpening, ...middlegames, ...endgames].map(lesson => [lesson.id, lesson]))

const lesson = id => ({ kind: 'lesson', id, name: lessonsById[id].name })
const learn = (id, name, ...ids) => ({ kind: 'learn', id, name, lessons: ids.map(name => 'learn-' + name) })
const puzzles = (tag, count, name = themes[tag].label) => ({ kind: 'puzzles', id: tag, name, tag, count })
export const testSize = 10
export const testPass = 7

// Puzzle ratings run about 250 points above game ratings, as in puzzleTarget (coach.mjs), so each range sits above its bundle.
function bundle(from, to, name, text, habits, [min, max], parts) {
  const id = String(from)
  const steps = Object.entries({ ...parts, test: [{ kind: 'test', id: 'test', name: 'Final test', count: testSize }] })
    .flatMap(([section, items]) => items.map(step => ({ ...step, section, min, max, id: step.kind === 'lesson' ? step.id : id + ':' + step.id })))
  return { id, from, to, name, text, habits, steps }
}

export const bundles = [
  bundle(100, 400, 'First steps', 'Learn the rules on the board, stop giving pieces away and finish games with checkmate.', [
    'Before every move, check whether your piece can be taken on its new square.',
    'After every move your opponent makes, ask what it attacks.',
    'Play games of 10 minutes or longer, so you have time to look.'
  ], [400, 750], {
    basics: [learn('pieces', 'How the pieces move', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'),
      learn('mate', 'Captures, check and checkmate', 'captures', 'check', 'mate', 'stalemate'),
      learn('special', 'Special moves', 'castling', 'en-passant', 'promotion'), learn('safe', 'Safe pieces and first moves', 'hanging', 'opening')],
    tactics: [puzzles('mateIn1', 15), puzzles('hangingPiece', 10), puzzles('fork', 10), puzzles('mateIn2', 8)],
    openings: [lesson('italian'), lesson('first-black'), puzzles('opening', 8, 'Opening puzzles')],
    middlegame: [lesson('four-move-mate'), lesson('finish-development'), puzzles('middlegame', 10, 'Middlegame puzzles')],
    endgames: [lesson('ladder-mate'), lesson('queen-mate'), lesson('rook-mate'), puzzles('endgame', 8, 'Endgame puzzles')]
  }),
  bundle(400, 700, 'Stop losing pieces', 'See forks and pins before they happen, and win the game once you are a piece ahead.', [
    'Look at every check and capture, yours and theirs, before you choose a move.',
    'Castle within your first ten moves.',
    'When you are ahead, trade pieces, not pawns.'
  ], [750, 1050], {
    tactics: [puzzles('fork', 12), puzzles('pin', 12), puzzles('discoveredAttack', 10), puzzles('mateIn2', 10)],
    openings: [lesson('london'), lesson('scandinavian'), puzzles('opening', 10, 'Opening puzzles')],
    middlegame: [lesson('pinned-piece'), lesson('trade-ahead'), puzzles('middlegame', 10, 'Middlegame puzzles')],
    endgames: [lesson('underpromotion'), lesson('square-rule'), puzzles('endgame', 10, 'Endgame puzzles')]
  }),
  bundle(700, 1000, 'See tactics first', 'Find two-move tactics, use open files and win simple pawn endings.', [
    'When a piece is undefended, look for a move that attacks two things at once.',
    'Put a rook on every file that opens.',
    'After a loss, find the first move that lost material.'
  ], [950, 1250], {
    tactics: [puzzles('backRankMate', 12), puzzles('skewer', 10), puzzles('deflection', 12), puzzles('sacrifice', 12)],
    openings: [lesson('scotch'), lesson('caro'), puzzles('opening', 10, 'Opening puzzles')],
    middlegame: [lesson('open-file'), lesson('legal-mate'), puzzles('kingsideAttack', 12)],
    endgames: [lesson('opposition'), lesson('key-squares'), lesson('outside-passer'), puzzles('rookEndgame', 10)]
  }),
  bundle(1000, 1300, 'Play with a plan', 'Remove defenders, attack the castled king and put your pieces on strong squares.', [
    'In a quiet position, improve the piece that is doing the least.',
    'Count attackers and defenders before you sacrifice.',
    'Trade into a pawn ending only after you have counted the king moves.'
  ], [1200, 1500], {
    tactics: [puzzles('capturingDefender', 12), puzzles('trappedPiece', 10), puzzles('attraction', 12), puzzles('mateIn3', 12)],
    openings: [lesson('queens-gambit'), lesson('french'), lesson('slav'), puzzles('opening', 10, 'Opening puzzles')],
    middlegame: [lesson('greek-gift'), lesson('knight-outpost'), puzzles('defensiveMove', 12)],
    endgames: [lesson('breakthrough'), lesson('queen-vs-pawn'), lesson('lucena'), puzzles('pawnEndgame', 8), puzzles('rookEndgame', 10)]
  }),
  bundle(1300, 1600, 'Calculate further', 'Look past the first capture and learn which plans a pawn structure asks for.', [
    'Pick two candidate moves before you calculate either of them.',
    'Before you recapture, look for a stronger in-between move.',
    'Look at the pawns when you decide which pieces to trade.'
  ], [1450, 1750], {
    tactics: [puzzles('sacrifice', 12), puzzles('intermezzo', 12), puzzles('clearance', 12), puzzles('xRayAttack', 10)],
    openings: [lesson('ruy-lopez'), lesson('kings-indian'), puzzles('opening', 12, 'Opening puzzles')],
    middlegame: [lesson('isolated-pawn'), lesson('bad-bishop'), puzzles('kingsideAttack', 12)],
    endgames: [lesson('philidor'), lesson('wrong-bishop'), lesson('triangulation'), puzzles('pawnEndgame', 12), puzzles('bishopEndgame', 10)]
  }),
  bundle(1600, 1900, 'Find the quiet move', 'Strong moves without a check or capture, tougher defense, and endings decided by one tempo.', [
    'Ask what your opponent wants to do next, and whether you should stop it.',
    'In a worse position, choose the move that is hardest to answer.',
    'Keep one opening against 1.e4 and one against 1.d4, and review every game you play in them.'
  ], [1700, 2050], {
    tactics: [puzzles('quietMove', 15), puzzles('interference', 12), puzzles('exposedKing', 12), puzzles('veryLong', 12, 'Long calculation')],
    openings: [lesson('english'), lesson('sicilian'), puzzles('opening', 12, 'Opening puzzles')],
    middlegame: [lesson('minority-attack'), lesson('pawn-storm'), puzzles('defensiveMove', 15)],
    endgames: [lesson('reti'), lesson('saavedra'), puzzles('rookEndgame', 12), puzzles('zugzwang', 10)]
  }),
  bundle(1900, 2200, 'Expert technique', 'Long calculation, exchange sacrifices and the endings you have to know by heart.', [
    'Write down the line you calculated before you check it with Stockfish.',
    'Study the endings that come from your own openings.',
    'Play long games and analyze them yourself before you open the engine.'
  ], [2000, 2700], {
    tactics: [puzzles('veryLong', 15, 'Long calculation'), puzzles('sacrifice', 15), puzzles('quietMove', 15), puzzles('clearance', 12)],
    openings: [lesson('catalan'), lesson('nimzo-indian'), lesson('grunfeld'), puzzles('opening', 12, 'Opening puzzles')],
    middlegame: [lesson('exchange-sacrifice'), lesson('passed-pawn'), puzzles('defensiveMove', 15)],
    endgames: [lesson('vancura'), lesson('c-pawn-draw'), puzzles('rookEndgame', 15), puzzles('pawnEndgame', 15)]
  })
]
export const bundleById = id => bundles.find(bundle => bundle.id === id)

// Lichess ratings run higher, so they are read on the Chess.com scale: ChessGoals' survey of players with both accounts (July 2026,
// give or take about 100 points). It starts at 500; below that, each scale runs down to its own lowest rating, 100 and 400.
const chesscomScale = [100, 500, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400, 2700, 3000]
const lichessScale = {
  blitz: [400, 1090, 1290, 1425, 1555, 1685, 1820, 1950, 2080, 2210, 2340, 2540, 2745],
  bullet: [400, 1060, 1240, 1375, 1515, 1660, 1815, 1970, 2135, 2300, 2465, 2715, 2970],
  rapid: [400, 1290, 1490, 1615, 1740, 1850, 1960, 2065, 2165, 2260, 2355, 2490, 2615],
  classical: [400, 1505, 1610, 1690, 1770, 1860, 1945, 2035, 2120, 2205, 2280, 2385, 2465]
}
export function fromLichess(rating, speed) {
  const scale = lichessScale[speed] || lichessScale.classical
  if (rating <= scale[0]) return chesscomScale[0]
  const top = scale.findIndex(value => rating <= value)
  if (top < 0) return chesscomScale.at(-1)
  const share = (rating - scale[top - 1]) / (scale[top] - scale[top - 1])
  return Math.round(chesscomScale[top - 1] + share * (chesscomScale[top] - chesscomScale[top - 1]))
}

const year = 365 * 86400
const played = record => ['win', 'draw', 'loss'].reduce((total, key) => total + (record?.[key] || 0), 0)

// Each site counts with the time control you play most there, and more games weigh more. Provisional Lichess ratings and
// ratings untouched for a year longer than your newest one are left out. Without any rating, the level you picked is used.
export function playerLevel(study = {}) {
  const settings = readSettings(study.settings)
  const { account, lichess } = study
  const ratings = [
    ...modes.map(mode => {
      const stats = account?.publicStats?.ratingsByMode?.['chess_' + mode]
      const rating = stats?.current ?? account?.ratings?.[mode]
      return { site: 'chesscom', mode, rating, level: rating, games: played(stats?.record), at: stats?.lastPlayed ?? null }
    }),
    ...['rapid', 'classical', 'blitz', 'bullet', 'correspondence'].map(mode => {
      const stats = lichess?.profile?.publicStats?.ratingsByMode?.['chess_' + mode]
      const rating = stats?.provisional ? null : stats?.current
      return { site: 'lichess', mode, rating, level: rating && fromLichess(rating, mode), games: played(stats?.record), at: lichess?.profile?.lastOnline ?? null }
    })
  ].filter(item => Number.isFinite(item.rating))
  const newest = Math.max(0, ...ratings.map(item => item.at || 0))
  const current = ratings.filter(item => item.at == null || newest - item.at <= year)
  const chosen = settings.training.timeControl
  const same = item => item.mode === chosen || (item.mode === 'classical' && chosen === 'rapid') || (item.mode === 'correspondence' && chosen === 'daily')
  const sources = ['chesscom', 'lichess'].map(site => current.filter(item => item.site === site)
    .sort((a, b) => Number(same(b)) - Number(same(a)) || b.games - a.games)[0]).filter(Boolean)
  if (sources.length) {
    const weight = item => Math.max(10, Math.min(100, item.games))
    const total = sources.reduce((sum, item) => sum + weight(item), 0)
    return { rating: Math.round(sources.reduce((sum, item) => sum + item.level * weight(item), 0) / total), sources }
  }
  const picked = levelThresholds.find(item => item.id === settings.training.level)?.estimate
    ?? onboardingOptions.find(option => option.id === study.onboarding)?.rating
  return picked == null ? null : { rating: picked, sources: [] }
}

export function readImprove(saved) {
  const steps = saved?.steps && typeof saved.steps === 'object' ? saved.steps : {}
  return { last: bundleById(saved?.last)?.id ?? null, steps }
}

// Joins the progress of two profiles step by step.
export function joinImprove(first, second) {
  const [a, b] = [readImprove(first), readImprove(second)]
  const steps = { ...b.steps, ...a.steps }
  for (const id of Object.keys(steps).filter(id => a.steps[id] && b.steps[id])) {
    const [one, two] = [a.steps[id], b.steps[id]]
    steps[id] = one.solved || two.solved ? { solved: [...new Set([...one.solved || [], ...two.solved || []])] }
      : { best: Math.max(one.best || 0, two.best || 0), passed: !!(one.passed || two.passed) }
  }
  return { last: a.last || b.last, steps }
}

export function stepProgress(step, completed = {}, improve) {
  const saved = improve?.steps?.[step.id]
  const [count, total] = step.kind === 'lesson' ? [completed[step.id] ? 1 : 0, 1]
    : step.kind === 'learn' ? [step.lessons.filter(id => completed[id]).length, step.lessons.length]
    : step.kind === 'test' ? [saved?.passed ? 1 : 0, 1] : [Math.min(saved?.solved?.length || 0, step.count), step.count]
  return { count, total, done: count >= total }
}

export function bundleProgress(bundle, completed, improve) {
  const states = bundle.steps.map(step => stepProgress(step, completed, improve))
  const done = states.filter(state => state.done).length
  return { done, total: states.length, share: states.reduce((sum, state) => sum + state.count / state.total, 0) / states.length, complete: done === states.length }
}

// Finish what was started, then the basics, then the section that is furthest behind. The final test comes last.
export function nextStep(bundle, completed, improve) {
  const state = step => stepProgress(step, completed, improve)
  const open = bundle.steps.filter(step => !state(step).done)
  const training = open.filter(step => step.kind !== 'test')
  if (!training.length) return open[0] ?? null
  const started = training.find(step => state(step).count > 0)
  if (started || training[0].section === 'basics') return started || training[0]
  const share = section => {
    const steps = bundle.steps.filter(step => step.section === section)
    return steps.filter(step => state(step).done).length / steps.length
  }
  return training.reduce((best, step) => share(step.section) < share(best.section) ? step : best)
}

// The bundle for your level, or the next one you have not finished. Without a level, the last bundle you worked on.
export function currentBundle(level, completed, improve) {
  if (!level) return { bundle: bundleById(improve?.last) ?? null, recommended: false }
  const start = Math.max(0, bundles.findLastIndex(bundle => level.rating >= bundle.from))
  return { bundle: bundles.slice(start).find(bundle => !bundleProgress(bundle, completed, improve).complete) ?? bundles.at(-1), recommended: true }
}

const bundleOf = step => step.id.split(':')[0]
export function recordStepPuzzle(improve, step, puzzleId) {
  const saved = readImprove(improve)
  const solved = saved.steps[step.id]?.solved || []
  if (solved.includes(puzzleId)) return saved
  return { last: bundleOf(step), steps: { ...saved.steps, [step.id]: { solved: [...solved, puzzleId] } } }
}
export function recordTest(improve, step, score) {
  const saved = readImprove(improve)
  const before = saved.steps[step.id]
  return { last: bundleOf(step), steps: { ...saved.steps, [step.id]: { best: Math.max(score, before?.best || 0), passed: before?.passed || score >= testPass } } }
}

export function seenPuzzles(record) {
  return Object.assign({}, ...Object.keys(puzzleTracks).map(track => record?.tracks?.[track]?.log))
}

const testPhases = ['middlegame', 'endgame', 'opening']
export function stepPool(all, step, position = 0) {
  const tag = step.kind === 'test' ? testPhases[position % testPhases.length] : step.tag
  // The test uses the harder part of the bundle's range.
  const min = step.kind === 'test' ? step.min + (step.max - step.min) * 0.4 : step.min
  return all.filter(puzzle => puzzle[3] >= min && puzzle[3] <= step.max && puzzle[4].split(' ').includes(tag))
}

// Puzzles get harder as the set fills up. Ones you have never seen come first, then ones you missed.
export function pickStepPuzzle(all, step, { solved = [], seen = {}, exclude = [], position = solved.length, random = Math.random } = {}) {
  const pool = stepPool(all, step, position)
  const left = pool.filter(puzzle => !solved.includes(puzzle[0]) && !exclude.includes(puzzle[0]))
  const fresh = left.filter(puzzle => !seen[puzzle[0]])
  const missed = left.filter(puzzle => seen[puzzle[0]] && !seen[puzzle[0]].ok)
  const source = [fresh, missed, left, pool.filter(puzzle => puzzle[0] !== exclude.at(-1)), pool].find(list => list.length)
  if (!source) return null
  const ratings = source.map(puzzle => puzzle[3])
  const low = Math.min(...ratings)
  const target = low + (Math.max(...ratings) - low) * Math.min(1, position / Math.max(1, step.count - 1))
  const near = [...source].sort((a, b) => Math.abs(a[3] - target) - Math.abs(b[3] - target)).slice(0, 6)
  return near[Math.floor(random() * near.length)]
}
