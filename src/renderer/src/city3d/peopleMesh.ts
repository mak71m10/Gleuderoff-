import * as T from 'three'

export const enum Surface { Linen, Leather, Steel, Hair, Face, Braid, Skin, Plain, Iris }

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
        l = 241 + 9 * noise + 3 * Math.cos(i * 2.1) * Math.sin(j * 2.1) - 21 * bell(2 * Math.sin(x * 29 + y * 1.3))
        break
      case Surface.Leather:
        l = 223 + noise * 26 + 15 * Math.sin(17 * x + Math.sin(7 * y)) - 40 * bell((y - .07) * 55)
        if (Math.abs(y - .12) < .008 && i % 8 < 6) l = 255
        break
      case Surface.Steel:
        l = 176 + 79 * bell(6 * (x - .35 - y * .21)) + 40 * Math.sin(y * 9) + noise * 8
        break
      case Surface.Hair:
        l = 213 + 18 * Math.sin(113 * x + 4 * y) + 15 * Math.sin(48 * x - y) + 10 * noise
        break
      case Surface.Face: {
        // Перед головы занимает середину развёртки. Тени глазниц, висков, скул и подбородка.
        const u = Math.abs(x - .5) * 6.28
        const cheeks = bell((u - .61) * 3) * bell((y - .39) * 10)
        const socket = bell((u - .4) * 4) * bell((y - .535) * 15)
        l = 248 - 50 * socket - 26 * bell((u - 1.32) * 3) - 55 * bell(y * 5) - 30 * bell((y - .85) * 8) + noise * 6
        warm = 14 * cheeks + 6 * socket + 6
        break
      }
      case Surface.Braid:
        l = y < .12 || y > .88 || Math.abs(Math.abs((x * 18 % 1) - .5) + Math.abs(y - .5) - .34) < .09 ? 250 : 144
        break
      case Surface.Skin: l = 240 + 11 * noise - 19 * bell(y * 7); break
      case Surface.Plain: {
        if (y > .75) break
        const dx = (x - .5) * 2, dy = (y - .36) * 1.6
        const r = Math.hypot(dx, dy)
        l = 201 - 68 * dy - 28 * dx * dx
        if (r < .447) {
          l = r < .227 ? 23 : r > .386 ? 46 : 108 - 55 * dy + 17 * Math.sin(37 * Math.atan2(dy, dx))
          warm = r < .227 ? 0 : -17
        }
        if (Math.hypot(dx + .086, dy - .115) < .062) l = 255
        break
      }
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

export type Ring = [number, number, number, number?, number?]
export type Paint = [string, Surface]
export type Weight = [T.Bone, number]
export function fade(a: number, b: number, t: number) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

// Кэш общих шаблонов широт. Последняя точка нужна только для шва UV.
const circles = new Map<number, [number, number][]>()
export function circle(n: number) {
  if (!circles.has(n)) circles.set(n, Array.from({ length: n }, (_, i) => {
    const a = i * Math.PI * 2 / n
    return [Math.sin(a), Math.cos(a)]
  }))
  return circles.get(n)!
}

export interface Inspection {
  layers: LayerSample[]
  hems: number[][]
  legs: number[]
}
export interface LayerSample { id: number; inner: T.Vector3; outer: T.Vector3; normal: T.Vector3 }
export class Tailor {
  private positions: number[] = []
  private uv: number[] = []
  private colors: number[] = []
  private indices: number[] = []
  private joints: number[] = []
  private weights: number[] = []
  private bones: T.Bone[] = []
  private offsets = new Map<T.Bone, T.Vector3>()
  private palette = new Map<string, T.Color>()
  private shade: number[] = []
  private seams: number[] = []
  private painted = new Set<number>()
  constructor(readonly fine: boolean, readonly audit?: Inspection) { }

