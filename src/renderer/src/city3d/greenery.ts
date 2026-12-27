import * as THREE from 'three'
import { willow } from './willow'

/** Живописная зелень: кроны из листовых гроздей, лапник, кусты, трава и цветы. Один общий рисунок и один материал на всё. */
export interface Tree { x: number; z: number; y: number; h: number; t: number; /** ширина рощи: один образец — семь крон */ wide?: number }
interface Setup { scene: THREE.Scene; /** исполинские ивы */ giants?: { x: number; z: number; y: number; h: number }[]; trees: Tree[]; /** дальний лес: простые кроны без теней */ far?: Tree[]; greens: string[]; mobile: boolean; seed: number; disposable: { dispose: () => void }[]; tufts: { x: number; z: number; y: number }[]; bushes: { x: number; z: number; y: number; s: number }[]; reeds?: { x: number; z: number; y: number }[]; grass: string; }
type V = [number, number, number]

const random = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

/** Лист 2×2: грозди листьев, еловая лапа, трава с цветами и сплошной угол для стволов */
function atlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas'), S = 512, r = random(77)
  c.width = c.height = S * 2
  const g = c.getContext('2d')!
  const leaf = (x: number, y: number, a: number, l: number, w: number, v: number): void => {
    g.save(); g.translate(x, y); g.rotate(a)
    g.fillStyle = `rgb(${v},${v},${Math.round(v * 0.93)})`
    g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w, l, 0); g.quadraticCurveTo(0, w, -l, 0); g.fill()
    g.restore()
  }
  // грозди: тёмные листья сзади, светлые сверху
  for (let i = 0; i < 420; i++) {
    const t = i / 420, a = r() * 6.283, d = Math.sqrt(r()) * 205 * (1 - 0.14 * Math.sin(a * 5 + 1)), x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d
    leaf(x, y, a + (r() - 0.5) * 2.2, 21 + r() * 15, 10 + r() * 8, Math.round(118 + t * 112 + (r() - 0.5) * 38 - (y - 256) * 0.09))
  }
  // лапник: ветка с иглами по обе стороны
  for (let b = 0; b < 9; b++) {
    const bx = S + 256 + (b - 4) * 8, top = 40 + r() * 20, len = 400 - Math.abs(b - 4) * 34, lean = (b - 4) * 0.13
    for (let i = 0; i < 46; i++) {
      const t = i / 46, x = bx + Math.sin(lean) * t * len, y = top + t * len * Math.cos(lean)
      for (const s of [-1, 1]) leaf(x + s * 14, y + 8, 1.57 - s * (0.62 + r() * 0.3), 25 - t * 8, 5.5, Math.round(112 + t * 96 + r() * 34))
    }
  }
  // трава: пучок стеблей из одной точки, пара цветков
  for (let i = 0; i < 95; i++) {
    const x = 60 + r() * 392, h = 180 + r() * 250, dx = (r() - 0.5) * 120, v = Math.round(130 + r() * 110)
    g.fillStyle = `rgb(${v},${v},${Math.round(v * 0.8)})`
    g.beginPath(); g.moveTo(x - 7, S * 2); g.quadraticCurveTo(x, S * 2 - h * 0.6, x + dx, S * 2 - h); g.quadraticCurveTo(x + 7, S * 2 - h * 0.55, x + 7, S * 2); g.fill()
  }
  g.fillStyle = '#fff'
  g.fillRect(S + 16, S + 16, S - 32, S - 32)
  // кора: продольные трещины и чешуйки
  const X0 = S * 2 * 0.86, X1 = S * 2 * 0.985, Y0 = S * 2 * 0.72, Y1 = S * 2 * 0.98
  g.save(); g.beginPath(); g.rect(X0, Y0, X1 - X0, Y1 - Y0); g.clip(); g.fillStyle = '#b4b4b4'; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0)
  for (let i = 0; i < 520; i++) { const x = X0 + r() * (X1 - X0), y = Y0 - 20 + r() * (Y1 - Y0 + 40), l = 14 + r() * 46, v = r() < 0.5 ? Math.round(60 + r() * 60) : Math.round(190 + r() * 65); g.strokeStyle = `rgba(${v},${v},${v},.75)`; g.lineWidth = 1 + r() * 3.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 12, y + l / 2, x + (r() - 0.5) * 6, y + l); g.stroke() }
  g.restore()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

