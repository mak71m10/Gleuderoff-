import * as THREE from 'three'

/** Серебряная ива: витой светлый ствол, двенадцать ветвей в два яруса, с каждой каскадом падают плети с узким листом. Высота дерева — единица */
type V = [number, number, number]
const rnd = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const TAU = Math.PI * 2
/** Поверхность ствола: радиус на высоте y в направлении a; по ней же ставится лестница */
export const willowGirth = (y: number, a: number): number => { const t = a + y * 7, root = Math.exp(-Math.max(0, y) / 0.026), rib = Math.pow(Math.abs(Math.sin(t * 2.5)), 0.7); return (0.044 + 0.03 * Math.exp(-Math.max(0, y) / 0.1)) * (0.78 + 0.3 * rib) + root * (0.012 + 0.085 * Math.pow(Math.abs(Math.sin(a * 3.5 + 0.4 * Math.sin(a * 2))), 2.6)) - Math.max(0, y - 0.3) * 0.2 }

interface Limb { a: number; at: (t: number) => V; far: number; top: number; upper: boolean; r0: number }
/** Двенадцать ветвей: семь широких внизу, пять ближе к вершине */
export function willowLimbs(): Limb[] {
  const r = rnd(1204)
  return Array.from({ length: 12 }, (_, i) => {
    const upper = i >= 7, k = upper ? i - 7 : i, a = (k / (upper ? 5 : 7)) * TAU + (upper ? 0.45 : 0.1) + (r() - 0.5) * 0.3
    const far = upper ? 0.15 + r() * 0.09 : 0.32 + r() * 0.09, top = upper ? 0.8 + r() * 0.15 : 0.56 + r() * 0.12, y0 = upper ? 0.36 : 0.28 + r() * 0.05, turn = (r() - 0.5) * 0.9, w1 = r() * 6, w2 = r() * 6
    const at = (t: number): V => {
      const d = 0.02 + far * Math.pow(t, upper ? 0.85 : 0.95), b = a + turn * t * t + Math.sin(t * 7 + w1) * 0.07 * t, y = y0 + (top - y0) * Math.sin(Math.min(1, t * 1.18) * 1.5708) - 0.075 * Math.pow(Math.max(0, t - 0.7) / 0.3, 1.6) + Math.sin(t * 9 + w2) * 0.008 * t
      return [Math.cos(b) * d, y, Math.sin(b) * d]
    }
    return { a, at, far, top, upper, r0: upper ? 0.021 : 0.028 }
  })
}

/** Плеть: четыре тонких прута с узкими листьями остриём вниз; рисунок повторяется по длине без шва */
function strandMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas'), W = 256, H = 1024, r = rnd(31); c.width = W; c.height = H
  const g = c.getContext('2d')!
  const rods = [72, 184].map((x) => ({ x, p: r() * 6 })), X = (q: { x: number; p: number }, y: number): number => q.x + Math.sin((y / H) * TAU + q.p) * 14
  for (const q of rods) { g.strokeStyle = '#a39a78'; g.lineWidth = 5; g.beginPath(); for (let y = -10; y <= H + 10; y += 16) g.lineTo(X(q, y), y); g.stroke() }
  const all: { x: number; y: number; a: number; l: number; v: number }[] = []
  for (const q of rods) for (let y = 0; y < H; y += 32) { const s = Math.round(y / 32) % 2 ? 1 : -1; all.push({ x: X(q, y), y: y + r() * 14, a: s * (0.42 + r() * 0.5), l: 74 + r() * 34, v: 118 + r() * 137 }) }
  all.sort((a, b) => a.v - b.v)
  for (const q of all) for (const dy of [-H, 0, H]) {
    g.save(); g.translate(q.x, q.y + dy); g.rotate(-q.a)
    const v = Math.round(q.v); g.fillStyle = `rgb(${Math.round(v * 0.97)},${v},${Math.round(v * 0.94)})`
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(15, q.l * 0.36, 0, q.l); g.quadraticCurveTo(-15, q.l * 0.36, 0, 0); g.fill()
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, 3); g.lineTo(0, q.l * 0.85); g.stroke(); g.restore()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
  return t
}

