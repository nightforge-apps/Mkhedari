import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchProfile } from '../desktop/import.mjs'
import { fetchLichess, finishedMoves } from '../desktop/lichess.mjs'
import { mergeGames, removeAccount, removeLichess, trackAccount, trackLichess } from '../src/accounts.mjs'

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
    if (path === 'api/user/Example') return JSON.stringify({ id: 'example', username: 'Example', createdAt: 1290415680000, count: { all: 30 }, profile: { flag: 'GE', realName: ' Ana ' },
      perfs: { blitz: { games: 20, rating: 1771 }, rapid: { games: 2, rating: 1850, prov: true }, bullet: { games: 0, rating: 1500 }, puzzle: { games: 60, rating: 1944 }, storm: { runs: 1, score: 33 } } })
    if (path.endsWith('/perf/blitz')) return JSON.stringify({ stat: { highest: { int: 1970 }, count: { win: 11, loss: 8, draw: 1 } } })
    if (path.includes('/perf/')) throw new Error('Lichess HTTP 500')
    const game = (id, extra) => JSON.stringify({ id, variant: 'standard', speed: 'classical', status: 'mate', lastMoveAt: 1700000005000,
      pgn: '[White "Rival"]\n[Black "Example"]\n[Result "1-0"]\n[TimeControl "1800+20"]\n\n1. e4 { [%clk 0:30:00] } e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0',
      players: { white: { user: { id: 'rival', name: 'Rival' } }, black: { user: { id: 'example', name: 'Example' } } }, ...extra })
    return [game('abcd1234'), game('ongoing1', { status: 'started' }), game('variant1', { variant: 'atomic' }),
      game('stranger', { players: { white: { user: { id: 'rival' } }, black: {} } })].join('\n') + '\n'
  }
  const account = await fetchLichess('Example', get, 1000)
  assert.equal(paths.length, 4)
  assert.deepEqual(account.ratings, { blitz: 1771, rapid: 1850 })
  assert.deepEqual(account.profile.publicStats.ratingsByMode.chess_blitz, { current: 1771, provisional: false, best: 1970, record: { win: 11, loss: 8, draw: 1 } })
  assert.deepEqual(account.profile.publicStats.ratingsByMode.chess_rapid, { current: 1850, provisional: true, best: null, record: null })
  assert.equal(account.profile.publicStats.puzzles.storm, 33)
  assert.equal(account.profile.country, 'GE')
  assert.equal(account.profile.name, 'Ana')
  assert.equal(account.games.length, 1)
  const [{ pgn, ...game }] = account.games
  assert.match(pgn, /%clk 0:30:00/)
  assert.deepEqual(game, { id: 'https://lichess.org/abcd1234', opponent: 'Rival', color: 'b', outcome: 'Loss', timeClass: 'rapid', speed: 'classical',
    opening: game.opening, endTime: 1700000005 })
  await assert.rejects(fetchLichess('../account', get), /Enter a Lichess username/)
})

test('Chess.com and Lichess games live side by side and never touch each other', () => {
  const lichessGame = { id: 'https://lichess.org/abcd1234', timeClass: 'blitz', endTime: 9 }
  const start = { ...linked(), lichess: null }
  const both = trackLichess(start, { name: 'Player', syncedAt: 7, games: [lichessGame] })
  both.reports[lichessGame.id] = { ok: 1 }
  both.attempts[lichessGame.id + '#3'] = { ok: 1 }
  assert.deepEqual(both.lichess, { name: 'Player', syncedAt: 7 })
  assert.equal(both.syncedAt, 5)
  assert.deepEqual(both.games.map(game => game.id), [lichessGame.id, 'g1', 'sample-scholar'])

  // Switching or removing the Chess.com account keeps Lichess.
  for (const next of [trackAccount(both, 'second', null), removeAccount(both, 'first')]) {
    assert.ok(next.games.some(game => game.id === lichessGame.id) && !next.games.some(game => game.id === 'g1'))
    assert.deepEqual(next.reports[lichessGame.id], { ok: 1 })
    assert.equal(next.reports.g1, undefined)
    assert.ok(next.attempts[lichessGame.id + '#3'])
  }
  assert.equal(JSON.stringify(trackAccount(both, 'second', null).profiles).includes('lichess.org'), false)

  // Another Lichess account is remembered, and comes back with its reports.
  const other = trackLichess(both, { name: 'Another', syncedAt: 8, games: [] })
  assert.deepEqual(other.games.map(game => game.id), ['g1', 'sample-scholar'])
  assert.equal(other.reports[lichessGame.id], undefined)
  const back = trackLichess(JSON.parse(JSON.stringify(other)), { name: 'player', syncedAt: 9, games: [lichessGame] })
  assert.deepEqual(back.reports[lichessGame.id], { ok: 1 })
  assert.deepEqual(Object.keys(back.lichessProfiles), ['@another'])
  assert.deepEqual(removeLichess(back, 'Another').lichessProfiles, {})

  // Removing Lichess keeps Chess.com.
  const removed = removeLichess(both, 'Player')
  assert.equal(removed.lichess, null)
  assert.equal(removed.username, 'first')
  assert.deepEqual(removed.games.map(game => game.id), ['g1', 'sample-scholar'])
  assert.deepEqual(Object.keys(removed.reports), ['g1', 'sample-scholar'])
})

test('a Lichess game is only verified against its finished original', async () => {
  const { FairPlay } = await import('../desktop/fairplay.mjs')
  const pgn = '[Site "https://lichess.org/abcd1234"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0'
  const answer = status => async () => JSON.stringify({ id: 'abcd1234', variant: 'standard', status, moves: 'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#' })
  const guard = status => new FairPlay('missing-folder/verified.json', async () => { throw new Error('not Chess.com') }, [], id => finishedMoves(id, answer(status)))
  assert.equal(await guard('mate').verify(pgn), true)
  assert.equal(await guard('started').verify(pgn), false)
  assert.equal(await guard('mate').verify(pgn.replace('Nf6 4. Qxf7#', 'g6 4. Qf3')), false)
})
