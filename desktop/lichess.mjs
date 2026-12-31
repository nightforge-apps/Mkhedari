import { Chess } from 'chess.js'
import { identifyOpening } from './import.mjs'

// Public Lichess profile, ratings and recent finished games, in the same shape as the Chess.com ones.
// Lichess asks for one request at a time, so everything here is fetched in turn.

const speeds = ['bullet', 'blitz', 'rapid', 'classical', 'correspondence']
// The app trains by four time controls. Classical counts as rapid and correspondence as daily.
const timeClasses = { bullet: 'bullet', blitz: 'blitz', rapid: 'rapid', classical: 'rapid', correspondence: 'daily' }
const unfinished = ['created', 'started', 'aborted', 'noStart']
const results = ['1-0', '0-1', '1/2-1/2']
const gamesQuery = '?max=25&ongoing=false&perfType=' + speeds.join(',') + '&pgnInJson=true&clocks=true&evals=false'
const seconds = time => Number.isFinite(time) ? Math.floor(time / 1000) : null
const text = value => typeof value === 'string' && value.trim() ? value.trim().slice(0, 80) : null

function readGame(entry, userId) {
  if (entry.variant !== 'standard' || !entry.pgn || !/^\w{8}$/.test(entry.id) || !timeClasses[entry.speed] || unfinished.includes(entry.status)) return null
  const color = entry.players?.white?.user?.id === userId ? 'w' : entry.players?.black?.user?.id === userId ? 'b' : null
  const chess = new Chess()
  try { chess.loadPgn(entry.pgn) } catch { return null }
  const { Result: result, White: white, Black: black } = chess.getHeaders()
  const moves = chess.history({ verbose: true })
  if (!color || !moves.length || !results.includes(result)) return null
  const opponent = color === 'w' ? black : white
  return {
    id: 'https://lichess.org/' + entry.id, pgn: chess.pgn({ maxWidth: 120 }), opponent: opponent && opponent !== '?' ? opponent : 'Anonymous', color,
    outcome: result === '1/2-1/2' ? 'Draw' : (result === '1-0') === (color === 'w') ? 'Win' : 'Loss',
    timeClass: timeClasses[entry.speed], ...(entry.speed === 'classical' && { speed: 'classical' }),
    opening: identifyOpening(moves), endTime: seconds(entry.lastMoveAt ?? entry.createdAt)
  }
}

async function readGames(name, userId, get, extra = '') {
  const lines = (await get('api/games/user/' + name + gamesQuery + extra, 'application/x-ndjson')).split(/\r?\n/).filter(line => line.trim())
  return lines.map(line => readGame(JSON.parse(line), userId)).filter(Boolean)
}

// The next 25 games that began before `before` (seconds). Lichess goes by the start of a game.
export async function fetchOlderLichess(input, get, before) {
  const name = String(input).trim()
  if (!/^[a-z0-9_-]{2,30}$/i.test(name)) throw new Error('Enter a Lichess username.')
  return { games: await readGames(name, name.toLowerCase(), get, '&until=' + (Math.floor(before * 1000) - 1)) }
}

export async function fetchLichess(input, get, now = Date.now()) {
  const name = String(input).trim()
  if (!/^[a-z0-9_-]{2,30}$/i.test(name)) throw new Error('Enter a Lichess username.')
  const user = JSON.parse(await get('api/user/' + name, 'application/json'))
  const played = speeds.filter(speed => user.perfs?.[speed]?.games)
  const ratingsByMode = {}
  for (const speed of played) {
    const { rating, prov } = user.perfs[speed]
    // Best rating and results are extra: without them the current rating still shows.
    const stat = await get('api/user/' + name + '/perf/' + speed, 'application/json').then(body => JSON.parse(body).stat, () => null)
    const count = stat?.count
    ratingsByMode['chess_' + speed] = {
      current: rating, provisional: !!prov, best: stat?.highest?.int ?? null,
      record: count ? { win: count.win, loss: count.loss, draw: count.draw } : null
    }
  }
  const games = await readGames(name, user.id, get)
  const { profile = {}, count = {}, perfs = {} } = user
  return {
    name: user.username, ratings: Object.fromEntries(played.map(speed => [speed, user.perfs[speed].rating])), games, syncedAt: now,
    profile: {
      username: user.username, title: text(user.title), name: text(profile.realName), location: text(profile.location),
      country: /^[A-Z]{2}$/.test(profile.flag) ? profile.flag : null, joined: seconds(user.createdAt), lastOnline: seconds(user.seenAt),
      games: count.all ?? null,
      publicStats: {
        fetchedAt: now, fide: profile.fideRating ?? null, ratingsByMode,
        puzzles: perfs.puzzle?.games ? { current: perfs.puzzle.rating, solved: perfs.puzzle.games,
          storm: perfs.storm?.score ?? null, streak: perfs.streak?.score ?? null, racer: perfs.racer?.score ?? null } : null
      }
    }
  }
}

// The moves of one finished Lichess game, or null while it is still being played.
export async function finishedMoves(id, get) {
  const game = JSON.parse(await get('game/export/' + id + '?clocks=false&evals=false', 'application/json'))
  return game.id === id && game.variant === 'standard' && !unfinished.includes(game.status) ? game.moves || null : null
}
