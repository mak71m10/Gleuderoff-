import * as THREE from 'three'
import { WALL } from './atlas'
import type { Bucket, PlanScene } from '../city3d'
import type { P2, V3, StylePalette } from './customCtx'

interface Chunk { solid: Bucket; roof: Bucket; glow: Bucket }
interface Line { r: P2[]; w: number }
type Height = (x: number, z: number) => number
interface PlanGate { x: number; y: number; dx: number; dy: number; w: number; main: number }
type WallScene = Pick<PlanScene, 'tower' | 'style' | 'citadel'> & { gates?: PlanGate[] }
interface FootprintOptions {
  material?: string
  wallLines: Line[]
  roads: Line[]
  heightAt: Height
  fillLine: (r: P2[], w: number, v: number) => void
  fillPoly: (r: P2[], v: number) => void
  hasWater: boolean
  bridgeList: { a: P2; ux: number; uz: number; L: number; w: number }[]
  S: WallScene
  k: number
  orcCamp: boolean
  type: string
  /** Размах укреплений: 0 — застава и городок, 1 — город, 2 — большой город, 3 — столица, 4 — великая столица */
  rank: number
}

type Climb = { ax: number; az: number; bx: number; bz: number; w: number; ya: number; yb: number }
interface WallOptions extends Pick<FootprintOptions, 'wallLines' | 'heightAt' | 'S' | 'orcCamp' | 'type' | 'rank'>,
  Pick<ReturnType<typeof planWalls>, 'gatesOn' | 'waterOn' | 'spansOf' | 'wallProfile' | 'cornerTowers' | 'gateRoad' | 'gateAt' | 'outworks'> {
  bridgeAt: (x: number, z: number) => number | null
  st: StylePalette
  abandoned: boolean
  detail: number
  chunkAt: (x: number, z: number) => Chunk
  centerOf: (r: P2[]) => P2
  mixHex: (a: string, b: string, t: number) => string
  crenel: (chunk: Chunk, a: P2, b: P2, y: number, col: string, t: number, step?: number) => void
  addStair: (sx: number, sz: number, ex: number, ez: number, w: number, hEnd: number, c1: string, c2: string, tail: number, chk?: number[], okWall?: boolean) => boolean
  climbs: Climb[]
  scene: THREE.Scene
  solidMat: THREE.Material
  disposable: { dispose: () => void }[]
  newBucket: () => Bucket
}

// полуширина арки вдоль стены, чтобы косой проезд/мост целиком проходил через толщу стены
const gateSpan = (ux: number, uz: number, nx: number, nz: number, rd: { dx: number; dz: number; e: number }, depth: number): number => {
  const px = -rd.dz, pz = rd.dx
  const sp = Math.max(0.5, Math.abs(ux * px + uz * pz)), cp = Math.abs(nx * px + nz * pz)
  return Math.min(9, Math.max(2.2, (rd.e + depth * cp) / sp))
}

/** Высота прясла и поперечник надвратной башни по рангу */
export const WALL_HEIGHT = [7, 8.6, 10.6, 13.5, 20]
const gateTower = (rank: number): number => 4.8 + rank * 0.75
/** Захаб перед воротами: длина вылета и толщина его стен */
const OUTWORK = { len: 11, th: 1.8 }
/** Дозорный путь: ломаная по верху стены или одна точка на башне */
export type Beat = [number, number, number][]

export function planWalls({ rank, material, wallLines, roads, heightAt, fillLine, fillPoly, hasWater, bridgeList, S, k, orcCamp, type }: FootprintOptions) {
  const wallProfile = (w: Line, index: number) => {
    const citadel = index === S.citadel
    const wood = orcCamp ? S.style !== 'orc-camp-teeth' || !citadel
      : material === 'частокол' || !material && (S.style === 'viking' || S.style === 'norse')
    const earth = !citadel && !wood && (material === 'земляной вал' || !material && ['orda', 'kogal', 'tavar'].includes(S.style))
    return {
      wood, earth, shrineFence: orcCamp && type === 'temple',
      thickness: earth ? 8 : wood ? 1.4 : Math.max(1.8, Math.min(3.2, w.w / 2)) + rank * 0.45,
      towerR: Math.max(2.4, Math.min(4.4, S.tower / k * 0.9)) * (1 + rank * 0.16),
    }
  }
  // ---------- стены: где ворота, что занято ----------
  const segCross = (a: P2, b: P2, c: P2, d: P2): number | null => {
    const r = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0])
    if (Math.abs(r) < 1e-6) return null
    const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / r
    const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / r
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null
  }
  // дорога через ворота: направление наружу, полуширина проезда поперёк дороги и смещение оси дороги от точки ворот
  const planned = (S.gates ?? []).map(g => ({ ...g, x: g.x / k, z: g.y / k, w: g.w / k }))
  const gateAt = (x: number, z: number) => planned.find(g => Math.hypot(g.x - x, g.z - z) < 0.4)
  const gateRoad = (cx: number, cz: number, nx: number, nz: number): { dx: number; dz: number; e: number; off: number } => {
    const gate = gateAt(cx, cz)
    const length = gate && Math.hypot(gate.dx, gate.dy)
    if (gate && length) return { dx: gate.dx / length, dz: gate.dy / length, e: Math.max(2.2, gate.w / 2 + 0.16), off: 0 }
    let best = 1e9, dx = nx, dz = nz, e = 2.2
    for (const q of roads) for (let s = 1; s < q.r.length; s++) {
      const a = q.r[s - 1], b = q.r[s], L = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (L < 0.01) continue
      const ex = (b[0] - a[0]) / L, ez = (b[1] - a[1]) / L
      const t = Math.max(0, Math.min(L, (cx - a[0]) * ex + (cz - a[1]) * ez))
      const d = Math.hypot(cx - a[0] - ex * t, cz - a[1] - ez * t)
      if (d < best - 0.01) { best = d; dx = ex; dz = ez; e = THREE.MathUtils.clamp(q.w / 2 - 0.15, 1.4, 5) }
    }
    let off = 0, bridge: FootprintOptions['bridgeList'][number] | null = null
    for (const B of bridgeList) {
      const px = cx - B.a[0], pz = cz - B.a[1], d = px * B.ux + pz * B.uz
      if (d < -3 || d > B.L + 3 || Math.abs(-px * B.uz + pz * B.ux) > B.w / 2 + 1) continue
      bridge = B; dx = B.ux; dz = B.uz
    }
    if (dx * nx + dz * nz < 0) { dx = -dx; dz = -dz }
    if (bridge) {
      // створки встают у перил, внутри настила: весь настил остаётся проходом
      e = Math.max(2.2, bridge.w / 2 - 0.65)
      off = (cx - bridge.a[0]) * -dz + (cz - bridge.a[1]) * dx
    }
    return { dx, dz, e, off }
  }
  const openingWidth = (a: P2, b: P2, len: number, distance: number, thickness: number, wood: boolean) => {
    if (wood) return 4.2
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len
    return gateSpan(ux, uz, -uz, ux, gateRoad(a[0] + ux * distance, a[1] + uz * distance, -uz, ux), (thickness + 3.4) / 2)
  }
  const GATE = 4.2
  const roadSegments = roads.flatMap(({ r }) => r.slice(1).map((b, i) => ({ a: r[i], b })))
  const crossingCache = new Map<P2, number[]>()

  const gatesOn = (a: P2, b: P2, len: number): number[] => {
    const cached = crossingCache.get(a)
    if (cached) return cached
    const hits: number[] = []
    // Координаты плана округлены до десятых пикселя. Проецируем их
    // на соответствующее прясло, затем добавляем прочие пересечения.
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len
    for (const g of planned) {
      const along = (g.x - a[0]) * ux + (g.z - a[1]) * uz
      const across = (g.z - a[1]) * ux - (g.x - a[0]) * uz
      if (along >= 0 && along <= len && Math.abs(across) < 0.4) hits.push(along)
    }
    for (const road of roadSegments) {
      const t = segCross(a, b, road.a, road.b)
      if (t !== null && !hits.some(d => Math.abs(d - t * len) < 3)) hits.push(t * len)
    }
    hits.sort((m, n) => m - n)
    crossingCache.set(a, hits)
    return hits
  }
  // водяные ворота: участки, где стена переходит реку поперёк (вдоль берега по воде стену не режем)
  const waterOn = (a: P2, b: P2, len: number): [number, number][] => {
    if (!hasWater || len < 2) return []
    const out: [number, number][] = [], st = 1.5, n = Math.ceil(len / st)
    let w0 = -1
    for (let j = 0; j <= n; j++) {
      const f = (len * j) / n, wet = heightAt(a[0] + ((b[0] - a[0]) * f) / len, a[1] + ((b[1] - a[1]) * f) / len) < -0.2
      if (wet && w0 < 0) w0 = f
      if ((!wet || j === n) && w0 >= 0) { const w1 = wet ? f : f - len / n; if (w1 - w0 > 2 && w1 - w0 < 40) out.push([w0, w1]); w0 = -1 }
    }
    // если реку здесь уже переходит мост с дорогой — это обычные ворота, не водяные
    return out.filter(([w0, w1]) => !gatesOn(a, b, len).some((g) => g > w0 - GATE && g < w1 + GATE))
  }
  const spansOf = (a: P2, b: P2, gates: number[], len: number, wet: [number, number][], th: number, wood: boolean): [number, number][] => {
    const cuts = gates.map((g): [number, number] => {
      const width = openingWidth(a, b, len, g, th, wood)
      return [g - width, g + width]
    })
    for (const [w0, w1] of wet) cuts.push([w0 - 1.2, w1 + 1.2])
    cuts.sort((m, n) => m[0] - n[0])
    const spans: [number, number][] = []
    let cur = 0
    for (const [c0, c1] of cuts) { if (c0 > cur) spans.push([cur, c0]); cur = Math.max(cur, c1) }
    if (cur < len) spans.push([cur, len])
    return spans
  }
  const gatePts: P2[] = []
  const outworks: P2[] = []
  const towerSpots: { x: number; z: number; r: number }[] = []
  const cornerTowers = new Set<P2>()
  wallLines.forEach((w, index) => {
    const { thickness: th, towerR, wood, shrineFence } = wallProfile(w, index)
    w.r.forEach((a, i) => {
      const b = w.r[(i + 1) % w.r.length], len = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (len < 0.5) return
      const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len
      const gates = gatesOn(a, b, len)
      for (const [s0, s1] of spansOf(a, b, gates, len, waterOn(a, b, len), th, wood)) {
        const half = th / 2 + 0.3
        const point = (d: number, off: number): P2 => [a[0] + ux * d - uz * off, a[1] + uz * d + ux * off]
        fillPoly([point(s0, -half), point(s1, -half), point(s1, half), point(s0, half)], -1)
      }
      for (const g0 of gates) {
        const cx = a[0] + ux * g0, cz = a[1] + uz * g0
        if (gatePts.some(([x, z]) => Math.hypot(x - cx, z - cz) < 3)) continue
        gatePts.push([cx, cz])
        if (shrineFence) continue
        const opening = openingWidth(a, b, len, g0, th, wood)
        const rad = wood ? 1.3 : gateTower(rank) / 2
        for (const side of [-1, 1]) {
          const d = side * (wood ? 4 : opening + rad)
          const x = cx + ux * d, z = cz + uz * d
          // Прямоугольник опоры точно примыкает к проезду.
          const depth = wood ? 1.3 : (th + 3.4) / 2
          const point = (u: number, v: number): P2 => [x + ux * u - uz * v, z + uz * u + ux * v]
          fillPoly([point(-rad, -depth), point(rad, -depth), point(rad, depth), point(-rad, depth)], -1)
          towerSpots.push({ x, z, r: rad + 0.65 })
        }
        // захаб: перед главными воротами большого города, если снаружи суша и дорога выходит прямо
        if (!wood && rank >= 2 && index !== S.citadel) {
          const g = gateAt(cx, cz)
          const c = w.r.reduce((q, p) => [q[0] + p[0] / w.r.length, q[1] + p[1] / w.r.length], [0, 0])
          const vs = (c[0] - cx) * -uz + (c[1] - cz) * ux >= 0 ? -1 : 1
          const nx = -uz * vs, nz = ux * vs, rd = gateRoad(cx, cz, nx, nz)
          const at = (u: number, v: number): P2 => [cx + ux * u + nx * v, cz + uz * u + nz * v]
          const far = (th + 3.4) / 2 + OUTWORK.len
          const flat = [0, 0.5, 1].every((t) => Math.abs(heightAt(...at(0, far * t)) - heightAt(cx, cz)) < 1.6 && heightAt(...at(0, far * t)) > 0.3)
          if ((g?.main || rank >= 4) && flat && rd.dx * nx + rd.dz * nz > 0.94 && !bridgeList.some((B) => Math.hypot(B.a[0] - cx, B.a[1] - cz) < B.L + 20)) {
            outworks.push([cx, cz])
            for (const side of [-1, 1]) {
              const u = side * (opening + 1)
              fillPoly([at(u - 1, 0), at(u + 1, 0), at(u + 1, far), at(u - 1, far)], -1)
              for (const t of [0.4, 0.7, 1]) towerSpots.push({ x: at(u, far * t)[0], z: at(u, far * t)[1], r: 3 })
            }
          }
        }
      }
    })
    w.r.forEach((a, i) => {
      const previous = w.r[(i + w.r.length - 1) % w.r.length]
      if (Math.hypot(a[0] - previous[0], a[1] - previous[1]) < 0.5 && i !== 0) return
      if (shrineFence || wood && i % 3 !== 0 && index !== S.citadel) return
      if (gatePts.some(([x, z]) => Math.hypot(x - a[0], z - a[1]) < GATE + towerR + 0.8)) return
      cornerTowers.add(a)
      fillLine([a, [a[0] + 0.1, a[1]]], towerR * 2, -1)
      towerSpots.push({ x: a[0], z: a[1], r: towerR + 0.8 })
    })
  })
  return { gatesOn, waterOn, spansOf, gatePts, towerSpots, wallProfile, cornerTowers, gateRoad, gateAt, outworks }
}

