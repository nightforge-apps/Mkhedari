import { puzzleTracks } from './puzzle-data.mjs'
import { defaultLanguage, languages } from './i18n.mjs'

export const boardThemes = {
  lavender: 'Lavender', green: 'Classic green', wood: 'Brown wood', blue: 'Blue', gray: 'Gray', contrast: 'High contrast',
  walnut: 'Walnut', marble: 'Marble', midnight: 'Midnight', terracotta: 'Terracotta', snowline: 'Snowline',
  glacier: 'Glacier', tidal: 'Tidal', granite: 'Granite', maple: 'Maple', moss: 'Moss',
  dusk: 'Dusk', papyrus: 'Papyrus', copper: 'Copper', blueprint: 'Blueprint', onyx: 'Onyx'
}
export const pieceSets = {
  cburnett: 'Cburnett', merida: 'Merida', fantasy: 'Fantasy', celtic: 'Celtic', spatial: 'Spatial', rhosgfx: 'RhosGFX', slate: 'Slate',
  club: 'Club', tournament: 'Tournament', engraved: 'Engraved', monument: 'Monument', porcelain: 'Porcelain',
  nordic: 'Nordic', regal: 'Regal', arcade: 'Arcade', carved: 'Carved', contour: 'Contour'
}
export const modes = { dark: 'Dark', light: 'Light', system: 'System' }

// Each theme is a tinted neutral scale (hue h, chroma c) with its own default accent. The interface derives every
// surface from these numbers in OKLCH, in both dark and light mode. Accent l is [dark mode, light mode] lightness.
export const palettes = {
  // Lilac is the logo's own colours: lavender on a deep violet.
  lilac: { label: 'Lilac', h: 287, c: 0.036, accent: { h: 300, c: 0.09, l: [0.82, 0.47] } },
  gold: { label: 'Gold', h: 88, c: 0.007, accent: { h: 84, c: 0.1, l: [0.75, 0.54] } },
  ember: { label: 'Ember', h: 45, c: 0.01, accent: { h: 45, c: 0.115 } },
  ocean: { label: 'Ocean', h: 245, c: 0.016, accent: { h: 235, c: 0.095 } },
  aurora: { label: 'Aurora', h: 175, c: 0.011, accent: { h: 170, c: 0.09 } },
  amethyst: { label: 'Amethyst', h: 292, c: 0.014, accent: { h: 295, c: 0.09 } },
  rose: { label: 'Rosé', h: 10, c: 0.012, accent: { h: 8, c: 0.095 } },
  nord: { label: 'Nord', h: 252, c: 0.014, accent: { h: 232, c: 0.07 } },
  sand: { label: 'Sand', h: 78, c: 0.01, accent: { h: 70, c: 0.085 } },
  mono: { label: 'Mono', h: 0, c: 0, accent: { h: 0, c: 0, l: [0.94, 0.22] } }
}
export const accents = {
  theme: { label: 'Theme colour' },
  coral: { label: 'Coral', h: 22, c: 0.12 }, orange: { label: 'Orange', h: 58, c: 0.12 }, lime: { label: 'Lime', h: 118, c: 0.11 },
  green: { label: 'Green', h: 158, c: 0.1 }, cyan: { label: 'Cyan', h: 220, c: 0.09 }, blue: { label: 'Blue', h: 262, c: 0.11 },
  violet: { label: 'Violet', h: 312, c: 0.11 }, red: { label: 'Red', h: 27, c: 0.15, l: [0.72, 0.52] },
  white: { label: 'Pure white', h: 0, c: 0, l: [0.94, 0.22] }, gray: { label: 'Gray', h: 0, c: 0, l: [0.72, 0.45] }
}
export const accentColor = (settings, mode) => {
  const accent = accents[settings.accent]?.h !== undefined ? accents[settings.accent] : palettes[settings.palette].accent
  const [dark, light] = accent.l || [0.78, 0.5]
  return { h: accent.h, c: accent.c, l: mode === 'light' ? light : dark }
}
export const levels = { auto: 'Automatic', starter: 'Starter', beginner: 'Beginner', improver: 'Improver', club: 'Club', advanced: 'Advanced', expert: 'Expert' }
// How far Stockfish searches when analyzing a game.
export const analysisDepths = { fast: 'Fast', normal: 'Normal', deep: 'Deep' }
export const timeControls = { auto: 'Automatic', rapid: 'Rapid', blitz: 'Blitz', bullet: 'Bullet', daily: 'Daily' }

