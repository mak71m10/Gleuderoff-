import type { Bucket } from '../city3d'
import type { MonOut, MonStyle } from '../city3dMonuments'

/** Рабочие постройки города: складской ряд, верфь, мастерские, маяк. Каждая собрана как здание, а не как коробка с крышей */
interface Parts { solid: Bucket; roof: Bucket; glow: Bucket }
type V = [number, number, number]

const GLASS = '#27343d', IRON = '#2b2a2a', ROPE = '#c2a672', SACK = '#c9b48a', PLANK = ['#a97e4f', '#9b7145', '#b58a59', '#8f683f']

export type YardKind = 'warehouse' | 'shipyard' | 'factory' | 'lighthouse'
export const isWorkyard = (k: string): k is YardKind => k === 'warehouse' || k === 'shipyard' || k === 'factory' || k === 'lighthouse'

export function buildYard(kind: YardKind, P: Parts, x: number, z: number, rot: number, L: number, W: number, base: number, st: MonStyle, out: MonOut, ground: (x: number, z: number) => number): number {
  // корабль стоит у воды, цех прикрывает двор от города: если вода позади — разворачиваем
  if (kind === 'shipyard') { const nx = -Math.sin(rot), nz = Math.cos(rot), low = (q: number): number => Math.min(...[7, 11, 15].map((d) => ground(x + nx * q * (W / 2 + d), z + nz * q * (W / 2 + d)))); if (low(-1) < low(1) - 0.6) rot += Math.PI }
  const c = Math.cos(rot), s = Math.sin(rot), L2 = L / 2, W2 = W / 2
  const X = (u: number, v: number): number => x + u * c - v * s, Z = (u: number, v: number): number => z + u * s + v * c
  const at = (u: number, v: number, y: number): V => [X(u, v), base + y, Z(u, v)]
  /** земля под точкой относительно низа здания: вещи во дворе стоят на ней, а не висят */
  const g = (u: number, v: number): number => ground(X(u, v), Z(u, v)) - base
  const box = (u: number, v: number, y: number, su: number, sy: number, sv: number, col: string, turn = 0): void => P.solid.box(X(u, v), base + y, Z(u, v), su, sy, sv, col, rot + turn)
  const cyl = (u: number, v: number, y: number, r: number, h: number, n: number, col: string, r2 = r, cap = true): void => P.solid.cyl(X(u, v), base + y, Z(u, v), r, h, n, col, r2, cap)
  const glow = (u: number, v: number, y: number, su: number, sy: number, sv: number): void => P.glow.box(X(u, v), base + y, Z(u, v), su, sy, sv, '#ffffff', rot)
  /** Грань лицом от точки m */
  const face = (a: V, b: V, d: V, e: V, m: V, col: string, k = 1): void => {
    const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], bx = e[0] - a[0], by = e[1] - a[1], bz = e[2] - a[2]
    const o = (ay * bz - az * by) * ((a[0] + d[0]) / 2 - m[0]) + (az * bx - ax * bz) * ((a[1] + d[1]) / 2 - m[1]) + (ax * by - ay * bx) * ((a[2] + d[2]) / 2 - m[2])
    if (o > 0) P.solid.quad(a, b, d, e, col, k); else P.solid.quad(e, d, b, a, col, k)
  }
  /** Брус между двумя любыми точками */
  const beam = (a: V, b: V, t: number, col: string, h = t): void => {
    const A = at(...([a[0], a[2], a[1]] as V)), B = at(...([b[0], b[2], b[1]] as V)), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1
    let px = -d[2] / l, pz = d[0] / l; const pl = Math.hypot(px, pz)
    if (pl < 0.05) { px = c; pz = s } else { px /= pl; pz /= pl }
    const q = [(d[1] * pz) / l, (d[2] * px - d[0] * pz) / l, (-d[1] * px) / l], C = (o: V, i: number, j: number): V => [o[0] + (px * i * t + q[0] * j * h) / 2, o[1] + (q[1] * j * h) / 2, o[2] + (pz * i * t + q[2] * j * h) / 2], m: V = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2]
    const K: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    K.forEach(([i, j], n) => { const [i2, j2] = K[(n + 1) % 4]; face(C(A, i, j), C(A, i2, j2), C(B, i2, j2), C(B, i, j), m, col) })
    for (const o of [A, B]) face(C(o, -1, -1), C(o, 1, -1), C(o, 1, 1), C(o, -1, 1), m, col)
  }
  /** Двускатная крыша со свесами, торцевыми досками и обрешёткой снизу. Конёк вдоль u или вдоль v */
  const roof = (u: number, v: number, y: number, su: number, sv: number, rise: number, alongV: boolean, side = 0.55, end = 0.6): void => {
    if (st.flat) {
      // глинобитная кровля: плита, низкий парапет, концы балок из стены
      box(u, v, y - 0.1, su, 0.22, sv, PLANK[2]); box(u, v, y + 0.12, su - 0.3, 0.06, sv - 0.3, st.pillar)
      for (const q of [-1, 1]) { box(u, v + q * (sv / 2 - 0.13), y + 0.1, su + 0.1, 0.75, 0.3, st.wall); box(u + q * (su / 2 - 0.13), v, y + 0.1, 0.3, 0.75, sv + 0.1, st.wall); box(u, v + q * (sv / 2 - 0.13), y + 0.85, su + 0.2, 0.1, 0.42, st.pillar); box(u + q * (su / 2 - 0.13), v, y + 0.85, 0.42, 0.1, sv + 0.2, st.pillar) }
      const n = Math.max(2, Math.round(su / 1.5)); for (let i = 0; i < n; i++) for (const q of [-1, 1]) box(u - su / 2 + (su * (i + 0.5)) / n, v + q * (sv / 2 + 0.16), y - 0.42, 0.16, 0.16, 0.6, st.timber)
      return
    }
    const half = (alongV ? su : sv) / 2, len = (alongV ? sv : su) / 2 + end, k = rise / half, H = half + side, low = y - side * k, top = y + rise
    const p = (a: number, b: number, h: number): V => (alongV ? at(u + a, v + b, h) : at(u + b, v + a, h)), run = Math.hypot(H, top - low) / 2.4, lt = (len * 2) / 2.4, up: V = p(0, 0, low - 40)
    for (const q of [-1, 1]) {
      const A = p(q * H, -len, low), B = p(q * H, len, low), D = p(0, len, top), E = p(0, -len, top)
      P.roof.tri(A, B, D, st.roof, 1, [0, 0, lt, 0, lt, run]); P.roof.tri(A, D, E, st.roof, 1, [0, 0, lt, run, 0, run])
      const o = 0.16, A2 = p(q * H, -len, low - o), B2 = p(q * H, len, low - o), D2 = p(0, len, top - o), E2 = p(0, -len, top - o), far = p(0, 0, top + 40)
      face(A2, B2, D2, E2, far, st.timber, 0.6); face(A, B, B2, A2, up, st.timber, 0.8)
      for (const e of [-1, 1]) { const a = p(q * H, e * len, low + 0.05), b = p(0, e * len, top + 0.05), a2 = p(q * H, e * len, low - 0.32), b2 = p(0, e * len, top - 0.32); face(a, b, b2, a2, p(0, 0, (low + top) / 2), st.timber) }
    }
    if (alongV) box(u, v, top - 0.08, 0.34, 0.2, len * 2, st.dark); else box(u, v, top - 0.08, len * 2, 0.2, 0.34, st.dark)
  }
  /** Окно на стене: nu, nv — куда смотрит стена */
  const window_ = (u: number, v: number, y: number, w: number, h: number, nu: number, nv: number, shut?: string): void => {
    const b = (o: number, d: number, yy: number, ww: number, hh: number, t: number, col: string): void => box(u + nu * d + nv * o, v + nv * d + nu * o, yy, nv ? ww : t, hh, nv ? t : ww, col)
    b(0, 0.02, y, w, h, 0.08, GLASS)
    for (const q of [-1, 1]) b((q * w) / 2, 0.06, y - 0.06, 0.12, h + 0.12, 0.14, st.timber)
    b(0, 0.06, y + h, w + 0.24, 0.14, 0.16, st.timber); b(0, 0.05, y, 0.06, h, 0.08, st.timber); b(0, 0.05, y + h * 0.55, w, 0.06, 0.08, st.timber)
    b(0, 0.13, y - 0.16, w + 0.34, 0.12, 0.3, st.stone)
    if (shut) for (const q of [-1, 1]) b(q * (w / 2 + 0.36), 0.05, y, 0.58, h, 0.08, shut)
  }
  /** Ворота из досок на железных полосах в каменной раме с аркой */
  const gate = (u: number, v: number, w: number, h: number, nv: number, open = false): void => {
    for (const q of [-1, 1]) box(u + q * (w / 2 + 0.22), v + nv * 0.1, -0.6, 0.44, h + 0.6, 0.4, st.stone)
    const n = 7, r = w / 2 + 0.22
    for (let i = 0; i < n; i++) { const a0 = (Math.PI * i) / n, a1 = (Math.PI * (i + 1)) / n, rise = 0.42, R = (a: number, k: number): V => [u - Math.cos(a) * r * k, h + Math.sin(a) * r * rise * k, v + nv * 0.12]; beam(R(a0, 1), R(a1, 1), 0.42, i === 3 ? st.pillar : st.stone, 0.42) }
    box(u, v + nv * 0.03, 0, w, h + r * 0.3, 0.1, '#1d1714')
    for (const q of [-1, 1]) {
      const m = 4, lw = w / 2 / m
      if (open) { for (let i = 0; i < m; i++) box(u + q * (w / 2 + 0.05), v + nv * (0.35 + lw * (i + 0.5)), 0.05, 0.1, h, lw - 0.02, PLANK[(i + 1) % 4]); for (const y of [0.5, h - 0.6]) box(u + q * (w / 2 + 0.12), v + nv * (0.3 + w / 4), y, 0.05, 0.12, w / 2 - 0.1, IRON) }
      else { for (let i = 0; i < m; i++) box(u + q * lw * (i + 0.5), v + nv * 0.12, 0.05, lw - 0.02, h, 0.1, PLANK[(i * 2 + (q > 0 ? 1 : 0)) % 4]); for (const y of [0.5, h - 0.6]) box(u + (q * w) / 4, v + nv * 0.19, y, w / 2 - 0.12, 0.12, 0.05, IRON) }
    }
  }
  const barrel = (u: number, v: number, y = g(u, v), k = 1): void => { cyl(u, v, y, 0.3 * k, 0.45 * k, 10, '#8a6238', 0.37 * k, false); cyl(u, v, y + 0.45 * k, 0.37 * k, 0.45 * k, 10, '#8a6238', 0.3 * k); for (const h of [0.14, 0.7]) cyl(u, v, y + h * k, 0.35 * k, 0.07 * k, 10, IRON, 0.36 * k, false) }
  const crate = (u: number, v: number, y = g(u, v), k = 1, turn = 0): void => { box(u, v, y, k, k * 0.85, k, PLANK[2], turn); for (const h of [0, 0.75]) box(u, v, y + h * k, k * 1.05, k * 0.11, k * 1.05, PLANK[3], turn); box(u, v, y, k * 0.14, k * 0.86, k * 1.06, PLANK[3], turn); box(u, v, y, k * 1.06, k * 0.86, k * 0.14, PLANK[3], turn) }
  const sack = (u: number, v: number, y = g(u, v)): void => { cyl(u, v, y, 0.3, 0.3, 8, SACK, 0.36, false); cyl(u, v, y + 0.3, 0.36, 0.28, 8, SACK, 0.12, false); cyl(u, v, y + 0.56, 0.09, 0.14, 6, '#b39c70', 0.15) }
  /** Штабель досок или брёвен вдоль u */
  const pile = (u: number, v: number, len: number, rows: number, round = false): void => {
    const y = g(u, v)
    for (const q of [-0.35, 0.35]) box(u + q * len, v, y - 0.1, 0.18, 0.25, 1.9, st.timber)
    for (let r = 0; r < rows; r++) for (let i = 0; i < (round ? 5 - r : 5); i++) {
      if (round) { const vv = v + (i - (4 - r) / 2) * 0.37, yy = y + 0.33 + r * 0.32; beam([u - len / 2 + (i % 2) * 0.2, yy, vv], [u + len / 2 - (r % 2) * 0.25, yy, vv], 0.33, PLANK[(i + r) % 4]) }
      else box(u + ((i * 7 + r * 3) % 5) * 0.05, v + (i - 2) * 0.36, y + 0.15 + r * 0.17, len, 0.14, 0.33, PLANK[(i + r * 2) % 4])
    }
  }
  /** Фахверк на стене вдоль оси: стойки, пояса и раскосы */
  const frame = (u0: number, u1: number, v: number, y0: number, y1: number, nu: number, nv: number, bays: number): void => {
    if (st.flat) return
    const d = 0.09, p = (o: number, y: number): V => (nv ? [o, y, v + nv * d] : [v + nu * d, y, o])
    for (const y of [y0 + 0.12, y1 - 0.12]) beam(p(u0, y), p(u1, y), 0.2, st.timber, 0.24)
    for (let i = 0; i <= bays; i++) { const o = u0 + 0.12 + ((u1 - u0 - 0.24) * i) / bays; beam(p(o, y0), p(o, y1), 0.2, st.timber, 0.2) }
    const w = (u1 - u0) / bays
    beam(p(u0 + w * 0.12, y0 + 0.2), p(u0 + w * 0.6, y1 - 0.25), 0.16, st.timber); beam(p(u1 - w * 0.12, y0 + 0.2), p(u1 - w * 0.6, y1 - 0.25), 0.16, st.timber)
  }

  switch (kind) {
    case 'warehouse': {
      // ряд складов щипцами к улице: снизу камень и ворота, выше люки один над другим и балка с блоком
      const n = Math.max(2, Math.round(L / 9.5)), w = L / n, D = W * 0.86, v0 = -W2 + D / 2, vf = v0 + D / 2, vb = v0 - D / 2, h1 = 4
      let best = 0
      for (let i = 0; i < n; i++) {
        const u = -L2 + w * (i + 0.5), tall = i % 2 ? 1.1 : 0, h2 = h1 + 3.1 + tall * 0.4, h3 = st.flat ? h2 : h2 + 2.9 + tall, rise = st.flat ? 0 : w * 0.52, ww = w - 0.06
        box(u, v0, -2.4, ww, h1 + 2.4, D, st.stone)
        box(u, v0, -0.2, ww + 0.16, 0.75, D + 0.3, st.stone); box(u, v0, h1 - 0.12, ww, 0.24, D + 0.36, st.timber)
        box(u, v0, h1, ww, h3 - h1, D + 0.12, i % 2 || st.flat ? st.wall : PLANK[1])
        // щипец: стена до конька
        if (!st.flat) for (const [vv, q] of [[vf + 0.06, 1], [vb - 0.06, -1]]) { const a = at(u - ww / 2, vv, h3), b = at(u + ww / 2, vv, h3), t = at(u, vv, h3 + rise), col = i % 2 ? st.wall : PLANK[1]; if (q > 0) P.solid.tri(a, b, t, col); else P.solid.tri(b, a, t, col) }
        roof(u, v0, h3, ww, D, rise, true, 0.12, 0.75)
        for (const [vv, q] of [[vf + 0.06, 1], [vb - 0.06, -1]]) {
          frame(u - ww / 2, u + ww / 2, vv, h1 + 0.1, h2, 0, q, 4); frame(u - ww / 2, u + ww / 2, vv, h2, h3, 0, q, 4)
          if (!st.flat) for (const k of [-1, 1]) beam([u + k * ww * 0.3, h3, vv + q * 0.09], [u + k * ww * 0.3, h3 + rise * 0.38, vv + q * 0.09], 0.18, st.timber)
        }
        // к улице и к воде — одинаковые ворота, люки и балка с блоком
        for (const nv of [1, -1]) {
        const vq = nv > 0 ? vf : vb, yb = st.flat ? h3 - 0.35 : h3 + rise * 0.72, load = st.flat || (i % 2 === 0) === nv > 0 ? 1.9 : h1 + 1.2
        gate(u, vq, 3.2, 2.7, nv, (i === 1) === nv > 0)
        for (const [y, hh] of st.flat ? [[h1 + 0.35, 2.1]] : [[h1 + 0.35, 2.1], [h2 + 0.35, 2.1], [h3 + 0.25, 1.5]]) {
          box(u, vq + nv * 0.1, y, 1.5, hh, 0.1, '#1d1714'); box(u, vq + nv * 0.3, y - 0.14, 1.9, 0.14, 0.7, st.timber)
          for (const q of [-1, 1]) { box(u + q * 0.8, vq + nv * 0.14, y, 0.12, hh, 0.2, st.timber); const ajar = (i + Math.round(y)) % 2 === 0; if (ajar) box(u + q * 1.22, vq + nv * 0.17, y, 0.72, hh, 0.07, st.banner); else box(u + q * 0.37, vq + nv * 0.19, y, 0.72, hh, 0.07, st.banner) }
        }
        beam([u, yb, vq - nv * 0.6], [u, yb, vq + nv * 2.0], 0.26, st.timber); beam([u, yb - 1, vq + nv * 0.1], [u, yb - 0.1, vq + nv * 1.1], 0.16, st.timber)
        const vl = vq + nv * 1.8; cyl(u, vl, yb - 0.45, 0.17, 0.14, 10, IRON); box(u, vl, load + 0.7, 0.04, yb - load - 1.0, 0.04, ROPE)
        if (load > 3) { crate(u, vl, load - 0.3, 0.95); for (const q of [-1, 1]) beam([u + q * 0.4, load + 0.5, vl], [u, load + 1.0, vl], 0.04, ROPE) } else for (const q of [-0.24, 0.24]) sack(u + q, vl, load)
        for (const q of [-1, 1]) { for (const y of st.flat ? [h1 + 0.9] : [h1 + 0.9, h2 + 0.85]) window_(u + q * ww * 0.33, vq + nv * 0.06, y, 0.75, 1.15, 0, nv); window_(u + q * ww * 0.36, vq, 1.5, 0.6, 0.8, 0, nv) }
        }
        best = Math.max(best, h3 + rise)
        // двор перед воротами
        if (i % 2 === 0) { barrel(u + 2.6, vf + 0.9); barrel(u + 3.4, vf + 0.85); barrel(u + 3, vf + 1.6); sack(u - 2.5, vf + 0.7); sack(u - 3.1, vf + 0.75); sack(u - 2.8, vf + 1.25) }
        else { crate(u + 2.9, vf + 0.95, undefined, 1.1, 0.12); crate(u + 2.85, vf + 1.0, g(u + 2.9, vf + 0.95) + 0.94, 0.8, 0.4); crate(u - 3, vf + 0.85, undefined, 0.95, -0.2); barrel(u - 2.2, vf + 1.1) }
      }
      for (const q of [-1, 1]) for (const vv of [-0.28, 0.04, 0.32]) { window_(q * (L2 - 0.03), v0 + vv * D, h1 + 1, 0.75, 1.15, q, 0); window_(q * (L2 - 0.03), v0 + vv * D, 1.5, 0.7, 0.9, q, 0) }
      return base + best + (st.flat ? 1.1 : 0.4)
    }

    case 'shipyard': {
      // ---- корпус на стапеле: кили, шпангоуты, обшивка до половины высоты у носа ----
      const S = Math.min(26, L * 0.76), B = Math.min(3.1, W * 0.19), vs = W2 - B - 2.1, us = L * 0.06, y0 = 1.15, N = 18, T = 8
      const beamAt = (k: number): number => B * (k < 0.55 ? 0.72 + 0.28 * Math.sin((k / 0.55) * 1.571) : Math.pow(Math.max(0, 1 - Math.pow((k - 0.55) / 0.45, 2.3)), 0.8))
      const keelY = (k: number): number => y0 + (k > 0.8 ? Math.pow((k - 0.8) / 0.2, 2) * 1.7 : k < 0.1 ? Math.pow((0.1 - k) / 0.1, 2) * 0.5 : 0), sheer = (k: number): number => y0 + 3.5 + 1.5 * Math.pow(Math.abs(k - 0.42) * 1.7, 2)
      const hull = (k: number, t: number, q: number, off = 0): V => { const b = beamAt(k), fine = 0.42 + 0.5 * Math.pow(Math.abs(k - 0.45) * 2, 1.6), w = Math.max(0.05, b * Math.pow(Math.sin(Math.min(1, t) * 1.571), fine) * (1 - 0.06 * Math.max(0, t - 0.7)) + off); return at(us - S / 2 + S * k, vs + q * w, keelY(k) + (sheer(k) - keelY(k)) * t) }
      const done = (k: number): number => (k < 0.36 ? T : k < 0.5 ? T - 1 : k < 0.62 ? T - 3 : k < 0.8 ? T - 4 : T - 5)
      for (let i = 0; i < N; i++) for (const q of [-1, 1]) for (let j = 0; j < T; j++) {
        const k0 = i / N, k1 = (i + 1) / N; if (j >= done(k0 + 0.5 / N)) continue
        const t0 = j / T, t1 = (j + 1) / T - 0.006, m = at(us - S / 2 + S * (k0 + k1) / 2, vs, y0 + 2.4), far: V = [2 * hull(k0, (t0 + t1) / 2, q)[0] - m[0], m[1], 2 * hull(k0, (t0 + t1) / 2, q)[2] - m[2]], col = j === T - 1 ? st.banner : PLANK[(j * 3 + Math.floor(i / 3) * 2) % 4]
        face(hull(k0, t0, q), hull(k1, t0, q), hull(k1, t1, q), hull(k0, t1, q), m, col, 0.82 + 0.2 * t1)
        face(hull(k0, t0, q, -0.09), hull(k1, t0, q, -0.09), hull(k1, t1, q, -0.09), hull(k0, t1, q, -0.09), far, PLANK[3], 0.7)
      }
      const local = (p: V): V => { const dx = p[0] - x, dz = p[2] - z; return [dx * c + dz * s, p[1] - base, -dx * s + dz * c] }
      for (let i = 1; i < 15; i++) for (const q of [-1, 1]) for (let j = 0; j < 6; j++) { const k = 0.04 + (0.9 * i) / 15; if (j / 6 < done(k) / T - 0.25) continue; beam(local(hull(k, j / 6, q, -0.12)), local(hull(k, (j + 1) / 6 + (j === 5 ? 0.05 : 0), q, -0.12)), 0.17, PLANK[j % 2 ? 0 : 2], 0.2) }
      // транец, киль, штевни, бимсы и настил кормы
      for (let j = 1; j < T; j++) face(hull(0, j / T, -1), hull(0, j / T, 1), hull(0, (j + 1) / T, 1), hull(0, (j + 1) / T, -1), at(us, vs, y0 + 2), j > 5 ? st.banner : PLANK[j % 4])
      for (let i = 0; i < N; i++) beam([us - S / 2 + (S * i) / N, keelY(i / N) - 0.12, vs], [us - S / 2 + (S * (i + 1)) / N, keelY((i + 1) / N) - 0.12, vs], 0.34, st.timber, 0.42)
      beam([us + S / 2 - 0.05, keelY(1) - 0.2, vs], [us + S / 2 + 1.1, sheer(1) + 0.7, vs], 0.26, st.timber, 0.36); beam([us - S / 2 - 0.1, y0 - 0.1, vs], [us - S / 2 - 0.15, sheer(0) - 0.7, vs], 0.3, st.timber)
      for (let i = 2; i < 13; i++) { const k = i / 15, a = local(hull(k, 0.86, -1, -0.15)), b = local(hull(k, 0.86, 1, -0.15)); beam(a, b, 0.18, PLANK[3]) }
      for (let i = 0; i < 6; i++) { const k = 0.02 + i * 0.042, a = local(hull(k, 0.88, -1, -0.12)), b = local(hull(k, 0.88, 1, -0.12)); beam([a[0], a[1] + 0.12, a[2]], [b[0], b[1] + 0.12, b[2]], S * 0.04, PLANK[i % 4], 0.08) }
      // кильблоки, полозья и подпоры
      for (let i = 0; i <= 11; i++) { const u = us - S / 2 + 0.6 + ((S * 0.84) * i) / 11, f = g(u, vs); for (let j = 0; j < 2; j++) box(u, vs, f - 0.25 + ((y0 - 0.33 - f + 0.25) * j) / 2, 0.42, (y0 - 0.33 - f + 0.25) / 2, j ? 1.1 : 2.6, j ? PLANK[3] : st.timber) }
      for (const q of [-1, 1]) for (let i = 1; i < 8; i++) { const k = 0.08 + i * 0.1, a = local(hull(k, 0.5, q, 0.02)), v = vs + q * (B + 1.1); beam([a[0], g(a[0], v) - 0.2, v], [a[0], a[1], a[2]], 0.18, PLANK[(i + 1) % 4]) }
      // леса со сходнями и лестницей
      for (const q of [-1, 1]) {
        const v1 = vs + q * (B + 0.35), v2 = vs + q * (B + 1.5), n = 6, yy = y0 + 2.7
        for (let i = 0; i <= n; i++) { const u = us - S * 0.42 + (S * 0.8 * i) / n; for (const v of [v1, v2]) beam([u, g(u, v) - 0.2, v], [u, yy + (v === v2 ? 1.05 : 0.1), v], 0.13, st.timber); beam([u, yy - 0.1, v1 - q * 0.1], [u, yy - 0.1, v2 + q * 0.1], 0.13, st.timber); if (i < n && i % 2 === 0) beam([u, g(u, v2), v2], [u + (S * 0.8) / n, yy - 0.2, v2], 0.1, st.timber) }
        for (let j = 0; j < 3; j++) box(us - S * 0.02, (v1 + v2) / 2 + (j - 1) * 0.37, yy - 0.02, S * 0.82, 0.07, 0.34, PLANK[(j + 1) % 4])
        beam([us - S * 0.42, yy + 1, v2], [us + S * 0.38, yy + 1, v2], 0.09, st.timber)
        const lu = us + q * S * 0.2, lv = v2 + q * 0.9; if (Math.abs(lv) < W2 + 1.2) { for (const e of [-0.24, 0.24]) beam([lu + e, g(lu, lv), lv], [lu + e, yy + 0.7, v2 + q * 0.08], 0.08, PLANK[0]); for (let i = 1; i < 10; i++) { const k = i / 10.5, y = g(lu, lv) * (1 - k) + (yy + 0.7) * k; box(lu, lv + (v2 + q * 0.08 - lv) * k, y, 0.5, 0.05, 0.07, PLANK[1]) } }
      }
      // стрела-козлы с мачтой на канате
      const cu = us - S * 0.1, top: V = [cu, y0 + 11.5, vs]
      for (const q of [-1, 1]) beam([cu - 0.4, g(cu, vs + q * (B + 1.9)) - 0.3, vs + q * (B + 1.9)], [top[0], top[1] + 0.5, top[2] - q * 0.12], 0.26, st.timber)
      beam([cu - 0.25, y0 + 8.2, vs - 1.35], [cu - 0.25, y0 + 8.2, vs + 1.35], 0.18, st.timber); cyl(cu, vs, y0 + 10.7, 0.24, 0.2, 10, IRON)
      beam([cu + 0.3, y0 + 1.4, vs], [cu + 0.25, y0 + 10.2, vs], 0.3, PLANK[2]); beam([cu, y0 + 10.8, vs], [cu + 0.26, y0 + 9.4, vs], 0.05, ROPE)
      for (const q of [-1, 1]) beam([top[0], top[1] + 0.3, vs], [us + q * S * 0.56, g(us + q * S * 0.56, vs), vs], 0.05, ROPE)
      // ---- плаз и парусная: длинный дощатый дом позади ----
      const sl = L * 0.7, sd = Math.max(4.2, vs - B - 2.6 + W2), su = -L2 + sl / 2, sv = -W2 + sd / 2, h = 4.3, vf = sv + sd / 2
      box(su, sv, -2.2, sl, 3.1, sd, st.stone); box(su, sv, 0.9, sl - 0.1, h - 0.9, sd - 0.1, st.flat ? st.wall : PLANK[1])
      if (!st.flat) for (let i = 0; i <= 16; i++) box(su - sl / 2 + 0.1 + ((sl - 0.2) * i) / 16, vf - 0.02, 0.9, 0.1, h - 0.9, 0.1, i % 4 ? PLANK[3] : st.timber)
      for (const q of [-1, 1]) { const e = su + (q * (sl - 0.1)) / 2, a = at(e, sv - sd / 2 + 0.05, h), b = at(e, vf - 0.05, h), t = at(e, sv, h + (st.flat ? 0 : sd * 0.46)); if (q < 0) P.solid.tri(a, b, t, PLANK[1]); else P.solid.tri(b, a, t, PLANK[1]); window_(e, sv, h - 1.8, 0.9, 1.1, q, 0) }
      roof(su, sv, h, sl, sd, sd * 0.46, false, 0.5, 0.6)
      gate(su - sl * 0.27, vf, 3.4, 2.5, 1, true); for (const q of [0.0, 0.14, 0.28, 0.42]) window_(su + sl * q, vf - 0.05, 1.7, 1, 1.2, 0, 1, q ? st.banner : undefined)
      // парус на просушке, доски, брёвна, бочки со смолой, якорь, бухты каната
      const pu = L2 - 2.2, pv = -W2 + 0.8
      for (const q of [-1, 1]) beam([pu + q * 1.9, g(pu + q * 1.9, pv) - 0.2, pv], [pu + q * 1.9, 4.6, pv], 0.16, st.timber); beam([pu - 2.2, 4.5, pv], [pu + 2.2, 4.5, pv], 0.13, st.timber)
      for (let i = 0; i < 8; i++) { const a = pu - 1.7 + i * 0.425, f = (k: number): number => pv + 0.12 + Math.sin(k * 1.4) * 0.12; const A: V = at(a, f(i), 4.4), Bq: V = at(a + 0.425, f(i + 1), 4.4), D: V = at(a + 0.425, f(i + 1) + 0.25, 1.2), E: V = at(a, f(i) + 0.25, 1.2), col = i % 2 ? '#e6dcc3' : '#d8cbab'; face(A, Bq, D, E, at(pu, pv - 9, 3), col); face([A[0] - s * -0.03, A[1], A[2] - c * 0.03], [Bq[0] - s * -0.03, Bq[1], Bq[2] - c * 0.03], [D[0] - s * -0.03, D[1], D[2] - c * 0.03], [E[0] - s * -0.03, E[1], E[2] - c * 0.03], at(pu, pv + 9, 3), col, 0.85) }
      pile(L2 - 2.6, -W2 + 3.2, 4.4, 4); pile(L2 - 2.6, -W2 + 5.6, 4.6, 3, true)
      barrel(su + sl * 0.5 - 0.9, vf + 0.7); barrel(su + sl * 0.5 - 1.75, vf + 0.65); barrel(su - sl * 0.02, vf + 0.6)
      const ku = su - sl * 0.06, kv = vf + 0.75, kf = g(ku - 1.6, kv)
      cyl(ku - 1.6, kv, kf, 0.45, 0.35, 10, '#5d5a55'); cyl(ku - 1.6, kv, kf + 0.32, 0.38, 0.5, 10, IRON, 0.5); glow(ku - 1.6, kv, kf + 0.08, 0.5, 0.2, 0.92); out.smoke.push([X(ku - 1.6, kv), base + kf + 1.1, Z(ku - 1.6, kv)])
      const au = -L2 + 1.6, av = W2 - 0.9, af = g(au, av)
      beam([au, af + 0.1, av], [au + 0.7, af + 2.1, av - 0.3], 0.17, IRON); beam([au + 0.2, af + 1.85, av - 0.95], [au + 1.1, af + 1.75, av + 0.45], 0.16, PLANK[3]); beam([au, af + 0.12, av], [au - 0.75, af + 0.55, av - 0.55], 0.15, IRON); beam([au, af + 0.12, av], [au + 0.35, af + 0.35, av + 0.95], 0.15, IRON)
      for (let i = 0; i < 4; i++) cyl(-L2 + 3.6, W2 - 0.9, g(-L2 + 3.6, W2 - 0.9) + i * 0.13, 0.55 - i * 0.05, 0.13, 12, i % 2 ? ROPE : '#a98c58')
      return base + y0 + 12
    }

    case 'factory': {
      // мастерские: каменный низ, фахверковый верх, навес с горнами вдоль улицы, фонарь на коньке, две тяжёлые трубы
      const D = W * 0.68, v0 = -W2 + D / 2, vf = v0 + D / 2, vb = v0 - D / 2, h1 = 3.9, h2 = 7, rise = st.flat ? 0 : D * 0.5, bays = Math.max(4, Math.round(L / 5))
      box(0, v0, -2.4, L, h1 + 2.4, D, st.stone); box(0, v0, -0.2, L + 0.3, 0.8, D + 0.3, st.stone); box(0, v0, h1, L - 0.06, h2 - h1, D + 0.1, st.wall)
      for (const [vv, q] of [[vf + 0.05, 1], [vb - 0.05, -1]]) { frame(-L2 + 0.05, L2 - 0.05, vv, h1, h2, 0, q, bays * 2); for (let i = 0; i < bays * 2; i++) if (i % 2 || q > 0) window_(-L2 + (L * (i + 0.5)) / (bays * 2), vv, h1 + 0.95, 1, 1.35, 0, q, i % 3 === 1 ? st.banner : undefined) }
      for (const q of [-1, 1]) { const e = q * (L2 - 0.03), a = at(e, vb - 0.05, h2), b = at(e, vf + 0.05, h2), t = at(e, v0, h2 + rise); if (q < 0) P.solid.tri(a, b, t, st.wall); else P.solid.tri(b, a, t, st.wall); frame(vb, vf, e, h1, h2, q, 0, 4); for (const o of [-0.25, 0.25]) { window_(e, v0 + o * D, h1 + 0.95, 1, 1.35, q, 0); window_(e, v0 + o * D, 1.4, 1, 1.3, q, 0) } if (!st.flat) window_(e, v0, h2 + rise * 0.28, 0.9, 1.1, q, 0) }
      roof(0, v0, h2, L, D, rise, false, 0.55, 0.6)
      // фонарь для света и дыма на коньке
      const fl = L * 0.42, fy = h2 + rise - 0.35
      if (!st.flat) box(0, v0, fy - 0.6, fl, 1.7, 1.5, st.timber); if (!st.flat) for (let i = 0; i < 9; i++) for (const q of [-1, 1]) box(-fl / 2 + (fl * (i + 0.5)) / 9, v0 + q * 0.77, fy + 0.2, fl / 9 - 0.25, 0.7, 0.06, GLASS)
      if (!st.flat) roof(0, v0, fy + 1.1, fl, 1.5, 0.8, false, 0.3, 0.35)
      // навес с рабочими местами
      const vp = W2 - 0.35, n = bays, yo = 3.75, yi = 2.75
      for (let i = 0; i <= n; i++) { const u = -L2 + 0.3 + ((L - 0.6) * i) / n; beam([u, g(u, vp) - 0.3, vp], [u, yi, vp], 0.26, st.timber); beam([u, yi + 0.05, vp], [u, yo, vf], 0.16, st.timber); for (const q of [-1, 1]) if (i + q >= 0 && i + q <= n) beam([u, yi - 0.9, vp], [u + q * 0.8, yi - 0.1, vp], 0.13, st.timber); box(u, vp, g(u, vp) - 0.3, 0.5, 0.5, 0.5, st.stone) }
      beam([-L2, yi, vp], [L2, yi, vp], 0.24, st.timber)
      { const A = at(-L2 - 0.3, vp + 0.45, yi - 0.02), B2 = at(L2 + 0.3, vp + 0.45, yi - 0.02), C2 = at(L2 + 0.3, vf, yo + 0.12), E = at(-L2 - 0.3, vf, yo + 0.12), lt = L / 2.4, lw = (vp - vf + 0.5) / 2.4; P.roof.tri(A, B2, C2, st.roof, 1, [0, 0, lt, 0, lt, lw]); P.roof.tri(A, C2, E, st.roof, 1, [0, 0, lt, lw, 0, lw]); const dn = (p: V): V => [p[0], p[1] - 0.12, p[2]]; face(dn(A), dn(B2), dn(C2), dn(E), at(0, vp, 60), st.timber, 0.6); face(A, B2, dn(B2), dn(A), at(0, vf, yi), st.timber) }
      for (let i = 0; i < n; i++) {
        const u = -L2 + 0.3 + ((L - 0.6) * (i + 0.5)) / n, v = (vf + vp) / 2 + 0.1, f = g(u, v)
        if (i % 3 === 1) gate(u, vf, 2.8, 2.4, 1, i === 1)
        else if (i % 3 === 0) { box(u, vf + 0.75, f - 0.3, 1.7, 1.15, 1.2, '#6f675e'); glow(u, vf + 0.8, f + 0.82, 1.1, 0.1, 0.7); box(u, vf + 0.45, f + 1.5, 1.7, 0.9, 0.7, '#5d564e'); for (const q of [-0.75, 0.75]) box(u + q, vf + 0.3, f + 0.8, 0.16, 0.8, 0.3, '#5d564e'); cyl(u + 1.5, v + 0.5, f, 0.24, 0.5, 9, PLANK[3]); box(u + 1.5, v + 0.5, f + 0.5, 0.75, 0.22, 0.26, IRON); barrel(u - 1.5, v + 0.5) }
        else { box(u, v, f + 0.75, 2.4, 0.1, 0.8, PLANK[0]); for (const q of [-1, 1]) box(u + q, v, f, 0.12, 0.78, 0.6, st.timber); box(u - 0.5, v, f + 0.85, 0.5, 0.12, 0.3, IRON); box(u + 0.5, v + 0.1, f + 0.85, 0.8, 0.06, 0.12, PLANK[2]); window_(u, vf, 1.35, 1.6, 1.3, 0, 1) }
      }
      for (const u of [-L * 0.36, L * 0.33]) { const v = v0 - D * 0.24, H = h2 + rise + 2.6; box(u, v, -1, 2, h2 + 1.2, 1.9, st.stone); box(u, v, h2, 1.6, H - h2, 1.5, st.stone); box(u, v, H, 1.95, 0.28, 1.85, st.stone); box(u, v, H + 0.28, 1.45, 0.5, 1.35, st.dark); for (const q of [-0.35, 0.35]) cyl(u + q, v, H + 0.78, 0.26, 0.65, 9, '#9a5a3c', 0.22); out.smoke.push([X(u, v), base + H + 1.7, Z(u, v)]) }
      return base + h2 + rise + 4.2
    }

    case 'lighthouse': {
      // маяк: гранёный цоколь, сужающийся ствол с поясами, галерея с перилами, стеклянная камера, домик смотрителя
      const r = Math.min(L, W) * 0.34, h = 24, N = 20, R = (y: number): number => r * (0.62 + 0.38 * Math.pow(1 - y / h, 1.5))
      cyl(0, 0, -2.5, r * 1.5, 3.4, 8, st.stone); cyl(0, 0, 0.9, r * 1.56, 0.3, 8, st.pillar)
      const steps = 12; for (let i = 0; i < steps; i++) { const a = (h * i) / steps, b = (h * (i + 1)) / steps; cyl(0, 0, 1.2 + a, R(a), h / steps, N, i % 4 === 2 ? st.banner : st.wall, R(b), false) }
      for (const y of [h * 0.32, h * 0.66]) cyl(0, 0, 1.2 + y, R(y) + 0.14, 0.28, N, st.stone)
      const ring = (a: number, d: number, y: number, su: number, sy: number, sv: number, col: string): void => P.solid.box(X(0, 0) + Math.cos(a) * d, base + y, Z(0, 0) + Math.sin(a) * d, su, sy, sv, col, a + Math.PI / 2)
      for (let i = 0; i < 7; i++) { const y = 3.6 + i * 2.7, a = rot + 0.8 + i * 1.35, d = R(y); ring(a, d - 0.03, y, 0.62, 1.15, 0.2, GLASS); for (const q of [-0.36, 0.36]) P.solid.box(X(0, 0) + Math.cos(a) * d - Math.sin(a) * q, base + y - 0.1, Z(0, 0) + Math.sin(a) * d + Math.cos(a) * q, 0.14, 1.35, 0.26, st.stone, a + Math.PI / 2); ring(a, d, y - 0.22, 0.95, 0.16, 0.42, st.stone); ring(a, d, y + 1.2, 0.95, 0.18, 0.34, st.stone) }
      const gy = h + 1.2, gr = R(h) + 1.15
      cyl(0, 0, gy - 1, R(h), 1, N, st.stone, gr - 0.1, false); cyl(0, 0, gy, gr, 0.25, N, st.stone)
      for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832; ring(a, gr - 0.14, gy + 0.25, 0.08, 1, 0.08, IRON) }
      for (const y of [0.7, 1.2]) for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * 6.2832; ring(a, (gr - 0.14) * Math.cos(Math.PI / 16), gy + y, gr * 0.4, 0.06, 0.06, IRON) }
      const lr = R(h) * 0.72
      cyl(0, 0, gy + 0.25, lr + 0.1, 0.8, 12, st.wall); P.glow.cyl(X(0, 0), base + gy + 1.1, Z(0, 0), lr * 0.55, 1.8, 12, '#ffffff')
      for (let i = 0; i < 12; i++) ring((i / 12) * 6.2832, lr, gy + 1.05, 0.1, 2.1, 0.1, IRON)
      cyl(0, 0, gy + 3.1, lr + 0.35, 0.18, 14, st.dark); cyl(0, 0, gy + 3.28, lr + 0.3, 1.0, 14, st.dark, lr * 0.62, false); cyl(0, 0, gy + 4.28, lr * 0.62, 0.9, 14, st.dark, 0.06, false); cyl(0, 0, gy + 5.0, 0.16, 0.32, 8, '#c9a24a'); box(0, 0, gy + 5.2, 0.07, 1.3, 0.07, IRON); box(0.35, 0, gy + 6, 0.8, 0.34, 0.04, st.banner)
      out.beacon.push([X(0, 0), base + gy + 2, Z(0, 0)])
      // вход и домик
      const dv = r * 1.32; box(0, dv, 1.2, 1.9, 2.9, 0.9, st.stone); box(0, dv + 0.42, 1.2, 1.1, 2.2, 0.14, PLANK[3]); for (const y of [1.7, 2.8]) box(0, dv + 0.51, y, 1, 0.1, 0.05, IRON)
      for (let i = 0; i < 6; i++) { const v = dv + 0.75 + i * 0.32; box(0, v, -1.2, 1.7, 2.35 - i * 0.2, 0.33, st.stone) }
      const hu = -L2 + 1.5, hv = -W2 + 1.6
      box(hu, hv, -2, 3.6, 4.6, 3.4, st.wall); box(hu, hv, -1, 3.8, 1.5, 3.6, st.stone)
      for (const q of [-1, 1]) { const a = at(hu + q * 1.8, hv - 1.7, 2.6), b = at(hu + q * 1.8, hv + 1.7, 2.6), t = at(hu + q * 1.8, hv, st.flat ? 2.6 : 4.3); if (q < 0) P.solid.tri(a, b, t, st.wall); else P.solid.tri(b, a, t, st.wall) }
      roof(hu, hv, 2.6, 3.6, 3.4, 1.7, false, 0.4, 0.35); window_(hu - 1.8, hv, 1, 0.8, 1, -1, 0, st.banner); window_(hu, hv - 1.7, 1, 0.8, 1, 0, -1, st.banner)
      box(hu + 0.9, hv - 0.5, 3, 0.6, 2.2, 0.6, st.stone); out.smoke.push([X(hu + 0.9, hv - 0.5), base + 5.5, Z(hu + 0.9, hv - 0.5)])
      return base + gy + 6.5
    }
  }
}
