// Проверка Алых Королевств, Империи Йота, Азами, Западной и Восточной Яны: лор, расчёт власти по годам и пробам, миграция v99.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { applyElzaYanaDetail, SPECS, VERSION } from './elza-yana-detail.mjs'

const original = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const world = structuredClone(original)
const result = applyElzaYanaDetail(world)
assert.equal(world.version, Math.max(original.version ?? 1, VERSION))
assert.equal(VERSION, 99)
const state = (data, id) => data.states.find((s) => s.id === id)
const entriesOf = (prefix) => new Map(world.entries.filter(({ id }) => id.startsWith(`lore-${prefix}-`)).map((e) => [e.id, e]))

const comps = ['Touchstone', 'Veins', 'Egg', 'Godord', 'Youngest']
const { outputFiles } = await build({
  stdin: {
    contents: comps.map((c) => `export { evaluate${c} } from './src/renderer/src/components/${c}'`).join(';') + "; export { replaceConceptCountry } from './src/main/countryLoreMigration'",
    resolveDir: process.cwd(),
  },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false,
})
const bundle = { exports: {} }
Function('exports', 'module', 'require', outputFiles[0].text)(bundle.exports, bundle, (name) => { throw new Error('нужен ' + name) })
const { evaluateTouchstone, evaluateVeins, evaluateEgg, evaluateGodord, evaluateYoungest, replaceConceptCountry } = bundle.exports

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
  assert.ok(entries.has(st.base.rulerId), name)
  assert.ok(world.entries.some(({ id }) => id === st.base.religionId), name)
  assert.ok(st.factions.length >= 4 && st.factions.reduce((sum, f) => sum + f.influence, 0) === 100, `${name}: влияние фракций`)
  assert.ok(st.factions.every((f) => spec.persons.some((p) => p[0] === f.leader || p[1] === f.leader)), name)
  assert.ok(!JSON.stringify([...entries.values()]).includes('черновик'), name)
  const people = [...entries.values()].filter((e) => e.kind === 'character')
  assert.ok(people.length >= 8 && people.length <= 15, `${name}: людей ${people.length}`)
  assert.ok(people.every((e) => e.base.props.race && e.base.props.gender), name)
  assert.ok(people.filter((e) => e.base.secret).length >= people.length / 2, name)
  for (const child of people) {
    for (const rel of ['father', 'mother']) {
      if (!child.base.links[rel]) continue
      const parent = entries.get(child.base.links[rel])
      assert.ok(parent, `${name}: ${child.id}`)
      assert.ok(child.from - parent.from >= 16 * 500, `${child.id}: возраст родителя`)
      assert.ok(parent.to == null || parent.to >= child.from, `${child.id}: родитель умер раньше`)
    }
  }
  for (const e of entries.values()) assert.ok(Object.values(e.base.links).every((id) => entries.has(id) || world.entries.some((x) => x.id === id)), e.id)
  for (const { patch } of st.history.filter((h) => h.id.startsWith(`lore-${prefix}-reign-`))) assert.ok(entries.has(patch.rulerId), name)
  for (const unit of st.base.military.formations) {
    assert.ok(owned.some((p) => p.id === unit.base), `${name}: ${unit.id} база`)
    assert.ok(unit.cmd.entryId?.startsWith(`lore-${prefix}-`) && entries.get(unit.cmd.entryId).base.name === unit.cmd.name, `${name}: ${unit.id} командир`)
  }
  const marches = world.armies.filter((a) => a.id.startsWith(`lore-army-${prefix}-`))
  assert.equal(marches.length, 2, name)
  for (const march of marches) {
    const stops = march.waypoints.map(({ x, y }) => owned.find((p) => p.settlement.x === x && p.settlement.y === y))
    assert.ok(stops.every((s, i) => s && (!i || s.neighbors.includes(stops[i - 1].id))), `${name}: ${march.id}`)
  }
}
assert.equal(total, result.entries)

