// Проверка тайных земель — Гидры, Дресфента и Хамелиги: лор, провинции, расчёт власти по всем годам и пробам, миграция v101.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { applySecretDetail, SPECS, VERSION } from './secret-detail.mjs'

const original = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const world = structuredClone(original)
const result = applySecretDetail(world)
assert.equal(world.version, Math.max(original.version ?? 1, VERSION))
assert.equal(VERSION, 101)
const state = (data, id) => data.states.find((s) => s.id === id)
const entriesOf = (prefix) => new Map(world.entries.filter(({ id }) => id.startsWith(`lore-${prefix}-`)).map((e) => [e.id, e]))

const { outputFiles } = await build({
  stdin: {
    contents: "export { evaluateHeads } from './src/renderer/src/components/Heads'; export { evaluateSalvos } from './src/renderer/src/components/Salvos'; export { evaluatePalette } from './src/renderer/src/components/Palette'; export { replaceConceptCountry } from './src/main/countryLoreMigration'",
    resolveDir: process.cwd(),
  },
  bundle: true, loader: { '.css': 'empty' }, platform: 'node', format: 'cjs', write: false,
})
const bundle = { exports: {} }
Function('exports', 'module', 'require', outputFiles[0].text)(bundle.exports, bundle, (name) => { throw new Error('нужен ' + name) })
const { evaluateHeads, evaluateSalvos, evaluatePalette, replaceConceptCountry } = bundle.exports

const SIZES = { gi: 2, df: 3, ml: 4 }
let total = 0
for (const spec of SPECS) {
  const { prefix, stateId, name } = spec
  const entries = entriesOf(prefix)
  total += entries.size
  const owned = world.provinces.filter((p) => p.owners.at(-1)?.[1] === stateId)
  assert.equal(owned.length, SIZES[prefix], name)
  assert.ok(owned.every((p) => p.description), `${name}: описания`)
  const st = state(world, stateId)
  for (const key of ['fullName', 'motto', 'government', 'religion', 'culture', 'army', 'economy', 'laws', 'description', 'diplomacy', 'secret']) assert.ok(st.base[key], `${name}: ${key}`)
  assert.equal(st.base.capitalId, `lore-${prefix}-capital`)
  const capital = world.places.find((p) => p.id === st.base.capitalId)
  assert.ok(capital, name)
  assert.ok(entries.has(st.base.rulerId), name)
  assert.ok(world.entries.some(({ id }) => id === st.base.religionId), name)
  assert.ok(st.factions.length >= 4 && st.factions.reduce((sum, f) => sum + f.influence, 0) === 100, `${name}: влияние фракций`)
  assert.ok(st.factions.every((f) => spec.persons.some((p) => p[1] === f.leader)), name)
  assert.ok(!JSON.stringify([...entries.values()]).includes('черновик'), name)
  // люди: 8–15, раса и пол, тайна у половины и больше
  const people = [...entries.values()].filter((e) => e.kind === 'character')
  assert.ok(people.length >= 8 && people.length <= 15, `${name}: людей ${people.length}`)
  assert.ok(people.every((e) => e.base.props.race && e.base.props.gender), name)
  assert.ok(people.filter((e) => e.base.secret).length >= people.length / 2, name)
  assert.ok(entries.size >= 30, `${name}: записей ${entries.size}`)
  // родство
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
  // командиры и гарнизоны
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
  // экран: лицо на виду, лицо в записях совпадает с летописью, ссылки живы
  const organ = entries.get(`lore-${prefix}-${spec.organ}`).base[spec.authority]
  assert.ok(organ.face.offices.length >= 5, name)
  for (const o of organ.face.offices) assert.ok(entries.has(o.whoId) && entries.has(o.realId) && o.real, `${name}: личина ${o.title}`)
  const reignAt = (date) => st.history.filter((h) => h.date <= date && h.id.startsWith(`lore-${prefix}-reign-`)).sort((a, b) => a.date - b.date).at(-1)
  for (const r of organ.records) {
    assert.equal(reignAt(r.date).patch.rulerId, r.faceId, `${name} ${r.year}: летопись`)
    assert.equal(r.date, Math.round((r.year - 1) * 500), `${name} ${r.year}: дата`)
  }
  assert.equal(organ.records.at(-1).date, world.calendar.present, name)
}
assert.ok(total >= result.entries, `записей ${total} < ${result.entries}`) // династии (v103) добавляют дома под тем же префиксом

// провинции и владельцы не тронуты
assert.deepEqual(world.provinces.map(({ owners, settlement: s }) => [owners, s?.x, s?.y]), original.provinces.map(({ owners, settlement: s }) => [owners, s?.x, s?.y]))
assert.deepEqual(world.states.filter(({ id }) => !SPECS.some((s) => s.stateId === id)), original.states.filter(({ id }) => !SPECS.some((s) => s.stateId === id)))

