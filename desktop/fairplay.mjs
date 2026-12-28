import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'

// Reports and practice positions are only for finished games. Each one is checked against Chess.com or Lichess.

const origin = 'https://api.chess.com'
const finished = ['1-0', '0-1', '1/2-1/2']
const usernamePattern = /^[a-z0-9_-]{1,30}$/
const maxEntries = 5000

export const hashPgn = pgn => createHash('sha256').update(pgn).digest('hex')
const normalizeFen = fen => fen.trim().split(/\s+/).slice(0, 4).join(' ')

function moveList(pgn) {
  const chess = new Chess()
  chess.loadPgn(pgn)
  return { chess, moves: chess.history({ verbose: true }) }
}

export class FairPlay {
  constructor(file, fetchJson, trusted = [], lichessMoves = async () => null) {
    this.file = file
    this.fetchJson = fetchJson
    this.lichessMoves = lichessMoves
    this.trusted = new Set(trusted.map(hashPgn))
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8'))
      this.verified = new Set(Array.isArray(saved.games) ? saved.games.filter(item => typeof item === 'string') : [])
    } catch {
      this.verified = new Set()
    }
  }

  save() {
    try { writeFileSync(this.file, JSON.stringify({ games: [...this.verified].slice(-maxEntries) })) } catch {}
  }

  // Games fetched straight from Chess.com or Lichess by the importer.
  register(pgns) {
    for (const pgn of pgns) if (typeof pgn === 'string') this.verified.add(hashPgn(pgn))
    this.save()
  }

  isKnown(pgn) {
    const key = hashPgn(pgn)
    return this.trusted.has(key) || this.verified.has(key)
  }

  // For games the list no longer holds: look the game up on its site and compare the moves.
  async lookUp(pgn) {
    const { chess, moves } = moveList(pgn)
    const headers = chess.getHeaders()
    if (!finished.includes(headers.Result) || !moves.length) return false
    const lichessId = headers.Site?.match(/^https:\/\/lichess\.org\/(?:game\/)?(\w{8})$/)?.[1]
    if (lichessId) return (await this.lichessMoves(lichessId)) === moves.map(move => move.san).join(' ')
    const link = headers.Link || ''
    if (!/^https:\/\/www\.chess\.com\/game\/(live|daily)\/\d+$/.test(link)) return false
    const months = new Set([headers.EndDate, headers.Date, headers.UTCDate]
      .filter(date => /^\d{4}\.\d{2}\.\d{2}$/.test(date || '')).map(date => date.slice(0, 7).replace('.', '/')))
    const players = [headers.White, headers.Black].map(name => String(name || '').toLowerCase()).filter(name => usernamePattern.test(name))
    const played = moves.map(move => move.san).join(' ')
    for (const player of players.slice(0, 1)) {
      for (const month of months) {
        let archive
        try { archive = await this.fetchJson(origin + '/pub/player/' + player + '/games/' + month) } catch { continue }
        const entry = (archive?.games || []).find(item => item.url === link)
        if (!entry?.pgn || !entry.end_time) continue
        try {
          const original = moveList(entry.pgn)
          if (finished.includes(original.chess.getHeaders().Result) && original.moves.map(move => move.san).join(' ') === played) return true
        } catch {}
        return false
      }
    }
    return false
  }

  async verify(pgn) {
    if (typeof pgn !== 'string' || pgn.length > 180000) return false
    if (this.isKnown(pgn)) return true
    if (!(await this.lookUp(pgn).catch(() => false))) return false
    this.register([pgn])
    return true
  }

  // Practice positions must come from a verified game.
  async verifyPosition(pgn, fen) {
    if (typeof fen !== 'string' || !(await this.verify(pgn))) return false
    const target = normalizeFen(fen)
    return moveList(pgn).moves.some(move => normalizeFen(move.before) === target)
  }
}