// провинции и владельцы не тронуты, чужие страны тоже
assert.deepEqual(world.provinces.map(({ owners, settlement: s }) => [owners, s?.x, s?.y]), original.provinces.map(({ owners, settlement: s }) => [owners, s?.x, s?.y]))
assert.deepEqual(world.states.filter(({ id }) => !SPECS.some((s) => s.stateId === id)), original.states.filter(({ id }) => !SPECS.some((s) => s.stateId === id)))
const cnt = (id) => world.provinces.filter((p) => p.owners.at(-1)?.[1] === id).length
assert.deepEqual(['e84e587f-b', '808ad8a8-a', '8daf8330-c', '4f63c70b-b', '63236c63-9'].map(cnt), [35, 18, 16, 38, 9])
// связи: мусорные заменены, свои на месте
assert.ok(world.relations.some((r) => r.id === 'lore-ey-r1'))
assert.ok(!world.relations.some((r) => ['63236c63-9'].includes(r.a) && r.source === 'auto'))

const organOf = (prefix, organ, field) => entriesOf(prefix).get(`lore-${prefix}-${organ}`).base[field]
const reignAt = (stateId, date) => state(world, stateId).history.filter((h) => h.date <= date).sort((a, b) => a.date - b.date).at(-1)
const A = 'e84e587f-b', Yo = '808ad8a8-a', Az = '8daf8330-c', Zy = '4f63c70b-b', Vy = '63236c63-9'

// ——— Алые: Пробирный камень ———
const ts = organOf('al', 'touchstone', 'touchstone')
for (const r of ts.records) {
  const e = evaluateTouchstone(ts, r)
  assert.equal(e.stoneYear, r.year === 1003, `Камень ${r.year}`)
  assert.equal(reignAt(A, r.date).patch.rulerId, r.holderId, `Камень ${r.year}: летопись`)
  if (!e.stoneYear) assert.equal(ts.kingdoms.find((k) => k.id === e.senior.id).name.length > 0, true)
}
const nowT = ts.records.at(-1)
assert.equal(nowT.date, world.calendar.present)
const tt = (...ids) => { const e = evaluateTouchstone(ts, nowT, nowT.trials.filter((x) => ids.includes(x.id))); return [e.senior.id, e.stoneYear] }
assert.deepEqual(tt(), ['luc', false])
assert.deepEqual(tt('yota'), ['luc', false])
assert.deepEqual(tt('plate'), ['sie', false])
assert.deepEqual(tt('full'), ['luc', false])
assert.deepEqual(tt('war'), ['luc', true])
assert.deepEqual(ts.records.filter((r) => evaluateTouchstone(ts, r).stoneYear).map((r) => r.year), [1003])

// ——— Йота: Три жилы ———
const vn = organOf('yo', 'veins', 'veins')
for (const r of vn.records) {
  const e = evaluateVeins(vn, r)
  assert.equal(e.empty, r.year === 995, `Жилы ${r.year}`)
  assert.equal(reignAt(Yo, r.date).patch.rulerId, r.holderId, `Жилы ${r.year}: летопись`)
}
const nowV = vn.records.at(-1)
assert.equal(nowV.date, world.calendar.present)
const vv = (...ids) => { const e = evaluateVeins(vn, nowV, nowV.trials.filter((x) => ids.includes(x.id))); return [e.empty, e.rows.map((x) => x.live)] }
assert.deepEqual(vv(), [false, [true, true, true]])
assert.deepEqual(vv('cave'), [true, [false, true, true]])
assert.deepEqual(vv('sealed'), [true, [false, true, true]])
assert.deepEqual(vv('find'), [false, [true, true, true]])
assert.deepEqual(vv('flood'), [true, [true, false, false]])

// ——— Азами: Первое яйцо ———
const eg = organOf('az', 'egg', 'egg')
for (const r of eg.records) {
  const e = evaluateEgg(eg, r)
  assert.equal(e.empty, r.year === 1003, `Яйцо ${r.year}`)
  assert.equal(reignAt(Az, r.date).patch.rulerId, r.holderId, `Яйцо ${r.year}: летопись`)
}
const nowE = eg.records.at(-1)
assert.equal(nowE.date, world.calendar.present)
const ee = (...ids) => { const e = evaluateEgg(eg, nowE, nowE.trials.filter((x) => ids.includes(x.id))); return [e.winner?.id ?? null, e.empty] }
assert.deepEqual(ee(), ['bak', false])
assert.deepEqual(ee('storm'), [null, true])
assert.deepEqual(ee('waive'), ['pom', false])
assert.deepEqual(ee('fall'), ['chai', false])
assert.deepEqual(ee('chai7'), ['chai', false])
assert.deepEqual(ee('blind'), [null, true])

