import type { CityPlan, PlanScene } from '../city3d'
import type { Battle } from './catalog'
import { noise } from './script'

/**
 * Место боя. Событие в городе идёт по его настоящим улицам, осада стоит у настоящих ворот, а для поля, брода,
 * ущелья и моря составляется такой же план, как у города, только из дорог, реки, рощ и хуторов.
 * И 3D, и вид сверху читают одно и то же место, поэтому отряд в обоих видах стоит в одной точке.
 */
type P2 = [number, number]
export const REACH = 92

export interface Place {
  plan: CityPlan
  /** Настоящий город или составленная местность */
  real: boolean
  /** Пикселей плана на метр */
  k: number
  /** Точка сцены в метрах плана: x вдоль улицы, z поперёк */
  at: (x: number, z: number) => { x: number; z: number; a: number }
  /** Полуширина прохода в этом месте */
  half: (x: number) => number
  /** Сколько человек встаёт в ряд и сколько рядов помещается у каждой стороны */
  ranks: number
  files: [number, number]
  /** Дома, которые загораются: номер в плане */
  burning: number[]
  /** Линия стены по обе стороны от ворот: смещение от ворот в метрах */
  wall: ((d: number) => { x: number; z: number; a: number }) | null
  /** Полоса, где не должно быть деревьев */
  path: P2[]
  clear: number
  center: P2
}

export const ringOf = (a: number[], k: number, from = 0): P2[] => { const r: P2[] = []; for (let i = from; i + 1 < a.length; i += 2) r.push([a[i] / k, a[i + 1] / k]); return r }
const mid = (r: P2[]): P2 => { let x = 0, y = 0; for (const p of r) { x += p[0]; y += p[1] } return [x / (r.length || 1), y / (r.length || 1)] }
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))

/** Сетка проходов: 1 — занято. Шаг полметра в маленьком посёлке, метр в большом городе */
function walkGrid(plan: CityPlan, k: number, W: number, H: number, wade: boolean) {
  const S = plan.scene!, cell = Math.max(W, H) > 700 ? 1 : 0.5, w = Math.ceil(W / cell), h = Math.ceil(H / cell), g = new Uint8Array(w * h)
  const poly = (r: P2[], v: number): void => {
    let a = 1e9, b = -1e9
    for (const p of r) { a = Math.min(a, p[1]); b = Math.max(b, p[1]) }
    for (let j = Math.max(0, Math.floor(a / cell)); j <= Math.min(h - 1, Math.ceil(b / cell)); j++) {
      const y = (j + 0.5) * cell, xs: number[] = []
      for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; if (p[1] > y !== q[1] > y) xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0])) }
      xs.sort((m, n) => m - n)
      for (let n = 0; n + 1 < xs.length; n += 2) for (let i = Math.max(0, Math.floor(xs[n] / cell)); i <= Math.min(w - 1, Math.floor(xs[n + 1] / cell)); i++) g[j * w + i] = v
    }
  }
  const line = (r: P2[], wide: number, v: number, closed = false): void => {
    for (let s = 1; s < r.length + (closed ? 1 : 0); s++) {
      const [ax, ay] = r[s - 1], [bx, by] = r[s % r.length], n = Math.ceil(Math.hypot(bx - ax, by - ay) / (cell / 2)) || 1, rr = Math.ceil(wide / 2 / cell)
      for (let t = 0; t <= n; t++) {
        const cx = Math.floor((ax + ((bx - ax) * t) / n) / cell), cy = Math.floor((ay + ((by - ay) * t) / n) / cell)
        for (let y = -rr; y <= rr; y++) for (let x = -rr; x <= rr; x++) if (x * x + y * y <= rr * rr && cx + x >= 0 && cy + y >= 0 && cx + x < w && cy + y < h) g[(cy + y) * w + cx + x] = v
      }
    }
  }
  if (!wade) {
    if (S.earth && S.earth.length >= 6) { g.fill(1); poly(ringOf(S.earth, k), 0) }
    for (const r of S.water) poly(ringOf(r, k), 1)
    for (const q of S.rivers) line(ringOf(q.r, k), q.w / k + 1, 1)
  }
  for (const b of plan.buildings) poly(ringOf(b, k, 2), 1)
  // на большой площади посередине фонтан или памятник
  for (const q of S.squares) { const r = ringOf(q, k), c = mid(r); let a = 0; r.forEach((p, i) => { const n = r[(i + 1) % r.length]; a += p[0] * n[1] - n[0] * p[1] }); if (Math.abs(a) > 1000) line([c, c], 13, 1) }
  for (const q of S.walls) line(ringOf(q.r, k), Math.max(2.4, q.w / k), 1, true)
  // дорога проходит сквозь стену воротами, а реку переходит мостом
  for (const q of [...S.roads]) for (const wl of S.walls) for (const p of crossings(ringOf(q.r, k), ringOf(wl.r, k))) line([[p.x - p.dx * 4, p.z - p.dz * 4], [p.x + p.dx * 4, p.z + p.dz * 4]], clamp(q.w / k, 3.6, 7), 0)
  for (const q of [...(S.bridges ?? []), ...S.planks]) line(ringOf(q.r, k), Math.max(3, q.w / k - 1), 0)
  const busy = (x: number, z: number): boolean => { const i = Math.floor(x / cell), j = Math.floor(z / cell); return i < 0 || j < 0 || i >= w || j >= h ? false : g[j * w + i] === 1 }
  // простор вокруг клетки: два прохода по сетке
  const d = new Float32Array(w * h)
  for (let i = 0; i < d.length; i++) d[i] = g[i] ? 0 : 99
  const put = (i: number, j: number, x: number, y: number, c: number): void => { if (x >= 0 && y >= 0 && x < w && y < h) d[j * w + i] = Math.min(d[j * w + i], d[y * w + x] + c * cell) }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { put(i, j, i - 1, j, 1); put(i, j, i, j - 1, 1); put(i, j, i - 1, j - 1, 1.41); put(i, j, i + 1, j - 1, 1.41) }
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { put(i, j, i + 1, j, 1); put(i, j, i, j + 1, 1); put(i, j, i + 1, j + 1, 1.41); put(i, j, i - 1, j + 1, 1.41) }
  const room = (x: number, z: number): number => { const i = Math.floor(x / cell), j = Math.floor(z / cell); return i < 0 || j < 0 || i >= w || j >= h ? 12 : d[j * w + i] }
  return { busy, room }
}

