import * as THREE from 'three'
import { Bucket } from '../city3d'

export interface LodBuckets {
  lod0: { solid: Bucket; roof: Bucket }
  lod1: { solid: Bucket; roof: Bucket }
  lod2: { solid: Bucket; roof: Bucket }
}

export interface ChunkLodGroup {
  cx: number
  cz: number
  lod0: THREE.Group
  lod1: THREE.Group
  lod2: THREE.Group
}

/**
 * Пространственный менеджер чанков LOD 0 / LOD 1 / LOD 2:
 * - LOD 0: > 280 м (упрощённые объёмы)
 * - LOD 1: 125–280 м (средняя детализация: цоколи, дымоходы, крылечки)
 * - LOD 2: < 125 м (полная детализация фасадов: окна, ставни, балконы, люкарны)
 */
export class CityLodManager {
  readonly chunks = new Map<string, LodBuckets>()
  readonly groups: ChunkLodGroup[] = []
  private readonly cell: number
  private readonly originX: number
  private readonly originZ: number

  constructor(originX: number, originZ: number, cell = 95) {
    this.originX = originX
    this.originZ = originZ
    this.cell = cell
  }

  chunkAt(x: number, z: number): LodBuckets {
    const ix = Math.floor((x - this.originX) / this.cell)
    const iz = Math.floor((z - this.originZ) / this.cell)
    const key = `${ix},${iz}`
    let c = this.chunks.get(key)
    if (!c) {
      c = {
        lod0: { solid: new Bucket(), roof: new Bucket() },
        lod1: { solid: new Bucket(), roof: new Bucket() },
        lod2: { solid: new Bucket(), roof: new Bucket() }
      }
      this.chunks.set(key, c)
    }
    return c
  }

  finalize(
    scene: THREE.Scene,
    solidMat: THREE.Material,
    roofMat: THREE.Material,
    disposable: { dispose: () => void }[]
  ): void {
    for (const [key, b] of this.chunks) {
      const [ix, iz] = key.split(',').map(Number)
      const cx = this.originX + (ix + 0.5) * this.cell
      const cz = this.originZ + (iz + 0.5) * this.cell
      const mk = (pair: { solid: Bucket; roof: Bucket }): THREE.Group => {
        const g = new THREE.Group()
        const sg = pair.solid.geometry()
        if (sg) {
          const m = new THREE.Mesh(sg, solidMat)
          m.castShadow = m.receiveShadow = true
          m.name = 'lod_solid'
          g.add(m)
          disposable.push(sg)
        }
        const rg = pair.roof.geometry()
        if (rg) {
          const m = new THREE.Mesh(rg, roofMat)
          m.castShadow = m.receiveShadow = true
          m.name = 'lod_roof'
          g.add(m)
          disposable.push(rg)
        }
        scene.add(g)
        return g
      }
      this.groups.push({ cx, cz, lod0: mk(b.lod0), lod1: mk(b.lod1), lod2: mk(b.lod2) })
    }
  }

  update(camPos: THREE.Vector3, showBuildings: boolean, showRoofs: boolean): string {
    let c0 = 0, c1 = 0, c2 = 0
    for (const g of this.groups) {
      const d = Math.hypot(camPos.x - g.cx, camPos.z - g.cz)
      const active: 0 | 1 | 2 = d > 280 ? 0 : d > 125 ? 1 : 2
      if (active === 0) c0++; else if (active === 1) c1++; else c2++
      g.lod0.visible = active === 0
      g.lod1.visible = active === 1
      g.lod2.visible = active === 2
      for (const grp of [g.lod0, g.lod1, g.lod2]) {
        if (!grp.visible) continue
        for (const ch of grp.children) {
          if (ch.name === 'lod_solid') ch.visible = showBuildings
          if (ch.name === 'lod_roof') ch.visible = showRoofs
        }
      }
    }
    return `LOD2:${c2} LOD1:${c1} LOD0:${c0}`
  }
}
