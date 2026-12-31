import { dailyPuzzleGoal, readSettings } from './settings.mjs'
import { endgames, lessons } from './study-data.mjs'
import { phases, themes } from './puzzle-data.mjs'
import { firstBlackOpening, starterLessons } from './starter.mjs'

export const modes = ['rapid', 'blitz', 'bullet', 'daily']
export const levelThresholds = [
  { id: 'starter', min: 0, estimate: 350 }, { id: 'beginner', min: 600, estimate: 800 },
  { id: 'improver', min: 1000, estimate: 1200 }, { id: 'club', min: 1400, estimate: 1600 },
  { id: 'advanced', min: 1800, estimate: 2000 }, { id: 'expert', min: 2200, estimate: 2300 }
]
export const onboardingOptions = [
  { id: 'never', label: 'Never played', rating: 350 }, { id: 'rules', label: 'I know the rules', rating: 650 },
  { id: '800', label: 'About 800', rating: 800 }, { id: '1200', label: 'About 1200', rating: 1200 },
  { id: '1600', label: '1600+', rating: 1600 }
]

const recentSeconds = 90 * 86400
const lowClock = { bullet: 5, blitz: 20 }
const lessonRanges = { italian: ['C50', 'C59'], 'queens-gambit': ['D30', 'D69'], caro: ['B10', 'B19'], sicilian: ['B20', 'B99'],
  french: ['C00', 'C19'], 'ruy-lopez': ['C60', 'C99'], scotch: ['C44', 'C45'], english: ['A10', 'A39'], slav: ['D10', 'D19'],
  'kings-indian': ['E60', 'E99'], catalan: ['E01', 'E09'], 'nimzo-indian': ['E20', 'E59'], grunfeld: ['D70', 'D99'] }
export const reviewThemes = {
  'Material loss': ['hangingPiece', 'fork', 'trappedPiece', 'pin'],
  'Missed mate': ['mateIn1', 'mateIn2', 'mateIn3', 'backRankMate'], 'Mate threats': ['defensiveMove', 'backRankMate'],
  'Endgame decisions': ['endgame', 'rookEndgame', 'pawnEndgame', 'bishopEndgame', 'knightEndgame', 'queenEndgame'],
  'Opening decisions': ['opening'], 'Critical decisions': ['quietMove', 'defensiveMove', 'intermezzo'],
  'Time trouble': ['oneMove', 'fork', 'hangingPiece', 'mateIn1']
}

// Game and puzzle Elo are different scales. Start 250 points higher, then let placement do the work.
// A current tactics rating supplies 10% of the difference, capped at 75 points. Historical extremes are ignored.
export function puzzleTarget(gameRating, currentTactics) {
  const base = gameRating + 250
  const hint = Number.isFinite(currentTactics) ? Math.max(-75, Math.min(75, (currentTactics - base) * 0.1)) : 0
  return Math.max(400, Math.min(2600, Math.round(base + hint)))
}

export function readOnboarding(value) {
  return onboardingOptions.some(option => option.id === value) ? value : null
}

export function prioritizePractice(drills, attempts, coach, mode, now = Date.now()) {
  const weaknesses = mode ? coach.weaknessByMode[mode] : coach.weaknesses
  const priority = new Map((weaknesses || []).filter(item => item.source === 'games').map(item => [item.theme, item.score]))
  const due = drill => (attempts[drill.id]?.dueAt || 0) <= now
  const relevant = mode ? drills.filter(drill => drill.game.timeClass === mode) : drills
  return [...relevant].sort((a, b) => Number(due(b)) - Number(due(a)) ||
    Number(b.game.timeClass === coach.mainTimeControl) - Number(a.game.timeClass === coach.mainTimeControl) ||
    (priority.get(b.theme) || 0) - (priority.get(a.theme) || 0))
}

function matchLesson(opening, color) {
  const name = opening.name.split(':')[0].toLowerCase()
  return lessons.filter(lesson => lesson.white === (color === 'w')).find(lesson => {
    if (lesson.name.toLowerCase() === name || lesson.eco === opening.eco) return true
    const range = lessonRanges[lesson.id]
    return range && opening.eco >= range[0] && opening.eco <= range[1]
  })?.id ?? null
}

