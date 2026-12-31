// Lists every English string the interface translates, so tests can check each locale is complete.
// Run `node scripts/i18n-keys.mjs` to print the keys that a locale is missing.
import { readFileSync, readdirSync } from 'node:fs'
import { endgames, lessons, topics } from '../src/study-data.mjs'
import { firstBlackOpening, starterLessons } from '../src/starter.mjs'
import { phases, puzzleTracks, themeGroups, themes } from '../src/puzzle-data.mjs'
import { onboardingOptions, reviewThemes } from '../src/coach.mjs'
import { accents, boardThemes, levels, modes, palettes, timeControls } from '../src/settings.mjs'
import { openingFamilies, parseOpenings } from '../src/opening-library.mjs'
import { middlegames } from '../src/middlegames.mjs'
import { bundles, sections } from '../src/improve.mjs'

const source = new URL('../src/', import.meta.url)

// String literals inside t(...) and tn(...) calls in the interface code.
function sourceKeys() {
  const keys = new Set()
  for (const file of readdirSync(source).filter(name => /\.(jsx|mjs)$/.test(name))) {
    const text = readFileSync(new URL(file, source), 'utf8')
    for (const match of text.matchAll(/\bt(n?)\(/g)) {
      // tn(count, singular, plural): only the plural form is a key.
      let depth = 0, index = match.index + match[0].length - 1, quote = null, literal = '', inVars = 0, skip = match[1] ? 1 : 0
      for (; index < text.length; index++) {
        const char = text[index]
        if (quote) {
          if (char === '\\') { literal += text[++index]; continue }
          if (char === quote) {
            if (!inVars && depth === 1 && skip) skip--
            else if (!inVars && /[A-Za-z]/.test(literal) && !literal.endsWith(' ') && (/[\s{.?!…’]/.test(literal) || /^[A-Z]/.test(literal))) keys.add(literal)
            quote = null
          } else literal += char
          continue
        }
        if (char === "'") { quote = char; literal = ''; continue }
        if (char === '(') depth++
        else if (char === ')' && --depth === 0) break
        else if (char === '{') inVars++
        else if (char === '}') inVars--
      }
    }
  }
  return keys
}

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1)
const lessonText = lesson => [lesson.name, lesson.description, lesson.summary, lesson.category,
  ...Object.values(lesson.notes || {}), ...(lesson.exercises || []).map(step => step.note)]

// Move explanations are built from templates outside t() calls: every sentence in explain.mjs, move-coach.mjs, game-report.mjs, progress.mjs
// and time-use.mjs, and
// section titles and points written as `title: '…'`, `text: '…'` or moveSection(…, '…') in the screens.
function explanationKeys() {
  const keys = new Set()
  const explain = ['explain.mjs', 'move-coach.mjs', 'game-report.mjs', 'progress.mjs', 'time-use.mjs'].map(file => readFileSync(new URL(file, source), 'utf8')).join('\n').replace(/^\s*\/\/.*$/gm, '')
  for (const [, literal] of explain.matchAll(/'((?:[^'\\]|\\.)*)'/g)) {
    if (/^[A-Z{]/.test(literal) && / /.test(literal) && /[a-z]/.test(literal.replace(/\{[^}]*\}/g, ''))) keys.add(literal)
  }
  for (const file of readdirSync(source).filter(name => /\.jsx$/.test(name))) {
    const text = readFileSync(new URL(file, source), 'utf8')
    for (const pattern of [/\b(?:title|text): '([^']+)'/g, /moveSection\([^)]*?'([^']*\{move\}[^']*)'/g]) {
      for (const [, literal] of text.matchAll(pattern)) if (/[A-Za-z]/.test(literal.replace(/\{[^}]*\}/g, ''))) keys.add(literal)
    }
  }
  return keys
}

