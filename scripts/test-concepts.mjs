// Проверка Углука, Княжеств Гротта и Офира: лор, провинции, расчёт власти по всем годам и пробам, миграция v98.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { applyConceptsDetail, SPECS, VERSION } from './concepts-detail.mjs'

const original = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const world = structuredClone(original)
const result = applyConceptsDetail(world)
assert.equal(world.version, Math.max(original.version ?? 1, VERSION))
assert.equal(VERSION, 98)
const state = (data, id) => data.states.find((s) => s.id === id)
const entriesOf = (prefix) => new Map(world.entries.filter(({ id }) => id.startsWith(`lore-${prefix}-`)).map((e) => [e.id, e]))

const { outputFiles } = await build({
  stdin: {
    contents: "export { evaluateBowl } from './src/renderer/src/components/Bowl'; export { evaluateLocks } from './src/renderer/src/components/Locks'; export { evaluateSails } from './src/renderer/src/components/Sails'; export { replaceConceptCountry } from './src/main/countryLoreMigration'",
    resolveDir: process.cwd(),
  },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false,
})
const bundle = { exports: {} }
Function('exports', 'module', 'require', outputFiles[0].text)(bundle.exports, bundle, (name) => { throw new Error('нужен ' + name) })
const { evaluateBowl, evaluateLocks, evaluateSails, replaceConceptCountry } = bundle.exports

let total = 0
for (const spec of SPECS) {
  const { prefix, stateId, name } = spec
  const entries = entriesOf(prefix)
  total += entries.size
  const owned = world.provinces.filter((p) => p.owners.at(-1)?.[1] === stateId)
  assert.ok(owned.length >= 4, name)
  assert.ok(owned.every((p) => p.description), `${name}: описания`)
  const st = state(world, stateId)
  for (const key of ['fullName', 'motto', 'government', 'religion', 'culture', 'army', 'economy', 'laws', 'description', 'diplomacy', 'secret']) assert.ok(st.base[key], `${name}: ${key}`)
  assert.equal(st.base.capitalId, `lore-${prefix}-capital`)
  const capital = world.places.find((p) => p.id === st.base.capitalId)
  assert.ok(capital && owned.some((p) => p.settlement.x + 0 <= capital.x + 20 && capital.x - 20 <= p.settlement.x), name)
  assert.ok(entries.has(st.base.rulerId), name)
  assert.ok(world.entries.some(({ id }) => id === st.base.religionId), name)
  assert.ok(st.factions.length >= 4 && st.factions.reduce((sum, f) => sum + f.influence, 0) === 100, `${name}: влияние фракций`)
  assert.ok(st.factions.every((f) => spec.persons.some((p) => p[1] === f.leader)), name)
  assert.ok(!JSON.stringify([...entries.values()]).includes('черновик'), name)
  // люди: 8–15, раса и пол в props, тайна у половины
  const people = [...entries.values()].filter((e) => e.kind === 'character')
  assert.ok(people.length >= 8 && people.length <= 15, `${name}: людей ${people.length}`)
  assert.ok(people.every((e) => e.base.props.race && e.base.props.gender), name)
  assert.ok(people.filter((e) => e.base.secret).length >= people.length / 2, name)
  // родство: родитель старше ребёнка минимум на 16 лет и жив к его рождению
  for (const child of people) {
    for (const rel of ['father', 'mother']) {
      const parent = entries.get(child.base.links[rel])
      if (!child.base.links[rel]) continue
      assert.ok(parent, `${name}: ${child.id}`)
      assert.ok(child.from - parent.from >= 16 * 500, `${child.id}: возраст родителя`)
      assert.ok(parent.to == null || parent.to >= child.from, `${child.id}: родитель умер раньше`)
    }
  }
  for (const e of entries.values()) assert.ok(Object.values(e.base.links).every((id) => entries.has(id) || world.entries.some((x) => x.id === id)), e.id)
  for (const { patch } of st.history.filter((h) => h.id.startsWith(`lore-${prefix}-reign-`))) assert.ok(entries.has(patch.rulerId), name)
  // гарнизоны и командиры
  for (const unit of st.base.military.formations) {
    assert.ok(owned.some((p) => p.id === unit.base), `${name}: ${unit.id} база`)
    assert.ok(unit.cmd.entryId?.startsWith(`lore-${prefix}-`) && entries.get(unit.cmd.entryId).base.name === unit.cmd.name, `${name}: ${unit.id} командир`)
  }
  // походы по смежным провинциям
  const marches = world.armies.filter((a) => a.id.startsWith(`lore-army-${prefix}-`))
  assert.equal(marches.length, 2, name)
  for (const march of marches) {
    const stops = march.waypoints.map(({ x, y }) => owned.find((p) => p.settlement.x === x && p.settlement.y === y))
    assert.ok(stops.every((s, i) => s && (!i || s.neighbors.includes(stops[i - 1].id))), `${name}: ${march.id}`)
  }
}
assert.ok(total >= result.entries, `записей ${total} < ${result.entries}`) // династии (v103) добавляют дома под тем же префиксом

