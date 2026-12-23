import * as THREE from 'three'
import type { Bucket } from '../city3d'
import { OVER, ROOF, WALL, WIN_RECT, type WinKind } from './atlas'
import type { HouseStyle, RoofForm } from './styles'

/** Коробка дома: цоколь по рельефу, этажи с окнами из атласа, щипцы и крыша. Мелочи (трубы, дворы, лавки) — в city3d.ts */

type P2 = [number, number]
type V3 = [number, number, number]

export interface HouseEdge { a: P2; b: P2; n: P2; len: number; hidden: boolean }
export interface HouseChunk { solid: Bucket; roof: Bucket; glow: Bucket }

/** Ось конька: u — вдоль дома, v — поперёк; u0..u1 и hw — наименьший описанный прямоугольник */
export interface HouseAxis {
  u0: number
  u1: number
  hw: number
  toUV: (p: P2) => P2
  fromUV: (u: number, v: number) => P2
}

export interface HouseShell {
  ch: HouseChunk
  r: P2[]
  edges: HouseEdge[]
  axis: HouseAxis
  base: number
  detail: number
  floors: number
  /** высота первого и верхних этажей, карниз = h0 + (floors − 1)·fh */
  h0: number
  fh: number
  jetty: number
  ground: number
  wall: number
  groundCol: string
  wallCol: string
  stone: string
  trim: string
  shutter: string
  frontage?: Pick<HouseStyle, 'front' | 'accent' | 'lanterns'>
  framed: boolean
  windows: WinKind | null
  /** есть ставни у этого дома */
  shutters: boolean
  arched: boolean
  door: number
  /** лавка на первом этаже вместо окон у двери */
  shop: boolean
  form: RoofForm
  rise: number
  over: number
  roofMat: number
  roofCol: string
  roofK: number
  seed: number
  heightAt: (x: number, z: number) => number
  flowers: (() => string) | null
}

export interface HouseResult {
  /** высота кровли над карнизом в точке (u, v) */
  roofY: (u: number, v: number) => number
  pitch: number
  /** полуширина по верхним этажам */
  hwTop: number
  form: RoofForm
}

const pack = (hex: string): number => parseInt(hex.slice(1), 16)
const shade = (hex: string, to: string, t: number): string => '#' + new THREE.Color(hex).lerp(new THREE.Color(to), t).getHexString()
const BAY = 2.7
export const baysOf = (len: number): number => Math.max(1, Math.min(9, Math.round(len / BAY)))

/** Контур наружу на d (свес и вынос этажа); на острых углах сдвиг ограничен */
export function offsetRing(r: P2[], d: number): P2[] {
  const o = r.reduce((s, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return s + x * v - u * y }, 0) > 0 ? 1 : -1
  return r.map((p, i) => {
    const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length]
    const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1
    const n1: P2 = [((p[1] - a[1]) / l1) * o, (-(p[0] - a[0]) / l1) * o], n2: P2 = [((b[1] - p[1]) / l2) * o, (-(b[0] - p[0]) / l2) * o]
    const m: P2 = [n1[0] + n2[0], n1[1] + n2[1]]
    const ml = Math.hypot(m[0], m[1]) || 1
    const k = Math.min(1.6, 1 / Math.max(0.35, (m[0] * n1[0] + m[1] * n1[1]) / ml))
    return [p[0] + (m[0] / ml) * d * k, p[1] + (m[1] / ml) * d * k]
  })
}

