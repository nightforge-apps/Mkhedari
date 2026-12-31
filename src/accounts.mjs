import { sample } from './study-data.mjs'
import { readSettings } from './settings.mjs'
import { readOnboarding } from './coach.mjs'
import { migratePuzzleTracks, puzzleRecord } from './puzzle-data.mjs'
import { joinImprove, readImprove } from './improve.mjs'

export function restoreStudy(saved) {
  const initial = { username: '', games: [], reports: {}, attempts: {}, completed: {}, openingReviews: {}, profiles: {}, lichess: null, lichessProfiles: {} }
  const profiles = Object.fromEntries(Object.entries(saved?.profiles || {}).map(([key, profile]) =>
    [key, { ...profile, puzzles: migratePuzzleTracks(profile?.puzzles), improve: readImprove(profile?.improve), onboarding: readOnboarding(profile?.onboarding), coachProfile: profile?.coachProfile ?? null }]))
  return { ...initial, ...saved, profiles, puzzles: migratePuzzleTracks(saved?.puzzles), improve: readImprove(saved?.improve), settings: readSettings(saved?.settings),
    onboarding: readOnboarding(saved?.onboarding), coachProfile: saved?.coachProfile ?? null }
}

// Each game, report and practice result belongs to the site its game came from.
export const siteNames = { chesscom: 'Chess.com', lichess: 'Lichess' }
// Games against Stockfish in the app belong to no account, so linking or removing one leaves them alone.
const siteOf = id => id.startsWith('https://lichess.org/') ? 'lichess' : id.startsWith('mkhedari:') ? 'mkhedari' : id.startsWith(sample.id) ? 'sample' : 'chesscom'
export const gameSite = game => siteOf(game.id)
const pick = (map, test) => Object.fromEntries(Object.entries(map || {}).filter(([id]) => test(siteOf(id))))
const newestFirst = games => [...games].sort((first, second) => (second.endTime || 0) - (first.endTime || 0))
const siteData = (study, test) => ({
  games: study.games.filter(game => test(gameSite(game))), reports: pick(study.reports, test), attempts: pick(study.attempts, test)
})
const joinData = (first, second) => ({
  games: newestFirst([...(first?.games || []), ...second.games]),
  reports: { ...first?.reports, ...second.reports }, attempts: { ...first?.attempts, ...second.attempts }
})

export function trackAccount(study, username, account) {
  if (study.username === username) return { ...study, account: mergeProfile(study.account, account) }

  const profiles = { ...study.profiles }
  if (study.username) {
    profiles['@' + study.username] = {
      ...siteData(study, site => site === 'chesscom'), account: study.account, syncedAt: study.syncedAt,
      puzzles: study.puzzles, completed: study.completed, openingReviews: study.openingReviews, improve: study.improve, coachProfile: study.coachProfile, onboarding: study.onboarding
    }
  }

  const saved = profiles['@' + username]
  delete profiles['@' + username]
  return {
    ...study, username, profiles, account: mergeProfile(saved?.account, account), syncedAt: saved?.syncedAt,
    ...joinData(saved, siteData(study, site => site !== 'chesscom')),
    // Progress made while no account was linked moves to the account you link next.
    puzzles: migratePuzzleTracks(study.username ? saved?.puzzles : fuller(study.puzzles, saved?.puzzles)),
    completed: study.username ? saved?.completed || {} : { ...saved?.completed, ...study.completed },
    openingReviews: study.username ? saved?.openingReviews || {} : { ...saved?.openingReviews, ...study.openingReviews },
    improve: study.username ? readImprove(saved?.improve) : joinImprove(study.improve, saved?.improve),
    coachProfile: saved?.coachProfile ?? null, onboarding: readOnboarding(study.username ? saved?.onboarding : study.onboarding)
  }
}

// Links a Lichess account or refreshes it. Another Lichess account linked before is remembered with its games.
export function trackLichess(study, { games, ...lichess }) {
  const profiles = { ...study.lichessProfiles }
  const key = name => '@' + name.toLowerCase()
  let next = study
  if (study.lichess && key(study.lichess.name) !== key(lichess.name)) {
    profiles[key(study.lichess.name)] = { lichess: study.lichess, ...siteData(study, site => site === 'lichess') }
    next = { ...study, ...siteData(study, site => site !== 'lichess') }
  }
  const saved = profiles[key(lichess.name)]
  delete profiles[key(lichess.name)]
  return addGames({ ...next, ...(saved && joinData(saved, next)), lichess, lichessProfiles: profiles }, games)
}

const puzzleAttempts = puzzles => puzzles ? puzzleRecord(puzzles).attempts : -1
const fuller = (first, second) => puzzleAttempts(second) > puzzleAttempts(first) ? second : first
const without = (map, key) => Object.fromEntries(Object.entries(map || {}).filter(([name]) => name !== key))

// Unlinking the current account deletes its games, reports and practice results. Puzzles and lessons are your own
// training, so they stay. A previously tracked account is deleted with everything saved for it.
export function removeAccount(study, username) {
  if (study.username !== username) return { ...study, profiles: without(study.profiles, '@' + username) }
  return { ...study, username: '', account: null, syncedAt: undefined, ...siteData(study, site => site !== 'chesscom') }
}

export function removeLichess(study, name) {
  if (study.lichess?.name.toLowerCase() !== name.toLowerCase()) {
    return { ...study, lichessProfiles: without(study.lichessProfiles, '@' + name.toLowerCase()) }
  }
  return { ...study, lichess: null, ...siteData(study, site => site !== 'lichess') }
}

function mergeProfile(saved, profile) {
  if (!profile) return saved ?? null
  return {
    ...profile, avatar: profile.avatar ?? saved?.avatar ?? null,
    ratings: profile.publicStats ? profile.ratings : saved?.ratings ?? profile.ratings,
    publicStats: profile.publicStats ?? saved?.publicStats ?? null
  }
}

export function addGames(study, games) {
  const merged = new Map([...study.games, ...games].map(game => [game.id, game]))
  return { ...study, games: newestFirst(merged.values()) }
}

export function mergeGames(study, games, now = Date.now()) {
  return { ...addGames(study, games), syncedAt: now }
}

// Where the next older games of a site begin, in seconds: before the oldest one here. Chess.com goes by the end of a game, Lichess by its start.
export function oldestGame(games, site) {
  const times = games.filter(game => gameSite(game) === site).map(game => {
    const [, date, time] = site === 'lichess' && game.pgn.match(/\[UTCDate "(\d{4}\.\d\d\.\d\d)"\][^]*?\[UTCTime "(\d\d:\d\d:\d\d)"\]/) || []
    return date ? Date.parse(date.replaceAll('.', '-') + 'T' + time + 'Z') / 1000 : game.endTime
  }).filter(Number.isFinite)
  return times.length ? Math.min(...times) : null
}
