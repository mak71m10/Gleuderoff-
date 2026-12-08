// Проверка златаев: народ и боги, четыре страны (родословные, гарнизоны, города, походы), механики власти и миграция.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { applyZlataiDetail, SPECS, VERSION } from './zlatai-detail.mjs'

const original = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const world = structuredClone(original)
applyZlataiDetail(world)
const entries = new Map(world.entries.map((entry) => [entry.id, entry]))
for (const key of ['lore-zlatai', 'lore-god-leto', 'lore-god-holo', 'lore-god-mira', 'lore-zl-ev-creation', 'lore-zl-ev-clans', 'lore-zl-ev-zhalan-fall', 'lore-zl-ev-deodesia', 'lore-zl-ev-uglug-war']) assert.ok(entries.has(key), key)
assert.equal(entries.get('lore-zlatai').kind, 'people')
assert.equal(world.version, Math.max(original.version, VERSION))
const ours = world.entries.filter((e) => /^lore-(zlatai|god-(leto|holo|mira)|z[klsdo]-)/.test(e.id))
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
  assert.equal(Object.keys(spec.settlements).length, provinces.length, name + ': описания всех поселений')
  assert.ok(provinces.every((p) => p.description), name)
  assert.equal(new Set(provinces.map((p) => p.name)).size, provinces.length, name + ': названия без повторов')
  for (const [pid, , old] of spec.renames) assert.equal(original.provinces.find((p) => p.id === pid).name, original.version >= VERSION ? byId.get(pid).name : old, name)

  const records = [...entries.values()].filter((e) => e.id.startsWith(`lore-${prefix}-`))
  const people = records.filter((e) => e.kind === 'character')
  assert.equal(people.length, spec.persons.length)
  assert.ok(people.filter((p) => p.base.secret).length >= people.length / 2, name + ': тайны')
  for (const p of people) assert.ok(p.base.props.race && p.base.props.gender && p.base.props.occupation && p.base.summary, p.id)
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

  assert.equal(world.places.find((p) => p.id === state.base.capitalId)?.base.stateId, stateId)
  assert.ok(entries.has(state.base.rulerId) && entries.has(state.base.dynastyId) && entries.has(state.base.religionId), name)
  for (const { patch } of state.history) assert.ok(!patch.rulerId || entries.has(patch.rulerId))
  for (const key of ['motto', 'government', 'ideology', 'culture', 'languages', 'army', 'navy', 'economy', 'laws', 'diplomacy', 'description', 'secret', 'treasury']) assert.ok(state.base[key], `${name}: ${key}`)
  assert.equal(state.factions.reduce((s, f) => s + f.influence, 0), 100, name + ': влияние фракций')
  for (const unit of state.base.military.formations) {
    assert.ok(byId.get(unit.base)?.settlement, name + ' ' + unit.id)
    const commander = entries.get(unit.cmd.entryId)
    assert.equal(unit.cmd.name, commander?.base.name)
    assert.ok(commander.to == null && world.calendar.present - commander.from >= adult, commander.id)
  }
  const marches = world.armies.filter((a) => a.id.startsWith(`lore-army-${prefix}-`))
  assert.equal(marches.length, spec.marches.length)
  for (const march of marches) {
    const stops = march.waypoints.map(({ x, y }) => provinces.find((p) => p.settlement.x === x && p.settlement.y === y))
    assert.ok(stops.every((stop, i) => stop && (!i || stop.neighbors.includes(stops[i - 1].id))), march.id)
  }
}
const firstPass = JSON.stringify(world)
applyZlataiDetail(world)
assert.equal(JSON.stringify(world), firstPass, 'повторный прогон ничего не меняет')

const { outputFiles } = await build({
  stdin: { contents: `
    export { openCasket } from './src/renderer/src/components/Casket'
    export { countWounds } from './src/renderer/src/components/Wound'
    export { countCharters } from './src/renderer/src/components/Charters'
    export { weighMercy } from './src/renderer/src/components/Mercy'
    export { migrateZlatai } from './src/main/countryLoreMigration'`, resolveDir: process.cwd() },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false, external: ['react', 'react/jsx-runtime', 'zustand', 'immer', 'nanoid'],
})
const { createRequire } = await import('node:module')
const bundle = { exports: {} }
Function('exports', 'module', 'require', outputFiles[0].text)(bundle.exports, bundle, createRequire(process.cwd() + '/x.js'))
const { openCasket, countWounds, countCharters, weighMercy, migrateZlatai } = bundle.exports
const organ = (id) => entries.get(id).base
const state = (stateId) => world.states.find((s) => s.id === stateId)
const reignAt = (stateId, date) => state(stateId).history.filter((h) => h.date <= date).sort((a, b) => a.date - b.date).at(-1).patch.rulerId

