import * as THREE from 'three'
import type { Bucket } from '../city3d'
import type { ParsedBuilding } from './parser'
import { hashSeed } from './parser'
import type { ArchProfile } from './styles'
import { pickRoofShape } from './styles'
import { buildProceduralRoof } from './roofs'
import type { CityLodManager } from './lod'

const mixHex = (a: string, b: string, t: number): string => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()

function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
}

/**
 * B. Procedural Building Generator: строит здание в 3 уровнях детализации (LOD 0, 1, 2)
 * строго по контуру 2D-плана.
 */
export function buildProceduralBuildingLODs(
  lodMgr: CityLodManager,
  b: ParsedBuilding,
  baseY: number,
  profile: ArchProfile,
  cityId: string
): { topY: number; chimney?: [number, number, number] } {
  const rv = rng(hashSeed(`${cityId}:${b.index}`))
  const st = profile.baseStyle
  const wallCol = st.plaster[Math.floor(rv() * st.plaster.length)]
  const roofCol = st.roof[Math.floor(rv() * st.roof.length)]
  const stoneCol = st.stone
  const trimCol = st.timber
  const shutterCol = st.shutter.length ? st.shutter[Math.floor(rv() * st.shutter.length)] : trimCol

  const floors = Math.max(
    1,
    Math.min(4, Math.round((b.area > 140 ? 2.6 : b.area > 75 ? 1.8 : 1.1) + st.floors + profile.floorBonus + (rv() - 0.35) * 0.8))
  )
  const fh = 2.75
  const eaveH = floors * fh + 0.4
  const shape = pickRoofShape(profile, rv(), b.special)
  const hasDormer = rv() < profile.dormerChance
  const hasChimney = rv() < profile.chimneyChance
  const hasBalcony = floors >= 2 && rv() < profile.balconyChance
  const hasShutters = rv() < 0.65

  const bucket = lodMgr.chunkAt(b.center[0], b.center[1])
  let topY = baseY + eaveH
  let chimney: [number, number, number] | undefined

  const emit = (solid: Bucket, roof: Bucket, lod: 0 | 1 | 2): void => {
    const r = b.ring
    // 1. Объём стен по контуру с плана
    for (let i = 0; i < r.length; i++) {
      const p = r[i], q = r[(i + 1) % r.length]
      solid.quad([p[0], baseY - 1.5, p[1]], [q[0], baseY - 1.5, q[1]], [q[0], baseY + eaveH, q[1]], [p[0], baseY + eaveH, p[1]], wallCol)
      if (lod >= 1) {
        // каменный цоколь
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
        const nx = (q[1] - p[1]) / l * 0.06, nz = -(q[0] - p[0]) / l * 0.06
        solid.quad([p[0] + nx, baseY - 0.5, p[1] + nz], [q[0] + nx, baseY - 0.5, q[1] + nz], [q[0] + nx, baseY + 0.6, q[1] + nz], [p[0] + nx, baseY + 0.6, p[1] + nz], stoneCol)
      }
      if (lod === 2) {
        // фасадные окна, рамы и ставни
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
        const nx = (q[1] - p[1]) / l, nz = -(q[0] - p[0]) / l
        const rot = Math.atan2(q[1] - p[1], q[0] - p[0])
        const nw = Math.floor(l / 2.6)
        for (let fl = 0; fl < floors; fl++) {
          const wy = baseY + 1.0 + fl * fh
          for (let wi = 0; wi < nw; wi++) {
            const t = (wi + 0.5) / nw
            const wx = p[0] + (q[0] - p[0]) * t + nx * 0.07, wz = p[1] + (q[1] - p[1]) * t + nz * 0.07
            solid.box(wx, wy, wz, 0.85, 1.05, 0.08, '#2b333b', rot)
            solid.box(wx, wy - 0.08, wz, 1.02, 0.1, 0.18, stoneCol, rot)
            if (hasShutters && l > 3.8) {
              const ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l
              solid.box(wx - ux * 0.58, wy, wz - uz * 0.58, 0.34, 1.02, 0.07, shutterCol, rot)
              solid.box(wx + ux * 0.58, wy, wz + uz * 0.58, 0.34, 1.02, 0.07, shutterCol, rot)
            }
          }
        }
        // карниз под крышей
        solid.box((p[0] + q[0]) / 2 + nx * 0.08, baseY + eaveH - 0.15, (p[1] + q[1]) / 2 + nz * 0.08, l, 0.22, 0.16, mixHex(wallCol, '#000', 0.2), rot)
      }
    }

    if (lod === 2 && hasBalcony && r.length >= 3) {
      const p = r[0], q = r[1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
      const nx = (q[1] - p[1]) / l, nz = -(q[0] - p[0]) / l
      const rot = Math.atan2(q[1] - p[1], q[0] - p[0])
      const mx = (p[0] + q[0]) / 2 + nx * 0.55, mz = (p[1] + q[1]) / 2 + nz * 0.55
      solid.box(mx, baseY + fh * 0.98, mz, Math.min(3.2, l * 0.55), 0.14, 1.1, trimCol, rot)
      solid.box(mx + nx * 0.48, baseY + fh * 0.98 + 0.14, mz + nz * 0.48, Math.min(3.2, l * 0.55), 0.72, 0.09, trimCol, rot)
    }

    const res = buildProceduralRoof(
      solid,
      roof,
      r,
      b.obb,
      {
        shape,
        wallCol,
        roofCol,
        stoneCol,
        trimCol,
        eaveY: baseY + eaveH,
        pitch: st.pitch,
        overhang: lod === 0 ? 0.2 : 0.38,
        hasDormer,
        hasChimney
      },
      lod
    )
    if (lod === 2) {
      topY = res.topY
      chimney = res.chimneyPos
    }
  }

  emit(bucket.lod0.solid, bucket.lod0.roof, 0)
  emit(bucket.lod1.solid, bucket.lod1.roof, 1)
  emit(bucket.lod2.solid, bucket.lod2.roof, 2)

  return { topY, chimney }
}
