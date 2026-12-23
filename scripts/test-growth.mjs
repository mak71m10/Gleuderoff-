// Рост городов: даты есть, раньше основания города нет, трёх домов хватает для начала, к настоящему план целиком.
import fs from 'node:fs'
import { build } from 'esbuild'
const out = await build({ entryPoints: ['src/renderer/src/growth.ts'], bundle: true, write: false, format: 'esm' })
const G = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'))
const dir = 'resources/default-world/', w = JSON.parse(fs.readFileSync(dir + 'world.json', 'utf8')), now = w.calendar.present
let bad = 0, n = 0
const fail = (...a) => { if (bad++ < 15) console.log('ПЛОХО', ...a) }
const cities = w.maps.filter((m) => m.kind === 'city' && m.plan)
for (const m of cities) {
  if (m.founded == null) fail(m.name, 'нет даты основания')
  if (G.growthAt(m.founded, now, m.founded - 1, m.id) !== -1) fail(m.name, 'есть до основания')
  if (G.growthAt(m.founded, now, now, m.id) !== 1) fail(m.name, 'не дорос')
  let last = 0
  for (let k = 0; k <= 20; k++) { const g = G.growthAt(m.founded, now, m.founded + ((now - m.founded) * k) / 20, m.id); if (g < last - 1e-9 || g > 1) fail(m.name, 'рост назад', k); last = g }
}
for (let i = 0; i < cities.length; i += 9) {
  const m = cities[i], full = JSON.parse(fs.readFileSync(dir + m.plan, 'utf8'))
  let had = new Set()
  for (const g of [0, 0.1, 0.3, 0.6, 0.9, 1]) {
    const p = G.planAt(full, g, m.id); n++
    const ids = new Set(p.index ?? full.buildings.map((_, j) => j))
    if (g === 0 && full.buildings.length > 3 && p.buildings.length !== 3) fail(m.name, 'начало', p.buildings.length)
    for (const j of had) if (!ids.has(j)) { fail(m.name, 'дом исчез', g); break }
    had = ids
    for (const l of p.landmarks ?? []) if (!p.buildings[l.b]) fail(m.name, 'метка без дома', l.name)
    if (p.scene.citadel >= 0 && !p.scene.walls[p.scene.citadel]) fail(m.name, 'замок без стены')
    if (g === 1 && p !== full) fail(m.name, 'план настоящего изменён')
  }
}
console.log(`городов ${cities.length}, планов собрано ${n}, ошибок ${bad}`)
process.exit(bad ? 1 : 0)
