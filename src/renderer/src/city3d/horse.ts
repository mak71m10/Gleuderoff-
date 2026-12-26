import { BufferGeometry, Float32BufferAttribute, Color } from 'three'

/** Лошадь и повозка: гладкие тела по сечениям, ноги в два сустава, тележные колёса со спицами и ободом */
type V = [number, number, number]
/** сечение: середина, полуширина, полувысота вверх и вниз, наклон плоскости (0 — поперёк хода), цвет */
interface Ring { c: V; w: number; u: number; d: number; tilt: number; col?: string }
class Skin {
  p: number[] = []; c: number[] = []; i: number[] = []
  /** треугольник лицом наружу: out — куда смотрит поверхность */
  tri(a: number, b: number, d: number, out: V): void {
    const P = (n: number): V => [this.p[n * 3], this.p[n * 3 + 1], this.p[n * 3 + 2]], [A, B, D] = [P(a), P(b), P(d)], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - A[0], D[1] - A[1], D[2] - A[2]]
    const k = (u[1] * v[2] - u[2] * v[1]) * out[0] + (u[2] * v[0] - u[0] * v[2]) * out[1] + (u[0] * v[1] - u[1] * v[0]) * out[2]
    k >= 0 ? this.i.push(a, b, d) : this.i.push(a, d, b)
  }
  away(n: number, c: V): V { return [this.p[n * 3] - c[0], this.p[n * 3 + 1] - c[1], this.p[n * 3 + 2] - c[2]] }
  tube(rings: Ring[], n: number, base: string, shade?: (v: V) => string | null): void {
    const from = this.p.length / 3
    for (const q of rings) for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.28319, s = Math.sin(a), h = Math.cos(a), up = h * (h > 0 ? q.u : q.d), v: V = [q.c[0] + s * q.w, q.c[1] + up * Math.cos(q.tilt), q.c[2] - up * Math.sin(q.tilt)]
      this.p.push(...v); const t = new Color(shade?.(v) ?? q.col ?? base); this.c.push(t.r, t.g, t.b)
    }
    for (let r = 0; r + 1 < rings.length; r++) for (let k = 0; k < n; k++) { const a = from + r * n + k, b = from + r * n + ((k + 1) % n); const o = this.away(a, rings[r].c); this.tri(a, b, a + n, o); this.tri(b, b + n, a + n, o) }
    for (const [r, e] of [[0, 1], [rings.length - 1, rings.length - 2]]) { const m = this.p.length / 3, q = rings[r]; this.p.push(...q.c); const t = new Color(shade?.(q.c) ?? q.col ?? base); this.c.push(t.r, t.g, t.b); for (let k = 0; k < n; k++) { const a = from + r * n + k, b = from + r * n + ((k + 1) % n); this.tri(m, a, b, [q.c[0] - rings[e].c[0], q.c[1] - rings[e].c[1], q.c[2] - rings[e].c[2]]) } }
  }
  ball(c: V, r: V, col: string, n = 8): void { const g: Ring[] = []; for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI, s = Math.max(0.02, Math.sin(a)); g.push({ c: [c[0], c[1], c[2] - Math.cos(a) * r[2]], w: r[0] * s, u: r[1] * s, d: r[1] * s, tilt: 0 }) } this.tube(g, n, col) }
  stick(a: V, b: V, r0: number, r1: number, col: string, n = 7): void {
    const from = this.p.length / 3, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, e = d.map((q) => q / l), h = Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
    const s = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]], sl = Math.hypot(...s) || 1, S = s.map((q) => q / sl), U = [e[1] * S[2] - e[2] * S[1], e[2] * S[0] - e[0] * S[2], e[0] * S[1] - e[1] * S[0]], t = new Color(col)
    for (const [q, r] of [[a, r0], [b, r1]] as [V, number][]) for (let k = 0; k < n; k++) { const f = (k / n) * 6.283, x = Math.cos(f) * r, y = Math.sin(f) * r; this.p.push(q[0] + S[0] * x + U[0] * y, q[1] + S[1] * x + U[1] * y, q[2] + S[2] * x + U[2] * y); this.c.push(t.r, t.g, t.b) }
    for (let k = 0; k < n; k++) { const m = from + k, o = from + ((k + 1) % n); const w = this.away(m, a); this.tri(m, o, m + n, w); this.tri(o, o + n, m + n, w) }
    for (let k = 1; k + 1 < n; k++) { this.tri(from, from + k + 1, from + k, [-d[0], -d[1], -d[2]]); this.tri(from + n, from + n + k, from + n + k + 1, [d[0], d[1], d[2]]) }
  }
  /** брус со своими гранями: вершины не общие, рёбра остаются острыми */
  box(x: number, y: number, z: number, l: number, h: number, w: number, col: string, tilt = 0): void {
    const t = new Color(col), c = Math.cos(tilt), s = Math.sin(tilt), q = (a: number, b: number, e: number): V => { const dy = b * h / 2, dz = e * w / 2; return [x + a * l / 2, y + dy * c - dz * s, z + dy * s + dz * c] }
    for (const [A, B, C, D] of [[q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1)], [q(1, -1, -1), q(-1, -1, -1), q(-1, 1, -1), q(1, 1, -1)], [q(1, -1, 1), q(1, -1, -1), q(1, 1, -1), q(1, 1, 1)], [q(-1, -1, -1), q(-1, -1, 1), q(-1, 1, 1), q(-1, 1, -1)], [q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1)], [q(-1, -1, -1), q(1, -1, -1), q(1, -1, 1), q(-1, -1, 1)]]) { const m = this.p.length / 3; for (const v of [A, B, C, D]) { this.p.push(...v); this.c.push(t.r, t.g, t.b) } this.i.push(m, m + 1, m + 2, m, m + 2, m + 3) }
  }
  /** лента с двух сторон: грива, хвост, ремни */
  strip(a: V[], b: V[], col: string): void { for (const o of [1, -1]) { const m = this.p.length / 3, t = new Color(col); a.forEach((v, k) => { this.p.push(...v, ...b[k]); this.c.push(t.r, t.g, t.b, t.r, t.g, t.b) }); for (let k = 0; k + 1 < a.length; k++) { const q = m + k * 2; o > 0 ? this.i.push(q, q + 1, q + 3, q, q + 3, q + 2) : this.i.push(q, q + 3, q + 1, q, q + 2, q + 3) } } }
  geometry(): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeVertexNormals(); return g }
}
const HIDE = '#ffffff', MANE = '#7d6a60', LEATHER = '#a07a5c', WOOD = '#8a6440', PLANK = '#a88256', IRON = '#4b4a4c'

