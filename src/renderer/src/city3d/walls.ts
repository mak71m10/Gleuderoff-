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
}

type Climb = { ax: number; az: number; bx: number; bz: number; w: number; ya: number; yb: number }
interface WallOptions extends Pick<FootprintOptions, 'wallLines' | 'heightAt' | 'S' | 'orcCamp' | 'type'>,
  Pick<ReturnType<typeof planWalls>, 'gatesOn' | 'waterOn' | 'spansOf' | 'wallProfile' | 'cornerTowers' | 'gateRoad' | 'gateAt'> {
  bridgeAt: (x: number, z: number) => number | null
  st: StylePalette
  abandoned: boolean
  detail: number
  chunkAt: (x: number, z: number) => Chunk
  centerOf: (r: P2[]) => P2
  mixHex: (a: string, b: string, t: number) => string
  crenel: (chunk: Chunk, a: P2, b: P2, y: number, col: string, t: number) => void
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

export function planWalls({ material, wallLines, roads, heightAt, fillLine, fillPoly, hasWater, bridgeList, S, k, orcCamp, type }: FootprintOptions) {
  const wallProfile = (w: Line, index: number) => {
    const citadel = index === S.citadel
    const wood = orcCamp ? S.style !== 'orc-camp-teeth' || !citadel
      : material === 'частокол' || !material && (S.style === 'viking' || S.style === 'norse')
    const earth = !citadel && !wood && (material === 'земляной вал' || !material && ['orda', 'kogal', 'tavar'].includes(S.style))
    return {
      wood, earth, shrineFence: orcCamp && type === 'temple',
      thickness: earth ? 8 : wood ? 1.4 : Math.max(1.8, Math.min(3.2, w.w / 2)),
      towerR: Math.max(2.4, Math.min(4.4, S.tower / k * 0.9)),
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
        const rad = wood ? 1.3 : 2.4
        for (const side of [-1, 1]) {
          const d = side * (wood ? 4 : opening + rad)
          const x = cx + ux * d, z = cz + uz * d
          // Прямоугольник опоры точно примыкает к проезду.
          const depth = wood ? 1.3 : (th + 3.4) / 2
          const point = (u: number, v: number): P2 => [x + ux * u - uz * v, z + uz * u + ux * v]
          fillPoly([point(-rad, -depth), point(rad, -depth), point(rad, depth), point(-rad, depth)], -1)
          towerSpots.push({ x, z, r: rad + 0.65 })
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
  return { gatesOn, waterOn, spansOf, gatePts, towerSpots, wallProfile, cornerTowers, gateRoad, gateAt }
}

export function buildWalls({
  wallLines, heightAt, S, orcCamp, type, gatesOn, waterOn, spansOf, wallProfile, cornerTowers, gateRoad, gateAt,
  bridgeAt, st, abandoned, detail, chunkAt, centerOf, mixHex, crenel, addStair,
  climbs, scene, solidMat, disposable, newBucket,
}: WallOptions) {
  const flagSites: [number, number, number][] = []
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
  const addGate = (cx: number, cz: number, y: number, ux: number, uz: number, nx: number, nz: number, pw: number, hv: number, doorH: number, col: string, band: string, rd: { dx: number; dz: number; e: number; off: number }): void => {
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
      b.box(L / 2, 0, 0, L - 0.04, doorH, 0.24, col)
      // доски и железные полосы
      if (detail >= 1) {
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
  // надвратное строение: башни, арка проезда, решётка; вид зависит от стиля города. nx,nz — наружу
  const gatehouse = (cx: number, cz: number, ux: number, uz: number, nx: number, nz: number, th: number, wh: number): void => {
    if (gateList.some((g) => Math.hypot(g.x - cx, g.z - cz) < 3)) return
    const y = bridgeAt(cx, cz) ?? heightAt(cx, cz), s = chunkAt(cx, cz).solid, rot = Math.atan2(uz, ux)
    const kind = dwStyle || gnStyle ? 'dwarf' : elStyle ? 'elf' : S.style === 'south' || S.style === 'she' || S.style === 'vuf' || S.style === 'tos' || S.style === 'pirt' || S.style === 'etow' || S.style === 'dctm' || S.style === 'nall' || S.style === 'jaka' || S.style === 'orda' ? 'south' : S.style === 'styria' || S.style === 'ondr' || S.style === 'okr' || S.style === 'buv' ? 'dark' : 'human'
    const D = th + 3.4 // глубина башни поперёк стены
    const rd = gateRoad(cx, cz, nx, nz)
    const pw = gateSpan(ux, uz, nx, nz, rd, D / 2)
    const wc = wallColor, dk = '#1c1713'
    const bx = (u: number, v: number, h: number, sx: number, sh: number, sz: number, col: string, r = 0): void => s.box(cx + ux * u + nx * v, y + h, cz + uz * u + nz * v, sx, sh, sz, col, rot + r)
    const roofC = kind === 'dark' ? '#34323a' : kind === 'elf' ? '#4f8f72' : st.roof[0]
    const stoneC = mixHex(st.stone, wc, 0.3)
    const main = gateAt(cx, cz)?.main
    const top = Math.max(7, wh + (main ? 2.6 : 1.2)) // верх надвратного пролёта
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
      } else {
        const T = kind === 'dwarf' ? 5.2 : 4.8, ht = Math.max(9, wh + (kind === 'dwarf' ? 2.6 : main ? 6.4 : 4.4))
        const u = sd * (pw + T / 2)
        bx(u, 0, -3, T, ht + 3, D, wc)
        bx(u, 0, -0.2, T + 0.5, 1.4, D + 0.5, mixHex(wc, '#000', 0.16)) // цоколь
        bx(u, 0, ht - 0.6, T + 0.9, 0.7, D + 0.9, stoneC) // карниз
        if (detail >= 1) for (const c0 of [-1.4, 0, 1.4]) bx(u + c0, D / 2 + 0.18, ht - 1.2, 0.35, 0.75, 0.35, stoneC) // машикули
        if (kind === 'human' || kind === 'dark') {
          const rh = T * (kind === 'dark' ? 1.7 : 1.3)
          s.cyl(cx + ux * u, y + ht, cz + uz * u, (T + 0.9) * 0.71, rh, 4, roofC, 0, false, rot + Math.PI / 4)
          flagSites.push([cx + ux*u, y + ht + rh, cz + uz*u])
        } else {
          flagSites.push([cx + ux*u, y + ht, cz + uz*u])
          for (const f of [-1, 1]) {
            crenel(chunkAt(cx, cz), [cx + ux * (u - T / 2 - 0.2) + nx * (D / 2 + 0.2) * f, cz + uz * (u - T / 2 - 0.2) + nz * (D / 2 + 0.2) * f], [cx + ux * (u + T / 2 + 0.2) + nx * (D / 2 + 0.2) * f, cz + uz * (u + T / 2 + 0.2) + nz * (D / 2 + 0.2) * f], y + ht + 0.1, wc, 0.5)
          }
        }
        if (detail >= 1) for (const v of [-1, 1]) for (const du of [-0.9, 0.9]) bx(u + du, v * (D / 2 + 0.03), wh * 0.5, 0.32, 1.5, 0.1, dk)
      }
    }
    // Свод непрерывен на всю глубину. Каждый клин состоит из граней,
    // поэтому край арки гладкий, а соседние камни не мерцают вблизи.
    const Hs = kind === 'dwarf' ? 4.1 : kind === 'dark' ? 2.6 : kind === 'elf' ? 3.0 : 2.9
    const rise = kind === 'dwarf' ? 0 : kind === 'dark' ? 2.9 : kind === 'elf' ? 3.6 : kind === 'south' ? 2.2 : 2.4
    const sh = (t: number): number => kind === 'south' ? Math.sqrt(Math.max(0, 1 - t * t)) : Math.pow(Math.max(0, 1 - t), kind === 'elf' ? 0.55 : 0.7)
    const count = detail ? 16 : 8, depth = (th + 1.6) / 2
    const pt = (u: number, v: number, h: number): V3 => [cx + ux*u + nx*v, y+h, cz + uz*u + nz*v]
    for (let i = 0; i < count; i++) {
      const a = -pw * Math.cos(Math.PI*i/count), b = -pw * Math.cos(Math.PI*(i+1)/count)
      const ha = Hs + rise * sh(Math.abs(a)/pw), hb = Hs + rise * sh(Math.abs(b)/pw)
      const bevel = i === count/2 || i === count/2-1 ? 0.74 : 0.53
      const color = kind === 'elf' ? '#e6dcc0' : mixHex(stoneC, wc, i%2 ? 0.49 : 0.13)
      for (const sign of [-1, 1]) {
        const d = sign * depth, lip = d + sign * 0.14
        s.quad(pt(a,d,ha), pt(b,d,hb), pt(b,d,top), pt(a,d,top), wc)
        s.quad(pt(a,lip,ha), pt(b,lip,hb), pt(b,lip,hb+bevel), pt(a,lip,ha+bevel), color)
        s.quad(pt(a,d,ha+bevel),pt(b,d,hb+bevel),pt(b,lip,hb+bevel),pt(a,lip,ha+bevel),color)
      }
      s.quad(pt(a,-depth-0.14,ha), pt(b,-depth-0.14,hb), pt(b,depth+0.14,hb), pt(a,depth+0.14,ha), '#443b32')
    }
    bx(0,0,top-0.17,pw*2,0.18,depth*2,wc)
    if (kind === 'dwarf') {
      bx(0, 0, Hs - 0.4, 2 * pw + 0.8, 0.9, th + 2.2, stoneC) // тяжёлая перемычка
      if (detail >= 1) for (let q = -3; q <= 3; q++) bx(q * 0.62, th / 2 + 1.12, Hs + 0.9, 0.22, 0.5, 0.06, '#c9a24a') // золотые руны
    }
    // зубцы над проездом
    if (kind !== 'elf') for (const f of [1, -1]) crenel(chunkAt(cx, cz), [cx - ux * pw + nx * (th / 2 + 0.7) * f, cz - uz * pw + nz * (th / 2 + 0.7) * f], [cx + ux * pw + nx * (th / 2 + 0.7) * f, cz + uz * pw + nz * (th / 2 + 0.7) * f], y + top, wc, 0.4)
    else for (let q = -2; q <= 2; q++) s.cyl(cx + ux * q * 0.9, y + top, cz + uz * q * 0.9, 0.22, 1.5, 5, '#f0e8d0', 0.03)
    if (main) {
      bx(0, 0, top - 0.28, 2 * pw + 0.7, 0.32, th + 2.2, stoneC)
      for (const side of [-1, 1]) {
        bx(side * (pw + 2.4), D / 2 + 0.06, wh * 0.58, 1.38, 4.2, 0.12, '#7b2730')
        bx(side * (pw + 2.4), D / 2 + 0.14, wh * 0.58 + 0.42, 1.4, 0.14, 0.1, '#c7a25b')
      }
    }
    // герб и фонари-жаровни у арки ворот
    const gh = Hs + rise + 0.55
    bx(0, th / 2 + 0.88, gh, 1.1, Math.min(1.5, top - gh - 0.1), 0.08, kind === 'dark' ? '#2a1a2a' : kind === 'elf' ? '#3e7d5c' : '#8f2f2f')
    if (detail >= 1) for (const sd of [-1, 1]) {
      bx(sd * (pw + 0.4), D / 2 + 0.35, 2.4, 0.28, 0.5, 0.28, '#2b2824')
      chunkAt(cx, cz).glow.box(cx + ux * sd * (pw + 0.4) + nx * (D / 2 + 0.35), y + 2.95, cz + uz * sd * (pw + 0.4) + nz * (D / 2 + 0.35), 0.32, 0.38, 0.32, '#ffffff', rot)
    }
    // решётка поднята под свод — проезду не мешает
    if (detail >= 1 && kind !== 'elf') {
      const nq = Math.floor((pw - 0.3) / 0.55)
      for (let q = -nq; q <= nq; q++) {
        const u = q * 0.55, hA = Hs + rise * sh(Math.abs(u) / pw)
        bx(u, 0, hA - 1.1, 0.12, 1.2, 0.12, '#2a2a2e')
      }
    }
    // створки
    const dc = kind === 'dwarf' ? '#3c4046' : kind === 'elf' ? '#c9b98a' : mixHex(st.timber, '#000', 0.25)
    addGate(cx, cz, y, ux, uz, nx, nz, pw, th / 2 + 0.7, Hs - 0.2, dc, kind === 'elf' ? '#9a8a5a' : '#2a2c30', rd)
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
    const wh = profile.earth ? 4.2 : (isCit ? 9 : 7) * (S.style === 'styria' ? 1.15 : 1)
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
          if (detail >= 1) {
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
        const sw = 2.6, rl0 = wh / 0.5
        if (!profile.earth && L >= rl0 + 6 && (stairCount++ % 3 === 0)) {
          const sc1 = mixHex(st.timber, '#000', 0.08), sc2 = mixHex(st.timber, '#000', 0.16)
          const wc = centerOf(r), mm = a[0] + ux * (s0 + L / 2), mz0 = a[1] + uz * (s0 + L / 2)
          const isg = (wc[0] - mm) * nx + (wc[1] - mz0) * nz >= 0 ? 1 : -1 // внутрь контура этой стены (замок — к замку)
          const off = isg * (th / 2 - 0.5 + sw / 2)
          let done = false
          for (const slope of [0.5, 0.42, 0.6]) {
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
      const ty = heightAt(a[0], a[1]), ch = chunkAt(a[0], a[1])
      ch.solid.cyl(a[0], ty - 2, a[1], towerR, wh + 4.5, detail ? 12 : 8, wallColor)
      const pitched = profile.earth || i % 3 === 0 && S.style !== 'south' && !noronado
      if (i % 3 === 0) flagSites.push([a[0],ty + wh + 2.5 + (pitched ? towerR * 2.1 : 0),a[1]])
      if (pitched) ch.solid.cyl(a[0], ty + wh + 2.5, a[1], towerR * 1.15, towerR * 2.1, 12, st.tower, 0, false)
      else if (detail >= 1) for (let m = 0; m < 10; m++) { const q = (m / 10) * 6.283; ch.solid.box(a[0] + Math.cos(q) * towerR, ty + wh + 2.5, a[1] + Math.sin(q) * towerR, 1, 1.1, 0.5, wallColor, q + 1.57) }
    }
  })
  const updateGates = (x: number, z: number, camH: number, nightNow: number, dt: number): void => {
    // ворота: днём открыты, ночью закрыты, но открываются, когда к ним подходишь; тап — ручной выбор, пока не уйдёшь
    for (const g of gateList) {
      const dh = Math.hypot(x - g.x, z - g.z)
      if (g.manual !== null && dh > 60) g.manual = null
      const auto = nightNow < 0.5 || (dh < 20 && camH < 30)
      g.target = (g.manual ?? auto) ? 1 : 0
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
  return { gateShut, updateGates, toggleGate, flagSites }
}