// Используем те же буферы квартала, что и у стен. Вход строим только на открытом фасаде.
function streetFront(h: HouseShell, top: number, rise: number): void {
  const { ch, axis, frontage: style, base, detail, trim, stone, floors } = h
  if (!style) return
  const { front, accent } = style
  const rot = Math.atan2(...axisDirection(axis))
  const middle = (axis.u0 + axis.u1) / 2
  if (front === 'windcatcher' && !rise && (floors > 1 || h.seed % 3 === 0)) {
    const [x,z] = axis.fromUV(middle, axis.hw * .45)
    ch.solid.box(x, top, z, 1.28, 2.45, 1.28, h.wallCol, rot)
    ch.solid.box(x, top + 2.45, z, 1.12, .72, 1.12, '#433c34', rot)
    ch.roof.box(x, top + 3.17, z, 1.52, .18, 1.52, accent, rot)
    if (detail) for (const u of [-.54,.54]) for (const v of [-.54,.54]) {
      const [a,b] = axis.fromUV(middle + u, axis.hw * .45 + v)
      ch.solid.box(a, top + 2.45, b, .18, .72, .18, h.wallCol, rot)
    }
  }
  if (!detail) return
  if (front === 'leaf' && rise) {
    const [x,z] = axis.fromUV(middle, 0)
    ch.roof.cyl(x, top + rise - .2, z, .28, 1.7, 5, accent, .02)
  }
  const edge = h.edges[h.door]
  if (!edge || edge.hidden || edge.len < 2.4) return
  const { a, b, n, len } = edge
  const angle = Math.atan2(b[1]-a[1], b[0]-a[0])
  const w = Math.min(4.6, len - .55), y = base + h.h0
  const box = (u: number, v: number, low: number, width: number, height: number, depth: number, color: string): void =>
    ch.solid.box((a[0]+b[0])/2 + u*Math.cos(angle) + n[0]*v, low,
      (a[1]+b[1])/2 + u*Math.sin(angle) + n[1]*v, width, height, depth, color, angle)
  if (front === 'gallery') {
    for (const sign of [-1,1]) {
      box(sign*w/2,.12,base,.24,h.h0,.26,accent)
      box(sign*w/2,.26,y-.55,.44,.28,.54,trim)
    }
    box(0,.3,y-.27,w+.58,.18,.72,accent)
    box(0,.38,y-.09,w+.82,.16,.9,h.roofCol)
  } else if (front === 'courtyard' || front === 'windcatcher') {
    for (const side of [-1,1]) {
      box(side*.98,.11,base,.32,2.52,.32,stone)
      for (let j=0;j<4;j++) box(side*.98,.13,base+.42+j*.56,.34,.2,.34,accent)
    }
    box(0,.16,base+2.52,2.42,.25,.45,accent)
  } else if (front === 'forge') {
    for (const side of [-1,1]) {
      box(side*w/2,.15,base-.12,.62,top-base,.56,stone)
      box(side*w/2,.26,base,.88,1.08,.8,trim)
    }
    box(0,.19,top-.24,w+.85,.38,.72,accent)
  } else if (front === 'quay') {
    // Выносная балка для подъёма товаров на чердак.
    box(0,.72,top-.4,.22,.24,1.64,trim)
    box(0,1.38,top-1.26,.065,.89,.065,'#49362c')
    box(0,.09,top-1.77,1.32,1.36,.16,accent)
  } else if (front === 'loggia' || front === 'leaf') {
    const floor = Math.min(y, top) - .45
    box(0,.38,floor,w,.19,.85,stone)
    if (floors > 1) box(0,.78,floor+.92,w,.13,.14,accent)
    for (const side of [-1,1]) {
      box(side*(w/2-.14),.68,base,.21,floor-base,.21,trim)
      if (floors > 1) box(side*(w/2-.14),.77,floor,.14,.95,.14,accent)
    }
    if (front === 'leaf') for (const side of [-1,1]) {
      const p = (u: number, v: number): V3 => [(a[0]+b[0])/2+u*Math.cos(angle)+n[0]*.7,v,(a[1]+b[1])/2+u*Math.sin(angle)+n[1]*.7]
      ch.solid.tri(p(side*(w/2-.14), floor-1.35),p(side*(w/2-.14),floor),p(0,floor),accent)
    }
  } else if (front === 'gable' || front === 'lodge') {
    for (const side of [-1,1]) {
      box(side*w/2,.16,base,.29,h.h0,.36,trim)
      box(side*w/2,.18,y-.66,.38,.3,.44,accent)
    }
    box(0,.19,y-.33,w+.6,.3,.43,trim)
    if (front === 'lodge') box(w/2,.37,base+.6,.62,1.55,.09,accent)
  }
  if (style.lanterns && h.seed % 3 !== 0) {
    box(w*.38,.32,base+2.35,.13,.1,.7,trim)
    const x=(a[0]+b[0])/2+w*.38*Math.cos(angle)+n[0]*.55
    const z=(a[1]+b[1])/2+w*.38*Math.sin(angle)+n[1]*.55
    ch.glow.cyl(x,base+1.93,z,.16,.42,5,'#fff0c8')
  }
}

