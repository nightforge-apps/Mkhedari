import assert from 'node:assert/strict'
import test from 'node:test'
import { allKeys } from '../scripts/i18n-keys.mjs'
import ka from '../src/locales/ka.mjs'
import { defaultLanguage, languages, setLanguage, t, tn, translateText } from '../src/i18n.mjs'
import { defaults, readSettings } from '../src/settings.mjs'

const placeholders = text => [...new Set([...text.matchAll(/\{(\w+)(?:\|\w+)?\}/g)].map(match => match[1]))].sort()

test('Georgian is the default language and unknown languages fall back to it', () => {
  assert.equal(defaultLanguage, 'ka')
  assert.equal(defaults.interface.language, 'ka')
  assert.deepEqual(Object.keys(languages), ['ka', 'en'])
  // Russian was removed; a profile that used it moves to Georgian.
  assert.equal(readSettings({ interface: { language: 'ru' } }).interface.language, 'ka')
  assert.equal(readSettings({ interface: { language: 'de' } }).interface.language, 'ka')
  assert.equal(readSettings({ interface: { theme: 'light' } }).interface.language, 'ka')
})

test('Georgian translates every interface string with the same placeholders', () => {
  for (const key of allKeys()) {
    const entry = ka.strings[key]
    assert.ok(entry, `Georgian is missing "${key}"`)
    assert.deepEqual(placeholders(entry), placeholders(key), `"${key}" → "${entry}"`)
  }
})

test('counted phrases follow each language', () => {
  setLanguage('ka')
  assert.equal(tn(5, '{n} game', '{n} games'), '5 პარტია')
  setLanguage('en')
  assert.equal(tn(1, '{n} game', '{n} games'), '1 game')
  assert.equal(t('Not translated {x}', { x: 'yet' }), 'Not translated yet')
})

test('rebuilds engine explanations sentence by sentence', () => {
  setLanguage('ka')
  assert.equal(translateText('After Nxe5, you lose the queen. Best was d4.'), 'Nxe5-ის შემდეგ კარგავ ლაზიერს. საუკეთესო იყო d4.')
  assert.equal(translateText('This lets the advantage slip. Best was e4.'), 'ასე უპირატესობა ხელიდან გასხლტა. საუკეთესო იყო e4.')
  setLanguage('en')
  assert.equal(translateText('It wins the knight.'), 'It wins the knight.')
})

test('formats Georgian dates without relying on the runtime having Georgian locale data', async () => {
  const { formatGeorgianDate } = await import('../src/i18n.mjs')
  const time = new Date('2026-12-01T15:04:00').getTime()
  assert.equal(formatGeorgianDate(time, { weekday: 'long', month: 'long', day: 'numeric' }), 'სამშაბათი, 1 დეკემბერი')
  assert.equal(formatGeorgianDate(time, { weekday: 'short' }), 'სამ')
  assert.equal(formatGeorgianDate(time, { month: 'short', day: 'numeric' }), '1 დეკ')
  assert.equal(formatGeorgianDate(time, { dateStyle: 'medium', timeStyle: 'short' }), '1 დეკ. 2026 15:04')
})
