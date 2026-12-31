// Builds src/puzzles.json from the Lichess puzzle database (CC0): https://database.lichess.org/#puzzles
// Usage: node scripts/build-puzzles.mjs <path to lichess_db_puzzle.csv.zst> [--easy]
// --easy keeps every puzzle already in src/puzzles.json, so solved ones stay solved, and only adds easy ones.
import { createReadStream, readFileSync, writeFileSync } from 'node:fs'
import { open } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { createZstdDecompress } from 'node:zlib'

const source = process.argv[2]
if (!source) throw new Error('Pass the path to lichess_db_puzzle.csv.zst')
const easyOnly = process.argv.includes('--easy')
const output = new URL('../src/puzzles.json', import.meta.url)

const featured = ['mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'discoveredAttack', 'hangingPiece',
  'sacrifice', 'deflection', 'attraction', 'backRankMate', 'smotheredMate', 'promotion', 'advancedPawn',
  'defensiveMove', 'quietMove', 'trappedPiece', 'xRayAttack', 'zugzwang', 'intermezzo', 'clearance',
  'capturingDefender', 'doubleCheck', 'exposedKing', 'kingsideAttack', 'interference', 'underPromotion',
  'rookEndgame', 'pawnEndgame', 'queenEndgame', 'bishopEndgame', 'knightEndgame', 'enPassant', 'castling']
const bandCap = { opening: 110, middlegame: 160, endgame: 150 }
const easyBandCap = { opening: 175, middlegame: 250, endgame: 220 }
const easyThemes = ['oneMove', 'mateIn1', 'hangingPiece', 'fork']
const themeFloor = 70
const buckets = new Map()
const themeCounts = new Map()
const puzzles = []
let rows = 0

// With --easy: at least this many puzzles for every theme a beginner meets, in every 50-point step up to 850.
const easyTop = 850
const easyGoal = 25
const beginnerThemes = ['mateIn1', 'mateIn2', 'hangingPiece', 'fork', 'pin', 'skewer', 'discoveredAttack', 'backRankMate', 'opening', 'middlegame', 'endgame']
const stepCounts = new Map()
const known = new Set()
const stepKeys = (rating, themes) => beginnerThemes.filter(theme => themes.includes(theme)).map(theme => theme + ':' + Math.floor(rating / 50) * 50)
const count = keys => keys.forEach(key => stepCounts.set(key, (stepCounts.get(key) || 0) + 1))
if (easyOnly) for (const puzzle of JSON.parse(readFileSync(output, 'utf8'))) {
  puzzles.push(puzzle)
  known.add(puzzle[0])
  if (puzzle[3] < easyTop) count(stepKeys(puzzle[3], puzzle[4].split(' ')))
}
const before = puzzles.length

// The file is a row of zstd frames. A 12-byte skippable frame before each one gives its length; Node's decoder reads one at a time.
async function* frames() {
  const file = await open(source)
  const { size } = await file.stat()
  const header = Buffer.alloc(12)
  try {
    for (let start = 0; start < size;) {
      await file.read(header, 0, 12, start)
      if (header.readUInt32LE(0) !== 0x184d2a50 || header.readUInt32LE(4) !== 4) throw new Error('Unexpected data at byte ' + start)
      const end = start + 12 + header.readUInt32LE(8)
      yield* createReadStream(source, { start: start + 12, end: end - 1 }).pipe(createZstdDecompress())
      start = end
    }
  } finally { await file.close() }
}
const lines = createInterface({ input: Readable.from(frames()), crlfDelay: Infinity })
for await (const line of lines) {
  rows += 1
  if (rows === 1 || !line) continue
  const [id, fen, moves, rating, deviation, popularity, plays, themeText, , openingTags] = line.split(',')
  if (!themeText) continue
  const r = Number(rating)
  if (!Number.isInteger(r) || r <= 0 || r > 2900) continue
  const themes = themeText.split(' ')
  const easy = r <= 800
  const simple = themes.some(theme => easyThemes.includes(theme))
  if (Number(deviation) > (easy ? 120 : 80) || Number(popularity) < (easy ? 70 : 85) || Number(plays) < (easy ? (simple ? 30 : 100) : 800)) continue
  const phase = ['opening', 'middlegame', 'endgame'].find(name => themes.includes(name))
  if (!phase || moves.split(' ').length > 10) continue
  if (easyOnly) {
    const keys = r < easyTop && !known.has(id) ? stepKeys(r, themes) : []
    if (!keys.some(key => (stepCounts.get(key) || 0) < easyGoal)) continue
    count(keys)
    puzzles.push(entry(id, fen, moves, r, themes, phase, openingTags))
    continue
  }
  const key = phase + ':' + Math.floor(r / 200)
  const inBucket = buckets.get(key) || 0
  const needsTheme = themes.some(theme => featured.includes(theme) && (themeCounts.get(theme) || 0) < themeFloor)
  const cap = (easy ? easyBandCap : bandCap)[phase]
  if (inBucket >= cap && !needsTheme) continue
  if (easy && !simple && inBucket >= Math.floor(cap / 2) && !needsTheme) continue
  buckets.set(key, inBucket + 1)
  for (const theme of themes) themeCounts.set(theme, (themeCounts.get(theme) || 0) + 1)
  puzzles.push(entry(id, fen, moves, r, themes, phase, openingTags))
}

function entry(id, fen, moves, rating, themes, phase, openingTags) {
  const kept = themes.filter(theme => featured.includes(theme) || ['opening', 'middlegame', 'endgame', 'short', 'long', 'veryLong', 'oneMove', 'crushing', 'advantage', 'equality', 'mate'].includes(theme))
  const opening = phase === 'opening' && openingTags ? openingTags.split(' ')[0].replaceAll('_', ' ') : undefined
  return opening ? [id, fen, moves, rating, kept.join(' '), opening] : [id, fen, moves, rating, kept.join(' ')]
}

puzzles.sort((a, b) => a[3] - b[3])
writeFileSync(output, JSON.stringify(puzzles))
console.log('Scanned', rows, 'rows; kept', puzzles.length, 'puzzles')
if (easyOnly) console.log('Added', puzzles.length - before, Object.fromEntries([...stepCounts.entries()].sort()))
else console.log(Object.fromEntries([...buckets.entries()].sort()))
if (!easyOnly) console.log(Object.fromEntries(featured.map(theme => [theme, themeCounts.get(theme) || 0])))
