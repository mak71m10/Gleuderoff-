import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { applyVekaDetail } from './veka-detail.mjs'
import { ORGAN_ID, STATE_ID } from './lore/veka.mjs'

const original = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
// мир уже собран вместе со страной: убираем её записи, чтобы проверять установку на «старый» мир
for (const [k, pre] of [['entries', 'lore-gv-'], ['places', 'lore-gv-'], ['armies', 'lore-army-gv-']]) original[k] = (original[k] ?? []).filter((x) => !x.id.startsWith(pre))
const world = structuredClone(original)
const result = applyVekaDetail(world)
const getCountry = (data) => data.states.find((state) => state.id === STATE_ID)
const country = getCountry(world)
const provinces = world.provinces.filter((province) => province.owners.at(-1)?.[1] === STATE_ID)
assert.equal(provinces.length, 21)
assert.ok(provinces.every((province) => !province.coastal && province.description))
assert.deepEqual(world.provinces.map(({ owners, settlement }) => [owners, settlement]),
  original.provinces.map(({ owners, settlement }) => [owners, settlement]))
assert.deepEqual(world.states.filter((s) => s.id !== STATE_ID), original.states.filter((s) => s.id !== STATE_ID))
assert.equal(world.places.find((place) => place.id === country.base.capitalId).base.name, 'Дальенберг')
assert.equal(country.base.military.navy, undefined)

const entries = new Map(world.entries.filter(({ id }) => id.startsWith('lore-gv-')).map((entry) => [entry.id, entry]))
assert.equal(entries.size, result.entries)
const people = [...entries.values()].filter((entry) => entry.kind === 'character')
assert.equal(people.length, 18)
assert.ok(people.every(({ base }) => base.image.endsWith('.webp') && existsSync('resources/default-world/' + base.image)))
for (const { base } of entries.values()) assert.ok(Object.values(base.links).every((id) => entries.has(id)))
for (const patch of country.history.map(({ patch }) => patch)) assert.ok(!patch.rulerId || entries.has(patch.rulerId))
for (const post of country.base.military.formations) {
  assert.ok(provinces.some(({ id }) => id === post.base))
  assert.ok(entries.has(post.cmd.entryId))
}
assert.deepEqual(country.base.military.companies, getCountry(original).base.military.companies)

const firstPass = JSON.stringify(world)
applyVekaDetail(world)
assert.equal(JSON.stringify(world), firstPass)

const { outputFiles } = await build({
  stdin: { contents: "export { evaluateRoadVow } from './src/renderer/src/components/RoadVow'; export { migrateVeka } from './src/main/vekaMigration'", resolveDir: process.cwd() },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false,
})
const bundle = { exports: {} }
Function('exports', 'module', outputFiles[0].text)(bundle.exports, bundle)
const { evaluateRoadVow, migrateVeka } = bundle.exports
const data = entries.get(ORGAN_ID).base.roadVow
const open = (report, trial = false) => evaluateRoadVow(data, report, trial).routes.filter((route) => route.operating).map(({ id }) => id)
assert.deepEqual(data.reports.map((report) => open(report)), [
  ['salt', 'east'], ['east'], ['salt', 'east'], ['salt', 'east'], ['east'], ['salt', 'east'], ['east'],
])
const current = data.reports.at(-1)
assert.equal(current.date, world.calendar.present)
assert.deepEqual(open(current, true), ['shelter', 'east'])
const reroute = evaluateRoadVow(data, current, true).routes.find(({ id }) => id === 'shelter')
assert.equal(reroute.authority.holderId, 'lore-gv-ruta')
const beds = (province, beds) => ({ ...current, posts: current.posts.map((post) => post.province === province ? { ...post, beds } : post) })
assert.deepEqual(open(beds(4026, 8), true), ['shelter', 'east'])
assert.deepEqual(open(beds(4026, 7), true), ['east'])
assert.deepEqual(open(beds(3975, 7), true), [])

const saved = structuredClone(original)
const savedCountry = getCountry(saved)
const savedProvince = saved.provinces.find(({ id }) => id === 3975)
savedCountry.base.econ.treasury = 2295
savedCountry.base.military.orders = [{ id: 'my-order' }]
savedProvince.description = 'Моя запись'
const portrait = structuredClone(people.find(({ id }) => id === 'lore-gv-irma'))
portrait.base.image = 'custom.webp'
saved.entries = saved.entries.filter(({ id }) => id !== portrait.id)
saved.entries.push(portrait)
migrateVeka(saved, world)
assert.equal(savedProvince.description, 'Моя запись')
assert.equal(savedCountry.base.econ.treasury, 2295)
assert.equal(savedCountry.base.military.orders[0].id, 'my-order')
assert.equal(saved.entries.find(({ id }) => id === portrait.id).base.image, 'custom.webp')
assert.ok(saved.entries.find(({ id }) => id === ORGAN_ID).base.roadVow)
assert.equal(savedCountry.base.capitalId, country.base.capitalId)
const merged = JSON.stringify(saved)
migrateVeka(saved, world)
assert.equal(JSON.stringify(saved), merged)
console.log('Горы Века:', result, '— история, пороги, обход, гарнизоны и миграция проверены')
