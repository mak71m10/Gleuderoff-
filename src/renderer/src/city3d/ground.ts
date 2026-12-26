import * as THREE from 'three'
import type { Bucket } from '../city3d'

/** Земля вблизи: дёрн и грунт с настоящими буграми, посевы рядами, валуны и камыш у воды, дворы у домов. */
type P2 = [number, number]
type Field = (x: number, z: number) => number
const random = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

export const TURF = 2.6
/** Плитка высот: R — дёрн из травинок, G — грунт с камешками и трещинами, B — крупные кочки */
export function turfTexture(): THREE.CanvasTexture {
  const S = 512, r = random(5), layer = (paint: (g: CanvasRenderingContext2D) => void, ground: string): Uint8ClampedArray => {
    const c = document.createElement('canvas'); c.width = c.height = S
    const g = c.getContext('2d')!; g.fillStyle = ground; g.fillRect(0, 0, S, S); paint(g); return g.getImageData(0, 0, S, S).data
  }
  const wrap = (g: CanvasRenderingContext2D, x: number, y: number, m: number, f: () => void): void => { for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) if (x + a > -m && x + a < S + m && y + b > -m && y + b < S + m) { g.save(); g.translate(x + a, y + b); f(); g.restore() } }
  const grass = layer((g) => {
    for (let i = 0; i < 5200; i++) {
      const t = i / 5200, x = r() * S, y = r() * S, a = r() * 6.283, l = 9 + r() * 17, v = Math.round(46 + t * 150 + r() * 50)
      wrap(g, x, y, 30, () => { g.rotate(a); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, -3.2, l / 2, 1.5); g.quadraticCurveTo(0, 0.8, -l / 2, 0); g.fill() })
    }
  }, '#3a3a3a')
  const soil = layer((g) => {
    for (let i = 0; i < 900; i++) { const x = r() * S, y = r() * S, q = 6 + r() * 26, v = Math.round(96 + r() * 60); wrap(g, x, y, 34, () => { g.globalAlpha = 0.28; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, 0, q, q * (0.4 + r() * 0.5), r() * 3, 0, 7); g.fill() }) }
    for (let i = 0; i < 520; i++) {
      const x = r() * S, y = r() * S, q = 1.6 + r() * r() * 9, a = r() * 3, k = 0.62 + r() * 0.35, v = Math.round(165 + r() * 80)
      wrap(g, x, y, 14, () => { g.rotate(a); g.fillStyle = 'rgba(30,30,30,.55)'; g.beginPath(); g.ellipse(0.8, 1.2, q * 1.16, q * k * 1.2, 0, 0, 7); g.fill(); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, 0, q, q * k, 0, 0, 7); g.fill() })
    }
  }, '#7c7c7c')
  const lump = layer((g) => { for (let i = 0; i < 260; i++) { const x = r() * S, y = r() * S, q = 14 + r() * 46, up = r() < 0.5; wrap(g, x, y, 64, () => { const f = g.createRadialGradient(0, 0, 0, 0, 0, q); f.addColorStop(0, up ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.3)'); f.addColorStop(1, up ? 'rgba(255,255,255,0)' : 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(-q, -q, q * 2, q * 2) }) } }, '#808080')
  const c = document.createElement('canvas'); c.width = c.height = S
  const g = c.getContext('2d')!, img = g.createImageData(S, S)
  for (let i = 0; i < S * S; i++) { img.data[i * 4] = grass[i * 4]; img.data[i * 4 + 1] = soil[i * 4]; img.data[i * 4 + 2] = lump[i * 4]; img.data[i * 4 + 3] = 255 }
  g.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
  return t
}
/** Код шейдера земли. LAID и STONE подменяет мостовая; в деревнях её нет. */
export const turfColor = `
#ifdef GROUND_PLAN
vec3 turf = vec3(texture2D(uTurf, vGr / ${TURF}).r, texture2D(uTurf, vGr / ${TURF * 1.5}).gb), turfFar = texture2D(uTurf, vGr.yx / ${(TURF * 4.3).toFixed(2)}).rgb;
float turfNear = 1.0 - smoothstep(30.0, 190.0, length(vViewPosition)), turfGreen = smoothstep(0.0, 0.06, diffuseColor.g - diffuseColor.r);
float turfFree = 1.0 - LAID;
diffuseColor.rgb *= mix(1.0, mix(0.66 + 0.66 * turf.g, 0.8 + 0.4 * turf.r, turfGreen), turfFree * (0.25 + 0.75 * turfNear));
diffuseColor.rgb *= 1.0 + (turfFar.b - 0.5) * 0.7 * turfFree;
#endif
`
export const turfNormal = `
#ifdef GROUND_PLAN
if (turfNear > 0.0) {
  vec2 gx = dFdx(vGr), gy = dFdy(vGr);
  #define RISE(p) (turfFree * mix(texture2D(uTurf, (p) / ${TURF * 1.5}).g * 0.09, texture2D(uTurf, (p) / ${TURF}).r * 0.1, turfGreen) + turfFree * texture2D(uTurf, (p).yx / ${(TURF * 4.3).toFixed(2)}).b * 0.9 + LAID * STONE(p) * 0.085)
  float r0 = RISE(vGr);
  normal = perturbNormalArb(-vViewPosition, normal, vec2(RISE(vGr + gx) - r0, RISE(vGr + gy) - r0) * turfNear, faceDirection);
}
#endif
`

interface Common { scene: THREE.Scene; disposable: { dispose: () => void }[]; heightAt: Field; seed: number; mobile: boolean }

/** Посевы: рожь, овёс, лён и капуста стоят рядами по бороздам */
export function crops(fields: P2[][], { scene, disposable, heightAt, seed, mobile }: Common, free: (x: number, z: number) => boolean): void {
  if (!fields.length) return
  const r = random(seed + 3), c = document.createElement('canvas'), S = 512, H = 192
  c.width = S; c.height = H * 4
  const g = c.getContext('2d')!
  const stalk = (x: number, y0: number, h: number, v: string, w: number): number => { const dx = (r() - 0.5) * 34; g.strokeStyle = v; g.lineWidth = w; for (const o of [-S, 0, S]) { g.beginPath(); g.moveTo(x + o, y0); g.quadraticCurveTo(x + o, y0 - h * 0.6, x + dx + o, y0 - h); g.stroke() } return x + dx }
  const blob = (x: number, y: number, a: number, w: number, h: number, v: string): void => { g.fillStyle = v; for (const o of [-S, 0, S]) { g.save(); g.translate(x + o, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, 7); g.fill(); g.restore() } }
  for (let i = 0; i < 250; i++) { const v = 0.6 + 0.4 * (i / 250), h = 95 + r() * 62, x = stalk(r() * S, H, h, `rgb(${196 * v},${158 * v},${74 * v})`, 2.4); blob(x, H - h - 8, (r() - 0.5) * 0.7, 4.2, 14, `rgb(${238 * v},${200 * v},${104 * v})`) }
  for (let i = 0; i < 250; i++) { const v = 0.55 + 0.45 * (i / 250), h = 80 + r() * 60, x = stalk(r() * S, H * 2, h, `rgb(${118 * v},${152 * v},${66 * v})`, 3); blob(x, H * 2 - h - 6, (r() - 0.5) * 0.8, 3.6, 12, `rgb(${164 * v},${186 * v},${92 * v})`) }
  for (let i = 0; i < 260; i++) { const v = 0.55 + 0.45 * (i / 260), h = 60 + r() * 75, x = stalk(r() * S, H * 3, h, `rgb(${96 * v},${138 * v},${78 * v})`, 2.6); if (i > 90) blob(x, H * 3 - h, 0, 4.6, 4.2, i % 5 ? `rgb(${122 * v},${142 * v},${214 * v})` : `rgb(${226 * v},${220 * v},${236 * v})`) }
  for (let k = 0; k < 4; k++) for (let i = 0; i < 26; i++) { const t = i / 26, a = r() * 6.283, d = (1 - t) * 44, v = 0.55 + 0.5 * t; blob(64 + k * 128 + Math.cos(a) * d, H * 4 - 40 - Math.abs(Math.sin(a)) * d * 0.8, a, 26, 15, `rgb(${116 * v},${164 * v},${96 * v})`) }
  const map = new THREE.CanvasTexture(c)
  map.wrapS = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], limit = mobile ? 5000 : 34000
  fields.forEach((f, i) => {
    const kind = [-1, 0, 1, 0, -1, 2, 0, 3][i % 8]
    if (kind < 0 || f.length < 3 || pos.length / 18 > limit) return
    let best = 0, ang = 0
    f.forEach((p, n) => { const q = f[(n + 1) % f.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best) { best = l; ang = Math.atan2(q[1] - p[1], q[0] - p[0]) } })
    const tall = [1.15, 0.9, 0.8, 0.5][kind], v0 = 1 - (kind + 1) / 4 + 0.004, v1 = v0 + 0.242
    /** прямые ряды под углом a через шаг step, обрезанные границей поля */
    const rows = (a: number, step: number, k: number): void => {
      const ux = Math.cos(a), uz = Math.sin(a), at = f.map((p) => p[0] * -uz + p[1] * ux), lo = Math.min(...at), hi = Math.max(...at)
      for (let d = lo + step * 0.7; d < hi - step * 0.4; d += step) {
        const cut: number[] = []
        f.forEach((p, n) => { const q = f[(n + 1) % f.length], a0 = at[n] - d, a1 = at[(n + 1) % f.length] - d; if (a0 > 0 !== a1 > 0) { const t = a0 / (a0 - a1); cut.push((p[0] + (q[0] - p[0]) * t) * ux + (p[1] + (q[1] - p[1]) * t) * uz) } })
        cut.sort((x, y) => x - y)
        for (let m = 0; m + 1 < cut.length; m += 2) {
          const s0 = cut[m] + 0.8, s1 = cut[m + 1] - 0.8, n = Math.max(1, Math.round((s1 - s0) / 4)), shift = r()
          if (s1 - s0 < 2) continue
          for (let e = 0; e < n; e++) {
            const p = [e, e + 1].map((j) => { const s = s0 + ((s1 - s0) * j) / n; return [ux * s - uz * d, uz * s + ux * d, s] })
            if (!free((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2)) continue
            const y = p.map((q) => heightAt(q[0], q[1]) - 0.05), h = tall * k * (0.86 + r() * 0.26), tone = 0.9 + r() * 0.22, lean = (r() - 0.5) * 0.3
            for (const [j, up] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
              pos.push(p[j][0] - uz * lean * up, y[j] + h * up, p[j][1] + ux * lean * up); nor.push(0, 1, 0); uv.push(p[j][2] / 2.6 + shift, up ? v1 : v0)
              const t = tone * (up ? 1.12 : 0.62); col.push(t, t, t)
            }
          }
        }
      }
    }
    rows(ang, kind === 3 ? 1.5 : 1.05, 1)
    if (kind !== 3) rows(ang + Math.PI / 2, 3.2, 0.94)
  })
  const geo = new THREE.BufferGeometry()
  for (const [name, data, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]] as const) geo.setAttribute(name, new THREE.Float32BufferAttribute(data, n))
  const mat = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide })
  mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;') }
  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = 'Посевы'; mesh.receiveShadow = true
  scene.add(mesh); disposable.push(geo, mat, map)
}

/** Валуны: четыре породы, у каждой свой силуэт, сколы и мох сверху */
export function boulders(spots: { x: number; y: number; z: number; s: number; wet: boolean }[], { scene, disposable, seed }: Common, rock: string): void {
  if (!spots.length) return
  const r = random(seed + 8), mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), lists: typeof spots[] = [[], [], [], [], []]
  spots.forEach((q) => lists[Math.floor(r() * 5)].push(q))
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), tone = new THREE.Color(), tmp = new THREE.Color()
  disposable.push(mat)
  lists.forEach((list, k) => {
    if (!list.length) return
    const geo = new THREE.IcosahedronGeometry(1, 2), p = geo.attributes.position, c = new Float32Array(p.count * 3), flat = [0.62, 0.45, 0.8, 0.55, 1.05][k], long = [1, 1.5, 0.9, 1.25, 0.8][k]
    // сколы: вершины срезаны несколькими плоскостями
    const cuts = Array.from({ length: 7 + k }, () => { const a = r() * 6.283, y = r() * 1.5 - 0.45; return { n: new THREE.Vector3(Math.cos(a), y, Math.sin(a)).normalize(), d: 0.58 + r() * 0.3 } }), v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      for (const q of cuts) { const over = v.dot(q.n) - q.d; if (over > 0) v.addScaledVector(q.n, -over) }
      v.multiplyScalar(1 + 0.05 * Math.sin(v.x * 9 + k) * Math.sin(v.z * 8 + v.y * 6))
      p.setXYZ(i, v.x * long, v.y * flat, v.z)
    }
    geo.computeVertexNormals()
    for (let i = 0; i < p.count; i += 3) {
      const up = geo.attributes.normal.getY(i), y = p.getY(i) / flat, moss = up > 0.62 ? 0.55 : 0, t = 0.72 + 0.34 * Math.max(0, up) + (r() - 0.5) * 0.16 + y * 0.08
      for (let j = 0; j < 3; j++) { c[(i + j) * 3] = t * (1 - moss * 0.32); c[(i + j) * 3 + 1] = t * (1 + moss * 0.04); c[(i + j) * 3 + 2] = t * (1 - moss * 0.5) }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3))
    const m = new THREE.InstancedMesh(geo, mat, list.length)
    list.forEach((q, i) => {
      E.set((r() - 0.5) * 0.5, r() * 6.283, (r() - 0.5) * 0.5)
      M.compose(new THREE.Vector3(q.x, q.y - q.s * 0.16, q.z), Q.setFromEuler(E), new THREE.Vector3(q.s * (0.8 + r() * 0.4), q.s * (0.75 + r() * 0.5), q.s * (0.8 + r() * 0.4)))
      m.setMatrixAt(i, M)
      m.setColorAt(i, tone.set(rock).lerp(tmp.set(['#a08d74', '#7d8288', '#b5ab97'][Math.floor(r() * 3)]), r() * 0.7).multiplyScalar(q.wet ? 0.72 : 0.95 + r() * 0.2))
    })
    m.name = 'Валуны'; m.castShadow = m.receiveShadow = true
    scene.add(m); disposable.push(geo)
  })
}

