import assert from 'node:assert/strict'
import test from 'node:test'
import { buildCoachProfile, prioritizePractice, puzzleTarget } from '../src/coach.mjs'
import { restoreStudy, trackAccount } from '../src/accounts.mjs'

const now = Date.UTC(2026, 0, 7)
const endTime = now / 1000 - 3600
const mode = (rating, win = 1) => ({ current: rating, lastPlayed: endTime, record: { win, loss: 0, draw: 0 } })

test('low-rated and new players get a starter plan with a configurable goal', () => {
  const study = { account: { publicStats: { ratingsByMode: { chess_rapid: mode(200) } } } }
  const coach = buildCoachProfile(study, now)
  assert.equal(coach.level, 'starter')
  assert.equal(coach.mainTimeControl, 'rapid')
  assert.equal(coach.puzzleTargets.rapid, 450)
  assert.deepEqual(coach.recommendations.map(item => item.kind), ['learn', 'puzzles'])
  assert.equal(coach.recommendations[1].count, 5)
  assert.equal(buildCoachProfile({ ...study, settings: { training: { dailyGoal: 16 } } }, now).recommendations[1].count, 16)
  assert.equal(buildCoachProfile({ onboarding: 'never' }, now).level, 'starter')
  assert.equal(buildCoachProfile({ onboarding: '1200' }, now).level, 'improver')
})

test('coach separates recent play, time trouble, puzzle misses and repertoire by source', () => {
  const games = [
    { id: 'a', timeClass: 'blitz', endTime, color: 'w', outcome: 'Loss', opening: { eco: 'C54', name: 'Italian Game: Giuoco Piano' } },
    { id: 'b', timeClass: 'blitz', endTime, color: 'w', outcome: 'Draw', opening: { eco: 'C50', name: 'Italian Game' } },
    { id: 'c', timeClass: 'bullet', endTime, color: 'b', outcome: 'Win', opening: { eco: 'B12', name: 'Caro-Kann Defense' } }
  ]
  const material = { theme: 'Material loss', clockLeft: 12 }
  const study = { games, reports: { a: { moments: [material, material] }, b: { moments: [material] },
    c: { moments: [{ theme: 'Missed mate', clockLeft: 7 }] } }, puzzles: { themes: { pin: { n: 4, ok: 0 }, fork: { n: 6, ok: 1 } } },
    account: { publicStats: { ratingsByMode: { chess_rapid: mode(1660, 95), chess_blitz: mode(1600, 20), chess_bullet: mode(1420, 30) } } } }
  const coach = buildCoachProfile(study, now)
  assert.equal(coach.mainTimeControl, 'blitz')
  assert.equal(coach.level, 'club')
  assert.deepEqual(coach.puzzleTargets, { mix: 1850, rapid: 1910, blitz: 1850, bullet: 1670, daily: 1850 })
  assert.deepEqual(coach.ratings.blitz, { rating: 1600, games: 20, recentGames: 2, lastPlayed: endTime, daysAgo: 0 })
  assert.deepEqual(coach.weaknessByMode.blitz.map(item => [item.theme, item.count, item.total]), [['Material loss', 2, 2], ['Time trouble', 2, 2]])
  assert.deepEqual(coach.weaknessByMode.bullet.map(item => item.theme), ['Missed mate'])
  assert.ok(coach.weaknesses.some(item => item.theme === 'Fork'))
  assert.ok(!coach.weaknesses.some(item => item.theme === 'Pin'))
  assert.deepEqual(coach.openings.w[0], { name: 'Italian Game', lessonId: 'italian', played: 2, Win: 0, Draw: 1, Loss: 1 })
  assert.equal(coach.openings.b[0].lessonId, 'caro')
  assert.equal(coach.recommendations[1].track, 'blitz')
  assert.equal(coach.recommendations.at(-1).kind, 'endgame')
})

test('coach falls back to public counts, supports overrides and restores old profiles', () => {
  const old = restoreStudy({ username: 'old', games: [], account: { publicStats: { ratingsByMode: {
    chess_bullet: mode(1850, 3), chess_daily: mode(1200, 20)
  } } } })
  assert.equal(old.coachProfile, null)
  assert.equal(old.onboarding, null)
  assert.equal(buildCoachProfile(old, now).mainTimeControl, 'daily')
  assert.equal(buildCoachProfile({}, now).level, 'beginner')
  assert.equal(buildCoachProfile({ ...old, settings: { training: { level: 'starter', timeControl: 'bullet' } } }, now).level, 'starter')
  const coachProfile = buildCoachProfile(old, now)
  const second = trackAccount({ ...old, coachProfile }, 'second', null)
  assert.equal(second.coachProfile, null)
  assert.equal(trackAccount(second, 'old', null).coachProfile, coachProfile)
  assert.equal(puzzleTarget(1600), 1850)
  assert.equal(puzzleTarget(1600, 2400), 1905)
  assert.equal(puzzleTarget(1600, 7000), 1925)
  assert.equal(puzzleTarget(2500), 2600)
  assert.equal(puzzleTarget(100), 400)
})

test('practice keeps due positions first and can isolate the chosen time control', () => {
  const coach = buildCoachProfile({ settings: { training: { timeControl: 'blitz' } } }, now)
  const drills = [{ id: 'a', game: { timeClass: 'rapid' } }, { id: 'b', game: { timeClass: 'blitz' } }, { id: 'c', game: { timeClass: 'blitz' } }]
  const attempts = { b: { dueAt: now + 500 } }
  assert.deepEqual(prioritizePractice(drills, attempts, coach, null, now).map(item => item.id), ['c', 'a', 'b'])
  assert.deepEqual(prioritizePractice(drills, attempts, coach, 'blitz', now).map(item => item.id), ['c', 'b'])
})

test('Lichess ratings set the level where Chess.com has none, unless they are provisional', () => {
  const lichess = { profile: { publicStats: { ratingsByMode: { chess_blitz: { current: 1900 }, chess_rapid: { current: 1500, provisional: true }, chess_correspondence: { current: 1700 } } } } }
  const alone = buildCoachProfile({ lichess })
  assert.equal(alone.ratings.blitz.rating, 1900)
  assert.equal(alone.ratings.rapid.rating, null)
  assert.equal(alone.ratings.daily.rating, 1700)
  const both = buildCoachProfile({ lichess, account: { ratings: { blitz: 1600 } } })
  assert.equal(both.ratings.blitz.rating, 1600)
  assert.deepEqual(both.siteRatings.blitz, { chesscom: 1600, lichess: 1900 })
})
