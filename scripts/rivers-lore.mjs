// Реки и заливы у городов, которые по описанию стоят у воды, а на карте мира её рядом не было.
// Дописывает source-maps/rivers.json и source-maps/lakes.png (правит только свои линии, прежние не трогает).
//   node scripts/rivers-lore.mjs [--dry]     потом scripts/render-patch.mjs перерисует эти места на карте
// После rivers-vector.mjs (он пишет реки заново) запустить снова.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
const RIVERS = [ // цепочки: одна река через несколько городов, от верховьев к устью
  ['riflerder', 'merner', 'krivoiprichal'], ['rughulmar'], ['sevran'], ['ramedoro'], ['tingvell2'], ['fianndil'], ['hazkaran', 'kalinor'], ['elvstad'], ['dyup'], ['terelella'], ['fiskhamn']]
const BAYS = ['droguluht', 'moniko', 'urzuz', 'vesland', 'daramil', 'elmirash', 'minatal', 'isnandil', 'neidorf', 'santareya', 'aszirid', 'singor-p3597', 'niffer', 'palinino', 'rokinano']
const dry = process.argv.includes('--dry'), D = 'resources/default-world/', F = 'source-maps/rivers.json', L = 'source-maps/lakes.png'
const w = JSON.parse(readFileSync(D + 'world.json', 'utf8')), { data: T, info } = await sharp(D + 'maps/terrain.png').raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height, C = info.channels, K = W / 8192
const rv = JSON.parse(readFileSync(F, 'utf8')); if (rv.lore) rv.lines.length -= rv.lore
const lake = await sharp(L).greyscale().raw().toBuffer(); if (rv.loreLakes) for (const i of rv.loreLakes) lake[i] = 0
const sea = (i) => T[i * C + 3] < 128, water = (i) => sea(i) || lake[i] > 0
const at = new Map(); for (const p of w.places) if (p.mapId === 'world' && p.innerMapId && !at.has(p.innerMapId)) at.set(p.innerMapId, [p.x, p.y, p.base.name]); for (const p of w.provinces) if (p.cityMapId && p.settlement && !at.has(p.cityMapId)) at.set(p.cityMapId, [p.settlement.x, p.settlement.y, p.name])
// рядом с любым поселением — суша
const towns = [...w.places.filter((p) => p.mapId === 'world').map((p) => [p.x * K, p.y * K]), ...w.provinces.filter((p) => p.settlement).map((p) => [p.settlement.x * K, p.settlement.y * K])]
/** насколько близко залив из A в B подходит к чужому поселению */
const gap = (ax, ay, bx, by) => { let m = 99; for (const [x, y] of towns) { if (Math.hypot(x - ax, y - ay) < 4) continue; const L = (bx - ax) ** 2 + (by - ay) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L)); m = Math.min(m, Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y)) } return m }
const homes = new Set(); for (const [x, y] of [...w.places.filter((p) => p.mapId === 'world').map((p) => [p.x, p.y]), ...w.provinces.filter((p) => p.settlement).map((p) => [p.settlement.x, p.settlement.y])]) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.hypot(dx, dy) < 2.3) homes.add((Math.round(y * K) + dy) * W + Math.round(x * K) + dx)
const city = (slug) => { const m = w.maps.find((m) => m.plan?.endsWith(`/${slug}.plan.json`)), S = JSON.parse(readFileSync(D + m.plan, 'utf8')).scene, [x, y, name] = at.get(m.id), cx = m.width / 2, cy = m.height / 2; let axis = 0, dir = 0
  const R = S.rivers?.[0]?.r, A = S.water?.[0]
  if (R) { let b = 1e9; for (let i = 0; i + 3 < R.length; i += 2) { const d = Math.hypot(R[i] - cx, R[i + 1] - cy); if (d < b) { b = d; const j = i + 6 < R.length ? i + 6 : i, k = j === i ? Math.max(0, i - 6) : i; axis = Math.atan2(R[j + 1] - R[k + 1], R[j] - R[k]) } } }
  if (A) { const q = A.r ?? A; let X = 0, Y = 0, n = 0; for (let gx = .03; gx < 1; gx += .04) for (let gy = .03; gy < 1; gy += .04) { const px = gx * m.width, py = gy * m.height; let c = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if (q[i + 1] > py !== q[j + 1] > py && px < ((q[j] - q[i]) * (py - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]) c = !c; if (c) { X += px - cx; Y += py - cy; n++ } } dir = Math.atan2(Y, X) }
  return { slug, name, x: x * K, y: y * K, axis, dir } }
// видимые реки растром
const riv = new Float32Array(W * H); for (const l of rv.lines) for (let i = 3; i < l.length; i += 3) { const h = (l[i - 1] + l[i + 2]) / 2; if (h < .12) continue; const n = Math.ceil(Math.hypot(l[i] - l[i - 3], l[i + 1] - l[i - 2]) * 2) || 1; for (let t = 0; t <= n; t++) { const k = Math.round(l[i - 2] + (l[i + 1] - l[i - 2]) * t / n) * W + Math.round(l[i - 3] + (l[i] - l[i - 3]) * t / n); riv[k] = Math.max(riv[k], h) } }
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const noise = (x, y) => { const c = 5, gx = Math.floor(x / c), gy = Math.floor(y / c), u = x / c - gx, v = y / c - gy; return (hash(gx, gy) * (1 - u) + hash(gx + 1, gy) * u) * (1 - v) + (hash(gx, gy + 1) * (1 - u) + hash(gx + 1, gy + 1) * u) * v }
/** путь по суше: к точке goal=[x,y] или до первой воды/реки (goal=null); вниз по склону дёшево */
function route(sx, sy, goal, R = 260) {
  sx = Math.round(sx); sy = Math.round(sy); const S = 2 * R + 1, ox = sx - R, oy = sy - R, cost = new Float64Array(S * S).fill(1e9), prev = new Int32Array(S * S).fill(-1), heap = [[0, R * S + R]]; cost[R * S + R] = 0
  const up = (n) => { heap.push(n); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p } }, pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break;[heap[c], heap[i]] = [heap[i], heap[c]]; i = c } } return t }
  while (heap.length) { const [c, n] = pop(); if (c > cost[n]) continue; const lx = n % S, ly = (n / S) | 0, x = ox + lx, y = oy + ly, g = y * W + x
    if (goal ? Math.hypot(x - goal[0], y - goal[1]) < 1 : (water(g) || riv[g] > 0) && Math.hypot(x - sx, y - sy) > 2) { const q = []; for (let k = n; k >= 0; k = prev[k]) q.push([ox + k % S, oy + ((k / S) | 0)]); return { p: q.reverse(), end: g } }
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { if (!dx && !dy) continue; const X = lx + dx, Y = ly + dy; if (X < 0 || Y < 0 || X >= S || Y >= S || x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H) continue; const G = (y + dy) * W + x + dx; if (goal && water(G)) continue
      const rise = T[G * C] - T[g * C], k = c + Math.hypot(dx, dy) * (1 + 3 * noise(x + dx, y + dy) + T[G * C] / 90) + Math.max(0, goal ? 0 : rise) * .6, m = Y * S + X; if (k < cost[m]) { cost[m] = k; prev[m] = n; up([k, m]) } } }
  return null }