export function translationKeys() {
  const keys = sourceKeys()
  for (const key of explanationKeys()) keys.add(key)
  const add = (...values) => values.flat().filter(value => typeof value === 'string' && value).forEach(value => keys.add(value))
  add([...lessons, ...endgames, ...middlegames, ...starterLessons, firstBlackOpening].flatMap(lessonText))
  add(bundles.flatMap(bundle => [bundle.name, bundle.text, ...bundle.habits, ...bundle.steps.map(step => step.name)]), Object.values(sections).map(section => section.label))
  add(Object.keys(topics), Object.values(topics))
  add(Object.values(phases).flatMap(phase => [phase.label, phase.text]), themeGroups.map(group => group.label))
  add(Object.values(themes).flatMap(theme => [theme.label, theme.text]))
  add(Object.values(puzzleTracks).flatMap(track => [track.label, track.description]))
  add(onboardingOptions.map(option => option.label), Object.keys(reviewThemes))
  add([boardThemes, modes, levels, timeControls].flatMap(Object.values), [palettes, accents].flatMap(map => Object.values(map).map(item => item.label)))
  add(['rapid', 'blitz', 'bullet', 'daily', 'sample', 'mix', ...Object.keys(levels)].map(capitalize))
  add(openingFamilies(parseOpenings('abcde'.split('').map(volume => readFileSync(new URL('../data/' + volume + '.tsv', import.meta.url), 'utf8')))).map(family => family.name))
  return [...keys].sort()
}

