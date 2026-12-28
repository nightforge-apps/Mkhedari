import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'

// The donation feature was removed for good. This test keeps it from coming back by accident.
const banned = /donat|kisa\.ge|patreon|buymeacoffee|ko-fi|შემოწირ|пожертвован/i

test('the app has no donation links, buttons or wording', () => {
  const root = new URL('../', import.meta.url)
  const files = ['desktop', 'src'].flatMap(folder => readdirSync(new URL(folder + '/', root), { recursive: true })
    .filter(name => /\.(mjs|cjs|jsx|css)$/.test(name)).map(name => folder + '/' + name.replaceAll('\\', '/')))
  assert.ok(files.length > 40)
  for (const file of [...files, 'README.md', 'index.html', 'package.json']) {
    assert.doesNotMatch(readFileSync(new URL(file, root), 'utf8'), banned, file)
  }
})