// провинции, владельцы и рельеф не тронуты
assert.deepEqual(world.provinces.map(({ owners, settlement: s }) => [owners, s?.x, s?.y]), original.provinces.map(({ owners, settlement: s }) => [owners, s?.x, s?.y]))
assert.deepEqual(world.states.filter(({ id }) => !SPECS.some((s) => s.stateId === id)), original.states.filter(({ id }) => !SPECS.some((s) => s.stateId === id)))
assert.equal(world.provinces.filter((p) => p.owners.at(-1)?.[1] === '114cbdfb-d').length, 26)
assert.equal(world.provinces.filter((p) => p.owners.at(-1)?.[1] === 'a2fe6381-f').length, 16)
assert.equal(world.provinces.filter((p) => p.owners.at(-1)?.[1] === '91b342d4-5').length, 4)
const named = (pid) => world.provinces.find((p) => p.id === pid).name
for (const [pid, n] of [[3497, 'Углук'], [3484, 'Углукиш'], [3529, 'Углонг'], [3541, 'Камень'], [3431, 'Хувудстад'], [3557, 'Туна'], [3567, 'Дюп'], [3384, 'Юта'], [3053, 'Рали-гед'], [3236, 'Грилод'], [3229, 'Калинор'], [3169, "Крони'гад"]]) assert.equal(named(pid), n)
assert.equal(world.maps.find((m) => m.id === 'map-city-vuguztar').name, 'Хувудстад — план города')
assert.equal(state(world, 'a2fe6381-f').base.military.navy.squadrons.find((s) => s.id === 's1').count, 20)
// Углук — «пять богов Хаоса»: вера Хаос, записи Гурб-Гаша и Бурдяка в мире
assert.equal(state(world, '91b342d4-5').base.religionId, 'lore-house-chaos')
assert.ok(['lore-gurbgash', 'lore-burdyak'].every((id) => world.entries.some((e) => e.id === id)))
assert.ok(JSON.stringify([...entriesOf('gr').values()]).includes('Вампиров нет'))

const organOf = (prefix, organ, field) => entriesOf(prefix).get(`lore-${prefix}-${organ}`).base[field]
const reignAt = (stateId, date) => state(world, stateId).history.filter((h) => h.date <= date).sort((a, b) => a.date - b.date).at(-1)

// ——— Углук: Большая Миска ———
const bowl = organOf('ug', 'bowl', 'bowl')
for (const r of bowl.records) {
  const calc = evaluateBowl(r)
  assert.equal(calc.holder.id, r.holder, `Миска ${r.year}`)
  assert.equal(reignAt('91b342d4-5', r.date).patch.rulerId, r.holderId, `Миска ${r.year}: летопись`)
}
assert.equal(bowl.records.filter((r) => evaluateBowl(r).night).length, 1)
assert.equal(bowl.records.find((r) => r.year === 988).holder, 'uglukugluk')
const nowB = bowl.records.at(-1)
assert.equal(nowB.date, world.calendar.present)
const t = (id) => nowB.trials.filter((x) => x.id === id)
const bowlHolder = (...ids) => { const e = evaluateBowl(nowB, nowB.trials.filter((x) => ids.includes(x.id))); return [e.holder.id, e.night, e.grumblers] }
assert.deepEqual(bowlHolder(), ['uglukugluk', false, 180])
assert.deepEqual(bowlHolder('ransom'), ['drolg', true, 250])
assert.deepEqual(bowlHolder('caves'), ['uglukugluk', false, 120])
assert.deepEqual(bowlHolder('ransom', 'caves'), ['drolg', true, 250])
assert.deepEqual(bowlHolder('hurt'), ['uglukugluk', false, 180])
assert.deepEqual(bowlHolder('ransom', 'hurt'), ['drolg', true, 250])
assert.equal(t('raid').length, 1)

// ——— Гротта: три запора ———
const locks = organOf('gr', 'locks', 'locks')
for (const r of locks.records) {
  const e = evaluateLocks(locks, r)
  assert.equal(e.closed, r.year === 1004, `Запоры ${r.year}`)
  assert.equal(reignAt('114cbdfb-d', r.date).patch.rulerId, r.princeId, `Запоры ${r.year}: летопись`)
}
const l981 = evaluateLocks(locks, locks.records.find((r) => r.year === 981))
assert.equal(l981.courtOn, false)
assert.equal(l981.cases.filter((c) => !c.pass).length, 2)
const nowL = locks.records.at(-1)
const lk = (...ids) => { const e = evaluateLocks(locks, nowL, nowL.trials.filter((x) => ids.includes(x.id))); return [e.locked, e.closed] }
assert.deepEqual(lk(), [2, false])
assert.deepEqual(lk('mother-away'), [3, true])
assert.deepEqual(lk('court-flees'), [4, true])
assert.deepEqual(lk('prince-sick'), [4, true])
assert.deepEqual(lk('deal'), [1, false])
assert.deepEqual(lk('mother-away', 'deal'), [3, true])

