import { profileFor } from './city-profiles.mjs'
import { readFileSync } from 'node:fs'

const profiles = new Map(Object.values(JSON.parse(readFileSync(new URL('../../docs/города/стили-стран.json', import.meta.url), 'utf8')))
  .map(p => [p.страна.toLowerCase(), p]))
const streetTypes = { 'прямая сетка': 'grid', 'кольцами вокруг центра': 'rings', 'вдоль берега': 'shore', 'каналы': 'canal', 'кривые узкие': 'bends' }

export function settlement(c) {
  const g = c.grow ?? {}
  const p = profiles.get(c.state?.trim().toLowerCase()) ?? {}
  const profile = profileFor(c.style, g.culture)
  const houses = g.houses ?? (g.type === 'village' ? 32 : 250)
  const scale = houses < 60 || (g.type === 'village' && houses < 100) ? 'village' : houses < 220 ? 'town' : 'city'
  const pattern = p.застройка === 'террасы на склоне' ? 'terrace' : streetTypes[p.улицы] ?? (g.type === 'hill' ? 'terrace' : 'bends')
  const walls = scale !== 'village' && (g.walls != null ? !!g.walls : p.городская_стена !== 'нет' && (scale === 'city' || g.type === 'castle'))
  const waterside = g.type === 'port' || g.type === 'river' || g.layout === 'fishing'
  const lots = waterside && (/сва/.test(p.застройка) || pattern === 'shore' || c.style === 'cray') ? 'piles'
    : p.застройка === 'замкнутые дворы' ? 'court' : /отдельные/.test(p.застройка) ? 'yards' : 'row'
  return { ...g, profile, pattern, scale, lots, houses, walls: Number(walls),
    outside: scale === 'city' ? Math.min(.25, Math.max(.12, g.outside ?? .16)) : 0,
    stretch: Math.min(2.4, Math.max(pattern === 'shore' || scale === 'town' ? 1.95 : 1.65, g.stretch ?? 0)),
    block: Math.max(32, g.block ?? (lots === 'court' ? 44 : 37)) }
}

// Сетка, террасы и набережные используют те же участки, что и кольцевые улицы.
// Координаты узлов общие для соседних кварталов, мосты занимают ровно ширину канала.
function rows(G, Ru, Rv, shoreV) {
  const { pattern, walls, type } = G
  const wet = type === 'port' || type === 'river'
  const canal = pattern === 'canal', small = G.scale === 'town'
  const step = pattern === 'terrace' ? 31 : canal ? 48 : 38
  const X = Math.max(60, Ru * .88)
  const Y = Math.max(22, Rv * (wet ? .69 : .86))
  const nx = Math.max(1, Math.round(X / (small ? 52 : 46)))
  const ny = Math.max(1, Math.round(Y / step))
  const pl = Math.min(23, X * .31), pw = Math.min(15, Y * .32)
  const plaza = rect(0, 0, 1, 0, pl * 2, pw * 2)
  const pad = walls ? 14 : 6
  const wave = pattern === 'shore' || pattern === 'terrace'
  const node = (i,j) => {
    const x = X * i / nx, y = Y * j / ny
    if (pattern === 'bends' && Math.abs(i)<nx && Math.abs(j)<ny) {
      const t = (G.axis ?? 0) + i*36 + j*71
      return [x+4*Math.sin(t),y+5*Math.sin(t*.47)]
    }
    const dy = wave ? (pattern === 'shore' ? shoreV(x)-shoreV(0) : 6*Math.sin(x/54)) : 0
    return [x, y + Math.max(-7, Math.min(7, dy))]
  }
  let wall = [[-X-pad,-Y-pad],[X+pad,-Y-pad],[X+pad,Y+pad],[-X-pad,Y+pad]]
  let blocks = [], lanes = [], mains = [], gates = [], canals = [], crossings = []
  const J = Math.max(nx,ny)
  const channel = j => canal && j !== 0 && Math.abs(j) < ny && Math.abs(j)%2 === 1
  const width = j => channel(j) ? 14 : j === 0 ? 7 : 4
  for (let j=-ny;j<=ny;j++) {
    const r=Array.from({length:2*nx+1},(_,i)=>node(i-nx,j))
    if (channel(j)) {
      canals.push({r,w:7})
      for (const d of [-5.5,5.5]) lanes.push({r:r.map(([x,y])=>[x,y+d]),w:3})
    } else if (j) lanes.push({r,w:width(j)})
  }
  for (let i=-nx;i<=nx;i++) {
    if (i) lanes.push({r:Array.from({length:2*ny+1},(_,j)=>node(i,j-ny)),w:4})
    for (let j=-ny;j<ny;j++) {
      if(channel(j))crossings.push({r:[add(node(i,j),[0,-6]),add(node(i,j),[0,6])],w:i?5:8})
      if (i===nx) continue
      const poly=[node(i,j),node(i+1,j),node(i+1,j+1),node(i,j+1)]
      const band=Math.max(Math.abs(i+.5),Math.abs(j+.5))-.5
      const edges=poly.map((p,k)=>{
        const line=[j,i+1,j+1,i][k]
        return {pts:[p,poly[(k+1)%4]],hw:(k%2 ? (line?4:7) : width(line))/2,kind:line?'lane':'main'}
      })
      // В центральном квартале резервируем угол под площадь.
      const mid=centroid(poly)
      edges.sort((a,b)=>Number(b.kind==='main')-Number(a.kind==='main'))
      blocks.push({poly,edges,sign:1,band,mid:norm(Math.atan2(mid[1],mid[0]))})
    }
  }
  for(const [dx,dy] of [[1,0],[-1,0],[0,-1],[0,1]]) {
    const n=dx?nx:ny
    const r=Array.from({length:n+1},(_,i)=>node(i*dx,i*dy))
    const exit=!!dx || (!wet && dy<0 && (G.roads??3)>2)
    if(!exit){lanes.push({r,w:7});continue}
    const dir=[dx,dy], p=add(r.at(-1),dir,pad), gate={p,dir,main:dx===1}
    const out=[p,add(p,dir,X*.85)]
    gates.push(gate)
    mains.push({r:[...r,...out],gate,w:7,out})
  }
  return {wall,gates,mains,blocks,lanes,rings:[],J,plaza,canals,crossings}
}

