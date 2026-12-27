// node scripts/test-city3d-world.mjs
import assert from 'node:assert/strict'
import { buildSync } from 'esbuild'
import { createRequire } from 'node:module'
import * as T from 'three'

const { outputFiles } = buildSync({
  stdin: { contents: ['weather', 'landscape', 'views', 'quay'].map(id => `export * from './src/renderer/src/city3d/${id}'`).join('\n'), resolveDir: process.cwd() },
  bundle: true, platform: 'node', external: ['three'], write: false
})
const mod = { exports: {} }
new Function('module', 'require', outputFiles[0].text)(mod, createRequire(import.meta.url))
const { climate, cloudMap, precipitation, frameCity, frameStreet, countryside, farms, quayRuns, buildQuays, moorBoats } = mod.exports
assert.deepEqual(climate('grotta'), [])
assert.deepEqual(climate('deep'), [])
assert.ok(!climate('jaka').includes('snow'))
assert.ok(climate('veka').includes('snow'))
assert.ok(climate('elf').includes('rain'))
const tex = cloudMap(() => .5)
assert.equal(tex.image.data.length, 128 * 128)
assert.equal(new Set(tex.image.data).size, 1)
tex.dispose()

const scene = new T.Scene(), disposable = []
const update = precipitation(scene, true, () => .5, disposable)
for (const weather of ['clear', 'rain', 'snow', 'fog', 'cloud']) {
  update(weather, 10, .2)
  assert.equal(scene.children.length, 1)
  assert.equal(scene.children[0].visible, weather === 'rain' || weather === 'snow')
}
for (const item of disposable) item.dispose()

const cam = new T.PerspectiveCamera(58, 1.8, .25, 12000)
const target = new T.Vector3(), flat = () => 1, empty = () => 0
const pier = { r: [[50, 0], [50, -18]], w: 4 }
frameCity(cam, target, [50, 50], 35, [pier], [], null, flat)
assert.ok(cam.position.z < target.z)
assert.ok(cam.position.y > target.y + 20)
cam.position.set(0, 2.68, 0)
frameStreet(cam, (x, z) => z < -3 || Math.abs(x) > 3 ? 1 : 0, flat, [0, 20])
assert.ok(cam.getWorldDirection(new T.Vector3()).z > .96)

const roads = [{ r: [[50,50],[100,50]], w: 5 }]
const rural = countryside(roads, [50,50], 100, 100, 350, flat, empty)
assert.equal(rural.paths.length, 1)
assert.ok(rural.sites.length >= 2)
assert.equal(countryside(roads, [50,50], 100, 100, 350, x => x > 106 ? -2 : 1, empty).paths.length, 0)
const calls = []
const b = Object.fromEntries(['box', 'cyl', 'tri', 'quad'].map(k => [k, (...args) => calls.push([k, ...args])]))
farms(rural.sites, flat, () => b, '#823833', '#777777')
assert.ok(calls.some(([type]) => type === 'cyl'))
calls.length = 0
const river = { r: [[0, 0], [80, 0]], w: 8 }
const runs = quayRuns([river], () => true)
assert.equal(runs.length, 2)
buildQuays(runs, { ground: () => 1, grid: () => 0, solid: () => b, bridges: [{ r: [[40, -12], [40, 12]], w: 10 }], slab: 3, stone: '#cccccc', pave: '#aaaaaa', mix: (a) => a })
// парапет — отдельные тумбы и перила: на мосту их быть не должно
const edge = calls.filter(([type]) => type === 'box').map(([, x, y, z]) => [x, y, z])
assert.ok(edge.length > 0)
for (const side of [-1, 1]) assert.ok(edge.some(([, , z]) => z * side > 4))
assert.ok(edge.every(([x]) => Math.abs(x - 40) >= 4.5))
calls.length = 0
moorBoats(b, [pier], flat, empty)
assert.equal(calls.length, 0)
moorBoats(b, [pier], () => -2, empty)
assert.ok(calls.length > 0)
console.log('Проверены климат, осадки, облака, камера, выезды, берег у моста и швартовка.')