interface Cross { x: number; z: number; dx: number; dz: number; side: number; seg: number }
/** Где дорога пересекает замкнутую стену; направление смотрит наружу */
function crossings(road: P2[], wall: P2[]): Cross[] {
  const out: Cross[] = []
  for (let i = 1; i < road.length; i++) for (let j = 0; j < wall.length; j++) {
    const a = road[i - 1], b = road[i], c = wall[j], e = wall[(j + 1) % wall.length]
    const rx = b[0] - a[0], ry = b[1] - a[1], sx = e[0] - c[0], sy = e[1] - c[1], q = rx * sy - ry * sx
    if (Math.abs(q) < 1e-9) continue
    const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / q, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / q
    if (t < 0 || t > 1 || u < 0 || u > 1) continue
    const L = Math.hypot(rx, ry), x = a[0] + rx * t, z = a[1] + ry * t, dx = rx / L, dz = ry / L, out1 = !inside([x + dx * 3, z + dz * 3], wall)
    out.push({ x, z, dx: out1 ? dx : -dx, dz: out1 ? dz : -dz, side: u, seg: j })
  }
  return out
}
function inside([x, y]: P2, r: P2[]): boolean {
  let c = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c
  return c
}
function hull(pts: P2[]): P2[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o: P2, a: P2, b: P2): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (l: P2[]): P2[] => { const h: P2[] = []; for (const q of l) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q) } h.pop(); return h }
  return [...half(p), ...half(p.reverse())]
}

/** Сцены, что идут по улицам настоящего города */
export const inTown = (b: Battle): boolean => ['city', 'siege', 'execution', 'strike', 'gathering'].includes(b.kind)
const STYLE_OF_LAND = ['', 'temer', 'garef', 'argus', 'dwarf', 'norse', 'jaka']
/** Город на вершине, пещера и порт на сваях имеют свою скалу: для поля берём соседний облик без неё */
const PLAIN: Record<string, string> = { kranz: 'alpine', deep: 'dwarf', grotta: 'gnome', cray: 'pirt', ofir: 'jaka', noronado: 'south' }