class Leaves {
  p: number[] = []; n: number[] = []; uv: number[] = []; c: number[] = []
  quad(a: V, b: V, c: V, d: V, normal: V[], cell: [number, number], col: number[][]): void {
    const [u, v] = cell, flat = cell === BARK ? [[0.87, 0.03], [0.975, 0.03], [0.975, 0.27], [0.87, 0.27]] : u > 0.6 ? [[u, v], [u, v], [u, v], [u, v]] : null, U = flat ?? [[u + 0.01, v + 0.01], [u + 0.49, v + 0.01], [u + 0.49, v + 0.49], [u + 0.01, v + 0.49]], P = [a, b, c, d]
    for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...P[i]); this.n.push(...normal[i]); this.uv.push(...U[i]); this.c.push(...col[i]) }
  }
  /** Ствол: сужающаяся призма, рисунок берётся из сплошного угла листа */
  trunk(r0: number, r1: number, h: number, col: number[], n = 5, x = 0, z = 0, dx = 0, dz = 0, from = 0): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, A: V = [Math.cos(a), 0.1, Math.sin(a)], B: V = [Math.cos(b), 0.1, Math.sin(b)]
      const P = (q: V, r: number, y: number, k: number): V => [x + dx * k + q[0] * r, from + y, z + dz * k + q[2] * r]
      this.quad(P(A, r0, 0, 0), P(B, r0, 0, 0), P(B, r1, h, 1), P(A, r1, h, 1), [A, B, B, A], BARK, [col, col, col, col])
    }
  }
  /** Гроздь: квадрат на поверхности кроны. Нормаль смотрит от середины кроны, поэтому крона освещается как один мягкий шар. */
  card(at: V, size: number, out: V, heart: V, roll: number, cell: [number, number], low: number[], high: number[], y0: number, y1: number): void {
    const N = new THREE.Vector3(...out).normalize(), U = new THREE.Vector3(0, 1, 0).cross(N)
    if (U.lengthSq() < 0.01) U.set(1, 0, 0)
    U.normalize()
    const W = N.clone().cross(U), cs = Math.cos(roll) * size / 2, sn = Math.sin(roll) * size / 2
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(...at).addScaledVector(U, a * cs - b * sn).addScaledVector(W, a * sn + b * cs))
    const nn = c.map((q) => { const v = q.clone().sub(new THREE.Vector3(...heart)).normalize(); v.y += 0.25; v.normalize(); return [v.x, v.y, v.z] as V })
    const col = c.map((q) => { const t = Math.max(0, Math.min(1, (q.y - y0) / (y1 - y0))); return low.map((v, i) => v + (high[i] - v) * t) })
    this.quad(...(c.map((q) => [q.x, q.y, q.z]) as [V, V, V, V]), nn, cell, col)
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    return g
  }
}
// ствол не берёт цвет листвы: его точка рисунка чуть в стороне, шейдер по ней узнаёт кору
const BARK: [number, number] = [0.9, 0.12]
const LEAF: [number, number] = [0, 0.5], FIR: [number, number] = [0.5, 0.5], GRASS: [number, number] = [0, 0]
const LOW = [0.42, 0.55, 0.5], HIGH = [1.42, 1.3, 0.8]

