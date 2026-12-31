import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Chess } from 'chess.js'
import { trackAccount } from '../src/accounts.mjs'
import { bundleProgress, bundles, currentBundle, fromLichess, lessonsById, nextStep, pickStepPuzzle, playerLevel, readImprove, recordStepPuzzle, recordTest,
  sections, stepPool, stepProgress, testPass, testSize } from '../src/improve.mjs'
import { middlegames } from '../src/middlegames.mjs'
import { endgames, lessons } from '../src/study-data.mjs'

const all = JSON.parse(readFileSync(new URL('../src/puzzles.json', import.meta.url), 'utf8'))
const chesscom = (ratings, extra) => ({ account: { publicStats: { ratingsByMode: Object.fromEntries(Object.entries(ratings).map(([mode, [current, games, lastPlayed = 1000]]) =>
  ['chess_' + mode, { current, lastPlayed, record: { win: games, loss: 0, draw: 0 } }])) } }, ...extra })
const lichess = (ratings, lastOnline = 1000) => ({ lichess: { profile: { lastOnline, publicStats: { ratingsByMode: Object.fromEntries(Object.entries(ratings).map(([mode, [current, games, provisional = false]]) =>
  ['chess_' + mode, { current, provisional, record: { win: games, loss: 0, draw: 0 } }])) } } } })
const finish = bundle => ({
  completed: Object.fromEntries(bundle.steps.flatMap(step => step.kind === 'lesson' ? [step.id] : step.lessons || []).map(id => [id, 1])),
  improve: { last: bundle.id, steps: Object.fromEntries(bundle.steps.filter(step => step.kind === 'puzzles' || step.kind === 'test').map(step =>
    [step.id, step.kind === 'test' ? { best: testPass, passed: true } : { solved: Array.from({ length: step.count }, (_, i) => String(i)) }])) }
})

test('bundles run from 100 to 2200 without a gap, and each trains every part of the game', () => {
  assert.equal(bundles[0].from, 100)
  assert.equal(bundles.at(-1).to, 2200)
  bundles.slice(1).forEach((bundle, index) => assert.equal(bundle.from, bundles[index].to))
  const ids = bundles.flatMap(bundle => bundle.steps.map(step => step.id))
  assert.equal(new Set(ids).size, ids.length, 'every step belongs to one bundle')
  for (const bundle of bundles) {
    for (const section of Object.keys(sections).filter(id => id !== 'basics')) {
      assert.ok(bundle.steps.some(step => step.section === section), `${bundle.id} has no ${section}`)
    }
    for (const step of bundle.steps) {
      for (const id of step.lessons || (step.kind === 'lesson' ? [step.id] : [])) assert.ok(lessonsById[id], `${id} does not exist`)
    }
  }
})

test('beginners have easy puzzles of every kind they practise', () => {
  assert.ok(all.filter(puzzle => puzzle[3] < 800).length >= 1500)
  for (const tag of ['mateIn1', 'mateIn2', 'hangingPiece', 'fork', 'opening', 'middlegame', 'endgame']) {
    assert.ok(all.filter(puzzle => puzzle[3] < 600 && puzzle[4].split(' ').includes(tag)).length >= 75, tag)
  }
})

test('every puzzle set and final test has puzzles to spare', () => {
  for (const bundle of bundles) for (const step of bundle.steps.filter(step => step.kind === 'puzzles')) {
    assert.ok(stepPool(all, step).length >= step.count * 1.5, `${step.id} is too small`)
  }
  for (const bundle of bundles) {
    const step = bundle.steps.at(-1)
    const exclude = []
    for (let position = 0; position < testSize; position++) {
      const puzzle = pickStepPuzzle(all, step, { exclude, position })
      assert.ok(!exclude.includes(puzzle[0]) && puzzle[3] >= step.min && puzzle[3] <= step.max)
      exclude.push(puzzle[0])
    }
  }
})

test('lesson lines are legal and explain every move you play', () => {
  for (const lesson of [...lessons, ...endgames, ...middlegames].filter(lesson => lesson.moves)) {
    const chess = lesson.fen ? new Chess(lesson.fen) : new Chess()
    lesson.moves.forEach((move, index) => {
      const yours = (chess.turn() === 'w') === lesson.white
      assert.equal(chess.move(move).san, move, `${lesson.id}: ${move}`)
      if (yours && middlegames.includes(lesson)) assert.ok(lesson.notes[index], `${lesson.id} has no note for ${move}`)
    })
  }
})

test('Lichess ratings are read on the Chess.com scale', () => {
  assert.equal(fromLichess(1555, 'blitz'), 1200)
  assert.equal(fromLichess(1850, 'rapid'), 1400)
  assert.equal(fromLichess(300, 'rapid'), 100)
  assert.equal(fromLichess(3200, 'bullet'), 3000)
  for (const speed of ['bullet', 'blitz', 'rapid', 'classical', 'correspondence']) {
    for (let rating = 400; rating < 2900; rating += 50) assert.ok(fromLichess(rating, speed) <= fromLichess(rating + 50, speed))
  }
})

