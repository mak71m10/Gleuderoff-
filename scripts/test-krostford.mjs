import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { applyKrostfordDetail } from './krostford-detail.mjs'
import { LOCAL, ORGAN_ID, PERSONS, STATE_ID } from './lore/krostford.mjs'

const original = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const world = structuredClone(original)
const result = applyKrostfordDetail(world)
const country = (data) => data.states.find(({ id }) => id === STATE_ID)
const provinces = world.provinces.filter((province) => province.owners.at(-1)?.[1] === STATE_ID)
const byId = new Map(provinces.map((province) => [province.id, province]))
assert.equal(provinces.length, 46)
assert.equal(result.settlements, provinces.length)
assert.ok(provinces.every(({ description }) => description))
assert.deepEqual(world.provinces.map(({ owners, settlement }) => [owners, settlement]),
  original.provinces.map(({ owners, settlement }) => [owners, settlement]))
assert.deepEqual(world.states.filter(({ id }) => id !== STATE_ID), original.states.filter(({ id }) => id !== STATE_ID))
const capital = world.places.find(({ id }) => id === country(world).base.capitalId)
assert.equal(capital.base.name, 'Эшфельд')
assert.ok(world.entries.some(({ id }) => id === country(world).base.religionId))
assert.equal(world.version, Math.max(original.version ?? 1, 87))
assert.ok(provinces.every(({ culture, terrain }) => culture === (terrain === 6 ? 'desert' : 'imperial')))
assert.ok(!JSON.stringify(world.entries.filter(({ id }) => id.startsWith('lore-kf-'))).includes('черновик'))

