// До регистрации: node scripts/test-city-settlements.mjs --slugs
// После RELINK: node scripts/test-city-settlements.mjs <файл с проверяемым миром>
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import sharp from 'sharp'
import { slugOf } from './lore/cities-auto.mjs'

const list = process.argv.includes('--slugs')
const root = 'resources/default-world/'
const input = process.argv.slice(2).find(a => a !== '--slugs') ?? process.env.CITY_WORLD_INPUT ?? root + 'world.json'
const world = JSON.parse(readFileSync(input))
const maps = new Map(world.maps.map(m => [m.id, m]))
const settlements = world.provinces.filter(p => p.settlement)
const pending = settlements.filter(p => !maps.get(p.cityMapId)?.plan)
const owners = new Map(settlements.filter(p => p.cityMapId).map(p => [p.cityMapId, p.id]))
const problems = []
const slugs = new Set()
for (const p of list ? pending : settlements) {
  try {
    const map = maps.get(p.cityMapId)
    if (!list) assert(map?.plan && map.image, 'нет ссылки на план')
    const base = slugOf(p.name)
    const slug = list ? (owners.has('map-city-' + base) ? base + '-p' + p.id : base) : map.id.slice('map-city-'.length)
    assert(!slugs.has(slug), 'повтор ссылки ' + slug)
    const planFile = list ? 'maps/cities/' + slug + '.plan.json' : map.plan
    const imageFile = list ? 'maps/cities/' + slug + '.webp' : map.image
    const plan = JSON.parse(readFileSync(root + planFile))
    assert(plan.scene?.style && plan.buildings?.length, 'нет сцены или зданий')
    assert(existsSync(root + imageFile), 'нет ' + imageFile)
    if (list) {
      assert(!maps.has('map-city-' + slug), 'имя карты занято')
      const source = JSON.parse(readFileSync('source-maps/cities/' + slug + '.json'))
      const id = source.features.find(f => f.id === 'values')?.provId
      if (id != null) assert.equal(id, p.id, 'исходник другой провинции')
      const town = source.features.find(f => f.id === 'town')
      if (town?.dense && town.walls != null) {
        const rings = source.features.find(f => f.id === 'walls').geometries.length
        assert.equal(plan.scene.citadel >= 0, rings > town.walls, 'привязка цитадели')
      }
      const image = await sharp(root + imageFile).metadata()
      assert.equal(image.format, 'webp')
      assert(image.width >= 2048 && image.height > 0, 'размер растра')
      const type = p.settlement.type
      assert.equal(Boolean(plan.scene.ruins), type === 'ruins')
      if (type === 'ruins') assert(!plan.landmarks.length && !plan.scene.fields.length, 'жилая метка или поле на руинах')
      if (['village', 'fishing'].includes(type)) {
        assert(!plan.scene.walls.length && !plan.scene.gates?.length, 'у деревни есть стена или ворота')
        assert(plan.buildings.length >= 15 && plan.buildings.length <= 60, 'размер деревни ' + plan.buildings.length)
        if (type === 'fishing') assert(plan.scene.water.length, 'нет берега')
      }
      if (['town', 'port', 'city'].includes(type)) assert(plan.scene.dense, 'нет плотной застройки')
    }
    slugs.add(slug)
  } catch (error) {
    problems.push(p.id + ' ' + p.name + ' — ' + error.message)
  }
}
if (problems.length) {
  console.error(problems.join('\n'))
  process.exitCode = 1
} else if (list) {
  if (!slugs.size) throw Error('Нет непривязанных планов. Не запускайте city-maps с пустым списком.')
  console.log([...slugs].join(' '))
} else console.log('Поселений с планом и картой', slugs.size, 'из', settlements.length)
