import * as THREE from 'three'
import type { Bucket } from '../city3d'
import type { P2 } from './parser'
import type { RoofShape } from './styles'

export interface RoofSpec {
  shape: RoofShape
  wallCol: string
  roofCol: string
  stoneCol: string
  trimCol: string
  eaveY: number
  pitch: number
  overhang: number
  hasDormer: boolean
  hasChimney: boolean
}

function growRing(r: P2[], by: number): P2[] {
  const n = r.length
  return r.map((p, i) => {
    const a = r[(i - 1 + n) % n], b = r[(i + 1) % n]
    const dx1 = p[0] - a[0], dz1 = p[1] - a[1], l1 = Math.hypot(dx1, dz1) || 1
    const dx2 = b[0] - p[0], dz2 = b[1] - p[1], l2 = Math.hypot(dx2, dz2) || 1
    const nx = -(dz1 / l1 + dz2 / l2), nz = dx1 / l1 + dx2 / l2, nl = Math.hypot(nx, nz) || 1
    return [p[0] + (nx / nl) * by, p[1] + (nz / nl) * by]
  })
}

/**
 * C. Procedural Roof Generator: строит 7 типов крыш по контуру здания и OBB.
 */
export function buildProceduralRoof(
  solid: Bucket,
  roof: Bucket,
  r: P2[],
  obb: { cx: number; cz: number; ux: number; uz: number; L: number; W: number },
  spec: RoofSpec,
  lod: 0 | 1 | 2
): { topY: number; chimneyPos?: [number, number, number] } {
  const { shape, roofCol, wallCol, stoneCol, trimCol, eaveY, pitch, overhang } = spec
  const rot = Math.atan2(obb.uz, obb.ux)
  const hw = Math.max(1.4, obb.W / 2), hl = Math.max(1.8, obb.L / 2)
  const rise = Math.max(1.1, Math.min(7.5, hw * pitch))

  if (shape === 'flat') {
    const tris = THREE.ShapeUtils.triangulateShape(r.map(([x, z]) => new THREE.Vector2(x, z)), [])
    for (const [i, j, k] of tris) roof.tri([r[i][0], eaveY, r[i][1]], [r[j][0], eaveY, r[j][1]], [r[k][0], eaveY, r[k][1]], roofCol)
    if (lod >= 1) {
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length], len = Math.hypot(b[0] - a[0], b[1] - a[1])
        solid.box((a[0] + b[0]) / 2, eaveY, (a[1] + b[1]) / 2, len + 0.25, 0.55, 0.32, stoneCol, Math.atan2(b[1] - a[1], b[0] - a[0]))
      }
    }
    return { topY: eaveY + 0.6 }
  }

  if (shape === 'dome') {
    const rad = Math.min(hl, hw) * 0.92
    solid.cyl(obb.cx, eaveY, obb.cz, rad, 0.9, lod === 0 ? 8 : 14, stoneCol)
    roof.cyl(obb.cx, eaveY + 0.9, obb.cz, rad * 0.96, rise * 0.65, lod === 0 ? 8 : 14, roofCol, rad * 0.45)
    roof.cyl(obb.cx, eaveY + 0.9 + rise * 0.65, obb.cz, rad * 0.45, rise * 0.45, lod === 0 ? 8 : 14, roofCol, 0)
    if (lod >= 1) solid.cyl(obb.cx, eaveY + 0.9 + rise * 1.1, obb.cz, 0.08, 1.1, 6, trimCol, 0.02)
    return { topY: eaveY + 1.1 + rise }
  }

  if (shape === 'spire') {
    const rad = Math.min(hl, hw) * 0.88
    roof.cyl(obb.cx, eaveY, obb.cz, rad + overhang, rise * 1.65, r.length === 4 ? 4 : 8, roofCol, 0, false, rot + Math.PI / 4)
    if (lod >= 1) solid.cyl(obb.cx, eaveY + rise * 1.65, obb.cz, 0.08, 1.4, 5, trimCol, 0.02)
    return { topY: eaveY + rise * 1.65 + 1.4 }
  }

  const over = growRing(r, lod === 0 ? overhang * 0.6 : overhang)
  const overH = eaveY - overhang * 0.25

  if (shape === 'hip' || shape === 'mansard') {
    const rTop = shape === 'mansard' ? rise * 0.95 : rise
    const inset = shape === 'mansard' ? 0.52 : 0.16
    const uOff = Math.max(0, hl - hw * (1 - inset))
    const a: [number, number, number] = [obb.cx - obb.ux * uOff, eaveY + rTop, obb.cz - obb.uz * uOff]
    const b: [number, number, number] = [obb.cx + obb.ux * uOff, eaveY + rTop, obb.cz + obb.uz * uOff]
    for (let i = 0; i < over.length; i++) {
      const p = over[i], q = over[(i + 1) % over.length]
      const dp = (p[0] - obb.cx) * obb.ux + (p[1] - obb.cz) * obb.uz
      const dq = (q[0] - obb.cx) * obb.ux + (q[1] - obb.cz) * obb.uz
      const ap = dp < 0 ? a : b, aq = dq < 0 ? a : b
      if (ap === aq) roof.tri([p[0], overH, p[1]], [q[0], overH, q[1]], ap, roofCol)
      else roof.quad([p[0], overH, p[1]], [q[0], overH, q[1]], aq, ap, roofCol)
    }
    if (shape === 'mansard' && lod >= 1) {
      roof.box(obb.cx, eaveY + rTop, obb.cz, uOff * 2 + hw * 0.75, 0.35, hw * 0.9, roofCol, rot)
    }
    if (lod >= 1 && spec.hasChimney) {
      const cx = obb.cx + obb.ux * (uOff * 0.4), cz = obb.cz + obb.uz * (uOff * 0.4)
      solid.box(cx, eaveY + rTop * 0.5, cz, 0.72, rTop * 0.7 + 0.9, 0.72, stoneCol, rot)
      return { topY: eaveY + rTop + 0.9, chimneyPos: [cx, eaveY + rTop + 1.0, cz] }
    }
    return { topY: eaveY + rTop }
  }

  // gable или stepped (двускатная крыша с щипцом / ступенчатым щипцом)
  const toV = (p: P2): number => -(p[0] - obb.cx) * obb.uz + (p[1] - obb.cz) * obb.ux
  const ridgeA: [number, number, number] = [obb.cx - obb.ux * hl, eaveY + rise, obb.cz - obb.uz * hl]
  const ridgeB: [number, number, number] = [obb.cx + obb.ux * hl, eaveY + rise, obb.cz + obb.uz * hl]
  for (let i = 0; i < over.length; i++) {
    const p = over[i], q = over[(i + 1) % over.length]
    const vp = toV(p), vq = toV(q)
    if (vp * vq >= 0) {
      const rp = (p[0] - obb.cx) * obb.ux + (p[1] - obb.cz) * obb.uz < 0 ? ridgeA : ridgeB
      const rq = (q[0] - obb.cx) * obb.ux + (q[1] - obb.cz) * obb.uz < 0 ? ridgeA : ridgeB
      if (rp !== rq) roof.quad([p[0], overH, p[1]], [q[0], overH, q[1]], rq, rp, roofCol)
      else roof.tri([p[0], overH, p[1]], [q[0], overH, q[1]], rp, roofCol)
    }
  }
  // треугольные фронтоны торцов
  for (const sgn of [-1, 1]) {
    const gx = obb.cx + obb.ux * hl * sgn, gz = obb.cz + obb.uz * hl * sgn
    const p0: [number, number, number] = [gx - obb.uz * hw, eaveY, gz + obb.ux * hw]
    const p1: [number, number, number] = [gx + obb.uz * hw, eaveY, gz - obb.ux * hw]
    const pk: [number, number, number] = [gx, eaveY + rise, gz]
    solid.tri(p0, p1, pk, wallCol)
    if (shape === 'stepped' && lod >= 1) {
      for (let st = 0; st < 3; st++) {
        const t = st / 3, w = hw * 2 * (1 - t)
        solid.box(gx, eaveY + t * rise, gz, 0.35, rise / 3 + 0.15, w, stoneCol, rot)
      }
    }
  }
  if (lod >= 2 && spec.hasDormer && obb.L > 6 && obb.W > 4) {
    const dx = obb.cx - obb.uz * (hw * 0.55), dz = obb.cz + obb.ux * (hw * 0.55)
    solid.box(dx, eaveY + rise * 0.2, dz, 1.3, rise * 0.5, 1.2, wallCol, rot)
    roof.box(dx, eaveY + rise * 0.7, dz, 1.6, 0.16, 1.5, roofCol, rot)
  }
  if (lod >= 1 && spec.hasChimney) {
    const cx = obb.cx + obb.ux * (hl * 0.35), cz = obb.cz + obb.uz * (hl * 0.35)
    solid.box(cx, eaveY + rise * 0.65, cz, 0.72, rise * 0.55 + 0.9, 0.72, stoneCol, rot)
    return { topY: eaveY + rise + 0.9, chimneyPos: [cx, eaveY + rise + 1.0, cz] }
  }
  return { topY: eaveY + rise }
}
