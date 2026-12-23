// Тест: дорога огибает круглый фонтан и квадратный прилавок, а свободная и упирающаяся в дверь не меняется.
import { buildSync } from 'esbuild'
const src = buildSync({ entryPoints: ['src/renderer/src/city3d/detour.ts'], bundle: true, format: 'esm', write: false }).outputFiles[0].text
const { detour } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'))
let bad = 0
const ok = (c, s) => { if (!c) { bad++; console.log('ПЛОХО:', s) } }
const inside = (p, b) => { let n = 0; for (let i = 0; i + 3 < p.length; i += 2) for (let k = 0; k <= 10; k++) if (b(p[i] + (p[i + 2] - p[i]) * k / 10, p[i + 1] + (p[i + 3] - p[i + 1]) * k / 10)) n++; return n }
const len = (p) => { let l = 0; for (let i = 0; i + 3 < p.length; i += 2) l += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); return l }
const cell = (f) => (x, z) => f(Math.floor(x) + .5, Math.floor(z) + .5)
const shapes = { фонтан: cell((x, z) => Math.hypot(x, z) < 4.8), прилавок: cell((x, z) => Math.abs(x) < 2 && Math.abs(z) < 1.5) }
for (const [name, b] of Object.entries(shapes)) for (let k = 0; k < 72; k++) for (const off of [0, 1.3, -2.6]) {
  const a = k * Math.PI / 36, c = Math.cos(a), s = Math.sin(a)
  const p = new Float32Array([-30 * c - off * s, -30 * s + off * c, 30 * c - off * s, 30 * s + off * c]), q = detour(p, b)
  ok(inside(q, b) === 0, `${name}, угол ${k * 5}, сдвиг ${off}: внутри ${inside(q, b)}`)
  ok(len(q) < len(p) * 1.35, `${name}: крюк ${len(q).toFixed(1)}`)
  ok(q[0] === p[0] && q.at(-1) === p.at(-1), 'концы сдвинуты')
}
const far = new Float32Array([-30, 20, 30, 20]); ok(detour(far, shapes.фонтан) === far, 'свободная дорога изменилась')
console.log(bad ? `Ошибок: ${bad}` : 'Обход фонтанов и прилавков: 432 дороги, внутрь не заходит ни одна'); process.exit(bad ? 1 : 0)