// ——— Западная Яна: Камень Весланда ———
const gd = organOf('zy', 'godord', 'godord')
for (const r of gd.records) {
  const e = evaluateGodord(gd, r)
  assert.ok(e.lagman, `Годорды ${r.year}: лагман`)
  assert.equal(reignAt(Zy, r.date).patch.rulerId, r.holderId, `Годорды ${r.year}: летопись`)
}
const nowG = gd.records.at(-1)
assert.equal(nowG.date, world.calendar.present)
const gg = (...ids) => { const e = evaluateGodord(gd, nowG, nowG.trials.filter((x) => ids.includes(x.id))); return [e.lagman?.id ?? null, e.best.coalition, e.need, e.total] }
assert.deepEqual(gg(), ['hrt', 650, 517, 1550])
assert.deepEqual(gg('ketil'), ['ves', 690, 517, 1550])
assert.deepEqual(gg('burn'), ['hrt', 810, 570, 1710])
assert.deepEqual(gg('plague'), [null, 440, 444, 1330])
assert.deepEqual(gg('sell'), ['hrt', 650, 517, 1550])

// ——— Восточная Яна: Младший у очага ———
const yg = organOf('vy', 'youngest', 'youngest')
for (const r of yg.records) {
  const e = evaluateYoungest(yg, r)
  assert.equal(reignAt(Vy, r.date).patch.rulerId, r.holderId, `Младший ${r.year}: летопись`)
  assert.equal(e.bare, false, `Младший ${r.year}`)
  assert.equal(entriesOf('vy').get(r.holderId).base.name.length > 0, true)
}
const nowY = yg.records.at(-1)
assert.equal(nowY.date, world.calendar.present)
const yy = (...ids) => { const e = evaluateYoungest(yg, nowY, nowY.trials.filter((x) => ids.includes(x.id))); return [e.chief?.id ?? null, e.bare, e.homeTotal] }
assert.deepEqual(yy(), ['bjo', false, 62])
assert.deepEqual(yy('sail'), ['bjo', true, 56])
assert.deepEqual(yy('return'), ['hal', false, 67])
assert.deepEqual(yy('tribute'), ['tro', false, 62])
assert.deepEqual(yy('lost'), ['bjo', false, 62])

// миграция v99: сохранённый мир получает новые страны, игровые правки остаются
const saved = structuredClone(original)
state(saved, Zy).base.econ.treasury = 777
const configs = [[A, 'al', 'touchstone'], [Yo, 'yo', 'veins'], [Az, 'az', 'egg'], [Zy, 'zy', 'godord'], [Vy, 'vy', 'youngest']].map(([stateId, prefix, authority]) => ({ stateId, prefix, authority, organ: authority, renamed: [], areas: [] }))
for (const c of configs) replaceConceptCountry(saved, world, c)
assert.equal(state(saved, Zy).base.econ.treasury, 777)
for (const c of configs) {
  assert.deepEqual(saved.entries.find((e) => e.id === `lore-${c.prefix}-${c.organ}`).base[c.authority], world.entries.find((e) => e.id === `lore-${c.prefix}-${c.organ}`).base[c.authority])
  assert.equal(state(saved, c.stateId).base.capitalId, `lore-${c.prefix}-capital`)
}
const once = JSON.stringify(saved)
for (const c of configs) replaceConceptCountry(saved, world, c)
assert.equal(JSON.stringify(saved), once)

// повторный шаг конвейера не меняет мир
const first = JSON.stringify(world)
applyElzaYanaDetail(world)
assert.equal(JSON.stringify(world), first)
console.log('Алые, Йота, Азами, обе Яны:', result)