// Strings that come from outside the interface code: the main process and saved data.
export const externalKeys = [
  '{n} rapid puzzles', '{n} blitz puzzles', '{n} bullet puzzles', '{n} easy puzzles', '{n} puzzles',
  'Sound', 'Layout', 'Board style', 'Board options', 'Pure black background', 's',
  'Used for the interface, lessons and Stockfish’s explanations.', 'How puzzles and practice behave.',
  'Short tones for moves, captures and puzzle results.', 'Each theme has a dark and a light version. The previews show the current mode.',
  'Used for buttons, progress bars, and highlighted items.', 'Automatic sets 5 for new players and 10 for everyone else.',
  'Blitz and bullet puzzles count down.', 'Automatic follows your Chess.com rating, or Lichess when Chess.com has none.', 'Automatic uses the time control you play most.',
  'True black in dark mode. Suits OLED screens.', 'Show only icons in the sidebar.', 'Fewer animations. Windows’ own setting is always respected.',
  'To analyze', 'never', 'Every endgame type, matched to your rating.', 'Opposition, races, and breakthroughs.',
  'Active rooks and cutting off the king.', 'Color complexes and passed pawns.', 'Forks and outposts.', 'Checks and mating nets.',
  'Month', 'Play', 'Next move board', 'Next move chessboard', 'Computer', 'Turn the board to the side to move', 'This game could not be saved.',
  'Home', 'Improve', 'Your games', 'Practice', 'Puzzles', 'Openings', 'Endgames', 'Stats', 'Settings',
  'Board', 'Pieces', 'Interface', 'Training', 'Board colors', 'Coordinates', 'Inside', 'Outside', 'Off', 'Highlight last move',
  'Show legal-move dots', 'Piece animation', 'Fast', 'Normal', 'Slow', 'Show board arrows and hint markers', 'Puzzle orientation',
  'Side to move', 'Always White', 'Piece set', 'Language', 'Interface theme', 'Accent color', 'UI scale', 'Compact sidebar',
  'Reduce motion', 'Play sounds', 'Volume', 'Daily puzzle goal', 'Use puzzle timers', 'Blitz timer', 'Bullet timer',
  'Advance after a solved puzzle', 'Allow hints', 'Analysis depth', 'Deep', 'A few seconds a game. Good for a quick look at many games.', 'About 10 seconds a game on a fast computer. Catches most mistakes and brilliant moves.', 'About half a minute a game on a fast computer. Searches much further and agrees most often with Chess.com.', 'Your level', 'Main time control',
  'Win', 'Loss', 'Draw', 'Study example', 'white', 'black', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king', 'target',
  'Chessboard', 'Game position', 'Practice chessboard', 'Puzzle chessboard', 'Learn chess board', 'Endgame lesson chessboard', 'Middlegame lesson chessboard',
  'Opening lesson chessboard', 'Opening line chessboard', 'Opponent’s move {move}', 'Settings preview chessboard', 'Piece set preview chessboard',
  'Opening setup', 'Other variations', 'Two Knights Defense', 'Evans Gambit', 'Giuoco Piano', 'Giuoco Pianissimo', 'Scotch Gambit',
  'Brilliant', 'Great', 'Best', 'Excellent', 'Good', 'Book', 'Forced', 'Inaccuracy', 'Mistake', 'Miss', 'Blunder',
  '{move} is brilliant', '{move} is a great move', '{move} is best', '{move} is excellent', '{move} is good', '{move} is a book move', '{move} is forced',
  '{move} is an inaccuracy', '{move} is a mistake', '{move} is a missed chance', '{move} is a blunder',
  'Winning', 'Better', 'Equal', 'Worse', 'Losing',
  'Best line', 'Sync Lichess to load your ratings.',
  'Lichess game ratings',
  'Lichess has no rated games for this profile yet.',
  'Puzzles played',
  'Best Puzzle Storm',
  'Best Puzzle Streak',
  'Best Puzzle Racer',
  'Games played',
  'Correspondence',
  'Its imported games, reports and practice results will be deleted from this computer. Favorites, puzzles and lessons stay. The account on {site} is not affected.',
  'Its imported games, reports, puzzles and lessons will be deleted from this computer. Favorites stay. The account on {site} is not affected.',
  'Classical',
  'Chess.com game ratings',
  'Chess.com has no rated games for this profile yet.',
  'Sync Chess.com to load your ratings.',
  'What happens next', 'Your line', 'Engine line', 'Stronger line',
  'Location', 'Joined', 'Last active', 'Followers', 'League', 'Account', 'FIDE rating', 'Mode', 'Current', 'Wins', 'Losses',
  'Draws', 'Win rate', 'Current puzzle rating', 'Highest puzzle rating', 'Lowest puzzle rating', 'Best Puzzle Rush',
  'Daily Puzzle Rush', 'Highest lesson rating', 'Lowest lesson rating', 'Solved', 'Attempts', 'Solve rate', 'Mix streak',
  'Best streak', 'Games imported', 'Games analyzed', 'Practice positions', 'Positions due', 'Learn chess completed',
  'Openings completed', 'Endgames completed', 'Premium', 'Basic', 'Staff', 'Closed', 'Diamond', 'Gold', 'Platinum',
  'Chess960', 'King of the Hill', 'Three-check', 'Crazyhouse', 'Bughouse',
  'Scanning positions', 'Checking key moves', 'Looking for great moves', 'Checking turning points', 'Starting Stockfish',
  'Compare the first opponent reply in each line, then replay the difference on the board.',
  'Look for a check that ends the game immediately.', 'Look for forcing checks that limit the king’s replies.',
  'Before committing, check every forcing reply near your king.',
  'Check what your opponent can capture after your move and whether you get enough material back.',
  'Checkmate — the game is over.', 'This was the only legal move.', 'The only move that works here. Everything else gives something away.', 'A known move from opening theory.',
  'Castling brings the king to safety and connects the rooks.', 'It checks the king and keeps the initiative.',
  'It develops a piece toward the center.', 'A strong sacrifice.', 'This is the move Stockfish picks in this position.',
  'A strong move, very close to the engine’s top choice.', 'A solid move that keeps the balance of the position.',
  'There was a more precise move.', 'This lets the advantage slip.', 'A winning chance was missed here.',
  'This seriously damages the position.',
  'This game could not be analyzed.', 'Analysis requires a finished game.', 'Stockfish did not return an evaluation.',
  'Enter a Chess.com username.', 'Enter a Lichess username.', 'Could not reach Lichess. Check your connection and try again.', 'Lichess could not find that username.',
  'Lichess is limiting requests. Try again in a few minutes.', 'An account sync is already in progress. Try again when it finishes.', 'Chess.com returned an unexpected archive response.', 'Chess.com returned an unexpected games response.',
  'Could not start the update. Try again.', 'Updates are unavailable in this build.', 'Could not check for updates. Try again in a moment.',
  'Could not download the update. Try again.', 'Wait for the current import or analysis to finish before restarting.',
  'Could not reach Chess.com. Check your connection and try again.', 'Chess.com could not find that username or archive.',
  'Chess.com is limiting requests. Try again in a few minutes.', 'In-app updates are available in the installed Windows app.',
  'This build has no update server.', 'An import is in progress.', 'An analysis is in progress.',
  'Only finished games imported from Chess.com or Lichess can be analyzed.', 'Nothing to export.', 'Practice positions must come from a finished, imported game.'
]

export const allKeys = () => [...new Set([...translationKeys(), ...externalKeys])].sort()

if (import.meta.url === `file:///${process.argv[1].replaceAll('\\', '/')}`.replace('file:////', 'file:///')) {
  const { default: ka } = await import('../src/locales/ka.mjs')
  const keys = allKeys()
  const missing = keys.filter(key => !ka.strings[key])
  const unused = Object.keys(ka.strings).filter(key => !keys.includes(key))
  console.log(JSON.stringify(process.argv.includes('--all') ? keys : { missing, unused }, null, 1))
}