const organOf = (prefix, organ, field) => entriesOf(prefix).get(`lore-${prefix}-${organ}`).base[field]

// ——— Гидра: рубка голов ———
const heads = organOf('gi', 'heads', 'heads')
for (const r of heads.records) {
  const e = evaluateHeads(heads, r)
  assert.ok(!e.mute && !e.overgrown, `Головы ${r.year}`)
  assert.equal(e.leader.id, e.heads.reduce((b, h) => (h.necks > b.necks ? h : b)).id)
}
assert.deepEqual(heads.records.map((r) => evaluateHeads(heads, r).fullCount), [4, 5, 5, 5, 5, 5])
assert.deepEqual(heads.records.map((r) => evaluateHeads(heads, r).count), [4, 6, 6, 7, 8, 7])
const nowH = heads.records.at(-1)
assert.equal(nowH.date, world.calendar.present)
const hd = (...ids) => { const e = evaluateHeads(heads, nowH, nowH.trials.filter((x) => ids.includes(x.id))); return [e.fullCount, e.count, e.total, e.mute, e.overgrown, e.leader.base] }
assert.deepEqual(hd(), [5, 7, 34, false, false, 'km'])
assert.deepEqual(hd('cut-km'), [4, 8, 30, false, false, 'bb'])
assert.deepEqual(hd('cut-bb'), [4, 8, 32, false, false, 'km'])
assert.deepEqual(hd('cut-km', 'cut-bb'), [3, 9, 28, true, false, 'sf'])
assert.deepEqual(hd('cut-or'), [4, 6, 30, false, false, 'km'])
assert.deepEqual(hd('burn-mk'), [4, 6, 29, false, false, 'km'])
assert.deepEqual(hd('feed-fk'), [6, 7, 37, false, false, 'km'])
assert.deepEqual(hd('cut-km', 'cut-bb', 'cut-sf'), [2, 10, 27, true, true, 'mk'])
assert.deepEqual(hd('cut-km', 'cut-bb', 'feed-fk'), [4, 9, 31, false, false, 'fk'])
assert.deepEqual(hd('cut-km', 'burn-mk'), [3, 7, 25, true, false, 'bb'])
// рубка не прибавляет шей: отросшие головы вместе имеют ровно остаток
const cutOnce = evaluateHeads(heads, nowH, nowH.trials.filter((x) => x.id === 'cut-km'))
assert.equal(cutOnce.heads.filter((h) => h.id.startsWith('km+')).reduce((s, h) => s + h.necks, 0), 5)

// ——— Дресфент: расписки на залп ———
const salvos = organOf('df', 'salvos', 'salvos')
for (const r of salvos.records) {
  const e = evaluateSalvos(salvos, r)
  assert.equal(e.empty, false, `Погреб ${r.year}`)
  assert.equal(e.issued, r.holders.reduce((s, h) => s + h.count, 0), `Погреб ${r.year}: держатели`)
  assert.equal(e.issued, Object.values(r.seals).reduce((s, q) => s + q.issued, 0))
}
assert.deepEqual(salvos.records.map((r) => [evaluateSalvos(salvos, r).stock, evaluateSalvos(salvos, r).issued, evaluateSalvos(salvos, r).leader.id]), [[27, 36, 'bel'], [18, 36, 'bel'], [25, 35, 'ugl'], [28, 41, 'kam'], [26, 44, 'kam']])
const nowD = salvos.records.at(-1)
assert.equal(nowD.date, world.calendar.present)
const sv = (...ids) => { const e = evaluateSalvos(salvos, nowD, nowD.trials.filter((x) => ids.includes(x.id))); return [e.stock, e.issued, e.blank, e.empty, e.leader.id] }
assert.deepEqual(sv(), [26, 44, 0, false, 'kam'])
assert.deepEqual(sv('sf-stone'), [20, 38, 0, false, 'bel'])
assert.deepEqual(sv('nx-sel'), [22, 40, 1, true, 'kam'])
assert.deepEqual(sv('two-calls'), [21, 39, 0, false, 'kam'])
assert.deepEqual(sv('nitre'), [32, 44, 0, false, 'sel'])
assert.deepEqual(sv('issue-ser'), [26, 50, 0, false, 'kam'])
assert.deepEqual(sv('sf-stone', 'two-calls'), [15, 33, 0, true, 'bel'])
assert.deepEqual(sv('sf-stone', 'two-calls', 'nitre'), [21, 33, 0, false, 'sel'])