// у всех экранов: летопись правителей сходится с записями механики, последняя запись — нынешний год
for (const spec of SPECS) {
  const data = organ(`lore-${spec.prefix}-${spec.organ}`)[spec.authority]
  assert.equal(data.records.at(-1).date, world.calendar.present, spec.name)
  for (const record of data.records) assert.equal(record.rulerId, reignAt(spec.stateId, record.date), `${spec.name} ${record.year}`)
}
const trials = (data, ...ids) => data.records.at(-1).trials.filter((t) => ids.includes(t.id))

const casket = organ('lore-zk-casket').casket
for (const r of casket.records) assert.ok(r.stakes.reduce((a, b) => a + b, 0) <= casket.total && casket.heirs.some((h) => h.id === r.named))
assert.equal(openCasket(casket, 1010).outcome, 'calm')
assert.equal(openCasket(casket, 1010, trials(casket, 'bogdan-gains')).outcome, 'strife')
assert.equal(openCasket(casket, 1010, trials(casket, 'zabava-court')).outcome, 'calm')
assert.equal(openCasket(casket, 1010, trials(casket, 'forged')).outcome, 'torn')

const wound = organ('lore-zs-wound').wound
for (const r of wound.records) assert.equal(countWounds(wound, r.year).leader, r.polis, 'Союз ' + r.year)
for (const polis of wound.polises) assert.ok(world.provinces.find((p) => p.id === polis.province).name === polis.name, polis.name)
assert.equal(countWounds(wound, 1010, trials(wound, 'yut-raid')).leader, 'yut')
assert.equal(countWounds(wound, 1010, trials(wound, 'forged')).leader, 'ost')
assert.equal(countWounds(wound, 1010, trials(wound, 'quiet')).leader, null)

const charters = organ('lore-zd-charters').charters
for (const r of charters.records) {
  assert.equal(r.holders.length, charters.partners.length)
  assert.equal(countCharters(charters, r.year).leader, r.house, 'Дэодэсия ' + r.year)
}
assert.equal(countCharters(charters, 1010, trials(charters, 'break-so')).leader, 'kal')
assert.equal(countCharters(charters, 1010, trials(charters, 'pav-away')).leader, 'kan')
assert.equal(countCharters(charters, 1010, trials(charters, 'uglug')).live, 7)
assert.equal(countCharters(charters, 1010, trials(charters, 'crisis')).leader, null)

const mercy = organ('lore-zo-mercy').mercy
assert.equal(weighMercy(mercy, 987).deposed, true)
assert.equal(weighMercy(mercy, 989).state, 'ok')
assert.equal(weighMercy(mercy, 1009).state, 'soft')
assert.equal(weighMercy(mercy, 1009).deposed, false)
assert.equal(weighMercy(mercy, 1010).deposed, false)
assert.equal(weighMercy(mercy, 1010, trials(mercy, 'trolls')).deposed, true)
assert.equal(weighMercy(mercy, 1010, trials(mercy, 'strict')).deposed, false)
assert.equal(weighMercy(mercy, 1010, trials(mercy, 'exposed')).deposed, true)

// миграция: пустые поля заполняются, названия меняются, правки автора остаются
if (original.version < VERSION) {
  const saved = structuredClone(original)
  const zk = SPECS[0]
  saved.provinces.find((p) => p.id === 3598).name = 'Моё название'
  const config = { stateId: zk.stateId, prefix: 'zk', authority: 'casket', organ: 'casket',
    renamed: zk.renames.map(([id, , old]) => [id, old]), areas: Object.entries(zk.areas).map(([id, [, old]]) => [id, old]) }
  migrateZlatai(saved, world, config)
  const migrated = saved.states.find((s) => s.id === zk.stateId)
  assert.equal(migrated.base.capitalId, 'lore-zk-capital')
  assert.equal(migrated.base.dynastyId, 'lore-zk-dom')
  assert.equal(saved.provinces.find((p) => p.id === 3733).name, 'Златайск')
  assert.equal(saved.provinces.find((p) => p.id === 3598).name, 'Моё название')
  assert.equal(saved.maps.find((m) => m.id === 'map-city-zlatoitsa').name, 'Златайск — план города')
  assert.equal(saved.adminRegions.find((a) => a.id === 'a-517').name, 'Курень Златайска')
  assert.equal(migrated.base.military.formations[0].cmd.entryId, 'lore-zk-ognislav')
  const merged = JSON.stringify(saved)
  migrateZlatai(saved, world, config)
  assert.equal(JSON.stringify(saved), merged)
}
console.log('Златаи: народ, боги, четыре страны, механики власти и миграция проверены')
