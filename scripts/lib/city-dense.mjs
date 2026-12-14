// Плотный город: сперва кварталы между улицами, потом дома стенкой к стенке по линии фасадов.
// Включается из city-organic.mjs полем grow.dense. Формат выхода и поля для стен и доминант — docs/города/план-формат.md.
// Поля grow: houses (цель, всего), outside (доля за стеной), walls (0 — без стены, контур всё равно пишется),
//   axis (поворот, градусы), dirs (направления дорог, градусы; первая — главная), roads (число дорог), stretch,
//   block (глубина квартала, м), water (ширина реки), type: river | port — вода по стороне v>0; seed,
//   culture. Манера застройки (фасады, разрывы, ширины улиц) — по стилю и культуре, scripts/lib/city-profiles.mjs.
//   c.gen.citadel — замок получает свою стену и воротца.
// Внутри — метры, ось y вниз; «u» вдоль axis, «v» поперёк.

import { monumentKind, MON_SIZE } from '../../src/renderer/src/city3dMonuments.ts'
import { profileFor } from './city-profiles.mjs'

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

function build(c, R, quiet) {
  const G = c.grow
  const rand = rnd(hashStr(c.slug + (G.seed ?? '') + 'dense')), between = (a, b) => a + (b - a) * rand()
  const N = G.houses || 260, walls = G.walls !== 0
  const K = profileFor(c.style, G.culture)
  const OUT = G.outside ?? (walls ? 0.14 : 0.18)
  const el = G.stretch ?? 1.45, Ru = R * Math.sqrt(el), Rv = R / Math.sqrt(el)
  const type = G.type
  const ww = type === 'river' ? G.water ?? 18 : 0
  const wet = type === 'river' || type === 'port'
  const D = type === 'river' ? Rv * 0.86 + ww / 2 : Rv * 0.9
  const wph = between(0, 6.3)
  const shoreV = (u) => D + R * 0.05 * Math.sin(u / (R * 0.6) + wph)
  const wetDist = type === 'river' ? (p) => Math.abs(p[1] - shoreV(p[0])) - ww / 2 : type === 'port' ? (p) => shoreV(p[0]) - p[1] : () => Infinity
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
  const contourR = (t) => { const rb = baseR(t); if (!wet) return rb; for (let r = 6; r <= rb; r += 1.5) if (wetDist(polar(r, t)) < 9) return r - 1.5; return rb }
  const gates = dirs.map((a, i) => ({ a, main: i === 0, d: 11 / contourR(a) }))
  const angs = []
  for (const g of gates) angs.push(g.a - g.d, g.a + g.d)
  for (let a = between(0, 0.2); a < TAU; a += between(0.3, 0.45)) if (!gates.some((g) => adiff(a, g.a) < g.d + 0.12)) angs.push(a)
  const wall = angs.map(norm).sort((a, b) => a - b).map((a) => polar(contourR(a), a))
  for (const g of gates) { g.p = lerp(polar(contourR(g.a - g.d), g.a - g.d), polar(contourR(g.a + g.d), g.a + g.d), 0.5); g.dir = polar(1, g.a) }

  // ---- площадь: неправильный четырёхугольник по оси главной улицы ----
  const scale = Math.max(0.7, Math.min(1.5, Math.sqrt(N / 280)))
  const pl = G.plaza ?? 48 * scale * K.plaza[0], pw = 48 * scale * K.plaza[1]
  const a0 = dirs[0], su = polar(1, a0), sn = [-su[1], su[0]]
  const sq = (x, y) => [su[0] * x + sn[0] * y, su[1] * x + sn[1] * y]
  const j = () => between(0.9, 1.1)
  const plaza = [sq((-pl / 2) * j(), (-pw / 2) * j()), sq((pl / 2) * j(), (-pw / 2) * j()), sq((pl / 2) * j(), (pw / 2) * j()), sq((-pl / 2) * j(), (pw / 2) * j())]

  // ---- кольца улиц между площадью и стеной ----
  const POM = walls ? 11 : 4
  const sqR = (a) => rayR(plaza, a)
  const inR = (a) => Math.max(sqR(a) + 16, rayR(wall, a) - POM)
  let mean = 0
  for (let k = 0; k < 24; k++) mean += (inR((k / 24) * TAU) - sqR((k / 24) * TAU)) / 24
  const J = Math.max(1, Math.round(mean / (G.block ?? K.block)))
  const wob = between(0, 6.3)
  const baseAt = (t, a) => sqR(a) + (inR(a) - sqR(a)) * t + 3.2 * Math.sin(4 * a + wob) * Math.sin(Math.PI * t)
  const at = (a, t) => polar(baseAt(t, a), a)
  const bendOf = new Map()
  const bend = (a0) => { if (!bendOf.has(a0)) bendOf.set(a0, between(-0.13, 0.13)); return bendOf.get(a0) }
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
  const W_MAIN = K.main, W_RING = K.ring, W_LANE = K.lane
  const blocks = [], lanes = []
  // сектор на площади, где встанут собор и ратуша, режем без переулков: большому зданию нужен целый квартал
  const inSector = (want, a, b) => norm(want - a) < b - a
  const sectorOf = (want) => mainA.findIndex((a, i) => inSector(want, a, i + 1 < mainA.length ? mainA[i + 1] : mainA[0] + TAU))
  const cathSec = Math.max(0, sectorOf(norm(G.templeAngle ?? a0 + Math.PI)))
  let hallSec = Math.max(0, sectorOf(norm(a0 + Math.PI / 2)))
  if (hallSec === cathSec && mainA.length > 1) hallSec = (cathSec + 1) % mainA.length
  const bigSec = new Set([cathSec, hallSec])
  for (let k = 0; k < J; k++) {
    const t0 = k / J, t1 = (k + 1) / J, cuts = []
    for (let i = 0; i < mainA.length; i++) {
      const a = mainA[i], b = i + 1 < mainA.length ? mainA[i + 1] : mainA[0] + TAU
      cuts.push({ a, main: true, sec: i })
      const mid = (a + b) / 2, L = (b - a) * baseAt((t0 + t1) / 2, mid)
      const n = k === 0 && bigSec.has(i) ? 0 : Math.max(0, Math.round(L / (k === 0 ? K.cut : K.cut + 12)) - 1)
      for (let q = 1; q <= n; q++) { const x = a + ((b - a) * q) / (n + 1) + between(-0.18, 0.18) * ((b - a) / (n + 1)); cuts.push({ a: x, main: false, sec: i }) }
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
      blocks.push({ band: k, sec: A.sec, poly, edges, sign: Math.sign(signedArea(poly)) || 1, mid: norm((A.a + (B.a > A.a ? B.a : B.a + TAU)) / 2) })
      if (!A.main) lanes.push({ r: radial(A.a, t0, t1), w: W_LANE })
    }
  }
  const rings = []
  for (let k = 1; k <= J; k++) {
    const t = k / J, n = Math.ceil((TAU * baseAt(t, 0)) / 7)
    rings.push({ r: ring(Array.from({ length: n }, (_, i) => at((i / n) * TAU, t))), w: k === J && !walls ? W_LANE : W_RING })
  }

  // ---- улицы ----
  const mains = gates.map((g) => {
    const a = g.a
    const inner = radial(norm(a), 0, 1, 12)
    const start = lerp(inner[0], [0, 0], Math.min(1, 7 / (Math.hypot(...inner[0]) || 1)))
    const far = polar(contourR(a) + R * between(0.85, 1.15), a + between(-0.1, 0.1))
    const mid = add(lerp(g.p, far, 0.5), [-g.dir[1], g.dir[0]], between(-9, 9))
    const out = [g.p, mid, far]
    return { r: [start, ...inner, ...out], w: W_MAIN, gate: g, out }
  })

  // ---- занятость ----
  const houses = [], cell = 14, hmap = new Map(), zones = []
  const cellsOf = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), out = []; for (let x = Math.floor(Math.min(...xs) / cell); x <= Math.floor(Math.max(...xs) / cell); x++) for (let y = Math.floor(Math.min(...ys) / cell); y <= Math.floor(Math.max(...ys) / cell); y++) out.push(x * 100003 + y); return out }
  const hit = (q) => { const s = shrink(q, 0.2); for (const k of cellsOf(s)) for (const o of hmap.get(k) || []) if (sat(s, o)) return true; return zones.some((z) => sat(s, z)) }
  const put = (q, extra) => { const h = { q, ...extra }; houses.push(h); const s = shrink(q, 0.2); for (const k of cellsOf(s)) { if (!hmap.has(k)) hmap.set(k, []); hmap.get(k).push(s) } return h }
  const dry = (q) => probes(q).every((p) => wetDist(p) >= 3)
  const inBlock = (b, q) => probes(q).every((p) => pip(p, b.poly) && b.edges.every((e) => lineDist(p, e.pts) >= e.hw + (e.hw ? 0.4 : 0.5))) && dry(q)

  // ---- места доминант: собор и ратуша на площади, замок у края ----
  const sites = []
  const onSquare = blocks.filter((b) => b.band === 0)
  const used = new Set()
  const pickBlock = (list, want) => list.filter((b) => !used.has(b)).sort((x, y) => adiff(x.mid, want) - adiff(y.mid, want))[0]
  /** прямоугольник фасадом к первой кромке квартала (площадь или улица); ищем по кромке и вглубь, при нужде в обеих ориентациях */
  const siteAt = (b, wide, deep, along = 0.5, min = 0.44) => {
    const P = pathAt(b.edges[0].pts)
    const nIn = (d) => [-d[1] * b.sign, d[0] * b.sign]
    for (let k = 0; 1 - k * 0.07 >= min - 0.001; k++) {
      for (const [w, dp] of [[wide, deep], [deep, wide]].map(([x, y]) => [x * (1 - k * 0.07), y * (1 - k * 0.07)])) {
        for (const f of [along, 0.5, 0.35, 0.65, 0.22, 0.78, 0.12, 0.88]) {
          for (const set of [0, 2.5, 5]) {
            const m = P.at(P.len * f), n = nIn(m.d), ctr = add(m.p, n, b.edges[0].hw + 1.3 + set + dp / 2)
            const q = rect(ctr[0], ctr[1], m.d[0], m.d[1], w, dp)
            if (inBlock(b, q) && q.every((p) => !pip(p, plaza) && lineDist(p, ring(plaza)) >= 1.1) && !hit(q)) return { q, c: ctr, front: [-n[0], -n[1]], L: w, W: dp, t: m.d }
          }
        }
      }
    }
    return null
  }
  // 3D нарисует памятник полного размера вокруг этого здания: на его месте домов быть не должно
  const keepOut = (s, name) => {
    const kind = name && monumentKind(name, N)
    const [mL, mW] = kind ? MON_SIZE[kind].map((x) => x * townScale) : [0, 0]
    const along = s.L >= s.W ? s.t : [-s.t[1], s.t[0]]
    return rect(s.c[0], s.c[1], along[0], along[1], Math.max(s.L, s.W, mL) + 6, Math.max(Math.min(s.L, s.W), mW) + 6)
  }
  // запасное место: у дороги за воротами (верфи, склады, гавань, когда в стенах тесно)
  const outSite = (wide, deep) => {
    for (const m of mains) {
      const P = pathAt(m.out)
      for (let at = 26; at < P.len - 8; at += 9) for (const side of [1, -1]) {
        const { p, d } = P.at(at), n = [-d[1] * side, d[0] * side], ctr = add(p, n, m.w / 2 + 4 + deep / 2)
        const q = rect(ctr[0], ctr[1], d[0], d[1], wide, deep)
        if (probes(q).every((x) => !pip(x, wall) && lineDist(x, ring(wall)) >= 12 && wetDist(x) >= 4 && mains.every((o) => lineDist(x, o.r) >= o.w / 2 + 2)) && !hit(q)) return { q, c: ctr, front: [-n[0], -n[1]], L: wide, W: deep, t: d }
      }
    }
    return null
  }
  const reserve = (kind, b, s, extra) => {
    if (b) used.add(b)
    zones.push(keepOut(s, extra.name))
    sites.push({ kind, block: b, ...s, ...extra })
    return sites.at(-1)
  }
  const addSite = (kind, list, want, wide, deep, extra = {}) => {
    const order = list.filter((b) => !used.has(b)).sort((x, y) => adiff(x.mid, want) - adiff(y.mid, want))
    for (const b of order) { const s = siteAt(b, wide, deep); if (s) return reserve(kind, b, s, extra) }
    log.push(`нет места: ${extra.name ?? kind}`)
    return null
  }
  const lm = (c.landmarks || []).filter(([, , rule]) => rule !== 'plaza2' && rule !== 'parade').map(([name, , rule]) => ({ name, rule: rule || 'center' }))
  const named = (rule) => { const i = lm.findIndex((l) => l.rule === rule); return i < 0 ? {} : { name: lm.splice(i, 1)[0].name } }
  // размер названного места — по памятнику, который нарисует 3D
  const nf = N * 1.15, townScale = nf < 60 ? 0.42 : nf < 150 ? 0.62 : nf < 500 ? 0.84 : 1
  const sizeOf = (name, wide, deep) => { const kind = name && monumentKind(name, N); if (!kind) return [wide, deep]; const [L, W] = MON_SIZE[kind].map((x) => x * townScale); return [Math.max(wide, L), Math.max(deep, W)] }

  // замок с цитаделью занимает целый квартал у стены: своё кольцо и воротца к улице
  let cit = null, citLane = null
  if (c.gen?.citadel) {
    const want = G.citadelAngle ?? a0 + Math.PI * 1.35
    for (const b of blocks.filter((b) => b.band === J - 1).sort((x, y) => adiff(x.mid, want) - adiff(y.mid, want))) {
      const corners = [b.edges[0].pts[0], b.edges[0].pts.at(-1), b.edges[2].pts[0], b.edges[2].pts.at(-1)]
      const o = centroid(corners)
      // стена цитадели ужимается, пока ни одна улица квартала не подходит к ней ближе 1.2 м от кромки проезда
      let q = null
      for (const inset of [8, 10, 12, 14]) {
        const t = corners.map((p) => { const l = dist(p, o); return lerp(p, o, Math.min(0.45, inset / l)) })
        if (b.edges.every((e) => e.pts.every((p) => !pip(p, t) && lineDist(p, ring(t)) >= e.hw + 1.2))) { q = t; break }
      }
      if (!q) continue
      const sides = q.map((p, i) => dist(p, q[(i + 1) % 4]))
      if (Math.min(...sides) < 17 || !dry(q)) continue
      const front = lerp(q[0], q[1], 0.5), n = unit(front, o), t = unit(q[0], q[1])
      const name = named('citadel')
      const [wide, deep] = sizeOf(name.name, 22, 16)
      const ctr = lerp(front, o, 1.1)
      let s = null
      for (let k = 1; k > 0.3 && !s; k -= 0.08) {
        const r = rect(ctr[0], ctr[1], t[0], t[1], wide * k, deep * k)
        if (probes(r).every((p) => pip(p, q) && lineDist(p, ring(q)) >= 3.5)) s = { q: r, c: ctr, front: [-n[0], -n[1]], L: wide * k, W: deep * k, t }
      }
      if (!s) { if (name.name) lm.unshift({ name: name.name, rule: 'citadel' }); continue }
      cit = q
      b.citadel = true
      reserve('castle', b, s, name)
      const ringMid = pathAt(b.edges[0].pts).at(pathAt(b.edges[0].pts).len / 2).p
      citLane = { r: [ringMid, add(front, n, 4)], w: W_LANE }
      break
    }
  }

  {
    const t = named('temple'), h = named('plaza'), inSec = (s) => onSquare.filter((b) => b.sec === s)
    addSite('cathedral', inSec(cathSec), 0, ...sizeOf(t.name, 19 * scale, 31 * scale), t) || addSite('cathedral', onSquare, 0, 19 * scale, 31 * scale, t)
    addSite('townhall', inSec(hallSec), 0, ...sizeOf(h.name, 21 * scale, 12 * scale), h) || addSite('townhall', onSquare, 0, 21 * scale, 12 * scale, h)
    if (!cit && N >= 120 && (c.gen?.citadel || lm.some((l) => l.rule === 'citadel'))) { const k = named('citadel'); addSite('castle', blocks.filter((b) => b.band === J - 1), G.citadelAngle ?? a0 + Math.PI * 1.35, ...sizeOf(k.name, 34 * scale, 24 * scale), k) }
  }
  // прочие названные места расходятся по городу: чем дальше от уже занятых, тем лучше, с оглядкой на правило
  const goal = { gate: gates[0].p, water: [0, Rv], river: [0, Rv], shore: [0, Rv] }
  for (const l of lm) {
    const [wide, deep] = sizeOf(l.name, 16, 11)
    let best = null
    for (const b of blocks) {
      if (used.has(b)) continue
      const s = siteAt(b, wide, deep, 0.5, 0.65)
      if (!s) continue
      const near = Math.min(R, ...sites.filter((o) => o.name).map((o) => dist(o.c, s.c)))
      const pull = goal[l.rule] ? -dist(s.c, goal[l.rule]) * 0.25 : l.rule === 'edge' ? Math.hypot(...s.c) * 0.3 : l.rule === 'center' ? -Math.hypot(...s.c) * 0.4 : 0
      const score = near < 45 ? near - 1000 : near + pull
      if (!best || score > best.score) best = { b, s, score }
    }
    if (best) reserve('landmark', best.b, best.s, { name: l.name })
    else {
      const o = outSite(wide, deep)
      if (o) reserve('landmark', null, o, { name: l.name })
      else if (!addSite('landmark', blocks, a0, wide * 0.6, deep * 0.7, { name: l.name })) log.push(`«${l.name}» без своего дома`)
    }
  }

  // ---- дома по линии фасадов ----
  const ORDER = { square: 0, main: 1, ring: 2, lane: 3 }
  // плотность: 0 — центр и торговая улица, 1 — жилые кварталы, 2 — окраина у стены
  const zoneOf = (b, e) => (b.band === 0 || e.kind === 'main' ? 0 : b.band < J - 1 || J < 3 ? 1 : 2)
  const FRONT = K.front, DEEP = K.deep
  const jobs = blocks.filter((b) => !b.citadel).flatMap((b) => b.edges.map((e) => ({ b, e }))).sort((x, y) => zoneOf(x.b, x.e) - zoneOf(y.b, y.e) || ORDER[x.e.kind] - ORDER[y.e.kind] || x.b.band - y.b.band)
  for (const { b, e } of jobs) {
    const z = zoneOf(b, e)
    const nIn = (d) => [-d[1] * b.sign, d[0] * b.sign]
    // линия фасадов: кромка квартала, сдвинутая внутрь на полширины улицы
    const off = e.hw + (e.hw ? 0.45 : 0.7)
    const line = e.pts.map((p, i) => { const d = unit(e.pts[Math.max(0, i - 1)], e.pts[Math.min(e.pts.length - 1, i + 1)]); return add(p, nIn(d), off) })
    const P = pathAt(line)
    const normalAt = (s) => {
      const d0 = P.at(Math.max(0, s - 2)).p, d1 = P.at(Math.min(P.len, s + 2)).p
      return nIn(unit(d0, d1))
    }
    const rule = K.gap[z], nextRow = () => Math.floor(between(rule.n[0], rule.n[1] + 1))
    let s = 0, inRow = 0, nextGap = nextRow()
    while (s < P.len - 4.6) {
      let w = between(...FRONT[z])
      const left = P.len - s
      if (left < w + 4.8) w = Math.min(left, FRONT[z][1] + 1)
      const depth = between(...DEEP[z])
      let placed = null
      for (const [fw, dp] of [[w, depth], [w, Math.min(8, depth)], [Math.max(4.8, w * 0.8), depth * 0.8], [4.8, 6.5]]) {
        if (s + fw > P.len + 0.05) continue
        const p0 = P.at(s).p, p1 = P.at(s + fw).p
        const q = [p0, p1, add(p1, normalAt(s + fw), dp), add(p0, normalAt(s), dp)]
        // на изломе линии задняя стена не должна сжиматься в клин
        if (dist(q[2], q[3]) < fw * 0.62) continue
        if (inBlock(b, q) && !hit(q)) { placed = { q, fw }; break }
      }
      if (!placed) { s += 0.5; inRow = 0; continue }
      put(placed.q, { block: b, zone: z })
      s += placed.fw
      inRow++
      // проезд во двор в центре, разрывы и палисады на окраине
      if (inRow >= nextGap && !(rule.once && b.passage)) { s += between(...rule.g); b.passage = true; inRow = 0; nextGap = nextRow() }
    }
  }

  // ---- дворы: флигели и сараи за домами там, куда есть проезд ----
  for (const h of [...houses]) {
    if (!h.block.passage || rand() > (h.zone === 0 ? 0.3 : 0.18) * K.sheds) continue
    const [p0, p1, p2, p3] = h.q, back = lerp(p3, p2, 0.5), n = unit(lerp(p0, p1, 0.5), back), t = unit(p0, p1)
    const dp = between(3.4, 5), fw = Math.min(dist(p0, p1) * 0.75, between(3.6, 5.5)), ctr = add(back, n, between(3, 6) + dp / 2)
    const q = rect(ctr[0], ctr[1], t[0], t[1], fw, dp)
    if (inBlock(h.block, q) && !hit(shrink(q, -1))) put(q, { block: h.block, zone: h.zone, shed: true })
  }
  // дом без прохода от улицы (двор замкнут, а он внутри) не нужен: проверяет city-check П6
  const inside = houses.length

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
  if (citLane) lanes.push(citLane)
  const roadsAll = [...mains, ...rings, ...lanes], edge = ring(plaza)
  const clash = (h) => { const o = centroid(h.q); return [o, ...h.q.map((p) => lerp(p, o, 0.08))].some((p) => pip(p, plaza) || lineDist(p, ring(plaza)) < 0.4 || lineDist(p, edge) < 0.36 || roadsAll.some((m) => lineDist(p, m.r) < m.w / 2 + 0.36)) }
  const live = houses.filter((h) => !clash(h))

  // ---- поля за слободой ----
  const fields = []
  for (let i = 0, made = 0; i < 400 && made < (G.fields ?? 22); i++) {
    const a = between(0, TAU), r = baseR(a) * between(1.5, 2.4), p = polar(r, a), t = a + Math.PI / 2 + between(-0.2, 0.2)
    const q = rect(p[0], p[1], Math.cos(t), Math.sin(t), between(40, 80), between(20, 34))
    const clear = probes(q).every((x) => !pip(x, wall) && wetDist(x) >= 4 && clearRoad(x) >= 3) && mains.every((m) => m.r.every((x) => !pip(x, q)))
    if (clear && !live.some((h) => h.out && sat(h.q, q)) && !greens.some((g) => sat(g, q)) && !fields.some((f) => sat(f, q))) { fields.push(q); made++ }
  }
  if (!quiet && outN < Nout) log.push(`за стеной ${outN} из ${Nout}`)
  return { R, J, cit, wall, walls, plaza, gates, mains, rings, lanes, houses: live, sites, greens, fields, inside, outN, Nin: N - Nout, wetDist, shoreV, ww, type, log }
}

