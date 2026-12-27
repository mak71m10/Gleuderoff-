import { buildVariant, VARIANTS } from './wonders2'
import type { Bucket } from '../city3d'
import { willowGirth, willowLimbs } from './willow'
import type { MonOut, MonStyle } from '../city3dMonuments'

/** Чудо города: одна огромная постройка в середине, по которой город узнают издали. Размеры — в долях основания, поэтому в городке она меньше, чем в столице */
interface Parts { solid: Bucket; roof: Bucket; glow: Bucket }
type V = [number, number, number]
export const WONDERS = ['worldtree', 'skytower', 'greatdome', 'ziggurat', 'pagoda', 'kinghall', 'starspire', 'meadhall', 'clockwork', ...VARIANTS] as const
export type WonderKind = (typeof WONDERS)[number]
export const isWonder = (k: string): k is WonderKind => (WONDERS as readonly string[]).includes(k)
export interface WonderOut { /** исполинские деревья */ giants: { x: number; z: number; y: number; h: number }[]; trees: { x: number; z: number; y: number; h: number; t: number }[]; bushes: { x: number; z: number; y: number; s: number }[] }

const GOLD = '#c9a24a', GLASS = '#27343d', IRON = '#2b2a2a', COPPER = '#5f9a86', BRASS = '#b08a45', WATER = '#5f9cb8', PLANK = ['#a97e4f', '#9b7145', '#b58a59', '#8f683f']
const BASE: Record<WonderKind, number> = { worldtree: 46, skytower: 40, greatdome: 56, ziggurat: 64, pagoda: 40, kinghall: 60, starspire: 36, meadhall: 58, clockwork: 32,
  throneportico: 60, basaltkeep: 54, bellloggia: 40, beaconabbey: 40, compasslight: 40, sevenarches: 64, brazierchurch: 56, shieldhall: 58, timbercrown: 58, astraldome: 36, claylantern: 40, vaultclock: 32 }

