// Содружество Общин, Лангинат, Гетманщина: сборка поверх мира, родословные, гарнизоны, механики власти и миграция.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { applyZlatai } from './lore/zlatai-apply.mjs'
import communes from './lore/zlatai-communes.mjs'
import langinat from './lore/langinat.mjs'
import hetmanate from './lore/hetmanate.mjs'

const specs = [communes, langinat, hetmanate]
const original = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const world = structuredClone(original)
const results = specs.map((spec) => applyZlatai(world, spec))
// народ и боги — из первой сессии; здесь только заглушки для проверки ссылок
const stubs = new Set(['lore-zlatai', 'lore-god-leto', 'lore-god-holo', 'lore-god-mira'])
const all = new Set([...world.entries.map(({ id }) => id), ...stubs])
const stateOf = (data, spec) => data.states.find(({ id }) => id === spec.STATE_ID)
const ids = specs.map((s) => s.STATE_ID)
assert.deepEqual(world.states.filter(({ id }) => !ids.includes(id)), original.states.filter(({ id }) => !ids.includes(id)))
assert.deepEqual(world.provinces.map(({ owners }) => owners), original.provinces.map(({ owners }) => owners))

const authority = { zo: 'witness', ln: 'blade', gt: 'cauldrons' }
for (const [i, spec] of specs.entries()) {
  const { P, NAME } = spec
  const state = stateOf(world, spec)
  const provinces = world.provinces.filter((p) => p.owners.at(-1)?.[1] === spec.STATE_ID)
  const byId = new Map(provinces.map((p) => [p.id, p]))
  assert.equal(results[i].settlements, provinces.length, NAME + ': описаны не все поселения')
  assert.ok(provinces.every((p) => p.description), NAME)
  for (const [province, [name]] of Object.entries(spec.renames)) assert.equal(byId.get(Number(province)).name, name)
  for (const [province, old] of Object.entries(spec.oldNames)) {
    // до пересборки мира — старое имя, после — уже новое
    assert.ok([old, spec.renames[province]?.[0]].includes(original.provinces.find((p) => p.id === Number(province)).name), NAME + ': старое имя ' + province)
  }
  for (const [areaId, old] of Object.entries(spec.oldAreas)) {
    assert.ok(original.adminRegions.find((a) => a.id === areaId), NAME + ': нет области ' + areaId) // имя до пересборки старое, после — новое
  }

  const entries = new Map(world.entries.filter(({ id }) => id.startsWith(`lore-${P}-`)).map((e) => [e.id, e]))
  assert.equal(entries.size, results[i].entries, NAME)
  const people = [...entries.values()].filter((e) => e.kind === 'character')
  assert.equal(people.length, spec.PERSONS.length)
  assert.ok(people.filter((p) => p.base.secret).length >= people.length / 2, NAME + ': мало тайн')
  for (const { base, id } of people) assert.ok(base.summary && base.props.race && base.props.gender && base.props.occupation, id)
  for (const house of [...entries.values()].filter((e) => e.kind === 'dynasty')) {
    const members = people.filter((p) => p.base.links.dynasty === house.id)
    assert.ok(members.length >= 3, house.id)
    for (const child of members) {
      for (const parentId of [child.base.links.father, child.base.links.mother].filter(Boolean)) {
        const parent = entries.get(parentId)
        assert.ok(parent && child.from - parent.from >= 16 * 500, child.id)
        assert.ok(parent.to == null || parent.to >= child.from, child.id + ' родился после смерти родителя')
      }
    }
  }
  for (const { base, id } of entries.values()) assert.ok(Object.values(base.links).every((l) => all.has(l)), id)
  assert.ok(!JSON.stringify([...entries.values()]).includes('черновик'))

  assert.equal(world.places.find((p) => p.id === state.base.capitalId)?.base.type, 'capital')
  assert.ok(entries.has(state.base.rulerId), NAME)
  for (const { patch } of state.history) assert.ok(!patch.rulerId || entries.has(patch.rulerId))
  assert.ok(state.factions.every((f) => f.leader), NAME)
  assert.equal(state.factions.reduce((sum, f) => sum + f.influence, 0), 100, NAME)

  const { formations, navy } = state.base.military
  assert.equal(formations.length, spec.formations.length, NAME)
  for (const unit of [...formations, ...navy.fleets, ...navy.squadrons]) {
    assert.ok(byId.get(unit.base)?.settlement, NAME + ' ' + unit.id)
    assert.equal(unit.cmd.name, entries.get(unit.cmd.entryId)?.base.name, unit.id)
  }
  for (const unit of [...navy.fleets, ...navy.squadrons]) assert.ok(byId.get(unit.base).coastal, NAME + ': флот не на море')
  const marches = world.armies.filter((a) => a.id.startsWith(`lore-army-${P}-`))
  assert.equal(marches.length, spec.marches.length)
  for (const march of marches) {
    const stops = march.waypoints.map(({ x, y }) => provinces.find((p) => p.settlement.x === x && p.settlement.y === y))
    assert.ok(stops.every((stop, k) => stop && (!k || stop.neighbors.includes(stops[k - 1].id))), march.id)
  }
}
const firstPass = JSON.stringify(world)
specs.forEach((spec) => applyZlatai(world, spec))
assert.equal(JSON.stringify(world), firstPass, 'повторный запуск меняет мир')

