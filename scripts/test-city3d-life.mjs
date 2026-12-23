import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { buildSync } from 'esbuild'
import * as T from 'three'

const bundle = buildSync({
  stdin: { contents: ['city3dLife', 'city3dRaces', 'city3d/citizens', 'city3d/wardrobe', 'city3d/market', 'city3d/bazaar', 'city3d/skyline']
    .map(name => "export * from './" + name + "'").join('\n'), resolveDir: process.cwd() + '/src/renderer/src' },
  platform: 'node', bundle: true, write: false, format: 'cjs', packages: 'external', logLevel: 'error', loader: { '.webp': 'empty', '.bin': 'empty' }
})
const mod = { exports: {} }
new Function('module', 'require', bundle.outputFiles[0].text)(mod, createRequire(import.meta.url))
const { createLife, createCitizens, RACES, RACE_BY_ID, populationFor, wardrobe, meetingPlaces, visit, step, STRIDE, strideFor } = mod.exports

const outfit = (id, seed, role = 'man', country = 'Империя') => {
  const race = RACE_BY_ID.get(id)
  return wardrobe(country, 'empire')({ race, seed, role, skin: race.skin[0], hair: race.hair[0], cloth: '#774433', legs: '#443322', skirt: null })
}
assert.equal(outfit('skugga', 1).high, true)
assert.equal(outfit('skugga', 34).high, false)
assert.equal(outfit('skugga', 1, 'child').high, false)
assert.equal(outfit('imperials', 44, 'man', 'Западная Яна').calling, 'моряк')
assert.equal(outfit('imperials', 44, 'man', 'Дзань Цинь').cut, 'east')
assert.equal(outfit('imperials', 44, 'man', 'Эль-Амур').cut, 'south')
assert.notEqual(outfit('imperials', 9).cloth, outfit('imperials', 9, 'man', 'Джака').cloth)
assert.equal(outfit('imperials', 2, 'guard', 'Джака').cloth, '#e8e0d0')
const pop = populationFor({ state: '', style: 'orc-camp-lodge', culture: 'imperial', water: true, forest: .8, hills: true, rocky: true, buildings: 500 })
assert.deepEqual(pop.map(p => p.race.id), ['orcs'])
assert.ok(RACE_BY_ID.has('goblins') && RACE_BY_ID.has('gremlins'))

assert.equal(outfit('imperials', 8, 'man', 'Фейноко').calling, 'ремесленник')
assert.notEqual(outfit('imperials', 8, 'man', 'Империя').cloth, outfit('imperials', 8, 'man', 'Церковь Тьмы').cloth)
assert.equal(outfit('imperials', 8).calling, 'монах')
const { marketStock, stallRows, bazaar, skyline, gatherings } = mod.exports
const population = (population, style = 'empire') => Object.fromEntries(populationFor({
  state: '', style, population, culture: 'imperial', water: true, forest: .32, hills: false, rocky: true, buildings: 500
}).map(p => [p.race.id, p.weight]))
const league = population('Около 800 тысяч: элеонов — 58 %, людей — 28 %, эльфов — 6 %, прочих — 8 %', 'cray')
assert.equal(league.eleons, 58)
assert.ok(Math.abs(Object.values(league).reduce((a,b) => a+b) - 100) < 1e-6)
const joint = population('Норды и гладры — по 3 %, дварфов и гномов Гарских копей — 7 %')
assert.equal(joint.nords, 3)
assert.equal(joint.gladry, 3)
assert.equal(joint.dwarves + joint.gnomes, 7)
assert.equal(population('Элеонов — 42,5 %').eleons, 42.5)
assert.deepEqual(population('налог — 5 %'),population(''))
assert.deepEqual(marketStock('fish','Рыба, зерно и шёлк'), ['fish','bread','bolts'])
assert.deepEqual(marketStock('iron','Вино и соль'), ['metal','wine','salt'])
assert.ok(marketStock().length)
const polygon = [[0,0],[30,0],[30,8],[9,8],[9,25],[0,25]]
for (const winding of [1,-1]) {
  const [x,z,dx,dz] = stallRows(winding > 0 ? polygon : polygon.slice().reverse(),winding*393).next().value
  assert.ok(x > 0 && x < 30 && z > 0 && z < 8 && dz === -1 && dx === 0)
}
const groups = gatherings([[20,20]], [], () => true, 3)
assert.deepEqual(groups.map(g => g.length), [3,2,3])
for (const g of groups) for (const p of g) {
  assert.ok(Math.abs(p.x + Math.sin(p.a) - g.reduce((a,s) => a+s.x,0)/g.length) < .02)
  assert.ok(Math.abs(p.z + Math.cos(p.a) - g.reduce((a,s) => a+s.z,0)/g.length) < .02)
}
assert.deepEqual(gatherings([[0,0]],[],() => false, 1),[])
const street = new T.Scene()
for (const mobile of [false,true]) {
  const site = { x: 0, y: 1, z: 0, a: 0, color: '#234567', stock: 'fish' }
  const shop = bazaar(street,mobile,[site],[site],[site],[site])
  const sky = skyline(street,mobile,[[0,18,0]],undefined,[0,0],75,false)
  const count = name => street.getObjectByName(name).count
  const camera = new T.Vector3(0,2,1)
  shop.update(camera,0)
  sky.tick(10,0,camera)
  assert.equal(count('Прилавки'),1)
  assert.equal(count('Стяги'),1)
  assert.equal(count('Товар fish'),1)
  assert.equal(count('Птицы над городом'),mobile ? 18 : 44)
  assert.ok(street.children.every(m => m.isInstancedMesh && m.instanceMatrix.array.every(Number.isFinite)))
  shop.update(camera,1)
  sky.tick(11,1,camera)
  assert.equal(count('Птицы над городом'),0)
  assert.equal(count('Товар fish'),0)
  shop.update(camera.setX(57),0)
  assert.equal(count('Товар fish'),mobile ? 0 : 1)
  shop.update(camera.setX(700),0)
  sky.tick(12,0,camera)
  assert.equal(count('Стяги'),0)
  assert.equal(count('Прилавки'),0)
  shop.dispose()
  sky.dispose()
  assert.equal(street.children.length,0)
}
const short = strideFor(outfit('imperials', 24, 'woman', 'Дзань Цинь'))
assert.ok(short < STRIDE)