export function buildWonder(kind: WonderKind, P: Parts, x: number, z: number, rot: number, L: number, _W: number, base: number, st: MonStyle, out: MonOut, more: WonderOut): number {
  const m = L / BASE[kind], c = Math.cos(rot), s = Math.sin(rot), F = Math.PI / 2, TAU = Math.PI * 2
  /** u — вдоль фасада, v — вперёд, y — вверх; всё в метрах полного размера */
  const at = (u: number, v: number, y: number): V => [x + (u * c - v * s) * m, base + y * m, z + (u * s + v * c) * m]
  const box = (u: number, v: number, y: number, su: number, sy: number, sv: number, col: string, turn = 0, B: Bucket = P.solid): void => { const p = at(u, v, y); B.box(p[0], p[1], p[2], su * m, sy * m, sv * m, col, rot + turn) }
  const glow = (u: number, v: number, y: number, su: number, sy: number, sv: number, turn = 0): void => box(u, v, y, su, sy, sv, '#ffffff', turn, P.glow)
  /** Призма или усечённый конус; у многоугольника одна грань всегда смотрит вперёд */
  const poly = (u: number, v: number, y: number, r: number, h: number, n: number, col: string, r2 = r, cap = true, B: Bucket = P.solid, turn = 0): void => { const p = at(u, v, y); B.cyl(p[0], p[1], p[2], r * m, h * m, n, col, r2 * m, cap, rot + F - Math.PI / n + turn) }
  /** Точка на стене: направление a, удаление d, сдвиг вдоль стены o */
  const on = (a: number, d: number, o: number, y: number, u0 = 0, v0 = 0): V => at(u0 + Math.cos(a) * d - Math.sin(a) * o, v0 + Math.sin(a) * d + Math.cos(a) * o, y)
  const wbox = (a: number, d: number, o: number, y: number, w: number, h: number, t: number, col: string, u0 = 0, v0 = 0, B: Bucket = P.solid): void => { const p = on(a, d, o, y, u0, v0); B.box(p[0], p[1], p[2], w * m, h * m, t * m, col, rot + a - F) }
  const beam = (A: V, B: V, t: number, col: string): void => {
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1
    let a = [-d[2] / l, 0, d[0] / l]; const q = Math.hypot(a[0], a[2]); a = q < 0.05 ? [1, 0, 0] : [a[0] / q, 0, a[2] / q]
    const b = [(d[1] * a[2]) / l, (d[2] * a[0] - d[0] * a[2]) / l, (-d[1] * a[0]) / l], w = (t * m) / 2, C = (o: V, i: number, j: number): V => [o[0] + (a[0] * i + b[0] * j) * w, o[1] + (a[1] * i + b[1] * j) * w, o[2] + (a[2] * i + b[2] * j) * w]
    const K = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    K.forEach(([i, j], n) => { const [e, f] = K[(n + 1) % 4]; P.solid.quad(C(A, i, j), C(A, e, f), C(B, e, f), C(B, i, j), col) })
    for (const o of [A, B]) P.solid.quad(C(o, -1, -1), C(o, 1, -1), C(o, 1, 1), C(o, -1, 1), col)
  }
  /** Стрельчатое или круглое окно с каменным ободом, лежит на стене */
  const lancet = (a: number, d: number, o: number, y: number, w: number, h: number, pointed = true, lit = false, rim = st.pillar, u0 = 0, v0 = 0): void => {
    const top: [number, number][] = pointed ? [[-w / 2, h * 0.68], [-w * 0.33, h * 0.86], [0, h], [w * 0.33, h * 0.86], [w / 2, h * 0.68]] : Array.from({ length: 7 }, (_, i) => { const t = Math.PI - (Math.PI * i) / 6; return [Math.cos(t) * w / 2, h - w / 2 + Math.sin(t) * w / 2] })
    const B = lit ? P.glow : P.solid, col = lit ? '#ffffff' : GLASS, q = (e: [number, number], k = 0.05): V => on(a, d + k, o + e[0], y + e[1], u0, v0)
    for (let i = 0; i + 1 < top.length; i++) { B.quad(q([top[i][0], 0]), q([top[i + 1][0], 0]), q(top[i + 1]), q(top[i]), col); beam(q(top[i], 0.12), q(top[i + 1], 0.12), w * 0.13, rim) }
    for (const e of [-1, 1]) beam(q([e * w / 2, 0], 0.12), q([e * w / 2, top[0][1]], 0.12), w * 0.13, rim)
    beam(q([0, 0], 0.08), q([0, h * 0.95], 0.08), w * 0.06, rim); wbox(a, d + 0.15, o, y - w * 0.12, w * 1.25, w * 0.12, 0.5, rim, u0, v0)
  }
  const spire = (u: number, v: number, y: number, r: number, h: number, n: number, col = st.dark, flag = false): void => { poly(u, v, y - r * 0.05, r * 1.16, h * 0.16, n, col, r * 0.72, false, P.roof); poly(u, v, y - r * 0.05 + h * 0.16, r * 0.72, h * 0.84, n, col, 0, false, P.roof); poly(u, v, y + h * 0.93, r * 0.1, r * 0.2, 6, GOLD); poly(u, v, y + h * 0.93, r * 0.035, h * 0.16, 5, GOLD); if (flag) box(u + r * 0.5, v, y + h * 1.02, r, r * 0.5, 0.08, st.banner) }
  const dome = (u: number, v: number, y: number, r: number, n: number, col: string, tall = 1, ribs = 0): void => { for (let i = 0; i < 8; i++) { const a = (i / 8) * 1.5, b = ((i + 1) / 8) * 1.5; poly(u, v, y + Math.sin(a) * r * tall, Math.cos(a) * r, (Math.sin(b) - Math.sin(a)) * r * tall, n, col, Math.cos(b) * r, i === 7, P.roof) } for (let k = 0; k < ribs; k++) { const g = (k / ribs) * TAU; for (let i = 0; i < 6; i++) { const a = (i / 6) * 1.48, b = ((i + 1) / 6) * 1.48; beam(on(g, Math.cos(a) * r * 1.01, 0, y + Math.sin(a) * r * tall * 1.01, u, v), on(g, Math.cos(b) * r * 1.01, 0, y + Math.sin(b) * r * tall * 1.01, u, v), r * 0.05, GOLD) } } }
  /** Балюстрада по многоугольнику или квадрату */
  const rail = (n: number, ap: number, y: number, h = 1.3, u0 = 0, v0 = 0, col = st.pillar): void => { const w = 2 * ap * Math.tan(Math.PI / n); for (let i = 0; i < n; i++) { const a = F + (i / n) * TAU, k = Math.max(3, Math.round(w / 1.5)); wbox(a, ap, 0, y + h * 0.82, w, h * 0.18, 0.45, col, u0, v0); wbox(a, ap, 0, y, w, h * 0.14, 0.45, col, u0, v0); for (let j = 0; j <= k; j++) wbox(a, ap, -w / 2 + (w * j) / k, y, j % k ? 0.26 : 0.6, h * (j % k ? 0.9 : 1.2), j % k ? 0.26 : 0.6, col, u0, v0) } }
  /** Широкая лестница: спускается вперёд от стены */
  const stairs = (v0: number, y: number, w: number, run: number, a = F): void => { const n = Math.max(3, Math.round(y / 0.32)); for (let i = 0; i < n; i++) wbox(a, v0 + (run * (i + 0.5)) / n, 0, -1.5, w, y - (y * i) / n + 1.5 - 0.02, run / n + 0.02, i % 2 ? st.stone : st.pillar); for (const e of [-1, 1]) { beam(on(a, v0, e * (w / 2 + 0.4), y + 0.4), on(a, v0 + run, e * (w / 2 + 0.4), 0.5), 0.9, st.stone); wbox(a, v0 + run + 0.4, e * (w / 2 + 0.4), -1, 1.5, 3, 1.5, st.stone); poly(...((): [number, number] => { const q = v0 + run + 0.4; return [Math.cos(a) * q - Math.sin(a) * e * (w / 2 + 0.4), Math.sin(a) * q + Math.cos(a) * e * (w / 2 + 0.4)] })(), 2, 0.5, 0.7, 8, GOLD, 0.8) } }
  const lantern = (u: number, v: number, y: number, k = 1): void => { box(u, v, y, 0.5 * k, 0.12 * k, 0.5 * k, IRON); glow(u, v, y + 0.12 * k, 0.36 * k, 0.5 * k, 0.36 * k); poly(u, v, y + 0.62 * k, 0.42 * k, 0.32 * k, 4, IRON, 0.04) }
  const banner = (a: number, d: number, o: number, y: number, w: number, h: number): void => { wbox(a, d + 0.25, o, y - h, w, h, 0.08, st.banner); wbox(a, d + 0.3, o, y - h, w * 0.16, h, 0.08, GOLD); wbox(a, d + 0.28, o, y, w * 1.25, 0.25, 0.25, GOLD) }

  switch (kind) {
    case 'worldtree': {
      // терраса с корнями, лестница вокруг ствола, помост с беседкой у развилки, фонари; сам ствол и крона — в greenery
      poly(0, 0, -2, 22, 2.7, 16, st.stone); poly(0, 0, 0.7, 21.2, 0.25, 16, st.pillar); poly(0, 0, 0.95, 16.5, 0.75, 16, st.stone); poly(0, 0, 1.7, 15.8, 0.12, 16, '#6f8a46')
      const H = 92; more.giants.push({ x, z, y: base + 1.6 * m, h: H * m })
      for (let i = 0; i < 16; i++) { const a = F + ((i + 0.5) / 16) * TAU; if (i === 15 || i === 0) continue; wbox(a, 20.8, 0, 0.9, 0.9, 1.5, 0.9, st.pillar); if (i % 2) { const u = Math.cos(a) * 20.8, v = Math.sin(a) * 20.8; lantern(u, v, 2.4, 1.3) } else beam(on(a, 20.8, 0, 2.1), on(F + ((i + 1.5) / 16) * TAU, 20.8, 0, 2.1), 0.22, st.timber) }
      stairs(21, 0.95, 7, 3)
      // лестница обвивает ствол до помоста под самой развилкой
      const N = 34, y0 = 1.8, y1 = 19, step = 1.1, girth = (y: number, a: number): number => { let g = 0; for (let e = -2; e < 3; e++) g = Math.max(g, willowGirth((y - 1.6) / H, a + rot + e * 0.09)); return g * H + 1.75 }
      for (let i = 0; i < N; i++) {
        const k = i / N, a = F - 0.35 + k * TAU * step, y = y0 + (y1 - y0) * k, r = girth(y, a)
        wbox(a, r, 0, y, 1.9, 0.22, 2.6, PLANK[i % 4]); beam(on(a, r - 3, 0, y - 2.1), on(a, r + 0.9, 0, y), 0.24, st.timber)
        // две тетивы под ступенями, внизу столбы до земли
        if (i + 1 < N) { const k3 = (i + 1) / N, y3 = y0 + (y1 - y0) * k3, c = F - 0.35 + k3 * TAU * step, r3 = girth(y3, c); for (const o of [-0.7, 0.7]) beam(on(a, r + o, 0, y - 0.12), on(c, r3 + o, 0, y3 - 0.12), 0.26, st.timber) }
        if (i % 3 === 1 && y < 9) for (const o of [-0.7, 0.7]) beam(on(a, r + o, 0, 1.2), on(a, r + o, 0, y - 0.1), 0.3, st.timber)
        if (i % 2 === 0) wbox(a, r + 1.15, 0, y + 0.2, 0.16, 1.15, 0.16, st.timber)
        if (i % 2 === 0 && i + 2 < N) { const k2 = (i + 2) / N, yy = y0 + (y1 - y0) * k2, b = F - 0.35 + k2 * TAU * step; beam(on(a, r + 1.15, 0, y + 1.3), on(b, girth(yy, b) + 1.15, 0, yy + 1.3), 0.14, st.timber) }
        if (i % 8 === 4) lantern(Math.cos(a) * (r + 1.15), Math.sin(a) * (r + 1.15), y + 1.35)
      }
      poly(0, 0, y1 - 0.4, 9.4, 0.5, 14, PLANK[1]); poly(0, 0, y1 - 3, 5, 2.6, 14, st.timber, 9, false); rail(14, 8.9, y1 + 0.1, 1.2, 0, 0, st.timber)
      for (let i = 0; i < 4; i++) { const a = F + 0.9 + (i / 4) * TAU, u = Math.cos(a) * 7.1, v = Math.sin(a) * 7.1; poly(u, v, y1 + 0.1, 1.5, 2.6, 8, st.wall); lancet(a, 1.4, 0, y1 + 0.6, 0.9, 1.7, true, true, st.timber, u, v); spire(u, v, y1 + 2.7, 1.8, 3.2, 8, st.roof) }
      // фонари на длинных нитях под каждой из двенадцати ветвей
      willowLimbs().forEach((B, i) => { for (const t of B.upper ? [0.6] : [0.5, 0.78]) { const q = B.at(t), h = H * m, p: V = [x + q[0] * h, base + 1.6 * m + q[1] * h, z + q[2] * h], d = (5 + ((i * 7) % 5) * 1.6 + t * 4) * m, e: V = [p[0], p[1] - d, p[2]]; beam(p, e, 0.07, IRON); P.solid.cyl(e[0], e[1] - 0.1 * m, e[2], 0.5 * m, 0.4 * m, 6, IRON, 0.05 * m); P.glow.cyl(e[0], e[1] - 0.9 * m, e[2], 0.3 * m, 0.8 * m, 6, '#ffffff', 0.42 * m) } })
      return base + (H + 1) * m
    }

    case 'skytower': {
      // восьмигранная башня в пять ярусов с контрфорсами, угловыми башенками и открытым фонарём наверху
      poly(0, 0, -2.5, 21, 3.7, 8, st.stone); poly(0, 0, 1.2, 19.6, 1.2, 8, st.pillar)
      const tiers = [[13.6, 2.4, 27], [11, 29.4, 24], [8.6, 53.4, 21]] as const, ca = Math.cos(Math.PI / 8)
      tiers.forEach(([r, y, h], t) => {
        poly(0, 0, y, r, h, 8, st.wall, r * 0.95); poly(0, 0, y, r * 1.05, 1.2, 8, st.stone); poly(0, 0, y + h * 0.48, r * 1.02, 0.5, 8, st.stone)
        poly(0, 0, y + h - 1.6, r * 0.98, 1.6, 8, st.stone, r * 1.16, false); poly(0, 0, y + h, r * 1.16, 0.5, 8, st.pillar); rail(8, r * 1.16 * ca - 0.35, y + h + 0.5, 1.5)
        for (let i = 0; i < 8; i++) {
          const a = F + (i / 8) * TAU, ap = r * ca
          if (t || i) lancet(a, ap * 0.985, 0, y + 2.6, r * 0.32, h * 0.4, true, i % 3 === 1); for (const o of [-0.17, 0.17]) lancet(a, ap * 0.965, o * r, y + h * 0.54, r * 0.2, h * 0.33, true, (i + t) % 4 === 0)
          if (i % 2 === 0 && t < 2) banner(a, ap * (t ? 1 : 1.02), 0, y + h - 2, r * 0.26, h * 0.3)
          // контрфорс на ребре: три уступа и пинакль
          const e = a + Math.PI / 8
          for (let k = 0; k < 3; k++) wbox(e, r + 1.3 - k * 0.55, 0, y - (t ? 0 : 1.5) + (h * 0.8 * k) / 3, 1.6 - k * 0.2, h * 0.27 + (t ? 0 : 1.5), 3 - k * 0.8, st.stone)
          const pu = Math.cos(e) * (r + 0.9), pv = Math.sin(e) * (r + 0.9); poly(pu, pv, y + h * 0.8, 0.8, 1.5, 4, st.pillar); spire(pu, pv, y + h * 0.8 + 1.5, 0.95, 4.4, 4)
        }
      })
      // угловые башенки на две трети высоты, связаны арками
      for (let i = 0; i < 4; i++) { const e = F + Math.PI / 4 + (i / 4) * TAU, u = Math.cos(e) * 16.4, v = Math.sin(e) * 16.4; poly(u, v, -1, 3.5, 41, 8, st.wall, 3.1); for (const y of [14, 27, 39]) poly(u, v, y, 3.7, 0.6, 8, st.stone); poly(u, v, 38.4, 3.1, 1.6, 8, st.stone, 4, false); poly(u, v, 40, 4, 0.4, 8, st.pillar); rail(8, 3.4, 40.4, 1.1, u, v); poly(u, v, 40.4, 2.6, 4.6, 8, st.wall); spire(u, v, 45, 3, 13, 8, st.roof, true); for (const y of [6, 18, 31]) lancet(e, 3.2, 0, y, 1.1, 4, true, y === 18, st.pillar, u, v); for (const y of [22, 34]) beam(on(e, 13.6, 0, y), on(e, 10.6, 0, y + 5), 1.1, st.stone) }
      // фонарь: восемь столбов вокруг огня
      poly(0, 0, 74.4, 6.4, 1.6, 8, st.stone); for (let i = 0; i < 8; i++) { const e = F + ((i + 0.5) / 8) * TAU, u = Math.cos(e) * 5.6, v = Math.sin(e) * 5.6; poly(u, v, 76, 0.65, 8, 6, st.pillar); beam(on(e, 5.6, 0, 83), on(e + TAU / 16, 5.2, 0, 85), 0.6, st.pillar); beam(on(e, 5.6, 0, 83), on(e - TAU / 16, 5.2, 0, 85), 0.6, st.pillar) }
      { const p = at(0, 0, 76.4); P.glow.cyl(p[0], p[1], p[2], 1.8 * m, 3.4 * m, 10, '#ffffff', 0.5 * m); out.beacon.push([p[0], p[1] + 2 * m, p[2]]) }
      poly(0, 0, 76, 2.3, 0.6, 8, BRASS); poly(0, 0, 84, 6.6, 1.2, 8, st.stone); spire(0, 0, 85.2, 6.4, 34, 8, st.roof)
      for (let i = 0; i < 8; i++) { const e = F + ((i + 0.5) / 8) * TAU; spire(Math.cos(e) * 6.2, Math.sin(e) * 6.2, 85.2, 0.7, 5, 4) }
      // портал
      const ap = 13.6 * ca; wbox(F, ap + 1.2, 0, 0, 10, 14, 3.4, st.stone); wbox(F, ap + 2.6, 0, 2.4, 5.4, 9.5, 0.6, '#1d1714'); lancet(F, ap + 2.85, 0, 2.4, 5.6, 10.5, true, false, st.pillar)
      for (const e of [-1, 1]) { wbox(F, ap + 3.1, e * 1.3, 2.4, 2.4, 6.6, 0.25, PLANK[3]); poly(e * 5, ap + 2.4, 0, 0.9, 15, 8, st.pillar); spire(e * 5, ap + 2.4, 15, 1.1, 6, 8) }
      { const A = at(-5.4, ap + 3, 14), B2 = at(5.4, ap + 3, 14), T = at(0, ap + 3, 20), A2 = at(-5.4, ap - 0.6, 14), B3 = at(5.4, ap - 0.6, 14), T2 = at(0, ap - 0.6, 20); P.solid.tri(A, B2, T, st.stone); P.roof.quad(A, T, T2, A2, st.roof); P.roof.quad(B2, T, T2, B3, st.roof) }
      stairs(19.6 * ca, 2.4, 9, 5)
      return base + 124 * m
    }

    case 'greatdome': {
      // квадратное тело с четырьмя апсидами, барабан с колоннадой, ребристый купол, четыре башни
      const H = 17, col = COPPER
      box(0, 0, -2.5, 54, 3.9, 44, st.stone); box(0, 0, 1.4, 50, 0.6, 40, st.pillar); box(0, 0, 2, 34, H, 34, st.wall)
      for (const y of [2, 9.6, H + 1.2]) box(0, 0, y, 35.2, 0.9, 35.2, st.stone); rail(4, 17.2, H + 2.1, 1.4)
      for (const a of [0, Math.PI, -F]) { const u = Math.cos(a) * 17, v = Math.sin(a) * 17; poly(u, v, 2, 8.4, 12, 18, st.wall); poly(u, v, 13.4, 9, 0.8, 18, st.stone); dome(u, v, 14.2, 8.6, 18, st.roof, 0.62); for (const o of [-0.75, 0, 0.75]) lancet(a + o, 8.32, 0, 4.4, 1.9, 6.6, false, o === 0, st.pillar, u, v) }
      for (const a of [0, F, Math.PI, -F]) for (const o of [-13, 13]) { lancet(a, 17, o, 4, 2.4, 5, false, o > 0); lancet(a, 17, o, 11.4, 2, 4, false) }
      // портик
      for (let i = 0; i < 6; i++) { const u = -11 + i * 4.4; poly(u, 22, 2, 1, 0.8, 10, st.stone); poly(u, 22, 2.8, 0.82, 9.6, 12, st.pillar, 0.7); poly(u, 22, 12.4, 0.75, 0.9, 8, st.pillar, 1.2) }
      box(0, 19.6, 13.3, 26, 1.6, 7, st.pillar); { const A = at(-13, 23.1, 14.9), B2 = at(13, 23.1, 14.9), T = at(0, 23.1, 20), A2 = at(-13, 16.6, 14.9), B3 = at(13, 16.6, 14.9), T2 = at(0, 16.6, 20); P.solid.tri(A, B2, T, st.pillar); P.roof.quad(A, T, T2, A2, st.roof); P.roof.quad(B2, T, T2, B3, st.roof) }
      lancet(F, 17.05, 0, 2, 5, 9.4, false); for (const e of [-1, 1]) { wbox(F, 17.3, e * 1.2, 2, 2.2, 6.4, 0.2, PLANK[3]); lancet(F, 17, e * 6.6, 3, 2.2, 7, false, true) }
      // барабан
      poly(0, 0, H + 2, 16, 2.4, 8, st.stone); poly(0, 0, H + 4.4, 13.4, 11, 24, st.wall)
      for (let i = 0; i < 16; i++) { const a = F + (i / 16) * TAU; lancet(a, 13.3, 0, H + 6.2, 2, 6.8, false, i % 2 === 0); const e = a + TAU / 32; poly(Math.cos(e) * 14.6, Math.sin(e) * 14.6, H + 4.4, 0.55, 9.4, 8, st.pillar) }
      poly(0, 0, H + 13.8, 15.4, 0.9, 24, st.pillar); poly(0, 0, H + 14.7, 14, 1.4, 24, st.stone)
      dome(0, 0, H + 16, 13.6, 32, col, 1.08, 16)
      poly(0, 0, H + 30, 2.7, 0.8, 12, st.pillar); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; poly(Math.cos(a) * 2, Math.sin(a) * 2, H + 30.8, 0.26, 4, 6, st.pillar) }
      glow(0, 0, H + 31, 1.6, 2.8, 1.6); poly(0, 0, H + 34.8, 2.6, 0.5, 12, st.pillar); dome(0, 0, H + 35.3, 2.4, 14, col, 1.2); poly(0, 0, H + 38, 0.7, 1.2, 8, GOLD); poly(0, 0, H + 39, 0.12, 3.6, 5, GOLD)
      // башни
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const u = a * 19.5, v = b * 15.5; poly(u, v, -1, 3.6, 31, 8, st.wall, 3.3); for (const y of [9.6, 18, 27]) poly(u, v, y, 3.9, 0.7, 8, st.stone); poly(u, v, 30, 4.2, 0.6, 8, st.pillar); for (let i = 0; i < 8; i++) { const e = (i / 8) * TAU; poly(u + Math.cos(e) * 2.8, v + Math.sin(e) * 2.8, 30.6, 0.36, 5, 6, st.pillar) } poly(u, v, 31, 0.9, 1.6, 8, BRASS, 0.5); poly(u, v, 35.6, 3.8, 0.6, 8, st.pillar); dome(u, v, 36.2, 3.3, 14, col, 1.15); poly(u, v, 40, 0.1, 2.6, 5, GOLD); for (const y of [4, 12, 20.4]) lancet(b > 0 ? F : -F, 3.3, 0, y, 1.2, 4, false, y === 12, st.pillar, u, v) }
      stairs(22, 2, 22, 5)
      return base + (H + 43) * m
    }

    case 'ziggurat': {
      // пять террас с наклонными стенами, на каждой сад, посередине лестница, по бокам вода падает с террасы на террасу
      const S = [62, 50, 38, 27, 17], h = 7.4
      const leaf = (u: number, v: number, y: number, t: 'tree' | 'bush', k = 1): void => { const p = at(u, v, y); if (t === 'tree') more.trees.push({ x: p[0], z: p[2], y: p[1], h: 5.4 * k * Math.max(0.7, m), t: 0 }); else more.bushes.push({ x: p[0], z: p[2], y: p[1], s: 1.5 * k * Math.max(0.6, m) }) }
      S.forEach((w, i) => {
        const y = i * h, r = (w / 2) * Math.SQRT2
        poly(0, 0, y - (i ? 0 : 2.5), r + 0.9, h + (i ? 0 : 2.5), 4, st.wall, r); box(0, 0, y + h - 0.7, w + 0.8, 0.7, w + 0.8, st.stone); box(0, 0, y + h, w - 0.4, 0.08, w - 0.4, st.pillar)
        for (const a of [0, F, Math.PI, -F]) {
          for (const e of [-1, 1]) wbox(a, w / 2 - 0.1, e * (w / 4 + 2), y + h, w / 2 - 4.6, 1.1, 0.7, st.wall)
          // ниши с арками и полоса изразцов
          const n = Math.max(1, Math.floor((w / 2 - 6) / 5)); for (let j = 0; j < n; j++) for (const e of [-1, 1]) { const o = e * (6.4 + j * 5); if (Math.abs(o) < w / 2 - 1.6) lancet(a, w / 2 + 0.5, o, y + 0.9, 2.3, 4.6, false, (i + j) % 3 === 0, st.pillar) }
          for (const e of [-1, 1]) wbox(a, w / 2 + 0.28, e * (w / 4 + 2), y + h - 1.5, w / 2 - 4.6, 0.55, 0.3, e > 0 ? '#3f7f8c' : '#3f7f8c')
          if (i < 4) { const d = (w + S[i + 1]) / 4 + 0.3, k = Math.floor(w / 9); for (let j = 0; j <= k; j++) { const o = -w / 2 + 3 + ((w - 6) * j) / k; if (Math.abs(o) < 5 && a === F) continue; if (Math.abs(Math.abs(o) - 11) < 2.4 && a === F) continue; wbox(a, d + 0.9, o, y + h, 2.6, 0.7, 1.7, st.stone); leaf(Math.cos(a) * (d + 0.9) - Math.sin(a) * o, Math.sin(a) * (d + 0.9) + Math.cos(a) * o, y + h + 0.6, (j + i) % 2 ? 'bush' : 'tree', 1 - i * 0.08) } }
          // зелень свисает с края
          for (let j = 0; j < w / 5; j++) { const o = -w / 2 + 2.5 + j * 5; if (Math.abs(o) > 6) leaf(Math.cos(a) * (w / 2 + 0.2) - Math.sin(a) * o, Math.sin(a) * (w / 2 + 0.2) + Math.cos(a) * o, y + h - 0.6, 'bush', 0.62) }
        }
        // лестница на свой ярус
        const v0 = i < 4 ? S[i] / 2 : S[4] / 2, run = 6.2, n = 22
        for (let j = 0; j < n; j++) box(0, v0 + (run * (j + 0.5)) / n - 0.3, y - (i ? 0 : 1.5), 7 - i * 0.5, h - (h * j) / n + (i ? 0 : 1.5), run / n + 0.02, j % 2 ? st.stone : st.pillar)
        for (const e of [-1, 1]) { beam(at(e * (3.9 - i * 0.25), v0 - 0.4, y + h + 0.7), at(e * (3.9 - i * 0.25), v0 + run, y + 0.8), 0.9, st.wall); wbox(F, v0 + run + 0.1, e * (3.9 - i * 0.25), y - 0.4, 1.4, 2.4, 1.4, st.stone); lantern(e * (3.9 - i * 0.25), v0 + run + 0.1, y + 2) }
        // вода
        if (i < 4) for (const e of [-1, 1]) { box(e * 11, w / 2 + 0.62, y + 0.4, 1.7, h - 0.3, 0.16, WATER); box(e * 11, w / 2 - 1.8, y + h, 2.2, 0.22, 5, WATER); box(e * 11, w / 2 + 1.7, y, 3.2, 0.5, 2.2, st.stone); box(e * 11, w / 2 + 1.7, y + 0.4, 2.6, 0.16, 1.7, '#cfe4ea') }
      })
      // храм наверху
      const y = 5 * h; box(0, 0, y, 13, 0.8, 13, st.stone); box(0, 0, y + 0.8, 9.6, 7.4, 9.6, st.wall); for (const a of [0, F, Math.PI, -F]) { lancet(a, 4.8, 0, y + 0.8, 3.2, 6, false, true, GOLD); for (const o of [-5.4, 5.4]) poly(Math.cos(a) * 5.8 - Math.sin(a) * o, Math.sin(a) * 5.8 + Math.cos(a) * o, y + 0.8, 0.5, 7.4, 8, st.pillar) }
      box(0, 0, y + 8.2, 13, 0.9, 13, st.pillar); poly(0, 0, y + 9.1, 4.6, 1.6, 16, st.wall); dome(0, 0, y + 10.7, 4.6, 24, GOLD, 1.15); poly(0, 0, y + 15.8, 0.14, 3.4, 5, GOLD); { const p = at(0, 0, y + 3); out.beacon.push(p) }
      return base + (y + 19) * m
    }

    case 'pagoda': {
      // девять ярусов: стены, балюстрада, изогнутая кровля с задранными углами, фонари на углах, золотой шпиль с кольцами
      poly(0, 0, -2.5, 21, 4.1, 8, st.stone); poly(0, 0, 1.6, 20, 0.4, 8, st.pillar); rail(8, 18, 2, 1.3)
      poly(0, 0, 2, 15.4, 1.6, 8, st.stone); let y = 3.6
      for (let i = 0; i < 9; i++) {
        const r = 10.6 - i * 0.78, h = 5.6 - i * 0.24, ca = Math.cos(Math.PI / 8), R = r + 4.6 - i * 0.2
        poly(0, 0, y, r, h, 8, i % 2 ? st.wall : st.pillar); for (let k = 0; k < 8; k++) {
          const a = F + (k / 8) * TAU, e = a + Math.PI / 8, w = 2 * r * Math.tan(Math.PI / 8) * ca
          poly(Math.cos(e) * r, Math.sin(e) * r, y, 0.38, h, 7, '#8e2f26'); if (k % 2 === 0) { lancet(a, r * ca, 0, y + 0.1, w * 0.4, h * 0.66, false, true, '#8e2f26') } else { wbox(a, r * ca + 0.05, 0, y + h * 0.28, w * 0.58, h * 0.42, 0.12, GLASS); for (let j = 0; j < 6; j++) wbox(a, r * ca + 0.14, w * (-0.26 + j * 0.104), y + h * 0.28, 0.09, h * 0.42, 0.1, '#8e2f26') }
          wbox(a, r * ca + 0.15, 0, y + h - 0.9, w, 0.35, 0.35, '#3f6d63'); for (const o of [-0.3, 0, 0.3]) beam(on(a, r * ca, o * w, y + h - 0.6), on(a, r * ca + 1.7, o * w, y + h + 0.1), 0.3, '#8e2f26')
          // скат из трёх полос: чем ближе к краю, тем положе, углы вверх
          const pr = [[r * 0.8, 2.5, 0], [r + 1.4, 1.15, 0.05], [r + 3, 0.42, 0.35], [R, 0.18, 1.15]], b = a - Math.PI / 8
          for (let q = 0; q < 3; q++) { const [r0, y0, l0] = pr[q], [r1, y1, l1] = pr[q + 1], Y = y + h, mid = (rr: number, yy: number): V => on(a, rr * ca, 0, Y + yy); for (const g of [b, e]) { const A = on(g, r1, 0, Y + y1 + l1), D = on(g, r0, 0, Y + y0 + l0); P.roof.tri(A, mid(r1, y1), mid(r0, y0), st.roof); P.roof.tri(A, mid(r0, y0), D, st.roof) } }
          for (const g of [b, e]) { P.solid.quad(on(g, R, 0, y + h + 1.33), on(a, R * ca, 0, y + h + 0.18), on(a, R * ca, 0, y + h - 0.1), on(g, R, 0, y + h + 1.02), GOLD); P.solid.tri(on(g, R * 0.985, 0, y + h + 1.05), on(a, R * ca * 0.985, 0, y + h - 0.08), on(a, r * ca, 0, y + h + 0.05), '#6d3a2c'); P.solid.tri(on(g, R * 0.985, 0, y + h + 1.05), on(a, r * ca, 0, y + h + 0.05), on(g, r, 0, y + h + 0.05), '#6d3a2c') }
          for (let q = 0; q < 3; q++) beam(on(e, pr[q][0], 0, y + h + pr[q][1] + pr[q][2] + 0.1), on(e, pr[q + 1][0], 0, y + h + pr[q + 1][1] + pr[q + 1][2] + 0.1), 0.34, st.dark)
          if (k % 2 || i < 4) lantern(Math.cos(e) * (R - 0.3), Math.sin(e) * (R - 0.3), y + h - 0.1, 0.8)
        }
        y += h + 1.5; if (i < 8) { poly(0, 0, y - 0.4, r + 0.9, 0.5, 8, st.stone); rail(8, (r + 0.7) * ca, y + 0.1, 0.95, 0, 0, '#8e2f26') }
      }
      poly(0, 0, y - 0.6, 3.6, 2.6, 8, st.roof, 0.8, false, P.roof); poly(0, 0, y + 1.6, 1.3, 1, 10, GOLD); for (let i = 0; i < 7; i++) poly(0, 0, y + 3 + i * 1.15, 1.5 - i * 0.16, 0.35, 12, GOLD); poly(0, 0, y + 2, 0.22, 12, 6, GOLD); poly(0, 0, y + 12.2, 0.7, 1.3, 8, GOLD, 0.1)
      const g = 15.4; for (const e of [-1, 1]) { poly(e * 7, g + 3.4, 2, 1.1, 1.2, 8, st.stone); poly(e * 7, g + 3.4, 3.2, 0.7, 1.8, 8, BRASS, 1.1); out.smoke.push(at(e * 7, g + 3.4, 5.4)) }
      stairs(19.2, 2, 8, 4)
      return base + (y + 14) * m
    }

    case 'kinghall': {
      // каменная глыба уступами, ворота в шесть этажей, два стража, чаши огня, наверху наковальня в венце башен
      const W1 = 54, D = 34, v0 = -3
      box(0, 0, -2.5, 60, 3.7, 44, st.stone)
      const step = (w: number, d: number, y: number, h: number, col: string): void => { box(0, v0, y, w, h, d, col); box(0, v0, y + h - 0.9, w + 1.2, 0.9, d + 1.2, st.stone); box(0, v0, y, w + 0.8, 0.8, d + 0.8, st.stone) }
      step(W1, D, 1.2, 18, st.wall); step(W1 * 0.76, D * 0.84, 19.2, 13, st.wall); step(W1 * 0.5, D * 0.66, 32.2, 11, st.wall)
      const f = v0 + D / 2
      for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const u = e * (11.4 + i * 4.6); box(u, f + 0.9, -1, 2, 19 - i * 2.2, 2.6, st.stone); box(u, f + 0.9, 18 - i * 2.2, 2.5, 0.7, 3.1, st.pillar); if (i < 3) { box(u + e * 2.3, f + 0.1, 4, 1.4, 9 - i * 1.6, 0.25, GLASS); glow(u + e * 2.3, f + 0.24, 4, 0.4, 9 - i * 1.6, 0.06) } }
      for (const e of [-1, 1]) for (let i = 0; i < 4; i++) for (const [y, h, d2, w] of [[21, 7, D * 0.42, 5.2], [34, 6, D * 0.33, 3.2]]) { box(e * (2.4 + i * w), v0 + d2 + 0.1, y, 1.3, h, 0.25, GLASS); box(e * (2.4 + i * w), v0 + d2 + 0.2, y + h, 2, 0.6, 0.6, st.pillar); if (i % 2) glow(e * (2.4 + i * w), v0 + d2 + 0.25, y, 0.4, h, 0.06) }
      // ворота: трапеция в раме, руны, створки с полосами
      for (let i = 0; i < 4; i++) { const w = 17 - i * 1.7, h = 27 - i * 2; for (const e of [-1, 1]) { const A = at(e * (w / 2 + 0.7), f + 3 - i * 0.7, -0.5), B2 = at(e * (w / 2 - 1.6), f + 3 - i * 0.7, h); beam(A, B2, 2, i % 2 ? st.pillar : st.stone) } box(0, f + 3 - i * 0.7, h - 0.8, w - 1.6, 2.2, 2, i % 2 ? st.pillar : st.stone) }
      box(0, f + 0.6, 1.2, 10, 19.5, 0.6, '#1d1714'); for (const e of [-1, 1]) { box(e * 2.5, f + 1, 1.2, 4.8, 18.5, 0.4, BRASS); for (let j = 0; j < 5; j++) box(e * 2.5, f + 1.25, 2.6 + j * 3.6, 4.8, 0.7, 0.3, IRON); poly(e * 0.9, f + 1.4, 8, 0.5, 0.6, 8, GOLD); for (let j = 0; j < 5; j++) glow(e * 8.6 - e * j * 0.14, f + 4.1, 4 + j * 3.6, 0.7, 1.5, 0.1) }
      { const A = at(-9, f + 3.6, 27.6), B2 = at(9, f + 3.6, 27.6), T = at(0, f + 3.6, 34), A2 = at(-9, f - 3, 27.6), B3 = at(9, f - 3, 27.6), T2 = at(0, f - 3, 34); P.solid.tri(A, B2, T, st.stone); P.solid.quad(A, T, T2, A2, st.dark); P.solid.quad(B2, T, T2, B3, st.dark); poly(0, f + 3.7, 29, 1.6, 0.01, 8, GOLD); box(0, f + 3.8, 28.6, 1, 3, 0.3, GOLD); box(0, f + 3.8, 30.6, 3.4, 1.1, 0.3, GOLD) }
      // стражи: дварфы с секирами
      for (const e of [-1, 1]) { const u = e * 14.5, v = f + 6.4, q = st.pillar; box(u, v, -1.5, 7, 4.3, 6, st.stone); box(u, v, 2.8, 6.2, 0.5, 5.2, st.pillar); for (const k of [-1, 1]) { box(u + k * 1.25, v, 3.3, 1.7, 3.6, 2.1, q); box(u + k * 1.25, v + 0.5, 3.3, 1.9, 0.9, 2.9, st.stone); box(u + k * 2.9, v + 0.1, 7.2, 1.4, 4.4, 1.6, q); poly(u + k * 2.8, v, 11, 1.3, 1.3, 8, st.stone, 0.9) } poly(u, v, 6.6, 2.5, 5.4, 8, q, 2.7); poly(u, v, 6.8, 2.75, 0.7, 8, GOLD); poly(u, v, 12, 1.5, 2.3, 8, q); const A = at(u - 1.4, v + 1.45, 13), B2 = at(u + 1.4, v + 1.45, 13), T = at(u, v + 2.7, 7.4); P.solid.tri(A, B2, T, st.stone); P.solid.tri(at(u - 1.4, v + 1, 13), A, T, st.stone); P.solid.tri(B2, at(u + 1.4, v + 1, 13), T, st.stone); poly(u, v, 13.7, 1.75, 1.5, 8, BRASS, 1.1); for (const k of [-1, 1]) beam(at(u + k * 1.4, v, 14.2), at(u + k * 2.7, v, 16.4), 0.5, st.pillar); beam(at(u + e * 3.6, v + 1.4, 3.3), at(u + e * 3.6, v + 1.4, 16.5), 0.5, st.timber); box(u + e * 3.6, v + 1.4, 13, 3.4, 2.6, 0.4, IRON); box(u + e * 3.6, v + 1.4, 13.3, 4.2, 1.9, 0.3, '#8d8f92') }
      for (const e of [-1, 1]) { const u = e * 8.6, v = f + 9; box(u, v, -1.5, 2.2, 5, 2.2, st.stone); poly(u, v, 3.5, 0.8, 1.1, 8, IRON, 1.7); { const p = at(u, v, 4.5); P.glow.cyl(p[0], p[1], p[2], 1.1 * m, 1.7 * m, 7, '#ffffff', 0); out.beacon.push(p) } }
      // венец башен и наковальня
      const y = 43.2; for (const a of [-1, 1]) for (const b of [-1, 1]) { const u = a * 11.6, v = v0 + b * 9.4; box(u, v, y - 5, 4.6, 12, 4.6, st.wall); box(u, v, y + 7, 5.6, 1, 5.6, st.stone); poly(u, v, y + 8, 3.6, 4.6, 4, st.dark, 0.6, true, P.roof); box(u, v, y + 12.4, 0.8, 1.6, 0.8, GOLD) }
      box(0, v0, y, 9, 3, 7, st.stone); box(0, v0, y + 3, 5, 3, 4, IRON); box(0, v0, y + 6, 11, 3, 5, IRON); poly(-7.2, v0, y + 6.6, 1.4, 1.8, 6, IRON, 1.4); box(6, v0, y + 7.2, 2.6, 1.8, 3.6, IRON); glow(0, v0, y + 9, 4, 0.16, 1.4); out.smoke.push(at(0, v0, y + 11))
      stairs(22, 1.2, 14, 4)
      return base + (y + 15) * m
    }

    case 'starspire': {
      // витой шестигранный шпиль, шесть крыльев у подножия, на двух третях высоты — кольца небесной сферы со светилом
      poly(0, 0, -2.5, 18, 3.7, 12, st.stone); poly(0, 0, 1.2, 17, 0.8, 12, st.pillar); rail(12, 15.8, 2, 1.2)
      const R = (y: number): number => 1.1 + 9.4 * Math.pow(Math.max(0, 1 - y / 106), 1.7), n = 34
      for (let i = 0; i < n; i++) { const a = (i / n) * 104, b = ((i + 1) / n) * 104, t0 = a * 0.017, t1 = b * 0.017; for (let k = 0; k < 6; k++) { const g = F - Math.PI / 6 + (k / 6) * TAU, h = g + TAU / 6, A = on(g + t0, R(a), 0, 2 + a), B2 = on(h + t0, R(a), 0, 2 + a), C2 = on(h + t1, R(b), 0, 2 + b), D = on(g + t1, R(b), 0, 2 + b); P.solid.quad(A, B2, C2, D, i % 6 === 5 ? st.stone : st.wall); beam(A, D, 0.55 + R(a) * 0.05, st.dark); if (i % 6 === 5) beam(D, C2, 0.5, GOLD) } if (i > 2 && i % 3 === 1 && i < 30) for (let k = 0; k < 6; k += 2) { const w = R(a) * 0.24, g = F + (((k + i) % 6) / 6) * TAU + (t0 + t1) / 2, d = ((R(a) + R(b)) / 2) * Math.cos(Math.PI / 6); lancet(g, d + 0.1, 0, 2 + a + 0.3, w, 3, true, true, GOLD) } }
      for (let k = 0; k < 6; k++) { const g = F + Math.PI / 6 + (k / 6) * TAU, pr: [number, number][] = [[15.4, 1], [14.6, 14], [12.4, 24], [9.4, 33], [6.6, 41]]; for (let i = 0; i < 4; i++) beam(on(g, pr[i][0], 0, pr[i][1]), on(g, pr[i + 1][0], 0, pr[i + 1][1]), 1.7 - i * 0.28, i % 2 ? st.stone : st.dark); const u = Math.cos(g) * 14.8, v = Math.sin(g) * 14.8; poly(u, v, 0, 1.7, 15, 6, st.stone, 1.3); spire(u, v, 15, 1.6, 12, 6); lantern(Math.cos(g) * 16.4, Math.sin(g) * 16.4, 3.4) }
      // кольца
      const yo = 74, hoop = (r: number, tilt: number, spin: number, t: number, col: string): void => { const N = 40, q = (i: number): V => { const a = (i / N) * TAU, X = Math.cos(a) * r, Y = Math.sin(a) * r, zz = Y * Math.cos(tilt), yy = Y * Math.sin(tilt); return at(X * Math.cos(spin) - zz * Math.sin(spin), X * Math.sin(spin) + zz * Math.cos(spin), yo + yy) }; for (let i = 0; i < N; i++) beam(q(i), q(i + 1), t, col) }
      hoop(12, 0.35, 0.4, 0.7, GOLD); hoop(10, -0.75, 1.5, 0.55, BRASS); hoop(8, 1.25, 2.4, 0.45, GOLD); for (const a of [0.4, 2.5, 4.6]) beam(on(a, 1.6, 0, yo), on(a, 7.6, 0, yo + Math.sin(a) * 1.5), 0.35, BRASS)
      for (const [a, r, k] of [[0.9, 12, 1.1], [3.6, 10.2, 0.8], [5.3, 8.2, 0.7]]) { const p = on(a, r, 0, yo + Math.sin(a) * 2); for (let i = 0; i < 4; i++) { const f0 = (i / 4) * Math.PI - F, f1 = ((i + 1) / 4) * Math.PI - F; P.glow.cyl(p[0], p[1] + Math.sin(f0) * k * m, p[2], Math.max(0.01, Math.cos(f0) * k * m), (Math.sin(f1) - Math.sin(f0)) * k * m, 10, '#ffffff', Math.max(0.01, Math.cos(f1) * k * m), false) } }
      { const p = at(0, 0, 106); P.glow.cyl(p[0], p[1], p[2], 0.7 * m, 1.6 * m, 6, '#ffffff', 1.5 * m, false); P.glow.cyl(p[0], p[1] + 1.6 * m, p[2], 1.5 * m, 3.4 * m, 6, '#ffffff', 0.02 * m, false); out.beacon.push([p[0], p[1] + 2 * m, p[2]]) }
      lancet(F, 9.4, 0, 2, 4, 9, true, false, GOLD); for (const e of [-1, 1]) wbox(F, 9.7, e * 0.95, 2, 1.8, 5.6, 0.2, PLANK[3]); stairs(16.4, 2, 6, 4)
      return base + 112 * m
    }

    case 'meadhall': {
      // чертог: три яруса крутых крыш, поднятый к концам конёк, столбы с резьбой, драконьи головы, щиты вдоль стен
      box(0, 0, -2.5, 58, 3.9, 32, st.stone); box(0, 0, 1.4, 56, 0.3, 30, PLANK[3])
      const slab = (len: number, wid: number, y: number, rise: number, lift: number, u0 = 0, across = false): void => {
        const n = 10, q = (i: number, k: number): V => { const t = (i / n) * 2 - 1, uu = t * len / 2, sag = lift * t * t, h = k === 0 ? 0 : k < 1 ? rise * 0.4 : rise, vv = (wid / 2) * (1 - (k < 1 ? k : 1)); return across ? at(u0 + 0, 0, 0) : at(u0 + uu * (1 + 0.03 * k), 0 + vv, y + h + sag) }
        const mir = (p: V): V => { const dx = p[0] - x, dz = p[2] - z, uu = dx * c + dz * s, vv = -dx * s + dz * c; return [x + uu * c + vv * s, p[1], z + uu * s - vv * c] }
        for (let i = 0; i < n; i++) for (const [k0, k1] of [[0, 0.42], [0.42, 1]]) { const A = q(i, k0), B2 = q(i + 1, k0), C2 = q(i + 1, k1), D = q(i, k1); P.roof.quad(A, B2, C2, D, st.roof); P.roof.quad(mir(A), mir(D), mir(C2), mir(B2), st.roof) }
        for (let i = 0; i < n; i++) { beam(q(i, 1), q(i + 1, 1), 0.7, st.timber); for (const f of [(p: V) => p, mir]) beam(f(q(i, 0)), f(q(i + 1, 0)), 0.4, st.timber) }
        for (const i of [0, n]) { for (const f of [(p: V) => p, mir]) { beam(f(q(i, 0)), f(q(i, 0.42)), 0.55, PLANK[2]); beam(f(q(i, 0.42)), f(q(i, 1)), 0.55, PLANK[2]) } P.solid.tri(q(i, 0), mir(q(i, 0)), q(i, 1), PLANK[1]); P.solid.tri(q(i, 0), q(i, 0.42), q(i, 1), PLANK[1]); P.solid.tri(mir(q(i, 0)), mir(q(i, 0.42)), q(i, 1), PLANK[1])
          // драконья голова на коньке
          const e = i ? 1 : -1, T = q(i, 1), nx = c * e * m, nz = s * e * m, pt = (d: number, h: number): V => [T[0] + nx * d, T[1] + h * m, T[2] + nz * d], k = Math.min(1, wid / 18); beam(pt(-0.6, 0), pt(1.6 * k, 2 * k), 0.8 * k, PLANK[2]); beam(pt(1.6 * k, 2 * k), pt(2.2 * k, 3.8 * k), 0.65 * k, PLANK[2]); beam(pt(2 * k, 3.8 * k), pt(4 * k, 4.1 * k), 0.75 * k, PLANK[2]); beam(pt(2.4 * k, 3.4 * k), pt(3.7 * k, 3.2 * k), 0.35 * k, st.banner); beam(pt(2 * k, 4 * k), pt(0.9 * k, 5.2 * k), 0.28 * k, GOLD) }
      }
      box(0, 0, 1.7, 48, 6.3, 20, PLANK[1]); slab(54, 30, 6.6, 7.6, 1.2)
      box(0, 0, 11, 38, 6.4, 12.4, PLANK[1]); slab(43, 17.6, 16.2, 7, 1.4); box(0, 0, 20.5, 25, 5.6, 7, PLANK[1]); slab(29, 11, 25.4, 6.6, 1.5)
      for (const q of [-1, 1]) { for (let i = 0; i <= 12; i++) { const u = -25.5 + i * 4.25; if (q > 0 && Math.abs(u) < 3) continue; poly(u, q * 13.4, 1.4, 0.55, 5.8, 8, PLANK[2]); for (const y of [2.6, 6]) poly(u, q * 13.4, y, 0.7, 0.35, 8, GOLD) } for (let i = 0; i < 12; i++) { const u = -22 + i * 4; if (q > 0 && Math.abs(u) < 4) continue; for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, b = ((k + 1) / 10) * TAU, p = (t: number): V => at(u + Math.cos(t) * 1.05, q * 10.25, 4.6 + Math.sin(t) * 1.05); P.solid.tri(p(a), p(b), at(u, q * 10.42, 4.6), k % 2 ? st.banner : i % 2 ? '#d9c59a' : '#3f6272') } box(u, q * 10.4, 4.35, 0.5, 0.5, 0.3, IRON) } for (let i = 0; i < 8; i++) lancet(q * F, 6.2, -15.5 + i * 4.4, 12.6, 1.3, 2.8, false, i % 2 === 0, PLANK[2]); for (let i = 0; i < 5; i++) lancet(q * F, 3.5, -9 + i * 4.5, 22, 1.1, 2.6, false, true, PLANK[2]) }
      // вход: щипец, резные столбы, створки
      box(0, 12, 1.7, 7.4, 6.8, 6, PLANK[1]); box(0, 15.06, 1.7, 4, 5.2, 0.14, '#1d1714'); for (const e of [-1, 1]) { box(e * 1, 15.2, 1.7, 1.9, 5, 0.16, PLANK[3]); for (const y of [2.6, 4, 5.4]) box(e * 1, 15.32, y, 1.7, 0.22, 0.08, IRON); poly(e * 4.2, 15.6, 1.4, 0.75, 9.4, 8, PLANK[2]); for (const y of [2.4, 5, 7.6]) poly(e * 4.2, 15.6, y, 0.95, 0.5, 8, y === 5 ? st.banner : GOLD); lantern(e * 4.2, 16.7, 6.4, 1.2) }
      { const A = at(-5.4, 16.6, 8), B2 = at(5.4, 16.6, 8), T = at(0, 16.9, 15), A2 = at(-5.4, 9, 8), B3 = at(5.4, 9, 8), T2 = at(0, 6, 15); P.roof.quad(A, T, T2, A2, st.roof); P.roof.quad(B2, T, T2, B3, st.roof); P.solid.tri(at(-4.9, 16, 8.2), at(4.9, 16, 8.2), at(0, 16.2, 14.6), PLANK[0]); beam(A, at(0.7, 17, 15.9), 0.5, PLANK[2]); beam(B2, at(-0.7, 17, 15.9), 0.5, PLANK[2]) }
      for (const e of [-1, 1]) { const u = e * 9, v = 18.6; poly(u, v, -1, 1.5, 1.6, 8, st.stone); poly(u, v, 0.6, 0.7, 0.8, 8, IRON, 1.3); const p = at(u, v, 1.3); P.glow.cyl(p[0], p[1], p[2], 0.8 * m, 1.3 * m, 7, '#ffffff', 0) }
      out.smoke.push(at(-8, 0, 33), at(8, 0, 33)); stairs(15.9, 1.4, 8, 3.4)
      return base + 39 * m
    }

    case 'clockwork': {
      // башня-механизм: на четырёх сторонах циферблаты, снаружи шестерни и медные трубы, наверху модель небес
      box(0, 0, -2.5, 32, 3.9, 32, st.stone); box(0, 0, 1.4, 30, 0.5, 30, st.pillar); rail(4, 14.6, 1.9, 1.2)
      const H = [[21, 1.9, 20], [18, 21.9, 18], [19.5, 39.9, 19]]
      H.forEach(([w, y, h], t) => { box(0, 0, y, w, h, w, t === 1 ? PLANK[1] : st.wall); box(0, 0, y, w + 1.2, 1, w + 1.2, st.stone); box(0, 0, y + h - 1, w + 1.6, 1, w + 1.6, t === 1 ? BRASS : st.stone); for (const a of [-1, 1]) for (const b of [-1, 1]) { box((a * w) / 2, (b * w) / 2, y, 1.8, h, 1.8, t === 1 ? BRASS : st.stone) } })
      const gear = (a: number, d: number, o: number, y: number, r: number, col: string, teeth: number): void => { for (let i = 0; i < 24; i++) { const g = (i / 24) * TAU, h = ((i + 1) / 24) * TAU, p = (q: number, rr: number, k: number): V => on(a, d + k, o + Math.cos(q) * rr, y + Math.sin(q) * rr); P.solid.quad(p(g, r * 0.74, 0.5), p(h, r * 0.74, 0.5), p(h, r, 0.5), p(g, r, 0.5), col); P.solid.quad(p(g, r, 0), p(h, r, 0), p(h, r, 0.5), p(g, r, 0.5), col); P.solid.quad(p(g, r * 0.74, 0), p(h, r * 0.74, 0), p(h, r * 0.74, 0.5), p(g, r * 0.74, 0.5), col); P.solid.tri(p(g, r * 0.2, 0.55), p(h, r * 0.2, 0.55), on(a, d + 0.7, o, y), IRON) } for (let i = 0; i < teeth; i++) { const g = (i / teeth) * TAU; beam(on(a, d + 0.25, o + Math.cos(g) * r * 0.98, y + Math.sin(g) * r * 0.98), on(a, d + 0.25, o + Math.cos(g) * r * 1.13, y + Math.sin(g) * r * 1.13), 0.5, col) } for (let i = 0; i < 5; i++) { const g = (i / 5) * TAU + o; beam(on(a, d + 0.3, o + Math.cos(g) * r * 0.1, y + Math.sin(g) * r * 0.1), on(a, d + 0.3, o + Math.cos(g) * r * 0.8, y + Math.sin(g) * r * 0.8), r * 0.12, col) } }
      for (let k = 0; k < 4; k++) {
        const a = F + k * F, d = 9.75, y = 49.4, r = 7.4
        // циферблат
        for (let i = 0; i < 36; i++) { const g = (i / 36) * TAU, h = ((i + 1) / 36) * TAU, p = (q: number, rr: number, e: number): V => on(a, d + e, Math.cos(q) * rr, y + Math.sin(q) * rr); P.solid.tri(p(g, r, 0.2), p(h, r, 0.2), on(a, d + 0.2, 0, y), '#ece2c4'); P.solid.quad(p(g, r, 0.6), p(h, r, 0.6), p(h, r * 1.13, 0.6), p(g, r * 1.13, 0.6), GOLD); P.solid.quad(p(g, r * 1.13, 0), p(h, r * 1.13, 0), p(h, r * 1.13, 0.6), p(g, r * 1.13, 0.6), BRASS); P.solid.quad(p(g, r, 0.2), p(h, r, 0.2), p(h, r, 0.6), p(g, r, 0.6), BRASS) }
        for (let i = 0; i < 12; i++) { const g = (i / 12) * TAU, L2 = i % 3 ? 0.84 : 0.74; beam(on(a, d + 0.3, Math.cos(g) * r * L2, y + Math.sin(g) * r * L2), on(a, d + 0.3, Math.cos(g) * r * 0.95, y + Math.sin(g) * r * 0.95), i % 3 ? 0.28 : 0.5, IRON) }
        for (const [g, len, t] of [[2.2, 0.55, 0.6], [0.6, 0.82, 0.4]]) beam(on(a, d + 0.5, -Math.cos(g) * r * 0.14, y - Math.sin(g) * r * 0.14), on(a, d + 0.5, Math.cos(g) * r * len, y + Math.sin(g) * r * len), t, IRON)
        // шестерни яруса и трубы
        gear(a, 9.1, -3.2, 31.4, 5, BRASS, 18); gear(a, 9.1, 4.2, 28.2, 2.7, '#8f6a3a', 11); gear(a, 9.2, 4.3, 34.6, 3.1, COPPER, 13)
        for (const o of [-9.2, 9.2]) { beam(on(a, 11.4, o * 0.86, 1.9), on(a, 11.4, o * 0.86, 24), 0.8, COPPER); beam(on(a, 11.4, o * 0.86, 24), on(a, 9.4, o * 0.86, 27), 0.8, COPPER); for (const yy of [6, 13, 20]) { const p = on(a, 11.4, o * 0.86, yy); P.solid.cyl(p[0], p[1], p[2], 0.7 * m, 0.7 * m, 8, BRASS) } }
        for (const o of [-5.6, 0, 5.6]) { if (k || o) lancet(a, 10.5, o, 4.6, 2.4, 5.6, false, o === 0); lancet(a, 10.5, o, 13.4, 2, 4.6, false, o !== 0) }
      }
      poly(0, 0, 58.9, 15.6, 1.2, 4, st.pillar); poly(0, 0, 60.1, 14.6, 9, 4, COPPER, 6.4, true, P.roof); for (const a of [-1, 1]) for (const b of [-1, 1]) { poly(a * 9.4, b * 9.4, 59, 1.5, 5, 8, st.wall); spire(a * 9.4, b * 9.4, 64, 1.8, 7, 8, COPPER) }
      poly(0, 0, 69, 5.2, 4.6, 8, st.wall); for (let i = 0; i < 8; i++) lancet(F + (i / 8) * TAU, 4.75, 0, 69.6, 1.6, 3.4, false, true, BRASS); poly(0, 0, 73.6, 5.8, 0.6, 8, BRASS); dome(0, 0, 74.2, 4.8, 20, COPPER, 0.9, 8)
      poly(0, 0, 78.2, 0.3, 7, 6, BRASS); const ball = (p: V, r: number, col: string): void => { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI - F, b = ((i + 1) / 6) * Math.PI - F; P.solid.cyl(p[0], p[1] + Math.sin(a) * r * m, p[2], Math.max(0.01, Math.cos(a) * r * m), (Math.sin(b) - Math.sin(a)) * r * m, 12, col, Math.max(0.01, Math.cos(b) * r * m), false) } }
      ball(at(0, 0, 85.6), 1.5, GOLD); for (const [a, r, k, col] of [[0.4, 4.4, 0.7, '#4d7fa0'], [2.4, 6, 0.9, '#a5533a'], [4.3, 7.6, 0.8, '#d8cda8'], [5.6, 3, 0.45, COPPER]] as [number, number, number, string][]) { beam(on(a, 0.2, 0, 82.4 + r * 0.25), on(a, r, 0, 82.4 + r * 0.25), 0.18, BRASS); beam(on(a, r, 0, 82.4 + r * 0.25), on(a, r, 0, 83.6 + r * 0.25), 0.18, BRASS); ball(on(a, r, 0, 84 + r * 0.25), k, col) }
      out.smoke.push(at(10.6, 0, 26), at(-10.6, 0, 26)); wbox(F, 11, 0, 1.9, 6.4, 9, 2, st.stone); lancet(F, 12, 0, 1.9, 4, 7.4, false, false, BRASS); for (const e of [-1, 1]) wbox(F, 12.25, e * 0.95, 1.9, 1.8, 5, 0.2, PLANK[3]); stairs(15, 1.9, 7, 4)
      return base + 90 * m
    }
    default:
      return base + m * buildVariant(kind, { at, box, poly, beam, P, m })
  }
}