const entries = new Map(world.entries.filter(({ id }) => id.startsWith('lore-kf-')).map((entry) => [entry.id, entry]))
assert.equal(entries.size, result.entries)
const people = [...entries.values()].filter(({ kind }) => kind === 'character')
assert.equal(people.length, PERSONS.length)
assert.ok(people.filter(({ base }) => base.secret).length >= people.length / 2)
const houses = [...entries.values()].filter(({ kind }) => kind === 'dynasty')
assert.equal(houses.length, 5 + LOCAL.length)
for (const house of houses) {
  const members = people.filter(({ base }) => base.links.dynasty === house.id)
  assert.ok(members.length >= (LOCAL.includes(house.id.slice('lore-kf-'.length)) ? 2 : 3), house.id)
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
assert.equal(formations.length, 11)
for (const unit of [...formations, ...navy.fleets, ...navy.squadrons]) {
  assert.ok(byId.get(unit.base)?.settlement, unit.id)
  assert.equal(unit.cmd.name, entries.get(unit.cmd.entryId)?.base.name)
}
assert.ok([...navy.fleets, ...navy.squadrons].every(({ base }) => byId.get(base).coastal))

const marches = world.armies.filter(({ id }) => id.startsWith('lore-army-kf-'))
assert.equal(marches.length, 2)
for (const march of marches) {
  const stops = march.waypoints.map(({ x, y }) => provinces.find(({ settlement }) => settlement.x === x && settlement.y === y))
  assert.ok(stops.every((stop, i) => stop && (!i || stop.neighbors.includes(stops[i - 1].id))), march.id)
}
const firstPass = JSON.stringify(world)
applyKrostfordDetail(world)
assert.equal(JSON.stringify(world), firstPass)

const { outputFiles } = await build({
  stdin: { contents: "export { evaluateAdit } from './src/renderer/src/components/Adit'; export { migrateCountryLore, replaceCountryLore } from './src/main/countryLoreMigration'", resolveDir: process.cwd() },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false,
})
const bundle = { exports: {} }
Function('exports', 'module', 'require', outputFiles[0].text)(bundle.exports, bundle, (name) => { throw new Error('нужен ' + name) })
const { evaluateAdit, migrateCountryLore, replaceCountryLore } = bundle.exports
const data = entries.get(ORGAN_ID).base.adit

// Каждый замер: у правящего дома 5 голосов, а в Мутную воду пяти нет ни у кого
const houseOf = (personId) => entries.get(personId)?.base.links.dynasty.replace('lore-kf-', '')
for (const record of data.records) {
  const { leader, shafts } = evaluateAdit(data, record.year)
  assert.equal(shafts.length, 9)
  assert.equal(leader ? leader.house : null, record.keeperId ? houseOf(record.keeperId) : null, String(record.year))
}
const heir = (year, shaft, trials) => evaluateAdit(data, year, trials).shafts.find((s) => s.shaft === shaft).adit
assert.equal(heir(1008, 'nor'), 'fr') // шести саженей мало
const current = data.records.at(-1)
assert.equal(current.date, world.calendar.present)
const votes = (trial) => {
  const r = evaluateAdit(data, 1010, current.trials.filter(({ id }) => id === trial))
  return [r.leader?.house ?? null, r.tally.find((t) => t.house === 'tb').votes]
}
assert.deepEqual(votes('pump'), [null, 4])
assert.deepEqual(votes('deeper'), [null, 4])
assert.deepEqual(votes('rope'), [null, 4])
assert.deepEqual(votes('gate'), [null, 0])
assert.deepEqual(votes('native'), [null, 4])
const native = evaluateAdit(data, 1010, current.trials.filter(({ id }) => id === 'native'))
assert.equal(native.tally.find((t) => t.house === 'bh').votes, 1) // первый местный голос
// У каждой штольни есть местный род-чистильщик
assert.ok(data.adits.every(({ warden }) => entries.get(warden.entryId)?.base.name === warden.name))

// Мир без Кростфорда (старше v85): страна приезжает целиком, правки хозяина не теряются
const config = { stateId: STATE_ID, prefix: 'kf', authority: 'adit', organ: 'adit' }
const saved = structuredClone(original)
saved.entries = saved.entries.filter(({ id }) => !id.startsWith('lore-kf-'))
country(saved).base.description = ''
saved.provinces.find(({ id }) => id === 2775).description = 'Моя запись'
country(saved).base.econ.treasury = 777
country(saved).base.military.orders = [{ id: 'my-order' }]
migrateCountryLore(saved, world, config)
assert.equal(country(saved).base.description, country(world).base.description)
assert.equal(saved.provinces.find(({ id }) => id === 2775).description, 'Моя запись')
assert.equal(country(saved).base.econ.treasury, 777)
assert.equal(country(saved).base.military.orders[0].id, 'my-order')
assert.deepEqual(saved.entries.find(({ id }) => id === ORGAN_ID).base.adit, data)
const merged = JSON.stringify(saved)
migrateCountryLore(saved, world, config)
assert.equal(JSON.stringify(saved), merged)

// v87: мир с прежней редакцией Кростфорда (v85) — лор страны заменяется, казна и приказы остаются
const old = structuredClone(world)
old.entries.find(({ id }) => id === 'lore-kf-konrad').base.image = 'portraits/mine.webp'
old.entries.push({ id: 'lore-kf-berta', kind: 'character', base: { name: 'Берта Хольцер', links: {} } })
old.entries.find(({ id }) => id === ORGAN_ID).base.adit = { stale: true }
country(old).base.description = 'Старое описание'
country(old).base.econ.treasury = 555
country(old).base.military.formations[8].cmd = { name: 'Старый', entryId: 'lore-kf-albrecht' }
old.provinces.find(({ id }) => id === 2809).culture = 'imperial'
replaceCountryLore(old, world, config)
assert.deepEqual(old.entries.find(({ id }) => id === ORGAN_ID).base.adit, data)
assert.ok(!old.entries.some(({ id }) => id === 'lore-kf-berta'))
assert.equal(old.entries.find(({ id }) => id === 'lore-kf-konrad').base.image, 'portraits/mine.webp')
assert.equal(country(old).base.description, country(world).base.description)
assert.equal(country(old).base.econ.treasury, 555)
assert.deepEqual(country(old).base.military.formations[8].cmd, country(world).base.military.formations[8].cmd)
assert.equal(old.provinces.find(({ id }) => id === 2809).culture, 'desert')
console.log('Кростфорд:', result, '— родословные, гарнизоны, флот, замеры, пробы и миграция проверены')
