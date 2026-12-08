import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { applyDzanQinDetail } from './dzan-qin-detail.mjs'
import { ORGAN_ID, PERSONS, STATE_ID } from './lore/dzan-qin.mjs'

const original = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const world = structuredClone(original)
const result = applyDzanQinDetail(world)
const country = (data) => data.states.find(({ id }) => id === STATE_ID)
const provinces = world.provinces.filter((province) => province.owners.at(-1)?.[1] === STATE_ID)
const byId = new Map(provinces.map((province) => [province.id, province]))
assert.equal(provinces.length, 58)
assert.equal(result.settlements, provinces.length)
assert.ok(provinces.every(({ description }) => description))
assert.deepEqual(world.provinces.map(({ owners, settlement }) => [owners, settlement]),
  original.provinces.map(({ owners, settlement }) => [owners, settlement]))
assert.deepEqual(world.states.filter(({ id }) => id !== STATE_ID), original.states.filter(({ id }) => id !== STATE_ID))
const capital = world.places.find(({ id }) => id === country(world).base.capitalId)
assert.equal(capital.base.name, 'Тяньян')
assert.equal(capital.innerMapId, byId.get(3291).cityMapId)
assert.ok(world.maps.some(({ id }) => id === capital.innerMapId))
assert.ok(world.entries.some(({ id }) => id === country(world).base.religionId))
assert.equal(world.version, Math.max(original.version ?? 1, 84))

const entries = new Map(world.entries.filter(({ id }) => id.startsWith('lore-dq-')).map((entry) => [entry.id, entry]))
assert.equal(entries.size, result.entries)
const people = [...entries.values()].filter(({ kind }) => kind === 'character')
assert.equal(people.length, PERSONS.length)
assert.ok(people.every(({ base }) => base.image.endsWith('.webp') && existsSync('resources/default-world/' + base.image)))
const houses = [...entries.values()].filter(({ kind }) => kind === 'dynasty')
assert.equal(houses.length, 5)
for (const house of houses) {
  const members = people.filter(({ base }) => base.links.dynasty === house.id)
  assert.ok(members.length >= 3)
  for (const child of members) {
    const { father, mother, spouse } = child.base.links
    for (const parentId of [father, mother].filter(Boolean)) {
      const parent = entries.get(parentId)
      assert.ok(parent && child.from - parent.from >= 16 * 500, child.id)
      assert.ok(parent.to === null || parent.to >= child.from)
    }
    if (spouse) assert.equal(entries.get(spouse)?.base.links.spouse, child.id)
  }
}
for (const { base } of entries.values()) assert.ok(Object.values(base.links).every((id) => entries.has(id)))
for (const { patch } of country(world).history) assert.ok(!patch.rulerId || entries.has(patch.rulerId))
const { companies, formations, navy } = country(world).base.military
assert.deepEqual(companies, country(original).base.military.companies)
assert.equal(formations.length, 16)
for (const unit of [...formations, ...navy.fleets, ...navy.squadrons]) {
  assert.ok(byId.get(unit.base)?.settlement, unit.id)
  assert.equal(unit.cmd.name, entries.get(unit.cmd.entryId)?.base.name)
}
assert.ok([...navy.fleets, ...navy.squadrons].every(({ base }) => byId.get(base).coastal))
assert.equal(navy.squadrons[0].count, 2)

const marches = world.armies.filter(({ id }) => id.startsWith('lore-army-dq-'))
assert.equal(marches.length, 2)
for (const march of marches) {
  const stops = march.waypoints.map(({ x, y }) => provinces.find(({ settlement }) => settlement.x === x && settlement.y === y))
  assert.ok(stops.every((stop, i) => stop && (!i || stop.neighbors.includes(stops[i - 1].id))))
}
const firstPass = JSON.stringify(world)
applyDzanQinDetail(world)
assert.equal(JSON.stringify(world), firstPass)

const { outputFiles } = await build({
  stdin: { contents: "export { evaluateReversePrint } from './src/renderer/src/components/ReversePrint'; export { migrateCountryLore } from './src/main/countryLoreMigration'", resolveDir: process.cwd() },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false,
})
const bundle = { exports: {} }
Function('exports', 'module', outputFiles[0].text)(bundle.exports, bundle)
const { evaluateReversePrint, migrateCountryLore } = bundle.exports
const data = entries.get(ORGAN_ID).base.reversePrint
const statuses = (record, trial) => evaluateReversePrint(record, trial).map(({ status }) => status)
assert.deepEqual(data.records.map(({ term }) => term), [40, 40, 30, 30, 24, 24, 24])
assert.deepEqual(data.records.map((record) => statuses(record)), [
  ['decree', 'decree', 'decree'], ['decree', 'local', 'local'],
  ['decree', 'decree', 'local'], ['local', 'custody', 'decree'],
  ['decree', 'decree', 'local'], ['decree', 'local', 'local'], ['custody', 'decree', 'local'],
])
const current = data.records.at(-1)
assert.equal(current.date, world.calendar.present)
assert.deepEqual(statuses(current, true), ['local', 'decree', 'local'])
const coast = (age, returnDay, trial = false) => statuses({
  ...current, cases: [{ lane: 'coast', age, returnDay }],
}, trial)[0]
assert.equal(coast(23, 22), 'decree')
assert.equal(coast(24, null), 'custody')
assert.equal(coast(24, 24), 'local')
assert.equal(coast(25, null, true), 'custody')
assert.equal(coast(26, null, true), 'local')

const saved = structuredClone(original)
saved.entries = saved.entries.filter(({ id }) => id !== ORGAN_ID)
const customPortrait = structuredClone(people[0])
customPortrait.base.image = 'custom.webp'
saved.entries = saved.entries.filter(({ id }) => id !== customPortrait.id)
saved.entries.push(customPortrait)
saved.provinces.find(({ id }) => id === 3291).description = 'Моя запись'
country(saved).base.econ.treasury = 2295
country(saved).base.military.orders = [{ id: 'my-order' }]
const config = { stateId: STATE_ID, prefix: 'dq', authority: 'reversePrint', organ: 'reverse-print' }
migrateCountryLore(saved, world, config)
assert.equal(country(saved).base.capitalId, capital.id)
assert.equal(saved.provinces.find(({ id }) => id === 3291).description, 'Моя запись')
assert.equal(saved.entries.find(({ id }) => id === customPortrait.id).base.image, 'custom.webp')
assert.equal(country(saved).base.econ.treasury, 2295)
assert.equal(country(saved).base.military.orders[0].id, 'my-order')
assert.equal(country(saved).base.military.navy.squadrons[0].cmd.entryId, 'lore-dq-wei-lan')
assert.deepEqual(saved.entries.find(({ id }) => id === ORGAN_ID).base.reversePrint, data)
const merged = JSON.stringify(saved)
migrateCountryLore(saved, world, config)
assert.equal(JSON.stringify(saved), merged)
console.log('Дзань Цинь:', result, '— родословные, портреты, гарнизоны, флот, сроки, возврат и миграция проверены')
