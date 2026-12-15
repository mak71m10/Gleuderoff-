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
  for (const [pid, from, to] of spec.renames) {
    assert.equal(byId.get(pid).name, to, name + ': ' + to)
    assert.ok(!world.provinces.some((p) => p.name === from), name + ': прежнего имени ' + from + ' нет')
    assert.equal(world.provinces.filter((p) => p.name === to).length, 1, name + ': ' + to + ' одно на весь мир')
  }
  for (const [areaId, , to] of Array.isArray(spec.areas) ? spec.areas : []) assert.equal(world.adminRegions.find((a) => a.id === areaId).name, to, name + ': область')

  const records = [...entries.values()].filter((e) => e.id.startsWith(`lore-${prefix}-`))
  const people = records.filter((e) => e.kind === 'character')
  assert.ok(people.length >= 9 && people.length <= 15, name + ': 8–15 людей')
  assert.equal(people.length, spec.persons.length)
  assert.ok(people.filter((p) => p.base.secret).length >= people.length / 2, name + ': тайны')
  for (const p of people) assert.ok(p.base.props.race && p.base.props.gender && p.base.props.occupation && p.base.summary, p.id)
  assert.ok(people.some((p) => p.base.props.gender === 'Женский'), name + ': есть женщины')
  assert.ok(records.filter((e) => e.kind === 'dynasty').length >= spec.houses.length) // v103 добавляет дома
  for (const house of records.filter((e) => e.kind === 'dynasty')) assert.ok([...entries.values()].some((p) => p.kind === 'character' && p.base.links?.dynasty === house.id), house.id)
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
  assert.ok(entries.has(state.base.rulerId) && entries.has(state.base.dynastyId) && (!state.base.religionId || entries.has(state.base.religionId)), name)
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
  for (const r of data.records) if (r.rulerId) assert.equal(r.rulerId, reignAt(r.date), `${name} ${r.year}`)
}
const firstPass = JSON.stringify(world)
applyOrcsBDetail(world)
assert.equal(JSON.stringify(world), firstPass, 'повторный прогон ничего не меняет')

const { outputFiles } = await build({
  stdin: { contents: `
    export { weighGates } from './src/renderer/src/components/Gates'
    export { weighShore } from './src/renderer/src/components/Flotsam'
    export { weighTourney } from './src/renderer/src/components/Tourney'
    export { weighRanks } from './src/renderer/src/components/AgeRanks'
    export { weighTeeth } from './src/renderer/src/components/Teeth'
    export { migrateCountryLore } from './src/main/countryLoreMigration'`, resolveDir: process.cwd() },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false, external: ['react', 'react/jsx-runtime', 'zustand', 'immer', 'nanoid'],
})
const { createRequire } = await import('node:module')
const bundle = { exports: {} }
Function('exports', 'module', 'require', outputFiles[0].text)(bundle.exports, bundle, createRequire(process.cwd() + '/x.js'))
const { weighGates, weighShore, weighTourney, weighRanks, weighTeeth, migrateCountryLore } = bundle.exports
const organ = (id) => entries.get(id).base
const spec_people = (prefix) => [...entries.values()].filter((e) => e.id.startsWith(`lore-${prefix}-`) && e.kind === 'character')
const trials = (data, ...ids) => data.records.at(-1).trials.filter((t) => ids.includes(t.id))

// Незерия: ворота замков (людское королевство)
const gates = organ('lore-nz-gates').gates
const crownAt = (...ids) => weighGates(gates, 1010, trials(gates, ...ids)).crown
assert.deepEqual(gates.records.map((r) => weighGates(gates, r.year).crown), ['shaken', 'tense', 'firm', 'tense', 'falling', 'shaken', 'tense'])
assert.deepEqual(weighGates(gates, 1010).rows.map((r) => r.mood), [11, 7, 8, 5])
assert.equal(crownAt('famine'), 'shaken')
assert.equal(crownAt('dues'), 'shaken')
assert.equal(crownAt('school'), 'tense')
assert.equal(crownAt('grain'), 'tense')
assert.equal(crownAt('school', 'grain'), 'firm')
assert.equal(crownAt('famine', 'dues'), 'falling')
for (const castle of gates.castles) {
  assert.ok(world.provinces.some((p) => p.name === castle.name && p.owners.at(-1)[1] === '5d173b05-7'), castle.name)
  assert.ok(entries.get(castle.wardenId)?.base.name === castle.warden, castle.name)
}
assert.ok(spec_people('nz').every((p) => p.base.props.race === 'Человек'), 'Незерия — люди, не орки')

