// Проверка орочьих кланов первой пятёрки: лор, родословные, поселения, гарнизоны, походы, пять механик власти, миграция v96.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { applyOrcsADetail, SPECS, VERSION } from './orcs-a-detail.mjs'

const original = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const world = structuredClone(original)
applyOrcsADetail(world)
const entries = new Map(world.entries.map((entry) => [entry.id, entry]))
assert.equal(world.version, Math.max(original.version, VERSION))
const mine = new Set(SPECS.map((s) => s.stateId))
assert.deepEqual(world.states.filter((s) => !mine.has(s.id)), original.states.filter((s) => !mine.has(s.id)), 'чужие страны не тронуты')
assert.deepEqual(world.provinces.map((p) => p.owners), original.provinces.map((p) => p.owners))
const ours = world.entries.filter((e) => /^lore-(hr|rz|ku|dr|rf)-/.test(e.id))
assert.equal(new Set(ours.map((e) => e.id)).size, ours.length, 'свои id без повторов')

const own = (data, stateId) => data.provinces.filter((p) => p.owners.at(-1)?.[1] === stateId)
const adult = 20 * 500
for (const spec of SPECS) {
  const { prefix, name, stateId } = spec
  const state = world.states.find((s) => s.id === stateId)
  const provinces = own(world, stateId)
  const byId = new Map(provinces.map((p) => [p.id, p]))
  assert.equal(Object.keys(spec.settlements).length, provinces.length, name + ': описания всех поселений')
  assert.ok(provinces.every((p) => p.description), name)
  assert.equal(new Set(provinces.map((p) => p.description)).size, provinces.length, name + ': описания без повторов')
  const records = [...entries.values()].filter((e) => e.id.startsWith(`lore-${prefix}-`))
  const people = records.filter((e) => e.kind === 'character')
  assert.ok(people.length >= 8 && people.length <= 15, name + ': людей ' + people.length)
  assert.equal(people.length, spec.persons.length)
  assert.ok(people.filter((p) => p.base.secret).length >= people.length / 2, name + ': тайны')
  for (const p of people) assert.ok(p.base.props.race && p.base.props.gender && p.base.props.occupation && p.base.summary, p.id)
  assert.ok(new Set(people.map((p) => p.base.props.gender)).size === 2, name + ': оба пола')
  assert.ok(records.filter((e) => e.kind === 'event').length >= 9, name + ': хроника')
  assert.equal(records.filter((e) => e.kind === 'dynasty').length, spec.houses.length)
  for (const house of records.filter((e) => e.kind === 'dynasty')) assert.ok(people.some((p) => p.base.links.dynasty === house.id), house.id)
  for (const child of people) {
    for (const parentId of [child.base.links.father, child.base.links.mother].filter(Boolean)) {
      const parent = entries.get(parentId)
      assert.ok(parent && child.from - parent.from >= adult, child.id + ' младше родителя недостаточно')
      assert.ok(parent.to == null || parent.to >= child.from, child.id + ' родился после смерти родителя')
    }
    const span = child.base.props.race === 'Человек' ? 90 : 66
    assert.ok(child.to == null || child.to - child.from <= span * 500, child.id + ': столько не живут')
  }
  for (const record of records) assert.ok(Object.values(record.base.links).every((x) => entries.has(x)), record.id)
  assert.ok(!JSON.stringify(records).includes('черновик'))
  assert.equal(world.places.find((p) => p.id === state.base.capitalId)?.base.stateId, stateId)
  assert.ok(entries.has(state.base.rulerId) && entries.has(state.base.dynastyId) && (!state.base.religionId || entries.has(state.base.religionId)), name)
  for (const { patch } of state.history) assert.ok(!patch.rulerId || entries.has(patch.rulerId))
  for (const key of ['motto', 'government', 'ideology', 'culture', 'languages', 'army', 'navy', 'economy', 'laws', 'diplomacy', 'description', 'secret', 'treasury']) assert.ok(state.base[key], `${name}: ${key}`)
  assert.equal(state.factions.reduce((s, f) => s + f.influence, 0), 100, name + ': влияние фракций')
  for (const unit of state.base.military.formations) {
    if (!unit.cmd.entryId?.startsWith(`lore-${prefix}-`)) continue
    assert.ok(byId.get(unit.base)?.settlement, name + ' ' + unit.id)
    const commander = entries.get(unit.cmd.entryId)
    assert.equal(unit.cmd.name, commander?.base.name)
    assert.ok(commander.to == null && world.calendar.present - commander.from >= adult, commander.id)
  }
  assert.equal(state.base.military.formations.filter((u) => u.cmd.entryId?.startsWith(`lore-${prefix}-`)).length, spec.formations.length, name + ': гарнизоны')
  const marches = world.armies.filter((a) => a.id.startsWith(`lore-army-${prefix}-`))
  assert.equal(marches.length, spec.marches.length)
  for (const march of marches) {
    const stops = march.waypoints.map(({ x, y }) => provinces.find((p) => p.settlement.x === x && p.settlement.y === y))
    assert.ok(stops.every((stop, i) => stop && (!i || stop.neighbors.includes(stops[i - 1].id))), march.id)
  }
  // экономика и войско в масштабе Орды (≈90 тыс. жителей — ≈5 тыс. бойцов)
  const men = state.base.military.companies.reduce((s, c) => s + c.men, 0)
  assert.ok(men > 900 && men < 6000, name + ': войско ' + men)
}
const firstPass = JSON.stringify(world)
applyOrcsADetail(world)
assert.equal(JSON.stringify(world), firstPass, 'повторный прогон ничего не меняет')