  // На каждом участке выводим только последний слой. Скрытые точки
  // с теми же весами можно собрать для проверки после скиннинга.
  dress(frame: T.Bone, x: number, y: number, z: number, dx: number, dz: number,
    layers: number[], paint: Paint, u: number, v: number, ao: number, blend?: Weight[]) {
    const gap = layers.reduce((a, b) => a + b, 0)
    const id = this.point(frame, x + dx * gap, y, z + dz * gap, paint, u, v, ao, blend)
    if (this.audit) {
      const o = this.offsets.get(frame)!
      const p = new T.Vector3(x + o.x, y + o.y, z + o.z)
      const normal = new T.Vector3(dx, 0, dz)
      for (const d of layers) {
        this.audit.layers.push({ id, inner: p.clone(), outer: p.addScaledVector(normal, d).clone(), normal })
      }
    }
    return id
  }

  // Граница рисунка совпадает с ребром. У тесьмы нет отдельных полигонов.
  panel(low: number[], high: number[], paint: (i: number) => Paint | null, v0: number, v1: number, reverse = false) {
    const n = low.length
    let last: Paint | null = null, a = 0, b = 0
    for (let i = 0; i < n; i++) {
      const mat = paint(i)
      if (!mat) { last = null; continue }
      const j = (i + 1) % n, braid = mat[1] === Surface.Braid
      const u = i / n, next = (i + 1) / n
      if (last !== mat) {
        a = this.dye(low[i], mat, u, braid ? 0 : v0, .98)
        b = this.dye(high[i], mat, u, braid ? 1 : v1)
      }
      const c = this.dye(low[j], mat, next, braid ? 0 : v0, .98)
      const d = high[j] === high[i] ? b : this.dye(high[j], mat, next, braid ? 1 : v1)
      if (low[i] !== low[j]) this.indices.push(a, reverse ? d : c, reverse ? c : d)
      if (high[i] !== high[j]) this.indices.push(a, reverse ? b : d, reverse ? d : b)
      a = c; b = d; last = mat
    }
  }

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

  point(frame: T.Bone, x: number, y: number, z: number, [color, tile]: Paint, u: number, v: number,
    ao = 1, blend?: Weight[]): number {
    const p = this.offsets.get(frame)!, id = this.positions.length / 3
    this.shade.push(ao)
    this.positions.push(x + p.x, y + p.y, z + p.z)
    if (tile === Surface.Plain) v = .9
    if (tile === Surface.Iris) { tile = Surface.Plain; v = .10 + .47 * v }
    this.uv.push((tile % 4 + .035 + .93 * u) / 4, ((tile >> 2) + .035 + .93 * v) / 2)
    let c = this.palette.get(color)
    if (!c) this.palette.set(color, c = new T.Color(color))
    this.colors.push(c.r * ao, c.g * ao, c.b * ao)
    if (blend) {
      for (const [b, w] of blend) {
        this.joints.push(this.bones.indexOf(b))
        this.weights.push(w)
      }
      for (let j = blend.length; j < 4; j++) {
        this.joints.push(0)
        this.weights.push(0)
      }
    } else {
      this.joints.push(this.bones.indexOf(frame), 0, 0, 0)
      this.weights.push(1, 0, 0, 0)
    }
    return id
  }

  between(a: number, b: number, t: number, lift: number) {
    const id = this.point(this.bones[0], 0, 0, 0, ['#ffffff', Surface.Plain], 0, 0)
    for (let i = 0; i < 3; i++) this.positions[id * 3 + i] = this.positions[a * 3 + i] * (1 - t) + this.positions[b * 3 + i] * t
    this.positions[id * 3 + 1] += lift
    const weights = new Map<number, number>()
    for (const k of [a, b]) for (let i = 0; i < 4; i++) {
      const bone = this.joints[k * 4 + i], w = this.weights[k * 4 + i]
      if (w > 0) weights.set(bone, (weights.get(bone) ?? 0) + w * (k === a ? 1 - t : t))
    }
    let slot = id * 4
    for (const [bone, w] of weights) {
      this.joints[slot] = bone
      this.weights[slot++] = w
    }
    return id
  }