export interface House { r: P2[]; door: number }
interface Plots { heightAt: Field; road: Field; free: (x: number, z: number) => boolean; block: (x: number, z: number, r: number) => void; solid: (x: number, z: number) => Bucket; mix: (a: string, b: string, t: number) => string; dirt: string; stone: string; seed: number; plain: boolean }
/** Дом врастает в землю: отмостка по стенам, трава у фундамента, а за домом грядки, поленница, бельё и бочки */
export function plots(list: House[], { heightAt, road, free, block, solid, mix, dirt, stone, seed, plain }: Plots): { x: number; z: number; y: number }[] {
  const r = random(seed + 21), tufts: { x: number; z: number; y: number }[] = [], WOOD = '#8a6644', DARK = '#5a4330'
  // крыльца соседей: двор не должен упираться в чужие ступени
  const stoops = list.filter((h) => h.door >= 0).map(({ r: q, door }): P2 => { const a = q[door % q.length], b = q[(door + 1) % q.length], c = q.reduce((s, p) => [s[0] + p[0] / q.length, s[1] + p[1] / q.length], [0, 0]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(m[0] - c[0], m[1] - c[1]) || 1; return [m[0] + ((m[0] - c[0]) / l) * 1.2, m[1] + ((m[1] - c[1]) / l) * 1.2] })
  for (const { r: ring, door } of list) {
    const n = ring.length, cx = ring.reduce((s, p) => s + p[0], 0) / n, cz = ring.reduce((s, p) => s + p[1], 0) / n
    const edges = ring.map((a, i) => { const b = ring[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; let q: P2 = [-u[1], u[0]]; const m: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if ((m[0] - cx) * q[0] + (m[1] - cz) * q[1] < 0) q = [-q[0], -q[1]]; return { a, b, l, u, q, m } })
    for (const e of edges) {
      if (e.l < 1.5) continue
      const b = solid(e.m[0], e.m[1]), street = road(e.m[0] + e.q[0] * 1.1, e.m[1] + e.q[1] * 1.1) > 0.1, w = street ? 0.3 : 0.85, k = Math.max(1, Math.round(e.l / (street ? 1.1 : 2.4)))
      for (let i = 0; i < k; i++) {
        const P = (t: number, d: number, up: number): [number, number, number] => { const s = -0.12 + (e.l + 0.24) * t, x = e.a[0] + e.u[0] * s + e.q[0] * d, z = e.a[1] + e.u[1] * s + e.q[1] * d; return [x, heightAt(x, z) + up, z] }
        const d = w * (0.8 + r() * 0.4), tone = street ? mix(mix(stone, dirt, 0.35), '#5b5548', r() * 0.35) : mix(dirt, '#5d5238', 0.3 + r() * 0.22), h = street ? 0.09 : 0.26
        const A = P(i / k, 0.02, h), B = P((i + 1) / k, 0.02, h), C = P((i + 1) / k, d, street ? 0.035 : -0.02), D = P(i / k, d, street ? 0.035 : -0.02)
        if ((B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2]) > 0) b.quad(A, B, C, D, tone); else b.quad(D, C, B, A, tone)
        if (street) { const E = P((i + 1) / k, d + 0.02, -0.1), F = P(i / k, d + 0.02, -0.1); b.quad(D, C, E, F, mix(tone, '#3a342b', 0.35)); b.quad(F, E, C, D, mix(tone, '#3a342b', 0.35)) }
      }
      if (!street) for (let s = 0.4; s < e.l; s += 0.75 + r()) { if (r() < 0.45) continue; const x = e.a[0] + e.u[0] * s + e.q[0] * (0.55 + r() * 0.6), z = e.a[1] + e.u[1] * s + e.q[1] * (0.55 + r() * 0.6); if (free(x, z)) tufts.push({ x, z, y: heightAt(x, z) }) }
    }
    if (plain || door < 0) continue
    const front = edges[door % n], back = edges.reduce((s, e) => (e.q[0] * front.q[0] + e.q[1] * front.q[1] < s.q[0] * front.q[0] + s.q[1] * front.q[1] ? e : s), edges[0]), kind = Math.floor(r() * 7), long = Math.min(back.l * 0.8, 7), deep = kind < 3 ? 4.4 : 2
    const at = (s: number, d: number): P2 => [back.m[0] + back.u[0] * s + back.q[0] * d, back.m[1] + back.u[1] * s + back.q[1] * d]
    if (long < 3 || [[0, 1.6], [-long / 2, deep], [long / 2, deep], [0, deep], [-long / 2, 1.2], [long / 2, 1.2]].some(([s, d]) => !free(...at(s, d)))) continue
    if (stoops.some((p) => { const x = p[0] - back.m[0], z = p[1] - back.m[1], s = x * back.u[0] + z * back.u[1], d = x * back.q[0] + z * back.q[1]; return Math.abs(s) < long / 2 + 1.4 && d > -0.5 && d < deep + 1.4 })) continue
    const rot = Math.atan2(back.u[1], back.u[0]), b = solid(back.m[0], back.m[1]), box = (s: number, d: number, up: number, l: number, h: number, w: number, col: string): void => { const [x, z] = at(s, d); b.box(x, heightAt(x, z) + up, z, l, h, w, col, rot) }
    if (kind < 3) {
      // огород за плетнём
      for (let i = 0; i < 3; i++) {
        const d = 1.5 + i * 0.95
        box(0, d, -0.2, long * 0.86, 0.36, 0.58, mix('#5b4430', '#7a5c3e', r()))
        for (let s = -long * 0.4; s < long * 0.4; s += 0.42) { const [x, z] = at(s + r() * 0.1, d), y = heightAt(x, z) + 0.14, h = [0.24, 0.5, 0.34][(i + kind) % 3]; b.cyl(x, y, z, 0.17, h * 0.55, 6, ['#6f9a48', '#86a94e', '#5b8a4e'][(i + kind) % 3], 0.2, false); b.cyl(x, y + h * 0.55, z, 0.2, h * 0.5, 6, ['#8fb85c', '#a4bf5c', '#73a25e'][(i + kind) % 3], 0.03, false) }
      }
      const fence = (s0: number, d0: number, s1: number, d1: number): void => { const l = Math.hypot(s1 - s0, d1 - d0), m = Math.max(1, Math.round(l / 0.9)); for (let i = 0; i <= m; i++) box(s0 + ((s1 - s0) * i) / m, d0 + ((d1 - d0) * i) / m, -0.2, 0.09, 1.05 + r() * 0.15, 0.09, DARK); for (const y of [0.2, 0.42, 0.64]) { const [x, z] = at((s0 + s1) / 2, (d0 + d1) / 2); b.box(x, heightAt(x, z) + y, z, l, 0.13, 0.05, mix(WOOD, '#b08a5e', r()), rot + Math.atan2(d1 - d0, s1 - s0)) } }
      fence(-long / 2, 0.9, -long / 2, deep); fence(-long / 2, deep, long / 2, deep); fence(long / 2, deep, long / 2, 0.9)
    } else if (kind === 3) {
      // поленница под навесом
      for (let row = 0; row < 5; row++) for (let i = 0; i < 9; i++) box(-1.2 + i * 0.3, 0.55, row * 0.25, 0.25, 0.23, 0.62, mix('#a57c52', '#d0aa7a', r()))
      box(0, 0.6, 1.4, 3.2, 0.08, 1.1, DARK); for (const s of [-1.5, 1.5]) box(s, 1.05, -0.1, 0.1, 1.5, 0.1, DARK); box(1.9, 1.5, 0, 0.5, 0.45, 0.5, WOOD)
    } else if (kind === 4) {
      // бельё на верёвке
      const ends = [-long / 2, long / 2].map((s) => { const [x, z] = at(s, 1.7); return heightAt(x, z) }), top = Math.max(...ends) + 1.9
      const hang = (s: number, up: number, l: number, h: number, w: number, col: string): void => { const [x, z] = at(s, 1.7); b.box(x, top + up, z, l, h, w, col, rot) }
      ends.forEach((y, i) => hang(i ? long / 2 : -long / 2, y - 0.3 - top, 0.1, top - y + 0.4, 0.1, DARK))
      hang(0, 0, long, 0.03, 0.03, '#c9bda0')
      for (let s = -long / 2 + 0.7; s < long / 2 - 0.5; s += 1.05) { const h = 0.7 + r() * 0.5; hang(s, -h, 0.6 + r() * 0.25, h, 0.03, ['#efe8d8', '#c9d3d8', '#b8735c', '#e6d3a4', '#8698a8'][Math.floor(r() * 5)]) }
    } else if (kind === 5) {
      for (const [s, d] of [[-0.8, 0.7], [0.05, 0.75], [-0.4, 1.4]]) { const [x, z] = at(s, d), y = heightAt(x, z); b.cyl(x, y - 0.05, z, 0.32, 0.45, 9, WOOD, 0.4, false); b.cyl(x, y + 0.4, z, 0.4, 0.45, 9, WOOD, 0.32); b.cyl(x, y + 0.38, z, 0.415, 0.06, 9, '#45413c', 0.415, false) }
      box(1.4, 0.8, 0, 0.9, 0.7, 0.7, mix(WOOD, '#c79a68', 0.4)); box(1.5, 0.8, 0.7, 0.6, 0.45, 0.55, WOOD)
    } else {
      // скамья под стеной и бочка для дождя
      box(-0.4, 0.75, 0.42, 1.9, 0.08, 0.42, WOOD); for (const s of [-1.1, 0.3]) box(s, 0.75, -0.1, 0.1, 0.54, 0.36, DARK)
      const [x, z] = at(long / 2 - 0.4, 0.6); b.cyl(x, heightAt(x, z) - 0.05, z, 0.38, 0.95, 10, WOOD, 0.42); b.cyl(x, heightAt(x, z) + 0.86, z, 0.36, 0.05, 10, '#4d6a74', 0.36)
    }
    const [bx, bz] = at(0, deep / 2 + 0.4); block(bx, bz, Math.max(1.5, deep / 2 + 0.6))
  }
  return tufts
}
