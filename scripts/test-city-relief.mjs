// Синтетическая долина, дорога и берег. Планы и мир для проверки не нужны.
import assert from 'node:assert/strict'
import { build } from 'esbuild'

const { outputFiles } = await build({
  stdin: { contents: "export * from './city3d/relief'; export * from './cityLandscape'", resolveDir: 'src/renderer/src' },
  bundle: true, write: false, format: 'esm', platform: 'node'
})
const { cityLandscape, shapeSlope, retainingWalls } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))

const plan = {
  w: 1080, h: 720, buildings: [],
  scene: {
    fit: { river: 1, coast: 1 }, rocky: 1,
    dist: [[-90, -90, 1300, -90, 1300, 900, -90, 900]],
    water: [[0, 0, 100, 0, 100, 720, 0, 720]],
    rivers: [{ r: [50, 340, 1080, 380], w: 18 }]
  }
}
const initial = JSON.stringify(plan)
const svg = cityLandscape(plan, 'Замок & порт')
assert.match(svg, /M50\.0 340\.0L1080\.0 380\.0/)
assert.match(svg, /M0\.0 0\.0L100\.0 0\.0/)
assert.match(svg, /#b5a88b/)
assert.match(svg, /Замок &#38; порт/)
assert.equal(svg, cityLandscape(plan, 'Замок & порт'))
assert.equal(JSON.stringify(plan), initial)
assert.equal(cityLandscape({ ...plan, scene: {} }), null)
assert.equal(cityLandscape({ ...plan, scene: { ...plan.scene, style: 'deep' } }), null)

const xs = [-250, ...Array.from({ length: 121 }, (_, i) => i * 4 - 240), 250]
const sample = (a, x, z) => a[xs.indexOf(z) * xs.length + xs.indexOf(x)]
function slope(rocky) {
  const heights = Float32Array.from(xs.flatMap(() => xs.map(x => x === -140 ? -3 : 1)))
  shapeSlope({
    xs, zs: xs, heights, rocky, radius: 150, center: [0, 0], margin: 80,
    world: x => x, noise: () => .5, occupied: (_, z) => Math.abs(z) < 9 ? 1 : 0,
    water: x => x === -140 ? 1 : 0
  })
  assert(heights.every(Number.isFinite))
  assert.equal(sample(heights, -140, 0), -3)
  assert.equal(sample(heights, 250, 12), 1)
  assert(sample(heights, 96, 0) > sample(heights, 0, 0))
  assert(sample(heights, -136, 0) <= 1.1)
  return heights
}
const hills = slope(false), rock = slope(true)
assert(sample(rock, 96, 0) > sample(hills, 96, 0))
assert(sample(rock, 100, 120) > sample(rock, 100, 0) + 60)
assert(sample(rock, 100, -128) < sample(rock, 100, 0))
assert.deepEqual(rock, slope(true))

const blocks = []
const road = [{ r: [[0, 0], [24, 0]], w: 4 }]
retainingWalls(road, (_, z) => 12 + z * .3, x => x < 6 ? 1 : 0, () => 0,
  () => ({ box: (...args) => blocks.push(args) }), '#888')
assert(blocks.length > 0)
assert(blocks.every(([x, , z]) => x >= 6 && z < -2))
console.log('Проверены слой плана, уклоны, ущелье, русло и подпорные стенки.')