function repertoire(games) {
  return Object.fromEntries(['w', 'b'].map(color => {
    const openings = new Map()
    for (const { opening, outcome } of games.filter(game => game.color === color && game.opening?.name)) {
      const lessonId = matchLesson(opening, color)
      const name = opening.name.split(':')[0]
      const key = lessonId ?? name
      const item = openings.get(key) || { name: lessons.find(lesson => lesson.id === lessonId)?.name || name,
        lessonId, played: 0, Win: 0, Draw: 0, Loss: 0 }
      item.played += 1
      if (['Win', 'Draw', 'Loss'].includes(outcome)) item[outcome] += 1
      openings.set(key, item)
    }
    return [color, [...openings.values()].sort((a, b) => b.played - a.played || a.name.localeCompare(b.name))]
  }))
}

function findWeaknesses(games, reports, puzzleThemes) {
  const checked = games.filter(game => reports[game.id]).sort((a, b) => (b.endTime || 0) - (a.endTime || 0)).slice(0, 25)
  const evidence = new Map()
  for (const game of checked) {
    const report = reports[game.id]
    const reviewed = [...(report.moments || []), ...(report.drills || [])]
    const found = new Set(reviewed.map(moment => moment.theme).filter(theme => Object.hasOwn(reviewThemes, theme)))
    if (lowClock[game.timeClass] && reviewed.some(moment => Number.isFinite(moment.clockLeft) && moment.clockLeft <= lowClock[game.timeClass])) {
      found.add('Time trouble')
    }
    for (const theme of found) evidence.set(theme, (evidence.get(theme) || 0) + 1)
  }
  const gameWeaknesses = [...evidence].map(([theme, count]) => ({
    theme, tags: reviewThemes[theme], source: 'games', count, total: checked.length,
    score: count / checked.length * (0.75 + Math.min(checked.length, 10) / 40)
  }))
  const puzzleWeaknesses = Object.entries(puzzleThemes || {}).filter(([tag, record]) =>
    (Object.hasOwn(themes, tag) || Object.hasOwn(phases, tag)) && record.n >= 5 && record.ok / record.n < .65
  ).map(([tag, record]) => ({ theme: (themes[tag] || phases[tag]).label, tags: [tag], source: 'puzzles',
    count: record.n - record.ok, total: record.n, score: (1 - record.ok / record.n) * .8 }))
  return [...gameWeaknesses, ...puzzleWeaknesses]
    .sort((a, b) => b.score - a.score || b.count - a.count || a.theme.localeCompare(b.theme))
}

