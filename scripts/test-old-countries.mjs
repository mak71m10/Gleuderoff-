// Проверка доработки Империи, Аргуса, Штирии и Мангениума (v95): экраны «Две печати», «Вексель крови»,
// «Тихие амбары», смена королей Аргуса, миграция мира игрока. Запуск: node scripts/test-old-countries.mjs (после rebuild-world).
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'

const world = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
assert.ok(world.version >= 95)
const entry = (id) => world.entries.find((e) => e.id === id)
const state = (name) => world.states.find((s) => s.base.name === name)

const { outputFiles } = await build({
  stdin: {
    contents: "export { auditStores } from './src/renderer/src/components/Stores'; export { settleNote } from './src/renderer/src/components/BloodNote'; export { checkSeals } from './src/renderer/src/components/Seals'; export { polishOldCountry } from './src/main/countryLoreMigration'; export { powerGuides } from './src/renderer/src/components/powerGuides'",
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false,
})
const bundle = { exports: {} }
Function('exports', 'module', 'require', outputFiles[0].text)(bundle.exports, bundle, (name) => { throw new Error('нужен ' + name) })
const { auditStores, settleNote, checkSeals, polishOldCountry, powerGuides } = bundle.exports
const pick = (data, id) => data.records.flatMap((r) => r.trials ?? []).filter((t) => t.id === id)

// ---- Мангениум: Тихие амбары
const stores = entry('lore-man-council').base.quietStores
assert.ok(stores && entry('lore-man-council').base.advisors.length === 10, 'Совет Десяти сохранён')
assert.equal(stores.records.at(-1).date, world.calendar.present)
for (const r of stores.records.slice(0, -1)) assert.notEqual(auditStores(stores, r.year).outcome, 'exposed', String(r.year))
const now = stores.records.at(-1)
assert.equal(auditStores(stores, 1010).outcome, 'exposed')
const t = (id) => now.trials.filter((x) => x.id === id)
assert.equal(auditStores(stores, 1010, [...t('haul-g'), ...t('haul-m')]).outcome, 'quiet') // 22 → 6, два обоза
assert.equal(auditStores(stores, 1010, [...t('haul-g'), ...t('haul-m'), ...t('haul-n')]).outcome, 'tracks') // третий обоз — колея
assert.equal(auditStores(stores, 1010, [...t('haul-g'), ...t('haul-m'), ...t('early')]).outcome, 'exposed') // не успели
assert.equal(auditStores(stores, 1010, [...t('haul-g'), ...t('haul-m'), ...t('harvest')]).outcome, 'key') // 54+8 ≥ 60
assert.equal(auditStores(stores, 1008, pick(stores, 'visit-gradnets')).outcome, 'exposed')
assert.ok(stores.cities.every((c) => entry(c.entryId)), 'у каждого амбара есть запись хранителя')

// ---- Штирия: Вексель крови
const note = entry('lore-sty-night').base.bloodNote
assert.ok(entry('lore-sty-council') && world.legislatures.some((l) => l.id === 'sty-council'), 'Ночной совет сохранён')
const seq = note.records.map((r) => settleNote(note, r.year).outcome)
assert.deepEqual(seq, ['count', 'count', 'count', 'count', 'count', 'count', 'count', 'dark', 'chamber'])
const n = (id) => note.records.at(-1).trials.filter((x) => x.id === id)
assert.equal(settleNote(note, 1010, n('ritual')).outcome, 'written')
assert.equal(settleNote(note, 1010, n('brukholm')).outcome, 'chamber')
assert.equal(settleNote(note, 1010, n('forgive')).outcome, 'count')
assert.equal(settleNote(note, 1010, n('redeem')).outcome, 'dark')
for (const r of note.records) assert.equal(r.seats.reduce((a, b) => a + b, 0), 36)
assert.ok(note.sides.every((s) => entry(s.entryId)))
assert.equal(state('Графство Штирия').factions.length, 6)

// ---- Империя: Две печати
const seals = entry('lore-seals').base.seals
assert.ok(world.legislatures.some((l) => l.id === 'empire-council' && l.seats === 250), 'Верховный совет на 250 мест сохранён')
assert.equal(checkSeals(seals, 1010).yes, 3)
assert.equal(checkSeals(seals, 1010).outcome, 'valid')
const s = (id) => seals.records.at(-1).trials.filter((x) => x.id === id)
assert.equal(checkSeals(seals, 1010, s('show')).outcome, 'void')
assert.equal(checkSeals(seals, 1010, s('staff')).outcome, 'void')
assert.equal(checkSeals(seals, 1010, s('letter')).yes, 5)
assert.ok(seals.keepers.every((k) => entry(k.entryId)))
assert.ok(state('Империя').base.secret && state('Империя').base.treasury)

// ---- Аргус: смена королей по датам
const argus = state('Корона Аргус')
assert.ok(argus.base.secret)
const reigns = argus.history.filter((h) => h.id.startsWith('lore-ag-reign-'))
assert.ok(reigns.length >= 5)
for (const { patch } of reigns) assert.ok(!patch.rulerId || entry(patch.rulerId), patch.rulerId)
assert.equal(argus.history.filter((h) => h.patch.rulerId).at(-1).patch.rulerId, 'lore-argus-now')

// ---- пометки, справки, ссылки
const mine = world.entries.filter((e) => ['lore-seals', 'lore-emp-how', 'lore-sty-night', 'lore-sty-second-book', 'lore-man-koessen', 'lore-man-hertz'].includes(e.id))
assert.equal(mine.length, 6)
assert.ok(!JSON.stringify(mine).includes('черновик'))
for (const key of ['quietStores', 'bloodNote', 'seals']) assert.ok(powerGuides[key].steps.length >= 2, key)

// ---- миграция мира игрока (мир до доработки — из git)
const old = JSON.parse(execSync('git show HEAD:resources/default-world/world.json', { maxBuffer: 1 << 29 }).toString('utf8'))
old.version = 94
old.entries.find((e) => e.id === 'lore-man-koessen' ) ?? 0
const cfgs = [
  { stateId: 'be9b309a-e', ids: ['lore-seals', 'lore-emp-how', 'lore-council-ten'], organs: [{ id: 'lore-seals', field: 'seals' }] },
  { stateId: 'd79a323f-c', historyPrefix: 'lore-ag-reign-' },
  { stateId: '3d5277e1-a', ids: ['lore-sty-night', 'lore-sty-second-book'], prefixes: ['lore-sty-ev-'], organs: [{ id: 'lore-sty-night', field: 'bloodNote' }] },
  { stateId: 'db02c283-8', ids: ['lore-man-koessen', 'lore-man-hertz'], prefixes: ['lore-man-ev-'], organs: [{ id: 'lore-man-council', field: 'quietStores' }] },
]
const mineOld = old.states.find((x) => x.id === 'be9b309a-e')
mineOld.base.treasury = 'Моя запись казны'
old.entries.find((e) => e.id === 'lore-man-council').base.body += ' (моя правка)'
for (const c of cfgs) polishOldCountry(old, world, c)
assert.deepEqual(old.entries.find((e) => e.id === 'lore-man-council').base.quietStores, stores)
assert.ok(old.entries.find((e) => e.id === 'lore-man-council').base.body.endsWith('(моя правка)'))
assert.deepEqual(old.entries.find((e) => e.id === 'lore-sty-night').base.bloodNote, note)
assert.deepEqual(old.entries.find((e) => e.id === 'lore-seals').base.seals, seals)
assert.equal(old.states.find((x) => x.id === 'be9b309a-e').base.treasury, 'Моя запись казны')
assert.ok(old.states.find((x) => x.id === 'be9b309a-e').base.secret)
assert.ok(old.entries.find((e) => e.id === 'lore-council-ten').base.secret)
assert.equal(old.states.find((x) => x.id === 'd79a323f-c').history.length, argus.history.length)
assert.equal(old.states.find((x) => x.id === '3d5277e1-a').factions.length, 6)
const once = JSON.stringify(old)
for (const c of cfgs) polishOldCountry(old, world, c)
assert.equal(JSON.stringify(old), once, 'повторный запуск ничего не меняет')
console.log('Империя, Аргус, Штирия, Мангениум: механики, миграция v95 проверены')