const { outputFiles } = await build({
  stdin: { contents: "export { evaluateWitness } from './src/renderer/src/components/Witness'; export { evaluateBlade } from './src/renderer/src/components/WarmBlade'; export { evaluateCauldrons } from './src/renderer/src/components/Cauldrons'; export { migrateCountryLore } from './src/main/countryLoreMigration'", resolveDir: process.cwd() },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false,
})
const bundle = { exports: {} }
Function('exports', 'module', 'require', outputFiles[0].text)(bundle.exports, bundle, (name) => { throw new Error('нужен ' + name) })
const { evaluateWitness, evaluateBlade, evaluateCauldrons, migrateCountryLore } = bundle.exports
const data = (spec) => world.entries.find((e) => e.id === `lore-${spec.P}-${spec.organ.key}`).base[spec.organ.field]
const reignAt = (spec, date) => stateOf(world, spec).history.filter((r) => r.date <= date).sort((a, b) => a.date - b.date).at(-1).patch.rulerId
const pick = (record, trials) => record.trials.filter((t) => trials.includes(t.id))

// Круг Помнящих
const witness = data(communes)
for (const record of witness.records) {
  const { head } = evaluateWitness(witness, record.year)
  assert.equal(head?.id, record.head, 'глава Круга ' + record.year)
  assert.equal(reignAt(communes, record.date), head.entryId, String(record.year))
}
const circle = (...trials) => evaluateWitness(witness, 1010, pick(witness.records.at(-1), trials))
const shield = (r) => r.customs.find((c) => c.id === 'shield')
assert.equal(circle().asleep, 1)
assert.equal(shield(circle()).live.length, 3)
assert.equal(shield(circle('vyshata')).awake, false)
assert.equal(circle('garond').head.id, 'ostromir')
assert.equal(shield(circle('vyshata', 'anew')).awake, true)
assert.equal(circle('vyshata', 'garond', 'fever').lost, true)
assert.equal(circle('vyshata').lost, false)

// Алтарь четырёх клинков
const blade = data(langinat)
for (const record of blade.records) {
  assert.equal(evaluateBlade(blade, record.year).leader, record.city, 'клинки ' + record.year)
  assert.equal(reignAt(langinat, record.date), record.kingId, String(record.year))
}
const altar = (...trials) => {
  const r = evaluateBlade(blade, 1010, pick(blade.records.at(-1), trials))
  return [r.hot, r.leader]
}
assert.deepEqual(altar(), [4, 'zh'])
assert.deepEqual(altar('month'), [2, 'bal'])
assert.deepEqual(altar('month', 'akota'), [3, 'zh'])
assert.deepEqual(altar('month', 'nox'), [1, 'zh'])
assert.deepEqual(altar('fraud'), [3, 'zh'])
assert.deepEqual(altar('kin'), [4, 'zh'])

// Сорок котлов
const pots = data(hetmanate)
assert.equal(pots.families.length, 40)
for (const record of pots.records) {
  assert.equal(record.wealth.length, 40)
  assert.equal(evaluateCauldrons(pots, record.year).broken, record.year === 1001, 'котлы ' + record.year)
  if (record.year !== 1001) assert.equal(reignAt(hetmanate, record.date), record.rulerId, String(record.year))
}
assert.equal(evaluateCauldrons(pots, 1001).turned, 33)
const tax = (levy, ...trials) => {
  const r = evaluateCauldrons(pots, 1010, levy, pick(pots.records.at(-1), trials))
  return [r.turned, r.collected, r.broken, r.enough]
}
assert.deepEqual(tax(7), [6, 238, false, true])
assert.deepEqual(tax(9), [14, 234, false, true])
assert.deepEqual(tax(10), [24, 160, true, false])
assert.deepEqual(tax(7, 'cannon'), [6, 238, false, false])
assert.deepEqual(tax(7, 'cannon', 'gift'), [6, 308, false, true])
assert.equal(tax(8, 'drought', 'raid')[2], true)

// Миграция живого мира: лор доезжает, переименования — только если автор не называл сам, повтор ничего не меняет
for (const spec of specs) {
  const saved = structuredClone(original)
  const [renamed] = Object.keys(spec.oldNames).map(Number)
  const others = Object.keys(spec.oldNames).map(Number).slice(1)
  saved.provinces.find((p) => p.id === renamed).name = 'Моё название'
  stateOf(saved, spec).base.econ.treasury = 777
  const config = {
    stateId: spec.STATE_ID, prefix: spec.P, authority: authority[spec.P], organ: spec.organ.key,
    oldNames: spec.oldNames, oldAreas: spec.oldAreas, oldPlaceNames: spec.oldPlaceNames,
  }
  migrateCountryLore(saved, world, config)
  assert.equal(saved.provinces.find((p) => p.id === renamed).name, 'Моё название')
  for (const id of others) assert.equal(saved.provinces.find((p) => p.id === id).name, spec.renames[id][0])
  assert.equal(stateOf(saved, spec).base.description, stateOf(world, spec).base.description)
  assert.equal(stateOf(saved, spec).base.econ.treasury, 777)
  assert.deepEqual(saved.entries.find((e) => e.id === `lore-${spec.P}-${spec.organ.key}`).base[spec.organ.field], data(spec))
  const merged = JSON.stringify(saved)
  migrateCountryLore(saved, world, config)
  assert.equal(JSON.stringify(saved), merged)
}

// настройки миграции в main совпадают с данными стран
const main = readFileSync('src/main/index.ts', 'utf8')
for (const spec of specs) {
  assert.ok(main.includes(`prefix: '${spec.P}', authority: '${authority[spec.P]}', organ: '${spec.organ.key}'`), spec.NAME)
  for (const [province, old] of Object.entries(spec.oldNames)) assert.ok(main.includes(`${province}: '${old}'`), old)
}
console.log('Златаи 2:', results, '— родословные, гарнизоны, флот, походы, три механики и миграция проверены')
