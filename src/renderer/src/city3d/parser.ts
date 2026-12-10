import type { CityPlan, PlanLine, PlanScene } from '../city3d'
import { areaOf, centerOf, pixelsPerMeter, ringOf } from '../city3d'

export const GENERATOR_VERSION = '2.0.0'

export type P2 = [number, number]

export interface ParsedBuilding {
  index: number
  ring: P2[]
  center: P2
  area: number
  district: number
  special: boolean
  obb: { cx: number; cz: number; ux: number; uz: number; L: number; W: number }
}

export interface ParsedCity {
  cityId: string
  seed: number
  version: string
  k: number
  width: number
  height: number
  center: P2
  radius: number
  scene: PlanScene
  buildings: ParsedBuilding[]
  landmarks: Map<number, string>
  squares: P2[][]
  walls: { r: P2[]; w: number }[]
  roads: { r: P2[]; w: number }[]
  rivers: { r: P2[]; w: number }[]
  water: P2[][]
  bridges: { r: P2[]; w: number }[]
  planks: { r: P2[]; w: number }[]
  fields: P2[][]
  greens: P2[][]
  districts: P2[][]
  warnings: string[]
}

export function hashSeed(s: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h
}

/** Очистка полигона: удаление почти совпадающих вершин и замыкающего дубля */
export function cleanPolygon(raw: P2[], eps = 0.08): P2[] {
  if (raw.length < 3) return []
  const out: P2[] = []
  for (const p of raw) {
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue
    const prev = out[out.length - 1]
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > eps) out.push(p)
  }
  if (out.length > 2) {
    const first = out[0], last = out[out.length - 1]
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= eps) out.pop()
  }
  return out.length >= 3 ? out : []
}

function computeOBB(r: P2[]): { cx: number; cz: number; ux: number; uz: number; L: number; W: number } {
  let bestA = 1e18, best = { cx: 0, cz: 0, ux: 1, uz: 0, L: 4, W: 4 }
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < 1e-4) continue
    const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9
    for (const p of r) {
      const u = p[0] * ux + p[1] * uz, v = -p[0] * uz + p[1] * ux
      if (u < u0) u0 = u; if (u > u1) u1 = u
      if (v < v0) v0 = v; if (v > v1) v1 = v
    }
    const area = (u1 - u0) * (v1 - v0)
    if (area < bestA) {
      bestA = area
      const um = (u0 + u1) / 2, vm = (v0 + v1) / 2
      best = { cx: um * ux - vm * uz, cz: um * uz + vm * ux, ux, uz, L: u1 - u0, W: v1 - v0 }
    }
  }
  if (best.W > best.L) return { cx: best.cx, cz: best.cz, ux: -best.uz, uz: best.ux, L: best.W, W: best.L }
  return best
}

/**
 * A. City Map Parser: неразрушающий разбор существующего 2D-плана в нормализованную 3D-структуру.
 */
export function parseCityPlan(plan: CityPlan, cityId: string): ParsedCity {
  const warnings: string[] = []
  const S: PlanScene = plan.scene ?? {
    s: 1, style: 'empire', forest: 0.1, tower: 7.6, droof: [], citadel: -1,
    dist: [], water: [], fields: [], greens: [], squares: [], walls: [], roads: [], rivers: [], planks: []
  }
  const k = pixelsPerMeter(plan)
  const width = (plan.w || 2048) / k
  const height = (plan.h || 2048) / k
  const landmarks = new Map<number, string>()
  for (const l of plan.landmarks ?? []) landmarks.set(l.b, l.name)

  const buildings: ParsedBuilding[] = []
  let sumX = 0, sumZ = 0
  plan.buildings.forEach((raw, index) => {
    const r = cleanPolygon(ringOf(raw, k, 2))
    if (r.length < 3) {
      warnings.push(`Здание #${index}: вырожденный контур (< 3 вершин)`)
      return
    }
    const area = Math.abs(areaOf(r))
    if (area < 2) {
      warnings.push(`Здание #${index}: слишком малая площадь (${area.toFixed(1)} м²)`)
      return
    }
    const c = centerOf(r)
    sumX += c[0]; sumZ += c[1]
    buildings.push({
      index,
      ring: r,
      center: c,
      area,
      district: raw[0] ?? 0,
      special: raw[1] === 1 || landmarks.has(index),
      obb: computeOBB(r)
    })
  })

  const center: P2 = buildings.length ? [sumX / buildings.length, sumZ / buildings.length] : [width / 2, height / 2]
  let maxR = 40
  for (const b of buildings) maxR = Math.max(maxR, Math.hypot(b.center[0] - center[0], b.center[1] - center[1]))

  const mapLines = (arr?: PlanLine[]) => (arr ?? []).map((q) => ({ r: ringOf(q.r, k), w: (q.w || 4) / k })).filter((q) => q.r.length >= 2)
  const mapPolys = (arr?: number[][]) => (arr ?? []).map((f) => cleanPolygon(ringOf(f, k))).filter((r) => r.length >= 3)

  return {
    cityId,
    seed: hashSeed(`${cityId}@${GENERATOR_VERSION}`),
    version: GENERATOR_VERSION,
    k,
    width,
    height,
    center,
    radius: maxR,
    scene: S,
    buildings,
    landmarks,
    squares: mapPolys(S.squares),
    walls: mapLines(S.walls),
    roads: mapLines(S.roads),
    rivers: mapLines(S.rivers),
    water: mapPolys(S.water),
    bridges: mapLines(S.bridges),
    planks: mapLines(S.planks),
    fields: mapPolys(S.fields),
    greens: mapPolys(S.greens),
    districts: mapPolys(S.dist),
    warnings
  }
}