const { outputFiles } = await build({
  stdin: { contents: `
    export { tendFire } from './src/renderer/src/components/CouncilFire'
    export { readCovenant } from './src/renderer/src/components/Covenant'
    export { walkBorder } from './src/renderer/src/components/BorderGrants'
    export { countBenches } from './src/renderer/src/components/Benches'
    export { readOath } from './src/renderer/src/components/OathStones'
    export { migrateCountryLore } from './src/main/countryLoreMigration'`, resolveDir: process.cwd() },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false, external: ['react', 'react/jsx-runtime', 'zustand', 'immer', 'nanoid'],
})
const { createRequire } = await import('node:module')
const bundle = { exports: {} }
Function('exports', 'module', 'require', outputFiles[0].text)(bundle.exports, bundle, createRequire(process.cwd() + '/x.js'))
const { tendFire, readCovenant, walkBorder, countBenches, readOath, migrateCountryLore } = bundle.exports
const organ = (id) => entries.get(id).base
const state = (stateId) => world.states.find((s) => s.id === stateId)
const reignAt = (stateId, date) => state(stateId).history.filter((h) => h.date <= date).sort((a, b) => a.date - b.date).at(-1).patch.rulerId
for (const spec of SPECS) {
  const data = organ(`lore-${spec.prefix}-${spec.organ}`)[spec.authority]
  assert.equal(data.records.at(-1).date, world.calendar.present, spec.name)
  for (const record of data.records) assert.equal(record.rulerId, reignAt(spec.stateId, record.date), `${spec.name} ${record.year}`)
  for (let i = 1; i < data.records.length; i++) assert.ok(data.records[i].date > data.records[i - 1].date, spec.name + ': годы по порядку')
}
const trials = (data, ...ids) => data.records.at(-1).trials.filter((t) => ids.includes(t.id))

// Хай-рок: общий костёр
const fire = organ('lore-hr-circle').councilFire
assert.equal(fire.logs.length, 5)
assert.equal(tendFire(fire, 1010).state, 'circle')
assert.equal(tendFire(fire, 1010, trials(fire, 'orda-road')).state, 'full')
assert.equal(tendFire(fire, 1010, trials(fire, 'orda-road')).burn[3], 0, 'полено Рогтер-зока тлеет')
assert.equal(tendFire(fire, 1010, trials(fire, 'orda-road', 'krel-stone', 'ford-quarrel')).state, 'cold')
assert.equal(tendFire(fire, 1001).lit, 4)
assert.equal(tendFire(fire, 962).state, 'full')
for (const r of fire.records) assert.ok(r.burn.length === 5 && r.burn.every((b) => b >= 0 && b <= fire.max))
for (const log of fire.logs) assert.ok(entries.has(log.keeperId), log.id)