/** План местности для боя вне города: 440 на 440 метров, середина боя посередине */
export function wildPlan(b: Battle, style?: string): CityPlan {
  const k = 5, W = 440, C = W / 2, seed = [...b.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 9973
  const R = (i: number): number => noise(i + seed), px = (r: P2[]): number[] => r.flatMap(([x, z]) => [Math.round(x * k), Math.round(z * k)])
  const sea = b.kind === 'sea', ford = b.kind === 'ford', gorge = b.kind === 'ambush', town = inTown(b)
  const base = style ? PLAIN[style] ?? style : STYLE_OF_LAND[b.terrain] || 'temer'
  const bend = (x: number): number => C + Math.sin((x - C) * 0.016) * (gorge ? 16 : 7)
  const road: P2[] = []
  for (let x = -40; x <= W + 40; x += 12) road.push([x, sea ? 58 : bend(x)])
  const buildings: number[][] = []
  const house = (x: number, z: number, a: number, l: number, w: number): void => { const c = Math.cos(a), s = Math.sin(a); buildings.push([0, 0, ...px(([[-l, -w], [l, -w], [l, w], [-l, w]] as P2[]).map(([u, v]) => [x + (u * c - v * s) / 2, z + (u * s + v * c) / 2]))]) }
  // хутора по краям поля; у события в селе дома стоят вдоль улицы
  if (town) for (let i = 0; i < 34; i++) { const x = C - 78 + Math.floor(i / 2) * 9.6, far = i % 2 ? 1 : -1; house(x + R(i) * 1.5, bend(x) + far * (12 + R(i + 40) * 2.5), R(i + 9) * 0.12, 8, 6.5) }
  for (let i = 0; i < (sea ? 14 : 9); i++) {
    const a = i * 0.7 + 0.35 + R(i + 3) * 0.2, d = 150 + R(i + 7) * 35, x = sea ? 60 + i * 24 : C + Math.cos(a) * d, z = sea ? 38 + (i % 2) * 36 : C + Math.sin(a) * d
    if (!sea && (Math.abs(z - bend(x)) < 24 || (ford && Math.abs(x - C) < 26) || (b.coast && z < 150) || (b.river && Math.abs(z - 150) < 20))) continue
    house(x, z, R(i + 11) * 3, 9 + R(i) * 3, 7)
    if (!sea && i % 2) house(x + 13, z + 6, R(i + 15) * 3, 7, 6)
  }
  const field = (x: number, z: number, a: number): number[] => { const c = Math.cos(a), s = Math.sin(a); return px(([[-20, -13], [20, -13], [20, 13], [-20, 13]] as P2[]).map(([u, v]) => [x + u * c - v * s, z + u * s + v * c])) }
  const shore: P2[] = [[-60, -60], [W + 60, -60]], coast = sea ? 98 : 152
  for (let x = W + 60; x >= -60; x -= 20) shore.push([x, coast + Math.sin(x * 0.03 + seed) * 7])
  const rivers = ford ? [{ r: px(Array.from({ length: 24 }, (_, i) => [C + Math.sin(i * 0.5 + seed) * (i > 9 && i < 14 ? 0.4 : 5), -30 + i * 22] as P2)), w: 13 * k }]
    : b.river && !sea && !b.coast && !gorge ? [{ r: px(Array.from({ length: 24 }, (_, i) => [-30 + i * 22, 150 + Math.sin(i * 0.6 + seed) * 6] as P2)), w: 11 * k }] : []
  const woods = b.terrain === 2 ? 0.42 : b.terrain === 6 ? 0.012 : gorge ? 0.32 : 0.13
  const scene: PlanScene = {
    s: k, ppm: k, metric: true, style: base, forest: woods, tower: 7.6, droof: [], citadel: -1, dist: [], greens: [], squares: [], walls: [], planks: [], bridges: [], scale: 'village',
    ...(gorge || b.terrain === 4 ? { rocky: 1 } : b.terrain === 3 ? { hills: 1 } : {}),
    water: [], rivers,
    fields: b.terrain === 1 && !sea && !gorge ? [field(C - 120, C + 95, 0.2), field(C - 70, C + 102, 0.2), field(C + 110, C + 92, -0.3), field(C + 128, C - 88, 0.4)] : [],
    roads: [{ r: px(road), w: 5 * k }],
    ...(sea ? { earth: px(shore) } : b.coast && !gorge && !ford ? { earth: px([[-60, W + 60], [W + 60, W + 60], ...shore.slice(2)]) } : {})
  }
  return { w: W * k, h: W * k, districts: [], buildings, scene }
}

/** Укрепления нужны осаде, даже если на плане города их нет: частокол вокруг домов */
function fenced(plan: CityPlan, k: number): CityPlan {
  const S = plan.scene!, own = S.walls.filter((q) => q.r.length > 7)
  if (own.length || !plan.buildings.length) return plan
  const c = mid(plan.buildings.map((q) => mid(ringOf(q, k, 2))))
  const near = plan.buildings.flatMap((q) => ringOf(q, k, 2)).sort((a, b) => Math.hypot(a[0] - c[0], a[1] - c[1]) - Math.hypot(b[0] - c[0], b[1] - c[1]))
  const ring = hull(near.slice(0, Math.max(12, Math.floor(near.length * 0.8)))).map(([x, z]): P2 => { const d = Math.hypot(x - c[0], z - c[1]) || 1; return [x + ((x - c[0]) / d) * 11, z + ((z - c[1]) / d) * 11] })
  return ring.length < 3 ? plan : { ...plan, scene: { ...S, walls: [...S.walls, { r: ring.flatMap(([x, z]) => [Math.round(x * k), Math.round(z * k)]), w: 2 * k }] } }
}

export function placeOf(b: Battle, source: CityPlan | undefined, ppm: (p: CityPlan) => number, style?: string, mobile = false): Place {
  const real = !!source?.scene && inTown(b)
  let plan = real ? source! : wildPlan(b, style)
  const k = ppm(plan)
  if (b.kind === 'siege') plan = fenced(plan, k)
  const S = plan.scene!, W = plan.w / k, H = plan.h / k, wade = !real && (b.kind === 'ford' || b.kind === 'sea')
  const { busy, room } = walkGrid(plan, k, W, H, wade)
  const roads = S.roads.map((q) => ringOf(q.r, k))

  // ---------- откуда идёт улица ----------
  /** Идём шаг за шагом туда, где просторнее, почти не сворачивая */
  const walk = (x: number, z: number, a: number, n: number, firm = 0): P2[] => {
    const out: P2[] = []
    for (let i = 0; i < n; i++) {
      let best = -1e9, turn = 0
      if (i >= firm) for (let q = -4; q <= 4; q++) {
        const h = a + q * 0.055, v = Math.min(9, room(x + Math.sin(h) * 3, z + Math.cos(h) * 3)) + Math.min(9, room(x + Math.sin(h) * 7, z + Math.cos(h) * 7)) * 0.8 + Math.min(6, room(x + Math.sin(h) * 13, z + Math.cos(h) * 13)) * 0.5 - Math.abs(q) * 0.45
        if (v > best) { best = v; turn = q * 0.055 }
      }
      a += turn
      x += Math.sin(a); z += Math.cos(a)
      if (i >= firm && busy(x, z)) break
      out.push([x, z])
    }
    return out
  }
  let line: P2[] = [], zero = 0, wall: Place['wall'] = null
  if (!real && b.kind !== 'siege') {
    // бой держится дороги: слева направо
    const r = roads[0]
    const z0 = (x: number): number => { for (let i = 1; i < r.length; i++) if (r[i][0] >= x) { const t = (x - r[i - 1][0]) / (r[i][0] - r[i - 1][0]); return r[i - 1][1] + (r[i][1] - r[i - 1][1]) * t } return H / 2 }
    for (let x = -REACH; x <= REACH; x++) line.push([W / 2 + x, b.kind === 'sea' ? H / 2 + 20 : z0(W / 2 + x)])
    zero = REACH
  } else if (b.kind === 'siege') {
    const rings = S.walls.map((q) => ringOf(q.r, k)).filter((r) => r.length > 3), size = (r: P2[]): number => { const m = mid(r); return Math.max(...r.map((p) => Math.hypot(p[0] - m[0], p[1] - m[1]))) }
    const ring = rings.sort((x, y) => size(y) - size(x))[0] ?? hull(plan.buildings.flatMap((q) => ringOf(q, k, 2)))
    const gates = roads.flatMap((r) => crossings(r, ring)), c = mid(ring)
    let best = -1e9
    let pick: Cross = gates[0] ?? { x: ring[0][0], z: ring[0][1], dx: (ring[0][0] - c[0]) / 50, dz: (ring[0][1] - c[1]) / 50, side: 0, seg: 0 }
    for (const g of gates) {
      const a = Math.atan2(g.dx, g.dz), out = walk(g.x, g.z, a, 70, 6), into = walk(g.x, g.z, a + Math.PI, 60, 6)
      const v = out.length + into.length * 0.8 + out.reduce((s, p) => s + Math.min(10, room(...p)), 0) / 12
      if (v > best) { best = v; pick = g }
    }
    const a = Math.atan2(pick.dx, pick.dz), out = walk(pick.x, pick.z, a, REACH + 6, 6), into = walk(pick.x, pick.z, a + Math.PI, REACH - 6, 6)
    line = [...out.reverse(), [pick.x, pick.z], ...into]
    zero = out.length - 6
    // точка стены на расстоянии d от ворот: идём по звеньям
    const at = pick.seg, lens = ring.map((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) }), from = lens.slice(0, at).reduce((s, x) => s + x, 0) + lens[at] * pick.side, all = lens.reduce((s, x) => s + x, 0)
    const spin = (() => { const p = ring[at], q = ring[(at + 1) % ring.length]; return ((q[0] - p[0]) * pick.dz - (q[1] - p[1]) * pick.dx) < 0 ? 1 : -1 })()
    wall = (d) => {
      let s = (((from + d * spin) % all) + all) % all, i = 0
      while (i < lens.length - 1 && s > lens[i]) s -= lens[i++]
      const p = ring[i], q = ring[(i + 1) % ring.length], t = lens[i] ? s / lens[i] : 0, x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t
      let nx = (q[1] - p[1]) / (lens[i] || 1), nz = -(q[0] - p[0]) / (lens[i] || 1)
      if (inside([x + nx * 2, z + nz * 2], ring)) { nx = -nx; nz = -nz }
      return { x, z, a: Math.atan2(nx, nz) }
    }
  } else {
    // площадь, а для боя на мосту сам мост
    const over = /мост/i.test(b.title) ? (S.bridges ?? []).map((q) => ringOf(q.r, k)).sort((x, y) => Math.hypot(y[0][0] - y[y.length - 1][0], y[0][1] - y[y.length - 1][1]) - Math.hypot(x[0][0] - x[x.length - 1][0], x[0][1] - x[x.length - 1][1]))[0] : undefined
    const core = mid(plan.buildings.map((q) => mid(ringOf(q, k, 2)))), aim = over ? mid([over[0], over[over.length - 1]]) : S.squares.length ? mid(ringOf(S.squares[0], k)) : roads.flat().sort((p, q) => Math.hypot(p[0] - core[0], p[1] - core[1]) - Math.hypot(q[0] - core[0], q[1] - core[1]))[0] ?? core
    let from: P2 = aim, wide = -1
    if (!over) for (let r = 0; r <= 26; r += 2) for (let q = 0; q < (r ? 16 : 1); q++) { const x = aim[0] + Math.sin(q * 0.3927) * r, z = aim[1] + Math.cos(q * 0.3927) * r, v = Math.min(12, room(x, z)) - r * 0.16; if (v > wide) { wide = v; from = [x, z] } }
    let best = -1e9
    for (let q = 0; q < 24; q++) {
      const a = over ? Math.atan2(over[over.length - 1][0] - over[0][0], over[over.length - 1][1] - over[0][1]) + (q > 1 ? 9 : q * Math.PI) : (q * Math.PI) / 12
      if (a > 8) break
      const back = walk(...from, a + Math.PI, REACH), fore = walk(...from, a, REACH), all = [...back, ...fore]
      const v = Math.min(75, back.length) + Math.min(62, fore.length) + (all.reduce((s, p) => s + Math.min(9, room(...p)), 0) / (all.length || 1)) * 7
      if (v > best) { best = v; line = [...back.reverse(), from, ...fore]; zero = back.length }
    }
  }
  // ---------- сглаживание и ширина ----------
  for (let n = 0; n < 5; n++) line = line.map((p, i) => { const a = line[Math.max(0, i - 2)], c = line[Math.min(line.length - 1, i + 2)]; return i && i < line.length - 1 ? [(a[0] + p[0] * 2 + c[0]) / 4, (a[1] + p[1] * 2 + c[1]) / 4] : p })
  const n = line.length, dir = line.map((_, i) => { const a = line[Math.max(0, i - 2)], c = line[Math.min(n - 1, i + 2)]; return Math.atan2(c[0] - a[0], c[1] - a[1]) })
  const most = b.kind === 'ambush' ? 21 : 26
  const free = (sign: number): Float32Array => {
    const w = new Float32Array(n)
    for (let i = 0; i < n; i++) { const nx = Math.cos(dir[i]) * sign, nz = -Math.sin(dir[i]) * sign; let d = 0; while (d < most && !busy(line[i][0] + nx * (d + 0.5), line[i][1] + nz * (d + 0.5))) d += 0.5; w[i] = Math.max(0.4, d - 0.5) }
    const low = w.map((_, i) => { let m = 99; for (let q = -2; q <= 2; q++) m = Math.min(m, w[clamp(i + q, 0, n - 1)]); return m })
    return low.map((_, i) => { let s = 0, m = low[i]; for (let q = -4; q <= 4; q++) s += low[clamp(i + q, 0, n - 1)]; return Math.min(m + 1.2, s / 9) })
  }
  // поперёк: плюс это право по ходу
  const L = free(-1), Rt = free(1)
  const val = (w: Float32Array, i: number): number => { const f = clamp(i, 0, n - 1.001), j = Math.floor(f); return w[j] * (1 - f + j) + w[j + 1] * (f - j) }
  const half = (x: number): number => (val(L, x + zero) + val(Rt, x + zero)) / 2
  const mids = Array.from({ length: 41 }, (_, i) => half(i - 20)).sort((x, y) => x - y)[20]
  const ranks = b.kind === 'duel' ? 1 : clamp(Math.floor((mids * 2) / 1.2), 3, mobile ? 14 : 28)
  const total = mobile ? 42 : 168, span = ranks * 0.605 + 1.6
  // колонна не длиннее улицы, иначе хвост стоял бы внутри домов
  const files = ([zero - 24, n - 1 - zero - 24] as const).map((len) => clamp(Math.min(Math.ceil(total / ranks), Math.floor(Math.max(4, len) / 1.85)), 2, 40)) as [number, number]
  const at: Place['at'] = (x, z) => {
    const f = clamp(x + zero, 0, n - 1.001), i = Math.floor(f), t = f - i, p = line[i], q = line[i + 1], over = x + zero - f
    let d = dir[i + 1] - dir[i]
    d = Math.atan2(Math.sin(d), Math.cos(d))
    const a = dir[i] + d * t, l = val(L, f), r = val(Rt, f), c = (r - l) / 2, h = (l + r) / 2, m = h > span ? clamp(0, span - l, r - span) : c
    const y = m + z * Math.min(1, h / span)
    return { x: p[0] + (q[0] - p[0]) * t + Math.sin(a) * over + Math.cos(a) * y, z: p[1] + (q[1] - p[1]) * t + Math.cos(a) * over - Math.sin(a) * y, a }
  }
  const center = line[clamp(zero, 0, n - 1)]
  // дальние кварталы большого города бою не нужны: стройка идёт в несколько раз быстрее
  if (real && plan.buildings.length > 260) {
    const reach = mobile ? 210 : 360, index = new Map<number, number>()
    const buildings = plan.buildings.filter((q, i) => { const ok = Math.hypot(q[2] / k - center[0], q[3] / k - center[1]) < reach; if (ok) index.set(i, index.size); return ok })
    plan = { ...plan, buildings, landmarks: plan.landmarks?.filter((l) => index.has(l.b)).map((l) => ({ ...l, b: index.get(l.b)! })) }
  }
  // ---------- пожар ----------
  const burning: number[] = []
  if (b.fire && real || b.fire && inTown(b)) {
    const near = plan.buildings.map((q, i) => { const c = mid(ringOf(q, k, 2)); let d = 1e9; for (let j = Math.max(0, zero - 40); j < Math.min(n, zero + 45); j += 4) d = Math.min(d, Math.hypot(line[j][0] - c[0], line[j][1] - c[1])); return { i, c, d } }).sort((p, q) => p.d - q.d)
    for (const q of near.slice(0, 60)) { if (burning.length >= (mobile ? 4 : 8)) break; if (burning.every((j) => { const c = near.find((e) => e.i === j)!.c; return Math.hypot(c[0] - q.c[0], c[1] - q.c[1]) > 14 })) burning.push(q.i) }
  }
  return { plan, real, k, at, half, ranks, files, burning, wall, path: line.filter((_, i) => i % 3 === 0), clear: b.kind === 'ambush' ? 13 : 27, center }
}