function axisDirection(axis: HouseAxis): P2 {
  const a = axis.fromUV(axis.u0,0), b = axis.fromUV(axis.u1,0)
  return [b[1]-a[1], b[0]-a[0]]
}

export function buildHouseShell(h: HouseShell): HouseResult {
  const { ch, r, edges, base, detail, floors, h0, fh, seed, heightAt, axis } = h
  const { toUV, fromUV, u0, u1 } = axis
  const eave = h0 + (floors - 1) * fh
  const top = base + eave
  const trim = pack(h.trim), shut = pack(h.shutter)
  const tint: [number, number, number] = [trim, shut, seed % 977]
  const jetty = detail >= 1 && floors > 1 ? h.jetty : 0
  const upper = jetty > 0 ? offsetRing(r, jetty) : r
  const hwTop = axis.hw + jetty
  // фахверк и вынос делают дом шире — крыша считается по верхним этажам
  let form = h.form
  const area = Math.abs(r.reduce((s, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return s + x * v - u * y }, 0) / 2)
  if ((form === 'hip' || form === 'pyramid' || form === 'curved') && area < (u1 - u0) * axis.hw * 2 * 0.86) form = 'gable'
  const gabled = form === 'gable' || form === 'steep'
  const rise = form === 'flat' ? 0 : h.rise
  streetFront(h, top, rise)
  const pitch = rise / hwTop
  const topAt = (p: P2): number => top + (gabled ? Math.max(0, rise - Math.abs(toUV(p)[1]) * pitch) : 0)

  /** Участок стены от t0 до t1 стороны a→b между высотами, с плиткой атласа */
  const panel = (a: P2, b: P2, off: P2, t0: number, t1: number, y0: number, y1: number, col: string, uvx0: number, uvx1: number, v0: number, v1: number, wall: number, over: number, k0 = 1, k1 = 1, y1b = y1, v1b = v1): void => {
    const px = a[0] + (b[0] - a[0]) * t0 + off[0], pz = a[1] + (b[1] - a[1]) * t0 + off[1]
    const qx = a[0] + (b[0] - a[0]) * t1 + off[0], qz = a[1] + (b[1] - a[1]) * t1 + off[1]
    const A: V3 = [px, y0, pz], B: V3 = [qx, y0, qz], Cq: V3 = [qx, y1b, qz], D: V3 = [px, y1, pz]
    const o = over + 1
    ch.solid.triF(A, B, Cq, col, [k0, k0, k1], [uvx0, v0, wall, o, uvx1, v0, wall, o, uvx1, v1b, wall, o], tint)
    ch.solid.triF(A, Cq, D, col, [k0, k1, k1], [uvx0, v0, wall, o, uvx1, v1b, wall, o, uvx0, v1, wall, o], tint)
  }
  const flatQuad = (a: V3, b: V3, c: V3, d: V3, col: string, wall: number, w: number, ht: number, k = 1): void => {
    ch.solid.triF(a, b, c, col, [k, k, k], [0, 0, wall, 1, w, 0, wall, 1, w, ht, wall, 1], tint)
    ch.solid.triF(a, c, d, col, [k, k, k], [0, 0, wall, 1, w, ht, wall, 1, 0, ht, wall, 1], tint)
  }
  const Z: P2 = [0, 0]
  const winOver = h.windows ? (h.framed ? (h.shutters ? OVER.frameShutters : OVER.frameWindow) : h.shutters && h.windows !== 'tibet' && h.windows !== 'lattice' ? OVER.shutters : OVER[h.windows]) : h.framed ? OVER.frame : OVER.none
  const groundOver = h.windows ? (h.arched ? OVER.arched : h.shutters && h.windows === 'window' ? OVER.shutters : OVER[h.windows]) : OVER.none

  edges.forEach((e, i) => {
    const a = r[i], b = r[(i + 1) % r.length]
    const au = upper[i], bu = upper[(i + 1) % r.length]
    const n = baysOf(e.len)
    const win = !e.hidden && e.len > 1.9
    const shift = (seed + i * 37) % 50 // свои плитки у каждой стены: окна ночью горят вразнобой
    const ga = heightAt(a[0], a[1]), gb = heightAt(b[0], b[1])
    let low = Math.min(ga, gb) - .4
    // Узкая ложбина может пересечь середину цоколя между углами дома.
    for (let d = 1.5; d < e.len; d += 1.5)
      low = Math.min(low, heightAt(a[0] + (b[0] - a[0]) * d / e.len, a[1] + (b[1] - a[1]) * d / e.len) - .4)
    if (detail === 0) {
      // дальний план: одна плоскость на сторону, окна нарисованы по этажам
      // На ровном участке продолжаем стену в землю без второй пары треугольников.
      const foot = low < base - .85 ? base : low
      panel(a, b, Z, 0, 1, foot, top, h.wallCol, shift, shift + n, (foot - base) / h0, floors, h.wall, win ? winOver : OVER.none, 0.96, 0.82)
      if (foot === base) panel(a, b, Z, 0, 1, Math.min(low, base - 0.5), base, h.stone, 0, e.len / 2.7, 0, 1, WALL.rubble, OVER.none)
    } else {
      // первый этаж
      const doorBay = i === h.door ? Math.floor(n / 2) : -1
      const g1 = floors === 1 ? top - 0.45 : base + h0
      const v1 = (g1 - base) / h0
      const over = win ? (h.framed && h.ground === h.wall ? winOver : groundOver) : OVER.none
      if (doorBay >= 0) {
        const doorOver = h.shop && n === 1 ? OVER.shop : h.arched ? OVER.archDoor : OVER.door
        const t0 = doorBay / n, t1 = (doorBay + 1) / n
        const side = h.shop ? OVER.shop : over
        if (doorBay > 0) panel(a, b, Z, 0, t0, base, g1, h.groundCol, shift, shift + doorBay, 0, v1, h.ground, side, 0.9, 1)
        panel(a, b, Z, t0, t1, base, g1, h.groundCol, 0, 1, 0, v1, h.ground, doorOver, 0.9, 1)
        if (doorBay + 1 < n) panel(a, b, Z, t1, 1, base, g1, h.groundCol, shift + doorBay + 1, shift + n, 0, v1, h.ground, side, 0.9, 1)
      } else panel(a, b, Z, 0, 1, base, g1, h.groundCol, shift, shift + n, 0, v1, h.ground, over, 0.9, 1)
      if (floors === 1) {
        // тень под карнизом
        panel(a, b, Z, 0, 1, g1, top, h.groundCol, shift, shift + n, v1, 1, h.ground, over, 1, 0.58)
      } else {
        const y0 = base + h0, yb = top - 0.45, vb = 1 + (yb - y0) / fh
        panel(au, bu, Z, 0, 1, y0, yb, h.wallCol, shift, shift + n, 1, vb, h.wall, win ? winOver : h.framed ? OVER.frame : OVER.none)
        panel(au, bu, Z, 0, 1, yb, top, h.wallCol, shift, shift + n, vb, floors, h.wall, win ? winOver : h.framed ? OVER.frame : OVER.none, 1, 0.58)
        if (jetty > 0) {
          // низ нависающего этажа и торцы балок
          flatQuad([a[0], y0, a[1]], [b[0], y0, b[1]], [bu[0], y0, bu[1]], [au[0], y0, au[1]], h.trim, WALL.planks, e.len / 2.7, 0.2, 0.55)
          panel(au, bu, [e.n[0] * 0.03, e.n[1] * 0.03], 0, 1, y0 - 0.06, y0 + 0.14, h.trim, 0, e.len / 2.7, 0, 0.3, WALL.planks, OVER.none)
          if (detail >= 2 && !e.hidden) for (let k = 0; k <= n; k++) {
            const t = Math.max(0.04, Math.min(0.96, k / n))
            ch.solid.box(a[0] + (b[0] - a[0]) * t + e.n[0] * jetty * 0.5, y0 - 0.22, a[1] + (b[1] - a[1]) * t + e.n[1] * jetty * 0.5, 0.14, 0.2, jetty + 0.1, h.trim, Math.atan2(b[1] - a[1], b[0] - a[0]))
          }
        } else if (h.ground !== h.wall && !h.framed) panel(a, b, [e.n[0] * 0.05, e.n[1] * 0.05], 0, 1, y0 - 0.08, y0 + 0.1, shade(h.groundCol, '#ffffff', 0.2), 0, e.len / 2.7, 0, 0.2, WALL.ashlar, OVER.none)
      }
      // цоколь: идёт до земли; на склоне — ступенями
      const out = (d: number): P2 => [e.n[0] * d, e.n[1] * d]
      const ph = base + 0.45
      panel(a, b, out(0.09), 0, 1, low, ph, h.stone, 0, e.len / 2.2, 0, (ph - low) / 2.2, WALL.rubble, OVER.none, 0.75, 1, ph, (ph - low) / 2.2)
      if (!e.hidden) {
        const o = out(0.09)
        flatQuad([a[0] + o[0], ph, a[1] + o[1]], [b[0] + o[0], ph, b[1] + o[1]], [b[0], ph + 0.05, b[1]], [a[0], ph + 0.05, a[1]], shade(h.stone, '#ffffff', 0.18), WALL.ashlar, e.len / 2.2, 0.1)
        if (base - Math.min(ga, gb) > 0.9) {
          const steps = Math.max(2, Math.min(6, Math.round(e.len / 1.8)))
          for (let s = 0; s < steps; s++) {
            const t0 = s / steps, t1 = (s + 1) / steps
            const g0 = heightAt(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0), g1b = heightAt(a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)
            const y = Math.min(base - 0.1, Math.max(g0, g1b) + 0.4)
            if (y - Math.min(g0, g1b) < 0.45) continue
            const o2 = out(0.4)
            panel(a, b, o2, t0, t1, Math.min(g0, g1b) - 0.4, y, h.stone, 0, 0.8, 0, 0.6, WALL.rubble, OVER.none, 0.7, 0.95)
            const p = (t: number, d: number): V3 => [a[0] + (b[0] - a[0]) * t + e.n[0] * d, y, a[1] + (b[1] - a[1]) * t + e.n[1] * d]
            flatQuad(p(t0, 0.4), p(t1, 0.4), p(t1, 0.08), p(t0, 0.08), shade(h.stone, '#ffffff', 0.15), WALL.ashlar, 0.8, 0.2)
          }
        }
      }
    }
    // щипец: стороны делим на коньке, чтобы он вышел ровным
    if (gabled && rise > 0.05) {
      const va = toUV(au)[1], vb = toUV(bu)[1]
      const crosses = va > 0 !== vb > 0 && va !== vb
      const parts: P2[] = [au]
      if (crosses) { const t = va / (va - vb); parts.push([au[0] + (bu[0] - au[0]) * t, au[1] + (bu[1] - au[1]) * t]) }
      parts.push(bu)
      for (let s = 0; s + 1 < parts.length; s++) {
        const p = parts[s], q = parts[s + 1]
        const tp = topAt(p), tq = topAt(q)
        if (tp - top < 0.01 && tq - top < 0.01) continue
        const w = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2.7
        panel(p, q, Z, 0, 1, top, tp, h.wallCol, 0, w, floors, floors + (tp - top) / fh, h.wall, OVER.none, 0.78, 0.9, tq, floors + (tq - top) / fh)
      }
      // слуховое окошко в щипце
      if (crosses && detail >= 1 && !e.hidden && rise > 2.3 && h.windows) {
        const t = va / (va - vb)
        const w = Math.min(0.42, 1.2 / e.len), y = top + 0.1
        panel(au, bu, [e.n[0] * 0.04, e.n[1] * 0.04], t - w, t + w, y, y + Math.min(2.2, rise * 0.7), h.wallCol, shift, shift + 1, 0, 1, h.wall, OVER[h.windows], 0.88, 0.88)
      }
    }
    // вблизи у окон объём: подоконник, ставни, ящик с цветами
    if (detail >= 2 && win && h.windows) {
      const rot = Math.atan2(b[1] - a[1], b[0] - a[0])
      const sill = h.framed ? h.trim : shade(h.stone, '#ffffff', 0.25)
      for (let fl = 0; fl < floors; fl++) {
        const A = fl && jetty > 0 ? au : a, B = fl && jetty > 0 ? bu : b
        const ov = fl ? winOver : h.framed && h.ground === h.wall ? winOver : groundOver
        const kind: WinKind = ov === OVER.arched ? 'arched' : ov === OVER.shutters || ov === OVER.frameShutters ? 'shutters' : ov === OVER.frameWindow ? 'window' : h.windows
        const [x0, x1, y0, y1] = WIN_RECT[kind]
        const hh = fl ? fh : h0, by = fl ? base + h0 + (fl - 1) * fh : base
        if (by + y1 * hh > top - 0.15) continue
        for (let k = 0; k < n; k++) {
          if (fl === 0 && i === h.door && k === Math.floor(n / 2)) continue
          if (fl === 0 && h.shop && i === h.door) continue
          const t = (k + (x0 + x1) / 2) / n, ww = ((x1 - x0) * e.len) / n
          const cx = A[0] + (B[0] - A[0]) * t, cz = A[1] + (B[1] - A[1]) * t
          ch.solid.box(cx + e.n[0] * 0.09, by + y0 * hh - 0.14, cz + e.n[1] * 0.09, ww + 0.22, 0.09, 0.2, sill, rot)
          if (h.arched && ov === OVER.arched) ch.solid.box(cx + e.n[0] * 0.06, by + y1 * hh + 0.06, cz + e.n[1] * 0.06, ww * 0.5, 0.14, 0.14, sill, rot)
          if (kind === 'tibet') ch.solid.box(cx + e.n[0] * 0.14, by + y1 * hh + 0.08, cz + e.n[1] * 0.14, ww + 0.45, 0.1, 0.34, h.trim, rot)
          if (kind === 'shutters') {
            // распахнутые ставни стоят под углом к стене
            for (const s of [-1, 1]) {
              const edge = t + (s * (x1 - x0)) / 2 / n, wide = (ww * 0.48) / e.len
              const at = (tt: number, d: number, y: number): V3 => [A[0] + (B[0] - A[0]) * tt + e.n[0] * d, y, A[1] + (B[1] - A[1]) * tt + e.n[1] * d]
              ch.solid.quad(at(edge, 0.05, by + y0 * hh), at(edge + s * wide, 0.2, by + y0 * hh), at(edge + s * wide, 0.2, by + y1 * hh), at(edge, 0.05, by + y1 * hh), h.shutter, 0.92)
            }
          }
          if (h.flowers && fl === Math.min(1, floors - 1)) {
            ch.solid.box(cx + e.n[0] * 0.2, by + y0 * hh - 0.3, cz + e.n[1] * 0.2, ww + 0.1, 0.17, 0.24, '#6b4a2c', rot)
            ch.solid.box(cx + e.n[0] * 0.2, by + y0 * hh - 0.13, cz + e.n[1] * 0.2, ww, 0.14, 0.2, h.flowers(), rot)
          }
        }
      }
    }
  })

  // ---------- крыша ----------
  const roofY = (u: number, v: number): number => {
    if (form === 'flat') return 0
    const across = rise - Math.abs(v) * pitch
    return gabled ? across : Math.min(across, Math.min(u - u0, u1 - u) * pitch)
  }
  const result: HouseResult = { roofY, pitch, hwTop, form }
  const roofTint: [number, number, number] = [0, 0, seed % 977]
  const roofTri = (a: V3, b: V3, c: V3, uv: number[], k = h.roofK): void => {
    const M = h.roofMat
    ch.roof.triF(a, b, c, h.roofCol, [k, k, k], [uv[0], uv[1], M, 1, uv[2], uv[3], M, 1, uv[4], uv[5], M, 1], roofTint)
  }
  const edgeCol = shade(h.roofCol, '#000000', 0.4)
  /** Торец кровли: полоса под кромкой даёт крыше толщину */
  const fascia = (a: V3, b: V3): void => {
    const d = h.roofMat === ROOF.thatch || h.roofMat === ROOF.turf ? 0.34 : 0.16
    ch.solid.quad([a[0], a[1] - d, a[2]], [b[0], b[1] - d, b[2]], b, a, edgeCol)
  }
  const T = 1.6 // метров в плитке кровли

  if (form === 'flat') {
    const tr = THREE.ShapeUtils.triangulateShape(upper.map(([x, z]) => new THREE.Vector2(x, z)), [])
    const col = shade(h.roofCol, h.wallCol, 0.35)
    for (const [i, j, m] of tr) {
      const P = (q: P2): V3 => [q[0], top, q[1]]
      ch.roof.triF(P(upper[i]), P(upper[j]), P(upper[m]), col, [0.95, 0.95, 0.95], [upper[i][0] / 2.4, upper[i][1] / 2.4, ROOF.slab, 1, upper[j][0] / 2.4, upper[j][1] / 2.4, ROOF.slab, 1, upper[m][0] / 2.4, upper[m][1] / 2.4, ROOF.slab, 1], roofTint)
    }
    // парапет по краю крыши
    if (detail >= 1) upper.forEach((a, i) => {
      const b = upper[(i + 1) % upper.length], e = edges[i]
      ch.solid.box((a[0] + b[0]) / 2 - e.n[0] * 0.16, top - 0.05, (a[1] + b[1]) / 2 - e.n[1] * 0.16, e.len + 0.32, 0.55, 0.32, shade(h.wallCol, '#000000', 0.08), Math.atan2(b[1] - a[1], b[0] - a[0]))
      ch.solid.box((a[0] + b[0]) / 2 - e.n[0] * 0.14, top + 0.5, (a[1] + b[1]) / 2 - e.n[1] * 0.14, e.len + 0.4, 0.09, 0.42, h.trim, Math.atan2(b[1] - a[1], b[0] - a[0]))
    })
    return result
  }

  const ridgeBox = (ra: number, rb: number, y: number): void => {
    if (detail < 1 || rb - ra < 0.6) return
    const a = fromUV(ra + 0.05, 0), c = fromUV(rb - 0.05, 0)
    ch.solid.box((a[0] + c[0]) / 2, y - 0.09, (a[1] + c[1]) / 2, Math.hypot(c[0] - a[0], c[1] - a[1]), 0.2, 0.28, edgeCol, Math.atan2(c[1] - a[1], c[0] - a[0]))
  }
  const over = h.over
  const slope = Math.sqrt(1 + pitch * pitch)

  if (gabled) {
    const ring = offsetRing(upper, over)
    const uv = ring.map(toUV)
    const P = (q: P2): V3 => { const w = fromUV(q[0], q[1]); return [w[0], top + rise - Math.abs(q[1]) * pitch + 0.03, w[1]] }
    let rU0 = 1e9, rU1 = -1e9
    for (const sgn of [1, -1]) {
      const half = clipSide(uv, sgn)
      for (const q of half) if (Math.abs(q[1]) < 1e-4) { rU0 = Math.min(rU0, q[0]); rU1 = Math.max(rU1, q[0]) }
      if (half.length < 3) continue
      const tris = THREE.ShapeUtils.triangulateShape(half.map(([u, v]) => new THREE.Vector2(u, v)), [])
      for (const [i, j, m] of tris) {
        const A = half[i], B = half[j], D = half[m]
        roofTri(P(A), P(B), P(D), [A[0] / T, (Math.abs(A[1]) * slope) / T, B[0] / T, (Math.abs(B[1]) * slope) / T, D[0] / T, (Math.abs(D[1]) * slope) / T])
      }
    }
    if (detail >= 1) uv.forEach((a, i) => {
      const b = uv[(i + 1) % uv.length]
      if (a[1] > 0 !== b[1] > 0 && a[1] !== b[1]) {
        const t = a[1] / (a[1] - b[1]), m: P2 = [a[0] + (b[0] - a[0]) * t, 0]
        fascia(P(a), P(m)); fascia(P(m), P(b))
      } else fascia(P(a), P(b))
    })
    ridgeBox(rU0, rU1, top + rise + 0.03)
    return result
  }

  // вальмовая, шатровая и изогнутая кровли — по прямоугольнику
  const curved = form === 'curved'
  const jr = over + jetty
  const a0 = u0 - jr, a1 = u1 + jr, hv = hwTop + over
  const eaveY = top - over * pitch * (curved ? 0.25 : 0.7) + 0.03
  const topY = top + rise + 0.03
  const run = form === 'pyramid' ? (a1 - a0) / 2 : Math.min(hv, (a1 - a0) / 2)
  const hvv = form === 'pyramid' && a1 - a0 > hv * 2.4 ? hv * 1.2 : run
  const r0 = a0 + hvv, r1 = a1 - hvv
  const V = (u: number, v: number, y: number): V3 => { const w = fromUV(u, v); return [w[0], y, w[1]] }
  // углы свеса по кругу и соответствующие им концы конька
  const corners: P2[] = [[a0, -hv], [a1, -hv], [a1, hv], [a0, hv]]
  const ridge: P2[] = [[r0, 0], [r1, 0], [r1, 0], [r0, 0]]
  const lift = curved ? Math.min(0.65, rise * 0.3) : 0
  const f = 0.52
  const mid = corners.map((c, i): P2 => [c[0] + (ridge[i][0] - c[0]) * f, c[1] + (ridge[i][1] - c[1]) * f])
  const midY = eaveY + (topY - eaveY) * 0.34
  const len = Math.hypot(hv, topY - eaveY)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    const c0 = corners[i], c1 = corners[j]
    const along = (p: P2): number => (i % 2 === 0 ? p[0] : p[1]) / T
    if (!curved) {
      const A = V(c0[0], c0[1], eaveY), B = V(c1[0], c1[1], eaveY), Cq = V(ridge[j][0], ridge[j][1], topY), D = V(ridge[i][0], ridge[i][1], topY)
      roofTri(A, B, Cq, [along(c0), len / T, along(c1), len / T, along(ridge[j]), 0])
      if (Math.abs(ridge[i][0] - ridge[j][0]) > 0.01) roofTri(A, Cq, D, [along(c0), len / T, along(ridge[j]), 0, along(ridge[i]), 0])
      if (detail >= 1) {
        fascia(A, B)
        // накосные рёбра вальмы
        if (detail >= 2) { const l = h.roofCol; ch.solid.quad(A, D, [D[0], D[1] + 0.12, D[2]], [A[0], A[1] + 0.14, A[2]], shade(l, '#000000', 0.3)) }
      }
    } else {
      const cm: P2 = [(c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2]
      const A = V(c0[0], c0[1], eaveY + lift), M = V(cm[0], cm[1], eaveY), B = V(c1[0], c1[1], eaveY + lift)
      const m0 = V(mid[i][0], mid[i][1], midY), m1 = V(mid[j][0], mid[j][1], midY)
      const low = (len * (1 - f)) / T + len / T * f, up = (len * (1 - f)) / T
      roofTri(A, M, m0, [along(c0), low, along(cm), low, along(mid[i]), up])
      roofTri(M, m1, m0, [along(cm), low, along(mid[j]), up, along(mid[i]), up])
      roofTri(M, B, m1, [along(cm), low, along(c1), low, along(mid[j]), up])
      const D = V(ridge[i][0], ridge[i][1], topY), Cq = V(ridge[j][0], ridge[j][1], topY)
      roofTri(m0, m1, Cq, [along(mid[i]), up, along(mid[j]), up, along(ridge[j]), 0])
      if (Math.abs(ridge[i][0] - ridge[j][0]) > 0.01) roofTri(m0, Cq, D, [along(mid[i]), up, along(ridge[j]), 0, along(ridge[i]), 0])
      if (detail >= 1) { fascia(A, M); fascia(M, B) }
    }
  }
  ridgeBox(r0, r1, topY)
  if (detail >= 1 && curved) for (const u of [r0, r1]) { const [x, z] = fromUV(u, 0); ch.solid.cyl(x, topY - 0.05, z, 0.16, 0.65, 4, edgeCol, 0.03) }
  if (detail >= 1 && form === 'pyramid') { const [x, z] = fromUV((r0 + r1) / 2, 0); ch.solid.cyl(x, topY, z, 0.09, 0.9, 5, '#c9a64a', 0.01) }
  return result
}

/** Часть контура по одну сторону конька (координаты u, v) */
function clipSide(r: P2[], sign: number): P2[] {
  const out: P2[] = []
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length]
    const da = a[1] * sign, db = b[1] * sign
    if (da >= 0) out.push(a)
    if (da > 0 !== db > 0 && da !== db) {
      const t = da / (da - db)
      out.push([a[0] + (b[0] - a[0]) * t, 0])
    }
  }
  return out
}
