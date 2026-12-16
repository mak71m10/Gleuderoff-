// Проверяем форму исходников, не создавая файлов карт и не загружая мир.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { densityOf, keepsDensity } from './city-check.mjs'
import organic from './city-organic.mjs'
import { settlement } from './lib/city-dense.mjs'
import { applyDense, housesFor } from './lib/city-profiles.mjs'

const profiles = Object.values(JSON.parse(readFileSync(new URL('../docs/города/стили-стран.json', import.meta.url))))
const fixture = (state, grow = {}, style) => ({
  slug: 'test-' + state, state, style, custom: 'city-organic.mjs',
  gen: { temple: 1 }, grow: { type: 'road', houses: 275, axis: 12, ...grow },
  landmarks: [['Храм', 'landmark', 'temple'], ['Ратуша', 'landmark', 'plaza']]
})
const plans = new Map()
for (const p of profiles) {
  const c = fixture(p.страна)
  const { pattern } = settlement(c)
  if (!plans.has(pattern)) plans.set(pattern, c)
}
assert.deepEqual([...plans.keys()].sort(), ['bends', 'canal', 'grid', 'rings', 'shore', 'terrace'])
for (const [pattern, c] of plans) {
  if (pattern === 'shore') c.grow.type = 'port'
  const src = organic(structuredClone(c))
  const get = id => src.features.find(f => f.id === id)
  const town = get('town')
  assert.equal(town.pattern, pattern)
  assert.equal(town.scale, 'city')
  assert.ok(get('squares').coordinates.length)
  assert.ok(get('roads').geometries.length > 3)
  if (town.walls) {
    assert.ok(town.gates.length >= 2)
    assert.ok(get('walls').geometries.length)
  }
  if (pattern === 'canal') {
    assert.ok(get('rivers').geometries.length)
    assert.ok(get('bridges').geometries.length)
  }
  if (pattern === 'shore') {
    assert.equal(town.lots, 'piles')
    assert.ok(get('planks').geometries.length)
  }
  const count = get('buildings').coordinates.length + get('prisms').coordinates.length
  assert.ok(count > 100 && count <= 5000)
  assert.equal(new Set(town.sites.map(s => s.b)).size, town.sites.length)
  for (const site of town.sites) {
    assert.ok(site.b >= 0 && site.b < count)
    assert.ok(site.L > 0 && site.W > 0)
    assert.ok(Math.abs(Math.hypot(...site.front) - 1) < .002)
  }
  assert.equal(get('landmarks').items.length, c.landmarks.length)
  if (pattern === 'grid') assert.deepEqual(organic(structuredClone(c)), src)
}
const village = fixture('Горы Века', { type: 'village', houses: 28 })
village.landmarks = village.landmarks.slice(0, 1)
const rural = organic(village).features
assert.equal(rural.find(f => f.id === 'town').scale, 'village')
assert.equal(rural.find(f => f.id === 'walls').geometries.length, 0)
assert.ok(rural.find(f => f.id === 'fields').coordinates.length)
assert.ok(rural.find(f => f.id === 'prisms').coordinates.length)
assert.equal(settlement(fixture('Джака', { houses: 110 })).scale, 'town')
assert.equal(settlement(fixture('Джака')).lots, 'court')
const manual = fixture('Империя', { dense: false })
const auto = fixture('Империя')
const camp = fixture('Дрофтарруг', {}, 'orc-camp-lodge')
applyDense({ provinces: [{ settlement: { type: 'city' }, pop: 40000 }] }, [manual, auto, camp])
assert.equal(manual.grow.dense, false)
assert.equal(camp.grow.dense, undefined)
assert.equal(auto.grow.houses, housesFor(40000, 'city'))
// Даже при пересчёте по населению особая форма мыса не должна превратиться в сетку.
const harbor = fixture('Королевство Норонадо', { type: 'port', harborHeadland: true, churchSquare: true, houses: 110 }, 'noronado')
applyDense({ provinces: [{ settlement: { type: 'port' }, pop: 40000 }] }, [harbor])
assert.equal(harbor.grow.houses, 110)
assert.ok(!organic(harbor).features.find(f => f.id === 'town')?.dense)
// Присвоенный по населению профиль сохраняет радиальные кварталы и местные дворы.
const capital = fixture('Крайдонианская Лига', { type: 'port', dense: true, houses: 698, roads: 3, axis: 105 }, 'cray')
capital.slug = 'vaneel'
capital.gen.citadel = 1
const radial = organic(capital).features
const town = radial.find(f => f.id === 'town')
assert.equal(town.pattern, 'rings')
assert.equal(town.lots, 'piles')
assert.equal(town.scale, 'city')
assert.equal(town.gates.length, 3)
assert.ok(town.sites.some(s => s.kind === 'castle'))
assert.equal(radial.find(f => f.id === 'walls').geometries.length, 2)
const square = (x, y) => [0, 0, x, y, x + 1, y, x + 1, y + 1, x, y + 1, x, y]
const plan = {
  buildings: [square(1, 1), square(5, 5), square(11, 11)],
  scene: { dense: 1, s: 1, outline: [0, 0, 10, 0, 10, 10, 0, 10] }
}
const initial = densityOf(plan)
assert.deepEqual(initial, { count: 3, inside: 2, perHa: 200 })
assert.ok(keepsDensity(initial, densityOf(plan)))
assert.ok(!keepsDensity(initial, null))
assert.ok(!keepsDensity(initial, densityOf({ ...plan, buildings: plan.buildings.slice(0, 2) })))
assert.ok(!keepsDensity(initial, densityOf({ ...plan, buildings: [square(1,1), square(12,1), square(14,1)] })))
assert.ok(!keepsDensity(initial, densityOf({ ...plan, scene: { ...plan.scene, s: 0.8 } })))
console.log('Проверены плотность ядра, цитадель, шесть планировок, размеры поселений, привязки и исключения.')
