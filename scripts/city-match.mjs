// Сверка планов городов с картой мира по шестнадцати сторонам света: море, реки, лес и горы.
//   node scripts/city-match.mjs [папка с планами] [часть/частей] [файл для полного списка]
//    — по умолчанию планы самого мира
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { growFor, loadGrowMaps, riverVec, seaAt } from './lore/city-grow.mjs'
import { loadWorldTerrain, sampleTerrain } from './lib/world-terrain.mjs'
const DIR = (process.argv[2] ?? 'resources/default-world/maps/cities').replace(/\/?$/, '/'), w = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8')), at = new Map()
for (const p of w.provinces) if (p.cityMapId && p.settlement) at.set(p.cityMapId, p.settlement)
const own = new Map(w.maps.map((m) => [m.id, m.placeId])), rank = (p) => (p.id === 'settlement-' + p.innerMapId?.slice(9) ? 0 : p.id === own.get(p.innerMapId) ? 1 : /^(landmark|temple|battle|ruins?|tower|dungeon|cave|camp|monument)$/.test(p.base.type) ? 3 : 2)
for (const p of [...w.places].sort((a, b) => rank(a) - rank(b))) if (p.mapId === 'world' && p.innerMapId && !at.has(p.innerMapId)) at.set(p.innerMapId, p)
const land = await loadWorldTerrain(), maps = await loadGrowMaps()
const lakes = maps.lakes, cl = (v, m) => Math.max(0, Math.min(m - 1, Math.round(v)))
const wet = (x, y) => { const q = sampleTerrain(land, x, y); return !q.land || lakes[cl(y * land.k, land.h) * land.w + cl(x * land.k, land.w)] > 0 }
const inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c }
const bad = { 'море, которого нет на карте': [], 'пропало море': [], 'река, которой нет': [], 'пропала река': [], 'вода не на своём расстоянии': [], 'дорога не с той стороны': [], 'нет местности': [], 'дома в воде': [] }; let n = 0, sea = 0, river = 0
const [part, parts] = (process.argv[3] ?? '0/1').split('/').map(Number)
for (const [k, f] of readdirSync(DIR).filter((f) => f.endsWith('.plan.json')).entries()) {
  if (k % parts !== part) continue
  if (!f.endsWith('.plan.json')) continue
  const slug = f.slice(0, -10), p = at.get('map-city-' + slug); if (!p) continue
  const P = JSON.parse(readFileSync(DIR + f, 'utf8')), S = P.scene; if (!S) continue
  n++
  if (!S.env && S.style !== 'deep' && S.style !== 'grotta') bad['нет местности'].push(slug)
  if (!S.world) continue
  const [cx, cy] = S.env.c, near = seaAt(maps, p.x, p.y), rv = riverVec(maps, p.x, p.y, 8), W = S.water ?? []
  if (W.length) sea++; if (S.rivers?.length) river++
  let extra = 0, lost = 0
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a)
    let on = false; for (let d = 20; ; d += 25) { const x = cx + c * d, y = cy + s * d; if (x < 0 || y < 0 || x > P.w || y > P.h) break; if (W.some((r) => inside(x, y, r))) { on = true; break } }
    const map = (R, wide) => { for (let b = -wide; b <= wide; b += 0.13) for (let d = 1; d <= R; d++) if (wet(p.x + Math.cos(a + b) * d, p.y + Math.sin(a + b) * d)) return true; return false }
    if (on && !map(30, 0.4)) extra++
    if (!on && near && near.near <= 14 && map(4, 0)) lost++
  }
  if (extra > 1) bad['море, которого нет на карте'].push(slug + ':' + extra)
  if ((near && near.near <= 14 && !W.length) || lost > 2) bad['пропало море'].push(slug + ':' + lost)
  // расстояние: размах города на плане — семь единиц карты
  const D = P.buildings.map((b) => Math.hypot(b[2] - cx, b[3] - cy)).sort((a, b) => a - b), R = D[Math.floor(D.length * 0.9)], port = p.type === 'port' || p.type === 'fishing' || p.base?.type === 'port'
  if (W.length && near && !port && S.water[0]) { let d = 1e9; for (let a = 0; a < 48; a++) for (let q = 10; q < 4000 && q < d; q += 12) { const x = cx + Math.cos(a * 0.131) * q, y = cy + Math.sin(a * 0.131) * q; if (W.some((r) => inside(x, y, r))) { d = q; break } } const want = near.near <= 3 ? 0.7 : 1 + (near.near - 3) / 7, got = d / R; if (Math.abs(got - want) > 0.75) bad['вода не на своём расстоянии'].push(slug + ':' + got.toFixed(1) + '/' + want.toFixed(1)) }
  const ex = [...(growFor(maps, { x: p.x, y: p.y, type: 'town' }, {}).why.match(/дороги ([^;]*)/)?.[1] ?? '').matchAll(/(\d+)/g)].map((m) => (+m[1] * Math.PI) / 180)
  const outs = (S.roads ?? []).flatMap((q) => [q.r.slice(0, 2), q.r.slice(-2)]).filter(([x, y]) => x < 0 || y < 0 || x > P.w || y > P.h).map(([x, y]) => Math.atan2(y - cy, x - cx))
  const miss = ex.filter((a) => !outs.some((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.6) && !W.some((r) => inside(cx + Math.cos(a) * R * 1.5, cy + Math.sin(a) * R * 1.5, r)))
  if (miss.length) bad['дорога не с той стороны'].push(slug + ':' + miss.length)
  if (S.rivers?.length && !rv) bad['река, которой нет'].push(slug)
  if (rv && !S.rivers?.length) bad['пропала река'].push(slug)
  const out = P.buildings.filter((b) => { let x = 0, y = 0, k = 0; for (let i = 2; i < b.length; i += 2) { x += b[i]; y += b[i + 1]; k++ } return W.some((r) => inside(x / k, y / k, r)) }).length
  if (out > 2) bad['дома в воде'].push(slug + ':' + out)
}
console.log('сверено', n, '| у моря', sea, '| на реке', river)
for (const [k, v] of Object.entries(bad)) console.log(k + ':', v.length, v.slice(0, 12).join(' '))
if (process.argv[4]) writeFileSync(process.argv[4], JSON.stringify(bad))