// Рогтер-зок: ряд
const cov = organ('lore-rz-moot').covenant
assert.equal(cov.camps.length, 6)
assert.equal(readCovenant(cov, 1010).against, 3)
assert.equal(readCovenant(cov, 1010).pathClear, false)
assert.equal(readCovenant(cov, 1010, trials(cov, 'orda-winter')).pathClear, true)
assert.equal(readCovenant(cov, 1010, trials(cov, 'buy-grosh')).against, 2)
assert.equal(readCovenant(cov, 1010, trials(cov, 'ruins-patrol')).against, 5)
assert.equal(readCovenant(cov, 1001).pathClear, true, 'Урзаге показали дорогу')
assert.equal(readCovenant(cov, 962).pathClear, false)
for (const camp of cov.camps) assert.ok(entries.has(camp.elderId) && camp.clauses.length >= 2)

// Крел-уру: наделы межи
const grants = organ('lore-ku-mezha').borderGrants
assert.equal(grants.sectors.length, 6)
for (const r of grants.records) assert.ok(r.sectors.length === 6 && r.sectors.every((row) => /^[hef]{4}$/.test(row)))
assert.equal(walkBorder(grants, 1010).state, 'whole')
assert.equal(walkBorder(grants, 1010).sectors[4].filled, 2)
assert.equal(walkBorder(grants, 1010, trials(grants, 'neth-raid')).state, 'hole')
assert.equal(walkBorder(grants, 1010, trials(grants, 'neth-raid', 'defector')).state, 'whole')
assert.equal(walkBorder(grants, 1010, trials(grants, 'ghosts')).holes.length, 2)
assert.equal(walkBorder(grants, 1001).state, 'hole')
assert.equal(walkBorder(grants, 983).state, 'whole')

// Дрофтарруг: пустые лавки
const lodge = organ('lore-dr-lodge').benches
assert.equal(lodge.kins.reduce((s, k) => s + k.benches, 0), 60)
for (const r of lodge.records) {
  const row = countBenches(lodge, r.year)
  assert.ok(row.rows.every((k) => k.filled >= 0 && k.empty >= 0 && k.covered >= 0 && k.filled + k.empty + k.covered === k.benches), `лавки ${r.year}`)
}
for (let i = 1; i < lodge.records.length; i++) {
  const sum = (r) => countBenches(lodge, r.year).rows.reduce((s, k) => s + k.covered, 0)
  assert.ok(sum(lodge.records[i]) >= sum(lodge.records[i - 1]), 'завешенные лавки не оживают')
}
assert.equal(countBenches(lodge, 1010).total, 42)
assert.equal(countBenches(lodge, 1010).sits, true)
assert.equal(countBenches(lodge, 1010).host, 'shagok')
assert.equal(countBenches(lodge, 1009).sits, false)
assert.equal(countBenches(lodge, 1001).host, 'zakag', 'при равенстве остаётся прежний')
assert.equal(countBenches(lodge, 1003).host, 'shagok')
assert.equal(countBenches(lodge, 1010, trials(lodge, 'plague')).sits, false)
assert.equal(countBenches(lodge, 1010, trials(lodge, 'raid', 'refugees')).total, 47)
assert.equal(countBenches(lodge, 1010, trials(lodge, 'exposed')).total, 33)