/** Туловище, шея и голова; начало координат под серединой корпуса, мордой к +z. Цвет шкуры задаёт цвет экземпляра */
export function horseBody(): BufferGeometry {
  const s = new Skin(), R = (z: number, y: number, w: number, u: number, d: number, tilt = 0): Ring => ({ c: [0, y, z], w, u, d, tilt })
  s.tube([R(-0.86, 1.2, 0.05, 0.08, 0.1), R(-0.8, 1.2, 0.17, 0.19, 0.24), R(-0.64, 1.2, 0.265, 0.27, 0.33), R(-0.42, 1.2, 0.3, 0.29, 0.33), R(-0.15, 1.19, 0.305, 0.245, 0.35), R(0.15, 1.18, 0.31, 0.24, 0.385), R(0.42, 1.19, 0.285, 0.28, 0.375), R(0.62, 1.2, 0.245, 0.3, 0.33), R(0.78, 1.2, 0.18, 0.22, 0.25), R(0.86, 1.19, 0.08, 0.1, 0.12)], 14, HIDE, ([, y]) => (y < 0.9 ? '#d9cec2' : null))
  // шея уходит вверх и вперёд, голова опущена к груди
  s.tube([R(0.48, 1.3, 0.2, 0.3, 0.3, 0.75), R(0.68, 1.46, 0.165, 0.26, 0.28, 0.8), R(0.86, 1.63, 0.13, 0.2, 0.22, 0.86), R(1.02, 1.8, 0.105, 0.15, 0.17, 0.9), R(1.12, 1.92, 0.095, 0.12, 0.14, 0.7), R(1.17, 1.98, 0.06, 0.06, 0.09, 0.4)], 12, HIDE)
  s.tube([R(1.05, 1.96, 0.06, 0.07, 0.08, -0.7), R(1.12, 1.92, 0.105, 0.1, 0.13, -0.7), R(1.23, 1.83, 0.105, 0.095, 0.135, -0.72), R(1.36, 1.71, 0.082, 0.075, 0.1, -0.74), R(1.48, 1.6, 0.068, 0.062, 0.075, -0.74), R(1.57, 1.52, 0.072, 0.062, 0.07, -0.7), R(1.62, 1.47, 0.045, 0.035, 0.045, -0.7)], 10, HIDE, ([, y, z]) => (z > 1.5 ? '#7d6a62' : y < 0 ? null : null))
  for (const d of [-1, 1]) { s.stick([d * 0.065, 1.99, 1.09], [d * 0.085, 2.15, 1.12], 0.042, 0.004, '#e2d6cc', 6); s.ball([d * 0.1, 1.86, 1.23], [0.02, 0.03, 0.034], '#140e0b', 6); s.ball([d * 0.05, 1.525, 1.6], [0.016, 0.02, 0.018], '#2a1d1a', 5) }
  // грива прядями на обе стороны, чёлка, хвост
  for (let k = 0; k < 11; k++) { const f = k / 10, z = 0.4 + f * 0.7, y = 1.56 + f * 0.46, d = k % 2 ? 1 : -1; s.stick([0, y, z], [d * (0.14 + 0.03 * Math.sin(k * 2)), y - 0.3 + 0.06 * Math.sin(k * 3), z + 0.02], 0.062, 0.022, MANE, 6); s.stick([0, y - 0.03, z - 0.03], [0, y + 0.05, z + 0.05], 0.05, 0.03, MANE, 6) }
  s.stick([0, 2, 1.13], [0.02, 1.83, 1.31], 0.05, 0.012, MANE, 6)
  s.tube([R(-0.8, 1.36, 0.045, 0.045, 0.045, 0.6), R(-0.92, 1.3, 0.065, 0.06, 0.06, 1), R(-0.99, 1.1, 0.09, 0.07, 0.07, 1.45), R(-1, 0.8, 0.1, 0.075, 0.075, 1.57), R(-0.97, 0.52, 0.07, 0.05, 0.05, 1.65), R(-0.95, 0.36, 0.015, 0.012, 0.012, 1.65)], 8, MANE)
  // сбруя: хомут, седёлка, шлея, оглобли держатся на ремнях
  s.tube([R(0.6, 1.3, 0.25, 0.345, 0.38, 0.32), R(0.66, 1.3, 0.285, 0.38, 0.41, 0.32), R(0.74, 1.31, 0.275, 0.365, 0.4, 0.32), R(0.77, 1.31, 0.22, 0.31, 0.35, 0.32)], 14, LEATHER)
  s.tube([R(0.08, 1.18, 0.318, 0.252, 0.395), R(0.2, 1.18, 0.318, 0.252, 0.395)], 14, '#b8644e')
  s.box(0, 1.45, 0.14, 0.26, 0.07, 0.24, LEATHER)
  for (const d of [-1, 1]) { s.strip([[d * 0.315, 1.34, -0.5], [d * 0.325, 1.3, 0.1], [d * 0.29, 1.3, 0.66]], [[d * 0.315, 1.27, -0.5], [d * 0.325, 1.23, 0.1], [d * 0.29, 1.23, 0.66]], LEATHER); s.strip([[d * 0.108, 1.93, 1.19], [d * 0.086, 1.68, 1.36]], [[d * 0.108, 1.9, 1.15], [d * 0.092, 1.64, 1.32]], LEATHER); s.strip([[d * 0.09, 1.66, 1.36], [d * 0.3, 1.5, 0.5], [d * 0.28, 1.52, -0.9]], [[d * 0.09, 1.635, 1.36], [d * 0.3, 1.475, 0.5], [d * 0.28, 1.495, -0.9]], LEATHER) }
  return s.geometry()
}
/** Верх ноги от плеча или бедра до сустава: точка вращения в нуле */
export function horseThigh(hind: boolean): BufferGeometry {
  const s = new Skin(), k = hind ? 1.25 : 1
  const Y = (y: number, z: number, w: number, d: number): Ring => ({ c: [0, y, z], w, u: d, d, tilt: Math.PI / 2 })
  s.tube([Y(0.14, 0, 0.05 * k, 0.09 * k), Y(0.05, 0, 0.115 * k, 0.17 * k), Y(-0.12, hind ? -0.01 : 0, 0.1 * k, 0.14 * k), Y(-0.3, hind ? -0.04 : 0, 0.07 * k, 0.088 * k), Y(-0.42, hind ? -0.07 : 0, 0.058, 0.066), Y(-0.48, hind ? -0.08 : 0, 0.062, 0.07), Y(-0.52, hind ? -0.08 : 0, 0.05, 0.055)], 9, HIDE)
  return s.geometry()
}
export function horseShin(): BufferGeometry {
  const s = new Skin(), Y = (y: number, z: number, w: number, d: number, col?: string): Ring => ({ c: [0, y, z], w, u: d, d, tilt: Math.PI / 2, col })
  s.tube([Y(0.03, 0, 0.05, 0.058), Y(-0.06, 0, 0.047, 0.055, '#d2c3b6'), Y(-0.24, 0, 0.037, 0.042, '#6a5148'), Y(-0.34, 0, 0.046, 0.052, '#4a372f'), Y(-0.4, 0.02, 0.043, 0.048, '#4a372f'), Y(-0.44, 0.035, 0.055, 0.064, '#2c2320'), Y(-0.52, 0.05, 0.072, 0.085, '#241d1a')], 8, HIDE)
  // щётки над копытом
  for (let i = 0; i < 5; i++) { const a = Math.PI + (i - 2) * 0.6; s.stick([Math.sin(a) * 0.04, -0.34, Math.cos(a) * 0.045], [Math.sin(a) * 0.075, -0.46, Math.cos(a) * 0.085 + 0.02], 0.02, 0.006, '#d8cbbb', 5) }
  return s.geometry()
}
/** Колесо: обод из двух колец с железной шиной, десять спиц, ступица. Ось вдоль x */
export function cartWheel(r = 0.62): BufferGeometry {
  const s = new Skin(), n = 20
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.283, b = ((k + 1) / n) * 6.283, q = (t: number, e: number, x: number): V => [x, Math.cos(t) * e, Math.sin(t) * e], t0 = 0.05
    const face = (p: V[], col: string, out: V): void => { const m = s.p.length / 3, c = new Color(col); for (const v of p) { s.p.push(...v); s.c.push(c.r, c.g, c.b) } s.tri(m, m + 1, m + 2, out); s.tri(m, m + 2, m + 3, out) }, O: V = [0, Math.cos(a), Math.sin(a)]
    face([q(a, r, -t0), q(b, r, -t0), q(b, r, t0), q(a, r, t0)], IRON, O); face([q(b, r - 0.1, -t0), q(a, r - 0.1, -t0), q(a, r - 0.1, t0), q(b, r - 0.1, t0)], WOOD, [0, -O[1], -O[2]])
    face([q(a, r - 0.1, t0), q(a, r, t0), q(b, r, t0), q(b, r - 0.1, t0)], '#9a7148', [1, 0, 0]); face([q(b, r - 0.1, -t0), q(b, r, -t0), q(a, r, -t0), q(a, r - 0.1, -t0)], '#9a7148', [-1, 0, 0])
  }
  for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283; s.stick([0, Math.cos(a) * 0.08, Math.sin(a) * 0.08], [0, Math.cos(a) * (r - 0.08), Math.sin(a) * (r - 0.08)], 0.034, 0.024, PLANK, 6) }
  s.stick([-0.15, 0, 0], [0.15, 0, 0], 0.095, 0.095, WOOD, 10); s.stick([-0.19, 0, 0], [0.19, 0, 0], 0.045, 0.045, IRON, 8)
  return s.geometry()
}
/** Телега: ось в нуле по z, оглобли тянутся вперёд к лошади (до z = 3.6). load: 0 — сено, 1 — бочки, 2 — мешки и ящики */
export function cartFrame(load: number): BufferGeometry {
  const s = new Skin(), F = 0.86, B = -1.15, y = 0.88, W = 0.62
  s.stick([-0.86, 0.62, 0], [0.86, 0.62, 0], 0.05, 0.05, WOOD, 8); s.box(0, 0.72, 0, 1.2, 0.14, 0.16, WOOD)
  for (const x of [-0.42, 0.42]) s.box(x, 0.81, (F + B) / 2, 0.1, 0.1, F - B + 0.2, WOOD)
  for (let k = 0; k < 7; k++) s.box(-W + 0.09 + k * 0.177, y, (F + B) / 2, 0.165, 0.05, F - B, k % 2 ? PLANK : '#9c774c')
  for (const d of [-1, 1]) {
    for (const h of [0.14, 0.34, 0.54]) s.box(d * (W + 0.03 + h * 0.1), y + h, (F + B) / 2, 0.04, 0.15, F - B + 0.08, h === 0.34 ? '#9c774c' : PLANK)
    for (const z of [B + 0.08, (F + B) / 2, F - 0.08]) s.stick([d * (W + 0.03), y - 0.1, z], [d * (W + 0.13), y + 0.68, z], 0.032, 0.03, WOOD, 6)
    // оглобля: от рамы вдоль бока лошади, на конце поднята к хомуту
    s.stick([d * 0.5, 0.86, 0.7], [d * 0.44, 1.06, 2.1], 0.042, 0.04, WOOD, 7); s.stick([d * 0.44, 1.06, 2.1], [d * 0.37, 1.22, 3.62], 0.04, 0.03, WOOD, 7); s.stick([d * 0.43, 1.06, 2.9], [d * 0.33, 1.4, 2.95], 0.018, 0.018, LEATHER, 5)
  }
  for (const h of [0.14, 0.34]) { s.box(0, y + h, B, W * 2 + 0.1, 0.15, 0.04, PLANK); s.box(0, y + h, F, W * 2 + 0.1, 0.15, 0.04, PLANK) }
  if (load === 0) { for (let k = 0; k < 9; k++) s.ball([((k % 3) - 1) * 0.36, y + 0.42 + (k % 2) * 0.12, B + 0.42 + Math.floor(k / 3) * 0.52], [0.36, 0.42, 0.42], k % 2 ? '#d9b652' : '#c9a344'); s.ball([0, y + 0.86, -0.25], [0.5, 0.34, 0.66], '#e0bf5e', 10) }
  else if (load === 1) for (const [x, z, h] of [[-0.3, -0.8, 0], [0.32, -0.8, 0], [-0.3, -0.12, 0], [0.32, -0.12, 0]]) { const q = y + 0.03 + h; s.stick([x, q, z], [x, q + 0.34, z], 0.23, 0.285, '#94683f', 12); s.stick([x, q + 0.34, z], [x, q + 0.68, z], 0.285, 0.23, '#94683f', 12); for (const e of [0.12, 0.5]) s.stick([x, q + e, z], [x, q + e + 0.05, z], 0.272, 0.28, IRON, 12) }
  else { for (const [x, z, h] of [[-0.3, -0.85, 0.2], [0.28, -0.9, 0.2], [-0.26, -0.35, 0.2], [0.02, -0.65, 0.5]]) s.ball([x, y + h, z], [0.3, 0.21, 0.36], h > 0.4 ? '#d8c69c' : '#c4ae82', 9); s.box(0.3, y + 0.28, -0.22, 0.52, 0.5, 0.5, '#8d683f'); s.box(0.3, y + 0.55, -0.22, 0.56, 0.05, 0.54, '#6f5030') }
  // возчик на передке: плащ, руки с вожжами, шляпа
  s.box(0, y + 0.5, F - 0.02, 1.1, 0.07, 0.36, WOOD)
  const R = (h: number, z: number, w: number, d: number, col?: string): Ring => ({ c: [0, y + h, F + z], w, u: d, d, tilt: Math.PI / 2, col }), coat = ['#5d6b4a', '#6b3a34', '#41566b'][load]
  s.tube([R(0.42, 0.02, 0.24, 0.2), R(0.58, 0, 0.25, 0.2), R(0.8, -0.02, 0.2, 0.15), R(1.02, 0, 0.23, 0.14), R(1.13, 0.01, 0.17, 0.11), R(1.18, 0.02, 0.07, 0.07)], 12, coat)
  s.ball([0, y + 1.31, F + 0.04], [0.095, 0.13, 0.11], '#e2b797', 10); s.ball([0, y + 1.35, F - 0.01], [0.105, 0.12, 0.115], '#6d4a2e', 9); s.stick([0, y + 1.4, F + 0.02], [0, y + 1.42, F + 0.02], 0.24, 0.23, '#a98a50', 14); s.stick([0, y + 1.42, F + 0.02], [0, y + 1.55, F + 0.01], 0.125, 0.1, '#a98a50', 12)
  for (const d of [-1, 1]) { s.stick([d * 0.21, y + 1.07, F], [d * 0.27, y + 0.83, F + 0.1], 0.07, 0.055, coat, 8); s.stick([d * 0.27, y + 0.83, F + 0.1], [d * 0.12, y + 0.82, F + 0.36], 0.055, 0.042, coat, 8); s.ball([d * 0.11, y + 0.82, F + 0.4], [0.045, 0.045, 0.05], '#e2b797', 7); s.stick([d * 0.12, y + 0.56, F + 0.1], [d * 0.13, y + 0.52, F + 0.42], 0.095, 0.08, '#4a3d30', 8); s.stick([d * 0.13, y + 0.52, F + 0.42], [d * 0.14, y + 0.12, F + 0.44], 0.075, 0.055, '#4a3d30', 8); s.ball([d * 0.14, y + 0.08, F + 0.5], [0.06, 0.05, 0.12], '#2f2119', 7); s.stick([d * 0.11, y + 0.82, F + 0.42], [d * 0.28, 1.5, 2.55], 0.011, 0.011, LEATHER, 4) }
  return s.geometry()
}