/** та же мера, что П10 в city-check: вытянутость центров домов (5–95%) и доля домов за стеной */
function elongation(L) {
  const C = L.houses.map((h) => centroid(h.q)), n = C.length
  if (n < 10) return 9
  const mx = C.reduce((s, p) => s + p[0], 0) / n, my = C.reduce((s, p) => s + p[1], 0) / n
  let sxx = 0, syy = 0, sxy = 0
  for (const [x, y] of C) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my) }
  const g = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(g), uy = Math.sin(g)
  const sp = (v) => { v.sort((p, q) => p - q); return v[Math.floor(n * 0.95)] - v[Math.floor(n * 0.05)] }
  const ratio = sp(C.map(([x, y]) => (x - mx) * ux + (y - my) * uy)) / Math.max(1, sp(C.map(([x, y]) => -(x - mx) * uy + (y - my) * ux)))
  return Math.max(ratio / 1.4, L.houses.filter((h) => h.out).length / n / 0.25)
}

/** радиус подбираем по тому, сколько домов реально встало по линиям фасадов */
function fit(c) {
  const G = c.grow, N = G.houses || 260, walls = G.walls !== 0
  const Nin = Math.round(N * (1 - (G.outside ?? (walls ? 0.14 : 0.18))))
  let R = Math.sqrt((Nin * 150) / Math.PI), best = null
  for (let k = 0; k < 9; k++) {
    const L = build(c, R, true)
    if (!best || Math.abs(L.inside - L.Nin) < Math.abs(best.inside - best.Nin)) best = L
    if (Math.abs(L.inside - L.Nin) <= L.Nin * 0.07) break
    R *= Math.max(0.82, Math.min(1.18, Math.sqrt(L.Nin / Math.max(1, L.inside))))
  }
  return best
}

