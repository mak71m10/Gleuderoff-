// Проверка пяти орочьих кланов Эльзы (вторая пятёрка): родословные, гарнизоны, поселения, походы, пять механик власти и миграция.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { applyOrcsBDetail, SPECS, VERSION, settlementsOf } from './orcs-b-detail.mjs'

const original = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const world = structuredClone(original)
applyOrcsBDetail(world)
const entries = new Map(world.entries.map((entry) => [entry.id, entry]))
assert.equal(world.version, Math.max(original.version, VERSION))
const ours = world.entries.filter((e) => /^lore-(nz|kz|ar|mo|at)-/.test(e.id))
assert.equal(new Set(ours.map((e) => e.id)).size, ours.length, 'свои id без повторов')
const mine = new Set(SPECS.map((s) => s.stateId))
assert.deepEqual(world.states.filter((s) => !mine.has(s.id)), original.states.filter((s) => !mine.has(s.id)))
assert.deepEqual(world.provinces.map((p) => p.owners), original.provinces.map((p) => p.owners))

const own = (data, stateId) => data.provinces.filter((p) => p.owners.at(-1)?.[1] === stateId)
const adult = 20 * 500
for (const spec of SPECS) {
  const { prefix, name, stateId } = spec
  const state = world.states.find((s) => s.id === stateId)
  const provinces = own(world, stateId)
  const byId = new Map(provinces.map((p) => [p.id, p]))
  assert.equal(Object.keys(settlementsOf(world, spec)).length, provinces.length, name + ': описания всех поселений')
  assert.ok(provinces.every((p) => p.description), name)
  assert.equal(new Set(provinces.map((p) => p.name)).size, provinces.length, name + ': названия без повторов')

  const records = [...entries.values()].filter((e) => e.id.startsWith(`lore-${prefix}-`))
  const people = records.filter((e) => e.kind === 'character')
  assert.ok(people.length >= 9 && people.length <= 15, name + ': 8–15 людей')
  assert.equal(people.length, spec.persons.length)
  assert.ok(people.filter((p) => p.base.secret).length >= people.length / 2, name + ': тайны')
  for (const p of people) assert.ok(p.base.props.race && p.base.props.gender && p.base.props.occupation && p.base.summary, p.id)
  assert.ok(people.some((p) => p.base.props.gender === 'Женский'), name + ': есть женщины')
  assert.equal(records.filter((e) => e.kind === 'dynasty').length, spec.houses.length)
  for (const house of records.filter((e) => e.kind === 'dynasty')) assert.ok(people.some((p) => p.base.links.dynasty === house.id), house.id)
  for (const child of people) {
    for (const parentId of [child.base.links.father, child.base.links.mother].filter(Boolean)) {
      const parent = entries.get(parentId)
      assert.ok(parent && child.from - parent.from >= adult, child.id + ' младше родителя недостаточно')
      assert.ok(parent.to == null || parent.to >= child.from, child.id + ' родился после смерти родителя')
    }
  }
  for (const record of records) assert.ok(Object.values(record.base.links).every((x) => entries.has(x)), record.id)
  assert.ok(!JSON.stringify(records).includes('черновик'))
  assert.ok(records.filter((e) => e.kind === 'event').length >= 8, name + ': хроника')

  assert.equal(world.places.find((p) => p.id === state.base.capitalId)?.base.stateId, stateId)
  assert.ok(entries.has(state.base.rulerId) && entries.has(state.base.dynastyId) && entries.has(state.base.religionId), name)
  for (const { patch } of state.history) assert.ok(!patch.rulerId || entries.has(patch.rulerId))
  for (const key of ['motto', 'government', 'ideology', 'culture', 'languages', 'army', 'navy', 'economy', 'laws', 'diplomacy', 'description', 'secret', 'treasury']) assert.ok(state.base[key], `${name}: ${key}`)
  assert.equal(state.factions.reduce((s, f) => s + f.influence, 0), 100, name + ': влияние фракций')
  for (const unit of state.base.military.formations) {
    if (!unit.cmd.entryId) continue
    assert.ok(byId.get(unit.base)?.settlement, name + ' ' + unit.id)
    const commander = entries.get(unit.cmd.entryId)
    assert.equal(unit.cmd.name, commander?.base.name)
    assert.ok(commander.to == null && world.calendar.present - commander.from >= adult, commander.id)
  }
  assert.equal(state.base.military.formations.filter((u) => u.cmd.entryId).length, spec.formations.length, name + ': все гарнизоны названы')
  const marches = world.armies.filter((a) => a.id.startsWith(`lore-army-${prefix}-`))
  assert.equal(marches.length, spec.marches.length)
  for (const march of marches) {
    const stops = march.waypoints.map(({ x, y }) => provinces.find((p) => p.settlement.x === x && p.settlement.y === y))
    assert.ok(stops.every((stop, i) => stop && (!i || stop.neighbors.includes(stops[i - 1].id))), march.id)
  }
  // у органа власти есть данные и они заканчиваются нынешним годом
  const data = entries.get(`lore-${prefix}-${spec.organ}`).base[spec.authority]
  assert.equal(data.records.at(-1).date, world.calendar.present, name)
  const reignAt = (date) => state.history.filter((h) => h.date <= date).sort((a, b) => a.date - b.date).at(-1).patch.rulerId
  for (const r of data.records) assert.equal(r.rulerId, reignAt(r.date), `${name} ${r.year}`)
}
const firstPass = JSON.stringify(world)
applyOrcsBDetail(world)
assert.equal(JSON.stringify(world), firstPass, 'повторный прогон ничего не меняет')

