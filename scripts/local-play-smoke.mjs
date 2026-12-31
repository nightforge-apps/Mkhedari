import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, expect } from '@playwright/test'
import { Chess } from 'chess.js'

const profile = await mkdtemp(join(tmpdir(), 'mkhedari-match-'))
const output = 'test-results/unslop/after'
const app = await _electron.launch({ args: ['.'], env: { ...process.env, CHESS_STUDY_TEST_PROFILE: profile } })
try {
  const page = await app.firstWindow()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const cdp = await page.context().newCDPSession(page)
  const resize = width => cdp.send('Emulation.setDeviceMetricsOverride', {
    width, height: width === 375 ? 812 : 900, deviceScaleFactor: 1, mobile: false
  })
  const button = name => page.getByRole('button', { name, exact: true })
  async function capture(name) {
    if (!process.argv.includes('--screenshots')) return
    await mkdir(output, { recursive: true })
    for (const width of [1440, 375]) {
      await resize(width)
      await page.locator('.workspace').evaluate(el => el.scrollTop = 0)
      await page.screenshot({ path: join(output, name + '-' + width + '.png'), scale: 'css' })
    }
  }
  await resize(1440)
  await page.locator('.language-switch [lang=en]').click()
  await button('Play').click()
  await page.getByRole('radio', { name: 'Two players', exact: true }).click()
  await resize(375)
  const chess = new Chess()
  const board = page.locator('.board[aria-label="Local chessboard"]')
  const sq = square => board.locator('[data-square="' + square + '"]')
  const rect = await board.boundingBox()
  assert.ok(rect.width >= 374 && Math.abs(rect.x) < 1)
  await capture('local-game')
  async function touch(square) {
    await sq(square).scrollIntoViewIfNeeded()
    const pos = await sq(square).boundingBox()
    const point = { x: pos.x + pos.width / 2, y: pos.y + pos.height / 2 }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await sq('e2').focus()
  await page.keyboard.press('ArrowRight')
  await expect(sq('f2')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(sq('f4')).toHaveClass(/possible/)
  await page.keyboard.press('Enter')
  for (const san of 'e4 h5 Nf3 h4 Bc4 h3 O-O g6 a4 Bg7 a5 Nf6 a6 Ng8 axb7 Nf6 bxa8=Q Nc6 Ne5 Bf8 Bxf7#'.split(' ')) {
    const move = chess.move(san)
    if (san === 'Nf3') {
      await sq(move.from).dragTo(sq(move.to))
    } else {
      await touch(move.from)
      await expect(sq(move.from)).toHaveClass(/selected/)
      await expect(sq(move.to)).toHaveClass(/possible/)
      if (move.captured) await expect(sq(move.to)).toHaveClass(/capture/)
      if (san === 'axb7') await capture('local-capture')
      await touch(move.to)
    }
    if (move.promotion) {
      await capture('local-promotion')
      await button('queen').click()
    }
    await expect(page.locator('.match-sheet .move.active')).toContainText(move.san)
    await expect(board.locator('.square.last')).toHaveCount(2)
  }
  await expect(page.locator('.match-result')).toContainText('White wins')
  await expect(page.locator('.match-result')).toContainText('Checkmate')
  await expect(board.locator('.square.check')).toHaveCount(1)
  await capture('local-checkmate')
  await button('Previous move').click()
  await expect(page.locator('.move.active')).toContainText('Bf8')
  await button('Next move').click()
  await expect(page.locator('.move.active')).toContainText('Bxf7#')
  await button('Rematch').click()
  await expect(board.locator('.square').first()).toHaveAttribute('data-square', 'h1')
  await button('Flip board').click()
  await expect(board.locator('.square').first()).toHaveAttribute('data-square', 'a8')
  await touch('e2'); await touch('e4')
  await button('New game').click()
  await expect(page.getByRole('dialog')).toContainText('will end this game')
  await capture('local-new-game')
  await button('Cancel').click()
  await button('Settings').click()
  await button('Play').click()
  await expect(page.locator('.move.active')).toContainText('e4')
  await button('Resign').click()
  await capture('local-resign-confirm')
  await page.getByRole('dialog').getByRole('button', { name: 'Resign', exact: true }).click()
  await expect(page.locator('.match-result')).toContainText('Resignation')
  await button('Rematch').click()
  await button('Offer draw').click()
  await button('Cancel').click()
  await expect(page.locator('.match-result')).toHaveCount(0)
  await button('Offer draw').click()
  await capture('local-draw-offer')
  await button('Accept draw').click()
  await expect(page.locator('.match-result')).toContainText('Draw by agreement')
  await page.clock.install()
  await button('New game').click()
  await page.getByLabel('Time per player').selectOption('1')
  await button('Start game').click()
  await page.clock.fastForward(52000)
  await expect(page.locator('.match-clocks .running.low-time')).toContainText('White')
  await capture('local-low-time')
  await page.clock.fastForward(9000)
  await expect(page.locator('.match-result')).toContainText('Time expired')
  await expect(page.locator('.match-result')).toContainText('Black wins')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(await page.locator('.piece').first().evaluate(el => getComputedStyle(el).transitionDuration), '0s')
  assert.deepEqual(errors, [])
  console.log(chess.pgn(), '\nLocal two-player smoke test passed.')
} finally {
  await app.close()
  await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
}