export function buildWalls({
  wallLines, heightAt, S, orcCamp, type, gatesOn, waterOn, spansOf, wallProfile, cornerTowers, gateRoad, gateAt, outworks, rank,
  bridgeAt, st, abandoned, detail, chunkAt, centerOf, mixHex, crenel, addStair,
  climbs, scene, solidMat, disposable, newBucket,
}: WallOptions) {
  const flagSites: [number, number, number][] = []
  const beats: Beat[] = []
  const dwStyle = S.style === 'dwarf' || S.style === 'deep'
  const gnStyle = S.style === 'gnome'
  const elStyle = S.style === 'elf' || S.style === 'silva'
  const noronado = S.style === 'noronado'
  // ---------- водяные ворота: опоры у берегов, свод над рекой и опущенная решётка до воды ----------
  const waterGate = (a: P2, ux: number, uz: number, w0: number, w1: number, th: number, wh: number, col: string, wood: boolean): void => {
    const rot = Math.atan2(uz, ux), span = w1 - w0 + 2.4, m = (w0 + w1) / 2
    const cx = a[0] + ux * m, cz = a[1] + uz * m, ch = chunkAt(cx, cz)
    const arch = 3.6 // высота проёма над водой — лодка проходит, когда решётку поднимут
    for (const sd of [-1, 1]) {
      const px = cx + ux * sd * (span / 2), pz = cz + uz * sd * (span / 2), py = Math.min(heightAt(px, pz), -0.6)
      ch.solid.box(px, py - 2, pz, 2.4, wh + 2 - py, th + 1.2, mixHex(col, '#000', 0.06), rot)
    }
    ch.solid.box(cx, arch, cz, span, wh - arch, th, col, rot)
    ch.solid.box(cx, arch - 0.5, cz, span, 0.5, th + 0.4, mixHex(col, '#000', 0.18), rot)
    if (!wood && detail >= 1) for (const sd of [1, -1]) crenel(ch, [cx - ux * (span / 2) + -uz * (th / 2) * sd, cz - uz * (span / 2) + ux * (th / 2) * sd], [cx + ux * (span / 2) + -uz * (th / 2) * sd, cz + uz * (span / 2) + ux * (th / 2) * sd], wh, col, 0.4)
    // решётка: железные прутья до самой воды и две поперечины
    const IRON = wood ? '#3a2c20' : '#2b2a28', bars = Math.max(3, Math.round((span - 2.4) / 0.7))
    for (let j = 0; j <= bars; j++) {
      const f = -((span - 2.4) / 2) + ((span - 2.4) * j) / bars
      ch.solid.box(cx + ux * f, -0.4, cz + uz * f, 0.16, arch - 0.1, 0.16, IRON, rot)
    }
    for (const hy of [0.7, 2.2]) ch.solid.box(cx, hy, cz, span - 2.4, 0.16, 0.2, IRON, rot)
  }

  // ---------- Креит: частокол из заострённых брёвен, деревянные вышки и надвратные башни под шатром ----------
  const palisade = (r: P2[], isCit: boolean): void => {
    const shrineFence = orcCamp && type === 'temple'
    const logH = shrineFence ? 2.5 : isCit ? 5.2 : 4.4
    const LOGS = ['#4a3828', '#3f2f21', '#55402c', '#46352a']
    const roofW = mixHex(st.roof[0], '#000', 0.1)
    const tower = (x: number, z: number, y: number, s: number, h: number, rot: number, ch: Chunk): void => {
      flagSites.push([x, y + h + 2.65, z])
      ch.solid.box(x, y - 1.5, z, s, h + 1.5, s, mixHex(st.wall, '#000', 0.1), rot)
      ch.solid.box(x, y + h, z, s + 0.6, 0.25, s + 0.6, st.timber, rot)
      ch.solid.cyl(x, y + h + 0.25, z, (s + 0.9) * 0.72, 2.4, 4, roofW, 0, false, rot + Math.PI / 4)
    }
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (len < 0.5) continue
      const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, nx = -uz, nz = ux
      const gates = gatesOn(a, b, len), wet = waterOn(a, b, len)
      for (const [w0, w1] of wet) waterGate(a, ux, uz, w0, w1, 1.4, logH, st.timber, true)
      for (const [s0, s1] of spansOf(a, b, gates, len, wet, 1.4, true)) {
        const n = Math.max(1, Math.round((s1 - s0) / 0.85))
        for (let j = 0; j <= n; j++) {
          const f = s0 + ((s1 - s0) * j) / n
          const x = a[0] + ux * f, z = a[1] + uz * f, y = heightAt(x, z), ch = chunkAt(x, z)
          const h = logH + ((j * 7919) % 5) * 0.12
          if (detail >= 1) {
            const col = LOGS[(j + i) % LOGS.length]
            ch.solid.cyl(x, y - 1.5, z, 0.44, h + 1.5, 6, col, 0.44, false)
            ch.solid.cyl(x, y + h, z, 0.44, 0.85, 6, mixHex(col, '#c8a878', 0.2), 0)
          } else if (j < n) {
            // издалека — сплошная стена из брёвен
            const f1 = s0 + ((s1 - s0) * (j + 1)) / n, x1 = a[0] + ux * f1, z1 = a[1] + uz * f1, y1 = heightAt(x1, z1)
            ch.solid.quad([x + nx * 0.4, y - 1.5, z + nz * 0.4], [x1 + nx * 0.4, y1 - 1.5, z1 + nz * 0.4], [x1 + nx * 0.4, y1 + h, z1 + nz * 0.4], [x + nx * 0.4, y + h, z + nz * 0.4], st.wall)
            ch.solid.quad([x1 - nx * 0.4, y1 - 1.5, z1 - nz * 0.4], [x - nx * 0.4, y - 1.5, z - nz * 0.4], [x - nx * 0.4, y + h, z - nz * 0.4], [x1 - nx * 0.4, y1 + h, z1 - nz * 0.4], mixHex(st.wall, '#000', 0.1))
          }
        }
        // поперечный брус с внутренней стороны, на котором держится частокол
        if (detail >= 1 && s1 - s0 > 1) {
          const m = (s0 + s1) / 2, x = a[0] + ux * m - nx * 0.55, z = a[1] + uz * m - nz * 0.55
          chunkAt(x, z).solid.box(x, heightAt(x, z) + logH * 0.62, z, s1 - s0, 0.28, 0.28, st.timber, Math.atan2(uz, ux))
        }
        // дощатый настил за частоколом и лестница на него (внутренняя сторона — к центру города)
        if (!shrineFence && s1 - s0 >= 16 && stairCount++ % 3 === 0) {
          const rot = Math.atan2(uz, ux), rl = 2.7 / 0.42
          const t1 = mixHex(st.timber, '#000', 0.08), t2 = mixHex(st.timber, '#000', 0.16)
          const m0 = (s0 + s1) / 2, wc = centerOf(r), m0x = a[0] + ux * m0, m0z = a[1] + uz * m0
          const isg = (wc[0] - m0x) * nx + (wc[1] - m0z) * nz >= 0 ? 1 : -1 // сторона внутрь контура этой стены
          for (const dir of [1, -1]) {
            const pm = dir > 0 ? s0 + 4.5 : s1 - 4.5, mx = a[0] + ux * pm, mz = a[1] + uz * pm
            const hy = heightAt(mx, mz) + 2.7
            const cx = mx + nx * isg * 1.9, cz = mz + nz * isg * 1.9
            // лестница идёт вдоль частокола от края настила
            const ex = cx + ux * dir * 3.0, ez = cz + uz * dir * 3.0
            if (!addStair(ex + ux * dir * rl, ez + uz * dir * rl, ex, ez, 2.2, hy - 0.15, t1, t2, 1.2, [0], true)) continue
            const ax = cx - ux * 3.5, az = cz - uz * 3.5, bx = cx + ux * 3.5, bz = cz + uz * 3.5
            const ch = chunkAt(cx, cz)
            ch.solid.box(cx, hy - 0.45, cz, 7, 0.4, 2.4, t1, rot)
            for (const sd of [-3.2, 3.2]) ch.solid.box(cx + ux * sd, heightAt(cx + ux * sd, cz + uz * sd) - 1.5, cz + uz * sd, 0.4, hy - 0.45 - heightAt(cx + ux * sd, cz + uz * sd) + 1.5, 2.2, t2, rot)
            climbs.push({ ax, az, bx, bz, w: 2.4, ya: hy, yb: hy })
            beats.push([[ax + ux, hy, az + uz], [bx - ux, hy, bz - uz]])
            break
          }
        }
      }
      // надвратные башни: две деревянные вышки под шатром и перекладина над проездом с черепами коней
      for (const g0 of gates) {
        const cx = a[0] + ux * g0, cz = a[1] + uz * g0, y = heightAt(cx, cz), ch = chunkAt(cx, cz), rot = Math.atan2(uz, ux)
        if (shrineFence) {
          for (const sd of [-1, 1]) ch.solid.box(cx + ux * sd * 3, y - 0.4, cz + uz * sd * 3, 0.48, logH + 0.85, 0.48, st.timber, rot)
          ch.solid.box(cx, y + logH + 0.24, cz, 6.5, 0.25, 0.48, st.timber, rot)
        } else {
          for (const sd of [-1, 1]) tower(cx + ux * sd * 4, cz + uz * sd * 4, y, 2.6, logH + 2.6, rot, ch)
          ch.solid.box(cx, y + logH + 0.6, cz, 8.6, 0.7, 1.2, st.timber, rot)
          if (detail >= 1) for (const sd of [-1.4, 0, 1.4]) ch.solid.box(cx + ux * sd + nx * 0.7, y + logH - 0.1, cz + uz * sd + nz * 0.7, 0.42, 0.5, 0.6, '#d8d0bc', rot)
        }
        // дощатые створки между вышками (наружу — от центра частокола)
        const pc = centerOf(r), vs = (pc[0] - cx) * nx + (pc[1] - cz) * nz >= 0 ? -1 : 1
        const gy = bridgeAt(cx, cz) ?? y
        const rd = gateRoad(cx, cz, nx * vs, nz * vs)
        rd.e = Math.min(rd.e, 2.6)
        addGate(cx, cz, gy, ux, uz, nx * vs, nz * vs, 2.7, 0.7, logH - 0.2, mixHex(st.timber, '#000', 0.2), '#2a2c30', rd)
      }
      // угловые дозорные вышки — не на каждом углу
      if (cornerTowers.has(a)) {
        const y = heightAt(a[0], a[1])
        tower(a[0], a[1], y, 3, logH + 3.4, Math.atan2(uz, ux), chunkAt(a[0], a[1]))
      }
    }
  }

  // ---------- стены города: зубцы, башни, ворота там, где стену пересекает дорога ----------
  const wallColor = st.wall
  // Плитка кладки та же, что на каменном цоколе дома. Развёртка
  // идёт вдоль прясла, поэтому ряды совпадают на границах секций.
  const curtain = (s: Bucket, a: V3, b: V3, c: V3, d: V3, start: number, end: number, col: string) => {
    const uv = (p: V3, u: number) => [u / 3, p[1] / 3, WALL.ashlar, 1]
    s.triF(a,b,c,col,[0.65,0.65,1],[...uv(a,start),...uv(b,end),...uv(c,end)],[0,0,0])
    s.triF(a,c,d,col,[0.65,1,1],[...uv(a,start),...uv(c,end),...uv(d,start)],[0,0,0])
  }
  /** Башня с кладкой: многогранник от низа до верха, развёртка идёт по окружности */
  const drum = (s: Bucket, x: number, y: number, z: number, rad: number, h: number, n: number, col: string, r2 = rad, rot = 0): void => {
    const step = (2 * Math.PI) / n
    for (let i = 0; i < n; i++) {
      const p = (a: number, q: number, yy: number): V3 => [x + Math.cos(a) * q, yy, z + Math.sin(a) * q]
      const a0 = rot + i * step, a1 = a0 + step
      curtain(s, p(a0, rad, y), p(a1, rad, y), p(a1, r2, y + h), p(a0, r2, y + h), i * step * rad, (i + 1) * step * rad, col)
      s.tri([x, y + h, z], p(a1, r2, y + h), p(a0, r2, y + h), mixHex(col, '#000', 0.14))
    }
  }
  /** Коробка с кладкой по четырём сторонам */
  const block = (s: Bucket, x: number, y: number, z: number, sx: number, sy: number, sz: number, col: string, rot: number): void => {
    const co = Math.cos(rot), si = Math.sin(rot)
    const p = (u: number, v: number, yy: number): V3 => [x + (u * sx / 2) * co - (v * sz / 2) * si, yy, z + (u * sx / 2) * si + (v * sz / 2) * co]
    const c: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    c.forEach(([u, v], i) => {
      const [u1, v1] = c[(i + 1) % 4], l = i % 2 ? sz : sx
      curtain(s, p(u, v, y), p(u1, v1, y), p(u1, v1, y + sy), p(u, v, y + sy), 0, l, i % 2 ? mixHex(col, '#000', 0.05) : col)
    })
    s.quad(p(-1, -1, y + sy), p(1, -1, y + sy), p(1, 1, y + sy), p(-1, 1, y + sy), mixHex(col, '#000', 0.14))
  }
  /** Зубцы по кругу */
  const crown = (s: Bucket, x: number, y: number, z: number, rad: number, col: string): void => {
    const n = Math.max(8, Math.round(rad * 2.4))
    for (let m = 0; m < n; m++) { const q = (m / n) * 6.283; s.box(x + Math.cos(q) * rad, y, z + Math.sin(q) * rad, (rad * 3.6) / n, 1.15, 0.5, col, q + 1.57) }
  }
  /** Верхний боевой ярус с выносом на кронштейнах */
  const gallery = (s: Bucket, x: number, y: number, z: number, rad: number, h: number, n: number, col: string, rot = 0): void => {
    drum(s, x, y - 0.9, z, rad * 1.02, 0.9, n, mixHex(col, '#000', 0.2), rad * 1.17, rot)
    drum(s, x, y, z, rad * 1.17, h, n, col, rad * 1.17, rot)
    if (detail >= 1) for (let i = 0; i < n; i += 2) { const q = rot + ((i + 0.5) / n) * 6.283, d = rad * 1.17 * Math.cos(Math.PI / n) + 0.02; s.box(x + Math.cos(q) * d, y + h * 0.3, z + Math.sin(q) * d, 0.34, h * 0.48, 0.08, '#1c1713', q + 1.57) }
  }
  // ---------- ворота со створками: открываются днём и при подходе, закрываются ночью; тап по воротам — вручную ----------
  // Данные берём из плана как есть: точка ворот — пересечение стены с дорогой/мостом; ширину проезда и сторону «наружу» считаем здесь.
  type GateLeaf = { mesh: THREE.Mesh; a0: number; a1: number }
  type Gate = { x: number; z: number; y: number; ux: number; uz: number; nx: number; nz: number; pw: number; hv: number; h: number; open: number; target: number; manual: boolean | null; leaves: GateLeaf[] }
  const gateList: Gate[] = []
  // закрытые (больше чем наполовину) створки не пропускают
  const gateShut = (x: number, z: number): boolean => {
    for (const g of gateList) {
      if (g.open >= 0.5) continue
      const dx = x - g.x, dz = z - g.z
      if (Math.abs(dx * g.ux + dz * g.uz) < g.pw && Math.abs(dx * g.nx + dz * g.nz) < g.hv + 0.3) return true
    }
    return false
  }
  // створки: две отдельные сетки на петлях (крутятся в tick); n — наружу
  const addGate = (cx: number, cz: number, y: number, ux: number, uz: number, nx: number, nz: number, pw: number, hv: number, doorH: number, col: string, band: string, rd: { dx: number; dz: number; e: number; off: number }, arch?: (t: number) => number): void => {
    if (gateList.some((g) => Math.hypot(g.x - cx, g.z - cz) < 3)) return
    const px = -rd.dz, pz = rd.dx
    let sp = ux * px + uz * pz
    if (Math.abs(sp) < 0.5) sp = sp < 0 ? -0.5 : 0.5
    const cp = nx * px + nz * pz
    const t0 = (-rd.off - hv * cp) / sp // середина проезда на внешней грани
    const leaves: GateLeaf[] = []
    const aOpen = Math.atan2(-rd.dz, rd.dx)
    for (const sd of [-1, 1]) {
      const t = (sd * rd.e - rd.off - hv * cp) / sp, L = Math.abs(t0 - t)
      if (L < 0.4) continue
      const s = Math.sign(t0 - t), dirx = ux * s, dirz = uz * s
      const b = newBucket()
      if (arch) {
        // створка повторяет свод: закрытые ворота заполняют проём целиком
        const top = (d: number): number => arch(Math.min(0.98, Math.abs(t + (t0 - t) * (d / L)) / pw)) - 0.1
        const m = 7, w = L - 0.04
        for (let q = 0; q < m; q++) {
          const a = 0.02 + (w * q) / m, c = 0.02 + (w * (q + 1)) / m, ha = top(a), hc = top(c), k1 = mixHex(col, q % 2 ? '#000' : '#fff', 0.07)
          for (const z of [-0.12, 0.12]) b.quad([a, 0, z], [c, 0, z], [c, hc, z], [a, ha, z], k1)
          b.quad([a, ha, -0.12], [c, hc, -0.12], [c, hc, 0.12], [a, ha, 0.12], band)
        }
        b.quad([L - 0.02, 0, -0.12], [L - 0.02, 0, 0.12], [L - 0.02, top(w), 0.12], [L - 0.02, top(w), -0.12], band)
        if (detail >= 1) {
          for (const hh of [0.45, doorH * 0.42, doorH * 0.8]) {
            b.box(L / 2, hh, 0, L * 0.96, 0.24, 0.32, band)
            for (let q = 1; q < 6; q++) b.box((L * q) / 6, hh + 0.05, 0, 0.13, 0.14, 0.42, mixHex(band, '#d8c9a0', 0.35))
          }
          b.cyl(L - 0.35, doorH * 0.36, 0, 0.2, 0.1, 8, '#b08a45')
        }
      } else b.box(L / 2, 0, 0, L - 0.04, doorH, 0.24, col)
      // доски и железные полосы
      if (!arch && detail >= 1) {
        for (const hh of [0.5, doorH - 0.7]) b.box(L / 2, hh, 0, L * 0.96, 0.22, 0.32, band)
        const nb = Math.max(2, Math.round(L / 0.45))
        for (let q = 1; q < nb; q++) b.box((L * q) / nb, 0.05, 0.125, 0.04, doorH - 0.1, 0.02, mixHex(col, '#000', 0.25))
      }
      b.box(0.1, -0.05, 0, 0.3, doorH + 0.15, 0.36, mixHex(band, col, 0.3)) // столб петли
      const geo = b.geometry()
      if (!geo) continue
      geo.computeBoundingSphere()
      disposable.push(geo)
      const mesh = new THREE.Mesh(geo, solidMat)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.position.set(cx + ux * t + nx * hv, y, cz + uz * t + nz * hv)
      const aClosed = Math.atan2(-dirz, dirx)
      let d = aOpen - aClosed
      while (d > Math.PI) d -= 2 * Math.PI
      while (d < -Math.PI) d += 2 * Math.PI
      mesh.rotation.y = aClosed + d
      scene.add(mesh)
      leaves.push({ mesh, a0: aClosed, a1: aClosed + d })
      // глухая вставка между петлёй и башней (над перилами/обочиной — проходу не мешает)
      const gap = pw - Math.abs(t)
      if (gap > 0.3 && Math.abs(t) < pw) {
        const m = (Math.abs(t) + pw) / 2 * Math.sign(t)
        chunkAt(cx, cz).solid.box(cx + ux * m + nx * hv, y - 0.5, cz + uz * m + nz * hv, gap, doorH + 0.5, 0.4, mixHex(col, '#000', 0.15), Math.atan2(uz, ux))
      }
    }
    gateList.push({ x: cx, z: cz, y, ux, uz, nx, nz, pw, hv, h: doorH, open: 1, target: 1, manual: null, leaves })
  }
  // надвратное строение: у каждой культуры несколько видов, выбор держится за место ворот. nx,nz — наружу
  const SOUTH = ['south', 'she', 'vuf', 'tos', 'pirt', 'etow', 'dctm', 'nall', 'jaka', 'orda', 'yatagan', 'noks', 'noronado', 'ofir']
  const DARK = ['styria', 'ondr', 'okr', 'buv', 'bezd']
  const forms: Record<string, string[]> = {
    human: ['round', 'square', 'keep', 'octagon'], dark: ['square', 'keep', 'octagon'],
    south: ['portal', 'octagon', 'square'], dwarf: ['square', 'keep'], elf: ['elf']
  }
  const gatehouse = (cx: number, cz: number, ux: number, uz: number, nx: number, nz: number, th: number, wh: number): void => {
    if (gateList.some((g) => Math.hypot(g.x - cx, g.z - cz) < 3)) return
    const y = bridgeAt(cx, cz) ?? heightAt(cx, cz), s = chunkAt(cx, cz).solid, rot = Math.atan2(uz, ux)
    const kind = dwStyle || gnStyle ? 'dwarf' : elStyle ? 'elf' : SOUTH.includes(S.style) ? 'south' : DARK.includes(S.style) ? 'dark' : 'human'
    const D = th + 3.4 // глубина башни поперёк стены
    const rd = gateRoad(cx, cz, nx, nz)
    const pw = gateSpan(ux, uz, nx, nz, rd, D / 2)
    const wc = wallColor, dk = '#1c1713'
    const at = (u: number, v: number): P2 => [cx + ux * u + nx * v, cz + uz * u + nz * v]
    const bx = (u: number, v: number, h: number, sx: number, sh: number, sz: number, col: string, r = 0): void => s.box(...([at(u, v)[0], y + h, at(u, v)[1]] as V3), sx, sh, sz, col, rot + r)
    const bl = (u: number, v: number, h: number, sx: number, sh: number, sz: number, col: string): void => block(s, at(u, v)[0], y + h, at(u, v)[1], sx, sh, sz, col, rot)
    const roofC = kind === 'dark' ? '#34323a' : kind === 'elf' ? '#4f8f72' : st.roof[0]
    const stoneC = mixHex(st.stone, wc, 0.3)
    const main = gateAt(cx, cz)?.main
    const list = forms[kind]
    // главные ворота и захабы — самые парадные, остальные чередуются
    const form = main ? list[0] : list[(gateList.length + Math.floor(Math.abs(cx * 7 + cz * 3))) % list.length]
    const top = Math.max(7, wh + (main ? 2.6 : 1.2) + rank * 0.4) // верх надвратного пролёта
    const T = kind === 'dwarf' ? gateTower(rank) + 0.4 : gateTower(rank)
    const cone = (u: number, v: number, h: number, rad: number, rh: number, n: number, col = roofC, ro = 0): void => {
      const [x, z] = at(u, v)
      s.cyl(x, y + h, z, rad, rh * 0.16, n, col, rad * 0.8, false, ro)
      s.cyl(x, y + h + rh * 0.16, z, rad * 0.8, rh * 0.84, n, mixHex(col, '#fff', 0.05), 0, false, ro)
      flagSites.push([x, y + h + rh, z])
    }
    // башни
    for (const sd of [-1, 1]) {
      if (kind === 'elf') {
        const u = sd * (pw + 2.0), hh = wh + 6.5
        s.cyl(cx + ux * u, y - 3, cz + uz * u, 2.0, hh + 3, 14, mixHex(wc, '#ffffff', 0.18), 1.65)
        s.cyl(cx + ux * u, y + hh - 0.2, cz + uz * u, 2.35, 0.6, 14, stoneC)
        s.cyl(cx + ux * u, y + hh + 0.4, cz + uz * u, 2.5, 4.6, 14, roofC, 0, false)
        s.cyl(cx + ux * u, y + hh + 5.0, cz + uz * u, 0.12, 1.3, 5, '#d8c27a', 0.04)
        flagSites.push([cx + ux*u, y + hh + 5, cz + uz*u])
        for (const v of [-1, 1]) bx(u, v * 1.9, wh * 0.5, 0.3, 1.6, 0.12, dk)
        // колонна-подпорка проезда, чтобы между круглой башней и аркой не было щели
        bx(sd * (pw + 0.7), 0, -3, 1.6, wh + 4.2, th + 1.6, wc)
        continue
      }
      const u = sd * (pw + T / 2), ht = Math.max(9, wh + (kind === 'dwarf' ? 2.6 : form === 'keep' ? 0.6 : main ? 6.4 : 4.4) + rank * 0.8)
      if (form === 'round' || form === 'octagon') {
        // выступающая вперёд башня: прямой устой у проезда и граненое или круглое тело
        const n = form === 'round' ? 16 : 8, rad = T * 0.56, v0 = D * 0.2, [x, z] = at(u, v0), ro = rot + Math.PI / n
        bl(u, -D * 0.1, -3, T, top + 3, D * 0.8, wc)
        drum(s, x, y - 3, z, rad * 1.22, 5.2, n, mixHex(wc, '#000', 0.1), rad, ro)
        drum(s, x, y, z, rad, ht, n, wc, rad, ro)
        gallery(s, x, y + ht, z, rad, 2.6, n, wc, ro)
        if (detail >= 1) for (const h of [0.36, 0.64]) for (const da of [-0.7, 0, 0.7]) {
          const q = Math.atan2(nz, nx) + da, d = rad * (form === 'round' ? 1 : 0.98) + 0.02
          s.box(x + Math.cos(q) * d, y + ht * h, z + Math.sin(q) * d, 0.3, 1.5, 0.12, dk, q + 1.57)
        }
        if (kind === 'south') {
          crown(s, x, y + ht + 2.6, z, rad * 1.12, wc)
          for (let i = 0; i < 4; i++) { const a0 = (i / 4) * 1.57, a1 = ((i + 1) / 4) * 1.57; s.cyl(x, y + ht + 2.6 + Math.sin(a0) * rad * 0.9, z, Math.cos(a0) * rad * 0.8, (Math.sin(a1) - Math.sin(a0)) * rad * 0.9, 12, roofC, Math.max(0.02, Math.cos(a1) * rad * 0.8), false) }
          flagSites.push([x, y + ht + 2.6 + rad * 0.9, z])
        } else if (main || (gateList.length + sd) % 3 !== 0) cone(u, v0, ht + 2.6, rad * 1.34, rad * (kind === 'dark' ? 3.6 : 2.7), n, roofC, ro)
        else { crown(s, x, y + ht + 2.6, z, rad * 1.12, wc); flagSites.push([x, y + ht + 2.6, z]) }
        continue
      }
      const hh = form === 'portal' ? top : ht
      bl(u, 0, -3, T, hh + 3, D, wc)
      bl(u, 0, -3, T + 0.7, 4.6, D + 0.7, mixHex(wc, '#000', 0.12)) // цоколь
      bx(u, 0, hh - 0.6, T + 0.9, 0.7, D + 0.9, stoneC) // карниз
      if (detail >= 1 && form !== 'portal') for (const c0 of [-1.4, 0, 1.4]) bx(u + c0, D / 2 + 0.18, hh - 1.2, 0.35, 0.75, 0.35, stoneC) // машикули
      if (form === 'portal') {
        // гранёная башенка-фонарь по краю портала
        const [x, z] = at(sd * (pw + T * 0.72), D * 0.3)
        drum(s, x, y - 2, z, T * 0.3, top + 7.5, 8, mixHex(wc, '#fff', 0.1), T * 0.25)
        s.cyl(x, y + top + 5.4, z, T * 0.36, 0.45, 8, stoneC)
        for (let i = 0; i < 4; i++) { const a0 = (i / 4) * 1.57, a1 = ((i + 1) / 4) * 1.57, q = T * 0.34; s.cyl(x, y + top + 5.8 + Math.sin(a0) * q * 1.3, z, Math.cos(a0) * q, (Math.sin(a1) - Math.sin(a0)) * q * 1.3, 10, roofC, Math.max(0.02, Math.cos(a1) * q), false) }
        flagSites.push([x, y + top + 5.8 + T * 0.44, z])
      } else if (form === 'square') {
        if (kind === 'human' || kind === 'dark') cone(u, 0, hh, (T + 1.2) * 0.72, T * (kind === 'dark' ? 1.9 : 1.35), 4, roofC, rot + Math.PI / 4)
        else {
          flagSites.push([at(u, 0)[0], y + hh, at(u, 0)[1]])
          for (const f of [-1, 1]) crenel(chunkAt(cx, cz), at(u - T / 2 - 0.2, (D / 2 + 0.2) * f), at(u + T / 2 + 0.2, (D / 2 + 0.2) * f), y + hh + 0.1, wc, 0.5)
        }
      }
      if (detail >= 1) for (const v of [-1, 1]) for (const du of [-0.9, 0.9]) for (const h of rank >= 2 ? [0.36, 0.62] : [0.5]) bx(u + du, v * (D / 2 + 0.03), wh * h, 0.32, 1.5, 0.1, dk)
    }
    // Свод непрерывен на всю глубину. Каждый клин состоит из граней,
    // поэтому край арки гладкий, а соседние камни не мерцают вблизи.
    const big = 1 + rank * 0.17
    const Hs = (kind === 'dwarf' ? 4.1 : kind === 'dark' ? 2.6 : kind === 'elf' ? 3.0 : 2.9) * big
    const rise = (kind === 'dwarf' ? 0 : kind === 'dark' ? 2.9 : kind === 'elf' ? 3.6 : kind === 'south' ? 2.2 : 2.4) * (kind === 'elf' ? 1 : big)
    const round = kind === 'south' || kind === 'human' && form !== 'keep' && S.style !== 'empire'
    const sh = (t: number): number => round ? Math.sqrt(Math.max(0, 1 - t * t)) : Math.pow(Math.max(0, 1 - t), kind === 'elf' ? 0.55 : 0.7)
    const count = detail ? 16 : 8, depth = (th + 1.6) / 2
    const pt = (u: number, v: number, h: number): V3 => [cx + ux*u + nx*v, y+h, cz + uz*u + nz*v]
    const vault = (v0: number, dep: number, cap: number): void => {
      for (let i = 0; i < count; i++) {
        const a = -pw * Math.cos(Math.PI*i/count), b = -pw * Math.cos(Math.PI*(i+1)/count)
        const ha = Hs + rise * sh(Math.abs(a)/pw), hb = Hs + rise * sh(Math.abs(b)/pw)
        const bevel = i === count/2 || i === count/2-1 ? 0.74 : 0.53
        const color = kind === 'elf' ? '#e6dcc0' : mixHex(stoneC, wc, i%2 ? 0.49 : 0.13)
        for (const sign of [-1, 1]) {
          const d = v0 + sign * dep, lip = d + sign * 0.14
          curtain(s, pt(a,d,ha), pt(b,d,hb), pt(b,d,cap), pt(a,d,cap), a, b, wc)
          s.quad(pt(a,lip,ha), pt(b,lip,hb), pt(b,lip,hb+bevel), pt(a,lip,ha+bevel), color)
          s.quad(pt(a,d,ha+bevel),pt(b,d,hb+bevel),pt(b,lip,hb+bevel),pt(a,lip,ha+bevel),color)
        }
        s.quad(pt(a,v0-dep-0.14,ha), pt(b,v0-dep-0.14,hb), pt(b,v0+dep+0.14,hb), pt(a,v0+dep+0.14,ha), '#443b32')
      }
    }
    vault(0, depth, top)
    bx(0,0,top-0.17,pw*2,0.18,depth*2,wc)
    if (form === 'keep') {
      // одна могучая башня поперёк проезда: жилой ярус стражи над сводом
      const w = 2 * pw + 2 * T - 1.2, h = Math.max(6.5, 5.5 + rank * 1.4), dd = D + 1.2
      bl(0, 0, top, w, h, dd, wc)
      bx(0, 0, top + h, w + 1, 0.6, dd + 1, stoneC)
      if (detail >= 1) {
        for (let q = -Math.floor(w / 3); q <= Math.floor(w / 3); q++) for (const v of [-1, 1]) bx(q * 1.35, v * (dd / 2 + 0.25), top + h - 0.6, 0.4, 0.7, 0.5, stoneC)
        for (let q = -2; q <= 2; q++) for (const v of [-1, 1]) bx(q * w * 0.17, v * (dd / 2 + 0.03), top + h * 0.35, 0.8, 1.7, 0.1, dk)
      }
      if (kind === 'dwarf') for (const f of [-1, 1]) crenel(chunkAt(cx, cz), at(-w / 2, f * dd / 2), at(w / 2, f * dd / 2), y + top + h + 0.6, wc, 0.6)
      else {
        const p = (u: number, v: number, yy: number): V3 => [at(u, v)[0], y + yy, at(u, v)[1]], e = 0.7, rh = dd * (kind === 'dark' ? 1.15 : 0.8), y0 = top + h + 0.6
        const A = p(-w/2-e, -dd/2-e, y0), B = p(w/2+e, -dd/2-e, y0), C0 = p(w/2+e, dd/2+e, y0), E = p(-w/2-e, dd/2+e, y0), F = p(-w*0.28, 0, y0+rh), G = p(w*0.28, 0, y0+rh)
        s.quad(A, B, G, F, roofC); s.quad(E, C0, G, F, roofC); s.tri(B, C0, G, roofC); s.tri(A, E, F, roofC)
        for (const q of [-1, 1]) flagSites.push([at(q * w * 0.28, 0)[0], y + y0 + rh, at(q * w * 0.28, 0)[1]])
      }
    } else if (form === 'portal') {
      // высокий прямоугольный портал с нишей и цветным поясом
      const w = 2 * pw + T * 1.3, h = 5 + rank * 1.2, v = D * 0.16
      bl(0, v, top, w, h, D * 0.7, mixHex(wc, '#fff', 0.08))
      for (const [q, hh] of [[0.5, 0.5], [h - 1.3, 0.9]]) bx(0, v, top + q, w + 0.3, hh, D * 0.7 + 0.3, roofC)
      if (detail >= 1) for (let q = -3; q <= 3; q++) { bx(q * w * 0.125, v + D * 0.35 + 0.04, top + 1.4, w * 0.085, h - 3.2, 0.1, q % 2 ? mixHex(roofC, '#fff', 0.35) : mixHex(roofC, '#000', 0.25)) }
      for (const f of [-1, 1]) crenel(chunkAt(cx, cz), at(-w / 2, v + f * D * 0.35), at(w / 2, v + f * D * 0.35), y + top + h, wc, 0.5, 1.5)
    } else {
      if (kind === 'dwarf') {
        bx(0, 0, Hs - 0.4, 2 * pw + 0.8, 0.9, th + 2.2, stoneC) // тяжёлая перемычка
        if (detail >= 1) for (let q = -3; q <= 3; q++) bx(q * 0.62, th / 2 + 1.12, Hs + 0.9, 0.22, 0.5, 0.06, '#c9a24a') // золотые руны
      }
      // зубцы над проездом
      if (kind !== 'elf') for (const f of [1, -1]) crenel(chunkAt(cx, cz), at(-pw, (th / 2 + 0.7) * f), at(pw, (th / 2 + 0.7) * f), y + top, wc, 0.4, 1.5)
      else for (let q = -2; q <= 2; q++) s.cyl(cx + ux * q * 0.9, y + top, cz + uz * q * 0.9, 0.22, 1.5, 5, '#f0e8d0', 0.03)
      beats.push([[at(-pw + 0.6, 0)[0], y + top, at(-pw + 0.6, 0)[1]], [at(pw - 0.6, 0)[0], y + top, at(pw - 0.6, 0)[1]]])
    }
    const cloth = kind === 'dark' ? '#2a1a2a' : kind === 'elf' ? '#3e7d5c' : st.shutter[0]
    if (main) {
      bx(0, 0, top - 0.28, 2 * pw + 0.7, 0.32, th + 2.2, stoneC)
      const front = form === 'round' || form === 'octagon' ? D * 0.2 + T * 0.56 : D / 2
      for (const side of [-1, 1]) {
        bx(side * (pw + T / 2), front + 0.12, wh * 0.4, 1.5, wh * 0.46, 0.12, cloth)
        bx(side * (pw + T / 2), front + 0.2, wh * 0.86, 2, 0.16, 0.14, '#c7a25b')
        bx(side * (pw + T / 2), front + 0.2, wh * 0.4 + 0.3, 1.5, 0.2, 0.1, '#c7a25b')
      }
    }
    // щит и фонари-жаровни у арки ворот
    const gh = Hs + rise + 0.85
    if (top - gh > 1.2) bx(0, th / 2 + 0.88, gh, 1.3, Math.min(1.7, top - gh - 0.3), 0.1, cloth)
    if (detail >= 1) for (const sd of [-1, 1]) {
      bx(sd * (pw + 0.4), D / 2 + 0.35, 2.4, 0.28, 0.5, 0.28, '#2b2824')
      chunkAt(cx, cz).glow.box(at(sd * (pw + 0.4), D / 2 + 0.35)[0], y + 2.95, at(sd * (pw + 0.4), D / 2 + 0.35)[1], 0.32, 0.38, 0.32, '#ffffff', rot)
    }
    // решётка поднята под свод — проезду не мешает
    if (detail >= 1 && kind !== 'elf') {
      const nq = Math.floor((pw - 0.3) / 0.55)
      for (let q = -nq; q <= nq; q++) {
        const u = q * 0.55, hA = Hs + rise * sh(Math.abs(u) / pw)
        bx(u, 0, hA - 0.7, 0.12, 0.8, 0.12, '#2a2a2e')
        s.cyl(at(u, 0)[0], y + hA - 0.95, at(u, 0)[1], 0.01, 0.26, 4, '#2a2a2e', 0.1, false)
      }
    }
    // створки
    const dc = kind === 'dwarf' ? '#4a4f57' : kind === 'elf' ? '#c9b98a' : mixHex(st.timber, '#6b4526', 0.35)
    addGate(cx, cz, y, ux, uz, nx, nz, pw, th / 2 + 0.7, Hs - 0.2, dc, kind === 'elf' ? '#9a8a5a' : '#2a2c30', rd, kind === 'dwarf' ? undefined : (t) => Hs + rise * sh(t))
    // захаб: две стены вперёд и передовая арка с башенками
    if (outworks.some((p) => Math.hypot(p[0] - cx, p[1] - cz) < 1)) {
      const v0 = D / 2, v1 = v0 + OUTWORK.len, low = wh * 0.62, wide = OUTWORK.th
      for (const sd of [-1, 1]) {
        const u = sd * (pw + wide / 2 + 0.1)
        bl(u, (v0 + v1) / 2, -3, wide, low + 3, OUTWORK.len, wc)
        crenel(chunkAt(cx, cz), at(u + sd * (wide / 2 - 0.2), v0), at(u + sd * (wide / 2 - 0.2), v1), y + low, wc, 0.4)
        const [x, z] = at(sd * (pw + 1.6), v1)
        drum(s, x, y - 3, z, 2.1, low + 4.6, 10, wc)
        gallery(s, x, y + low + 1.6, z, 2.1, 1.6, 10, wc)
        if (kind === 'south') { crown(s, x, y + low + 3.2, z, 2.3, wc); flagSites.push([x, y + low + 3.2, z]) } else cone(sd * (pw + 1.6), v1, low + 3.2, 2.9, 4.8, 10)
        beats.push([[at(u, v0 + 1)[0], y + low, at(u, v0 + 1)[1]], [at(u, v1 - 2.4)[0], y + low, at(u, v1 - 2.4)[1]]])
      }
      vault(v1 - 0.6, 0.8, Math.max(low, Hs + rise + 0.9))
      crenel(chunkAt(cx, cz), at(-pw, v1), at(pw, v1), y + Math.max(low, Hs + rise + 0.9), wc, 0.5, 1.5)
    }
  }
  let stairCount = 0
  wallLines.forEach((w, wi) => {
    const r = w.r
    if (r.length < 2) return
    const profile = wallProfile(w, wi)
    if (profile.wood) return palisade(r, wi === S.citadel)
    if (abandoned && S.style === 'nezeria') {
      for (let i = 0; i < r.length - 1; i++) {
        if (i % 5 === 2) continue
        const [x, z] = r[i], [nx, nz] = r[i + 1]
        const y = Math.min(heightAt(x, z), heightAt(nx, nz)) - 0.15
        chunkAt(x, z).solid.box((x + nx) / 2, y, (z + nz) / 2, Math.hypot(nx - x, nz - z), 1.3 + i % 4 * 0.58, 2.2, st.stone, Math.atan2(nz - z, nx - x))
      }
      return
    }
    const isCit = wi === S.citadel
    const wh = profile.earth ? 4.2 + rank * 0.6 : (WALL_HEIGHT[rank] + (isCit ? 2.4 : 0)) * (S.style === 'styria' ? 1.15 : 1)
    const mid = centerOf(r)
    const { thickness: th, towerR } = profile
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (len < 0.5) continue
      const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, nx = -uz, nz = ux
      // ворота на этом участке
      const gates = gatesOn(a, b, len), wet = waterOn(a, b, len)
      const spans = spansOf(a, b, gates, len, wet, th, false)
      for (const [w0, w1] of wet) waterGate(a, ux, uz, w0, w1, th, wh, wallColor, false)
      for (const [s0, s1] of spans) {
        const L = s1 - s0, n = Math.max(1, Math.ceil(L / 7))
        const out = (mid[0] - (a[0] + ux * (s0 + L / 2))) * nx + (mid[1] - (a[1] + uz * (s0 + L / 2))) * nz >= 0 ? -1 : 1
        const inset = towerR * 1.15 + 0.4, beat: Beat = []
        const walkAt = (d: number): void => { const x = a[0] + ux * d, z = a[1] + uz * d; beat.push([x, heightAt(x, z) + wh, z]) }
        if (L > inset * 2 + 4) { walkAt(s0 + inset); for (let j = 1; j < n; j++) { const d = s0 + (L * j) / n; if (d > s0 + inset + 1 && d < s1 - inset - 1) walkAt(d) } walkAt(s1 - inset); beats.push(beat) }
        for (let j = 0; j < n; j++) {
          const f0 = s0 + (L * j) / n, f1 = s0 + (L * (j + 1)) / n
          const A: P2 = [a[0] + ux * f0, a[1] + uz * f0], B: P2 = [a[0] + ux * f1, a[1] + uz * f1]
          const ya = heightAt(A[0], A[1]), yb = heightAt(B[0], B[1])
          const ch = chunkAt(A[0], A[1])
          const o = th / 2
          if (profile.earth) {
            const crest = o * 0.43
            const bank = mixHex(st.dirt, st.wall, 0.32)
            const p = (v: P2, off: number, y: number): V3 => [v[0] + nx * off, y, v[1] + nz * off]
            for (const side of [-1, 1]) {
              ch.solid.quad(p(A, side * o, heightAt(A[0] + nx * o * side, A[1] + nz * o * side) - 0.8),
                p(B, side * o, heightAt(B[0] + nx * o * side, B[1] + nz * o * side) - 0.8),
                p(B, side * crest, yb + wh), p(A, side * crest, ya + wh), bank)
            }
            ch.solid.quad(p(A, -crest, ya + wh), p(B, -crest, yb + wh), p(B, crest, yb + wh), p(A, crest, ya + wh), mixHex(bank, st.grass, 0.48))
            continue
          }
          const A1: V3 = [A[0] + nx * o, ya, A[1] + nz * o], B1: V3 = [B[0] + nx * o, yb, B[1] + nz * o], A2: V3 = [A[0] - nx * o, ya, A[1] - nz * o], B2: V3 = [B[0] - nx * o, yb, B[1] - nz * o]
          const up = (v: V3, h: number): V3 => [v[0], v[1] + h, v[2]]
          const dn = (v: V3): V3 => [v[0], Math.min(v[1] - 2, heightAt(v[0], v[2]) - .8), v[2]]
          curtain(ch.solid, dn(A1), dn(B1), up(B1, wh), up(A1, wh), f0, f1, wallColor)
          curtain(ch.solid, dn(A2), dn(B2), up(B2, wh), up(A2, wh), f0, f1, mixHex(wallColor, '#000', 0.08))
          ch.solid.quad(up(A1, wh), up(B1, wh), up(B2, wh), up(A2, wh), mixHex(wallColor, '#000', 0.2))
          // наклонное подножие снаружи, пояс под парапетом, кронштейны, бойницы и полотнища
          const side = (v: P2, off: number, y: number): V3 => [v[0] + nx * off * out, y, v[1] + nz * off * out]
          if (rank >= 1 || isCit) {
            const foot = 1 + rank * 0.25, hf = wh * 0.28
            curtain(ch.solid, [side(A, o + foot, 0)[0], Math.min(ya, heightAt(...([side(A, o + foot, 0)[0], side(A, o + foot, 0)[2]] as P2))) - 1, side(A, o + foot, 0)[2]],
              [side(B, o + foot, 0)[0], Math.min(yb, heightAt(...([side(B, o + foot, 0)[0], side(B, o + foot, 0)[2]] as P2))) - 1, side(B, o + foot, 0)[2]],
              side(B, o, yb + hf), side(A, o, ya + hf), f0, f1, mixHex(wallColor, '#000', 0.12))
            const band = mixHex(st.stone, '#fff', 0.12)
            ch.solid.quad(side(A, o + 0.32, ya + wh - 0.1), side(B, o + 0.32, yb + wh - 0.1), side(B, o + 0.32, yb + wh + 0.18), side(A, o + 0.32, ya + wh + 0.18), band)
            ch.solid.quad(side(A, o, ya + wh - 0.55), side(B, o, yb + wh - 0.55), side(B, o + 0.32, yb + wh - 0.1), side(A, o + 0.32, ya + wh - 0.1), mixHex(band, '#000', 0.2))
            ch.solid.quad(side(A, o + 0.32, ya + wh + 0.18), side(B, o + 0.32, yb + wh + 0.18), side(B, o - 0.3, yb + wh + 0.18), side(A, o - 0.3, ya + wh + 0.18), band)
          }
          if (detail >= 1) {
            const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2, my = (ya + yb) / 2, rot = Math.atan2(uz, ux)
            const on = (d: number, off: number): P2 => [mx + ux * d + nx * off * out, mz + uz * d + nz * off * out]
            ch.solid.box(...([on(0, o + 0.02)[0], my + wh * 0.6, on(0, o + 0.02)[1]] as V3), 0.3, 1.5, 0.1, '#1c1713', rot)
            if (rank >= 2) for (let q = -2; q <= 2; q++) ch.solid.box(...([on(q * 1.4, o + 0.2)[0], my + wh - 1.15, on(q * 1.4, o + 0.2)[1]] as V3), 0.36, 0.7, 0.5, mixHex(st.stone, '#000', 0.12), rot)
            if (rank >= 2 && (i + j) % 5 === 2) {
              ch.solid.box(...([on(2, o + 0.12)[0], my + wh * 0.34, on(2, o + 0.12)[1]] as V3), 1.5, wh * 0.5, 0.08, st.shutter[0], rot)
              ch.solid.box(...([on(2, o + 0.16)[0], my + wh * 0.84, on(2, o + 0.16)[1]] as V3), 1.9, 0.14, 0.16, '#c7a25b', rot)
            }
          }
          if (detail >= 1 || rank >= 3) {
            for (const sd of [1, -1]) crenel(ch, [A[0] + nx * o * sd, A[1] + nz * o * sd], [B[0] + nx * o * sd, B[1] + nz * o * sd], (ya + yb) / 2 + wh, wallColor, 0.4)
          }
          // верх стены — можно ходить; у башен отступаем
          const sh = towerR * 0.9 + 0.2
          const fa = j === 0 ? sh : 0, fb = j === n - 1 ? sh : 0
          if (f1 - f0 - fa - fb > 1) {
            const pa = f0 + fa, pb = f1 - fb
            const ax2 = a[0] + ux * pa, az2 = a[1] + uz * pa, bx2 = a[0] + ux * pb, bz2 = a[1] + uz * pb
            climbs.push({ ax: ax2, az: az2, bx: bx2, bz: bz2, w: th, ya: heightAt(ax2, az2) + wh, yb: heightAt(bx2, bz2) + wh })
          }
        }
        // лестницы на стену: на каждом третьем длинном участке, изнутри и ВДОЛЬ стены (ступени идут параллельно стене)
        const sw = 2.6
        if (!profile.earth && L >= wh / 0.72 + 6 && (stairCount++ % 3 === 0)) {
          const sc1 = mixHex(st.timber, '#000', 0.08), sc2 = mixHex(st.timber, '#000', 0.16)
          const wc = centerOf(r), mm = a[0] + ux * (s0 + L / 2), mz0 = a[1] + uz * (s0 + L / 2)
          const isg = (wc[0] - mm) * nx + (wc[1] - mz0) * nz >= 0 ? 1 : -1 // внутрь контура этой стены (замок — к замку)
          const off = isg * (th / 2 - 0.5 + sw / 2)
          let done = false
          for (const slope of [0.5, 0.42, 0.6, 0.72]) {
            if (done) break
            const rl = wh / slope, lo = s0 + 3, hi = s1 - 3, room = hi - lo - rl
            if (room < 0) continue
            for (const dir of [1, -1]) {
              if (done) break
              for (const t of [0.5, 0, 1]) {
                const ps = dir > 0 ? lo + room * t : hi - room * t, pe = ps + dir * rl
                if (gatesOn(a, b, len).some((g) => Math.abs(g - ps) < 6 || Math.abs(g - pe) < 6)) continue
                const hEnd = heightAt(a[0] + ux * pe, a[1] + uz * pe) + wh
                if (addStair(a[0] + ux * ps + nx * off, a[1] + uz * ps + nz * off, a[0] + ux * pe + nx * off, a[1] + uz * pe + nz * off, sw, hEnd, sc1, sc2, 2.5, [0], true)) { done = true; break }
              }
            }
          }
        }
      }
      // надвратные башни со створками; «наружу» — от центра контура этой стены
      if (gates.length) {
        const wc = centerOf(r)
        for (const g0 of gates) {
          const cx = a[0] + ux * g0, cz = a[1] + uz * g0
          const vs = (wc[0] - cx) * nx + (wc[1] - cz) * nz >= 0 ? -1 : 1
          gatehouse(cx, cz, ux, uz, nx * vs, nz * vs, th, wh)
        }
      }
      // угловая башня
      if (!cornerTowers.has(a)) continue
      const ty = heightAt(a[0], a[1]), ch = chunkAt(a[0], a[1]), th2 = wh + 2.5 + rank * 1.1
      const pitched = profile.earth || i % 3 === 0 && S.style !== 'south' && !noronado
      // башни не под копирку: круглые, гранёные и квадратные чередуются, у больших городов верхний ярус нависает
      const shape = noronado || profile.earth ? 'round' : (['round', 'round', 'square', 'octagon'] as const)[(i * 5 + wi * 3) % 4]
      const sides = shape === 'square' ? 4 : shape === 'octagon' ? 8 : detail ? 14 : 8
      const rot = shape === 'square' ? Math.atan2(uz, ux) + Math.PI / 4 : 0
      const rad = shape === 'square' ? towerR * 1.24 : towerR
      drum(ch.solid, a[0], ty - 3, a[1], rad * (rank ? 1.2 : 1.05), 3 + wh * 0.28, sides, mixHex(wallColor, '#000', 0.12), rad, rot)
      drum(ch.solid, a[0], ty, a[1], rad, th2, sides, wallColor, rad, rot)
      let head = th2, wide = rad
      if (rank >= 1 && !profile.earth) { gallery(ch.solid, a[0], ty + th2, a[1], rad, 2.3, sides, wallColor, rot); head += 2.3; wide = rad * 1.17 }
      if (detail >= 1) for (let q = 0; q < 4; q++) {
        const c = q * 1.571 + (shape === 'square' ? rot - Math.PI / 4 : 0.4), d = (shape === 'square' ? rad * 0.707 : rad * 0.98) + 0.03
        ch.solid.box(a[0] + Math.cos(c) * d, ty + wh * 0.55 + (q % 2) * 1.6, a[1] + Math.sin(c) * d, 0.32, 1.4, 0.12, '#1c1713', c + 1.57)
      }
      if (i % 3 === 0) flagSites.push([a[0], ty + head + (pitched ? wide * 2.1 : 0), a[1]])
      if (pitched) {
        ch.solid.cyl(a[0], ty + head, a[1], wide * 1.18, wide * 0.3, sides, st.tower, wide * 0.96, false, rot)
        ch.solid.cyl(a[0], ty + head + wide * 0.3, a[1], wide * 0.96, wide * 1.8, sides, st.tower, 0, false, rot)
      } else {
        if (detail >= 1) {
          if (shape === 'square') for (let q = 0; q < 4; q++) {
            const p = (n: number): P2 => [a[0] + Math.cos(rot + n * 1.571) * wide * 0.95, a[1] + Math.sin(rot + n * 1.571) * wide * 0.95]
            crenel(ch, p(q), p(q + 1), ty + head, wallColor, 0.5, 1.5)
          } else crown(ch.solid, a[0], ty + head, a[1], wide * 0.94, wallColor)
        }
        beats.push([[a[0], ty + head, a[1]]])
      }
    }
  })
  const updateGates = (x: number, z: number, camH: number, nightNow: number, dt: number, siege?: boolean): void => {
    // ворота: днём открыты, ночью закрыты, но открываются, когда к ним подходишь; тап — ручной выбор, пока не уйдёшь
    for (const g of gateList) {
      const dh = Math.hypot(x - g.x, z - g.z)
      if (g.manual !== null && dh > 60) g.manual = null
      const auto = nightNow < 0.5 || (dh < 20 && camH < 30)
      g.target = (siege ?? g.manual ?? auto) ? 1 : 0
      if (g.open === g.target) continue
      g.open = g.target > g.open ? Math.min(g.target, g.open + dt / 1.5) : Math.max(g.target, g.open - dt / 1.5)
      const e = g.open * g.open * (3 - 2 * g.open)
      for (const lf of g.leaves) lf.mesh.rotation.y = lf.a0 + (lf.a1 - lf.a0) * e
    }
  }
  const toggleGate = (o: THREE.Vector3, d: THREE.Vector3): boolean => {
      // луч до земли; попадание — в объём проезда ворот
      for (let q = 0.5; q < 400; q += 0.5) {
        const x = o.x + d.x * q, y = o.y + d.y * q, z = o.z + d.z * q
        if (y < heightAt(x, z) - 0.3) break
        for (const g of gateList) {
          const dx = x - g.x, dz = z - g.z
          if (Math.abs(dx * g.ux + dz * g.uz) < g.pw + 1 && Math.abs(dx * g.nx + dz * g.nz) < g.hv + 2 && y > g.y - 1 && y < g.y + g.h + 2) {
            g.manual = !(g.target > 0.5)
            return true
          }
        }
      }
      return false
    }
  return { gateShut, updateGates, toggleGate, flagSites, beats }
}