// Плотный город: сперва кварталы между улицами, потом дома стенкой к стенке по линии фасадов.
// Вызывается из city-organic.mjs для квартальной застройки. Формат выхода и поля для стен и доминант — docs/города/план-формат.md.
// Поля grow: houses (цель, всего), outside (доля за стеной), walls (0 — без стены, контур всё равно пишется),
//   axis (поворот, градусы), dirs (направления дорог, градусы; первая — главная), roads (число дорог), stretch,
//   block (глубина квартала, м), water (ширина реки), type: river | port — вода по стороне v>0; seed.
// Внутри — метры, ось y вниз; «u» вдоль axis, «v» поперёк.

const hashStr = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0 }
const rnd = (seed) => () => ((seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9) >>> 0), seed / 4294967296)
const TAU = Math.PI * 2
const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)]
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k]
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const unit = (a, b) => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
const norm = (a) => ((a % TAU) + TAU) % TAU
const adiff = (a, b) => Math.abs(norm(a - b + Math.PI) - Math.PI)
const ring = (pts) => [...pts, pts[0]]
const centroid = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]
const signedArea = (p) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y }, 0) / 2
const segDist = ([px, py], [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - t * dx, py - ay - t * dy) }
const lineDist = (p, r) => { let d = Infinity; for (let i = 1; i < r.length; i++) d = Math.min(d, segDist(p, r[i - 1], r[i])); return d }
const pip = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c } return c }
const sat = (A, B) => {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], nx = b[1] - a[1], ny = a[0] - b[0]
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity
    for (const p of A) { const d = p[0] * nx + p[1] * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d) }
    for (const p of B) { const d = p[0] * nx + p[1] * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d) }
    if (a1 <= b0 || b1 <= a0) return false
  }
  return true
}
/** прямоугольник: центр, ось (ux,uy), длина L вдоль оси, ширина W поперёк */
const rect = (cx, cy, ux, uy, L, W) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + ((a * L) / 2) * ux - ((b * W) / 2) * uy, cy + ((a * L) / 2) * uy + ((b * W) / 2) * ux])
/** контур, ужатый к середине на d метров: соседи с общей стеной не считаются пересечением */
const shrink = (q, d) => { const c = centroid(q); return q.map((p) => { const l = dist(p, c) || 1, k = Math.max(0, l - d) / l; return [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k] }) }
const probes = (q) => { const out = [...q, centroid(q)]; for (let i = 0; i < q.length; i++) out.push(lerp(q[i], q[(i + 1) % q.length], 0.5)); return out }
const pathAt = (r) => {
  const cum = [0]
  for (let i = 1; i < r.length; i++) cum.push(cum[i - 1] + dist(r[i], r[i - 1]))
  return {
    len: cum.at(-1), cum,
    at(s) {
      let i = 1
      while (i < r.length - 1 && cum[i] < s) i++
      const d = unit(r[i - 1], r[i])
      return { p: add(r[i - 1], d, s - cum[i - 1]), d }
    }
  }
}
/** луч из начала координат под углом a до границы многоугольника */
const rayR = (poly, a) => {
  const c = Math.cos(a), s = Math.sin(a)
  let best = 0
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], ex = q[0] - p[0], ey = q[1] - p[1], den = c * ey - s * ex
    if (Math.abs(den) < 1e-9) continue
    const t = (p[0] * ey - p[1] * ex) / den, u = (p[0] * s - p[1] * c) / den
    if (t > 0 && u >= 0 && u <= 1) best = best ? Math.min(best, t) : t
  }
  return best
}