const { outputFiles } = await build({
  stdin: { contents: `
    export { hearDrums } from './src/renderer/src/components/Drums'
    export { weighShore } from './src/renderer/src/components/Flotsam'
    export { weighTents } from './src/renderer/src/components/Tents'
    export { weighRanks } from './src/renderer/src/components/AgeRanks'
    export { weighTeeth } from './src/renderer/src/components/Teeth'
    export { migrateCountryLore } from './src/main/countryLoreMigration'`, resolveDir: process.cwd() },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false, external: ['react', 'react/jsx-runtime', 'zustand', 'immer', 'nanoid'],
})
const { createRequire } = await import('node:module')
const bundle = { exports: {} }
Function('exports', 'module', 'require', outputFiles[0].text)(bundle.exports, bundle, createRequire(process.cwd() + '/x.js'))
const { hearDrums, weighShore, weighTents, weighRanks, weighTeeth, migrateCountryLore } = bundle.exports
const organ = (id) => entries.get(id).base
const trials = (data, ...ids) => data.records.at(-1).trials.filter((t) => ids.includes(t.id))

// Незерия: барабанная цепь
const drums = organ('lore-nz-drums').drums
const headOf = (key) => drums.heads.find((h) => h.key === key)
for (const r of drums.records) {
  const { leader } = hearDrums(drums, r.year)
  if (r.year === 1004) assert.equal(leader, null, 'Немой лес 1004')
  else assert.equal(leader?.key, r.head, `Незерия ${r.year}`)
}
assert.equal(hearDrums(drums, 1010).reach.u.size, 11)
assert.equal(hearDrums(drums, 1010).reach.v.size, 10)
assert.equal(hearDrums(drums, 1010, trials(drums, 'hub')).leader, null)
assert.equal(hearDrums(drums, 1010, trials(drums, 'east')).leader, null)
assert.equal(hearDrums(drums, 1010, trials(drums, 'north')).leader?.key, 'u')
for (const p of drums.posts) assert.equal(world.provinces.find((x) => x.id === p.province).name, p.name, p.name)
assert.ok(headOf('u') && drums.links.every(([a, b]) => world.provinces.find((p) => p.id === a).neighbors.includes(b)), 'связи постов — соседи в мире')

