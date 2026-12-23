import type { Bucket } from '../city3d'
import type { V3 } from './customCtx'
import { WALL } from './atlas'

/** Белая ярусная цитадель: кольца стен и домов поднимаются к двору, над ним — собор-дворец с великой башней. */
export interface CitadelParts { solid: Bucket; roof: Bucket; glow: Bucket }
export interface CitadelOut { beats: V3[][]; flags: V3[] }

const TIERS = [1, 0.84, 0.69, 0.55, 0.42, 0.31]

/** R — радиус подножия, м; fa — направление парадного входа. Возвращает высоту верхушки. */
export function buildCitadel(P: CitadelParts, x: number, z: number, R: number, fa: number, base: number, mobile: boolean, out: CitadelOut): number {
  const white = '#efece3', warm = '#dcd6c8', shade = '#c4beb2', slate = '#50647c', slate2 = '#62788f', gold = '#cfae5a', dark = '#262a36'
  const step = Math.max(8, R * 0.105) // высота яруса
  const N = mobile ? 40 : 72
  const at = (r: number, a: number, y: number): V3 => [x + Math.cos(a) * r, base + y, z + Math.sin(a) * r]
  // повтор случайности без общего генератора: город не меняется
  let seed = 977
  const rnd = (): number => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  /** Каменная грань с кладкой */
  const face = (a: V3, b: V3, c: V3, d: V3, u0: number, u1: number, col: string): void => {
    const uv = (p: V3, u: number): number[] => [u / 4, (p[1] - base) / 4, WALL.ashlar, 1]
    P.solid.triF(a, b, c, col, [0.8, 0.8, 1], [...uv(a, u0), ...uv(b, u1), ...uv(c, u1)], [0, 0, 0])
    P.solid.triF(a, c, d, col, [0.8, 1, 1], [...uv(a, u0), ...uv(c, u1), ...uv(d, u0)], [0, 0, 0])
  }
  /** Гранёное тело с центром в (r, a); n граней */
  const drum = (r: number, a: number, y: number, rad: number, h: number, n: number, col: string, rad2 = rad, top = true): void => {
    const [cx, , cz] = at(r, a, 0)
    for (let i = 0; i < n; i++) {
      const p = (k: number, q: number, yy: number): V3 => { const t = a + ((k + 0.5) / n) * 6.28319; return [cx + Math.cos(t) * q, base + yy, cz + Math.sin(t) * q] }
      face(p(i, rad, y), p(i + 1, rad, y), p(i + 1, rad2, y + h), p(i, rad2, y + h), (i / n) * 6.283 * rad, ((i + 1) / n) * 6.283 * rad, col)
      if (top) P.solid.tri([cx, base + y + h, cz], p(i + 1, rad2, y + h), p(i, rad2, y + h), warm)
    }
  }
  const spire = (r: number, a: number, y: number, rad: number, h: number, n: number, col = slate, flag = false): void => {
    const [cx, , cz] = at(r, a, 0), ro = a + Math.PI / n
    P.solid.cyl(cx, base + y, cz, rad, h * 0.12, n, col, rad * 0.8, false, ro)
    P.solid.cyl(cx, base + y + h * 0.12, cz, rad * 0.8, h * 0.88, n, slate2, 0, false, ro)
    P.solid.cyl(cx, base + y + h - 0.6, cz, 0.16, 2.2, 5, gold, 0.03)
    if (flag) out.flags.push([cx, base + y + h + 1.2, cz])
  }
  const slit = (r: number, a: number, y: number, w: number, h: number, lit = false): void => {
    const [cx, , cz] = at(r, a, 0)
    P.solid.box(cx, base + y, cz, 0.16, h, w, dark, a)
    if (lit) { const p = at(r + 0.12, a, 0); P.glow.box(p[0], base + y + 0.15, p[2], 0.06, h - 0.3, w * 0.72, '#ffffff', a) }
  }

  // ---------- кольца стен и террас ----------
  const half = 0.115 // полуширина парадной лестницы, радианы у подножия
  TIERS.forEach((k, i) => {
    const r = R * k, y0 = i * step, y1 = (i + 1) * step, thick = 2.2, foot = i ? r + 1.1 : r + 3.4
    for (let j = 0; j < N; j++) {
      const a0 = (j / N) * 6.28319, a1 = ((j + 1) / N) * 6.28319
      face(at(foot, a0, i ? y0 : -4), at(foot, a1, i ? y0 : -4), at(r, a1, y1), at(r, a0, y1), a0 * r, a1 * r, i % 2 ? white : warm)
      // пояс, парапет и мостовая террасы
      P.solid.quad(at(r + 0.45, a0, y1 - 0.5), at(r + 0.45, a1, y1 - 0.5), at(r + 0.45, a1, y1), at(r + 0.45, a0, y1), shade)
      P.solid.quad(at(r + 0.45, a0, y1), at(r + 0.45, a1, y1), at(r, a1, y1), at(r, a0, y1), white)
      const inner = i < TIERS.length - 1 ? R * TIERS[i + 1] : 0
      P.solid.quad(at(r, a0, y1), at(r, a1, y1), at(inner, a1, y1), at(inner, a0, y1), '#cfc8b8')
      const am = (a0 + a1) / 2, seg = (6.283 * r) / N
      const off = Math.abs(Math.atan2(Math.sin(am - fa), Math.cos(am - fa)))
      if (off > half / k + 0.02) {
        const m = Math.max(1, Math.round(seg / 3))
        for (let q = 0; q < m; q++) { const a = a0 + ((q + 0.5) / m) * (a1 - a0), p = at(r - 0.35, a, 0); P.solid.box(p[0], base + y1, p[2], 0.7, 1.5, seg / m * 0.58, white, a) }
      }
      if (!mobile && j % 2 === 0) slit(r + (foot - r) * 0.45 + 0.05, am, y0 + step * 0.52, 0.5, 1.9)
    }
    // башни на стене яруса
    const towers = [14, 12, 10, 8, 8, 6][i]
    for (let j = 0; j < towers; j++) {
      const a = fa + ((j + 0.5) / towers) * 6.28319, rad = Math.max(2.6, R * (0.036 - i * 0.003)), h = step * (i % 2 ? 1.5 : 1.35)
      drum(r, a, i ? y0 - 1 : -4, rad * 1.12, h + (i ? 1 : 4), 10, white, rad)
      drum(r, a, y0 + h, rad * 1.18, 2.2, 10, warm)
      if (j % 2 === 0) spire(r, a, y0 + h + 2.2, rad * 1.35, rad * 3.2, 10, slate, i % 2 === 0)
      else {
        for (let q = 0; q < 10; q++) { const t = (q / 10) * 6.283, c = at(r, a, 0); P.solid.box(c[0] + Math.cos(t) * rad * 1.08, base + y0 + h + 2.2, c[2] + Math.sin(t) * rad * 1.08, 0.5, 1.2, rad * 0.4, white, t) }
        out.beats.push([at(r, a, y0 + h + 2.2)])
      }
      if (!mobile) for (const t of [0.45, 0.75]) slit(r + rad * 1.05, a, y0 + h * t, 0.45, 1.8, true)
      // дозорный путь между башнями
      const next = fa + ((j + 1.5) / towers) * 6.28319, beat: V3[] = []
      for (let q = 0; q <= 5; q++) { const t = a + ((next - a) * (0.14 + 0.72 * q / 5)); beat.push(at(r - thick * 0.8, t, y1)) }
      const mid = (a + next) / 2, offm = Math.abs(Math.atan2(Math.sin(mid - fa), Math.cos(mid - fa)))
      if (offm > (half / k) + 0.1) out.beats.push(beat)
    }
    // дома на террасе: белый ряд под сизыми крышами
    if (i < TIERS.length - 1) {
      const r1 = R * TIERS[i + 1], room = r - r1, depth = Math.min(9, room * 0.46), rc = r1 + 1.4 + depth / 2
      let a = half / k + 0.05
      while (a < 6.28319 - half / k - 0.05) {
        const w = 7 + rnd() * 5, da = w / rc
        if (a + da > 6.28319 - half / k - 0.05) break
        const am = fa + a + da / 2
        if (rnd() < 0.16) {
          // сад на террасе
          for (let q = 0; q < 2; q++) { const p = at(rc + (q ? 1.8 : -1.5), am + (q ? 0.3 : -0.3) * da, 0), h = 4 + rnd() * 2.5; P.solid.cyl(p[0], base + y1, p[2], 0.22, h * 0.4, 5, '#5d4a35'); P.solid.cyl(p[0], base + y1 + h * 0.3, p[2], 1.7, h * 0.75, 7, '#4f7a3c', 0.3) }
        } else {
          const p = at(rc, am, 0), h = Math.min(step * 0.78, 5.5 + rnd() * 4), d = depth * (0.8 + rnd() * 0.2), ww = w - 0.5, col = rnd() < 0.5 ? white : warm
          P.solid.box(p[0], base + y1, p[2], d, h, ww, col, am)
          const co = Math.cos(am), si = Math.sin(am), e = 0.45, rh = 2.6 + rnd() * 1.6
          const V = (u: number, v: number, yy: number): V3 => [p[0] + u * co - v * si, base + y1 + yy, p[2] + u * si + v * co]
          const A = V(-d / 2 - e, -ww / 2, h), B = V(-d / 2 - e, ww / 2, h), C = V(d / 2 + e, ww / 2, h), D = V(d / 2 + e, -ww / 2, h), E = V(0, -ww / 2, h + rh), F = V(0, ww / 2, h + rh), rc2 = rnd() < 0.6 ? slate : slate2
          P.solid.quad(D, C, F, E, rc2); P.solid.quad(B, A, E, F, rc2); P.solid.tri(A, D, E, col); P.solid.tri(C, B, F, col)
          for (let f = 0; f < Math.floor(h / 3); f++) for (const v of [-0.27, 0.27]) {
            const q = V(d / 2 + 0.04, v * ww, 0)
            P.solid.box(q[0], base + y1 + 1 + f * 3, q[2], 0.1, 1.5, 0.95, dark, am)
            if (rnd() < 0.55) P.glow.box(q[0] + co * 0.06, base + y1 + 1.12 + f * 3, q[2] + si * 0.06, 0.06, 1.25, 0.7, '#ffffff', am)
          }
        }
        a += da
      }
    }
  })

  // ---------- парадная лестница: белый гребень от площади до верхнего двора ----------
  const H = TIERS.length * step, top = R * TIERS[TIERS.length - 1], sx = -Math.sin(fa), sz = Math.cos(fa)
  const start = R * 1.2, flights = TIERS.length, wide = R * half
  const S = (r: number, o: number, y: number): V3 => [x + Math.cos(fa) * r + sx * o, base + y, z + Math.sin(fa) * r + sz * o]
  const path: V3[] = []
  for (let i = 0; i < flights; i++) {
    const ro = i ? R * TIERS[i - 1] - 1.5 : start, ri = R * TIERS[i] - 1, y0 = i * step, y1 = (i + 1) * step
    const n = mobile ? 10 : 26, run = ro - ri
    for (let j = 0; j < n; j++) {
      const a = ro - (run * j) / n, b = ro - (run * (j + 1)) / n, h0 = y0 + (step * j) / n, h1 = y0 + (step * (j + 1)) / n
      P.solid.quad(S(a, -wide, h0), S(a, wide, h0), S(a, wide, h1), S(a, -wide, h1), shade)
      P.solid.quad(S(a, -wide, h1), S(a, wide, h1), S(b, wide, h1), S(b, -wide, h1), white)
    }
    for (const sd of [-1, 1]) {
      // щёки лестницы и площадки со стражей
      face(S(ro, sd * (wide + 1.4), i ? y0 - 1 : -4), S(ri, sd * (wide + 1.4), i ? y0 - 1 : -4), S(ri, sd * (wide + 1.4), y1 + 1.4), S(ro, sd * (wide + 1.4), y0 + 1.4), 0, run, white)
      P.solid.quad(S(ro, sd * wide, y0), S(ri, sd * wide, y1), S(ri, sd * wide, y1 + 1.4), S(ro, sd * wide, y0 + 1.4), warm)
      P.solid.quad(S(ro, sd * wide, y0 + 1.4), S(ri, sd * wide, y1 + 1.4), S(ri, sd * (wide + 1.4), y1 + 1.4), S(ro, sd * (wide + 1.4), y0 + 1.4), white)
      const g = S(ri, sd * (wide + 2.6), 0), rr = Math.hypot(g[0] - x, g[2] - z), ga = Math.atan2(g[2] - z, g[0] - x)
      drum(rr, ga, y0, 2.4, step + 5, 8, white)
      spire(rr, ga, y1 + 5, 3.1, 7.5, 8, slate, i % 2 === 1)
      out.beats.push([S(ri - 2, sd * (wide - 1), y1)])
    }
    path.push(S(ro, 0, y0), S(ri, 0, y1))
    // арка над выходом на ярус
    const arch = S(ri - 0.5, 0, 0)
    P.solid.box(arch[0], base + y1 + 6.2, arch[2], 2.2, 2.6, wide * 2 + 3, white, fa)
    for (let q = -3; q <= 3; q++) { const c = S(ri - 0.5, (q / 3.5) * wide, 0); P.solid.box(c[0], base + y1 + 8.8, c[2], 0.8, 1.2, wide * 0.17, white, fa) }
    for (const o of [-0.34, 0.34]) { const c = S(ri - 0.5, o * wide, 0); P.solid.box(c[0], base + y1, c[2], 1.6, 6.4, 1, warm, fa) }
    const cl = S(ri + 0.7, 0, 0)
    P.solid.box(cl[0], base + y1 + 6.4, cl[2], 0.1, 2.1, 2.6, '#a02c2a', fa)
  }
  out.beats.push(path)

  // ---------- верхний двор: дворец с контрфорсами, угловые башни, великая башня ----------
  const hall = top * 0.62, hh = step * 2.1
  drum(0, 0, H, hall * 1.12, 2.2, 8, warm)
  drum(0, 0, H + 2.2, hall, hh, 8, white)
  drum(0, 0, H + 2.2 + hh, hall * 1.05, 1.6, 8, warm)
  P.solid.cyl(x, base + H + 3.8 + hh, z, hall * 1.04, step * 1.1, 8, slate, hall * 0.42, false, Math.PI / 8)
  for (let i = 0; i < 8; i++) {
    const c = (i + 0.5) * 0.7854, d = i * 0.7854, flat = hall * Math.cos(Math.PI / 8)
    // высокие окна на гранях
    for (const o of [-0.24, 0, 0.24]) {
      const t = c - 0.3927 + 0.3927 + 0, p: V3 = [x + Math.cos(d + 0.7854) * (flat + 0.08) - Math.sin(d + 0.7854) * o * hall, 0, z + Math.sin(d + 0.7854) * (flat + 0.08) + Math.cos(d + 0.7854) * o * hall]
      void t
      P.solid.box(p[0], base + H + 5.5, p[2], 0.2, hh * 0.68, hall * 0.11, dark, d + 0.7854)
      P.glow.box(p[0] + Math.cos(d + 0.7854) * 0.14, base + H + 5.9, p[2] + Math.sin(d + 0.7854) * 0.14, 0.06, hh * 0.62, hall * 0.075, '#ffffff', d + 0.7854)
    }
    // контрфорс с пинаклем на каждом ребре и летящая арка
    const q = at(hall * 1.16, c, 0)
    P.solid.box(q[0], base + H, q[2], hall * 0.26, hh * 0.86, 1.6, white, c)
    P.solid.cyl(q[0], base + H + hh * 0.86, q[2], 1.3, hh * 0.42, 4, warm, 0, false, c + 0.785)
    P.solid.quad(at(hall * 1.2, c - 0.02, H + hh * 0.7), at(hall * 1.2, c + 0.02, H + hh * 0.7), at(hall * 0.98, c + 0.02, H + hh * 1.05), at(hall * 0.98, c - 0.02, H + hh * 1.05), white)
  }
  for (let i = 0; i < 4; i++) {
    const a = fa + (i + 0.5) * 1.5708, r = top * 0.82, rad = top * 0.105, h = step * (i % 3 === 0 ? 2.9 : 3.6)
    drum(r, a, H, rad * 1.15, h, 10, white, rad)
    drum(r, a, H + h, rad * 1.28, 2.6, 10, warm)
    spire(r, a, H + h + 2.6, rad * 1.45, rad * 4.6, 10, slate, true)
    for (let q = 0; q < 5; q++) slit(r + rad * 1.1, a + 0.0001, H + h * (0.15 + q * 0.17), 0.6, 2.2, true)
  }
  // великая башня: сужается ярусами, на каждом — галерея и золотой пояс
  let y = H + hh * 0.7, rad = hall * 0.4
  for (let i = 0; i < 4; i++) {
    const h = step * (2.3 - i * 0.28)
    drum(0, 0, y, rad, h, 8, white, rad * 0.88)
    for (let q = 0; q < 8; q++) {
      const a = q * 0.7854, f = rad * 0.94 * Math.cos(Math.PI / 8), p = at(f + 0.1, a, 0)
      P.solid.box(p[0], base + y + h * 0.24, p[2], 0.3, h * 0.5, rad * 0.2, dark, a)
      P.glow.box(p[0] + Math.cos(a) * 0.18, base + y + h * 0.27, p[2] + Math.sin(a) * 0.18, 0.06, h * 0.44, rad * 0.13, '#ffffff', a)
      const e = at(rad * 0.98, a + 0.3927, 0)
      P.solid.box(e[0], base + y, e[2], rad * 0.18, h * 1.05, rad * 0.14, warm, a + 0.3927)
      P.solid.cyl(e[0], base + y + h * 1.05, e[2], rad * 0.11, h * 0.26, 4, slate2, 0, false)
    }
    y += h
    drum(0, 0, y - 0.6, rad * 1.02, 1.5, 8, warm)
    drum(0, 0, y + 0.9, rad * 1.04, 0.35, 8, gold)
    out.beats.push([at(rad * 0.94, fa, y + 1.25)])
    rad *= 0.76
  }
  P.solid.cyl(x, base + y + 1, z, rad * 1.3, step * 3.4, 8, slate, 0, false, Math.PI / 8)
  const tip = y + 1 + step * 3.4
  P.solid.cyl(x, base + tip - 1.5, z, 0.35, 7, 6, gold, 0.05)
  out.flags.push([x, base + tip + 3, z])
  return base + tip + 6
}