/** Кора: глубокие борозды, что сходятся и расходятся ромбами, на серебристом */
function barkMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas'), S = 512, r = rnd(9); c.width = c.height = S
  const g = c.getContext('2d')!; g.fillStyle = '#cfcdc6'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 900; i++) { const x = r() * S, y = r() * S, l = 30 + r() * 90, v = r() < 0.5 ? 95 + r() * 60 : 205 + r() * 50, dx = (r() - 0.5) * 26, w = 1 + r() * 4; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.strokeStyle = `rgba(${v | 0},${v | 0},${(v * 0.97) | 0},.6)`; g.lineWidth = w; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + dx, y + oy + l / 2, x + ox, y + oy + l); g.stroke() } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
  return t
}

class Mesh3 {
  p: number[] = []; n: number[] = []; uv: number[] = []; c: number[] = []; s: number[] = []
  quad(P: V[], N: V[], U: [number, number][], C: number[], S: number[] | null = null): void { for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...P[i]); this.n.push(...N[i]); this.uv.push(...U[i]); this.c.push(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]); if (S) this.s.push(S[i]) } }
  done(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (this.s.length) g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.s, 1)); return g }
}

export function willow(scene: THREE.Scene, spots: { x: number; z: number; y: number; h: number }[], wind: { value: number }, mobile: boolean, disposable: { dispose: () => void }[]): void {
  const r = rnd(77), wood = new Mesh3(), leaf = new Mesh3(), limbs = willowLimbs(), mix = (a: number, b: number, t: number): number => a + (b - a) * t
  // ---------- ствол: сросшиеся стволы, закрученные вокруг друг друга, у земли расходятся корнями ----------
  const N = mobile ? 28 : 56, ys = [-0.02, 0, 0.008, 0.018, 0.032, 0.05, 0.075, 0.105, 0.14, 0.18, 0.22, 0.26, 0.3, 0.34, 0.38]
  const R = willowGirth
  const P = (y: number, a: number): V => { const q = R(y, a); return [Math.cos(a) * q, y, Math.sin(a) * q] }
  const nrm = (y: number, a: number): V => { const A = P(y, a - 0.05), B = P(y, a + 0.05), u = [B[0] - A[0], B[2] - A[2]], l = Math.hypot(u[0], u[1]) || 1; return [u[1] / l, 0.12, -u[0] / l] }
  const shade = (y: number, a: number): number => (0.62 + 0.42 * Math.pow(Math.abs(Math.sin((a + y * 7) * 2.5)), 0.7)) * (0.8 + 0.2 * Math.min(1, Math.max(0, y) / 0.06))
  for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, b = ((i + 1) / N) * TAU, k = [shade(ys[j], a), shade(ys[j], b), shade(ys[j + 1], b), shade(ys[j + 1], a)], V0 = ys[j] * 9, V1 = ys[j + 1] * 9
    wood.quad([P(ys[j], a), P(ys[j], b), P(ys[j + 1], b), P(ys[j + 1], a)], [nrm(ys[j], a), nrm(ys[j], b), nrm(ys[j + 1], b), nrm(ys[j + 1], a)], [[(i / N) * 4, V0], [((i + 1) / N) * 4, V0], [((i + 1) / N) * 4, V1], [(i / N) * 4, V1]], k.flatMap((v) => [v, v * 0.985, v * 0.95]))
  }
  /** Ветвь по кривой с непрерывной корой */
  const tube = (at: (t: number) => V, seg: number, r0: number, r1: number, n: number): void => {
    let prev: V[] | null = null, pn: V[] = [], run = 0
    const U = new THREE.Vector3(0.3, 0.2, 1), D = new THREE.Vector3(), W = new THREE.Vector3()
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, o = at(t), q = at(Math.min(1, t + 0.02)), w = at(Math.max(0, t - 0.02)); D.set(q[0] - w[0], q[1] - w[1], q[2] - w[2]).normalize(); U.addScaledVector(D, -U.dot(D)).normalize(); W.crossVectors(D, U)
      const rr = mix(r0, r1, Math.pow(t, 0.75)), ring: V[] = [], rn: V[] = []
      for (let k = 0; k <= n; k++) { const g = (k / n) * TAU + t * 2.2, c = Math.cos(g), s = Math.sin(g), f = rr * (1 + 0.13 * Math.sin(g * 3)); rn.push([U.x * c + W.x * s, U.y * c + W.y * s, U.z * c + W.z * s]); ring.push([o[0] + rn[k][0] * f, o[1] + rn[k][1] * f, o[2] + rn[k][2] * f]) }
      if (prev) for (let k = 0; k < n; k++) { const v = 0.74 + 0.22 * (k % 2) ; wood.quad([prev[k], prev[k + 1], ring[k + 1], ring[k]], [pn[k], pn[k + 1], rn[k + 1], rn[k]], [[k / n * 2, run], [(k + 1) / n * 2, run], [(k + 1) / n * 2, run + 0.4], [k / n * 2, run + 0.4]], [v, v, v * 0.95, v, v, v * 0.95, v, v, v * 0.95, v, v, v * 0.95]) }
      run += 0.4; prev = ring; pn = rn
    }
  }
  // ---------- плети ----------
  const hem = (x: number, z: number, y: number): number => { const d = Math.hypot(x, z), a = Math.atan2(z, x), wave = 0.03 * Math.sin(a * 5 + 1) + 0.025 * Math.sin(a * 11 + d * 20); return (d < 0.24 ? 0.34 : 0.2) + wave + (y > 0.72 ? 0.16 : 0) }
  const strand = (o: V, dir: V, heart: V, len: number, wide: number, tone: number): void => {
    const seg = Math.max(3, Math.round(len / (mobile ? 0.07 : 0.042))), reach = 0.028 + r() * 0.03, up = 0.012 + r() * 0.016, face = r() * Math.PI, wx = Math.cos(face), wz = Math.sin(face), curl = (r() - 0.5) * 0.02, ph = r()
    const N0: V = ((): V => { const v = new THREE.Vector3(o[0] - heart[0] * 0.75, 0.05 + (o[1] - heart[1]) * 0.6, o[2] - heart[2] * 0.75).normalize(); v.y += 0.35; v.normalize(); return [v.x, v.y, v.z] })()
    let last: { p: V; w: number; v: number; s: number; c: number[] } | null = null
    for (let i = 0; i <= seg; i++) {
      const s = (len * i) / seg, k = i / seg, h = reach * (1 - Math.exp(-s / 0.035)), y = o[1] + up * (1 - Math.exp(-s / 0.02)) * Math.exp(-s / 0.06) - s * (1 - Math.exp(-s / 0.03))
      const p: V = [o[0] + dir[0] * h + curl * Math.sin(k * 3), y, o[2] + dir[2] * h + curl * Math.cos(k * 3)], w = wide * (i ? 1 - 0.8 * k * k : 0.5)
      const e = Math.pow(k, 0.9), c = [tone * mix(0.42, 1.12, e), tone * mix(0.6, 1.16, e), tone * mix(0.4, 1.1, e)], q = { p, w, v: ph + (len - s) / (wide * 5.4), s: s * (0.6 + k * 0.6), c }
      if (last) leaf.quad([[last.p[0] - wx * last.w, last.p[1], last.p[2] - wz * last.w], [last.p[0] + wx * last.w, last.p[1], last.p[2] + wz * last.w], [p[0] + wx * w, y, p[2] + wz * w], [p[0] - wx * w, y, p[2] - wz * w]], [N0, N0, N0, N0], [[0, last.v], [1, last.v], [1, q.v], [0, q.v]], [...last.c, ...last.c, ...c, ...c], [last.s, last.s, q.s, q.s])
      last = q
    }
  }
  const many = mobile ? 2 : 6, wide = mobile ? 0.014 : 0.0072
  const hang = (o: V, dir: V, heart: V, lock: number): void => { for (let i = 0; i < many; i++) { const p: V = [o[0] + (r() - 0.5) * 0.034, o[1] + (r() - 0.5) * 0.014, o[2] + (r() - 0.5) * 0.034], room = p[1] - hem(p[0], p[2], p[1]), d = Math.hypot(p[0], p[2]); if (room > 0.04) strand(p, dir, heart, Math.min(room, lock * (0.45 + r() * 0.8)), wide * (0.75 + r() * 0.6), mix(0.62, 1, Math.min(1, d / 0.24)) * (0.86 + r() * 0.26)) } }
  for (const L of limbs) {
    tube(L.at, mobile ? 10 : 20, L.r0, 0.0045, mobile ? 6 : 10)
    const heart = L.at(0.75), subs = L.upper ? 8 : 11
    for (let i = 0; i < subs; i++) {
      const t = 0.34 + (0.66 * (i + 0.5)) / subs, o = L.at(t), q = L.at(Math.min(1, t + 0.03)), w = L.at(t - 0.03), yaw = Math.atan2(q[2] - w[2], q[0] - w[0]) + (i % 2 ? 1 : -1) * (0.55 + r() * 0.65), len = (L.upper ? 0.13 : 0.17) * (1.1 - t * 0.35) * (0.8 + r() * 0.45), dir: V = [Math.cos(yaw), 0, Math.sin(yaw)], rise = 0.035 + r() * 0.045, bend = (r() - 0.5) * 0.6
      const at = (s: number): V => [o[0] + (dir[0] - dir[2] * bend * s) * len * s, o[1] + rise * Math.sin(s * 2.1) - 0.05 * s * s, o[2] + (dir[2] + dir[0] * bend * s) * len * s]
      tube(at, mobile ? 4 : 7, L.r0 * (1 - t * 0.7) * 0.5, 0.0014, mobile ? 4 : 6)
      // пряди одной веточки почти равной длины: крона ложится локонами, между ними просветы
      const lock = (L.upper ? 0.14 : 0.2) + r() * 0.2, steps = mobile ? 5 : 8
      for (let j = 1; j <= steps; j++) { const q = at(j / steps); hang(q, dir, heart, lock * (0.7 + 0.3 * (j / steps)))
        // молодые побеги сверху закрывают ветку и дают кроне пышность
        for (let b = 0; b < (mobile ? 1 : 4); b++) { const a = r() * TAU; strand([q[0] + (r() - 0.5) * 0.03, q[1] + r() * 0.022, q[2] + (r() - 0.5) * 0.03], [Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3], heart, 0.05 + r() * 0.06, wide * 1.25, 0.95 + r() * 0.25) } }
    }
    for (let j = 0; j < (mobile ? 4 : 9); j++) { const t = 0.5 + (0.5 * j) / (mobile ? 3 : 8), o = L.at(t), a = r() * TAU; hang(o, [Math.cos(a), 0, Math.sin(a)], heart, 0.2 + r() * 0.12) }
  }
  // вершина
  for (let i = 0; i < (mobile ? 14 : 34); i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.09, o: V = [Math.cos(a) * d, 0.9 - d * d * 6 + r() * 0.03, Math.sin(a) * d]; hang(o, [Math.cos(a), 0, Math.sin(a)], [0, 0.84, 0], 0.12 + r() * 0.12) }
  tube((t) => [Math.sin(t * 5) * 0.012 * t, 0.34 + 0.57 * t, Math.cos(t * 4) * 0.012 * t], 8, 0.024, 0.004, 8)

  const bark = barkMap(), rods = strandMap(), wg = wood.done(), lg = leaf.done()
  const wm = new THREE.MeshLambertMaterial({ map: bark, vertexColors: true, color: '#c9c4b8' }), lm = new THREE.MeshLambertMaterial({ map: rods, vertexColors: true, color: '#cfdccb', alphaTest: 0.4, side: THREE.DoubleSide })
  lm.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = wind
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSway;\nuniform float uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float sw = aSway * aSway * .22 + aSway * .02;
      transformed.x += sin(uWind * .9 + position.x * 9. + position.z * 5.) * sw;
      transformed.z += cos(uWind * .7 + position.z * 8. - position.x * 4.) * sw * .8;`)
    // издали тонкий лист не тает, изнанка у ивы серебряная, на просвет крона светлее
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 tx = vMapUv * vec2(256., 1024.); float lod = max(0., .5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx)))));
      diffuseColor.a *= 1. + lod * .14;
      if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .88, .84) * vColor.g, .35);`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(.075, .115, .125);')
  }
  disposable.push(bark, rods, wg, lg, wm, lm)
  for (const q of spots) for (const [g, m] of [[wg, wm], [lg, lm]] as [THREE.BufferGeometry, THREE.Material][]) { const o = new THREE.Mesh(g, m); o.position.set(q.x, q.y, q.z); o.scale.setScalar(q.h); o.castShadow = true; o.receiveShadow = m === wm; scene.add(o) }
}