// Кернуразог: береговой знак
const shore = organ('lore-kz-shore').flotsam
assert.equal(shore.stretches.reduce((s, x) => s + x.weight, 0), 48)
for (const s of shore.stretches) assert.ok(world.provinces.find((p) => p.id === s.province && p.coastal && p.name === s.name), s.name)
for (const r of shore.records) assert.equal(weighShore(shore, r.year).leader?.leaderId === undefined ? null : weighShore(shore, r.year).leader.key, r.holder, `Кернуразог ${r.year}`)
assert.equal(weighShore(shore, 1010).leader.key, 'w')
assert.equal(weighShore(shore, 1010, trials(shore, 'court')).leader.key, 's')
assert.equal(weighShore(shore, 1010, trials(shore, 'storm')).leader, null)
assert.equal(weighShore(shore, 1010, trials(shore, 'boat')).leader.key, 's')

// Арк'ран: два шатра
const tents = organ('lore-ar-tents').tents
assert.equal(weighTents(tents, 1010).mode, 'both')
assert.equal(weighTents(tents, 1010, trials(tents, 'raid')).mode, 'red')
assert.equal(weighTents(tents, 1010, trials(tents, 'witness')).mode, 'white')
assert.equal(weighTents(tents, 1010, trials(tents, 'bribe')).mode, 'red')
assert.equal(weighTents(tents, 1007).mode, 'fallen')
assert.equal(weighTents(tents, 994).mode, 'red')
assert.equal(weighTents(tents, 987).mode, 'both')

// Марф-Одр: восьмилетия
const ranks = organ('lore-mo-ranks').ageRanks
for (const r of ranks.records) assert.equal(weighRanks(ranks, r.year).staff, r.ranks.spears >= 40 ? 'spears' : 'grays', `Марф-Одр ${r.year}`)
assert.equal(weighRanks(ranks, 994).staff, 'grays')
assert.equal(weighRanks(ranks, 1010).staff, 'grays')
assert.equal(weighRanks(ranks, 1010, trials(ranks, 'early')).staff, 'spears')
assert.equal(weighRanks(ranks, 1010, trials(ranks, 'grays')).staff, 'spears')
assert.equal(weighRanks(ranks, 1010, trials(ranks, 'war')).staff, 'grays')
assert.equal(weighRanks(ranks, 1010, trials(ranks, 'plague')).staff, 'none')

// Атьмук: зубная казна
const teeth = organ('lore-at-palata').teeth
assert.equal(weighTeeth(teeth, 1003).state, 'rotten')
assert.equal(weighTeeth(teeth, 1005).state, 'sound')
assert.equal(weighTeeth(teeth, 1010).state, 'loose')
assert.equal(weighTeeth(teeth, 1010, trials(teeth, 'mole')).state, 'loose')
assert.equal(weighTeeth(teeth, 1010, trials(teeth, 'war')).state, 'rotten')
assert.equal(weighTeeth(teeth, 1010, trials(teeth, 'catch')).state, 'sound')
assert.equal(weighTeeth(teeth, 1010, trials(teeth, 'rot')).state, 'rotten')
assert.equal(weighTeeth(teeth, 1010, trials(teeth, 'burn')).state, 'sound')

// миграция: страна приходит в мир, где её не было, портреты и правки автора остаются
if (original.version < VERSION) {
  for (const spec of SPECS) {
    const saved = structuredClone(original)
    saved.provinces.find((p) => own(saved, spec.stateId)[0].id === p.id).description = 'Моё описание'
    migrateCountryLore(saved, world, { stateId: spec.stateId, prefix: spec.prefix, authority: spec.authority, organ: spec.organ })
    const migrated = saved.states.find((s) => s.id === spec.stateId)
    assert.equal(migrated.base.capitalId, `lore-${spec.prefix}-capital`, spec.name)
    assert.ok(saved.entries.some((e) => e.id === `lore-${spec.prefix}-${spec.organ}`), spec.name)
    assert.equal(own(saved, spec.stateId)[0].description, 'Моё описание', spec.name + ': правка автора цела')
    assert.ok(own(saved, spec.stateId).every((p) => p.description), spec.name)
  }
}
console.log('Орочьи кланы (вторая пятёрка): всё сошлось')