/** Крона из нескольких шаров; высота дерева — единица */
function crown(blobs: [number, number, number, number, number][], cards: number, size: number, trunk: [number, number], r: () => number): THREE.BufferGeometry {
  const L = new Leaves(), y0 = Math.min(...blobs.map((b) => b[1] - b[4])), y1 = Math.max(...blobs.map((b) => b[1] + b[4]))
  // комель расходится корнями, выше ствол слегка изогнут, от развилки уходят две ветви
  const bark = [0.98, 0.92, 0.82], w = trunk[0], bend = (r() - 0.5) * w * 1.2, sides = cards > 30 ? 8 : 5
  L.trunk(w * 1.5, w * 0.86, 0.07, bark.map((v) => v * 0.8), sides)
  L.trunk(w * 0.86, w * 0.62, trunk[1] * 0.55 - 0.07, bark, sides, 0, 0, bend, bend * 0.6, 0.07)
  L.trunk(w * 0.62, w * 0.36, trunk[1] * 0.45, bark, sides, bend, bend * 0.6, -bend, -bend * 0.6, trunk[1] * 0.55)
  L.trunk(w * 0.4, w * 0.16, trunk[1] * 0.42, bark, 5, bend * 0.8, bend * 0.5, 0.13, 0.05, trunk[1] * 0.46)
  L.trunk(w * 0.36, w * 0.14, trunk[1] * 0.4, bark, 5, bend * 0.8, bend * 0.5, -0.11, 0.08, trunk[1] * 0.52)
  const all = blobs.reduce((s, b) => s + b[3] * b[3], 0)
  for (const [x, y, z, w, h] of blobs) {
    const n = Math.max(3, Math.round((cards * w * w) / all))
    for (let i = 0; i < n; i++) {
      // равномерно по шару, снизу реже
      const k = 1 - (2 * (i + 0.5)) / n, u = Math.max(-0.72, k), q = Math.sqrt(1 - u * u), a = i * 2.39996 + r() * 0.5, o: V = [Math.cos(a) * q, u, Math.sin(a) * q]
      const f = 0.74 + r() * 0.2
      const tilt: V = [o[0] + (r() - 0.5) * 0.9, o[1] * 0.7 + 0.25 + (r() - 0.5) * 0.7, o[2] + (r() - 0.5) * 0.9]
      L.card([x + o[0] * w * f, y + o[1] * h * f, z + o[2] * w * f], size * (0.82 + r() * 0.42), tilt, [0, (y0 + y1) / 2 - 0.08, 0], r() * 6.28, LEAF, LOW, HIGH, y0, y1)
    }
  }
  return L.geometry()
}
/** Ель: ярусы свисающих лап вокруг тёмной сердцевины */
function fir(tiers: number, per: number, wide: number, r: () => number): THREE.BufferGeometry {
  const L = new Leaves(), dark = [0.36, 0.48, 0.5], low = [0.5, 0.66, 0.66], high = [1.12, 1.24, 1.02]
  L.trunk(0.045, 0.02, 0.22, [0.9, 0.82, 0.74], 7)
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, b = ((i + 1) / 6) * 6.283, A: V = [Math.cos(a), 0.4, Math.sin(a)], B: V = [Math.cos(b), 0.4, Math.sin(b)], q = wide * 0.62; L.quad([A[0] * q, 0.14, A[2] * q], [B[0] * q, 0.14, B[2] * q], [0, 0.93, 0], [0, 0.93, 0], [A, B, B, A], [0.62, 0.12], [dark, dark, dark, dark]) }
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1), y = 0.24 + f * 0.7, R = wide * (1 - f) ** 0.86 + 0.045, n = Math.max(4, Math.round(per * (1 - f * 0.45)))
    for (let i = 0; i < n; i++) {
      const a = ((i + (t % 2) * 0.5 + (r() - 0.5) * 0.35) / n) * 6.283, c = Math.cos(a), s = Math.sin(a), w = Math.max(0.05, (R * 3.6) / n + 0.03), drop = 0.13 + R * 0.42, k = 0.9 + r() * 0.22
      const P = (d: number, side: number, h: number): V => [c * d - s * side, y + h, s * d + c * side], N: V = [c * 0.75, 0.75, s * 0.75], tone = (q: number[], m: number): number[] => q.map((v) => v * m), m = 0.72 + f * 0.36 + (r() - 0.5) * 0.12
      L.quad(P(R * k, w, -drop), P(R * k, -w, -drop), P(0.01, -w * 0.5, 0.055), P(0.01, w * 0.5, 0.055), [N, N, N, N], FIR, [tone(high, m), tone(high, m), tone(low, m), tone(low, m)])
    }
  }
  return L.geometry()
}

