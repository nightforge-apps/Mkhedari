// Checks that pieces slide and the evaluation bar glides while stepping through a game.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, expect } from '@playwright/test'

const profile = await mkdtemp(join(tmpdir(), 'mkhedari-motion-'))
const app = await _electron.launch({ args: ['.'], env: { ...process.env, CHESS_STUDY_TEST_PROFILE: profile } })
try {
  const page = await app.firstWindow()
  // Prefer the built-in display, so checks stay off the main monitor.
  await app.evaluate(({ BrowserWindow, screen }) => {
    const display = screen.getAllDisplays().find(item => item.internal)
    if (display) BrowserWindow.getAllWindows()[0].setBounds(display.workArea)
  })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('.language-switch button[lang="en"]').click()

  // Presses a key and samples every piece and the bar on each frame until nothing has moved for 300 ms.
  const record = key => page.evaluate(key => new Promise(resolve => {
    const nodes = [...document.querySelectorAll('.piece:not(.gone)')]
    const bar = document.querySelector('.eval-white')
    const spot = node => { const r = node.getBoundingClientRect(); return Math.round(r.x) + ',' + Math.round(r.y) }
    const frames = []
    let changed = performance.now()
    let before = ''
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    const sample = () => {
      frames.push({ pieces: nodes.map(spot), bar: Math.round(bar.getBoundingClientRect().height) })
      const now = JSON.stringify(frames.at(-1))
      if (now !== before) { before = now; changed = performance.now() }
      if (performance.now() - changed < 300) requestAnimationFrame(sample)
      else resolve({
        piece: Math.max(...nodes.map((_, i) => new Set(frames.map(frame => frame.pieces[i])).size)),
        bar: new Set(frames.map(frame => frame.bar)).size,
        heights: frames.map(frame => frame.bar)
      })
    }
    requestAnimationFrame(sample)
  }), key)

  await page.getByRole('button', { name: 'Your games' }).click()
  await page.getByRole('button', { name: 'Try a sample' }).click()
  await expect(page.locator('.accuracy-ring')).toHaveCount(2, { timeout: 30000 })
  await page.keyboard.press('Home')
  const steps = []
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft']) {
    const { piece, bar, heights } = await record(key)
    steps.push({ key, piece, bar, from: heights[0], to: heights.at(-1) })
  }
  console.table(steps)
  for (const step of steps) {
    assert.ok(step.piece > 4, 'The moved piece should slide, not jump')
    if (Math.abs(step.from - step.to) > 8) assert.ok(step.bar > 4, 'The evaluation bar should glide, not jump')
  }
  assert.ok(steps.some(step => step.bar > 4), 'The evaluation bar should move during the sample game')

  // On the analysis board the bar waits at the last score while Stockfish thinks, instead of dipping to the middle.
  await page.locator('.sidebar').getByRole('button', { name: 'Analysis board' }).click()
  await page.getByRole('textbox', { name: 'Paste PGN' }).fill('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/8/QQ2K3 w - - 0 1"]\n\n1. Qa7 Kf8 2. Qbb7 Kg8 *')
  await page.getByRole('button', { name: 'Import PGN', exact: true }).click()
  const label = page.locator('.eval-label')
  await expect(label).toHaveText(/^M/, { timeout: 15000 })
  await page.waitForTimeout(600)
  const full = await page.locator('.eval-bar').evaluate(bar => bar.clientHeight)
  const { piece, heights } = await record('ArrowRight')
  assert.ok(piece > 4, 'Pieces should slide on the analysis board')
  assert.ok(Math.min(...heights) > full * .9, 'The bar should not dip to the middle while Stockfish thinks')
  console.log('Motion checks passed')
} finally {
  await app.close()
  await rm(profile, { recursive: true, force: true })
}
