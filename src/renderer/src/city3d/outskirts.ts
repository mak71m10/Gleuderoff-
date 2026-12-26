import { haystack } from './threshold'
import type { Bucket } from '../city3d'
import type { MonOut, MonStyle } from '../city3dMonuments'

/** Постройки за стеной и разные крепости. «Перед» смотрит в сторону +v, длина L — вдоль u. */
export const OUTSKIRT = ['farm', 'barn', 'cowshed', 'pigsty', 'mill', 'watermill', 'mine', 'sawmill', 'inn', 'tannery', 'graveyard', 'quarry', 'smithy', 'granary', 'ring', 'burg', 'rampart', 'spire'] as const
type Outskirt = (typeof OUTSKIRT)[number]
export const isOutskirt = (kind: string): kind is Outskirt => (OUTSKIRT as readonly string[]).includes(kind)
type V = [number, number, number]
interface Parts { solid: Bucket; roof: Bucket; glow: Bucket }

const WOOD = '#8a6240', DARK = '#543a28', PLANK = '#a67c50', THATCH = '#c2a05a', HAY = '#d8b64e', BEAM = '#4c3324', MUD = '#6d5439'

export function buildOutskirt(kind: Outskirt, P: Parts, x: number, z: number, rot: number, L: number, W: number, base: number, st: MonStyle, out: MonOut, ground: (x: number, z: number) => number): number {
  const c = Math.cos(rot), s = Math.sin(rot), X = (u: number, v: number): number => x + u * c - v * s, Z = (u: number, v: number): number => z + u * s + v * c
  const at = (u: number, y: number, v: number): V => [X(u, v), base + y, Z(u, v)]
  let seed = (Math.abs(Math.round(x * 31 + z * 17)) % 9973) + 3
  const r = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const box = (u: number, y: number, v: number, l: number, h: number, w: number, col: string, turn = 0): void => P.solid.box(X(u, v), base + y, Z(u, v), l, h, w, col, rot + turn)
  const cyl = (u: number, y: number, v: number, a: number, h: number, n: number, col: string, b = a, cap = true): void => P.solid.cyl(X(u, v), base + y, Z(u, v), a, h, n, col, b, cap)
  const cone = (u: number, y: number, v: number, a: number, h: number, n: number, col: string): void => P.roof.cyl(X(u, v), base + y, Z(u, v), a, h, n, col, 0, false)
  const lit = (u: number, y: number, v: number, l: number, h: number, w: number): void => P.glow.box(X(u, v), base + y, Z(u, v), l, h, w, '#ffffff', rot)
  const face = (a: V, b: V, d: V, e: V, col: string): void => { P.solid.quad(a, b, d, e, col); P.solid.quad(e, d, b, a, col, 0.8) }
  /** брус между двумя точками */
  const bar = (a: V, b: V, t: number, col: string): void => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = Math.hypot(d[0], d[2]), n: V = q > 0.05 ? [(-d[2] / q) * t, 0, (d[0] / q) * t] : [t, 0, 0], up: V = q > 0.05 ? [0, t, 0] : [0, 0, t]
    const p = (e: V, i: number, j: number): V => [e[0] + n[0] * i + up[0] * j, e[1] + up[1] * j, e[2] + n[2] * i + up[2] * j]
    for (const [i, j, k, l] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) face(p(a, i, j), p(a, k, l), p(b, k, l), p(b, i, j), col)
  }
  /** двускатная крыша со свесом; along — конёк вдоль v */
  const gable = (u: number, y: number, v: number, l: number, w: number, rise: number, col: string, wall: string, along = false, over = 0.6): void => {
    const A = along ? w / 2 : l / 2, B = along ? l / 2 : w / 2, k = rise / B, p = (a: number, b: number, h: number): V => along ? at(u + b, y + h, v + a) : at(u + a, y + h, v + b)
    for (const d of [-1, 1]) {
      // кровля рядами: солома толстыми снопами, черепица и дранка мельче; каждый ряд лежит на нижнем
      const straw = col === THATCH, slope = Math.hypot(B + over, rise + over * k), rows = Math.max(3, Math.round(slope / (straw ? 0.95 : 0.52))), cols = Math.max(2, Math.round((A + over) * 2 / (straw ? 1.5 : 1.1))), lift = straw ? 0.16 : 0.07
      for (let i = 0; i < rows; i++) {
        const f0 = i / rows, f1 = (i + 1) / rows, at0 = (f: number): number => d * (B + over) * (1 - f), hh = (f: number): number => -over * k + (rise + over * k) * f
        for (let j = 0; j < cols; j++) {
          const a0 = -A - over + ((A + over) * 2 * j) / cols, a1 = -A - over + ((A + over) * 2 * (j + 1)) / cols, tone = 0.86 + r() * 0.26, y0 = hh(f0) + lift + (straw ? r() * 0.03 : 0)
          P.roof.quad(p(a0, at0(f0), y0), p(a1, at0(f0), y0), p(a1, at0(f1), hh(f1) + 0.02), p(a0, at0(f1), hh(f1) + 0.02), col, tone)
          P.roof.quad(p(a0, at0(f0), y0 - lift - 0.03), p(a1, at0(f0), y0 - lift - 0.03), p(a1, at0(f0), y0), p(a0, at0(f0), y0), col, 0.62)
        }
      }
      face(p(-A - over, d * (B + over), -over * k - 0.22), p(A + over, d * (B + over), -over * k - 0.22), p(A + over, 0, rise - 0.22), p(-A - over, 0, rise - 0.22), DARK)
      P.solid.tri(p(d * A, -B, 0), p(d * A, B, 0), p(d * A, 0, rise), wall)
      if (d > 0) for (let j = 0, m = Math.max(3, Math.round((A + over) / 0.6)); j < m; j++) { const u0 = -A - over + ((A + over) * 2 * j) / m, u1 = -A - over + ((A + over) * 2 * (j + 0.94)) / m; for (const q of [-1, 1]) P.roof.quad(p(u0, q * 0.24, rise - 0.24 * k + 0.12), p(u1, q * 0.24, rise - 0.24 * k + 0.12), p(u1, 0, rise + 0.2), p(u0, 0, rise + 0.2), col, 0.8) }
      for (const q of [-1, 1]) bar(p(d * (A + over), q * (B + over), -over * k - 0.1), p(d * (A + over), 0, rise - 0.08), 0.13, BEAM)
    }
  }
  /** дощатая стена: тёмные стойки по фасаду */
  const posts = (u: number, y: number, v: number, l: number, h: number, w: number, step: number, col = BEAM): void => {
    const n = Math.max(1, Math.round(l / step)), m = Math.max(1, Math.round(w / step))
    for (const d of [-1, 1]) { for (let i = 0; i <= n; i++) box(u - l / 2 + (l * i) / n, y, v + (d * w) / 2, 0.24, h, 0.2, col); for (let i = 1; i < m; i++) box(u + (d * l) / 2, y, v - w / 2 + (w * i) / m, 0.2, h, 0.24, col); box(u, y + h - 0.44, v + (d * w) / 2, l, 0.24, 0.22, col); box(u, y + h * 0.48, v + (d * w) / 2, l, 0.18, 0.2, col) }
  }
  const window_ = (u: number, y: number, v: number, w = 0.9, h = 1.1): void => { box(u, y - 0.12, v, w + 0.3, h + 0.24, 0.1, BEAM); lit(u, y, v + 0.05, w, h, 0.1) }
  const door = (u: number, v: number, w = 1.3, h = 2.2, col = DARK): void => { box(u, 0, v, w + 0.34, h + 0.2, 0.12, BEAM); box(u, 0, v + 0.06, w, h, 0.12, col) }
  const chimney = (u: number, y: number, v: number, h: number, smoke = true): void => { box(u, y, v, 1, h, 0.9, '#8d8072'); box(u, y + h, v, 1.25, 0.25, 1.15, '#6f655b'); if (smoke) out.smoke.push(at(u, y + h + 0.4, v)) }
  const fence = (pts: [number, number][], h = 1): void => {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 2.2)), g = (q: number): V => { const u = a[0] + ((b[0] - a[0]) * q) / n, v = a[1] + ((b[1] - a[1]) * q) / n; return [X(u, v), Math.max(ground(X(u, v), Z(u, v)), base - 1.5), Z(u, v)] }
      for (let q = 0; q <= n; q++) { const [px, py, pz] = g(q); P.solid.box(px, py - 0.3, pz, 0.2, h + 0.4, 0.2, WOOD, rot); if (q) for (const y of [0.42, 0.88]) { const o = g(q - 1); bar([o[0], o[1] + h * y, o[2]], [px, py + h * y, pz], 0.06, PLANK) } }
    }
  }
  const hay = (u: number, v: number, q: number): void => haystack(P.solid, X(u, v), Z(u, v), () => base, q * 0.9, u)
  const barrel = (u: number, v: number): void => { cyl(u, 0, v, 0.38, 0.5, 8, WOOD, 0.46, false); cyl(u, 0.5, v, 0.46, 0.5, 8, WOOD, 0.38) }
  const logs = (u: number, v: number, l: number, n: number, turn = false): void => { for (let row = 0; row < n; row++) for (let i = 0; i < n - row; i++) { const o = (i - (n - row - 1) / 2) * 0.72, y = 0.34 + row * 0.62; bar(turn ? at(u + o, y, v - l / 2) : at(u - l / 2, y, v + o), turn ? at(u + o, y, v + l / 2) : at(u + l / 2, y, v + o), 0.29, i % 2 ? '#7d5a3c' : '#92683f') } }
  /** корова или свинья: фигура общая с пастбищем, рисуется отдельной гладкой сеткой */
  const beast = (u: number, v: number, k: number, coat: string, spot: string, turn: number, pig = false): void => { out.herd?.push({ x: X(u, v), y: base, z: Z(u, v), turn: turn - rot, k, pig, coat, spot }) }
  const L2 = L / 2, W2 = W / 2
  /** дом: каменный низ, фахверковый верх */
  const cottage = (u: number, v: number, l: number, w: number, h: number, rise: number, roof: string, along = false, high = 0): number => {
    box(u, -2, v, l + 0.3, 3, w + 0.3, st.stone); box(u, 1, v, l, h - 1, w, st.wall); posts(u, 1, v, l, h - 1, w, 2.1)
    if (high) { box(u, h, v, l + 0.7, high, w + 0.7, st.wall); posts(u, h, v, l + 0.7, high, w + 0.7, 2.1); for (let i = 0; i < Math.round(l / 2.6); i++) window_(u - l / 2 + (l * (i + 0.5)) / Math.round(l / 2.6), h + 0.9, v + w / 2 + 0.4) }
    gable(u, h + high, v, l + (high ? 0.7 : 0), w + (high ? 0.7 : 0), rise, roof, st.wall, along)
    return h + high + rise
  }
  // --- крепости ---
  const stone = st.wall, merlon = (a: [number, number], b: [number, number], y: number): void => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)), turn = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; box(a[0] + (b[0] - a[0]) * f, y, a[1] + (b[1] - a[1]) * f, 1.05, 1.15, 0.6, stone, turn) } }
  /** дикая скала: неровный купол из граней */
  const rock = (u: number, v: number, a: number, h: number, col: string, squash = 1): void => {
    const n = 11, m = 5, g: V[][] = []
    for (let j = 0; j <= m; j++) { const t = j / m, k = Math.pow(1 - t, 0.55) * (1 + 0.12 * Math.sin(j * 2.4 + u)), row: V[] = []; for (let i = 0; i < n; i++) { const e = (i / n) * 6.283, q = a * k * (0.82 + r() * 0.36); row.push(at(u + Math.cos(e) * q, -2 + (h + 2) * Math.min(1, t * (0.92 + r() * 0.16)), v + Math.sin(e) * q * squash)) } g.push(row) }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const i1 = (i + 1) % n; P.solid.quad(g[j][i1], g[j][i], g[j + 1][i], g[j + 1][i1], col, 0.8 + r() * 0.3) }
    const top = at(u, h * 1.03, v); for (let i = 0; i < n; i++) P.solid.tri(g[m][(i + 1) % n], g[m][i], top, col, 1.05)
  }
  const curtain = (a: [number, number], b: [number, number], h: number, t = 2.2): void => { box((a[0] + b[0]) / 2, -3, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]), h + 3, t, stone, Math.atan2(b[1] - a[1], b[0] - a[0])); merlon(a, b, h) }
  const tower = (u: number, v: number, q: number, h: number, spire: string | null, n = 14): void => {
    cyl(u, -3, v, q * 1.16, 5, n, st.stone, q, false); cyl(u, 2, v, q, h - 2, n, stone); cyl(u, h - 1.4, v, q, 1.4, n, stone, q * 1.18, false); cyl(u, h, v, q * 1.18, 1.1, n, stone)
    if (spire) { cone(u, h + 1, v, q * 1.36, q * 2.7, n, spire); box(u, h + 1 + q * 2.6, v, 0.1, 2.6, 0.1, BEAM); box(u + 0.8, h + 2.2 + q * 2.6, v, 1.5, 0.9, 0.05, st.banner) }
    else for (let i = 0; i < n; i += 2) { const a = (i / n) * 6.283; box(u + Math.cos(a) * q * 1.08, h + 1.1, v + Math.sin(a) * q * 1.08, 0.7, 1, 0.9, stone, a) }
    for (let y = 4; y < h - 2; y += 4.5) for (const a of [0.4, 1.57, 2.7, 4.71]) lit(u + Math.cos(a) * q, y, v + Math.sin(a) * q, 0.42, 1.5, 0.42)
  }
  const arch = (u: number, v: number, w: number, h: number): void => { box(u, 0, v, w, h, 0.3, '#2b2320'); for (let i = 0; i < 5; i++) box(u - w / 2 + (w * (i + 0.5)) / 5, 0, v + 0.18, 0.12, h, 0.12, '#5d5650') }

  switch (kind) {
    case 'farm': {
      const top = cottage(-L * 0.16, -W * 0.12, L * 0.62, W * 0.58, 3, 3.6, THATCH)
      door(-L * 0.2, -W * 0.12 + W * 0.29 + 0.2); window_(-L * 0.36, 1.3, -W * 0.12 + W * 0.29 + 0.15); window_(0, 1.3, -W * 0.12 + W * 0.29 + 0.15)
      chimney(L * 0.02, 3.4, -W * 0.2, 4)
      box(L * 0.33, -2, -W * 0.05, L * 0.26, 4.4, W * 0.8, PLANK); posts(L * 0.33, 0, -W * 0.05, L * 0.26, 2.4, W * 0.8, 1.6); gable(L * 0.33, 2.4, -W * 0.05, L * 0.26, W * 0.8, 2.3, THATCH, PLANK, true)
      box(L * 0.33, 0, W * 0.36, 1.9, 2, 0.14, DARK)
      hay(-L * 0.38, W * 0.44, 1.15); hay(-L * 0.24, W * 0.52, 0.85); barrel(L * 0.12, W * 0.24); barrel(L * 0.17, W * 0.3)
      cyl(L * 0.02, -0.4, W * 0.5, 0.75, 1.2, 9, st.stone); for (const d of [-0.7, 0.7]) box(L * 0.02 + d, 0.6, W * 0.5, 0.14, 1.6, 0.14, BEAM); gable(L * 0.02, 2.1, W * 0.5, 1.4, 1.2, 0.6, THATCH, PLANK, false, 0.2)
      fence([[-L2 - 1, -W2], [-L2 - 1, W2 + 3], [-1.5, W2 + 3]]); fence([[2.4, W2 + 3], [L2 + 1.5, W2 + 3], [L2 + 1.5, -W2]])
      return base + top
    }
    case 'barn': {
      const h = 4.6
      box(0, -2, 0, L * 0.94, 2.6, W * 0.9, st.stone); box(0, 0.6, 0, L * 0.92, h - 0.6, W * 0.86, '#9a5a3c'); posts(0, 0.6, 0, L * 0.92, h - 0.6, W * 0.86, 2.6, '#e0d2b4')
      gable(0, h, 0, L * 0.92, W * 0.86, 4.6, '#7b6a55', '#9a5a3c')
      for (const d of [-1, 1]) { box(d * 1.25, 0, W * 0.43 + 0.15, 2.4, 3.4, 0.12, WOOD); bar(at(d * 0.15, 0.1, W * 0.43 + 0.28), at(d * 2.35, 3.3, W * 0.43 + 0.28), 0.1, '#e0d2b4'); bar(at(d * 2.35, 0.1, W * 0.43 + 0.28), at(d * 0.15, 3.3, W * 0.43 + 0.28), 0.1, '#e0d2b4') }
      hay(L * 0.36, W2 + 1.2, 1.5); hay(L * 0.2, W2 + 2, 1); barrel(-L * 0.3, W2 + 0.3)
      return base + h + 4.6
    }
    case 'cowshed': {
      box(0, -2, -W * 0.36, L * 0.96, 4.7, 0.35, st.stone)
      for (const d of [-1, 1]) box(d * L * 0.475, -2, -W * 0.05, 0.35, 4.7, W * 0.66, st.stone)
      box(0, -1.9, -W * 0.05, L * 0.95, 2, W * 0.66, HAY)
      for (let i = 0; i <= 6; i++) { box(-L * 0.47 + (L * 0.94 * i) / 6, 0, W * 0.27, 0.26, 2.7, 0.26, BEAM); if (i < 6) { box(-L * 0.47 + (L * 0.94 * (i + 0.5)) / 6, 0.05, W * 0.24, L * 0.13, 0.7, 0.5, PLANK); if (i % 3 !== 2) beast(-L * 0.47 + (L * 0.94 * (i + 0.5)) / 6, -W * 0.03, 0.95, i % 2 ? '#8c5736' : '#e6dccb', i % 2 ? '#6d4028' : '#4a3a32', 1.57) } }
      gable(0, 2.7, -W * 0.05, L * 0.96, W * 0.66, 2.3, THATCH, PLANK)
      fence([[-L2, W * 0.3], [-L2, W2 + 6], [L2, W2 + 6], [L2, W * 0.3]]); beast(-L * 0.2, W2 + 2, 1, '#e6dccb', '#6d4028', 0.6); beast(L * 0.22, W2 + 3.4, 1, '#8c5736', '#e6dccb', 2.6)
      return base + 5
    }
    case 'pigsty': {
      box(0, -2, -W * 0.22, L * 0.9, 3.7, W * 0.46, PLANK); posts(0, 0, -W * 0.22, L * 0.9, 1.7, W * 0.46, 1.8); gable(0, 1.7, -W * 0.22, L * 0.9, W * 0.46, 1.5, THATCH, PLANK)
      for (const d of [-0.28, 0, 0.28]) box(L * d, 0, W * 0.02, 1, 1.1, 0.12, '#2b2320')
      box(0, -0.5, W * 0.5, L * 0.88, 0.58, W * 0.9, MUD); fence([[-L * 0.45, 0], [-L * 0.45, W * 0.98], [L * 0.45, W * 0.98], [L * 0.45, 0]], 0.8)
      for (let i = 0; i < 6; i++) beast(-L * 0.33 + L * 0.132 * i, W * (0.3 + 0.45 * r()), 0.9 + r() * 0.2, '#e8b6a4', i % 3 ? '#e2a996' : '#6a5048', r() * 6.28, true)
      box(L * 0.2, 0, W * 0.84, 2.2, 0.35, 0.55, WOOD)
      return base + 3.4
    }
    case 'mill': {
      const q = Math.min(L, W) * 0.42, h = 11
      cyl(0, -3, 0, q * 1.12, 4.4, 14, st.stone, q, false); cyl(0, 1.4, 0, q, h - 1.4, 14, st.wall, q * 0.7, false); cyl(0, 4.7, 0, q * 1.45, 0.25, 14, PLANK, q * 1.45)
      for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, b = ((i + 1) / 14) * 6.283, e = q * 1.4; box(Math.cos(a) * e, 4.9, Math.sin(a) * e, 0.13, 0.95, 0.13, WOOD, a); bar(at(Math.cos(a) * e, 5.8, Math.sin(a) * e), at(Math.cos(b) * e, 5.8, Math.sin(b) * e), 0.06, WOOD); if (i % 2) bar(at(Math.cos(a) * q * 1.35, 4.7, Math.sin(a) * q * 1.35), at(Math.cos(a) * q * 0.95, 2.6, Math.sin(a) * q * 0.95), 0.11, BEAM) }
      cyl(0, h, 0, q * 0.8, 0.6, 14, BEAM); cone(0, h + 0.55, 0, q * 0.95, 3.6, 14, THATCH)
      door(0, q * 1.02); window_(0, 6.4, q * 0.88, 0.8, 1); window_(0, 9, q * 0.78, 0.7, 0.8)
      bar(at(0, h + 1.2, 0), at(0, h + 1.2, q * 1.32), 0.24, BEAM); const hub = at(0, h + 1.2, q * 1.36); out.spin?.push({ x: hub[0], y: hub[1], z: hub[2], rot, r: 7.4 })
      for (let i = 0; i < 4; i++) box(q * 1.3 + (i % 2) * 0.8, i > 1 ? 0.45 : 0, q * 0.9 + (i % 2) * 0.3, 0.8, 0.45, 0.5, '#e9dcc0', i)
      return base + h + 4
    }
    case 'watermill': {
      const top = cottage(0, W * 0.08, L * 0.8, W * 0.72, 3.4, 4, st.roof, false, 2.6)
      door(-L * 0.18, W * 0.44 + 0.2); window_(L * 0.14, 1.3, W * 0.44 + 0.15); chimney(L * 0.26, 6, W * 0.1, 3.6)
      // колесо стоит в самой воде: до неё от дома идёт вал под крытой галереей
      let reach = W * 0.28 + 2; while (reach < 20 && ground(X(0, -reach), Z(0, -reach)) > -0.4) reach += 0.5
      const v = -Math.min(reach, 19) - 1, hub = at(0, 2, v), q = -W * 0.28 - v
      out.spin?.push({ x: hub[0], y: hub[1], z: hub[2], rot, r: 3.3, wheel: true })
      bar(at(0, 2, -W * 0.2), at(0, 2, v - 1.5), 0.22, BEAM); for (const e of [-1.35, 1.35]) for (const d of [-1, 1]) bar(at(d * 1.7, -3, v + e), at(0, 2.1, v + e), 0.17, BEAM)
      if (q > 2.6) { const n = Math.ceil(q / 2.2); for (let i = 0; i <= n; i++) for (const d of [-1, 1]) box(d * 1.5, -3, v + 1.4 + ((q - 1.6) * i) / n, 0.24, 6.2, 0.24, BEAM); box(0, 0.9, v + 1.4 + (q - 1.6) / 2, 3.2, 0.16, q - 1.4, PLANK); gable(0, 3.2, v + 1.4 + (q - 1.6) / 2, 3.2, q - 1.4, 1.3, st.roof, PLANK, true, 0.3) }
      for (let i = 0; i < 6; i++) box(L * 0.3 + (i % 3) * 0.75, i > 2 ? 0.5 : 0, W * 0.6, 0.7, 0.5, 0.5, '#e9dcc0', i * 0.7)
      return base + top
    }
    case 'mine': {
      // холм с входом: глыбы за крепью, рельсы, тачки, подъёмник
      for (const [u, v, q, h, e] of [[0, -W * 0.42, L * 0.36, 11, 0.8], [-L * 0.27, -W * 0.36, L * 0.22, 7.5, 0.9], [L * 0.28, -W * 0.38, L * 0.23, 8.5, 0.85], [-L * 0.12, -W * 0.2, L * 0.1, 5, 0.9], [L * 0.13, -W * 0.2, L * 0.1, 5.4, 0.9], [-L * 0.44, -W * 0.18, 2.2, 2.4, 1], [L * 0.46, -W * 0.1, 1.8, 1.9, 1]]) rock(u, v, q, h, r() < 0.5 ? '#8b8478' : '#7c766c', e)
      box(0, -0.5, -W * 0.16, 5, 5, W * 0.12, '#756f65')
      box(0, 0, -W * 0.1, 3.4, 3.2, 0.4, '#17120f'); for (const d of [-1.8, 1.8]) box(d, 0, -W * 0.07, 0.5, 3.4, 0.6, WOOD); box(0, 3.3, -W * 0.07, 4.6, 0.55, 0.7, WOOD); gable(0, 3.8, 0, 4.6, 2.4, 1.1, PLANK, PLANK, true, 0.3)
      for (const d of [-0.5, 0.5]) box(d, 0.02, W * 0.22, 0.12, 0.12, W * 0.64, '#57534e'); for (let i = 0; i < 7; i++) box(0, -0.06, -W * 0.05 + i * W * 0.09, 1.7, 0.12, 0.24, DARK)
      box(0, 0.4, W * 0.3, 1.2, 0.8, 1.7, DARK); cyl(0, 1.1, W * 0.3, 0.55, 0.5, 6, '#9a8f86', 0.2)
      const u = L * 0.33; for (const d of [-1.3, 1.3]) for (const e of [-1.3, 1.3]) bar(at(u + d, -1, W * 0.1 + e), at(u + d * 0.35, 8, W * 0.1 + e * 0.35), 0.17, WOOD); box(u, 7.9, W * 0.1, 1.6, 0.3, 1.6, DARK); bar(at(u, 7.6, W * 0.1), at(u, 0.4, W * 0.1), 0.04, '#2b2320')
      const wheel = at(u, 8.8, W * 0.1); out.spin?.push({ x: wheel[0], y: wheel[1], z: wheel[2], rot, r: 1.1, wheel: true })
      box(-L * 0.36, -1.5, W * 0.22, 4.6, 4, 3.8, PLANK); posts(-L * 0.36, 0, W * 0.22, 4.6, 2.5, 3.8, 1.5); gable(-L * 0.36, 2.5, W * 0.22, 4.6, 3.8, 1.8, st.dark, PLANK); door(-L * 0.36, W * 0.22 + 2)
      for (let i = 0; i < 5; i++) cyl(L * 0.12 + r() * 3, -0.3, W * 0.38 + r() * 2, 0.6 + r() * 0.8, 0.7 + r() * 0.6, 6, i % 2 ? '#94867a' : '#a8794a', 0.2)
      return base + 9.4
    }
    case 'sawmill': {
      for (let i = 0; i <= 4; i++) for (const d of [-1, 1]) box(-L * 0.42 + (L * 0.6 * i) / 4, -1, d * W * 0.3, 0.32, 4.6, 0.32, BEAM)
      gable(-L * 0.12, 3.6, 0, L * 0.62, W * 0.62, 2.6, st.dark, PLANK)
      box(-L * 0.12, 0.7, 0, L * 0.5, 0.25, 1.4, PLANK); for (let i = 0; i < 5; i++) for (const d of [-0.5, 0.5]) box(-L * 0.34 + (L * 0.44 * i) / 4, 0, d, 0.2, 0.75, 0.2, WOOD)
      bar(at(-L * 0.36, 1.25, 0), at(L * 0.12, 1.25, 0), 0.33, '#92683f'); for (const d of [-0.9, 0.9]) box(-L * 0.12, 0, d, 0.24, 3, 0.24, BEAM); box(-L * 0.12, 1, 0, 0.05, 1.9, 0.5, '#c8ccd0')
      logs(L * 0.36, 0, 5, 5, true); logs(L * 0.1, W * 0.5, 6.5, 4); for (let i = 0; i < 7; i++) box(-L * 0.32, i * 0.24, W * 0.5, 4.4, 0.14, 1.7, i % 2 ? '#d6b27c' : '#c9a26a', (r() - 0.5) * 0.05)
      cyl(-L * 0.12, -0.3, W * 0.22, 1.3, 0.9, 8, '#e2c48e', 0.1)
      return base + 6.3
    }
    case 'inn': {
      const top = cottage(-L * 0.1, -W * 0.08, L * 0.68, W * 0.66, 3.3, 4.2, st.roof, false, 2.8), v = W * 0.25 + 0.2
      door(-L * 0.1, v + 0.05, 1.7, 2.4, '#7a3524'); for (const d of [-0.34, -0.22, 0.04, 0.16]) window_(L * d, 1.2, v, 1.1, 1.2); chimney(-L * 0.32, 6, -W * 0.12, 4.4); chimney(L * 0.12, 6, -W * 0.16, 3.8, false)
      for (const d of [-0.14, 0.02]) { gable(L * d - 1, 6.3, W * 0.12, 1.8, 2.2, 1.2, st.roof, st.wall, true, 0.2); window_(L * d - 1, 6.4, W * 0.12 + 1.14, 0.7, 0.8) }
      box(L * 0.37, -2, -W * 0.08, L * 0.24, 4.6, W * 0.56, PLANK); posts(L * 0.37, 0, -W * 0.08, L * 0.24, 2.6, W * 0.56, 1.6); gable(L * 0.37, 2.6, -W * 0.08, L * 0.24, W * 0.56, 2, THATCH, PLANK, true); box(L * 0.37, 0, W * 0.21, 2.2, 2.1, 0.14, '#2b2320')
      box(-L * 0.4, 0, W2 + 1, 0.22, 4.2, 0.22, BEAM); bar(at(-L * 0.4, 4, W2 + 1), at(-L * 0.4 + 1.7, 4, W2 + 1), 0.08, BEAM); box(-L * 0.4 + 1.1, 2.7, W2 + 1, 1.2, 1, 0.1, st.banner)
      for (const d of [-0.2, 0.12]) { box(L * d, 0.72, W2 - 0.2, 2.2, 0.12, 0.9, PLANK); for (const e of [-0.9, 0.9]) { box(L * d + e, 0, W2 - 0.2, 0.14, 0.75, 0.6, WOOD) } for (const e of [-0.8, 0.8]) box(L * d, 0.4, W2 - 0.2 + e, 2, 0.1, 0.3, WOOD) }
      for (let i = 0; i < 4; i++) barrel(L * 0.24 + (i % 2) * 0.95, W * 0.32 + Math.floor(i / 2) * 0.95)
      return base + top
    }
    case 'tannery': {
      const top = cottage(-L * 0.22, -W * 0.14, L * 0.46, W * 0.6, 3.1, 2.9, st.dark); door(-L * 0.22, W * 0.16 + 0.2); chimney(-L * 0.34, 4, -W * 0.16, 3)
      for (let i = 0; i < 6; i++) { const u = L * 0.12 + (i % 3) * 2.7, v = -W * 0.26 + Math.floor(i / 3) * 2.9; cyl(u, -0.6, v, 1.05, 1.25, 12, WOOD); cyl(u, 0.66, v, 0.9, 0.02, 12, ['#7b4a2c', '#a9683a', '#5b3b2a', '#8e8a5a', '#6e2f27', '#b58d52'][i]) }
      for (let i = 0; i < 5; i++) { const u = -L * 0.38 + i * L * 0.19, v = W * 0.46; for (const d of [-1, 1]) box(u + d, 0, v, 0.13, 2.4, 0.13, BEAM); box(u, 2.25, v, 2.2, 0.13, 0.13, BEAM); face(at(u - 0.8, 0.5, v), at(u + 0.75, 0.42, v), at(u + 0.62, 2.2, v), at(u - 0.7, 2.2, v), ['#c89a66', '#a8703f', '#d6b48a', '#8a5a38'][i % 4]) }
      return base + top
    }
    case 'graveyard': {
      const q = (a: [number, number], b: [number, number]): void => box((a[0] + b[0]) / 2, -1.5, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.5, 2.5, 0.5, st.stone, Math.atan2(b[1] - a[1], b[0] - a[0]))
      q([-L2, -W2], [L2, -W2]); q([-L2, -W2], [-L2, W2]); q([L2, -W2], [L2, W2]); q([-L2, W2], [-1.7, W2]); q([1.7, W2], [L2, W2])
      for (const d of [-1.8, 1.8]) box(d, -1, W2, 0.7, 4, 0.7, st.stone); gable(0, 2.9, W2, 4.6, 1.6, 0.9, st.dark, WOOD, false, 0.3)
      box(L * 0.28, -2, -W * 0.26, 4.6, 5.4, 4, st.wall); gable(L * 0.28, 3.4, -W * 0.26, 4.6, 4, 3.2, st.dark, st.wall, true); door(L * 0.28, -W * 0.26 + 2.05, 1.2, 2.2)
      for (let row = 0; row < 5; row++) for (let i = 0; i < 8; i++) { const u = -L * 0.43 + i * (L * 0.86) / 7.4, v = -W * 0.38 + row * W * 0.17; if (r() < 0.2 || Math.abs(u) < 1.3 || (u > L * 0.1 && v < -W * 0.02)) continue; const h = 0.7 + r() * 0.6, col = r() < 0.5 ? '#a5a096' : '#8b877e'; box(u, -0.3, v, 0.75, h + 0.3, 0.2, col, (r() - 0.5) * 0.2); cyl(u, h - 0.02, v, 0.36, 0.2, 7, col, 0.2); box(u, -0.2, v + 0.9, 0.8, 0.32, 1.4, '#6c7a48') }
      return base + 6.6
    }
    case 'quarry': {
      const col = ['#b3a991', '#a39a84', '#c2b8a0']
      for (const [u, v, q, h] of [[-L * 0.3, -W * 0.52, L * 0.24, 11], [L * 0.05, -W * 0.56, L * 0.3, 13.5], [L * 0.36, -W * 0.5, L * 0.2, 10], [-L * 0.5, -W * 0.3, L * 0.1, 6], [L * 0.52, -W * 0.28, L * 0.1, 5.5]]) rock(u, v, q, h, '#a89e88', 0.7)
      for (let i = 0; i < 4; i++) { const h = 2.2 + i * 2.1, v = -W * 0.1 - i * W * 0.11; for (let j = 0; j < 5; j++) box(-L * 0.4 + (L * 0.8 * j) / 4 + (r() - 0.5), -3, v - r(), L * 0.21, h + 3 - (r() < 0.25 ? 1.3 : 0), W * 0.13, col[(i + j) % 3], (r() - 0.5) * 0.1) }
      for (let i = 0; i < 9; i++) { const u = -L * 0.38 + r() * L * 0.76, v = W * 0.12 + r() * W * 0.34; box(u, -0.2, v, 1.5 + r(), 0.9 + r() * 0.5, 1.1, col[i % 3], r() * 3) }
      const u = L * 0.12, v = W * 0.16; for (let i = 0; i < 3; i++) { const a = i * 2.094; bar(at(u + Math.cos(a) * 2, -0.5, v + Math.sin(a) * 2), at(u, 6.4, v), 0.17, WOOD) } bar(at(u - 1.8, 5.2, v), at(u + 4.6, 8.6, v), 0.18, BEAM); bar(at(u + 4.5, 8.4, v), at(u + 4.5, 2.6, v), 0.04, '#2b2320'); box(u + 4.5, 1.6, v, 1.5, 1, 1, col[0])
      box(-L * 0.36, -1, W * 0.36, 4, 3.4, 3.2, PLANK); posts(-L * 0.36, 0, W * 0.36, 4, 2.4, 3.2, 1.4); gable(-L * 0.36, 2.4, W * 0.36, 4, 3.2, 1.5, st.dark, PLANK)
      return base + 9
    }
    case 'smithy': {
      const top = cottage(-L * 0.2, 0, L * 0.5, W * 0.8, 3.2, 3.1, st.dark, true); door(-L * 0.2, W * 0.4 + 0.2); window_(-L * 0.37, 1.3, W * 0.4 + 0.15)
      for (const d of [-1, 1]) for (const u of [0.1, 0.44]) box(L * u, -1, d * W * 0.34, 0.34, 3.9, 0.34, BEAM); gable(L * 0.26, 2.9, 0, L * 0.42, W * 0.76, 1.6, st.dark, PLANK)
      box(L * 0.36, -1, -W * 0.16, 2, 2.1, 1.9, st.stone); lit(L * 0.36, 1.1, -W * 0.1, 1.3, 0.14, 1.2); chimney(L * 0.36, 1.5, -W * 0.28, 5.4)
      cyl(L * 0.2, 0, W * 0.12, 0.42, 0.7, 8, WOOD); box(L * 0.2, 0.7, W * 0.12, 1.1, 0.34, 0.42, '#4a4a4e'); barrel(L * 0.1, W * 0.44); logs(L * 0.34, W * 0.52, 2.6, 3)
      return base + Math.max(top, 7)
    }
    case 'granary': {
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { cyl(a * L * 0.32, -1, b * W * 0.32, 0.3, 1.9, 7, st.stone, 0.22); cyl(a * L * 0.32, 0.9, b * W * 0.32, 0.55, 0.22, 9, st.stone, 0.3) }
      box(0, 1.1, 0, L * 0.86, 3.2, W * 0.86, PLANK); posts(0, 1.1, 0, L * 0.86, 3.2, W * 0.86, 1.5); gable(0, 4.3, 0, L * 0.86, W * 0.86, 3.6, THATCH, PLANK)
      box(0, 1.4, W * 0.43 + 0.12, 1.3, 2, 0.14, DARK); for (let i = 0; i < 4; i++) box(0, 0, W * 0.43 + 0.5 + i * 0.42, 1.4, 1.1 - i * 0.27, 0.42, WOOD)
      for (let i = 0; i < 4; i++) box(L * 0.3 + (i % 2) * 0.7, i > 1 ? 0.45 : 0, W * 0.56, 0.7, 0.45, 0.5, '#e9dcc0', i)
      return base + 7.9
    }
    case 'ring': {
      // круглый замок: кольцевая стена и донжон на насыпи
      const q = Math.min(L, W) * 0.47, n = 12, p = (i: number, k = 1): [number, number] => { const a = 1.571 + ((i + 0.5) / n) * 6.283; return [Math.cos(a) * q * k, Math.sin(a) * q * k] }
      for (let i = 0; i < n; i++) if (i !== n - 1) curtain(p(i), p(i + 1), 8)
      const [a, b] = [p(n - 1), p(0)]; tower(a[0], a[1], 2.7, 12, st.dark); tower(b[0], b[1], 2.7, 12, st.dark); curtain(a, b, 9.5, 3); arch(0, (a[1] + b[1]) / 2 + 1.6, 3.2, 5)
      for (const i of [2, 5, 8]) tower(...p(i), 3.1, 12.5, i === 5 ? null : st.dark)
      cyl(0, -2, -q * 0.1, q * 0.5, 5.4, 18, '#8c9a5a', q * 0.36); tower(0, -q * 0.1, q * 0.27, 21, st.dark, 18)
      box(-q * 0.55, -1, q * 0.2, q * 0.34, 6, q * 0.6, stone, 0.25); gable(-q * 0.55, 5, q * 0.2, q * 0.34, q * 0.6, 3, st.roof, stone, true); box(q * 0.55, -1, q * 0.15, q * 0.3, 5, q * 0.5, st.wall); gable(q * 0.55, 4, q * 0.15, q * 0.3, q * 0.5, 2.6, st.roof, st.wall, true)
      return base + 30
    }
    case 'burg': {
      // горный бург: дворец углом, высокие тонкие башни разного роста, фахверковые галереи
      const l = L2 * 0.92, w = W2 * 0.9
      curtain([-l, w], [-3.4, w], 7.5); curtain([3.4, w], [l, w], 7.5); curtain([-l, w], [-l, -w], 8.5); curtain([l, w], [l, -w], 7.5); curtain([-l, -w], [l, -w], 8.5)
      box(0, -3, w, 7, 14, 5, stone); arch(0, w + 2.6, 3.4, 5); box(0, 11, w, 7.8, 2.6, 5.8, st.wall); posts(0, 11, w, 7.8, 2.6, 5.8, 1.7); gable(0, 13.6, w, 7.8, 5.8, 5, st.dark, st.wall)
      box(-l * 0.42, -3, -w * 0.55, l * 1, 15, w * 0.68, stone); box(-l * 0.42, 12, -w * 0.55, l * 1.05, 3, w * 0.74, st.wall); posts(-l * 0.42, 12, -w * 0.55, l * 1.05, 3, w * 0.74, 2.2); gable(-l * 0.42, 15, -w * 0.55, l * 1.05, w * 0.74, 8, st.roof, st.wall)
      for (let y = 0; y < 3; y++) for (let i = 0; i < 6; i++) window_(-l * 0.85 + (i * l) / 5.8, 2.6 + y * 4.2 - (y === 2 ? 0 : 0), -w * 0.2 + 0.1, 0.9, 1.7)
      box(l * 0.62, -3, -w * 0.25, l * 0.42, 13, w * 1, stone); gable(l * 0.62, 10, -w * 0.25, l * 0.42, w * 1, 6, st.roof, stone, true)
      tower(l * 0.2, -w * 0.72, 3.6, 29, st.dark); tower(-l, -w, 3.1, 19, st.dark); tower(l, -w, 2.6, 16, st.dark); tower(-l, w, 2.4, 12, st.dark); tower(l, w, 3, 14, null); tower(-l * 0.02, -w * 0.16, 1.7, 21, st.dark)
      return base + 40
    }
    case 'rampart': {
      // бастионная крепость: низкие наклонные стены звездой, валы, казармы
      const q = Math.min(L, W) * 0.5, pts: [number, number][] = []
      for (let i = 0; i < 5; i++) { const a = 1.571 + ((i + 0.5) / 5) * 6.283; for (const [d, k] of [[-0.3, 0.7], [-0.17, 0.82], [0, 1.06], [0.17, 0.82], [0.3, 0.7]]) pts.push([Math.cos(a + d) * q * k, Math.sin(a + d) * q * k]) }
      const h = 6; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], k = 1.1, foot = (p: [number, number]): V => at(p[0] * k, -3, p[1] * k), top = (p: [number, number], y = h): V => at(p[0], y, p[1]), back = (p: [number, number], y = h): V => at(p[0] * 0.9, y, p[1] * 0.9); face(foot(a), foot(b), top(b), top(a), stone); face(top(a, h + 1.2), top(b, h + 1.2), top(b), top(a), stone); face(top(a, h + 1.2), top(b, h + 1.2), at(b[0] * 0.96, h + 1.2, b[1] * 0.96), at(a[0] * 0.96, h + 1.2, a[1] * 0.96), '#b9ae98'); face(back(a, h), back(b, h), top(b), top(a), '#7f8f52'); face(back(a, h), back(b, h), at(b[0] * 0.72, 0, b[1] * 0.72), at(a[0] * 0.72, 0, a[1] * 0.72), '#74864a') })
      box(0, -1, q * 0.72, 6, 9.4, 4, stone); arch(0, q * 0.72 + 2.6, 3, 4.4); gable(0, 8.4, q * 0.72, 6, 4, 3, st.dark, stone)
      box(0, -1, -q * 0.28, q * 0.8, 8.5, q * 0.24, st.wall); gable(0, 7.5, -q * 0.28, q * 0.8, q * 0.24, 4, st.roof, st.wall); for (let y = 0; y < 2; y++) for (let i = 0; i < 7; i++) window_(-q * 0.34 + (i * q * 0.68) / 6, 1.4 + y * 3.2, -q * 0.16 + 0.1, 0.9, 1.4)
      for (const d of [-1, 1]) { box(d * q * 0.44, -1, q * 0.1, q * 0.16, 6, q * 0.42, st.wall); gable(d * q * 0.44, 5, q * 0.1, q * 0.16, q * 0.42, 2.6, st.roof, st.wall, true) }
      box(0, 7, -q * 0.28, 3.6, 9, 3.6, stone); cone(0, 16, -q * 0.28, 3, 5.5, 4, st.dark)
      for (let i = 0; i < 5; i++) { const a = 1.571 + ((i + 0.5) / 5) * 6.283; bar(at(Math.cos(a) * q * 0.8, h + 0.9, Math.sin(a) * q * 0.8), at(Math.cos(a) * q * 1.02, h + 1.5, Math.sin(a) * q * 1.02), 0.24, '#3c3a38'); box(Math.cos(a) * q * 0.82, h, Math.sin(a) * q * 0.82, 1.4, 0.8, 1, DARK, a) }
      return base + 22
    }
    case 'spire': {
      // сказочный замок: уступы вверх и лес шпилей
      const q = Math.min(L, W) * 0.5
      const tier = (k: number, y: number, h: number, n: number): void => { const p = (i: number): [number, number] => { const a = 1.571 + ((i + 0.5) / n) * 6.283; return [Math.cos(a) * q * k, Math.sin(a) * q * k] }; cyl(0, y - 3, 0, q * k * 0.98, h + 3, n * 2, stone); for (let i = 0; i < n; i++) { const [u, v] = p(i); tower(u, v, q * 0.085 * (1 + k * 0.5), y + h + 5 + (i % 2) * 3, st.dark, 12) } }
      tier(0.94, 0, 7, 7); tier(0.62, 7, 8, 6); tier(0.34, 15, 9, 5); tower(0, 0, q * 0.17, 40, st.dark, 16)
      box(0, -2, q * 0.93, 6.4, 13, 4.6, stone); arch(0, q * 0.93 + 2.4, 3.2, 5.4); gable(0, 11, q * 0.93, 6.4, 4.6, 5, st.dark, stone, true)
      for (const [k, y, n] of [[0.62, 9, 14], [0.34, 17, 9]]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; lit(Math.cos(a) * q * k, y, Math.sin(a) * q * k, 0.7, 2.6, 0.7) }
      return base + 52
    }
  }
}
