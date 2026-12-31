import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'

const origin = 'https://api.chess.com'
// The earliest moment, in seconds, that any time zone calls the start of a 'YYYY/MM' month.
const monthStart = month => Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1) / 1000 - 14 * 3600
const openings = new Map()

function openingKey(fen) {
  return fen.split(' ').slice(0, 4).join(' ')
}

function openingIndex() {
  if (openings.size) return openings
  for (const volume of 'abcde') {
    const data = readFileSync(new URL('../data/' + volume + '.tsv', import.meta.url), 'utf8')
    for (const row of data.trimEnd().split('\n').slice(1)) {
      const [eco, name, pgn] = row.split('\t')
      const chess = new Chess()
      chess.loadPgn(pgn)
      openings.set(openingKey(chess.fen()), { eco, name })
    }
  }
  return openings
}

export function isBookPosition(fen) {
  return openingIndex().has(openingKey(fen))
}

export function identifyOpening(moves) {
  const index = openingIndex()
  for (const move of moves.slice(0, 40).reverse()) {
    const opening = index.get(openingKey(move.after))
    if (opening) return opening
  }
  return null
}

// The newest 25 finished games, or with `before` (seconds) the newest 25 that ended before that moment.
export async function importGames(input, fetchJson, before = Infinity) {
  const username = String(input).trim().toLowerCase()
  if (!/^[a-z0-9_-]{1,30}$/.test(username)) throw new Error('Enter a Chess.com username.')
  const root = origin + '/pub/player/' + username + '/games'
  const { archives } = await fetchJson(root + '/archives')
  if (!Array.isArray(archives)) throw new Error('Chess.com returned an unexpected archive response.')
  const months = archives.filter(url => typeof url === 'string' && url.startsWith(root + '/') &&
    /^\d{4}\/(?:0[1-9]|1[0-2])$/.test(url.slice(root.length + 1)) && monthStart(url.slice(root.length + 1)) < before).sort().reverse()
  const games = []
  const seen = new Set()

  for (const month of months.slice(0, 6)) {
    const { games: entries } = await fetchJson(month)
    if (!Array.isArray(entries)) throw new Error('Chess.com returned an unexpected games response.')
    entries.sort((first, second) => second.end_time - first.end_time)
    for (const entry of entries) {
      if (entry.rules !== 'chess' || !entry.pgn || !entry.url || !entry.end_time || entry.end_time >= before ||
          seen.has(entry.url) || !['rapid', 'blitz', 'bullet', 'daily'].includes(entry.time_class)) continue
      const white = entry.white?.username
      const black = entry.black?.username
      const color = white?.toLowerCase() === username ? 'w' : black?.toLowerCase() === username ? 'b' : null
      if (!color) continue
      const chess = new Chess()
      try {
        chess.loadPgn(entry.pgn)
      } catch {
        continue
      }
      const result = chess.getHeaders().Result
      const moves = chess.history({ verbose: true })
      if (!moves.length || !['1-0', '0-1', '1/2-1/2'].includes(result)) continue
      const outcome = result === '1/2-1/2' ? 'Draw' : ((result === '1-0') === (color === 'w')) ? 'Win' : 'Loss'
      games.push({
        id: entry.url, pgn: chess.pgn({ maxWidth: 120 }), opponent: color === 'w' ? black : white,
        color, outcome, timeClass: entry.time_class, opening: identifyOpening(moves), endTime: entry.end_time
      })
      seen.add(entry.url)
      if (games.length === 25) return { username, games }
    }
  }
  return { username, games }
}

export async function fetchProfile(input, fetchJson, fetchImage) {
  const username = String(input).trim().toLowerCase()
  if (!/^[a-z0-9_-]{1,30}$/.test(username)) throw new Error('Enter a Chess.com username.')
  const root = origin + '/pub/player/' + username
  // One request at a time, as Chess.com's Published-Data API asks of clients.
  const player = await fetchJson(root)
  const stats = await fetchJson(root + '/stats').catch(() => null)
  const number = value => Number.isFinite(value) ? value : null
  const ratingsByMode = {}
  for (const [mode, data] of Object.entries(stats || {})) {
    if (!/^[a-z0-9]+_(rapid|blitz|bullet|daily)$/.test(mode) || !data) continue
    const record = data.record
    ratingsByMode[mode] = {
      current: number(data.last?.rating), best: number(data.best?.rating), lastPlayed: number(data.last?.date),
      ...(record && { record: { win: number(record.win), loss: number(record.loss), draw: number(record.draw) } })
    }
  }
  const ratings = {}
  for (const kind of ['rapid', 'blitz', 'bullet', 'daily']) {
    const rating = ratingsByMode['chess_' + kind]?.current
    if (rating != null) ratings[kind] = rating
  }
  const rush = result => Number.isFinite(result?.score)
    ? { score: result.score, attempts: number(result.total_attempts) }
    : null
  let avatar = null
  if (typeof player?.avatar === 'string' && /^https:\/\/images\.chesscomfiles\.com\//.test(player.avatar)) {
    avatar = await fetchImage(player.avatar).catch(() => null)
  }
  const text = value => typeof value === 'string' ? value.slice(0, 120) : null
  const fetchedAt = Date.now()
  return {
    username: text(player?.username) || username,
    name: text(player?.name),
    title: text(player?.title),
    country: typeof player?.country === 'string' ? player.country.split('/').pop().slice(0, 3) : null,
    location: text(player?.location), league: text(player?.league), status: text(player?.status),
    joined: number(player?.joined), lastOnline: number(player?.last_online), followers: number(player?.followers),
    verified: player?.verified === true, avatar, ratings, fetchedAt,
    publicStats: stats ? {
      fetchedAt, ratingsByMode, fide: number(stats.fide) ?? number(player?.fide),
      puzzles: {
        current: number(stats.tactics?.last?.rating), highest: number(stats.tactics?.highest?.rating),
        lowest: number(stats.tactics?.lowest?.rating), rushBest: rush(stats.puzzle_rush?.best),
        rushDaily: rush(stats.puzzle_rush?.daily)
      },
      lessons: { highest: number(stats.lessons?.highest?.rating), lowest: number(stats.lessons?.lowest?.rating) }
    } : null
  }
}
