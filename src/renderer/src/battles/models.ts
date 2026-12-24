import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { dyed, hoops } from './effects'

/** Кони и корабли для полей и морских боёв. Нос и голова смотрят в +z */
const join = (list: T.BufferGeometry[]): T.BufferGeometry => { const g = mergeGeometries(list.map((q) => { const p = q.index ? q.toNonIndexed() : q; for (const n of Object.keys(p.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(n)) p.deleteAttribute(n); return p })); list.forEach((q) => q.dispose()); return g }

export function createHorses(scene: T.Scene, max: number, cloth: string) {
  const hide = '#6d452a', dark = '#241711', o = new T.Object3D(), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: T.DoubleSide })
  // корпус, шея и голова одной линией колец
  const torso = join([
    hoops([[-0.86, 1.24, 0.02, 0.02], [-0.82, 1.22, 0.16, 0.2], [-0.66, 1.2, 0.27, 0.3], [-0.4, 1.17, 0.29, 0.32], [-0.05, 1.13, 0.28, 0.32], [0.3, 1.14, 0.27, 0.34], [0.55, 1.2, 0.24, 0.33], [0.72, 1.3, 0.17, 0.27], [0.8, 1.36, 0.04, 0.08]], 14, hide),
    hoops([[-0.2, 0, 0.13, 0.2], [0.1, 0, 0.115, 0.17], [0.4, 0, 0.09, 0.13], [0.68, 0, 0.075, 0.11], [0.74, 0, 0.02, 0.03]], 12, hide).rotateX(-0.86).translate(0, 1.38, 0.62),
    hoops([[-0.14, 0, 0.03, 0.05], [-0.08, 0, 0.085, 0.12], [0.05, 0, 0.09, 0.125], [0.22, -0.02, 0.06, 0.085], [0.38, -0.03, 0.05, 0.062], [0.45, -0.035, 0.045, 0.05], [0.48, -0.035, 0.01, 0.012]], 12, hide).rotateX(0.62).translate(0, 1.96, 1.12),
    ...[-1, 1].map((s) => dyed(new T.ConeGeometry(0.035, 0.14, 6).translate(s * 0.055, 2.13, 1.06), hide)),
    // грива и хвост
    dyed(new T.BoxGeometry(0.035, 0.2, 0.72, 1, 1, 5).rotateX(-0.86).translate(0, 1.72, 0.78), dark),
    hoops([[-0.02, 0, 0.03, 0.03], [0.12, 0, 0.06, 0.06], [0.45, 0, 0.075, 0.07], [0.72, 0, 0.03, 0.03], [0.8, 0, 0.004, 0.004]], 8, dark).rotateX(2.0).translate(0, 1.36, -0.82),
    // чепрак в цвет стороны и седло
    dyed(new T.CylinderGeometry(0.315, 0.345, 0.95, 16, 1, true, -1.9, 3.8).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, 1.14, -0.1), cloth),
    hoops([[-0.3, 1.5, 0.12, 0.09], [-0.24, 1.47, 0.17, 0.05], [0.1, 1.46, 0.15, 0.045], [0.2, 1.5, 0.1, 0.09]], 10, '#4a2c1c')
  ])
  const upper = join([hoops([[-0.06, 0, 0.09, 0.12], [0.12, 0, 0.095, 0.12], [0.34, 0, 0.06, 0.07], [0.46, 0, 0.05, 0.055]], 9, hide).rotateX(Math.PI / 2)])
  const lower = join([hoops([[-0.03, 0, 0.045, 0.05], [0.2, 0, 0.032, 0.038], [0.4, 0, 0.034, 0.04], [0.45, 0.015, 0.045, 0.05]], 8, hide).rotateX(Math.PI / 2), hoops([[0.44, 0.015, 0.05, 0.055], [0.53, 0.03, 0.062, 0.07], [0.531, 0.03, 0.01, 0.01]], 8, dark).rotateX(Math.PI / 2)])
  const mk = (g: T.BufferGeometry, n: number): T.InstancedMesh => { const m = new T.InstancedMesh(g, mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m }
  const A = mk(torso, max), B = mk(upper, max * 4), C = mk(lower, max * 4), P = new T.Matrix4(), Q = new T.Matrix4(), S = new T.Matrix4()
  return {
    /** ph — доля галопа, speed 0…1 */
    show(list: { x: number; y: number; z: number; a: number; ph: number; speed: number; down: number }[]) {
      A.count = 0; B.count = C.count = 0
      for (const h of list.slice(0, max)) {
        const w = h.ph * Math.PI * 2, hop = 0.09 * Math.sin(w) * h.speed
        o.position.set(h.x, h.y + hop - 0.55 * h.down, h.z); o.rotation.set(-0.07 * Math.cos(w) * h.speed, h.a, 1.35 * h.down, 'YXZ'); o.updateMatrix()
        P.copy(o.matrix); A.setMatrixAt(A.count++, P)
        for (let i = 0; i < 4; i++) {
          const fore = i < 2, s = i % 2 ? 1 : -1, q = w + (fore ? 0 : Math.PI * 0.85) + (i % 2 ? 0.7 : 0), sw = Math.sin(q) * 0.75 * h.speed, bend = Math.max(0, Math.cos(q)) * 1.3 * h.speed + 0.05
          Q.makeRotationX(-sw).setPosition(s * 0.15, 1.02, fore ? 0.5 : -0.6)
          B.setMatrixAt(B.count++, S.multiplyMatrices(P, Q))
          Q.multiply(new T.Matrix4().makeRotationX(fore ? bend : bend * 0.8)); Q.multiply(new T.Matrix4().makeTranslation(0, 0, 0))
          // голень висит на конце бедра
          const K = new T.Matrix4().makeRotationX(-sw).setPosition(s * 0.15, 1.02, fore ? 0.5 : -0.6).multiply(new T.Matrix4().makeTranslation(0, -0.45, 0)).multiply(new T.Matrix4().makeRotationX(bend))
          C.setMatrixAt(C.count++, S.multiplyMatrices(P, K))
        }
      }
      for (const m of [A, B, C]) m.instanceMatrix.needsUpdate = true
    },
    dispose() { for (const m of [A, B, C]) { scene.remove(m); m.dispose(); m.geometry.dispose() } mat.dispose() }
  }
}

