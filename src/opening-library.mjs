// The named-opening library: every line from data/*.tsv (Lichess's chess-openings list), grouped into
// families, plus how you score in each family in your imported games. Pure functions, so tests can
// run them on the raw files.

// "Queen's Indian Defense, with e3: Bb4+ Line" belongs to the Queen's Indian Defense family.
export const familyOf = name => name.split(':')[0].split(', ')[0].trim()

export function parseOpenings(texts) {
  const lines = []
  for (const text of texts) {
    for (const row of text.trimEnd().split('\n').slice(1)) {
      const [eco, name, pgn] = row.split('\t')
      if (!eco || !name || !pgn) continue
      const moves = pgn.replace(/\d+\.(\.\.)?/g, ' ').trim().split(/\s+/)
      const family = familyOf(name)
      const variation = name.slice(family.length).replace(/^[,:]\s*/, '').trim()
      lines.push({ id: moves.join(' '), eco, name, family, variation, moves })
    }
  }
  return lines.sort((a, b) => a.moves.length - b.moves.length || a.name.localeCompare(b.name))
}

// The first move of a line, for filtering: 1.e4, 1.d4, 1.c4, 1.Nf3 or anything else.
export const firstMoves = ['e4', 'd4', 'c4', 'Nf3']
export const firstMoveOf = line => firstMoves.includes(line.moves[0]) ? line.moves[0] : 'other'

export function openingFamilies(lines) {
  const families = new Map()
  for (const line of lines) {
    const family = families.get(line.family) || { name: line.family, lines: [], ecos: new Set(), first: new Map() }
    family.lines.push(line)
    family.ecos.add(line.eco)
    family.first.set(firstMoveOf(line), (family.first.get(firstMoveOf(line)) || 0) + 1)
    families.set(line.family, family)
  }
  return [...families.values()].map(family => {
    const ecos = [...family.ecos].sort()
    return {
      name: family.name, lines: family.lines,
      eco: ecos.length > 1 ? ecos[0] + '–' + ecos.at(-1) : ecos[0],
      first: [...family.first.entries()].sort((a, b) => b[1] - a[1])[0][0],
      // The shortest line names the family's starting position.
      root: family.lines[0]
    }
  }).sort((a, b) => b.lines.length - a.lines.length || a.name.localeCompare(b.name))
}

const normal = text => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, '')

// Search by name, ECO code or moves ("e4 c5 Nf3"). `translate` lets a Georgian family name match too.
export function searchOpenings(lines, query, translate = name => name) {
  const words = normal(query.replace(/\d+\.+/g, ' ')).split(/\s+/).filter(Boolean)
  if (!words.length) return lines
  return lines.filter(line => {
    const text = normal([line.eco, line.name, translate(line.family), line.moves.join(' ')].join(' '))
    return words.every(word => text.includes(word))
  })
}

// Named lines that continue this one directly, with no other named line in between.
export function continuations(lines, line) {
  const prefix = line.id + ' '
  const longer = lines.filter(other => other.id.startsWith(prefix))
  return longer.filter(other => !longer.some(middle => middle !== other && other.id.startsWith(middle.id + ' ')))
}

// The named line that this one continues, if any.
export function parentLine(lines, line) {
  return lines.filter(other => other.moves.length < line.moves.length && line.id.startsWith(other.id + ' '))
    .sort((a, b) => b.moves.length - a.moves.length)[0] || null
}

const emptyRecord = () => ({ played: 0, win: 0, draw: 0, loss: 0 })
const add = (record, outcome) => {
  record.played += 1
  if (outcome === 'Win') record.win += 1
  else if (outcome === 'Loss') record.loss += 1
  else record.draw += 1
}
export const scoreOf = record => record.played ? Math.round((record.win + record.draw / 2) / record.played * 100) : null

// How you did in each family and in each exact line, split by the colour you played.
export function openingRecord(games) {
  const families = new Map()
  const lines = new Map()
  for (const game of games) {
    if (game.timeClass === 'sample' || !game.opening?.name) continue
    const family = familyOf(game.opening.name)
    const entry = families.get(family) || { name: family, w: emptyRecord(), b: emptyRecord(), all: emptyRecord(), games: [] }
    add(entry[game.color], game.outcome)
    add(entry.all, game.outcome)
    entry.games.push(game)
    families.set(family, entry)
    const line = lines.get(game.opening.name) || emptyRecord()
    add(line, game.outcome)
    lines.set(game.opening.name, line)
  }
  return { families, lines, list: [...families.values()].sort((a, b) => b.all.played - a.all.played || a.name.localeCompare(b.name)) }
}
