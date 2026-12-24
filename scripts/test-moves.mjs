// Никто не перескакивает: ходит три минуты посёлок из кварталов, и каждый видимый житель за кадр сдвигается не дальше шага.
// Запуск: node scripts/test-moves.mjs [файл city3dLife для сравнения]
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { build } from 'esbuild'
import * as T from 'three'

const root = process.cwd() + '/src/renderer/src', own = process.argv[2]
const out = await build({
  stdin: { contents: "export * from './city3dLife'; export * from './city3dRaces'; export * from './city3dStreets'", resolveDir: root },
  platform: 'node', bundle: true, write: false, format: 'cjs', packages: 'external', logLevel: 'error', loader: { '.webp': 'empty', '.bin': 'empty' },
  plugins: [{ name: 'люди наружу', setup(b) { b.onLoad({ filter: /city3dLife\.ts$/ }, (a) => ({ loader: 'ts', contents: readFileSync(own ?? a.path, 'utf8').replace(/\r/g, '').replace('return {\n    tick,\n', 'return {\n    people,\n    tick,\n') })) } }]
})
const mod = { exports: {} }
new Function('module', 'require', out.outputFiles[0].text)(mod, createRequire(import.meta.url))
const { createLife, buildStreets, populationFor } = mod.exports

// кварталы 14×12 м, улицы 7 м, посередине площадь
const W = 330, H = 330, house = (x, z) => { const i = Math.floor(x / 21), j = Math.floor(z / 19); return i > 0 && j > 0 && i < 15 && j < 16 && !(Math.abs(i - 7) < 2 && Math.abs(j - 8) < 2) && x - i * 21 < 14 && z - j * 19 < 12 }
const doors = []
for (let i = 1; i < 15; i++) for (let j = 1; j < 16; j++) if (house(i * 21 + 7, j * 19 + 6)) doors.push([i * 21 + 7, j * 19 + 12.8], [i * 21 + 14.8, j * 19 + 6])
const gridAt = (x, z) => x < 0 || z < 0 || x > W || z > H ? -2 : house(x, z) ? 1 : 0
const streets = buildStreets({ W, H, cell: 1.5, free: (x, z) => gridAt(x, z) === 0, roadAt: (x, z) => (x % 21 > 15 || z % 19 > 13 ? 1 : 0), hub: [165, 165], mains: [[4, 165], [326, 165]], doors })
let seed = 5
const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
const news = [{ who: 'Глашатай', colors: ['#7a2a26', '#e0c070'], lines: ['Слушайте все!', 'Мир подписан.'] }]
const t0 = performance.now()
const life = createLife({ scene: new T.Scene(), streets, gridAt, heightAt: () => 1, doors, pois: [[165, 160], [150, 170]], gates: [[4, 165], [326, 165]], vendors: [{ x: 172, z: 172, a: 0 }], hub: [165, 165], lamps: [], center: [165, 165], radius: 160, size: [W, H],
  style: 'empire', buildings: 220, mobile: false, rnd, dot: new T.Texture(), news, population: populationFor({ state: '', style: 'empire', culture: 'imperial', water: false, forest: 0.2, hills: false, rocky: false, buildings: 220 }) })
const built = performance.now() - t0
const focus = new T.Vector3(165, 0, 165), dt = 1 / 30, was = new Map()
const why = {}
let hops = 0, worst = 0, spins = 0, walls = 0, seen = 0, idle = 0, popped = 0
for (let n = 0; n < 5400; n++) {
  // смотрящий обходит город по кругу
  focus.set(165 + Math.cos(n / 900) * 75, 0, 165 + Math.sin(n / 900) * 75)
  life.tick(dt, n * dt, 0, focus, 1)
  for (const p of life.people) {
    const w = was.get(p)
    if (p.shown && w?.shown) {
      seen++
      const d = Math.hypot(p.dx - w.x, p.dz - w.z), q = Math.abs(Math.atan2(Math.sin(p.a - w.a), Math.cos(p.a - w.a)))
      if (d > 0.25) { hops++; worst = Math.max(worst, d) }
      if (q > 0.6) { spins++; const k = [p.kind, p.act, p.crier ? 'глашатай' : '', p.stop ? 'место' : '', p.job ? 'дело' : '', p.hear ? 'слушает' : '', p.path ? 'путь' : '', p.wander ? 'гуляет' : '', p.lead ? 'строй' : '', p.moving ? 'идёт' : ''].join(' '); why[k] = (why[k] ?? 0) + 1 }
      if (gridAt(p.dx, p.dz) > 0) walls++
      if (!p.moving) idle++
    }
    if (n > 30 && p.shown && w && !w.shown && Math.hypot(p.dx - focus.x, p.dz - focus.z) < 40 && doors.every((d) => Math.hypot(d[0] - p.dx, d[1] - p.dz) > 4)) popped++
    if (w) { w.x = p.dx; w.z = p.dz; w.a = p.a; w.shown = p.shown } else was.set(p, { x: p.dx, z: p.dz, a: p.a, shown: p.shown })
  }
}
const sum = `людей ${life.people.length}, скачков ${hops} (дальше всего ${worst.toFixed(1)} м), рывков поворота ${spins}, внутри стен ${((walls / seen) * 100).toFixed(2)} %, стоят ${Math.round((idle / seen) * 100)} %, возникли посреди улицы ${popped}, расстановка ${Math.round(built)} мс`
console.log(sum, spins ? why : '')
if (!own) { assert.equal(hops, 0, 'кто-то перескочил'); assert.equal(spins, 0, 'кто-то дёрнулся'); assert.ok(walls / seen < 0.01, 'ходят сквозь дома'); assert.equal(popped, 0, 'возникают из воздуха') }