  // Дубликат на границе материалов имеет тот же вес и общую нормаль.
  dye(id: number, [color, tile]: Paint, u: number, v: number, ao = 1): number {
    ao *= this.shade[id]
    if (!this.painted.has(id)) {
      this.painted.add(id)
      let c = this.palette.get(color)
      if (!c) this.palette.set(color, c = new T.Color(color))
      this.colors[3 * id] = c.r * ao
      this.colors[3 * id + 1] = c.g * ao
      this.colors[3 * id + 2] = c.b * ao
      this.uv[2 * id] = (tile % 4 + .035 + .93 * u) / 4
      this.uv[2 * id + 1] = ((tile >> 2) + .035 + .93 * v) / 2
      return id
    }
    const copy = this.point(this.bones[0], 0, 0, 0, [color, tile], u, v, ao)
    for (let i = 0; i < 3; i++) this.positions[copy * 3 + i] = this.positions[id * 3 + i]
    for (let i = 0; i < 4; i++) {
      this.joints[copy * 4 + i] = this.joints[id * 4 + i]
      this.weights[copy * 4 + i] = this.weights[id * 4 + i]
    }
    this.seams.push(id, copy)
    return copy
  }

  strip(low: number[], high: number[], reverse = false, skip?: (i: number) => boolean) {
    for (let i = 0; i < low.length; i++) {
      if (skip?.(i)) continue
      const j = (i + 1) % low.length
      const a = low[i], b = low[j], c = high[j], d = high[i]
      if (a !== b) this.indices.push(a, reverse ? c : b, reverse ? b : c)
      if (c !== d) this.indices.push(a, reverse ? d : c, reverse ? c : d)
    }
  }

  loft(bone: T.Bone, color: string, surface: Surface, rings: Ring[], segments = 12, folds = 0) {
    const n = this.fine ? segments : Math.max(4, Math.floor(segments * .38))
    let prev: number[] | undefined
    const paint: Paint = [color, surface]
    rings.forEach(([y, rx, rz, z = 0, x = 0], j) => {
      const v = j / (rings.length - 1)
      const row = !rx && !rz ? Array(n).fill(this.point(bone, x, y, z, paint, .5, v)) :
        circle(n).map(([dx, dz], i) => {
          const pleat = folds * Math.sin(10 * Math.PI * i / n + .8 * v)
          return this.point(bone, x + dx * (rx + pleat), y, z + dz * (rz + pleat), paint, i / n, v, .78 + .22 * v + pleat * 12)
        })
      if (prev) this.strip(prev, row)
      prev = row
    })
  }

  oval(bone: T.Bone, color: string, surface: Surface, x: number, y: number, z: number, w: number, h: number, d: number, n = 8) {
    const rows = this.fine ? 5 : 3
    this.loft(bone, color, surface, Array.from({ length: rows + 1 }, (_, i): Ring => {
      const a = Math.PI * i / rows, k = i === rows ? 0 : Math.sin(a)
      return [y - h * Math.cos(a), w * k, d * k, z, x]
    }), n)
  }

  finish(material: T.Material): T.SkinnedMesh {
    const g = new T.BufferGeometry()
    g.setIndex(this.indices)
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.joints, 4))
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(this.weights, 4))
    // Усредняем по геометрическим вершинам до разрезания на UV.
    const normal = new Float32Array(this.positions.length)
    const source = new Uint16Array(normal.length / 3)
    for (let i = 0; i < source.length; i++)source[i] = i
    for (let i = 0; i < this.seams.length; i += 2)source[this.seams[i + 1]] = this.seams[i]
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
    for (let i = 0; i < this.indices.length; i += 3) {
      a.fromArray(this.positions, 3 * this.indices[i])
      b.fromArray(this.positions, 3 * this.indices[i + 1])
      c.fromArray(this.positions, 3 * this.indices[i + 2])
      b.sub(a).cross(c.sub(a)).normalize()
      for (let j = i; j < i + 3; j++) {
        const offset = source[this.indices[j]] * 3
        normal[offset] += b.x
        normal[offset + 1] += b.y
        normal[offset + 2] += b.z
      }
    }
    for (let i = 0; i < source.length; i++) {
      a.fromArray(normal, 3 * source[i]).normalize().toArray(normal, 3 * i)
    }
    g.setAttribute('normal', new T.BufferAttribute(normal, 3))
    const mesh = new T.SkinnedMesh(g, material)
    mesh.add(this.bones[0])
    mesh.updateMatrixWorld(true)
    mesh.bind(new T.Skeleton(this.bones))
    // Консервативная сфера включает шаг, головной убор и крылья. Не пересчитываем вершины на CPU.
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2)
    return mesh
  }
}