// Во время опоры пятка не движется в мире и не проваливается в землю.
for (const stride of [STRIDE, short]) for (let i = 0; i <= 200; i++) {
  const { rise, hip, knee } = step(i / 100 * Math.PI, true, stride)
  const bottom = .756 + rise - .4 * (Math.cos(hip) + Math.cos(hip + knee))
  const z = i * stride / 200 - .4 * (Math.sin(hip) + Math.sin(hip + knee))
  assert.ok(bottom >= -1e-6)
  if (i <= 100) {
    assert.ok(Math.abs(bottom) < 1e-6)
    assert.ok(Math.abs(z - stride / 4) < 1e-6)
  }
}
const scene = new T.Scene(), citizens = createCitizens(scene, 2)
let fineCount = 0, mediumCount = 0
for (const race of RACES) {
  const key = {}
  for (const fine of [true, false]) {
    const look = outfit(race.id, 1)
    citizens.show([{ key, look, fine, x: 2, y: 1, z: 2, ph: 1, a: 0, moving: true, scale: 1 }], 1)
    scene.updateMatrixWorld()
    const visible = scene.children.filter(m => m.visible)
    assert.equal(visible.length, 1)
    assert.ok(scene.children.length <= 4)
    const [mesh] = visible
    assert.ok(mesh.isSkinnedMesh)
    assert.equal(mesh.material.map.image.width, 512)
    const g = mesh.geometry
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    assert.ok(g.attributes.normal.array.every(Number.isFinite))
    assert.ok(g.attributes.uv.array.every(v => v >= 0 && v <= 1))
    assert.ok(g.attributes.skinIndex.array.every(j => j < mesh.skeleton.bones.length))
    if (fine) fineCount = g.index.count / 3
    else mediumCount = g.index.count / 3
  }
  assert.ok(fineCount > mediumCount * 2)
}
citizens.dispose()
assert.equal(scene.children.length, 0)
const [stop] = meetingPlaces([], [{ x: 1, z: 1, a: 0 }], () => true)
assert.ok(stop.z > 3 && Math.cos(stop.a) < 0)
assert.equal(meetingPlaces([[5, 2], [-4, -5]], [], () => true).length, 2)
assert.equal(meetingPlaces([[5, 2], [-4, -5]], [], () => false).length, 0)
const walker = { ...stop, speed: 1 }
let far = 0
for (let i = 0; i < 420; i++) {
  visit(walker, stop, 1 / 30)
  far = Math.max(far, stop.back)
}
assert.equal(far, 2)
assert.equal(stop.back, 0)

const size = (buildings, mobile) => {
  let seed = 12
  const rnd = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  const opts = { scene, buildings, mobile, rnd, population: pop, center: [30, 30], radius: 32, size: [80,80],
    gridAt: () => 0, heightAt: () => 1, gates: [[30, 32]], doors: [[30, 30],[42, 42]], pois: [[35,32],[26,25]],
    lamps: [{ x: 28, z: 35 }], vendors: [{ x: 24, z: 30, a: 0 }], streets: { trip: () => new Float32Array([30,30,31,31,32,32,33,33,34,34,35,35]) },
    style: 'orc-camp-lodge', dot: new T.Texture() }
  const life = createLife(opts)
  const visible = () => scene.children.filter(m => m.isSkinnedMesh && m.visible)
  const focus = new T.Vector3(30, 1, 30)
  life.tick(.3, 10, 0, focus, 1)
  assert.ok(visible().length > 0 && visible().length <= (mobile ? 14 : 48))
  assert.ok(visible().filter(m => m.name === 'Житель вблизи').length <= (mobile ? 4 : 12))
  const torches = () => scene.getObjectByName('Факелы').count
  assert.equal(torches(),0)
  life.tick(.3,10.3,.33,focus,1)
  const dusk = torches()
  life.tick(.3,10.6,1,focus,1)
  assert.ok(torches() > 0 && dusk > torches())
  assert.equal(scene.getObjectByName('Голуби').count,0)
  life.setMarks(true)
  life.tick(.3, 11, 1, focus, 5)
  assert.equal(visible().length, 0)
  life.dispose()
  assert.equal(scene.children.length, 0)
  assert.equal(createLife({ ...opts, abandoned: true }).census.length, 0)
  opts.dot.dispose()
  return life.census[0].count
}
assert.ok(size(1200, false) > size(1200, true))
assert.ok(size(1200, true) > size(28, true))
console.log('Жители: проверены народы (' + RACES.length + '), шаг, одежда, рынок, группы, перепись, товары, птицы, факелы, стяги, плотность, смена LOD и выгрузка.')
