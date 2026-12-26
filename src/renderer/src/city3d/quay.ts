import type { Bucket } from '../city3d'

type P = [number, number]
type V = [number, number, number]
type Route = { r: P[]; w: number }
/** Кусок набережной: кромка у воды и направление на сушу */
export interface QuayRun { edge: P[]; land: P[] }

const near = (x: number, z: number, r: P[]): number => {
  let m = 1e9
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], dx = r[i][0] - a[0], dz = r[i][1] - a[1], l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0
    m = Math.min(m, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz))
  }
  return m
}

/** Берега в черте города: ось реки делится на шаги по 2,5 м, от неё откладываются обе кромки */
export function quayRuns(rivers: Route[], inside: (x: number, z: number) => boolean): QuayRun[] {
  const out: QuayRun[] = []
  rivers.forEach(({ r, w }, me) => {
    if (w < 5) return
    let c: P[] = []
    for (let i = 1; i < r.length; i++) { const l = Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]), n = Math.max(1, Math.round(l / 2.5)); for (let k = 0; k < n; k++) c.push([r[i - 1][0] + ((r[i][0] - r[i - 1][0]) * k) / n, r[i - 1][1] + ((r[i][1] - r[i - 1][1]) * k) / n]) }
    c = c.filter((p, i) => !i || Math.hypot(p[0] - c[i - 1][0], p[1] - c[i - 1][1]) > 0.5)
    for (const side of [-1, 1]) {
      let run: QuayRun = { edge: [], land: [] }
      const lay = (): void => {
        if (run.edge.length > 7) {
          // кромка плавная: углы ломаной осреднены
          for (let q = 0; q < 3; q++) run.edge = run.edge.map((p, i, a) => (i && i < a.length - 1 ? [(a[i - 1][0] + 2 * p[0] + a[i + 1][0]) / 4, (a[i - 1][1] + 2 * p[1] + a[i + 1][1]) / 4] : p))
          run.land = run.edge.map((_, i, a) => { const p = a[Math.max(0, i - 1)], q = a[Math.min(a.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(-(q[1] - p[1]) / l) * side, ((q[0] - p[0]) / l) * side] })
          out.push(run)
        }
        run = { edge: [], land: [] }
      }
      for (let i = 0; i < c.length; i++) {
        const a = c[Math.max(0, i - 2)], b = c[Math.min(c.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n: P = [(-(b[1] - a[1]) / l) * side, ((b[0] - a[0]) / l) * side]
        const x = c[i][0] + n[0] * (w / 2), z = c[i][1] + n[1] * (w / 2)
        if (!inside(x + n[0] * 4, z + n[1] * 4) || rivers.some((q, k) => k !== me && near(x, z, q.r) < q.w / 2 + 1)) { lay(); continue }
        if (near(x, z, r) < w / 2 - 0.4) continue // внутренний угол излучины
        run.edge.push([x, z])
      }
      lay()
    }
  })
  return out
}

interface Site { x: number; z: number; y: number; a: number }
interface Env {
  ground: (x: number, z: number) => number
  grid: (x: number, z: number) => number
  solid: (x: number, z: number) => Bucket
  bridges: Route[]
  slab: number
  stone: string
  pave: string
  mix: (a: string, b: string, t: number) => string
}

/** Стена из тёсаного камня, плиты, парапет с тумбами, сходы к воде с причальными кольцами, скамьи, тумбы и деревья */
export function buildQuays(runs: QuayRun[], { ground, grid, solid, bridges, slab, stone, pave, mix }: Env): { trees: Site[]; lamps: Site[]; boats: Site[] } {
  const trees: Site[] = [], lamps: Site[] = [], boats: Site[] = []
  const dark = mix(stone, '#3a3f38', 0.45), cap = mix(pave, '#e9dfc8', 0.35), wet = mix(stone, '#2f3d2c', 0.6)
  let seed = 11
  const r = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const crossing = (x: number, z: number): boolean => bridges.some((q) => near(x, z, q.r) < q.w / 2 + 1.1)
  for (const { edge, land } of runs) {
    const n = edge.length
    let top = edge.map(([x, z], i) => Math.max(1.35, ...[0.45, 0.65, 0.85, 1].map((k) => ground(x + land[i][0] * (slab * k + 0.4), z + land[i][1] * (slab * k + 0.4)))) + 0.06)
    // у моста земля поднята насыпью: набережная держит свой уровень, а не лезет на въезд
    const free = edge.map(([x, z]) => !bridges.some((q) => near(x, z, q.r) < q.w / 2 + 3.5)), own = top
    if (free.some(Boolean)) top = own.map((y, i) => { if (free[i]) return y; let d = 1; while (!free[i - d] && !free[i + d]) d++; return own[free[i - d] ? i - d : i + d] })
    for (let q = 0; q < 6; q++) top = top.map((y, i) => (i && i < n - 1 ? (top[i - 1] + 2 * y + top[i + 1]) / 4 : y))
    const at = (i: number, d: number, y: number): V => [edge[i][0] + land[i][0] * d, y, edge[i][1] + land[i][1] * d]
    // у плит одна грань, лицом вверх: вторая, совпадающая с ней, давала рябь теней
    const quad = (b: Bucket, p: V, q: V, s: V, t: V, col: string, k = 1): void => { const up = (q[2] - p[2]) * (t[0] - p[0]) - (q[0] - p[0]) * (t[2] - p[2]), flat = Math.abs(p[1] - t[1]) < 0.12; if (!flat || up > 0) b.quad(p, q, s, t, col, k); if (!flat || up <= 0) b.quad(t, s, q, p, col, k) }
    // где стоят сходы: каждые 14 шагов (35 м), не под мостом
    const stair = new Set<number>(), gap = new Set<number>()
    for (let i = 7; i < n - 6; i += 14) {
      if ([0, 1, 2, 3].some((k) => crossing(...edge[i + k]) || grid(edge[i + k][0] + land[i + k][0] * 2, edge[i + k][1] + land[i + k][1] * 2) > 0)) continue
      stair.add(i); gap.add(i)
    }
    for (let i = 1; i < n; i++) {
      const [x, z] = edge[i], b = solid(x, z), y0 = top[i - 1], y1 = top[i], over = crossing((x + edge[i - 1][0]) / 2, (z + edge[i - 1][1]) / 2)
      // кладка тремя рядами: снизу мокрый зелёный камень
      const rows: [number, number, string][] = [[-2.6, 0.28, wet], [0.28, 0.5, dark], [0.5, 1, stone]]
      const Y = (y: number, q: number): number => (y === 1 ? q - 0.1 : y === 0.5 ? 0.28 + (q - 0.38) * 0.5 : y)
      for (const [lo, hi, col] of rows) quad(b, at(i - 1, lo < 0.4 ? -0.1 : -0.04, Y(lo, y0)), at(i, lo < 0.4 ? -0.1 : -0.04, Y(lo, y1)), at(i, hi < 0.4 ? -0.1 : -0.04, Y(hi, y1)), at(i - 1, hi < 0.4 ? -0.1 : -0.04, Y(hi, y0)), col, 0.9 + ((i * 7) % 5) * 0.035)
      if (over) continue
      const house = grid(x + land[i][0] * 1.6, z + land[i][1] * 1.6) > 0
      quad(b, at(i - 1, -0.24, y0 - 0.12), at(i, -0.24, y1 - 0.12), at(i, -0.24, y1 + 0.06), at(i - 1, -0.24, y0 + 0.06), cap)
      quad(b, at(i - 1, -0.24, y0 + 0.06), at(i, -0.24, y1 + 0.06), at(i, 0.42, y1 + 0.06), at(i - 1, 0.42, y0 + 0.06), cap)
      if (house) continue
      // плиты: два-три ряда вразбежку, к суше сходят вровень с мостовой
      const m = Math.max(2, Math.round((slab - 0.42) / 1.25))
      for (let k = 0; k < m; k++) {
        const d0 = 0.42 + ((slab - 0.42) * k) / m, d1 = 0.42 + ((slab - 0.42) * (k + 1)) / m, j = 0.035, last = k === m - 1 ? -0.05 : 0
        quad(b, at(i - 1, d0 + j, y0 + 0.02), at(i, d0 + j, y1 + 0.02), at(i, d1 - j, y1 + 0.02 + last), at(i - 1, d1 - j, y0 + 0.02 + last), mix(pave, r() < 0.5 ? '#7d7566' : '#e6dcc6', r() * 0.28))
      }
      quad(b, at(i - 1, 0.4, y0 - 0.03), at(i, 0.4, y1 - 0.03), at(i, slab, y1 - 0.03), at(i - 1, slab, y0 - 0.03), mix(pave, '#4b453c', 0.6))
      const s = gap.has(i) || gap.has(i - 1)
      const dx = x - edge[i - 1][0], dz = z - edge[i - 1][1], len = Math.hypot(dx, dz), rot = Math.atan2(dz, dx), mx = (x + edge[i - 1][0]) / 2 + land[i][0] * 0.12, mz = (z + edge[i - 1][1]) / 2 + land[i][1] * 0.12, my = (y0 + y1) / 2
      if (!s) { b.box(mx, my, mz, len + 0.05, 0.62, 0.3, stone, rot); b.box(mx, my + 0.62, mz, len + 0.08, 0.12, 0.44, cap, rot) }
      if (i % 3 === 0 || gap.has(i) || gap.has(i - 2)) { const [px, , pz] = at(i, 0.12, 0); b.box(px, y1, pz, 0.5, 0.92, 0.5, stone, rot); b.box(px, y1 + 0.92, pz, 0.64, 0.13, 0.64, cap, rot); b.cyl(px, y1 + 1.05, pz, 0.2, 0.2, 8, cap, 0.1) }
      const face = Math.atan2(land[i][0], land[i][1])
      if (i % 14 === 3) { const [px, , pz] = at(i, 1.05, 0); if (grid(px, pz) === 0) { b.box(px, y1 + 0.42, pz, 1.7, 0.1, 0.5, '#8a6440', rot); for (const e of [-0.65, 0.65]) b.box(px + Math.cos(rot) * e, y1, pz + Math.sin(rot) * e, 0.16, 0.44, 0.44, stone, rot) } }
      if (i % 8 === 0) { const [px, , pz] = at(i, 0.95, 0); if (grid(px, pz) === 0 && !s) lamps.push({ x: px, z: pz, y: y1, a: face }) }
      if (i % 5 === 2 && slab > 2.4) { const [px, , pz] = at(i, slab - 0.5, 0); if (grid(px, pz) === 0 && !crossing(px, pz)) { trees.push({ x: px, z: pz, y: y1, a: 0 }); for (const [e, f, l, w] of [[0, 0.62, 1.5, 0.14], [0, -0.62, 1.5, 0.14], [0.68, 0, 0.14, 1.2], [-0.68, 0, 0.14, 1.2]]) b.box(px + Math.cos(rot) * e - Math.sin(rot) * f, y1 - 0.04, pz + Math.sin(rot) * e + Math.cos(rot) * f, l, 0.16, w, cap, rot) } }
    }
    // сходы: площадка в проёме парапета, марш вдоль стены, нижний причал у самой воды
    for (const i of stair) {
      const y = top[i], j = Math.min(n - 1, i + 1), ux = edge[j][0] - edge[i - 1][0], uz = edge[j][1] - edge[i - 1][1], l = Math.hypot(ux, uz) || 1, cx = ux / l, cz = uz / l, rot = Math.atan2(cz, cx), L = land[i], W = 1.7, b = solid(...edge[i])
      const P = (d: number, o: number): P => [edge[i][0] - cx * 1.25 + cx * d - L[0] * o, edge[i][1] - cz * 1.25 + cz * d - L[1] * o]
      const box = (d: number, o: number, y0: number, len: number, h: number, w: number, col: string): void => { const [a, c] = P(d, o); b.box(a, y0, c, len, h, w, col, rot) }
      box(0, 0.15 + W / 2, -2.6, 2, y + 2.64, W + 0.1, stone); box(0, 0.15 + W / 2, y + 0.02, 2.05, 0.1, W + 0.16, cap)
      const steps = Math.max(3, Math.round((y - 0.32) / 0.19)), run = 0.33
      for (let k = 0; k < steps; k++) { const h = y - ((k + 1) * (y - 0.32)) / (steps + 1); box(1 + run * (k + 0.5), 0.15 + W / 2, -2.6, run + 0.01, h + 2.6, W, k % 2 ? mix(stone, pave, 0.5) : mix(stone, pave, 0.65)); box(1 + run * k + 0.06, 0.15 + W / 2, h - 0.04, 0.12, 0.06, W, cap) }
      const end = 1 + run * steps
      box(end + 1.5, 0.15 + W / 2 + 0.15, -2.6, 3, 2.92, W + 0.3, stone); box(end + 1.5, 0.15 + W / 2 + 0.15, 0.3, 3.06, 0.08, W + 0.36, cap)
      for (const d of [0.3, 2.7]) { const [a, c] = P(end + d, W + 0.25); b.cyl(a, 0.36, c, 0.13, 0.62, 8, '#3d3a36', 0.1); b.cyl(a, 0.96, c, 0.17, 0.1, 8, '#3d3a36') }
      // перила марша со стороны воды
      const rail = (d: number, h: number): V => { const [a, c] = P(d, W + 0.12); return [a, h, c] }
      for (const [d, h] of [[-0.9, y], [0.95, y], [end, 0.36]] as P[]) { const [a, , c] = rail(d, 0); b.box(a, h, c, 0.1, 1, 0.1, '#2f2d2b', rot) }
      for (const [d0, h0, d1, h1] of [[-0.9, y, 0.95, y], [0.95, y, end, 0.36]]) for (const e of [0.95, 0.5]) { const p = rail(d0, h0 + e), q = rail(d1, h1 + e); quad(b, p, q, [q[0], q[1] + 0.07, q[2]], [p[0], p[1] + 0.07, p[2]], '#2f2d2b') }
      if (r() < 0.75) { const [a, c] = P(end + 1.5, W + 1.75); boats.push({ x: a, z: c, y: 0, a: rot }) }
    }
  }
  return { trees, lamps, boats }
}
