// Favourite games are kept in their own file (favorites.json in the profile folder), apart from the
// tracked account's games, so syncing, switching accounts or importing more games never removes them.

const text = (value, max) => typeof value === 'string' && value.length <= max ? value : null

// A favourite carries everything needed to open it later: the game, and its review if it has one.
export function toFavorite(game, report, username, now = Date.now()) {
  return {
    id: game.id, pgn: game.pgn, opponent: game.opponent, color: game.color, outcome: game.outcome,
    timeClass: game.timeClass, ...(game.speed && { speed: game.speed }), opening: game.opening || null, endTime: game.endTime || null,
    username: username || null, savedAt: now, report: report || null
  }
}

function valid(entry) {
  return entry && text(entry.id, 300) && text(entry.pgn, 200_000) && text(entry.opponent, 120) !== null &&
    ['w', 'b'].includes(entry.color) && ['Win', 'Loss', 'Draw'].includes(entry.outcome)
}

export function readFavorites(saved) {
  let data = saved
  if (typeof saved === 'string') {
    try { data = JSON.parse(saved) } catch { return [] }
  }
  const list = Array.isArray(data?.favorites) ? data.favorites : []
  const seen = new Set()
  return list.filter(entry => valid(entry) && !seen.has(entry.id) && seen.add(entry.id))
    .map(entry => ({ ...entry, opening: entry.opening && typeof entry.opening === 'object' ? entry.opening : null,
      report: entry.report && typeof entry.report === 'object' ? entry.report : null, savedAt: Number(entry.savedAt) || 0 }))
    .sort((a, b) => (b.endTime || 0) - (a.endTime || 0))
}

export const writeFavorites = favorites => JSON.stringify({ version: 1, favorites })

export function toggleFavorite(favorites, game, report, username, now = Date.now()) {
  return favorites.some(entry => entry.id === game.id)
    ? favorites.filter(entry => entry.id !== game.id)
    : [toFavorite(game, report, username, now), ...favorites].sort((a, b) => (b.endTime || 0) - (a.endTime || 0))
}

// Keep each favourite's review current when a game is analyzed (again) after it was saved.
export function withReports(favorites, reports) {
  let changed = false
  const next = favorites.map(entry => {
    const report = reports[entry.id]
    if (!report || report === entry.report || (entry.report && (entry.report.analyzedAt || 0) >= (report.analyzedAt || 0))) return entry
    changed = true
    return { ...entry, report }
  })
  return changed ? next : favorites
}

// One PGN file with every favourite, newest first, ready for any chess program.
export function favoritesPgn(favorites) {
  return favorites.map(entry => entry.pgn.trim()).join('\n\n') + '\n'
}