function build(c, R) {
  const G = c.grow
  const rand = rnd(hashStr(c.slug + (G.seed ?? '') + 'dense')), between = (a, b) => a + (b - a) * rand()
  const N = G.houses || 260, walls = G.walls !== 0
  const OUT = G.outside ?? (walls ? 0.14 : 0.18)
  const el = G.stretch ?? 1.45, Ru = R * Math.sqrt(el), Rv = R / Math.sqrt(el)
  const type = G.type
  const ww = type === 'river' ? G.water ?? 18 : 0
  const wet = type === 'river' || type === 'port'
  // Оставляем сухую полосу между крайней улицей, стеной и извилистым берегом.
  const margin = (walls ? 22 : 9) + R * .05
  const D = Math.max(Rv * .9, Math.max(22, Rv * .69) + margin) + ww / 2
  const wph = between(0, 6.3)
  const shoreV = (u) => D + R * 0.05 * Math.sin(u / (R * 0.6) + wph)
  const shoreDistance = type === 'river' ? (p) => Math.abs(p[1] - shoreV(p[0])) - ww / 2 : type === 'port' ? (p) => shoreV(p[0]) - p[1] : () => Infinity
  const log = []

  // ---- дороги: направления ворот ----
  let dirs = G.dirs?.map((d) => (d * Math.PI) / 180)
  if (!dirs) {
    const n = Math.max(2, G.roads ?? 3)
    dirs = [0, Math.PI + between(-0.2, 0.2)]
    if (n >= 3) dirs.push(-Math.PI / 2 + between(-0.3, 0.3))
    if (n >= 4) dirs.push(Math.PI / 2 + between(-0.3, 0.3))
  }
  if (wet) dirs = dirs.filter((a, i) => i === 0 || Math.sin(a) < 0.75)

  // ---- контур города: линия будущей стены, ворота — посередине своего отрезка ----
  const ph = [between(0, 6.3), between(0, 6.3)]
  const bulge = (t) => dirs.reduce((s, a) => s + Math.exp(-((adiff(t, a) / 0.4) ** 2)), 0)
  const baseR = (t) => (1 / Math.hypot(Math.cos(t) / Ru, Math.sin(t) / Rv)) * (1 + 0.06 * Math.sin(3 * t + ph[0]) + 0.04 * Math.sin(5 * t + ph[1]) + 0.07 * bulge(t))
  const contourR = (t) => { const rb = baseR(t); if (!wet) return rb; for (let r = 6; r <= rb; r += 1.5) if (shoreDistance(polar(r, t)) < 9) return r - 1.5; return rb }
  let gates = dirs.map((a, i) => ({ a, main: i === 0, d: 11 / contourR(a) }))
  const angs = []
  for (const g of gates) angs.push(g.a - g.d, g.a + g.d)
  for (let a = between(0, 0.2); a < TAU; a += between(0.3, 0.45)) if (!gates.some((g) => adiff(a, g.a) < g.d + 0.12)) angs.push(a)
  let wall = angs.map(norm).sort((a, b) => a - b).map((a) => polar(contourR(a), a))
  for (const g of gates) { g.p = lerp(polar(contourR(g.a - g.d), g.a - g.d), polar(contourR(g.a + g.d), g.a + g.d), 0.5); g.dir = polar(1, g.a) }

  // ---- площадь: неправильный четырёхугольник по оси главной улицы ----
  const scale = Math.max(0.7, Math.min(1.5, Math.sqrt(N / 280)))
  const pl = (G.plaza ?? 48 * scale), pw = pl * 0.72
  const a0 = dirs[0], su = polar(1, a0), sn = [-su[1], su[0]]
  const sq = (x, y) => [su[0] * x + sn[0] * y, su[1] * x + sn[1] * y]
  const j = () => between(0.9, 1.1)
  let plaza = [sq((-pl / 2) * j(), (-pw / 2) * j()), sq((pl / 2) * j(), (-pw / 2) * j()), sq((pl / 2) * j(), (pw / 2) * j()), sq((-pl / 2) * j(), (pw / 2) * j())]

  // ---- кольца улиц между площадью и стеной ----
  const POM = walls ? 11 : 4
  const sqR = (a) => rayR(plaza, a)
  const inR = (a) => Math.max(sqR(a) + 16, rayR(wall, a) - POM)
  let mean = 0
  for (let k = 0; k < 24; k++) mean += (inR((k / 24) * TAU) - sqR((k / 24) * TAU)) / 24
  let J = Math.max(1, Math.round(mean / (G.block ?? 37)))
  const wob = between(0, 6.3)
  const baseAt = (t, a) => sqR(a) + (inR(a) - sqR(a)) * t + 3.2 * Math.sin(4 * a + wob) * Math.sin(Math.PI * t)
  const at = (a, t) => polar(baseAt(t, a), a)
  const bendOf = new Map()
  const bend = (a0) => { if (G.pattern === 'rings') return 0; if (!bendOf.has(a0)) bendOf.set(a0, between(-0.13, 0.13)); return bendOf.get(a0) }
  const radialA = (a0, t) => a0 + bend(a0) * Math.sin(Math.PI * t)
  const radial = (a0, t0, t1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = t0 + ((t1 - t0) * i) / n; return at(radialA(a0, t), t) })
  const arc = (A, B, t) => {
    const a = radialA(A, t)
    let b = radialA(B, t)
    while (b <= a) b += TAU
    const n = Math.max(2, Math.ceil(((b - a) * baseAt(t, (a + b) / 2)) / 7))
    return Array.from({ length: n + 1 }, (_, i) => at(a + ((b - a) * i) / n, t))
  }

  // ---- кварталы: полоса между кольцами, поделённая главными улицами и переулками ----
  const mainA = [...dirs].map(norm).sort((a, b) => a - b)
  const W_MAIN = 7, W_RING = 4.6, W_LANE = 3.8
  let blocks = [], lanes = []
  for (let k = 0; k < J; k++) {
    const t0 = k / J, t1 = (k + 1) / J, cuts = []
    for (let i = 0; i < mainA.length; i++) {
      const a = mainA[i], b = i + 1 < mainA.length ? mainA[i + 1] : mainA[0] + TAU
      cuts.push({ a, main: true })
      const mid = (a + b) / 2, L = (b - a) * baseAt((t0 + t1) / 2, mid)
      const n = Math.max(0, Math.round(L / (k === 0 ? 52 : 64)) - 1)
      for (let q = 1; q <= n; q++) { const x = a + ((b - a) * q) / (n + 1) + between(-0.18, 0.18) * ((b - a) / (n + 1)); cuts.push({ a: x, main: false }) }
    }
    for (let i = 0; i < cuts.length; i++) {
      const A = cuts[i], B = cuts[(i + 1) % cuts.length]
      const edges = [
        { pts: arc(A.a, B.a, t0), hw: k === 0 ? 0 : W_RING / 2, kind: k === 0 ? 'square' : 'ring' },
        { pts: radial(B.a, t0, t1), hw: (B.main ? W_MAIN : W_LANE) / 2, kind: B.main ? 'main' : 'lane' },
        { pts: arc(A.a, B.a, t1).reverse(), hw: k === J - 1 && !walls ? 1.9 : W_RING / 2, kind: 'ring' },
        { pts: radial(A.a, t1, t0), hw: (A.main ? W_MAIN : W_LANE) / 2, kind: A.main ? 'main' : 'lane' }
      ]
      const poly = edges.flatMap((e) => e.pts.slice(0, -1))
      blocks.push({ band: k, poly, edges, sign: Math.sign(signedArea(poly)) || 1, mid: norm((A.a + (B.a > A.a ? B.a : B.a + TAU)) / 2) })
      if (!A.main) lanes.push({ r: radial(A.a, t0, t1), w: W_LANE })
    }
  }
  let rings = []
  for (let k = 1; k <= J; k++) {
    const t = k / J, n = Math.ceil((TAU * baseAt(t, 0)) / 7)
    rings.push({ r: ring(Array.from({ length: n }, (_, i) => at((i / n) * TAU, t))), w: k === J && !walls ? W_LANE : W_RING })
  }

  const grid = G.pattern !== 'rings' ? rows(G, Ru, Rv, shoreV) : null
  const canals = grid?.canals ?? []
  const wetDist = p => canals.reduce((d, canal) => Math.min(d, lineDist(p, canal.r) - canal.w / 2), shoreDistance(p))
  if (grid) {
    ;({wall, gates, plaza, blocks, rings, lanes, J} = grid)
  }

  // ---- занятость ----
  const houses = [], cell = 14, hmap = new Map(), zones = []
  const cellsOf = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), out = []; for (let x = Math.floor(Math.min(...xs) / cell); x <= Math.floor(Math.max(...xs) / cell); x++) for (let y = Math.floor(Math.min(...ys) / cell); y <= Math.floor(Math.max(...ys) / cell); y++) out.push(x * 100003 + y); return out }
  const hit = (q) => { const s = shrink(q, 0.2); for (const k of cellsOf(s)) for (const o of hmap.get(k) || []) if (sat(s, o)) return true; return zones.some((z) => sat(s, z)) }
  const put = (q, extra) => { const h = { q, ...extra }; houses.push(h); const s = shrink(q, 0.2); for (const k of cellsOf(s)) { if (!hmap.has(k)) hmap.set(k, []); hmap.get(k).push(s) } return h }
  const dry = (q) => probes(q).every((p) => wetDist(p) >= 3)
  const inBlock = (b, q) => !(grid && sat(q, plaza)) && probes(q).every((p) => pip(p, b.poly) && b.edges.every((e) => lineDist(p, e.pts) >= e.hw + (e.hw ? 0.4 : 0.5))) && dry(q)

  // ---- места доминант: собор и ратуша на площади, замок у края ----
  const sites = []
  const onSquare = blocks.filter((b) => b.band === 0)
  const used = new Set()
  // Меткам нужен разнос даже при повороте плана и широких предместьях.
  const span = Math.min(316, 3.8 * Math.hypot(Ru, Rv))
  const separation = p => Math.min(span, ...sites.filter(s => s.name).map(s => dist(s.c, p)))
  /** прямоугольник фасадом к первой кромке квартала (площадь или улица) */
  const siteAt = (b, wide, deep, along = 0.5) => {
    const P = pathAt(b.edges[0].pts)
    const nIn = (d) => [-d[1] * b.sign, d[0] * b.sign]
    for (let k = 0; k < 9; k++) {
      const w = wide * (1 - k * 0.07), dp = deep * (1 - k * 0.07)
      for (const f of [along, 0.5, 0.35, 0.65, 0.22, 0.78]) {
        const m = P.at(P.len * f), n = nIn(m.d), ctr = add(m.p, n, b.edges[0].hw + 1 + dp / 2)
        const q = rect(ctr[0], ctr[1], m.d[0], m.d[1], w, dp)
        if (inBlock(b, q) && !hit(q)) return { q, c: ctr, front: [-n[0], -n[1]], L: w, W: dp }
      }
    }
    return null
  }
  const addSite = (kind, list, want, wide, deep, extra = {}) => {
    const preferred = new Set(list)
    const score = b => {
      const p = centroid(b.poly)
      const close = extra.name ? Math.max(0, .132 - separation(p) / span) * 90 : 0
      const water = /water|shore|river/.test(extra.rule) ? Math.min(5, wetDist(p) / 18) : 0
      const gate = extra.rule === 'gate' ? Math.min(...gates.map(g => dist(g.p, p))) / 25 : 0
      return close + water + gate + adiff(b.mid, want) * .55 + (preferred.has(b) ? 0 : 1.8)
    }
    const ranked = blocks.filter(b => !used.has(b)).map(b => ({ b, cost: score(b) })).sort((a,b) => a.cost - b.cost)
    let choice
    for (const { b, cost } of ranked) {
      if (choice && cost > choice.cost + 1) break
      for (const edge of b.edges) {
        const s = siteAt({ ...b, edges: [edge, ...b.edges.filter(e => e !== edge)] }, wide, deep)
        if (!s) continue
        const loss = cost + 2 * (1 - s.L / wide) + (extra.name ? 150 * Math.max(0, .13 - separation(s.c) / span) : 0)
        if (!choice || loss < choice.cost) choice = { b, s, cost: loss }
        if (s.L >= wide * .85 && (!extra.name || separation(s.c) >= span * .13)) break
      }
    }
    if (choice) {
      const { b, s } = choice
      used.add(b)
      zones.push(rect(s.c[0], s.c[1], -s.front[1], s.front[0], s.L + 4, s.W + 4))
      sites.push({ kind, block: b, ...s, ...extra })
      return sites.at(-1)
    }
    log.push(`нет места: ${extra.name ?? kind}`)
    return null
  }
  const lm = (c.landmarks || []).filter(([, , rule]) => !['plaza2','parade','oath-square'].includes(rule)).map(([name, , rule]) => ({ name, rule: rule || 'center' }))
  const named = (rule) => { const i = lm.findIndex((l) => l.rule === rule); return i < 0 ? {} : { name: lm.splice(i, 1)[0].name } }
  addSite('cathedral', onSquare, G.templeAngle ?? a0 + Math.PI, 19 * scale, 31 * scale, named('temple'))
  if (G.scale !== 'village') addSite('townhall', onSquare, a0 + Math.PI / 2, 21 * scale, 12 * scale, named('plaza'))
  // Цитадели нужен отдельный двор. Воротца выходят на середину улицы,
  // не на перекрёсток и не в канал. Если квартал мал, остаётся замок без кольца.
  let cit = null
  const wantCastle = G.citadelAngle ?? a0 + Math.PI * 1.35
  const outer = blocks.filter(b => b.band === J - 1).sort((a,b) => adiff(a.mid, wantCastle) - adiff(b.mid, wantCastle))
  if (c.gen?.citadel && G.scale !== 'village') {
    findCourt: for (const b of outer) {
      if (used.has(b)) continue
      for (const edge of b.edges) {
        if (!edge.hw || edge.hw > 5) continue
        const path = pathAt(edge.pts)
        const { p, d } = path.at(path.len / 2)
        const n = [-d[1] * b.sign, d[0] * b.sign]
        for (const width of [32, 27, 22]) {
          const depth = width * .74
          const center = add(p, n, edge.hw + 5 + depth / 2)
          const yard = rect(...center, ...d, width, depth)
          if (!inBlock(b, rect(...center, ...d, width + 7, depth + 7)) || hit(yard)) continue
          cit = yard
          used.add(b)
          b.citadel = true
          const L = width - 10, W = depth - 9
          sites.push({ kind: 'castle', block: b, c: center, q: rect(...center, ...d, L, W),
            front: [-n[0], -n[1]], L, W, ...named('citadel') })
          lanes.push({ r: [p, add(p, n, edge.hw + 8.5)], w: 3.5 })
          break findCourt
        }
      }
    }
  }
  if (!cit && G.scale !== 'village' && (c.gen?.citadel || lm.some(l => l.rule === 'citadel'))) {
    addSite('castle', outer, wantCastle, 34 * scale, 24 * scale, named('citadel'))
  }
  // остальные названные места: крупный дом, первые — на площади, дальше по кварталам
  lm.forEach((l, i) => addSite('landmark', i < 1 ? onSquare : blocks, a0 - Math.PI / 2 + i * 2.2, 16, 11, { name: l.name, rule: l.rule }))

  // ---- дома по линии фасадов ----
  const ORDER = { square: 0, main: 1, ring: 2, lane: 3 }
  // плотность: 0 — центр и торговая улица, 1 — жилые кварталы, 2 — окраина у стены
  const zoneOf = (b, e) => (b.band === 0 || e.kind === 'main' ? 0 : b.band < J - 1 || J < 3 ? 1 : 2)
  const { front: FRONT, deep: DEEP } = G.profile
  const jobs = blocks.filter(b => !b.citadel).flatMap((b) => b.edges.map((e) => ({ b, e }))).sort((x, y) => zoneOf(x.b, x.e) - zoneOf(y.b, y.e) || ORDER[x.e.kind] - ORDER[y.e.kind] || x.b.band - y.b.band)
  for (const { b, e } of jobs) {
    const z = zoneOf(b, e)
    const nIn = (d) => [-d[1] * b.sign, d[0] * b.sign]
    // линия фасадов: кромка квартала, сдвинутая внутрь на полширины улицы
    // Оставляем внутри квартала общий двор даже при застройке с четырёх сторон.
    const off = e.hw + (['yards', 'piles'].includes(G.lots) ? 1.8 : 0.72)
    const line = e.pts.map((p, i) => { const d = unit(e.pts[Math.max(0, i - 1)], e.pts[Math.min(e.pts.length - 1, i + 1)]); return add(p, nIn(d), off) })
    const P = pathAt(line)
    const normalAt = (s) => {
      const d0 = P.at(Math.max(0, s - 2)).p, d1 = P.at(Math.min(P.len, s + 2)).p
      return nIn(unit(d0, d1))
    }
    let s = 0, inRow = 0, nextGap = Math.floor(between(3, 7))
    while (s < P.len - 4.6) {
      let w = between(...FRONT[z])
      const left = P.len - s
      if (left < w + 4.8) w = Math.min(left, FRONT[z][1] + 1)
      const depth = G.lots === 'court' ? between(7, 9.5) : between(...DEEP[z])
      let placed = null
      for (const [fw, dp] of [[w, depth], [w, 8], [Math.max(4.8, w * 0.8), depth * 0.8], [4.8, 6.5]]) {
        if (s + fw > P.len + 0.05) continue
        const p0 = P.at(s).p, p1 = P.at(s + fw).p
        const q = [p0, p1, add(p1, normalAt(s + fw), dp), add(p0, normalAt(s), dp)]
        // на изломе линии задняя стена не должна сжиматься в клин
        if (dist(q[2], q[3]) < fw * 0.62) continue
        if (inBlock(b, q) && !hit(q)) { placed = { q, fw }; break }
      }
      if (!placed) { s += 0.5; inRow = 0; continue }
      put(placed.q, { block: b, zone: z })
      s += placed.fw + (['yards', 'piles'].includes(G.lots) ? between(2.8, 6) : G.pattern === 'terrace' ? 1.1 : 0)
      inRow++
      // проезд во двор в центре, разрывы и палисады на окраине
      if (G.lots === 'court') continue
      if (z === 0 && inRow >= nextGap && !b.passage) { s += 2.4; b.passage = true; inRow = 0; nextGap = Math.floor(between(4, 8)) }
      else if (z === 1 && inRow >= nextGap) { s += between(1.8, 3.2); b.passage = true; inRow = 0; nextGap = Math.floor(between(2, 5)) }
      else if (z === 2 && rand() < 0.65) { s += between(2.4, 8); b.passage = true; inRow = 0 }
    }
  }

  // ---- дворы: флигели и сараи за домами там, куда есть проезд ----
  for (const h of [...houses]) {
    if (G.lots !== 'yards' || G.scale === 'city' || !h.block.passage || rand() > (h.zone === 0 ? 0.3 : 0.18)) continue
    const [p0, p1, p2, p3] = h.q, back = lerp(p3, p2, 0.5), n = unit(lerp(p0, p1, 0.5), back), t = unit(p0, p1)
    const dp = between(3.4, 5), fw = Math.min(dist(p0, p1) * 0.75, between(3.6, 5.5)), ctr = add(back, n, between(3, 6) + dp / 2)
    const q = rect(ctr[0], ctr[1], t[0], t[1], fw, dp)
    if (inBlock(h.block, q) && !hit(shrink(q, -1))) put(q, { block: h.block, zone: h.zone, shed: true })
  }

  // ---- улицы ----
  const mains = grid?.mains ?? gates.map((g) => {
    const a = g.a
    const inner = radial(norm(a), 0, 1, 12)
    const start = lerp(inner[0], [0, 0], Math.min(1, 7 / (Math.hypot(...inner[0]) || 1)))
    const far = polar(contourR(a) + R * between(0.85, 1.15), a + between(-0.1, 0.1))
    const mid = add(lerp(g.p, far, 0.5), [-g.dir[1], g.dir[0]], between(-9, 9))
    const out = [g.p, mid, far]
    return { r: [start, ...inner, ...out], w: g.main ? 8 : W_MAIN, gate: g, out }
  })

  // ---- слобода за воротами: гуще у ворот, дальше отдельные дворы с огородами ----
  const greens = []
  const Nout = Math.round(N * OUT)
  const clearRoad = (p) => Math.min(...mains.map((m) => lineDist(p, m.r) - m.w / 2))
  const farOk = (q) => probes(q).every((p) => !pip(p, wall) && lineDist(p, ring(wall)) >= 11 && wetDist(p) >= 4 && clearRoad(p) >= 0.6)
  const spots = []
  for (const m of mains) {
    const P = pathAt(m.out)
    for (const side of [-1, 1]) {
      let s = between(14, 22)
      while (s < P.len - 6) {
        const k = s / P.len, fw = between(6, 9.5), dp = between(6.5, 9)
        spots.push({ m, P, s, side, fw, dp, key: k + rand() * 0.25 + (m.gate.main ? 0 : 0.15) })
        s += fw + (k < 0.28 ? between(0, 1.4) : k < 0.55 ? between(2, 9) : between(10, 24))
      }
    }
  }
  spots.sort((a, b) => a.key - b.key)
  let outN = 0
  for (const o of spots) {
    if (outN >= Nout) break
    const { p, d } = o.P.at(o.s), n = [-d[1] * o.side, d[0] * o.side], back = o.m.w / 2 + (o.key < 0.4 ? 0.9 : between(1.5, 4))
    const ctr = add(p, n, back + o.dp / 2), q = rect(ctr[0], ctr[1], d[0], d[1], o.fw, o.dp)
    if (!farOk(q) || hit(q) || greens.some((g) => sat(q, g))) continue
    put(q, { out: true }); outN++
    const gl = between(9, 18), gc = add(p, n, back + o.dp + 1.5 + gl / 2), garden = rect(gc[0], gc[1], d[0], d[1], o.fw + between(-1, 2), gl)
    if (farOk(garden) && !hit(garden) && !greens.some((g) => sat(garden, g))) greens.push(garden)
    if (o.key > 0.65 && outN < Nout) {
      const bc = add(add(p, n, back + o.dp + 7), d, o.fw / 2 + 4), barn = rect(bc[0], bc[1], d[0], d[1], 8, 5.5)
      if (farOk(barn) && !hit(barn) && !greens.some((g) => sat(barn, g))) { put(barn, { out: true, shed: true }); outN++ }
    }
  }

  // страховка на стыках: дом, задевший чужую улицу или площадь, убираем (запас — под сетку city-check)
  const roadsAll = [...mains, ...rings, ...lanes], edge = ring(plaza)
  const clash = (h) => { const o = centroid(h.q); return [o, ...h.q.map((p) => lerp(p, o, 0.08))].some((p) => pip(p, plaza) || lineDist(p, edge) < 0.36 || roadsAll.some((m) => lineDist(p, m.r) < m.w / 2 + 0.36)) }
  const live = houses.filter((h) => !clash(h))
  // Отдельные дворы и огороды занимают свободный тыл надела.
  if (G.lots === 'yards' || G.scale === 'village') for (const h of live) {
    if (h.out || h.shed) continue
    const [a,b,c,d] = h.q, back = lerp(c,d,.5), n = unit(lerp(a,b,.5),back)
    const p = add(back,n,4), t = unit(a,b)
    const garden = rect(...p,...t,dist(a,b),6)
    if (inBlock(h.block,garden) && !hit(garden) && !greens.some(g => sat(g,garden))) greens.push(garden)
  }

  // ---- поля за слободой ----
  const fields = []
  for (let i = 0, made = 0; i < 400 && made < (G.fields ?? 22); i++) {
    const a = between(0, TAU), r = baseR(a) * between(1.5, 2.4), p = polar(r, a), t = a + Math.PI / 2 + between(-0.2, 0.2)
    const q = rect(p[0], p[1], Math.cos(t), Math.sin(t), between(40, 80), between(20, 34))
    const clear = probes(q).every((x) => !pip(x, wall) && wetDist(x) >= 4 && clearRoad(x) >= 3) && mains.every((m) => m.r.every((x) => !pip(x, q)))
    if (clear && !live.some((h) => h.out && sat(h.q, q)) && !greens.some((g) => sat(g, q)) && !fields.some((f) => sat(f, q))) { fields.push(q); made++ }
  }
  if (outN < Nout) log.push(`за стеной ${outN} из ${Nout}`)
  return { cit, canals, crossings: grid?.crossings ?? [], R, J, wall, walls, plaza, gates, mains, rings, lanes, houses: live, sites, greens, fields, inside: live.length - outN, outN, Nin: N - Nout, wetDist, shoreV, ww, type, log }
}

