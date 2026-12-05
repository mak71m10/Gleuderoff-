// Проверка комплекта Одзукавы на копии данных в памяти.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { applyOzukawaDetail } from './ozukawa-detail.mjs'
import { ORGAN_ID, STATE_ID } from './lore/ozukawa.mjs'

const original = JSON.parse(readFileSync(process.argv[2] ?? 'resources/default-world/world.json', 'utf8'))
// мир уже собран вместе со страной: убираем её записи, чтобы проверять установку на «старый» мир
for (const [k, pre] of [['entries', 'lore-oz-'], ['places', 'lore-oz-'], ['armies', 'lore-army-oz-']]) original[k] = (original[k] ?? []).filter((x) => !x.id.startsWith(pre))
const world = structuredClone(original)
const result = applyOzukawaDetail(world)
const country = world.states.find((s) => s.id === STATE_ID)
const originalCountry = original.states.find((s) => s.id === STATE_ID)
const organ = world.entries.find((e) => e.id === ORGAN_ID)
const { reports, width, maxGap } = organ.base.tideWindows
const provinces = world.provinces.filter((p) => p.owners?.at(-1)?.[1] === STATE_ID)
const stringify = JSON.stringify(world)
applyOzukawaDetail(world)
assert.equal(JSON.stringify(world), stringify, 'Второй прогон сохраняет те же данные')
assert.equal(result.settlements, 24)
assert.equal(provinces.length, 24)
assert.ok(provinces.every((p) => p.coastal && p.description && p.settlement))
assert.deepEqual(world.provinces.map((p) => p.owners), original.provinces.map((p) => p.owners))
assert.deepEqual(world.states.filter((s) => s.id !== STATE_ID), original.states.filter((s) => s.id !== STATE_ID))
assert.deepEqual(world.places.filter((p) => !p.id.startsWith('lore-oz-')), original.places.filter((p) => !p.id.startsWith('lore-oz-')))
assert.deepEqual(world.armies.filter((a) => !a.id.startsWith('lore-army-oz-')), original.armies.filter((a) => !a.id.startsWith('lore-army-oz-')))

const records = world.entries.filter((e) => e.id.startsWith('lore-oz-'))
const ids = new Set(records.map((e) => e.id))
assert.equal(records.length, ids.size)
for (const record of records) {
  for (const id of Object.values(record.base.links)) assert.ok(ids.has(id), `Ссылка ${id}`)
  if (record.kind !== 'character') continue
  assert.ok(existsSync(`resources/default-world/${record.base.image}`) && record.base.image.endsWith('.webp'))
}
assert.ok(country.base.rulerId && ids.has(country.base.rulerId))
assert.ok(reports.every((report) => ids.has(report.keeperId)))
assert.ok(world.places.some((p) => p.id === country.base.capitalId && p.base.type === 'capital'))
assert.ok(world.places.some((p) => p.id === 'lore-oz-sokokihara' && p.base.type === 'ruins'))
assert.deepEqual(country.base.military.companies, originalCountry.base.military.companies)
for (const post of [...country.base.military.formations, ...country.base.military.navy.fleets, ...country.base.military.navy.squadrons]) {
  assert.ok(provinces.some((p) => p.id === post.base))
  assert.ok(ids.has(post.cmd.entryId))
}

const { outputFiles } = await build({
  stdin: {
    contents: `export { readTideWindows } from './src/renderer/src/components/TideWindows'
               export { migrateOzukawa } from './src/main/ozukawaMigration'`,
    resolveDir: process.cwd(),
  },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false,
})
const bundle = { exports: {} }
Function('exports', 'module', outputFiles[0].text)(bundle.exports, bundle)
const { readTideWindows, migrateOzukawa } = bundle.exports

assert.deepEqual(reports.map((report) => readTideWindows(report, width, maxGap, false).open),
  [true, false, true, true, true, false, true, false])
const present = reports.at(-1)
assert.equal(present.date, world.calendar.present)
const closed = readTideWindows(present, width, maxGap, false)
assert.equal(closed.tides.filter((tide) => tide.approved).length, 2)
assert.equal(closed.tides[1].gap, 6)
const reopened = readTideWindows(present, width, maxGap, true)
assert.ok(reopened.open)
assert.deepEqual([reopened.tides[1].start, reopened.tides[1].end], [20, 29])
assert.ok(readTideWindows({ ...present, west: [18, 21, 19] }, width, maxGap, false).open)
assert.equal(readTideWindows({ ...present, west: [19, 21, 19] }, width, maxGap, false).open, false)

const migrated = structuredClone(original)
const live = migrated.states.find((s) => s.id === STATE_ID)
const baseline = migrated.provinces.find((province) => province.id === 1020)
live.base.econ.treasury = 4567
live.base.military.orders = [{ id: 'master-order' }]
live.base.military.measures = [{ id: 'master-measure' }]
baseline.description = 'Пользовательская запись'
const customPortrait = structuredClone(records.find((e) => e.id === 'lore-oz-rena'))
customPortrait.base.image = 'custom.webp'
migrated.entries = migrated.entries.filter(({ id }) => id !== customPortrait.id)
migrated.entries.push(customPortrait)
migrateOzukawa(migrated, world)
assert.equal(live.base.capitalId, country.base.capitalId)
assert.equal(live.base.econ.treasury, 4567)
assert.deepEqual(live.base.military.orders, [{ id: 'master-order' }])
assert.deepEqual(live.base.military.measures, [{ id: 'master-measure' }])
assert.equal(baseline.description, 'Пользовательская запись')
assert.equal(migrated.entries.find((e) => e.id === customPortrait.id).base.image, 'custom.webp')
assert.ok(migrated.entries.some((e) => e.id === ORGAN_ID && e.base.tideWindows))
const migratedOnce = JSON.stringify(migrated)
migrateOzukawa(migrated, world)
assert.equal(JSON.stringify(migrated), migratedOnce)
console.log(`Одзукава: ${result.entries} записей, ${result.places} мест, ${result.routes} маршрута. Сверка и миграция прошли.`)