test('your level uses both sites, with the time control you play most on each', () => {
  const both = playerLevel({ ...chesscom({ rapid: [900, 100], bullet: [500, 5] }), ...lichess({ blitz: [1555, 100], rapid: [2200, 3] }) })
  assert.deepEqual(both.sources.map(source => [source.site, source.mode, source.level]), [['chesscom', 'rapid', 900], ['lichess', 'blitz', 1200]])
  assert.equal(both.rating, 1050)
  assert.equal(playerLevel(lichess({ blitz: [1555, 40] })).rating, 1200)
  assert.equal(playerLevel(chesscom({ rapid: [130, 4] })).rating, 130)
  // A site you barely play counts for less, and provisional ratings do not count at all.
  assert.equal(playerLevel({ ...chesscom({ rapid: [900, 100] }), ...lichess({ blitz: [1555, 10] }) }).rating, 927)
  assert.equal(playerLevel({ ...chesscom({ rapid: [900, 100] }), ...lichess({ blitz: [2400, 4, true] }) }).rating, 900)
  // A rating left alone for years does not hold the other site back.
  assert.equal(playerLevel({ ...chesscom({ rapid: [400, 90, 1000] }), ...lichess({ blitz: [1555, 100] }, 1000 + 2 * 365 * 86400) }).rating, 1200)
  // The time control chosen in Settings comes first.
  assert.equal(playerLevel(chesscom({ rapid: [900, 100], blitz: [700, 20] }, { settings: { training: { timeControl: 'blitz' } } })).rating, 700)
  assert.equal(playerLevel({}), null)
})

test('the recommended bundle matches your level and moves on when you finish it', () => {
  const recommended = rating => currentBundle({ rating }, {}, {}).bundle.id
  assert.deepEqual([50, 100, 399, 400, 1299, 1300, 1900, 2600].map(recommended), ['100', '100', '100', '400', '1000', '1300', '1900', '1900'])
  const { completed, improve } = finish(bundles[0])
  assert.equal(bundleProgress(bundles[0], completed, improve).complete, true)
  assert.equal(nextStep(bundles[0], completed, improve), null)
  assert.equal(currentBundle({ rating: 100 }, completed, improve).bundle.id, '400')
  assert.deepEqual(currentBundle(null, {}, {}), { bundle: null, recommended: false })
  assert.equal(currentBundle(null, {}, { last: '700' }).bundle.id, '700')
})

test('the next step finishes what you started, then rotates through the sections and ends with the test', () => {
  const [first, second] = bundles
  assert.equal(nextStep(first, {}, {}).section, 'basics')
  let completed = {}, improve = readImprove()
  const order = []
  for (let step; (step = nextStep(second, completed, improve)); order.push(step.section)) {
    if (step.kind === 'lesson') completed = { ...completed, [step.id]: 1 }
    else if (step.kind === 'test') improve = recordTest(improve, step, testPass)
    else for (let index = 0; index < step.count; index++) {
      improve = recordStepPuzzle(improve, step, step.id + index)
      if (index < step.count - 1) assert.equal(nextStep(second, completed, improve), step)
    }
  }
  assert.deepEqual(order.slice(0, 4), ['tactics', 'openings', 'middlegame', 'endgames'])
  assert.equal(order.length, second.steps.length)
  assert.equal(order.at(-1), 'test')
})

test('puzzles count once, and a failed test never takes back a pass', () => {
  const step = bundles[1].steps.find(step => step.kind === 'puzzles')
  const once = recordStepPuzzle(undefined, step, 'a')
  assert.equal(stepProgress(step, {}, recordStepPuzzle(once, step, 'a')).count, 1)
  assert.equal(once.last, bundles[1].id)
  const final = bundles[1].steps.at(-1)
  const failed = recordTest(once, final, testPass - 1)
  assert.equal(stepProgress(final, {}, failed).done, false)
  const later = recordTest(recordTest(failed, final, testPass), final, 2)
  assert.deepEqual(later.steps[final.id], { best: testPass, passed: true })
})

test('a set serves new puzzles from easy to hard and never repeats one you solved', () => {
  const step = bundles[2].steps.find(step => step.kind === 'puzzles')
  const pool = stepPool(all, step).sort((a, b) => a[3] - b[3])
  const first = pickStepPuzzle(all, step, { random: () => 0 })
  const last = pickStepPuzzle(all, step, { position: step.count - 1, random: () => 0 })
  assert.equal(first[3], pool[0][3])
  assert.equal(last[3], pool.at(-1)[3])
  const seen = Object.fromEntries(pool.slice(1).map(puzzle => [puzzle[0], { ok: true }]))
  assert.equal(pickStepPuzzle(all, step, { seen })[0], pool[0][0])
  assert.notEqual(pickStepPuzzle(all, step, { seen, solved: [pool[0][0]] })[0], pool[0][0])
})

test('bundle progress belongs to the account, and progress without one moves to the first you link', () => {
  const step = bundles[1].steps.find(step => step.kind === 'puzzles')
  const guest = { username: '', games: [], reports: {}, attempts: {}, completed: {}, profiles: {}, improve: recordStepPuzzle(undefined, step, 'a') }
  const first = trackAccount(guest, 'first', null)
  assert.deepEqual(first.improve, guest.improve)
  const second = trackAccount(first, 'second', null)
  assert.deepEqual(second.improve, { last: null, steps: {} })
  assert.deepEqual(trackAccount(JSON.parse(JSON.stringify(second)), 'first', null).improve, guest.improve)
  const joined = trackAccount({ ...second, username: '', improve: recordStepPuzzle(undefined, step, 'b') }, 'first', null)
  assert.deepEqual(joined.improve.steps[step.id].solved.sort(), ['a', 'b'])
})
