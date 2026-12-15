import * as T from 'three'

export const enum Surface { Linen, Leather, Steel, Hair, Face, Braid, Skin, Plain }

// Один атлас на сцену. В каждой ячейке оставлен край для фильтрации на расстоянии.
export function citizenAtlas(): T.DataTexture {
  const size = 128, width = size * 4, data = new Uint8Array(width * size * 2 * 4)
  let seed = 62
  const bell = (x: number): number => Math.exp(-x * x)
  for (let tile = 0; tile < 8; tile++) for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i - 4) / 119, y = (j - 4) / 119
    const noise = ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296) - 0.5
    let l = 255, warm = 0
    switch (tile) {
      case Surface.Linen:
        l = 234 + 14 * noise + 8 * Math.cos(i * 2.1) * Math.sin(j * 2.1) - 21 * bell(2 * Math.sin(x * 29 + y * 1.3))
        break
      case Surface.Leather:
        l = 223 + noise * 26 + 15 * Math.sin(17 * x + Math.sin(7 * y)) - 40 * bell((y - .07) * 55)
        if (Math.abs(y - .12) < .008 && i % 8 < 6) l = 255
        break
      case Surface.Steel:
        l = 176 + 79 * bell(6 * (x - .35 - y * .21)) + 40 * Math.sin(y * 9) + noise * 8
        break
      case Surface.Hair:
        l = 191 + 36 * Math.sin(158 * x + 3 * y) + 28 * Math.sin(58 * x - y) + 14 * noise
        break
      case Surface.Face: {
        // Перед головы занимает середину развёртки. Тени глазниц, висков, скул и подбородка.
        const u = Math.abs(x - .5) * 6.28
        const cheeks = bell((u - .61) * 3) * bell((y - .39) * 10)
        const socket = bell((u - .4) * 4) * bell((y - .535) * 15)
        l = 248 - 50 * socket - 26 * bell((u - 1.32) * 3) - 55 * bell(y * 5) - 30 * bell((y - .85) * 8) + noise * 6
        warm = 32 * cheeks + 9 * socket
        break
      }
      case Surface.Braid:
        l = y < .12 || y > .88 || Math.abs(Math.abs((x * 18 % 1) - .5) + Math.abs(y - .5) - .34) < .09 ? 250 : 144
        break
      case Surface.Skin: l = 240 + 11 * noise - 19 * bell(y * 7)
    }
    const offset = ((tile % 4 * size + i) + ((tile >> 2) * size + j) * width) * 4
    data[offset] = Math.min(255, l + warm / 3)
    data[offset + 1] = Math.min(255, l - warm)
    data[offset + 2] = Math.min(255, l - warm * .8)
    data[offset + 3] = 255
  }
  const texture = new T.DataTexture(data, width, size * 2)
  texture.colorSpace = T.SRGBColorSpace
  texture.generateMipmaps = true
  texture.minFilter = T.LinearMipMapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

// Сечение снизу вверх: высота, полуоси, сдвиг вперёд и вбок.
type Ring = [number, number, number, number?, number?]
export class Tailor {
  private positions: number[] = []
  private uv: number[] = []
  private colors: number[] = []
  private indices: number[] = []
  private joints: number[] = []
  private bones: T.Bone[] = []
  private offsets = new Map<T.Bone, T.Vector3>()
  constructor(readonly fine: boolean) {}

  joint(parent: T.Bone | null, x = 0, y = 0, z = 0): T.Bone {
    const bone = new T.Bone()
    bone.position.set(x, y, z)
    const offset = bone.position.clone()
    if (parent) {
      parent.add(bone)
      offset.add(this.offsets.get(parent)!)
    }
    this.offsets.set(bone, offset)
    this.bones.push(bone)
    return bone
  }

  loft(bone: T.Bone, color: string, surface: Surface, rings: Ring[], segments = 14, folds = 0, arc = Math.PI): void {
    const n = this.fine ? segments : Math.max(4, Math.floor(segments * .45))
    const base = this.positions.length / 3, b = this.bones.indexOf(bone)
    const c = new T.Color(color), offset = this.offsets.get(bone)!
    const low = rings[0][0], span = rings[rings.length - 1][0] - low
    for (let j = 0; j < rings.length; j++) {
      const [y, rx, rz, z = 0, x = 0] = rings[j]
      const v = (y - low) / span
      for (let i = 0; i <= n; i++) {
        const u = i / n, a = (2 * u - 1) * arc
        const pleat = folds * Math.cos(a * 9 + .55 * v) * (1 - v)
        this.positions.push(offset.x + x + Math.sin(a) * (rx + pleat), offset.y + y, offset.z + z + Math.cos(a) * (rz + pleat))
        this.uv.push(((surface % 4) + .035 + .93 * u) / 4, ((surface >> 2) + .035 + .93 * v) / 2)
        const ao = (.8 + .2 * v) * (1 + Math.min(0, pleat * 12))
        this.colors.push(c.r * ao, c.g * ao, c.b * ao)
        this.joints.push(b, 0, 0, 0)
        if (j && i) {
          const k = base + j * (n + 1) + i
          this.indices.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1)
        }
      }
    }
  }

  oval(bone: T.Bone, color: string, surface: Surface, x: number, y: number, z: number, w: number, h: number, d: number, n = 10): void {
    const rings: Ring[] = [], rows = this.fine ? 6 : 3
    for (let i = 0; i <= rows; i++) {
      const a = i / rows * Math.PI
      rings.push([y - Math.cos(a) * h, Math.sin(a) * w, Math.sin(a) * d, z, x])
    }
    this.loft(bone, color, surface, rings, n)
  }

  finish(material: T.Material): T.SkinnedMesh {
    const g = new T.BufferGeometry()
    g.setIndex(this.indices)
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.joints, 4))
    const weights = new Uint8Array(this.joints.length)
    for (let i = 0; i < weights.length; i += 4) weights[i] = 1
    g.setAttribute('skinWeight', new T.Uint8BufferAttribute(weights, 4))
    g.computeVertexNormals()
    const mesh = new T.SkinnedMesh(g, material)
    mesh.add(this.bones[0])
    mesh.updateMatrixWorld(true)
    mesh.bind(new T.Skeleton(this.bones))
    // Консервативная сфера включает шаг, головной убор и крылья. Не пересчитываем вершины на CPU.
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2)
    return mesh
  }
}
