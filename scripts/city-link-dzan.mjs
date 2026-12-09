// Привязывает отрисованные карты Дзань Цинь в отдельной копии данных мира.
import { closeSync, openSync, readFileSync, readSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { STATE, STYLE, specFor } from './lib/city-dzan.mjs'

const [input, output] = process.argv.slice(2)
if (!input || !output || resolve(input) === resolve(output)) {
  throw new Error('Использование: node scripts/city-link-dzan.mjs <исходный world.json> <новый world.json>')
}

const assets = 'resources/default-world/maps/cities'
const assetNames = new Set(readdirSync(assets))
const sources = 'source-maps/cities'
const sourceNames = new Set(readdirSync(sources))
const world = JSON.parse(readFileSync(input, 'utf8'))
const state = world.states.find((s) => s.base.name === STATE)
if (!state) throw new Error(`В мире отсутствует ${STATE}`)

const capital = world.places.find((p) => p.id === state.base.capitalId)
if (!capital) throw new Error(`У ${STATE} отсутствует запись столицы`)

const provinces = new Map(world.provinces.filter((p) => p.state === state.id && p.settlement).map((p) => [p.id, p]))
const linked = new Map()
const maps = new Map(world.maps.map((map) => [map.id, map]))
const cityPlaces = new Map()
const head = Buffer.alloc(400)
const assigned = new Map(world.provinces.filter((p) => p.cityMapId).map((p) => [p.cityMapId, p.id]))
let capitalLinked = false

for (const file of assetNames) {
  if (!file.endsWith('.plan.json')) continue
  const slug = file.slice(0, -10)
  const source = `${slug}.json`
  if (!sourceNames.has(source)) continue
  const fd = openSync(join(sources, source), 'r')
  let bytes
  try { bytes = readSync(fd, head, 0, head.length, 0) }
  finally { closeSync(fd) }
  const provId = Number(head.toString('utf8', 0, bytes).match(/"provId":(\d+)/)?.[1])
  const province = provinces.get(provId)
  if (!province) continue

  const name = province.name
  const id = `map-city-${slug}`
  if (linked.has(provId)) throw new Error(`Два плана для ${name} (провинция ${provId})`)
  if (assigned.has(id) && assigned.get(id) !== provId) {
    throw new Error(`Карта ${id} уже принадлежит другой провинции`)
  }

  const plan = JSON.parse(readFileSync(join(assets, file), 'utf8'))
  if (plan.scene?.style !== STYLE || !plan.buildings?.length || !assetNames.has(`${slug}.webp`)) {
    throw new Error(`Неполный комплект Дзань Цинь: ${slug}`)
  }

  const isCapital = capital.innerMapId
    ? capital.innerMapId === id
    : Math.hypot(capital.x - province.settlement.x, capital.y - province.settlement.y) < 30
  const { landmarks } = specFor(province, null, { slug })
  const markerSpecs = new Map(landmarks.map(([label, type, , description]) => [label, { type, description }]))
  const prefix = `city-${slug}-`
  cityPlaces.set(id, (plan.landmarks ?? []).map(({ b, name: label }, index) => {
    const row = plan.buildings[b]
    const spec = markerSpecs.get(label)
    if (!row || !spec) throw new Error(`Не удалось связать ориентир ${label} в ${name}`)
    let ring = row.slice(2)
    if (ring[0] === ring.at(-2) && ring[1] === ring.at(-1)) ring = ring.slice(0, -2)
    let x = 0
    let y = 0
    for (let i = 0; i < ring.length; i += 2) {
      x += ring[i]
      y += ring[i + 1]
    }
    const type = spec.type === 'academy' || spec.type === 'warehouse' ? 'landmark' : spec.type
    return {
      id: prefix + index, mapId: id, building: b,
      x: +(x * 2 / ring.length).toFixed(1), y: +(y * 2 / ring.length).toFixed(1),
      base: { name: label, type, stateId: state.id, population: '', ruler: '', description: spec.description, image: '' },
      history: [], from: null, to: null,
    }
  }))

  maps.set(id, {
    id, name: `${name} — план города`, kind: 'city', image: `maps/cities/${slug}.webp`,
    width: plan.w, height: plan.h, plan: `maps/cities/${file}`, ...(isCapital ? { placeId: capital.id } : {}),
  })
  province.cityMapId = id
  if (isCapital) {
    capital.innerMapId = id
    capitalLinked = true
  }
  linked.set(provId, slug)
}

const missing = [...provinces.values()].filter((p) => !linked.has(p.id))
if (!provinces.size || missing.length) {
  throw new Error(`Комплект неполон. Без плана: ${missing.map((p) => p.name).join(', ')}`)
}
if (!capitalLinked) throw new Error('В комплекте не найдена карта столицы')

world.maps = [...maps.values()]
world.places = world.places.filter((p) => {
  const generated = /^city-(.*)-\d+$/.exec(p.id)
  return !generated || !cityPlaces.has(`map-city-${generated[1]}`)
})
const landmarks = [...cityPlaces.values()].flat()
world.places.push(...landmarks)
writeFileSync(output, JSON.stringify(world), { flag: 'wx' })
console.log(`${STATE}: привязано ${linked.size} карт, ориентиров: ${landmarks.length}`)