export default function dense(c) {
  const G = settlement(c)
  const config = { ...c, grow: G }
  const N = G.houses || 260
  const Nin = Math.round(N * (1 - G.outside * .4))
  // радиус подбираем по тому, сколько домов реально встало по линиям фасадов
  let R = Math.sqrt((Nin * (['yards', 'piles'].includes(G.lots) ? 240 : 165)) / Math.PI), L = null, best = null
  for (let k = 0; k < 6; k++) {
    L = build(config, R)
    if (!best || Math.abs(L.inside + L.outN - N) < Math.abs(best.inside + best.outN - N)) best = L
    if (Math.abs(L.inside + L.outN - N) <= N * 0.07) break
    R *= Math.max(0.82, Math.min(1.18, Math.sqrt(N / Math.max(1, L.inside + L.outN))))
  }
  L = best

  const a = ((G.axis ?? 0) * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a)
  const turn = ([u, v]) => [u * ca - v * sa, -(u * sa + v * ca)]
  const T = (r) => r.map((p) => turn(p).map((x) => +x.toFixed(2)))
  const poly = (list) => list.map((r) => [ring(T(r))])
  const lines = (list) => list.map((m) => ({ type: 'LineString', width: m.w, coordinates: T(m.r) }))

  // обычные дома, затем здания-заместители доминант; собор — особое здание (prisms), он идёт после всех
  const plain = L.sites.filter((s) => s.kind !== 'cathedral'), churches = L.sites.filter((s) => s.kind === 'cathedral')
  const buildings = [...L.houses.map((h) => h.q), ...plain.map((s) => s.q)]
  const indexOf = (s) => (s.kind === 'cathedral' ? buildings.length + churches.indexOf(s) : L.houses.length + plain.indexOf(s))

  // секторы-кварталы для названий — внутри контура
  const dn = c.districts || [], nd = Math.max(1, dn.length || 4), E = L.R * 8
  const first = rnd(hashStr(c.slug))() * TAU
  const districts = Array.from({ length: nd }, (_, i) => {
    const pts = [[0, 0]]
    for (let k = 0; k <= 8; k++) { const t = first + ((i + k / 8) / nd) * TAU; pts.push(polar(rayR(L.wall, norm(t)), t)) }
    return pts
  })

  c.gen = { ...c.gen, walls: Number(L.walls), citadel: Number(!!L.cit) }
  if (L.cit) districts.push(L.cit)
  const rivers = [...L.canals], water = [], bridges = [...L.crossings], planks = []
  if (L.type === 'river') {
    const r = []
    for (let u = -L.R * 4; u <= L.R * 4; u += 10) r.push([u, L.shoreV(u)])
    rivers.push({ r, w: L.ww })
    for (const m of L.mains) for (let i = 1; i < m.r.length; i++) {
      const A = m.r[i - 1], B = m.r[i], n = Math.ceil(dist(A, B) / 1.5), pts = Array.from({ length: n + 1 }, (_, k) => lerp(A, B, k / n)).filter((p) => L.wetDist(p) < 0)
      if (pts.length) { const d = unit(A, B); bridges.push({ r: [add(pts[0], d, -6), add(pts.at(-1), d, 6)], w: m.w + 1.5 }) }
    }
  }
  if (L.type === 'port') {
    const U = Math.max(L.R * 1.6, 120), F = L.R * 12, r = []
    for (let u = -U; u <= U; u += 10) r.push([u, L.shoreV(u)])
    const v = L.shoreV(0)
    water.push([[-F, v], ...r, [F, v], [F, v + F], [-F, v + F]])
    for (let u = -L.R * 0.8; u < L.R * 0.8; u += 34) planks.push({ r: [[u, L.shoreV(u) - 5], [u, L.shoreV(u) + 30]], w: 4 })
  }

  const town = {
    type: 'Feature', id: 'town', pattern: G.pattern, lots: G.lots, scale: G.scale, dense: 1, walls: L.walls ? 1 : 0,
    outline: T(L.wall),
    gates: (L.walls ? L.gates : []).map((g) => ({ p: T([g.p])[0], dir: turn(g.dir).map((x) => +x.toFixed(3)), w: g.main ? 8 : 7, main: g.main ? 1 : 0 })),
    sites: L.sites.map((s) => ({
      kind: s.kind, ...(s.name ? { name: s.name } : {}), b: indexOf(s), r: T(s.q), p: T([s.c])[0], front: turn(s.front).map((x) => +x.toFixed(3)), L: +s.L.toFixed(1), W: +s.W.toFixed(1)
    }))
  }
  const fixedLm = L.sites.filter((s) => s.name).map((s) => ({ name: s.name, b: indexOf(s) }))
  console.log(`  ${c.slug}: плотный город, домов ${buildings.length + churches.length} (за стеной ${L.outN}), колец ${L.J}, R ${L.R.toFixed(0)} м${L.log.length ? ' — ' + L.log.join('; ') : ''}`)
  return {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', id: 'values', ...(c.provId != null ? { provId: c.provId } : {}), roadWidth: 5, towerRadius: 4.5, wallThickness: 6, riverWidth: L.ww || 18, generator: 'gleuderoff-organic' },
      town,
      { type: 'Polygon', id: 'earth', coordinates: [ring(T([[-E, -E], [E, -E], [E, E], [-E, E]]))] },
      { type: 'GeometryCollection', id: 'roads', geometries: lines([...L.mains, ...L.lanes, ...L.rings]) },
      { type: 'GeometryCollection', id: 'walls', geometries: [L.walls && L.wall, L.cit].filter(Boolean).map(w => ({ type: 'Polygon', width: 6, coordinates: [ring(T(w))] })) },
      { type: 'GeometryCollection', id: 'rivers', geometries: lines(rivers) },
      { type: 'GeometryCollection', id: 'planks', geometries: lines(planks) },
      { type: 'GeometryCollection', id: 'bridges', geometries: lines(bridges) },
      { type: 'MultiPolygon', id: 'buildings', coordinates: poly(buildings) },
      { type: 'MultiPolygon', id: 'prisms', coordinates: poly(churches.map((s) => s.q)) },
      { type: 'MultiPolygon', id: 'squares', coordinates: poly([L.plaza]) },
      { type: 'MultiPolygon', id: 'greens', coordinates: poly(L.greens) },
      { type: 'MultiPolygon', id: 'fields', coordinates: poly(L.fields) },
      { type: 'MultiPoint', id: 'trees', coordinates: [] },
      { type: 'GeometryCollection', id: 'districts', geometries: districts.map((d, i) => ({ type: 'Polygon', name: dn[i] || '', coordinates: [ring(T(d))] })) },
      { type: 'MultiPolygon', id: 'water', coordinates: poly(water) },
      { type: 'Feature', id: 'landmarks', items: fixedLm }
    ]
  }
}
