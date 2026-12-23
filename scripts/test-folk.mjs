// Жители из MakeHuman: фигуры всех народов целы, одинаковый житель шьётся одинаково, соседи разные
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { buildSync } from 'esbuild'
const bundle = buildSync({ stdin: { contents: "export * from './city3dRaces';export * from './city3d/wardrobe';export * from './city3d/folkShape'", resolveDir: process.cwd() + '/src/renderer/src' }, platform: 'node', bundle: true, format: 'cjs', packages: 'external', write: false })
const mod = { exports: {} }
new Function('module', 'require', bundle.outputFiles[0].text)(mod, createRequire(import.meta.url))
const { RACES, wardrobe, shapeFolk, folkFits } = mod.exports
const b = fs.readFileSync('src/renderer/src/assets/folk/folk.bin'), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length)
const look = (race, seed, role, state = 'Империя', style = 'empire') => wardrobe(state, style)({ race, seed, role, skin: race.skin[seed % race.skin.length], hair: race.hair[seed % race.hair.length], cloth: '#345151', legs: '#443833', skirt: role === 'woman' ? '#565062' : null })
let n = 0, most = 0, light = 0
const seen = new Set()
for (const race of RACES) for (const role of ['man', 'woman', 'child', 'guard', 'vendor']) for (const seed of [1, 9, 52]) {
  const l = look(race, seed * 37 + n, role, seed === 9 ? 'Дзань Цинь' : seed === 52 ? 'Эль-Амур' : 'Империя')
  if (!folkFits(l)) continue
  const s = shapeFolk(l, n % 2 === 0, buf), name = `${race.id} ${role} ${l.seed}`
  for (const k of ['pos', 'nor', 'uv', 'col']) assert.ok(s[k].every(Number.isFinite), name + ': не число в ' + k)
  assert.ok(s.idx.every((i) => i < s.pos.length / 3), name)
  for (let i = 0; i < s.sw.length; i += 4) assert.ok(Math.abs(s.sw[i] + s.sw[i + 1] + s.sw[i + 2] + s.sw[i + 3] - 255) < 4, name + ': веса')
  const [skin, hair] = s.groups
  let bad = 0
  for (const [a, c] of [skin, hair]) for (let i = a; i < a + c; i++) { const u = s.uv[s.idx[i] * 2], v = s.uv[s.idx[i] * 2 + 1]; if (u < -0.001 || u > 1.001 || v < -0.001 || v > 1.001) bad++ }
  assert.equal(bad, 0, name + ': развёртка')
  let lo = 9, wide = 0
  for (let i = 0; i < s.pos.length; i += 3) { lo = Math.min(lo, s.pos[i + 1]); wide = Math.max(wide, Math.hypot(s.pos[i], s.pos[i + 2])) }
  assert.ok(lo > -0.03 && lo < 0.03, name + ': стопы на высоте ' + lo)
  assert.ok(wide < 0.75, name + ': вылет ' + wide)
  assert.ok(s.height > 0.9 && s.height < 2.2, name + ': рост ' + s.height)
  if (n % 2 === 0) most = Math.max(most, s.idx.length / 3); else light = Math.max(light, s.idx.length / 3)
  seen.add(s.pos.slice(0, 60).join())
  n++
}
assert.ok(seen.size > n * 0.98, 'повторы: ' + (n - seen.size))
const l = look(RACES[0], 77, 'man'), x = shapeFolk(l, true, buf), y = shapeFolk(l, true, buf)
assert.deepEqual(x.pos, y.pos)
const t = performance.now(); for (let i = 0; i < 20; i++) shapeFolk(look(RACES[0], 900 + i, 'woman'), i % 2 === 0, buf)
assert.ok(most < 45000 && light < 16000, `треугольников ${most} и ${light}`)
console.log(`Жители MakeHuman: ${n} фигур целы, вблизи до ${Math.round(most)} треугольников, на улице до ${Math.round(light)}, пошив ${((performance.now() - t) / 20).toFixed(0)} мс`)
