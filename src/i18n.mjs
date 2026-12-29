import ka from './locales/ka.mjs'

// Every string is keyed by its English text, so a missing translation falls back to English.
export const languages = { ka: 'ქართული', en: 'English' }
export const defaultLanguage = 'ka'
const dictionaries = { ka: ka.strings }
const dynamic = { ka: ka.dynamic }
const pieceNames = { en: { nom: { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' } }, ka: ka.pieces }
const locales = { ka: 'ka-GE', en: 'en-US' }
let current = defaultLanguage

export function setLanguage(language) {
  current = Object.hasOwn(languages, language) ? language : defaultLanguage
  if (globalThis.document) document.documentElement.lang = current
  return current
}
export const language = () => current
export const locale = () => locales[current]

// `{name}` inserts a value; `{name|case}` declines a piece name ({ piece: 'n' }) in languages that need it.
export function pieceName(type, form = 'nom') {
  const names = pieceNames[current] || pieceNames.en
  return (names[form] || names.nom)[type] || pieceNames.en.nom[type]
}
const fill = (text, vars) => vars ? text.replace(/\{(\w+)(?:\|(\w+))?\}/g, (match, key, form) => {
  const value = vars[key]
  if (value && typeof value === 'object' && value.piece) return pieceName(value.piece, form)
  return value ?? match
}) : text

export function t(text, vars) {
  if (typeof text !== 'string') return text
  return fill(dictionaries[current]?.[text] ?? text, vars)
}

// Counted phrases: `tn(3, '{n} game', '{n} games')`. Translations are keyed by the plural
// English form; Georgian keeps the noun singular after a number, so one string is enough.
export function tn(count, one, other, vars) {
  return fill(dictionaries[current]?.[other] ?? (count === 1 ? one : other), { n: count, ...vars })
}

export const formatNumber = value => new Intl.NumberFormat(locale()).format(value)
// Electron's Chromium ships without Georgian date names, so Georgian dates are built here.
const kaWeekdays = ['კვირა', 'ორშაბათი', 'სამშაბათი', 'ოთხშაბათი', 'ხუთშაბათი', 'პარასკევი', 'შაბათი']
const kaWeekdaysShort = ['კვი', 'ორშ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ']
const kaMonths = ['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი']
const kaMonthsShort = ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ']

export function formatGeorgianDate(time, options = {}) {
  const date = new Date(time)
  const pad = value => String(value).padStart(2, '0')
  const clock = options.timeStyle ? ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes()) : ''
  if (options.dateStyle) return `${date.getDate()} ${kaMonthsShort[date.getMonth()]}. ${date.getFullYear()}` + clock
  const parts = []
  if (options.day) parts.push(String(date.getDate()))
  if (options.month) parts.push((options.month === 'long' ? kaMonths : kaMonthsShort)[date.getMonth()])
  const day = parts.join(' ')
  const weekday = options.weekday ? (options.weekday === 'long' ? kaWeekdays : kaWeekdaysShort)[date.getDay()] : ''
  return [weekday, day].filter(Boolean).join(', ') + clock
}

export const formatDate = (time, options) => current === 'ka' ? formatGeorgianDate(time, options) : new Intl.DateTimeFormat(locale(), options).format(time)

// Text written by the analysis engine in the main process (and saved in old reports) is English.
// Each rule matches one sentence; the locale supplies a function that rebuilds it.
const san = '([A-Za-z0-9+#=-]+)'
const piece = '(pawn|knight|bishop|rook|queen|king)'
export const sentenceRules = [
  ['offers', new RegExp(`It offers the ${piece}, and taking it does not work for the opponent\\.`)],
  ['forcesMate', /It forces mate in (\d+)\./],
  ['winsCheck', new RegExp(`It wins the ${piece} with check\\.`)],
  ['wins', new RegExp(`It wins the ${piece}\\.`)],
  ['promotes', new RegExp(`It promotes the pawn to a ${piece}\\.`)],
  ['preferred', new RegExp(`Stockfish slightly preferred ${san}\\.`)],
  ['allowsMateFrom', new RegExp(`It allows mate in (\\d+), starting with ${san}\\.`)],
  ['allowsMate', /It allows mate in (\d+)\./],
  ['missesMate', /It misses a forced mate in (\d+)\./],
  ['leaves', new RegExp(`It leaves the ${piece} to be taken by ${san}\\.`)],
  ['loses', new RegExp(`After ${san}, you lose the ${piece}\\.`)],
  ['wouldWin', new RegExp(`${san} would have won material\\.`)],
  ['evaluation', new RegExp(`It lets the opponent play ${san}, and the evaluation goes from (\\S+) to (\\S+)\\.`)],
  ['bestWas', new RegExp(`Best was ${san}\\.`)],
  ['repliesTaking', new RegExp(`After ${san}, Stockfish replies ${san}, taking a ${piece}\\.`)],
  ['replies', new RegExp(`After ${san}, Stockfish replies ${san}\\.`)],
  ['endsLine', new RegExp(`${san} ends the line immediately\\.`)]
]
const fixedSentences = [
  'Checkmate — the game is over.', 'This was the only legal move.', 'A known move from opening theory.',
  'Castling brings the king to safety and connects the rooks.', 'It checks the king and keeps the initiative.',
  'It develops a piece toward the center.', 'A strong sacrifice.', 'This is the move Stockfish picks in this position.',
  'A strong move, very close to the engine’s top choice.', 'A solid move that keeps the balance of the position.',
  'There was a more precise move.', 'This lets the advantage slip.', 'A winning chance was missed here.',
  'This seriously damages the position.'
]

export function translateText(text) {
  if (typeof text !== 'string' || current === 'en') return text
  if (typeof dictionaries[current][text] === 'string') return dictionaries[current][text]
  let result = text
  for (const sentence of fixedSentences) if (dictionaries[current][sentence]) result = result.replaceAll(sentence, dictionaries[current][sentence])
  for (const [id, pattern] of sentenceRules) {
    const rebuild = dynamic[current]?.[id]
    if (rebuild) result = result.replace(new RegExp(pattern.source, 'g'), (match, ...groups) => rebuild(...groups.slice(0, -2)))
  }
  return result
}