// ——— Хамелига: палитра перегонов ———
const palette = organOf('ml', 'palette', 'palette')
for (const r of palette.records) {
  const e = evaluatePalette(palette, r)
  assert.equal(e.grey, false, `Палитра ${r.year}`)
}
assert.deepEqual(palette.records.map((r) => evaluatePalette(palette, r).live), [5, 7, 8, 8, 7, 7])
assert.deepEqual(palette.records.map((r) => evaluatePalette(palette, r).leader.id), ['leone', 'leone', 'agnese', 'agnese', 'donato', 'agnese'])
const nowP = palette.records.at(-1)
assert.equal(nowP.date, world.calendar.present)
const pl = (...ids) => { const e = evaluatePalette(palette, nowP, nowP.trials.filter((x) => ids.includes(x.id))); return [e.live, e.coin, e.grey, e.leader.id, e.failed.length] }
assert.deepEqual(pl(), [7, 30, false, 'agnese', 0])
assert.deepEqual(pl('mark'), [4, 30, true, 'agnese', 0])
assert.deepEqual(pl('wine'), [7, 30, false, 'donato', 0])
assert.deepEqual(pl('dzan-run'), [6, 30, false, 'agnese', 0])
assert.deepEqual(pl('dye-liv'), [8, 18, false, 'oriana', 0])
assert.deepEqual(pl('mark', 'dye-liv', 'dye-ort'), [6, 6, false, 'oriana', 0])
assert.deepEqual(pl('mark', 'fine', 'dye-liv', 'dye-ort'), [4, 10, true, 'agnese', 2])
assert.deepEqual(pl('dye-liv', 'dye-ort', 'fine'), [7, 10, false, 'agnese', 2])

// ——— миграция v101: сохранённый мир с заготовками ———
const saved = structuredClone(original)
// возвращаем заготовки: убираем лор тайных земель и очищаем поля стран
for (const { prefix, stateId } of SPECS) {
  saved.entries = saved.entries.filter((e) => !e.id.startsWith(`lore-${prefix}-`))
  saved.places = saved.places.filter((p) => !p.id.startsWith(`lore-${prefix}-`))
  saved.armies = (saved.armies ?? []).filter((a) => !a.id.startsWith(`lore-army-${prefix}-`))
  const st = state(saved, stateId)
  st.history = st.history.filter((h) => !h.id.startsWith(`lore-${prefix}-`))
  st.factions = []
  for (const key of ['fullName', 'motto', 'ruler', 'rulerTitle', 'rulerId', 'government', 'ideology', 'religion', 'religionId', 'capitalId', 'population', 'army', 'navy', 'economy', 'laws', 'culture', 'languages', 'description', 'diplomacy', 'secret']) st.base[key] = ''
  delete st.base.dynastyId
}
for (const p of saved.provinces) if (SPECS.some((s) => s.stateId === p.owners.at(-1)?.[1])) p.description = ''
state(saved, 'e5ac7d9c-b').base.econ.treasury = 777
state(saved, 'bdcc8b68-d').base.military.orders = [{ id: 'my-order' }]
const configs = [
  { stateId: 'e5ac7d9c-b', prefix: 'gi', authority: 'heads', organ: 'heads', renamed: [], areas: [] },
  { stateId: 'bdcc8b68-d', prefix: 'df', authority: 'salvos', organ: 'salvos', renamed: [], areas: [] },
  { stateId: 'ddf4aa6a-b', prefix: 'ml', authority: 'palette', organ: 'palette', renamed: [], areas: [] },
]
for (const c of configs) replaceConceptCountry(saved, world, c)
assert.equal(state(saved, 'e5ac7d9c-b').base.econ.treasury, 777)
assert.equal(state(saved, 'bdcc8b68-d').base.military.orders[0].id, 'my-order')
assert.deepEqual(saved.entries.find((e) => e.id === 'lore-gi-heads').base.heads, heads)
assert.deepEqual(saved.entries.find((e) => e.id === 'lore-df-salvos').base.salvos, salvos)
assert.deepEqual(saved.entries.find((e) => e.id === 'lore-ml-palette').base.palette, palette)
assert.equal(state(saved, 'ddf4aa6a-b').base.dynastyId, 'lore-ml-sm')
assert.equal(state(saved, 'ddf4aa6a-b').base.name, 'Хамелига')
const once = JSON.stringify(saved)
for (const c of configs) replaceConceptCountry(saved, world, c)
assert.equal(JSON.stringify(saved), once)
// повторный шаг конвейера не меняет мир
const first = JSON.stringify(world)
applySecretDetail(world)
assert.equal(JSON.stringify(world), first)
console.log('Гидра, Дресфент, Хамелига:', result, '— лор, расчёты власти по годам и пробам, миграция проверены')