// Рифлердер: Камни присяги (люди, абсолютная монархия Норцев)
const oath = organ('lore-rf-oath').oathStones
assert.equal(oath.folks.length, 4)
assert.equal(readOath(oath, 1010).wholeCount, 3)
assert.equal(readOath(oath, 1010).held, true)
assert.equal(readOath(oath, 1010).united, false)
assert.equal(readOath(oath, 1010, trials(oath, 'tithe')).held, false)
assert.equal(readOath(oath, 1010, trials(oath, 'silence')).held, false)
assert.equal(readOath(oath, 1010, trials(oath, 'gifts')).united, true)
assert.equal(readOath(oath, 1010, trials(oath, 'hostages')).held, true)
assert.equal(readOath(oath, 960).united, true)
assert.equal(readOath(oath, 997).stones[3].whole, true)
for (const r of oath.records) assert.ok(r.cracks.length === 4 && r.cracks.every((c) => c >= 0 && c <= oath.max))
for (const f of oath.folks) assert.ok(entries.get(f.elderId), 'старейшина ' + f.id)
// Рифлердер — государство людей: ни одного орка, поселения с людскими названиями, культура провинций не орочья
for (const e of ours) if (e.id.startsWith('lore-rf-') && e.kind === 'character') assert.equal(e.base.props.race, 'Человек', e.id)
const rfOwned = world.provinces.filter((p) => p.owners?.at(-1)?.[1] === '3e635045-6')
assert.equal(rfOwned.length, 37)
for (const name of ['Рифлердер', 'Мернер', 'Натор', 'Морик']) assert.ok(rfOwned.some((p) => p.name === name), name)
assert.ok(rfOwned.every((p) => p.culture !== 'orcish'), 'культура провинций Рифлердера')
assert.equal(state('3e635045-6').base.rulerId, 'lore-rf-teobald')
// Хай-рок: канон автора — два склада, Тьма, кулачный круг, чемпион
assert.ok(entries.has('lore-hr-fists') && entries.has('lore-hr-gorb'), 'кулачный круг и чемпион')
assert.match(state('4ae55d4e-6').base.government, /Абсолютная монархия/)
assert.equal(state('4ae55d4e-6').base.religionId, 'lore-house-dark')
for (const bad of ['Орсиниум', 'Даггерфол', 'Вейрест', 'Антиклер', 'Торуг', 'Кратос']) assert.ok(!JSON.stringify([...entries.values()].filter((e) => e.id.startsWith('lore-hr-'))).includes(bad), bad)

// миграция v96: у установленного мира пустые поля заполняются, правки автора и картинки остаются
const saved = structuredClone(original)
for (const spec of SPECS) {
  const lore = (row) => row.id.startsWith(`lore-${spec.prefix}-`)
  saved.entries = saved.entries.filter((e) => !lore(e))
  saved.places = saved.places.filter((p) => !lore(p))
  saved.armies = saved.armies.filter((a) => !a.id.startsWith(`lore-army-${spec.prefix}-`))
  const target = saved.states.find((s) => s.id === spec.stateId)
  for (const key of ['fullName', 'motto', 'ruler', 'rulerId', 'government', 'description', 'secret', 'capitalId', 'laws']) target.base[key] = ''
  target.history = target.history.filter((h) => !h.id.startsWith(`lore-${spec.prefix}-reign-`))
  target.factions = []
  for (const p of own(saved, spec.stateId)) p.description = ''
}
const mineProvince = own(saved, SPECS[0].stateId)[0]
mineProvince.description = 'Моё описание'
for (const spec of SPECS) migrateCountryLore(saved, world, { stateId: spec.stateId, prefix: spec.prefix, authority: spec.authority, organ: spec.organ })
for (const spec of SPECS) {
  const migrated = saved.states.find((s) => s.id === spec.stateId)
  assert.equal(migrated.base.capitalId, `lore-${spec.prefix}-capital`)
  assert.ok(migrated.base.motto && migrated.base.secret, spec.name)
  assert.ok(saved.entries.some((e) => e.id === `lore-${spec.prefix}-${spec.organ}` && e.base[spec.authority]), spec.name)
  assert.equal(migrated.history.filter((h) => h.id.startsWith(`lore-${spec.prefix}-reign-`)).length, spec.reigns.length)
  assert.equal(migrated.factions.length, spec.factions.length)
}
assert.equal(mineProvince.description, 'Моё описание', 'правки автора остаются')
const merged = JSON.stringify(saved)
for (const spec of SPECS) migrateCountryLore(saved, world, { stateId: spec.stateId, prefix: spec.prefix, authority: spec.authority, organ: spec.organ })
assert.equal(JSON.stringify(saved), merged, 'повторная миграция ничего не меняет')
console.log('Орочьи кланы (первая пятёрка): лор, пять механик власти и миграция проверены')