export const defaults = {
  board: { theme: 'lavender', coordinates: 'inside', lastMove: true, legalDots: true, animation: 'normal', arrows: true, orientation: 'turn' },
  pieces: { set: 'cburnett' },
  interface: { language: defaultLanguage, mode: 'dark', palette: 'lilac', look: 3, pureBlack: false, accent: 'theme', scale: 100, compact: false, reduceMotion: false, sounds: false, volume: 55 },
  training: { dailyGoal: null, timer: true, blitzSeconds: puzzleTracks.blitz.clock.seconds, bulletSeconds: puzzleTracks.bullet.clock.seconds,
    autoAdvance: false, hints: true, level: 'auto', timeControl: 'auto', analysisDepth: 'normal' }
}

const oneOf = (...options) => value => options.includes(value)
const keyOf = options => value => typeof value === 'string' && Object.hasOwn(options, value)
const integer = (min, max) => value => Number.isInteger(value) && value >= min && value <= max
const boolean = value => typeof value === 'boolean'
const validators = {
  board: { theme: keyOf(boardThemes), coordinates: oneOf('inside', 'outside', 'off'), lastMove: boolean, legalDots: boolean,
    animation: oneOf('off', 'fast', 'normal', 'slow'), arrows: boolean, orientation: oneOf('turn', 'white') },
  pieces: { set: keyOf(pieceSets) },
  interface: { language: keyOf(languages), mode: keyOf(modes), palette: keyOf(palettes), look: oneOf(3), pureBlack: boolean, accent: keyOf(accents), scale: integer(90, 125), compact: boolean,
    reduceMotion: boolean, sounds: boolean, volume: integer(0, 100) },
  training: { dailyGoal: integer(5, 50), timer: boolean, blitzSeconds: integer(...puzzleTracks.blitz.clock.range), bulletSeconds: integer(...puzzleTracks.bullet.clock.range),
    autoAdvance: boolean, hints: boolean, level: keyOf(levels), timeControl: keyOf(timeControls), analysisDepth: keyOf(analysisDepths) }
}

// Before themes, `interface.theme` held the mode and there were four accents.
const oldAccents = { lavender: 'theme', mint: 'green', amber: 'orange', blue: 'blue' }
function migrate(saved) {
  let ui = saved?.interface
  if (!ui) return saved
  if (ui.mode === undefined && Object.hasOwn(modes, ui.theme)) ui = { ...ui, mode: ui.theme, accent: oldAccents[ui.accent] ?? ui.accent }
  // The default was Nord, then Gold with a wooden board (look 2), and is now Lilac with a lavender one (look 3).
  // A saved old default moves to the new one; anything picked since stays.
  let { board } = saved
  if (ui.look !== defaults.interface.look) {
    if (ui.palette === (ui.look === 2 ? 'gold' : 'nord')) ui = { ...ui, palette: defaults.interface.palette }
    if (board?.theme === 'wood') board = { ...board, theme: defaults.board.theme }
    ui = { ...ui, look: defaults.interface.look }
  }
  return { ...saved, interface: ui, board }
}

export function readSettings(input) {
  const saved = migrate(input)
  return Object.fromEntries(Object.entries(defaults).map(([section, fields]) => [section,
    Object.fromEntries(Object.entries(fields).map(([key, fallback]) => {
      const value = saved?.[section]?.[key]
      return [key, validators[section][key](value) ? value : fallback]
    }))
  ]))
}

export function dailyPuzzleGoal(settings, level) {
  return settings?.training?.dailyGoal ?? (level === 'starter' ? 5 : 10)
}
