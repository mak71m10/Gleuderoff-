import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

async function load(file) {
  const source = await readFile(new URL(file, import.meta.url), 'utf8')
  const js = ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 })
  return import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'))
}

const { joinRoads } = await load('../src/renderer/src/city3d/roads.ts')
const { buildStreets } = await load('../src/renderer/src/city3dStreets.ts')

const lines = [
  { r: [[0, 0], [20, 0]], w: 6 },
  { r: [[10, 0.9], [10, 12]], w: 2 },
  { r: [[20.5, 0.5], [30, 8]], w: 3 },
  { r: [[10, -1.5], [10, -12]], w: 2 }
]
const joined = joinRoads(lines)
assert.deepEqual(joined[1].r[0], [10, 0], 'Ветвь входит в середину главной оси')
assert.deepEqual(joined[2].r[0], [20, 0], 'Близкие концы имеют общий узел')
assert.deepEqual(joined[3].r[0], [10, -1.5], 'Разрыв больше метра сохраняется')
assert.deepEqual(lines[1].r[0], [10, 0.9], 'Исходный план остаётся прежним')

const onRing = (x, z) => x >= 5 && x <= 25 && z >= 5 && z <= 25 &&
  (x < 7 || x > 23 || z < 7 || z > 23)
const doors = [[6, 24], [24, 24]]
const streets = buildStreets({
  W: 30, H: 30, cell: 1,
  free: onRing, roadAt: (x, z) => Number(onRing(x, z)),
  hub: [15, 6], mains: [[6, 6], [24, 6]], doors
})
const trip = streets.trip(doors[0], doors[1])
assert.ok(trip?.length > 2)
for (let i = 1; i < trip.length; i += 2) {
  assert.ok(trip[i] > 23, 'Маршрут идёт по нижней улице кольца')
}
console.log('Дороги 3D: примыкания и маршрут по кольцу прошли проверку.')