export default function dense(c) {
  const G0 = c.grow
  // город не круглый блин (П10): если форма не вытянута, тянем вдоль оси
  let best = null, pick = c
  for (const stretch of G0.stretch != null ? [G0.stretch] : [1.45, 1.8, 2.2, 2.7, 3.2]) {
    const cc = { ...c, grow: { ...G0, stretch } }
    const L = fit(cc)
    if (!best || elongation(L) > elongation(best)) { best = L; pick = cc }
    if (elongation(L) >= 1.12) break
  }
  c = pick
  const G = c.grow
  const L = build(c, best.R, false)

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

  if (L.cit) districts.push(L.cit)

  const rivers = [], water = [], bridges = [], planks = []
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
    type: 'Feature', id: 'town', dense: 1, walls: L.walls ? 1 : 0,
    outline: T(L.wall),
    gates: L.gates.map((g) => ({ p: T([g.p])[0], dir: turn(g.dir).map((x) => +x.toFixed(3)), w: g.main ? 8 : 7, main: g.main ? 1 : 0 })),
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
      { type: 'GeometryCollection', id: 'walls', geometries: [L.walls ? L.wall : null, L.cit].filter(Boolean).map((w) => ({ type: 'Polygon', width: 6, coordinates: [ring(T(w))] })) },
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
