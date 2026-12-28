import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchProfile } from '../desktop/import.mjs'
import { fetchLichess } from '../desktop/lichess.mjs'
import { mergeGames, removeAccount, trackAccount } from '../src/accounts.mjs'

test('public profile retains ratings and results without substituting a puzzle maximum for a missing current rating', async () => {
  const requests = []
  const account = await fetchProfile(' ExAmPlE ', async url => {
    requests.push(url)
    return url.endsWith('/stats') ? {
      chess_rapid: { last: { rating: 1530 }, best: { rating: 1670 }, record: { win: 5, loss: 4, draw: 0 } },
      chess960_daily: { last: { rating: 1110 } },
      tactics: { highest: { rating: 1700 }, lowest: { rating: 1450 } },
      puzzle_rush: { best: { score: 19, total_attempts: 22 } }
    } : { username: 'Example', country: 'https://api.chess.com/pub/country/GE', followers: 0 }
  })
  assert.deepEqual(requests, [
    'https://api.chess.com/pub/player/example', 'https://api.chess.com/pub/player/example/stats'
  ])
  assert.equal(account.country, 'GE')
  assert.equal(account.followers, 0)
  assert.deepEqual(account.ratings, { rapid: 1530 })
  assert.equal(account.publicStats.ratingsByMode.chess960_daily.current, 1110)
  assert.deepEqual(account.publicStats.ratingsByMode.chess_rapid.record, { win: 5, loss: 4, draw: 0 })
  assert.equal(account.publicStats.ratingsByMode.chess_rapid.best, 1670)
  assert.deepEqual(account.publicStats.puzzles, {
    current: null, highest: 1700, lowest: 1450, rushBest: { score: 19, attempts: 22 }, rushDaily: null
  })
})

test('remembered profiles keep their own study progress and cached stats during a failed refresh', () => {
  const initial = { username: '', games: [], reports: {}, attempts: {}, completed: { first: 1 }, profiles: {}, puzzles: { rating: 1470 } }
  const publicStats = { fetchedAt: 100, ratingsByMode: {} }
  const first = trackAccount(initial, 'first-player', { username: 'First-Player', ratings: { rapid: 1600 }, publicStats })
  const game = { id: 'finished-game', timeClass: 'rapid', endTime: 100 }
  const synced = mergeGames(mergeGames(first, [game], 100), [game], 200)
  const second = trackAccount(synced, 'second-player', { username: 'second-player', ratings: {} })
  assert.equal(second.username, 'second-player')
  assert.deepEqual(second.games, [])
  assert.deepEqual(second.completed, {})
  assert.equal(second.puzzles, undefined)

  const onDisk = JSON.parse(JSON.stringify(second))
  const back = trackAccount(onDisk, 'first-player', { username: 'First-Player', ratings: {}, publicStats: null })
  assert.equal(back.username, 'first-player')
  assert.equal(back.puzzles.tracks.mix.rating, 1470)
  assert.deepEqual(back.completed, { first: 1 })
  assert.deepEqual(back.games, [game])
  assert.equal(back.syncedAt, 200)
  assert.deepEqual(back.account.publicStats, publicStats)
  assert.deepEqual(back.account.ratings, { rapid: 1600 })
})

const linked = () => ({
  username: 'first', account: { username: 'First' }, syncedAt: 5, lichess: { name: 'Other' },
  games: [{ id: 'g1', timeClass: 'rapid' }, { id: 'sample-scholar', timeClass: 'sample' }],
  reports: { g1: {}, 'sample-scholar': {} }, attempts: { 'g1#4': {}, 'sample-scholar#5': {} },
  completed: { lesson: 1 }, puzzles: { rating: 1500, attempts: 12, solved: 9 },
  profiles: { '@second': { games: [{ id: 'g2' }], completed: { old: 1 }, puzzles: { rating: 1400, attempts: 3, solved: 2 } } }
})

test('removing the linked account deletes its games but keeps training, the sample and other accounts', () => {
  const study = linked()
  const removed = JSON.parse(JSON.stringify(removeAccount(study, 'first')))
  assert.equal(removed.username, '')
  assert.equal(removed.account, null)
  assert.equal(removed.syncedAt, undefined)
  assert.deepEqual(removed.games.map(game => game.id), ['sample-scholar'])
  assert.deepEqual(Object.keys(removed.reports), ['sample-scholar'])
  assert.deepEqual(Object.keys(removed.attempts), ['sample-scholar#5'])
  assert.deepEqual(removed.completed, { lesson: 1 })
  assert.deepEqual(removed.puzzles, study.puzzles)
  assert.deepEqual(removed.lichess, { name: 'Other' })
  assert.deepEqual(removed.profiles, study.profiles)

  // Switching to a remembered account afterwards keeps the lessons of both and the longer puzzle history.
  const next = trackAccount(removed, 'second', null)
  assert.deepEqual(next.completed, { old: 1, lesson: 1 })
  assert.equal(next.puzzles.tracks.mix.rating, 1500)
  assert.equal(JSON.stringify(next).includes('g1'), false)
})

test('removing a previously tracked account leaves the current one alone', () => {
  const study = linked()
  const removed = removeAccount(study, 'second')
  assert.deepEqual(removed.profiles, {})
  assert.deepEqual({ ...removed, profiles: study.profiles }, study)
})

test('Lichess stats are read one request at a time and survive a missing mode', async () => {
  let open = 0
  const paths = []
  const get = async path => {
    assert.equal(++open, 1)
    paths.push(path)
    await Promise.resolve()
    open -= 1
    if (path === 'user/Example') return JSON.stringify({ username: 'Example', createdAt: 1290415680000, count: { all: 30 }, profile: { flag: 'GE', realName: ' Ana ' },
      perfs: { blitz: { games: 20, rating: 1771 }, rapid: { games: 2, rating: 1850, prov: true }, bullet: { games: 0, rating: 1500 }, puzzle: { games: 60, rating: 1944 }, storm: { runs: 1, score: 33 } } })
    if (path.endsWith('/perf/blitz')) return JSON.stringify({ stat: { highest: { int: 1970 }, count: { win: 11, loss: 8, draw: 1 } } })
    if (path.includes('/perf/')) throw new Error('Lichess HTTP 500')
    return JSON.stringify({ id: 'x', variant: 'standard', status: 'mate', moves: 'e4', pgn: '1. e4 *', players: { white: { user: { name: 'Example' } }, black: {} } }) + '\n'
  }
  const account = await fetchLichess('Example', get, 1000)
  assert.equal(paths.length, 4)
  assert.deepEqual(account.ratings, { blitz: 1771, rapid: 1850 })
  assert.deepEqual(account.profile.publicStats.ratingsByMode.chess_blitz, { current: 1771, provisional: false, best: 1970, record: { win: 11, loss: 8, draw: 1 } })
  assert.deepEqual(account.profile.publicStats.ratingsByMode.chess_rapid, { current: 1850, provisional: true, best: null, record: null })
  assert.equal(account.profile.publicStats.puzzles.storm, 33)
  assert.equal(account.profile.country, 'GE')
  assert.equal(account.profile.name, 'Ana')
  assert.equal(account.games[0].title, 'Example – ?')
  await assert.rejects(fetchLichess('../account', get), /Invalid username/)
})
