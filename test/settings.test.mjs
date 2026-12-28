import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { restoreStudy, trackAccount } from '../src/accounts.mjs'
import { accentColor, boardThemes, dailyPuzzleGoal, defaults, palettes, pieceSets, readSettings } from '../src/settings.mjs'

test('fills missing and invalid settings while keeping valid preferences', () => {
  assert.deepEqual(readSettings(), defaults)
  const settings = readSettings({ board: { theme: 'lavender', coordinates: 'invalid', legalDots: false, hidden: 'ignored' },
    pieces: { set: '../untrusted' }, interface: { theme: 'system', scale: 125, volume: 101 }, training: { dailyGoal: 4, timer: false } })
  assert.deepEqual(settings, {
    board: { ...defaults.board, theme: 'lavender', legalDots: false }, pieces: defaults.pieces,
    interface: { ...defaults.interface, mode: 'system', scale: 125 }, training: { ...defaults.training, timer: false }
  })
  assert.equal(dailyPuzzleGoal(settings, 'starter'), 5)
  assert.equal(dailyPuzzleGoal(readSettings({ training: { dailyGoal: 45 } }), 'starter'), 45)
})

test('loads old study files and keeps settings global when switching Chess.com accounts', () => {
  const old = restoreStudy(JSON.parse('{"username":"first","puzzles":{"rating":1250}}'))
  assert.equal(old.username, 'first')
  assert.equal(old.puzzles.tracks.mix.rating, 1250)
  assert.deepEqual(old.settings, defaults)
  const settings = readSettings({ board: { theme: 'blue' } })
  const second = trackAccount({ ...old, settings }, 'second', null)
  assert.equal(second.settings, settings)
  assert.equal(second.profiles['@first'].settings, undefined)
  assert.equal(trackAccount(second, 'first', null).settings, settings)
})

test('every board style and piece set is available as a saved preference with local artwork', () => {
  const styles = readFileSync(new URL('../src/theme.css', import.meta.url), 'utf8')
  for (const theme of Object.keys(boardThemes)) {
    assert.equal(readSettings({ board: { theme } }).board.theme, theme)
    if (theme !== defaults.board.theme) assert.ok(styles.includes(`data-board-theme='${theme}'`))
  }
  for (const set of Object.keys(pieceSets)) {
    assert.equal(readSettings({ pieces: { set } }).pieces.set, set)
    for (const side of ['w', 'b']) for (const piece of 'KQRBNP') {
      const file = new URL(`../public/pieces/${set}/${side}${piece}.svg`, import.meta.url)
      assert.match(readFileSync(file, 'utf8'), /<svg\b/)
    }
  }
})

test('moves the old light/dark choice and accents into themes', () => {
  const ui = readSettings({ interface: { theme: 'light', accent: 'mint' } }).interface
  assert.equal(ui.mode, 'light')
  assert.equal(ui.accent, 'green')
  assert.equal(ui.palette, 'lilac')
  assert.equal(readSettings({ interface: { theme: 'dark', accent: 'lavender' } }).interface.accent, 'theme')
  assert.equal(readSettings({ interface: { palette: 'mono', pureBlack: true } }).interface.pureBlack, true)
  assert.equal(readSettings({ interface: { palette: 'neon' } }).interface.palette, 'lilac')
  // Nord and then Gold were defaults before the current look. Saved back then they move to Lilac; chosen since, they stay.
  assert.equal(readSettings({ interface: { mode: 'dark', palette: 'nord' } }).interface.palette, 'lilac')
  assert.equal(readSettings({ interface: { mode: 'dark', palette: 'gold', look: 2 } }).interface.palette, 'lilac')
  assert.equal(readSettings({ interface: { mode: 'dark', palette: 'nord', look: 2 } }).interface.palette, 'nord')
  assert.equal(readSettings({ interface: { mode: 'dark', palette: 'gold', look: 3 } }).interface.palette, 'gold')
  assert.equal(readSettings({ board: { theme: 'wood' }, interface: { look: 2 } }).board.theme, 'lavender')
  assert.equal(readSettings({ board: { theme: 'wood' }, interface: { look: 3 } }).board.theme, 'wood')
  assert.equal(readSettings({ board: { theme: 'blue' }, interface: { look: 2 } }).board.theme, 'blue')
  assert.equal(readSettings({ interface: { mode: 'dark', palette: 'ocean' } }).interface.palette, 'ocean')
})

test('the theme accent follows the palette and gets darker in light mode', () => {
  for (const palette of Object.keys(palettes)) {
    const dark = accentColor({ palette, accent: 'theme' }, 'dark')
    const light = accentColor({ palette, accent: 'theme' }, 'light')
    assert.equal(dark.h, palettes[palette].accent.h)
    assert.ok(light.l < dark.l)
  }
  assert.deepEqual(accentColor({ palette: 'ocean', accent: 'white' }, 'dark'), { h: 0, c: 0, l: 0.94 })
})

test('analysis depth defaults to normal and rejects unknown values', () => {
  assert.equal(defaults.training.analysisDepth, 'normal')
  assert.equal(readSettings({ training: { analysisDepth: 'deep' } }).training.analysisDepth, 'deep')
  assert.equal(readSettings({ training: { analysisDepth: 'extreme' } }).training.analysisDepth, 'normal')
})