const smooth = (p) => { let q = p.filter((_, i) => i % 3 === 0 || i === p.length - 1); for (let t = 0; t < 3; t++) { if (q.length < 3) break; const n = [q[0]]; for (let i = 0; i + 1 < q.length; i++) { const a = q[i], b = q[i + 1]; n.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]) } n.push(q.at(-1)); q = n } return q }
const add = [], pix = [], bays = [], box = []
const put = (pts, h0, h1) => { const n = pts.length - 1; add.push(pts.flatMap(([x, y], i) => [+x.toFixed(2), +y.toFixed(2), +(h0 + (h1 - h0) * Math.sqrt(i / n)).toFixed(3)])); const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); box.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]) }
for (const chain of RIVERS) {
  const cs = chain.map(city), a = cs[0], z = cs.at(-1), srcs = []
  for (let r = 14; r <= 44; r += 3) for (let g = 0; g < 360; g += 10) { const x = Math.round(a.x + r * Math.cos(g / 57.3)), y = Math.round(a.y + r * Math.sin(g / 57.3)), i = y * W + x; if (water(i) || riv[i]) continue; const nx = cs[1] ?? null, away = nx ? -Math.cos(g / 57.3 - Math.atan2(nx.y - a.y, nx.x - a.x)) * 25 : 0, s = T[i * C] + away + r * .5 + Math.abs(Math.cos(g / 57.3 - a.axis)) * 20; srcs.push({ s, x, y }) }
  srcs.sort((p, q) => q.s - p.s); const c0 = cs[0], best = srcs.find((p, i) => i % 7 === 0 && route(p.x, p.y, [c0.x, c0.y], 60)); if (!best) { console.log('✗ нет истока', z.name); continue }
  let path = [], from = [best.x, best.y], ok = true
  for (let k = 0; k < cs.length; k++) { const c = cs[k]; let ax = c.axis; if (Math.cos(ax) * (c.x - from[0]) + Math.sin(ax) * (c.y - from[1]) < 0) ax += Math.PI
    const dry1 = (x, y) => !water(Math.round(y) * W + Math.round(x)), n = [4, 3, 2, 1].find((n) => dry1(c.x - Math.cos(ax) * n, c.y - Math.sin(ax) * n) && dry1(c.x + Math.cos(ax) * n, c.y + Math.sin(ax) * n)) ?? 0, p = [c.x - Math.cos(ax) * n, c.y - Math.sin(ax) * n], q = [c.x + Math.cos(ax) * n, c.y + Math.sin(ax) * n], r = route(...from, p); if (!r) { ok = false; console.log('✗ нет пути к', c.name, { from, p, n, ax, вода: water(Math.round(c.y) * W + Math.round(c.x)), c: [c.x, c.y] }); break } path.push(...r.p, [c.x, c.y], q); from = q }
  if (!ok) continue
  const o = route(...from, null); if (!o) { console.log('✗ нет устья', z.name); continue }
  path.push(...o.p.slice(1)); const h1 = riv[o.end] ? Math.min(.62, Math.max(.3, riv[o.end])) : .62
  put(smooth(path), 0, h1); console.log(`река ${cs.map((c) => c.name).join(' → ')}: ${Math.round(path.length / K * .4)} км, впадает в ${riv[o.end] ? 'реку' : sea(o.end) ? 'море' : 'озеро'}`)
}
for (const slug of BAYS) {
  const c = city(slug), ux = Math.cos(c.dir), uy = Math.sin(c.dir); let best = null
  // ближайшее море, лучше с той стороны, где вода на плане
  for (let r = 2; r <= 90 && (!best || r < best.s); r++) for (let g = 0; g < 360; g += 3) { const x = Math.round(c.x + r * Math.cos(g / 57.3)), y = Math.round(c.y + r * Math.sin(g / 57.3)); if (x < 0 || y < 0 || x >= W || y >= H || !sea(y * W + x)) continue; const s = r * (1.6 - .6 * Math.cos(g / 57.3 - c.dir)) + (gap(c.x, c.y, x, y) < 8 ? 40 : 0); if (!best || s < best.s) best = { s, r, x, y } }
  const bay = best && best.r <= 26, len = bay ? best.r + 3 : 9, bx = c.x + ux * 5.2, by = c.y + uy * 5.2, mark = (x, y, rad) => { for (let Y = Math.floor(y - rad - 1); Y <= y + rad + 1; Y++) for (let X = Math.floor(x - rad - 1); X <= x + rad + 1; X++) { const i = Y * W + X; if (Math.hypot(X - x, Y - y) <= rad + (noise(X * 1.7, Y * 1.7) - .5) * 1.8 && !homes.has(i) && !sea(i) && !lake[i]) { lake[i] = 255; pix.push(i); if (bay) bays.push(i) } } }
  // вода у города, дальше рукав к морю, который шире к устью; вдали от моря — озеро с вытекающей рекой
  if (bay) for (let t = 0; t <= 1; t += .02) { const q = 1 - t, mx = c.x + ux * len * .55, my = c.y + uy * len * .55; mark(q * q * bx + 2 * q * t * mx + t * t * best.x, q * q * by + 2 * q * t * my + t * t * best.y, 3.1 + 2.4 * t) }
  else { const n = -uy, m = ux; for (let t = -1; t <= 1; t += .1) mark(bx + ux * 1.5 + n * t * 7, by + uy * 1.5 + m * t * 7, 4.6 - 1.6 * Math.abs(t)) }
  box.push([Math.min(c.x, bay ? best.x : bx) - 13, Math.min(c.y, bay ? best.y : by) - 13, Math.max(c.x, bay ? best.x : bx) + 13, Math.max(c.y, bay ? best.y : by) + 13])
  let tail = ''
  if (!bay) { const o = (() => { const keep = pix.slice(); for (const i of keep) lake[i] = 0; const r = route(bx + ux * 5, by + uy * 5, null, 300); for (const i of keep) lake[i] = 255; return r })(); if (o) { put(smooth(o.p), .34, .55); tail = `, сток ${Math.round(o.p.length / K * .4)} км в ${sea(o.end) ? 'море' : 'реку'}` } }
  console.log(`${bay ? 'залив' : 'озеро'} ${c.name}: море ${best ? Math.round(best.r / K * .4) + ' км' : 'дальше 70 км'}${tail}`)
}
// дороги, попавшие в новую воду, обходят её по берегу
const R = 'source-maps/roads.json', roads = JSON.parse(readFileSync(R, 'utf8')), fresh = new Set(pix); let moved = 0
for (const q of roads) { const wet = q.pts.map(([x, y]) => fresh.has(Math.round(y / 2) * W + Math.round(x / 2))); if (!wet.includes(true)) continue
  const out = []; for (let i = 0; i < q.pts.length;) { if (!wet[i]) { out.push(q.pts[i++]); continue } let j = i; while (j < q.pts.length && wet[j]) j++
    const a = out.at(-1), b = q.pts[j]; if (a && b) { const r = route(a[0] / 2, a[1] / 2, [Math.round(b[0] / 2), Math.round(b[1] / 2)], 60); if (r) out.push(...smooth(r.p).slice(1, -1).map(([x, y]) => [Math.round(x * 2), Math.round(y * 2)])); else console.log('✗ дорога не обходит воду', a, b) } i = j }
  const xs = out.map((p) => p[0] / 2), ys = out.map((p) => p[1] / 2), near = q.pts.filter((_, i) => wet[i]); box.push([Math.min(...near.map((p) => p[0] / 2)) - 12, Math.min(...near.map((p) => p[1] / 2)) - 12, Math.max(...near.map((p) => p[0] / 2)) + 12, Math.max(...near.map((p) => p[1] / 2)) + 12]); q.pts = out; moved++ }
console.log('дорог в обход воды', moved)
if (!dry) { if (moved) writeFileSync(R, JSON.stringify(roads)); rv.loreBays = bays; rv.lines.push(...add); rv.lore = add.length; rv.loreLakes = pix; writeFileSync(F, JSON.stringify(rv)); await sharp(lake, { raw: { width: W, height: H, channels: 1 } }).png().toFile(L); writeFileSync('source-maps/patches.json', JSON.stringify(box.map((b) => b.map(Math.round)))) }