// Кернуразог: береговой знак
const shore = organ('lore-kz-shore').flotsam
assert.equal(shore.stretches.reduce((s, x) => s + x.weight, 0), 48)
for (const s of shore.stretches) assert.ok(world.provinces.find((p) => p.id === s.province && p.coastal && p.name === s.name), s.name)
for (const r of shore.records) assert.equal(weighShore(shore, r.year).leader?.leaderId === undefined ? null : weighShore(shore, r.year).leader.key, r.holder, `Кернуразог ${r.year}`)
assert.equal(weighShore(shore, 1010).leader.key, 'w')
assert.equal(weighShore(shore, 1010, trials(shore, 'court')).leader.key, 's')
assert.equal(weighShore(shore, 1010, trials(shore, 'storm')).leader, null)
assert.equal(weighShore(shore, 1010, trials(shore, 'boat')).leader.key, 's')

// Арк'ран: три круга турнира
const tourney = organ('lore-ar-tourney').tourney
const win = (year, ...ids) => weighTourney(tourney, year, trials(tourney, ...ids))
assert.deepEqual([947, 981, 1002, 1010].map((y) => [win(y).mode, win(y).winner.key]), [['heir', 'orzag'], ['tourney', 'mokruk'], ['tourney', 'narzag'], ['heir', 'brogar']])
assert.equal(win(1010).winner.total, 18)
assert.deepEqual(win(1010).rows.map((r) => r.total), [23, 22, 18].sort((a, b) => b - a))
assert.deepEqual([win(1010, 'curse').mode, win(1010, 'curse').winner.key], ['tourney', 'sevra'])
assert.deepEqual([win(1010, 'wound').mode, win(1010, 'wound').winner.key], ['tourney', 'sevra'])
assert.deepEqual([win(1010, 'bribe').mode, win(1010, 'bribe').winner.key], ['heir', 'brogar'])
assert.deepEqual([win(1010, 'curse', 'bribe').mode, win(1010, 'curse', 'bribe').winner.key], ['tourney', 'drazk'])
assert.deepEqual([win(1010, 'curse', 'train').mode, win(1010, 'curse', 'train').winner.key], ['heir', 'brogar'])
for (const r of tourney.records) for (const c of r.candidates) if (c.entryId) assert.equal(entries.get(c.entryId)?.base.name.split(' ')[0], c.name, c.name)
assert.equal(win(981).rows[0].total - win(981).rows[1].total, 1)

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
    migrateCountryLore(saved, world, { stateId: spec.stateId, prefix: spec.prefix, authority: spec.authority, organ: spec.organ, oldNames: Object.fromEntries(spec.renames.map(([pid, from]) => [pid, from])), oldAreas: Object.fromEntries((Array.isArray(spec.areas) ? spec.areas : []).map(([id, from]) => [id, from])) })
    const migrated = saved.states.find((s) => s.id === spec.stateId)
    assert.equal(migrated.base.capitalId, `lore-${spec.prefix}-capital`, spec.name)
    assert.ok(saved.entries.some((e) => e.id === `lore-${spec.prefix}-${spec.organ}`), spec.name)
    assert.equal(own(saved, spec.stateId).find((p) => p.description === 'Моё описание')?.description, 'Моё описание', spec.name + ': правка автора цела')
    for (const [pid, , to] of spec.renames) assert.equal(saved.provinces.find((p) => p.id === pid).name, to, spec.name + ': переименование доходит до сохранённого мира')
    assert.ok(own(saved, spec.stateId).every((p) => p.description), spec.name)
  }
}
console.log('Орочьи кланы (вторая пятёрка): всё сошлось')
