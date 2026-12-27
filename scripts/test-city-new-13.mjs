// Проверка без перезаписи мира. Читаем те же планы и растры, которые попадут в приложение.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { buildSync } from 'esbuild'
import { createRequire } from 'node:module'
import { newCities } from './lib/city-new-13.mjs'
import { registerCities } from './city-new-13.mjs'
import { checkPlan } from './city-check.mjs'

// Проверяем те же профили и модели, которые выберет 3D при загрузке плана.
const { outputFiles } = buildSync({
  stdin: {
    contents: "export { STYLES } from './src/renderer/src/city3d'; export { cityProfile, planLandmarks } from './src/renderer/src/city3d/landmarks'",
    resolveDir: process.cwd(),
  },
  bundle: true, platform: 'node', write: false, packages: 'external', format: 'cjs', loader: { '.webp': 'empty', '.bin': 'empty' },
})
const mod = { exports: {} }
new Function('module', 'require', outputFiles[0].text)(mod, createRequire(import.meta.url))
const { STYLES, cityProfile, planLandmarks } = mod.exports
const models = {
  luchelella: ['lighthouse', 'bank'], ravelola: ['adit'], erbah: ['lighthouse'],
  vesland: ['longhouse', 'shipyard'], halvhaug: ['longhouse', 'shipyard'],
  altiko: ['pillar'], solerate: ['brinewell', 'market'], verarone: ['castle'], sienano: ['tarworks', 'warehouse'],
}

const read = p => JSON.parse(readFileSync(p, 'utf8'))
const world = read(process.env.CITY_WORLD_INPUT ?? 'resources/default-world/world.json')
const before = new Map(world.places.filter(p => p.mapId === 'world' && p.id.startsWith('lore-'))
  .map(p => [p.id, [p.x, p.y, p.base.name, p.base.type]]))
const settlements = JSON.stringify(world.provinces.map(p => p.settlement))
const stats = registerCities(world)
assert.deepEqual(stats, { maps: 52, settlements: 39, linked: 37 })
const first = JSON.stringify(world)
registerCities(world)
assert.ok(first === JSON.stringify(world), 'Повторный шаг изменил мир')
assert.ok(settlements === JSON.stringify(world.provinces.map(p => p.settlement)))
const places = new Map(world.places.map(p => [p.id, p]))
for (const [id, point] of before) {
  const p = places.get(id)
  assert.deepEqual([p.x, p.y, p.base.name, p.base.type], point, id)
}
const cities = newCities(world)
assert.equal(new Set(cities.map(c => c.slug)).size, 52)
assert.equal(cities.filter(c => c.main).length, 13)
const linked = new Set()
for (const c of cities) {
  const id = 'map-city-' + c.slug
  const p = places.get(c.place)
  const map = world.maps.find(m => m.id === id)
  const province = world.provinces.find(p => p.id === c.provId)
  assert.equal(map.placeId, p.id)
  assert.equal(p.innerMapId, id)
  assert.equal(p.base.stateId, c.stateId)
  assert.equal(p.base.type, c.main ? 'capital' : c.kind)
  if (c.main) {
    const small = cities.filter(t => t.stateId === c.stateId && !t.main)
    assert.ok(small.length >= 3 && small.length <= 6)
    assert.ok(small.some(t => t.kind === 'village') && small.some(t => t.kind !== 'village'))
  }
  if (!c.point) {
    assert.equal(province.cityMapId, id)
    if (!c.main && ['village', 'fishing'].includes(province.settlement.type)) assert.equal(c.kind, 'village')
  } else assert.notEqual(province.cityMapId, id)
  const plan = read('resources/default-world/' + map.plan)
  const s = plan.scene
  assert.ok(STYLES[s.style], c.slug)
  const profile = cityProfile(s.style, c.state)
  assert.ok([c.state, c.analogue].includes(profile.страна), c.name)
  const marks = new Map(plan.landmarks.map(l => [l.b, l.name]))
  const slots = planLandmarks(s, s.s, marks, plan.buildings.length)
  for (const kind of models[c.slug] ?? []) assert.ok(slots.some(q => q.kind === kind), c.name + ' ' + kind)
  assert.deepEqual([plan.w, plan.h, s.terrain.wx, s.terrain.wy], [map.width, map.height, p.x, p.y], c.slug)
  const source = read('source-maps/cities/' + c.slug + '.json')
  assert.equal(source.features.find(f => f.id === 'values').provId, c.provId)
  if (process.argv.includes('--regenerate')) {
    const { default: organic } = await import('./city-organic.mjs')
    assert.ok(JSON.stringify(organic(c)) === JSON.stringify(source), 'Не воспроизводится ' + c.slug)
  }
  const img = sharp('resources/default-world/' + map.image)
  const { width, height, format } = await img.metadata()
  // у перестроенных городов картинка 1:1 с планом, у особых — вдвое крупнее
  assert.ok([1, c.px].some((k) => width === map.width * k && height === map.height * k) && format === 'webp', c.slug)
  await img.resize(64).raw().toBuffer()
  const check = checkPlan(c.slug, plan)
  assert.ok(check.ok, check.line)
  if (c.kind === 'village') {
    assert.equal(s.walls.length, 0)
    assert.ok(plan.buildings.length < 60)
  } else if (!c.style.startsWith('orc-camp-')) {
    assert.equal(s.dense, 1)
    if (c.main) assert.ok(s.sites.length >= 2)
  }
  if (c.kind === 'port') assert.ok(s.water.length && s.planks.length, c.name)
  for (const [i,m] of c.local.entries()) {
    const site = places.get('city-' + c.slug + '-' + i)
    assert.equal(site.mapId, id)
    assert.equal(site.building, plan.landmarks.find(l => l.name === m.title).b)
    if (m.source) {
      assert.equal(m.source.innerMapId, id)
      linked.add(m.source.id)
    }
  }
}
assert.equal(places.get('city-erbah-lamp').building, places.get('city-erbah-0').building)
assert.notEqual(places.get('city-erbah-lamp').x, places.get('city-erbah-0').x)
assert.equal(places.get('lore-sb-lamp').innerMapId, 'map-city-erbah')
assert.equal(linked.size + 1, stats.linked)
for (const id of ['city-solerate-1', 'city-verarone-0', 'city-sienano-1']) assert.equal(places.get(id).base.type, 'dungeon')
console.log('Проверены планы, привязки, повторная регистрация и WebP:', stats)
