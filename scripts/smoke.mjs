import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, expect } from '@playwright/test'
import { Chess } from 'chess.js'

const profile = await mkdtemp(join(tmpdir(), 'chess-study-'))
const errors = []
const app = await _electron.launch({ args: ['.'], env: { ...process.env, CHESS_STUDY_TEST_PROFILE: profile } })

try {
  const page = await app.firstWindow()
  page.on('pageerror', error => errors.push(error.message))
  // The app starts in Georgian; these checks read the English interface.
  await page.locator('.language-switch button[lang="en"]').click()
  await expect(page.getByRole('heading', { name: /^Good (morning|afternoon|evening)/ })).toBeVisible()
  await expect(page.locator('.play-card img').first()).toHaveJSProperty('complete', true)
  assert.ok(await page.locator('.play-card img').first().evaluate(image => image.naturalWidth > 0))
  await mkdir('test-results', { recursive: true })
  await page.screenshot({ path: 'test-results/overview.png' })

  for (const site of ['Chess.com', 'Lichess']) {
    await page.locator('.connect-panel').getByRole('radio', { name: site }).click()
    await expect(page.locator('.connect-panel').getByRole('textbox', { name: site + ' username' })).toBeVisible()
    await page.locator('.sidebar').getByRole('button', { name: site + ' · Connect account' }).click()
    await expect(page.getByRole('dialog').getByRole('radio', { name: site })).toHaveAttribute('aria-checked', 'true')
    await page.getByRole('dialog').getByRole('button', { name: 'Connect account' }).click()
    await expect(page.getByRole('dialog').getByRole('textbox', { name: site + ' username' })).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  }

  // Without a rating the main page offers every bundle; the first one starts with the pieces.
  await page.locator('.plan-card').getByRole('button', { name: 'Choose a bundle' }).click()
  await expect(page.locator('.bundle-row')).toHaveCount(7)
  await page.getByRole('button', { name: /^100–400/ }).click()
  await page.getByRole('button', { name: /^How the pieces move/ }).click()
  const learnBoard = page.locator('.board[aria-label="Learn chess board"]')
  for (const [from, to] of [['e2', 'e4'], ['e4', 'e5'], ['e4', 'd5']]) {
    await expect(learnBoard.locator('[data-square="' + to + '"]')).toHaveAccessibleName(/target/)
    for (const square of [from, to]) await learnBoard.locator('[data-square="' + square + '"]').click()
  }
  await page.getByRole('button', { name: 'Start three puzzles' }).click()
  await expect(page.locator('.board[aria-label="Puzzle chessboard"]')).toBeVisible()
  await page.getByRole('button', { name: '100–400 · First steps' }).click()
  await expect(page.locator('.bundle-section')).toHaveCount(7)
  await page.screenshot({ path: 'test-results/bundle.png' })

  await page.getByRole('button', { name: 'Your games' }).click()
  await page.getByRole('button', { name: 'Try a sample' }).click()
  await expect(page.getByRole('heading', { name: 'Study example' })).toBeVisible()
  await expect(page.locator('.accuracy-ring')).toHaveCount(2, { timeout: 30000 })
  await expect(page.locator('.report-table.tally').getByText('Blunder')).toBeVisible()
  await page.screenshot({ path: 'test-results/report.png' })
  await page.locator('.moment-row').first().click()
  await expect(page.locator('.move-card')).toContainText('Nf6 is a blunder')
  await page.getByRole('button', { name: 'More details', exact: true }).click()
  await expect(page.getByText('After Nf6, Stockfish replies Qxf7#.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Best line', exact: true }).click()
  await page.getByRole('button', { name: 'Next move', exact: true }).click()
  await page.getByRole('button', { name: 'Return to game' }).click()
  // A move of your own starts a line that Stockfish grades.
  await page.getByRole('radio', { name: 'Report' }).click()
  await page.keyboard.press('Home')
  const reviewBoard = page.locator('.board[aria-label="Game position"]')
  for (const square of ['d2', 'd4']) await reviewBoard.locator('[data-square="' + square + '"]').click()
  await expect(page.locator('.move-card')).toContainText('Your line')
  await expect(page.locator('.move-card .class-icon')).toBeVisible({ timeout: 15000 })
  await page.getByRole('radio', { name: 'Engine' }).click()
  await expect(page.locator('.engine-line:not(.waiting)')).toHaveCount(3, { timeout: 15000 })
  await page.getByRole('radio', { name: 'Moves' }).click()
  await page.getByRole('button', { name: 'Return to game' }).click()
  await page.locator('.report-moves .move', { hasText: 'f6' }).last().click()
  await page.screenshot({ path: 'test-results/review.png' })
  await expect(page.locator('.coach-why')).toContainText('checkmate on the very next move: Qxf7#')
  await expect(page.locator('.coach-line.better')).toContainText('Better was')

  const report = await page.evaluate(() => JSON.parse(localStorage.getItem('chess-study-v1')).reports['sample-scholar'])
  const correct = report.moments[0].accepted[0]
  await page.getByRole('button', { name: 'Practice this' }).click()
  await expect(page.getByRole('heading', { name: 'Black to move' })).toBeVisible()
  await page.getByRole('button', { name: 'Hint', exact: true }).click()
  await expect(page.getByText('Before you move, look for the opponent’s forcing checks', { exact: false })).toBeVisible()
  const drillBoard = page.locator('.board[aria-label="Practice chessboard"]')
  for (const square of [correct.slice(0, 2), correct.slice(2, 4)]) {
    await drillBoard.getByRole('button', { name: new RegExp('^' + square + '( |$)') }).click()
  }
  await expect(page.getByText('Good find.', { exact: false })).toBeVisible()
  await expect(page.getByText('0 due · 1 saved position')).toBeVisible()
  const attemptCount = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('chess-study-v1')).attempts)
    .filter(attempt => attempt.streak === 1).length)
  assert.equal(attemptCount, 1)

  await page.getByRole('button', { name: 'Openings', exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Library' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('heading', { name: 'Recommended for you' })).toBeVisible()
  const italianCard = page.locator('.opening-preview-card').filter({ has: page.getByRole('button', { name: /^Italian Game/ }) })
  const thumbnail = italianCard.locator('.board-thumbnail')
  const whitePawns = () => thumbnail.locator('img[src$="/wP.svg"]').evaluateAll(images =>
    images.map(image => [image.style.gridColumn, image.style.gridRow]))
  await expect(italianCard.locator('.opening-preview-move')).toHaveText('3. Bc4')
  await expect(thumbnail.locator('img').first()).toHaveJSProperty('complete', true)
  await expect(thumbnail.locator('img')).toHaveCount(32)
  const { width, height } = await thumbnail.boundingBox()
  assert.ok(Math.abs(width - height) < 1, 'The preview board should be square')
  await italianCard.getByRole('button', { name: 'First move' }).click()
  const initialPawns = await whitePawns()
  await italianCard.getByRole('button', { name: 'Next move', exact: true }).click()
  await expect(italianCard.locator('.opening-preview-move')).toHaveText('1. e4')
  assert.notDeepEqual(await whitePawns(), initialPawns)
  await italianCard.getByRole('button', { name: 'Previous move' }).click()
  await expect(italianCard.locator('.opening-preview-move')).toHaveText('Starting position')
  assert.deepEqual(await whitePawns(), initialPawns)
  await expect(page.getByRole('radio', { name: 'Library' })).toHaveAttribute('aria-checked', 'true')
  await page.screenshot({ path: 'test-results/opening-library.png' })
  await page.getByRole('button', { name: /^Queen's Gambit .*275 lines/ }).click()
  await expect(page.getByRole('button', { name: /^Queen's Gambit Accepted · Opening setup/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Queen's Gambit Declined · Opening setup/ })).toBeVisible()
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await page.getByRole('button', { name: /^Italian Game/ }).click()
  await expect(page.getByRole('radio', { name: 'Lessons' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('heading', { name: 'Italian Game', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Giuoco Pianissimo/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Two Knights Defense/ })).toBeVisible()
  await page.getByRole('radio', { name: 'Play as Black' }).click()
  await page.getByRole('button', { name: /^Evans Gambit/ }).click()
  await page.screenshot({ path: 'test-results/opening-course.png' })
  const evansMoves = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4'
  const evansCard = page.locator('.opening-preview-card').filter({
    has: page.getByRole('button', { name: 'C51 Evans Gambit ' + evansMoves, exact: true })
  })
  await expect(evansCard.locator('.board-thumbnail')).toBeVisible()
  await evansCard.getByRole('button', { name: 'Next move', exact: true }).click()
  await expect(evansCard.locator('.opening-preview-move')).toHaveText('4… Bxb4')
  await evansCard.getByRole('button', { name: 'C51 Evans Gambit ' + evansMoves, exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Example continuation' })).toBeVisible()
  const replay = page.locator('.replay-controls')
  await replay.getByRole('button', { name: 'Last move' }).click()
  await expect(replay.getByRole('button', { name: 'Next move', exact: true })).toBeDisabled()
  await page.screenshot({ path: 'test-results/opening-lesson.png' })
  await page.getByRole('button', { name: 'Practice as Black' }).click()
  const lessonBoard = page.locator('.board[aria-label="Opening lesson chessboard"]')
  const opening = 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4'
  const examples = JSON.parse(await readFile(new URL('../data/opening-examples.json', import.meta.url), 'utf8'))
  const chess = new Chess()
  for (const san of [...opening.split(' '), ...examples[opening]]) {
    const move = chess.move(san)
    if (move.color !== 'b') continue
    for (const square of [move.from, move.to]) {
      await lessonBoard.getByRole('button', { name: new RegExp('^' + square + '( |$)') }).click()
    }
    if (move.san === 'e5') {
      await expect(page.locator('.lesson-panel [role="status"]')).toHaveText('Good move')
      await expect(page.getByRole('heading', { name: 'Next move', exact: true })).toBeVisible()
      await expect(page.locator('.opening-next-move p')).not.toBeEmpty()
      await expect(page.locator('.lesson-panel .explanation')).toHaveCount(0)
      await expect(page.locator('.opening-history')).not.toHaveAttribute('open')
      await page.getByRole('button', { name: 'Show move', exact: true }).click()
      await expect(page.locator('.opening-next-move strong')).toHaveText('Play Nc6.')
      await page.getByRole('button', { name: 'Hide move', exact: true }).click()
      await page.screenshot({ path: 'test-results/opening-practice.png' })
    }
  }
  await expect(page.getByRole('heading', { name: 'Lesson complete' })).toBeVisible()
  await page.getByRole('button', { name: 'Next lesson' }).click()
  await expect(page.getByRole('heading', { name: 'Evans Gambit Accepted', exact: true })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Play as Black' })).toHaveAttribute('aria-checked', 'true')
  await page.reload()
  await page.getByRole('button', { name: 'Openings', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Search openings' }).fill('Italian Game Evans Gambit')
  await page.getByRole('button', { name: 'C51 Evans Gambit Italian Game · ' + evansMoves, exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Lessons' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('button', { name: 'Practice as White' })).toBeVisible()
  await expect(page.getByText('Completed', { exact: true })).toHaveCount(0)
  await page.getByRole('radio', { name: 'Play as Black' }).click()
  await expect(page.getByText('Completed', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Endgames', exact: true }).click()
  await page.getByRole('button', { name: /Avoid a promotion stalemate/ }).click()
  const endgameBoard = page.locator('.board[aria-label="Endgame lesson chessboard"]')
  await endgameBoard.getByRole('button', { name: 'c7 white pawn' }).click()
  await endgameBoard.getByRole('button', { name: 'c8', exact: true }).click()
  await page.getByRole('button', { name: 'queen', exact: true }).click()
  await expect(page.getByText('That is stalemate.', { exact: false })).toBeVisible()
  await endgameBoard.getByRole('button', { name: 'c7 white pawn' }).click()
  await endgameBoard.getByRole('button', { name: 'c8', exact: true }).click()
  await page.getByRole('button', { name: 'rook', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Lesson complete' })).toBeVisible()

  if (process.argv.includes('--live')) {
    await page.getByRole('button', { name: 'Import games', exact: true }).first().click()
    await page.getByRole('textbox', { name: 'Chess.com username' }).fill('hikaru')
    await page.getByRole('dialog').getByRole('button', { name: 'Import games', exact: true }).click()
    await expect(page.getByText('Synced 25 games for hikaru.')).toBeVisible({ timeout: 30000 })
    await expect(page.getByRole('button', { name: 'Analyze 25 games' })).toBeVisible()
    await page.locator('.game-row').first().click()
    await page.getByRole('button', { name: 'Analyze game' }).click()
    await expect.poll(async () => page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('chess-study-v1'))
      return data.reports[data.games[0].id]?.scores.length || 0
    }), { message: 'A live-imported game should have a full analysis report', timeout: 45000 }).toBeGreaterThan(1)
  }

  assert.deepEqual(errors, [])
  console.log('Desktop smoke test passed' + (process.argv.includes('--live') ? ' with live Chess.com import' : '') + '.')
} finally {
  await app.close()
  await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
}