export function buildCoachProfile(study = {}, now = Date.now()) {
  const settings = readSettings(study.settings)
  const current = now / 1000
  const games = (study.games || []).filter(game => modes.includes(game.timeClass))
  const reports = study.reports || {}
  const classes = Object.fromEntries(modes.map(mode => [mode, games.filter(game => game.timeClass === mode)]))
  // Chess.com ratings set the level. Lichess fills in where Chess.com has none, except while its rating is provisional.
  const lichessModes = study.lichess?.profile?.publicStats?.ratingsByMode || {}
  const settled = speed => lichessModes['chess_' + speed]?.provisional ? null : lichessModes['chess_' + speed]?.current ?? null
  const lichessRatings = { rapid: settled('rapid') ?? settled('classical'), blitz: settled('blitz'), bullet: settled('bullet'), daily: settled('correspondence') }
  const siteRatings = {}
  const ratings = Object.fromEntries(modes.map(mode => {
    const stats = study.account?.publicStats?.ratingsByMode?.['chess_' + mode]
    const chesscom = stats?.current ?? study.account?.ratings?.[mode] ?? null
    siteRatings[mode] = { chesscom, lichess: lichessRatings[mode] }
    const rating = chesscom ?? lichessRatings[mode]
    const recentGames = classes[mode].filter(game => game.endTime && game.endTime >= current - recentSeconds).length
    const count = ['win', 'draw', 'loss'].reduce((total, outcome) => total + (stats?.record?.[outcome] || 0), 0)
    const lastPlayed = Math.max(stats?.lastPlayed || 0, ...classes[mode].map(game => game.endTime || 0)) || null
    return [mode, { rating, games: Math.max(count, classes[mode].length), recentGames, lastPlayed,
      daysAgo: lastPlayed == null ? null : Math.max(0, Math.floor((current - lastPlayed) / 86400)) }]
  }))
  const activeModes = modes.filter(mode => ratings[mode].games || ratings[mode].rating != null)
  const ranked = [...activeModes].sort((a, b) => ratings[b].recentGames - ratings[a].recentGames ||
    (ratings[a].recentGames ? ratings[b].lastPlayed - ratings[a].lastPlayed : 0) || ratings[b].games - ratings[a].games ||
    (ratings[b].lastPlayed || 0) - (ratings[a].lastPlayed || 0))
  const mainTimeControl = settings.training.timeControl === 'auto' ? ranked[0] ?? 'rapid' : settings.training.timeControl
  const selfRating = onboardingOptions.find(option => option.id === study.onboarding)?.rating ?? 800
  const gameRating = ratings[mainTimeControl].rating ?? selfRating
  const autoLevel = levelThresholds.findLast(item => gameRating >= item.min) ?? levelThresholds[0]
  const override = levelThresholds.find(item => item.id === settings.training.level)
  const level = (override || autoLevel).id
  const tactics = study.account?.publicStats?.puzzles?.current ?? study.lichess?.profile?.publicStats?.puzzles?.current
  const targets = Object.fromEntries(modes.map(mode => [mode, puzzleTarget(override?.estimate ?? ratings[mode].rating ?? gameRating, tactics)]))
  const weaknessByMode = Object.fromEntries(modes.map(mode => [mode,
    findWeaknesses(classes[mode], reports, study.puzzles?.tracks?.[mode]?.themes).map(item => ({ ...item, mode }))]))
  const overall = findWeaknesses(games.filter(game => game.timeClass === mainTimeControl), reports,
    study.puzzles?.tracks?.mix?.themes ?? study.puzzles?.themes).map(item => ({ ...item, mode: mainTimeControl }))
  const otherModes = activeModes.filter(mode => mode !== mainTimeControl).flatMap(mode => weaknessByMode[mode])
  const weaknesses = [...overall, ...(study.puzzles?.tracks?.[mainTimeControl] ? weaknessByMode[mainTimeControl].filter(item => item.source === 'puzzles') : []),
    ...otherModes].sort((a, b) => b.score - a.score || b.count - a.count)
  const openings = repertoire(games)
  const clubOrHigher = levelThresholds.findIndex(item => item.id === level) >= 3
  const foundation = level === 'starter' || level === 'beginner'
  const openingId = clubOrHigher && [...openings.w, ...openings.b].sort((a, b) => b.played - a.played).find(item => item.lessonId)?.lessonId
  const introductory = foundation && [lessons[0], firstBlackOpening].find(lesson => !study.completed?.[lesson.id])
  const opening = lessons.find(lesson => lesson.id === openingId) || introductory || lessons.find(lesson => !study.completed?.[lesson.id]) || lessons[0]
  const endgame = (clubOrHigher && endgames.find(lesson => lesson.category === 'Rook endgames' && !study.completed?.[lesson.id])) ||
    endgames.find(lesson => !study.completed?.[lesson.id]) || endgames[0]
  const track = !foundation && mainTimeControl !== 'daily' && (activeModes.includes(mainTimeControl) || settings.training.timeControl !== 'auto') ? mainTimeControl : 'mix'
  const next = starterLessons.find(lesson => !study.completed?.[lesson.id])
  const recommendations = [
    ...(foundation && next ? [{ kind: 'learn', lessonId: next.id, label: next.name }] : [{ kind: 'practice', mode: mainTimeControl, count: 3 }]),
    { kind: 'puzzles', track, count: dailyPuzzleGoal(settings, level), focus: (weaknessByMode[track]?.[0] || weaknesses[0])?.tags[0] ?? null },
    ...(level === 'starter' && next ? [] : [{ kind: 'opening', lessonId: opening.id, label: opening.name }, { kind: 'endgame', lessonId: endgame.id, label: endgame.name }])
  ]

  return { ratings, siteRatings, activeModes, mainTimeControl, level, gameRating, puzzleTargets: { mix: puzzleTarget(override?.estimate ?? gameRating, tactics), ...targets },
    weaknesses, weaknessByMode, openings, recommendations }
}