export function createShips(scene: T.Scene, max: number, cloth: string, trim: string, galley: boolean) {
  const wood = '#6a4427', pale = '#a8763f', dark = '#3a2618', len = 15, mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: T.DoubleSide })
  // корпус: шпангоуты по длине, борт поднимается к носу и корме
  const N = 22, M = 9, p: number[] = [], c: number[] = [], idx: number[] = [], W = new T.Color(wood), D = new T.Color(dark), G = new T.Color(trim)
  const beam = (t: number): number => (galley ? 1.65 : 2.1) * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(0.985, 0.13 + t * 0.87))), 0.62), sheer = (t: number): number => 1.35 + (galley ? 1.9 : 1.25) * Math.pow(Math.abs(t - 0.45) / 0.55, 2.6), keel = (t: number): number => -0.9 + 1.5 * Math.pow(Math.max(0, t - 0.78) / 0.22, 2) + 0.7 * Math.pow(Math.max(0, 0.14 - t) / 0.14, 2)
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M * 2; j++) {
    const t = i / N, u = (j - M) / M, q = Math.abs(u), y = keel(t) + (sheer(t) - keel(t)) * Math.pow(q, 1.35), x = Math.sign(u) * beam(t) * Math.pow(q, 0.55)
    p.push(x, y, (t - 0.5) * len)
    const col = q > 0.93 ? G : Math.floor(q * 9) % 2 ? W : new T.Color(wood).lerp(D, 0.35)
    c.push(col.r, col.g, col.b)
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M * 2; j++) { const a = i * (M * 2 + 1) + j, b = a + M * 2 + 1; idx.push(a, b, a + 1, a + 1, b, b + 1) }
  const hull = new T.BufferGeometry()
  hull.setAttribute('position', new T.Float32BufferAttribute(p, 3)); hull.setAttribute('color', new T.Float32BufferAttribute(c, 3)); hull.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); hull.setIndex(idx); hull.computeVertexNormals()
  const deck = (y: number, a: number, b: number): T.BufferGeometry => { const s = new T.Shape(), n = 14; for (let i = 0; i <= n; i++) { const t = a + ((b - a) * i) / n; s[i ? 'lineTo' : 'moveTo'](beam(t) * 0.86, (t - 0.5) * len) } for (let i = n; i >= 0; i--) { const t = a + ((b - a) * i) / n; s.lineTo(-beam(t) * 0.86, (t - 0.5) * len) } return dyed(new T.ShapeGeometry(s).rotateX(Math.PI / 2).translate(0, y, 0), pale) }
  const mast = (z: number, h: number): T.BufferGeometry[] => [dyed(new T.CylinderGeometry(0.09, 0.16, h, 9).translate(0, h / 2 + 0.6, z), wood), dyed(new T.CylinderGeometry(0.07, 0.07, 5.4, 7).rotateZ(Math.PI / 2).translate(0, h * 0.86, z + 0.15), wood), ...[-1, 1].flatMap((s) => [-1.4, 0, 1.4].map((q) => { const v = new T.Vector3(s * 1.7, 1.5, z + q), e = new T.Vector3(0, h * 0.94, z), l = v.distanceTo(e), m = new T.CylinderGeometry(0.014, 0.014, l, 4); m.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), e.clone().sub(v).normalize())); return dyed(m.translate((v.x + e.x) / 2, (v.y + e.y) / 2, (v.z + e.z) / 2), dark) }))]
  const sail = (z: number, w: number, y0: number, y1: number): T.BufferGeometry => {
    const g = new T.PlaneGeometry(w, y1 - y0, 14, 12).translate(0, (y0 + y1) / 2, z), q = g.attributes.position, a = new Float32Array(q.count * 3), base = new T.Color('#efe6d0'), mark = new T.Color(cloth)
    for (let i = 0; i < q.count; i++) { const u = q.getX(i) / (w / 2), v = (q.getY(i) - y0) / (y1 - y0); q.setZ(i, z + 1.15 * (1 - u * u) * Math.sin(Math.PI * (0.12 + v * 0.82)) + 0.15); q.setX(i, q.getX(i) * (1 - 0.1 * v)); const k = galley ? (Math.floor((u + 1) * 3.5) % 2 ? mark : base) : v > 0.3 && v < 0.72 ? mark : base; a.set([k.r, k.g, k.b], i * 3) }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); g.computeVertexNormals()
    return g
  }
  const masts = galley ? [mast(0.2, 8.4), [sail(0.2, 5.2, 2.6, 7.1)]] : [mast(1.9, 9.4), mast(-2.6, 8), [sail(1.9, 5.2, 2.9, 8), sail(-2.6, 4.4, 2.9, 6.8)]]
  const extra = galley
    ? [dyed(new T.TorusGeometry(0.7, 0.13, 7, 14, 4.2).rotateY(Math.PI / 2).translate(0, 3.8, len / 2 - 0.15), wood), ...[-1, 1].flatMap((s) => Array.from({ length: 8 }, (_, i) => dyed(new T.SphereGeometry(0.4, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 1).rotateZ(-s * Math.PI / 2).translate(s * (beam(0.24 + i * 0.075) + 0.05), sheer(0.24 + i * 0.075) - 0.12, (0.24 + i * 0.075 - 0.5) * len), i % 2 ? cloth : trim)))]
    : [deck(2.35, 0.03, 0.27), dyed(new T.BoxGeometry(2.5, 1.15, 0.1).translate(0, 1.85, (0.27 - 0.5) * len), wood), dyed(new T.CylinderGeometry(0.05, 0.1, 3.6, 7).rotateX(1.25).translate(0, 3.1, len / 2 + 1.0), wood), ...[-1, 1].flatMap((s) => [0.36, 0.47, 0.58, 0.69].map((t) => dyed(new T.CylinderGeometry(0.1, 0.13, 0.7, 9).rotateZ(Math.PI / 2).translate(s * (beam(t) + 0.02), 0.95, (t - 0.5) * len), '#23262a')))]
  const g = join([hull, deck(1.0, 0.05, 0.95), ...masts.flat(), ...extra]), m = new T.InstancedMesh(g, mat, max), o = new T.Object3D()
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0
  scene.add(m)
  return {
    show(list: { x: number; z: number; a: number; roll: number; pitch: number; y: number; scale: number }[]) { m.count = Math.min(max, list.length); list.slice(0, max).forEach((s, i) => { o.position.set(s.x, s.y, s.z); o.rotation.set(s.pitch, s.a, s.roll, 'YXZ'); o.scale.setScalar(s.scale); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }); m.instanceMatrix.needsUpdate = true },
    dispose() { scene.remove(m); m.dispose(); g.dispose(); mat.dispose() }
  }
}