// ——— Офир: двадцать парусов ———
const sails = organOf('of', 'sails', 'sails')
for (const r of sails.records) {
  const e = evaluateSails(sails, r)
  const holder = e.thin ? e.leader.entryId : r.sultanId
  assert.equal(holder, r.holderId, `Паруса ${r.year}`)
  assert.equal(reignAt('a2fe6381-f', r.date).patch.rulerId, r.holderId, `Паруса ${r.year}: летопись`)
}
assert.deepEqual(sails.records.filter((r) => evaluateSails(sails, r).thin).map((r) => r.year), [984])
const nowS = sails.records.at(-1)
assert.equal(nowS.date, world.calendar.present)
assert.equal(evaluateSails(sails, nowS).total, 20)
const sl = (...ids) => { const e = evaluateSails(sails, nowS, nowS.trials.filter((x) => ids.includes(x.id))); return [e.fed, e.thin, e.thin ? e.leader.id : 'sultan'] }
assert.deepEqual(sl(), [12, false, 'sultan'])
assert.deepEqual(sl('storm'), [10, true, 'hai'])
assert.deepEqual(sl('raid'), [9, true, 'hai'])
assert.deepEqual(sl('ships'), [14, false, 'sultan'])
assert.deepEqual(sl('ban'), [9, true, 'mal'])
assert.deepEqual(sl('storm', 'ships'), [12, false, 'sultan'])

// ——— миграция v98: сохранённый мир с заготовками ———
const saved = structuredClone(original)
state(saved, 'a2fe6381-f').base.econ.treasury = 777
state(saved, 'a2fe6381-f').base.military.orders = [{ id: 'my-order' }]
saved.provinces.find((p) => p.id === 3484).name = 'Моя поляна' // игрок переименовал сам
saved.provinces.find((p) => p.id === 3431).description = 'Моя запись'
const configs = [
  { stateId: '91b342d4-5', prefix: 'ug', authority: 'bowl', organ: 'bowl', renamed: [[3497, 'Таргург-Ухт'], [3484, 'Моруз-Тар'], [3529, 'Дрогагнак'], [3541, 'Грош-Ухт']], areas: [['a-516', 'Стоянка Таргург-Ухт']] },
  { stateId: '114cbdfb-d', prefix: 'gr', authority: 'locks', organ: 'locks', renamed: [[3431, 'Вугуз-Тар'], [3557, 'Гашаг-Тар']], areas: [['a-488', 'Стоянка Вугуз-Тар']] },
  { stateId: 'a2fe6381-f', prefix: 'of', authority: 'sails', organ: 'sails', renamed: [[3053, 'Кассарир'], [3236, 'Эль-Лифур']], areas: [['a-467', 'Вилайет Кассарир']] },
]
for (const c of configs) replaceConceptCountry(saved, world, c)
assert.equal(state(saved, 'a2fe6381-f').base.econ.treasury, 777)
assert.equal(state(saved, 'a2fe6381-f').base.military.orders[0].id, 'my-order')
assert.equal(state(saved, 'a2fe6381-f').base.military.navy.squadrons.find((s) => s.id === 's1').count, 20)
assert.equal(saved.provinces.find((p) => p.id === 3484).name, 'Моя поляна')
assert.equal(saved.provinces.find((p) => p.id === 3497).name, 'Углук')
assert.equal(saved.provinces.find((p) => p.id === 3557).name, 'Туна')
assert.equal(saved.adminRegions.find((a) => a.id === 'a-488').name, 'Нижнее княжество')
assert.deepEqual(saved.entries.find((e) => e.id === 'lore-gr-locks').base.locks, locks)
assert.equal(state(saved, '114cbdfb-d').base.dynastyId, 'lore-gr-ma')
const once = JSON.stringify(saved)
for (const c of configs) replaceConceptCountry(saved, world, c)
assert.equal(JSON.stringify(saved), once)
// повторный шаг конвейера не меняет мир
const first = JSON.stringify(world)
applyConceptsDetail(world)
assert.equal(JSON.stringify(world), first)
console.log('Углук, Гротта, Офир:', result, '— лор, расчёты власти по годам и пробам, миграция проверены')
