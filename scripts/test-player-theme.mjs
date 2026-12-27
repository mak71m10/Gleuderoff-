// node scripts/test-player-theme.mjs — палитры и шапки без кодов игрока и записи в мир.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { build } from 'esbuild'

const dir = 'src/renderer/src/player/'
const { outputFiles } = await build({
  entryPoints: [dir + 'theme.ts'], bundle: true, write: false, format: 'esm', platform: 'node'
})
const { themeOf, applyTheme } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))
const world = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const now = world.vpi?.date ?? world.calendar.present
const living = world.states.filter(s => (s.from == null || s.from <= now) && (s.to == null || now < s.to))
const css = readFileSync(dir + 'theme.css', 'utf8')
const bytes = ['theme.ts', 'theme.css', 'RealmHeader.tsx'].reduce((n, file) => n + statSync(dir + file).size, 0)
assert(bytes <= 150000, 'Размер оформления превышает 150 КБ')
assert.doesNotMatch(css, /backdrop-filter|\binfinite\b|https?:|@import/)
assert.match(css, /prefers-reduced-motion:\s*reduce/)
assert.equal(living.length, 94)
assert.equal(themeOf(world, null, now), null)
assert.equal(themeOf(world, 'unknown', now), null)

function luminance(hex) {
  assert.match(hex, /^#[a-f\d]{6}$/i)
  const [r, g, b] = hex.slice(1).match(/../g).map(c => {
    const v = parseInt(c, 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return r * 0.2126 + g * 0.7152 + b * 0.0722
}

let minimum = Infinity, weakest, count = 0, portraits = 0
const families = new Set(), variants = new Set(), palettes = new Set()
function check(theme, fg, bg) {
  const a = luminance(theme.vars['--' + fg]), b = luminance(theme.vars['--' + bg])
  const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  const label = [theme.name, fg, bg].join(' / ')
  assert(contrast >= 4.5, label + ' = ' + contrast)
  if (contrast < minimum) { minimum = contrast; weakest = label }
  count++
}

for (const state of living) {
  const t = themeOf(world, state.id, now)
  assert(t?.name && t.motto && t.heraldry && t.region, state.id)
  assert(css.includes('[data-family="' + t.family + '"]'), t.family)
  families.add(t.family)
  variants.add(t.family + '/' + t.ornament.join(''))
  palettes.add(JSON.stringify(t.vars))
  if (t.ruler) {
    assert(t.title && t.portrait, t.name)
    portraits++
  } else assert.equal(t.id, 'c25677b9-d', 'Нет правителя у ' + t.name)

  // Все сочетания текста и тёмных поверхностей, включая самый светлый фон заголовков.
  for (const fg of ['text', 'text-2', 'muted', 'gold', 'gold-2', 'gold-dim', 'realm-light']) {
    for (const bg of ['bg', 'bg-2', 'panel', 'panel-2', 'panel-3', 'realm-deep']) check(t, fg, bg)
  }
  for (const bg of ['realm-active', 'realm-light', 'gold']) check(t, 'bg', bg)
  check(t, 'text', 'realm-dye')
}
assert(families.size >= 10)
assert.equal(variants.size, living.length, 'Повтор орнамента внутри семейства')
assert.equal(palettes.size, living.length, 'Совпадают палитры')

// Знак власти, картина входа и краска у каждой страны свои.
const signs = new Map(living.map(s => [themeOf(world, s.id, now).vars['--sign-mask'], s.base.name]))
assert.equal(signs.size, living.length, 'Повтор знака власти')
for (const s of living) assert(existsSync('src/renderer/src/articles/img/' + s.id + '.webp'), 'Нет картины: ' + s.base.name)
const lab = (hex) => {
  const [r, g, b] = hex.slice(1).match(/../g).map(c => { const v = parseInt(c, 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
  const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
const away = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]))
const all = living.map(s => themeOf(world, s.id, now))
for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) if (a.family === b.family) {
  const d = away(a.vars['--realm-dye'], b.vars['--realm-dye']) + away(a.vars['--gold-dim'], b.vars['--gold-dim'])
  assert(d >= 10, 'Почти один цвет: ' + a.name + ' / ' + b.name + ' = ' + d.toFixed(1))
}

// Смена даты, страны и возврат к общему оформлению.
const state = living[0]
const before = themeOf(world, state.id, now)
const later = { ...state, history: [...state.history, { date: now + 1, patch: { fullName: 'Новый двор', color: '#004488' } }] }
const after = themeOf({ ...world, states: [later] }, state.id, now + 1)
assert.equal(after.name, 'Новый двор')
assert.notDeepEqual(before.vars, after.vars)
const style = new Map([['--bg', '#111111']])
const dataset = {}
globalThis.document = { documentElement: { dataset, style: {
  getPropertyValue: k => style.get(k) ?? '', setProperty: (k, v) => style.set(k, v), removeProperty: k => style.delete(k)
} } }
applyTheme(before)
assert.equal(dataset.realm, before.id)
applyTheme(themeOf(world, living[1].id, now))
assert.equal(dataset.realm, living[1].id)
applyTheme(null)
assert.deepEqual(dataset, {})
assert.deepEqual([...style], [['--bg', '#111111']])
console.log(`Стран: ${living.length}, семейств: ${families.size}, портретов: ${portraits}, оформление: ${bytes} байт.`)
console.log(`Проверено пар: ${count}. Минимум: ${minimum.toFixed(2)}:1 (${weakest}).`)