export function greenery({ scene, giants = [], trees, far = [], greens, mobile, seed, disposable, tufts, bushes, reeds = [], grass }: Setup): { tick: (t: number) => void; wind: { value: number } } {
  const r = random(seed), map = atlas(), wind = { value: 0 }
  const material = (sway: number, cut: number): THREE.MeshLambertMaterial => {
    const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: cut, side: THREE.DoubleSide })
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uWind = wind
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;')
        .replace('#include <color_vertex>', '#include <color_vertex>\nif (uv.x > 0.85 && uv.y < 0.3) vColor.xyz = color.xyz * vec3(0.62, 0.5, 0.39);')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
          float ph = instanceMatrix[3].x * .11 + instanceMatrix[3].z * .07;
          float bend = position.y * position.y * ${sway.toFixed(3)};
          transformed.x += (sin(uWind * 1.1 + ph) + .45 * sin(uWind * 2.7 + ph * 3. + position.z * 9.)) * bend;
          transformed.z += cos(uWind * .9 + ph) * bend * .7;
          #endif`)
      // лист освещён как часть кроны, а не как отдельная плоскость, и немного просвечивает
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * diffuseColor.rgb * .16;\n#include <opaque_fragment>`)
    }
    disposable.push(m)
    return m
  }
  const wood = material(0.018, 0.42)
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), size = new THREE.Vector3(), col = new THREE.Color(), tmp = new THREE.Color()
  const place = <T,>(geo: THREE.BufferGeometry, mat: THREE.Material, list: T[], put: (q: T) => void, shadow: boolean): void => {
    disposable.push(geo)
    if (!list.length) return
    const m = new THREE.InstancedMesh(geo, mat, list.length)
    list.forEach((q, i) => { put(q); m.setMatrixAt(i, M.compose(pos, Q, size)); m.setColorAt(i, col) })
    m.castShadow = shadow; m.receiveShadow = true
    scene.add(m)
  }
  const n = mobile ? 0.42 : 1
  // дуб, раскидистая липа, высокий тополь и три ели
  const shapes = [
    crown([[0, 0.66, 0, 0.3, 0.27], [0.2, 0.52, 0.06, 0.22, 0.18], [-0.17, 0.5, 0.12, 0.21, 0.17], [-0.02, 0.5, -0.2, 0.2, 0.17]], Math.round(46 * n), 0.34 / Math.sqrt(n), [0.055, 0.5], r),
    crown([[0.02, 0.72, 0, 0.24, 0.22], [0.22, 0.6, 0, 0.2, 0.15], [-0.2, 0.62, -0.06, 0.2, 0.15], [0, 0.56, 0.22, 0.2, 0.15], [0.03, 0.55, -0.22, 0.19, 0.14]], Math.round(50 * n), 0.3 / Math.sqrt(n), [0.045, 0.55], r),
    crown([[0, 0.42, 0, 0.16, 0.2], [0.01, 0.66, 0, 0.15, 0.2], [0, 0.85, 0, 0.1, 0.14]], Math.round(34 * n), 0.25 / Math.sqrt(n), [0.035, 0.4], r)
  ]
  const firs = [fir(mobile ? 4 : 7, mobile ? 5 : 8, 0.27, r), fir(mobile ? 5 : 8, mobile ? 5 : 7, 0.21, r)]
  const autumn = ['#c98a2e', '#b9632c', '#d0a53a']
  const parts: Tree[][] = [[], [], [], [], []]
  for (const q of trees) parts[q.t ? (r() < 0.6 ? 3 : 4) : r() < 0.5 ? 0 : r() < 0.72 ? 1 : 2].push(q)
  parts.forEach((list, k) => place(k < 3 ? shapes[k] : firs[k - 3], wood, list, (q) => {
    const w = q.h * (0.85 + r() * 0.35) * (k < 3 ? 1.12 : 1)
    pos.set(q.x, q.y - 0.12, q.z); Q.setFromAxisAngle(UP, r() * 6.283); size.set(w, q.h * (k === 2 ? 1.25 : k > 2 ? 1.18 : 1), w)
    col.set(greens[Math.floor(r() * greens.length)])
    // соседи разного тона: рядом тёплая и холодная зелень, изредка осенняя
    if (k > 2) col.lerp(tmp.set('#3d6e6a'), 0.45 + r() * 0.2)
    else col.lerp(tmp.set(r() < 0.5 ? '#b3b05a' : '#6b9456'), 0.2 + r() * 0.45)
    if (k < 3 && r() < 0.05) col.lerp(tmp.set(autumn[Math.floor(r() * 3)]), 0.8)
    col.multiplyScalar(1.12 + r() * 0.3)
  }, true))
  if (far.length) {
    const leafy = new Leaves(), pine = new Leaves()
    leafy.trunk(0.05, 0.03, 0.5, [0.9, 0.84, 0.74], 3)
    for (let i = 0; i < 9; i++) { const u = 0.95 - i * 0.19, q = Math.sqrt(Math.max(0, 1 - u * u)), a = i * 2.4, o: V = [Math.cos(a) * q, u, Math.sin(a) * q]; leafy.card([o[0] * 0.24, 0.6 + o[1] * 0.22, o[2] * 0.24], 0.56, [o[0], o[1] * 0.7 + 0.3, o[2]], [0, 0.5, 0], i * 1.3, LEAF, LOW, HIGH, 0.3, 0.95) }
    for (let t = 0; t < 4; t++) for (let i = 0; i < 4; i++) { const f = t / 3, y = 0.3 + f * 0.62, R = 0.27 * (1 - f) ** 0.85 + 0.05, a = ((i + (t % 2) * 0.5) / 4) * 6.283, c = Math.cos(a), s = Math.sin(a), w = R * 0.95, P = (d: number, side: number, h: number): V => [c * d - s * side, y + h, s * d + c * side], N: V = [c * 0.75, 0.75, s * 0.75], m = 0.72 + f * 0.36; const hi = [1.12, 1.24, 1.02].map((v) => v * m), lo = [0.5, 0.66, 0.66].map((v) => v * m); pine.quad(P(R, w, -0.13 - R * 0.42), P(R, -w, -0.13 - R * 0.42), P(0.01, -w * 0.5, 0.06), P(0.01, w * 0.5, 0.06), [N, N, N, N], FIR, [hi, hi, lo, lo]) }
    const still = material(0, 0.42)
    // роща: семь крон на круге единичной ширины, высота отдельно
    const grove = (firs: boolean): THREE.BufferGeometry => {
      const L = new Leaves(), hi = [1.12, 1.24, 1.02], lo = [0.5, 0.66, 0.66]
      for (let i = 0; i < 7; i++) {
        const a = i * 1.047 + r() * 0.4, d = i === 6 ? 0 : 0.34 + r() * 0.1, x = Math.cos(a) * d, z = Math.sin(a) * d, k = 0.78 + r() * 0.3, w = 0.25 * k
        if (firs) for (let q = 0; q < 3; q++) for (let j = 0; j < 4; j++) { const b = ((j + q * 0.5) / 4) * 6.283, c = Math.cos(b), s = Math.sin(b), R = w * (0.85 - q * 0.26), y = k * (0.42 + q * 0.27), N: V = [c * 0.75, 0.75, s * 0.75], P = (d: number, side: number, h: number): V => [x + c * d - s * side, y + h, z + s * d + c * side]; L.quad(P(R, R, -0.3 * k), P(R, -R, -0.3 * k), P(0, -R * 0.45, 0.05), P(0, R * 0.45, 0.05), [N, N, N, N], FIR, [hi, hi, lo, lo]) }
        else for (let j = 0; j < 6; j++) { const b = j * 1.257, o: V = j === 5 ? [0, 1, 0] : [Math.cos(b) * 0.8, 0.45, Math.sin(b) * 0.8]; L.card([x + o[0] * w * 0.6, k * (0.5 + o[1] * 0.32), z + o[2] * w * 0.6], w * 2.1, o, [x, k * 0.4, z], b, LEAF, LOW, HIGH, 0.15, 1) }
      }
      return L.geometry()
    }
    const groves = far.filter((q) => q.wide)
    if (groves.length) for (const t of [0, 1]) place(grove(t > 0), material(0, 0.36), groves.filter((q) => q.t === t), (q) => {
      pos.set(q.x, q.y - 0.9, q.z); Q.setFromAxisAngle(UP, r() * 6.283); size.set(q.wide!, q.h * (t ? 1.35 : 1.1), q.wide!)
      col.set(greens[Math.floor(r() * greens.length)])
      if (t) col.lerp(tmp.set('#3d6e6a'), 0.45 + r() * 0.2); else col.lerp(tmp.set(r() < 0.4 ? '#a5a855' : '#5f8a50'), 0.2 + r() * 0.45)
      col.multiplyScalar(0.98 + r() * 0.26)
    }, false)
    for (const t of [0, 1]) place((t ? pine : leafy).geometry(), still, far.filter((q) => q.t === t && !q.wide), (q) => {
      const w = q.h * (t ? 1.05 : 1.2) * (0.85 + r() * 0.35)
      pos.set(q.x, q.y - 0.15, q.z); Q.setFromAxisAngle(UP, r() * 6.283); size.set(w, q.h * (t ? 1.18 : 1), w)
      col.set(greens[Math.floor(r() * greens.length)])
      if (t) col.lerp(tmp.set('#3d6e6a'), 0.45 + r() * 0.2); else col.lerp(tmp.set(r() < 0.5 ? '#b3b05a' : '#6b9456'), 0.2 + r() * 0.45)
      col.multiplyScalar(1.05 + r() * 0.3)
    }, false)
  }
  place(crown([[0, 0.45, 0, 0.5, 0.42], [0.35, 0.3, 0.1, 0.35, 0.3], [-0.3, 0.32, -0.12, 0.36, 0.3]], Math.round(20 * n), 0.58 / Math.sqrt(n), [0.02, 0.1], r), wood, bushes, (q) => {
    pos.set(q.x, q.y - 0.1, q.z); Q.setFromAxisAngle(UP, r() * 6.283); size.set(q.s * 1.25, q.s, q.s * 1.25)
    col.set(greens[Math.floor(r() * greens.length)]).lerp(tmp.set('#8fae4c'), r() * 0.5).multiplyScalar(1.2)
  }, !mobile)
  if (giants.length) willow(scene, giants, wind, mobile, disposable)
  if (tufts.length) {
    const G = new Leaves()
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 3.1416, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, N: V = [0, 1, 0], lo = [0.86, 0.9, 0.86], hi = [1.18, 1.14, 0.95]; G.quad([-c, 0, -s], [c, 0, s], [c, 0.85, s], [-c, 0.85, -s], [N, N, N, N], GRASS, [lo, lo, hi, hi]) }
    place(G.geometry(), material(0.16, 0.36), tufts, (q) => {
      const w = 0.7 + r() * 0.9
      pos.set(q.x, q.y - 0.06, q.z); Q.setFromAxisAngle(UP, r() * 3.1416); size.set(w, 0.45 + r() * 0.65, w)
      col.set(grass).lerp(tmp.set(r() < 0.35 ? '#c2b064' : '#94a855'), 0.25 + r() * 0.5).multiplyScalar(1.45)
    }, false)
  }
  const blades = (sheets: number, wide: number, lo: number[], hi: number[]): Leaves => { const G = new Leaves(); for (let i = 0; i < sheets; i++) { const a = (i / sheets) * 3.1416, c = Math.cos(a) * wide, s = Math.sin(a) * wide, N: V = [0, 1, 0]; G.quad([-c, 0, -s], [c, 0, s], [c, 0.9, s], [-c, 0.9, -s], [N, N, N, N], GRASS, [lo, lo, hi, hi]) } return G }
  if (reeds.length) {
    const G = blades(3, 0.3, [0.6, 0.72, 0.6], [1.2, 1.12, 0.85])
    for (const [x, z, h] of [[0.1, 0.06, 0.84], [-0.13, 0.03, 0.95], [0.02, -0.14, 0.76]]) { G.trunk(0.007, 0.007, h - 0.14, [1.4, 1.7, 1], 3, x, z); const from = G.p.length; G.trunk(0.024, 0.02, 0.16, [0.95, 0.6, 0.42], 5, x, z); for (let i = from + 1; i < G.p.length; i += 3) G.p[i] += h - 0.16 }
    place(G.geometry(), material(0.05, 0.36), reeds, (q) => {
      const w = 1.5 + r() * 0.9
      pos.set(q.x, q.y - 0.1, q.z); Q.setFromAxisAngle(UP, r() * 3.1416); size.set(w, 1.3 + r() * 1.1, w)
      col.set('#86984a').lerp(tmp.set(r() < 0.3 ? '#b8a45c' : '#6d8c48'), r() * 0.7).multiplyScalar(1.15)
    }, false)
  }
  disposable.push(map)
  return { tick: (t) => { wind.value = t }, wind }
}
