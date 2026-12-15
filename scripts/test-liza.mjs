// Проверка Кросчжаса, Анастара, Эль-Амура, Симионов и Южной Башни: лор, провинции, расчёт власти по всем годам и пробам, миграция v100.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { applyLizaDetail, SPECS, VERSION } from './liza-detail.mjs'

const original = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const world = structuredClone(original)
const result = applyLizaDetail(world)
assert.equal(world.version, Math.max(original.version ?? 1, VERSION))
assert.equal(VERSION, 100)
assert.equal(SPECS.length, 5)
const state = (data, id) => data.states.find((s) => s.id === id)
const entriesOf = (prefix) => new Map(world.entries.filter(({ id }) => id.startsWith(`lore-${prefix}-`)).map((e) => [e.id, e]))

const { outputFiles } = await build({
  stdin: {
    contents: [
      "export { evaluateWeights } from './src/renderer/src/components/Weights'",
      "export { evaluateTribute } from './src/renderer/src/components/Tribute'",
      "export { evaluateTrails } from './src/renderer/src/components/Trails'",
      "export { evaluateCondotta } from './src/renderer/src/components/Condotta'",
      "export { evaluateNeedles } from './src/renderer/src/components/Needles'",
      "export { replaceConceptCountry } from './src/main/countryLoreMigration'",
    ].join(';'),
    resolveDir: process.cwd(),
  },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false,
})
const bundle = { exports: {} }
Function('exports', 'module', 'require', outputFiles[0].text)(bundle.exports, bundle, (name) => { throw new Error('нужен ' + name) })
const { evaluateWeights, evaluateTribute, evaluateTrails, evaluateCondotta, evaluateNeedles, replaceConceptCountry } = bundle.exports

