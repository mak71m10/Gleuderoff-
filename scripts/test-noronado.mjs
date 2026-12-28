import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { applyNoronadoDetail } from './noronado-detail.mjs'
import { ORGAN_ID, PERSONS, STATE_ID } from './lore/noronado.mjs'

const original = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const world = structuredClone(original)
const result = applyNoronadoDetail(world)
const country = (data) => data.states.find(({ id }) => id === STATE_ID)
const provinces = world.provinces.filter((province) => province.owners.at(-1)?.[1] === STATE_ID)
const byId = new Map(provinces.map((province) => [province.id, province]))
assert.equal(provinces.length, 39)
assert.equal(result.settlements, provinces.length)
assert.ok(provinces.every(({ description }) => description))
assert.deepEqual(world.provinces.map(({ owners, settlement }) => [owners, settlement]),
  original.provinces.map(({ owners, settlement }) => [owners, settlement]))
assert.deepEqual(world.states.filter(({ id }) => id !== STATE_ID), original.states.filter(({ id }) => id !== STATE_ID))
assert.equal(country(world).base.color, '#f07d1a')
const capital = world.places.find(({ id }) => id === country(world).base.capitalId)
assert.equal(capital.base.name, 'Монико')
assert.ok(world.entries.some(({ id }) => id === country(world).base.religionId))
assert.equal(world.version, Math.max(original.version ?? 1, 86))
assert.ok(!JSON.stringify(world.entries.filter(({ id }) => id.startsWith('lore-nr-'))).includes('черновик'))

const entries = new Map(world.entries.filter(({ id }) => id.startsWith('lore-nr-')).map((entry) => [entry.id, entry]))
assert.ok(entries.size >= result.entries) // родня и новые люди добавлены позже
const people = [...entries.values()].filter(({ kind }) => kind === 'character')
assert.ok(people.length >= PERSONS.length)
assert.ok(people.filter(({ base }) => base.secret).length >= people.length / 2)
const houses = [...entries.values()].filter(({ kind }) => kind === 'dynasty')
assert.ok(houses.length >= 5)
for (const house of houses) {
  const members = people.filter(({ base }) => base.links.dynasty === house.id)
  if (house.id === 'lore-nr-riv') continue // родня этого дома добавлена позже, под другими id
  for (const child of members) {
    for (const parentId of [child.base.links.father, child.base.links.mother].filter(Boolean)) {
      const parent = entries.get(parentId)
      assert.ok(parent && child.from - parent.from >= 16 * 500, child.id)
      assert.ok(parent.to === undefined || parent.to === null || parent.to >= child.from, child.id)
    }
  }
}
for (const { base } of entries.values()) assert.ok(Object.values(base.links).every((id) => entries.has(id)))
for (const { patch } of country(world).history) assert.ok(!patch.rulerId || entries.has(patch.rulerId))
const { companies, formations, navy } = country(world).base.military
assert.deepEqual(companies, country(original).base.military.companies)
assert.equal(formations.length, 10)
for (const unit of [...formations, ...navy.fleets, ...navy.squadrons]) {
  assert.ok(byId.get(unit.base)?.settlement, unit.id)
  assert.equal(unit.cmd.name, entries.get(unit.cmd.entryId)?.base.name)
}
assert.ok([...navy.fleets, ...navy.squadrons].every(({ base }) => byId.get(base).coastal))

const marches = world.armies.filter(({ id }) => id.startsWith('lore-army-nr-'))
assert.equal(marches.length, 2)
for (const march of marches) {
  const stops = march.waypoints.map(({ x, y }) => provinces.find(({ settlement }) => settlement.x === x && settlement.y === y))
  assert.ok(stops.every((stop, i) => stop && (!i || stop.neighbors.includes(stops[i - 1].id))), march.id)
}
const firstPass = JSON.stringify(world)
applyNoronadoDetail(world)
assert.equal(JSON.stringify(world), firstPass)

const { outputFiles } = await build({
  stdin: { contents: "export { evaluatePrices } from './src/renderer/src/components/PriceBook'; export { migrateCountryLore } from './src/main/countryLoreMigration'", resolveDir: process.cwd() },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false,
})
const bundle = { exports: {} }
Function('exports', 'module', 'require', outputFiles[0].text)(bundle.exports, bundle, (name) => { throw new Error('нужен ' + name) })
const { evaluatePrices, migrateCountryLore } = bundle.exports
const data = entries.get(ORGAN_ID).base.priceBook

// Каждый День Цены: венец по расчёту совпадает с летописью и с историей правителей
const houseOf = (personId) => entries.get(personId).base.links.dynasty.replace('lore-nr-', '')
for (const record of data.records) {
  assert.equal(record.owners.length, data.fiefs.length)
  assert.equal(record.prices.length, data.fiefs.length)
  const { leader } = evaluatePrices(data, record.year)
  assert.equal(leader?.house, record.house, String(record.year))
  assert.equal(houseOf(record.kingId), record.house, String(record.year))
  const reign = country(world).history.filter(({ date }) => date <= record.date).sort((a, b) => a.date - b.date).at(-1)
  assert.equal(reign.patch.rulerId, record.kingId, String(record.year))
}
for (const fief of data.fiefs) assert.equal(byId.get(fief.province)?.name, fief.name)
const current = data.records.at(-1)
assert.equal(current.date, world.calendar.present)
const crown = (...ids) => {
  const r = evaluatePrices(data, 1010, current.trials.filter(({ id }) => ids.includes(id)))
  return [r.leader?.house ?? null, r.failed]
}
assert.deepEqual(crown('raise'), ['bb', []])
assert.deepEqual(crown('raise', 'loan'), ['km', []])
assert.deepEqual(crown('buy'), ['bb', []])
assert.deepEqual(crown('fire'), ['km', []])
assert.deepEqual(crown('fire', 'buy'), ['km', ['buy']])
assert.deepEqual(crown('raise', 'fire'), ['fk', []])
assert.deepEqual(crown('silence'), ['km', []])
const silent = evaluatePrices(data, 1010, current.trials.filter(({ id }) => id === 'silence'))
assert.equal(silent.fiefs.find(({ id }) => id === 'bos').house, 'cm')
assert.equal(evaluatePrices(data, 1010).fiefs.find(({ id }) => id === 'bos').house, 'or')

const saved = structuredClone(original)
saved.entries = saved.entries.filter(({ id }) => !id.startsWith('lore-nr-'))
country(saved).base.description = ''
saved.places = saved.places.filter(({ id }) => !id.startsWith('lore-nr-'))
saved.provinces.find(({ id }) => id === 3992).description = 'Моя запись'
country(saved).base.econ.treasury = 777
country(saved).base.military.orders = [{ id: 'my-order' }]
const config = { stateId: STATE_ID, prefix: 'nr', authority: 'priceBook', organ: 'price-book' }
migrateCountryLore(saved, world, config)
assert.equal(country(saved).base.capitalId, capital.id)
assert.equal(country(saved).base.description, country(world).base.description)
assert.equal(saved.provinces.find(({ id }) => id === 3992).description, 'Моя запись')
assert.equal(country(saved).base.econ.treasury, 777)
assert.equal(country(saved).base.military.orders[0].id, 'my-order')
assert.deepEqual(saved.entries.find(({ id }) => id === ORGAN_ID).base.priceBook, data)
const merged = JSON.stringify(saved)
migrateCountryLore(saved, world, config)
assert.equal(JSON.stringify(saved), merged)
console.log('Норонадо:', result, '— родословные, гарнизоны, флот, Дни Цены, пробы и миграция проверены')
