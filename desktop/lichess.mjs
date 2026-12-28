// Public Lichess profile, ratings and recent finished games, in the same shape as the Chess.com profile.
// Lichess asks for one request at a time, so everything here is fetched in turn.

const modes = ['bullet', 'blitz', 'rapid', 'classical', 'correspondence']
const gamesQuery = '?max=12&ongoing=false&perfType=' + modes.join(',') + '&pgnInJson=true&clocks=false&evals=false'
const seconds = time => Number.isFinite(time) ? Math.floor(time / 1000) : null
const text = value => typeof value === 'string' && value.trim() ? value.trim().slice(0, 80) : null

export async function fetchLichess(name, get, now = Date.now()) {
  if (typeof name !== 'string' || !/^[a-z0-9_-]{2,30}$/i.test(name)) throw new Error('Invalid username.')
  const user = JSON.parse(await get('user/' + name, 'application/json'))
  const played = modes.filter(mode => user.perfs?.[mode]?.games)
  const ratingsByMode = {}
  for (const mode of played) {
    const { rating, prov } = user.perfs[mode]
    // Best rating and results are extra: without them the current rating still shows.
    const stat = await get('user/' + name + '/perf/' + mode, 'application/json').then(body => JSON.parse(body).stat, () => null)
    const count = stat?.count
    ratingsByMode['chess_' + mode] = {
      current: rating, provisional: !!prov, best: stat?.highest?.int ?? null,
      record: count ? { win: count.win, loss: count.loss, draw: count.draw } : null
    }
  }
  const games = (await get('games/user/' + name + gamesQuery, 'application/x-ndjson')).split(/\r?\n/).filter(line => line.trim()).map(line => JSON.parse(line))
    .filter(game => game.variant === 'standard' && game.pgn && game.moves && !['started', 'created', 'aborted'].includes(game.status))
    .map(game => ({ id: game.id, pgn: game.pgn, title: [game.players.white, game.players.black].map(player => player.user?.name || '?').join(' – ') }))
  const { profile = {}, count = {}, perfs = {} } = user
  return {
    name: user.username, ratings: Object.fromEntries(played.map(mode => [mode, user.perfs[mode].rating])), games, syncedAt: now,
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