const PROVINCES = { ks: 26, an: 14, ea: 18, sm: 5, sb: 6 }
let total = 0
for (const spec of SPECS) {
  const { prefix, stateId, name } = spec
  const entries = entriesOf(prefix)
  total += entries.size
  const owned = world.provinces.filter((p) => p.owners.at(-1)?.[1] === stateId)
  assert.equal(owned.length, PROVINCES[prefix], `${name}: провинций`)
  assert.ok(owned.every((p) => p.description), `${name}: описания`)
  const st = state(world, stateId)
  for (const key of ['fullName', 'motto', 'government', 'religion', 'culture', 'army', 'economy', 'laws', 'description', 'diplomacy', 'secret']) assert.ok(st.base[key], `${name}: ${key}`)
  assert.equal(st.base.capitalId, `lore-${prefix}-capital`)
  assert.ok(world.places.some((p) => p.id === st.base.capitalId), name)
  assert.ok(entries.has(st.base.rulerId), name)
  assert.ok(st.factions.length >= 4 && st.factions.reduce((sum, f) => sum + f.influence, 0) === 100, `${name}: влияние фракций`)
  assert.ok(st.factions.every((f) => spec.persons.some((p) => p[1] === f.leader)), name)
  assert.ok(!JSON.stringify([...entries.values()]).includes('черновик'), name)
  const people = [...entries.values()].filter((e) => e.kind === 'character')
  assert.ok(people.length >= 8 && people.length <= 15, `${name}: людей ${people.length}`)
  assert.ok(people.every((e) => e.base.props.race && e.base.props.gender), name)
  assert.ok(people.filter((e) => e.base.secret).length >= people.length / 2, name)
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
assert.ok(total >= result.entries, `записей ${total} < ${result.entries}`) // династии (v103) добавляют дома под тем же префиксом
assert.equal(result.countries, 5)

// провинции и владельцы не тронуты
assert.deepEqual(world.provinces.map(({ owners, settlement: s }) => [owners, s?.x, s?.y]), original.provinces.map(({ owners, settlement: s }) => [owners, s?.x, s?.y]))
assert.deepEqual(world.states.filter(({ id }) => !SPECS.some((s) => s.stateId === id)), original.states.filter(({ id }) => !SPECS.some((s) => s.stateId === id)))

const organOf = (prefix, organ, field) => entriesOf(prefix).get(`lore-${prefix}-${organ}`).base[field]
const reignAt = (stateId, date) => state(world, stateId).history.filter((h) => h.date <= date).sort((a, b) => a.date - b.date).at(-1)
const nowOf = (data) => { const r = data.records.at(-1); assert.equal(r.date, world.calendar.present); return r }

// ——— Кросчжас: Мать-гиря ———
const weights = organOf('ks', 'weights', 'weights')
assert.equal(weights.markets.length, 26)
for (const r of weights.records) {
  const e = evaluateWeights(weights, r)
  assert.equal(e.thin, r.year === 988, `Гири ${r.year}`)
  assert.equal(reignAt('fe23f15c-c', r.date).patch.rulerId, e.thin ? weights.guild.id : r.sheikhId, `Гири ${r.year}: летопись`)
  assert.equal(r.holderId, e.thin ? weights.guild.id : r.sheikhId, `Гири ${r.year}: хранитель`)
}
const nowW = nowOf(weights)
const wk = (...ids) => { const e = evaluateWeights(weights, nowW, nowW.trials.filter((x) => ids.includes(x.id))); return [e.even, e.thin] }
assert.deepEqual(wk(), [18, false])
assert.deepEqual(wk('stone'), [11, true])
assert.deepEqual(wk('recast'), [22, false])
assert.deepEqual(wk('qin'), [14, true])
assert.deepEqual(wk('jaka'), [16, true])

// ——— Анастар: двойная дань ———
const tribute = organOf('an', 'tribute', 'tribute')
const expectedT = { 978: 'ok', 985: 'ok', 990: 'ok', 994: 'closed-qin', 999: 'ok', 1002: 'hand-qin', 1006: 'empty', 1008: 'ok', 1010: 'ok' }
for (const r of tribute.records) {
  const e = evaluateTribute(tribute, r)
  assert.equal(e.state, expectedT[r.year], `Дань ${r.year}`)
  assert.equal(e.sacks, tribute.sacks)
  assert.equal(e.qin + e.polis + e.home, e.sacks, `Дань ${r.year}: мешки`)
}
const nowT = nowOf(tribute)
const tk = (id) => evaluateTribute(tribute, nowT, nowT.trials.filter((x) => x.id === id)).state
assert.equal(tk('harvest'), 'ok')
assert.equal(tk('powder'), 'empty')
assert.equal(tk('sell'), 'hand-qin')
assert.equal(tk('polis'), 'closed-polis')

// ——— Эль-Амур: хозяева троп ———
const trails = organOf('ea', 'trails', 'trails')
for (const r of trails.records) {
  const e = evaluateTrails(trails, r)
  assert.equal(e.thin, r.year === 990, `Тропы ${r.year}`)
  assert.equal(e.thin ? e.leader.masterId : r.emirId, r.holderId, `Тропы ${r.year}: держатель`)
  assert.equal(reignAt('86899229-7', r.date).patch.rulerId, r.holderId, `Тропы ${r.year}: летопись`)
}
const nowE = nowOf(trails)
assert.equal(evaluateTrails(trails, nowE).total, 41)
const tr = (...ids) => { const e = evaluateTrails(trails, nowE, nowE.trials.filter((x) => ids.includes(x.id))); return [e.closed, e.thin, e.leader.id] }
assert.deepEqual(tr(), [2, false, 'ha'])
assert.deepEqual(tr('storm'), [3, true, 'ha'])
assert.deepEqual(tr('jaka'), [3, true, 'ha'])
assert.deepEqual(tr('pay'), [1, false, 'ha'])
assert.deepEqual(tr('ofir'), [0, false, 'ha'])

// ——— Симионы: ферма и респетто ———
const condotta = organOf('sm', 'condotta', 'condotta')
const expectedC = { 981: 'council', 984: 'keys', 988: 'council', 995: 'council', 1000: 'murmur', 1002: 'keys', 1005: 'council', 1008: 'council', 1010: 'murmur' }
for (const r of condotta.records) {
  const e = evaluateCondotta(condotta, r)
  assert.equal(e.state, expectedC[r.year], `Кондотта ${r.year}`)
  assert.equal(e.state === 'keys' ? r.captainId : r.holderId, r.holderId, `Кондотта ${r.year}: держатель`)
  assert.equal(reignAt('58816f59-4', r.date).patch.rulerId, r.holderId, `Кондотта ${r.year}: летопись`)
}
const nowC = nowOf(condotta)
const ck = (id) => evaluateCondotta(condotta, nowC, nowC.trials.filter((x) => x.id === id)).state
assert.equal(ck('pay'), 'council')
assert.equal(ck('tax'), 'council')
assert.equal(ck('dresfent'), 'council')
assert.equal(ck('late'), 'keys')

// ——— Южная Башня: три стрелки ———
const needles = organOf('sb', 'needles', 'needles')
const expectedN = { 985: 'ok', 990: 'ok', 995: 'ok', 997: 'lost', 1000: 'ok', 1004: 'ok', 1008: 'ok', 1010: 'ok' }
for (const r of needles.records) {
  const e = evaluateNeedles(needles, r)
  assert.equal(e.state, expectedN[r.year], `Стрелки ${r.year}`)
  assert.equal(e.state === 'lost' ? needles.keeper.id : r.magisterId, r.holderId, `Стрелки ${r.year}: держатель`)
  assert.equal(reignAt('8adb33a2-4', r.date).patch.rulerId, r.holderId, `Стрелки ${r.year}: летопись`)
}
const nowN = nowOf(needles)
const nk = (id) => { const e = evaluateNeedles(needles, nowN, nowN.trials.filter((x) => x.id === id)); return [e.drift, e.state] }
assert.deepEqual(nk('secret'), [36, 'shaky'])
assert.deepEqual(nk('north'), [35, 'shaky'])
assert.deepEqual(nk('winter'), [60, 'lost'])
assert.deepEqual(nk('calibrate'), [12, 'ok'])

// ——— миграция v100: сохранённый мир с заготовками ———
const saved = structuredClone(original)
state(saved, 'fe23f15c-c').base.econ = { ...(state(saved, 'fe23f15c-c').base.econ ?? {}), treasury: 555 }
state(saved, '8adb33a2-4').base.military.orders = [{ id: 'my-order' }]
const configs = [
  { stateId: 'fe23f15c-c', prefix: 'ks', authority: 'weights', organ: 'weights', renamed: [], areas: [] },
  { stateId: '6692268c-f', prefix: 'an', authority: 'tribute', organ: 'tribute', renamed: [], areas: [] },
  { stateId: '86899229-7', prefix: 'ea', authority: 'trails', organ: 'trails', renamed: [], areas: [] },
  { stateId: '58816f59-4', prefix: 'sm', authority: 'condotta', organ: 'condotta', renamed: [], areas: [] },
  { stateId: '8adb33a2-4', prefix: 'sb', authority: 'needles', organ: 'needles', renamed: [], areas: [] },
]
for (const c of configs) replaceConceptCountry(saved, world, c)
assert.equal(state(saved, 'fe23f15c-c').base.econ.treasury, 555)
assert.equal(state(saved, '8adb33a2-4').base.military.orders[0].id, 'my-order')
assert.deepEqual(saved.entries.find((e) => e.id === 'lore-ks-weights').base.weights, weights)
assert.deepEqual(saved.entries.find((e) => e.id === 'lore-sb-needles').base.needles, needles)
assert.equal(state(saved, '58816f59-4').base.rulerId, state(world, '58816f59-4').base.rulerId)
const once = JSON.stringify(saved)
for (const c of configs) replaceConceptCountry(saved, world, c)
assert.equal(JSON.stringify(saved), once)
// повторный шаг конвейера не меняет мир
const first = JSON.stringify(world)
applyLizaDetail(world)
assert.equal(JSON.stringify(world), first)
console.log('Кросчжас, Анастар, Эль-Амур, Симионы, Южная Башня:', result, '— лор, расчёты власти по годам и пробам, миграция проверены')
