import * as T from 'three'

/**
 * Ткань на жителе: сетка точек с тяжестью, натяжением и столкновениями.
 * Портной (folkShape.ts) отдаёт полотнище в покое, здесь оно живёт: ложится на колени,
 * расправляется при шаге, отстаёт на повороте и не проходит сквозь тело, лавку и землю.
 */
export interface Sheet {
  cols: number; rows: number
  /** подол замкнут в кольцо, плащ открыт */
  closed: boolean
  rest: Float32Array
  /** насколько ряд держится за туловище: 1 — пришит */
  hold: Float32Array
  /** узлы частой сетки (вдвое чаще точек), к которым привязаны вершины, и отступ слоя наружу */
  node: Uint16Array; off: Float32Array
  first: number
  /** сквозь руки не проходит только плащ */
  arms: boolean
}
/** Обводы тела: туловище кольцами в осях туловища, ноги и руки капсулами */
export interface Hull { y0: number; dy: number; levels: number; ring: Float32Array; leg: [number, number, number, number]; arm: number }
export const HULL_COLS = 24

const G = 9.8, SKIN = 0.012
type V3 = [number, number, number]
interface Cap { a: V3; b: V3; ra: number; rb: number }

export interface Seat { y: number; x: number; z0: number; z1: number }

const v = new T.Vector3(), mt = new T.Matrix4(), ma = new T.Matrix4(), mb = new T.Matrix4()

export class Cloth {
  private P: Float32Array; private Q: Float32Array
  private links: Uint16Array; private len: Float32Array; private soft: Float32Array
  private caps: Cap[] = []; private was: number[] = []
  private trunk = new T.Matrix4(); private wasTrunk = new T.Matrix4()
  private last = -1; private left = 0; private at: V3 = [0, 0, 0]; private yaw = 0
  private fine: Float32Array; private nor: Float32Array
  private fc: number; private fr: number
  private calm = 0
  /** шаг расчёта: дальние жители считаются вдвое реже */
  private dt = 1 / 60
  set far(on: boolean) { this.dt = on ? 1 / 30 : 1 / 60 }
  constructor(private s: Sheet, private hull: Hull) {
    const { cols, rows, closed, rest } = s, L: number[] = [], K: number[] = []
    this.P = Float32Array.from(rest); this.Q = Float32Array.from(rest)
    const id = (r: number, c: number): number => r * cols + (c % cols), add = (a: number, b: number, k: number): void => { L.push(a, b); K.push(k) }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const right = closed || c + 1 < cols
      if (r) { add(id(r - 1, c), id(r, c), 1); if (right) (r + c) & 1 ? add(id(r - 1, c), id(r, c + 1), 0.5) : add(id(r - 1, c + 1), id(r, c), 0.5) }
      if (r && right) add(id(r, c), id(r, c + 1), 0.9)
      if (r > 1) add(id(r - 2, c), id(r, c), 0.08)
    }
    this.links = Uint16Array.from(L); this.soft = Float32Array.from(K); this.len = new Float32Array(K.length)
    for (let i = 0; i < K.length; i++) { const a = L[i * 2] * 3, b = L[i * 2 + 1] * 3; this.len[i] = Math.hypot(rest[a] - rest[b], rest[a + 1] - rest[b + 1], rest[a + 2] - rest[b + 2]) }
    this.fc = closed ? cols * 2 : cols * 2 - 1; this.fr = rows * 2 - 1
    this.fine = new Float32Array(this.fc * this.fr * 3); this.nor = new Float32Array(this.fc * this.fr * 3)
  }

  /** Где сейчас туловище, ноги и руки, в осях жителя */
  private body(b: Record<string, T.Bone>): void {
    const g = this.hull, out: Cap[] = []
    b.trunk.updateMatrix(); this.trunk.copy(b.trunk.matrix)
    const p = (m: T.Matrix4, q?: T.Vector3): V3 => { q ? v.copy(q) : v.set(0, 0, 0); v.applyMatrix4(m); return [v.x, v.y, v.z] }
    for (const S of ['L', 'R']) {
      const h = b['hip' + S], k = b['knee' + S], f = b['foot' + S]
      h.updateMatrix(); k.updateMatrix(); f.updateMatrix()
      ma.multiplyMatrices(h.matrix, k.matrix); mb.multiplyMatrices(ma, f.matrix)
      const hip = p(h.matrix), knee = p(ma), foot = p(mb), calf: V3 = [knee[0] * 0.68 + foot[0] * 0.32, knee[1] * 0.68 + foot[1] * 0.32, knee[2] * 0.68 + foot[2] * 0.32]
      out.push({ a: hip, b: knee, ra: g.leg[0], rb: g.leg[1] }, { a: knee, b: calf, ra: g.leg[1], rb: g.leg[2] }, { a: calf, b: foot, ra: g.leg[2], rb: g.leg[3] })
    }
    if (this.s.arms) for (const S of ['L', 'R']) {
      const a = b['arm' + S], e = b['fore' + S]
      a.updateMatrix(); e.updateMatrix()
      mt.multiplyMatrices(this.trunk, a.matrix); ma.multiplyMatrices(mt, e.matrix)
      const elbow = p(ma), hand = p(ma, v.set(0, -0.2, 0).clone())
      out.push({ a: p(mt), b: elbow, ra: g.arm, rb: g.arm * 0.85 }, { a: elbow, b: hand, ra: g.arm * 0.85, rb: g.arm * 0.7 })
    }
    this.caps = out
  }

  private hit(caps: Cap[], M: T.Matrix4, seat: Seat | null, floor: number): void {
    const { P, hull: g } = this, { cols } = this.s, e = M.elements, C = new Float64Array(caps.length * 9)
    caps.forEach((c, i) => { const x = c.b[0] - c.a[0], y = c.b[1] - c.a[1], z = c.b[2] - c.a[2]; C.set([...c.a, x, y, z, 1 / (x * x + y * y + z * z), c.ra + SKIN, c.rb - c.ra], i * 9) })
    for (let i = cols * 3; i < P.length; i += 3) {
      let x = P[i], y = P[i + 1], z = P[i + 2]
      for (let j = 0; j < C.length; j += 9) {
        const px = x - C[j], py = y - C[j + 1], pz = z - C[j + 2], dx = C[j + 3], dy = C[j + 4], dz = C[j + 5]
        let k = (px * dx + py * dy + pz * dz) * C[j + 6]; k = k < 0 ? 0 : k > 1 ? 1 : k
        const r = C[j + 7] + C[j + 8] * k, ox = px - dx * k, oy = py - dy * k, oz = pz - dz * k, d = ox * ox + oy * oy + oz * oz
        if (d < r * r && d > 1e-9) { const q = r / Math.sqrt(d) - 1; x += ox * q; y += oy * q; z += oz * q }
      }
      // туловище: переводим точку в его оси и выталкиваем по кольцу
      const tx = x - e[12], ty = y - e[13], tz = z - e[14], lx = tx * e[0] + ty * e[1] + tz * e[2], ly = tx * e[4] + ty * e[5] + tz * e[6], lz = tx * e[8] + ty * e[9] + tz * e[10]
      const h = (ly - g.y0) / g.dy
      if (h > 0 && h < g.levels - 1) {
        const a = ((Math.atan2(lx, lz) + Math.PI) / (2 * Math.PI)) * HULL_COLS - 0.5 + HULL_COLS, j = Math.floor(a), ka = a - j, q = Math.floor(h), kh = h - q, R = g.ring, j0 = j % HULL_COLS, j1 = (j + 1) % HULL_COLS
        const r = (R[q * HULL_COLS + j0] * (1 - ka) + R[q * HULL_COLS + j1] * ka) * (1 - kh) + (R[(q + 1) * HULL_COLS + j0] * (1 - ka) + R[(q + 1) * HULL_COLS + j1] * ka) * kh + SKIN * 0.8, d = Math.hypot(lx, lz)
        if (d < r && d > 1e-5) { const s = r / d - 1, ax = lx * s, az = lz * s; x += ax * e[0] + az * e[8]; y += ax * e[1] + az * e[9]; z += ax * e[2] + az * e[10] }
      }
      if (seat && Math.abs(x) < seat.x && z > seat.z0 && z < seat.z1 && y < seat.y + 0.01 && y > seat.y - 0.12) {
        // ближняя грань лавки: сверху ложимся, спереди и сзади свисаем вплотную
        const up = seat.y + 0.01 - y, front = seat.z1 - z, back = z - seat.z0
        if (up < front && up < back) y += up; else if (front < back) z += front; else z -= back
      }
      if (y < floor) y = floor
      P[i] = x; P[i + 1] = y; P[i + 2] = z
    }
  }

  private step(caps: Cap[], M: T.Matrix4, seat: Seat | null, floor: number, ease: number, wind: number): void {
    const { P, Q, links, len, soft } = this, { cols, hold, rest } = this.s, e = M.elements, h2 = this.dt * this.dt
    for (let i = 0; i < P.length; i += 3) {
      for (let c = 0; c < 3; c++) { const o = i + c, now = P[o], d = Math.max(-0.05, Math.min(0.05, (now - Q[o]) * 0.93)); Q[o] = now; P[o] = now + d }
      P[i + 1] -= G * h2
      P[i + 2] += wind * h2 * (1 - hold[(i / 3 / cols) | 0])
    }
    // крой: стоячий подол сохраняет колокол, при согнутых ногах ткань свободна
    const pin = (n: number): void => {
      for (let r = 0; r < this.s.rows; r++) {
        const w = Math.max(hold[r], n ? 0 : ease); if (!w) continue
        for (let c = 0; c < cols; c++) { const o = (r * cols + c) * 3, x = rest[o], y = rest[o + 1] - this.pivot, z = rest[o + 2]; P[o] += (e[0] * x + e[4] * y + e[8] * z + e[12] - P[o]) * w; P[o + 1] += (e[1] * x + e[5] * y + e[9] * z + e[13] - P[o + 1]) * w; P[o + 2] += (e[2] * x + e[6] * y + e[10] * z + e[14] - P[o + 2]) * w }
      }
    }
    pin(0)
    for (let n = 0; n < 3; n++) {
      for (let i = 0; i < len.length; i++) {
        const a = links[i * 2] * 3, b = links[i * 2 + 1] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6
        // ткань не тянется, но легко собирается в складку
        const k = (d > len[i] ? soft[i] : soft[i] * 0.25) * (d - len[i]) / d, fa = a < cols * 3 ? 0 : 0.5, fb = b < cols * 3 ? 0 : 0.5, s = fa + fb
        if (!s) continue
        P[a] += x * k * fa / s; P[a + 1] += y * k * fa / s; P[a + 2] += z * k * fa / s
        P[b] -= x * k * fb / s; P[b + 1] -= y * k * fb / s; P[b + 2] -= z * k * fb / s
      }
      pin(1)
      if (n) this.hit(caps, M, seat, floor)
    }
  }
  get first(): number { return this.s.first }
  get count(): number { return this.s.node.length }
  /** высота оси туловища в покое */
  pivot = 0

  update(b: Record<string, T.Bone>, mesh: T.Object3D, t: number, seat: Seat | null, floor: number): boolean {
    const first = this.last < 0, dt = t - this.last
    if (!first && dt >= 0 && dt < 1e-4) return false
    this.body(b)
    const flat = (q: Cap[]): number[] => q.flatMap((c) => [...c.a, ...c.b]), now = flat(this.caps)
    if (first) {
      // начинаем со стойки и садимся вместе с хозяином, иначе ткань окажется под коленями
      const y = this.pivot, L = (S: string): number => (S === 'L' ? 1 : -1) * Math.abs(b['hip' + S].position.x)
      this.wasTrunk.makeTranslation(0, y, 0); this.was = []
      this.caps.forEach((c, i) => {
        if (i > 5) { this.was.push(...c.a, ...c.b); return }
        const S = i < 3 ? 'L' : 'R', q = i % 3, th = b['knee' + S].position.length(), sh = b['foot' + S].position.length(), at = [y, y - th, y - th - sh * 0.32, y - th - sh], x = L(S)
        this.was.push(x, at[q], 0, x, at[q + 1], 0)
      })
    } else {
      // шаг и поворот хозяина: ткань чуть отстаёт
      const ry = mesh.rotation.y, c = Math.cos(ry), s = Math.sin(ry), k = 0.4 / mesh.scale.y, dx = mesh.position.x - this.at[0], dy = mesh.position.y - this.at[1], dz = mesh.position.z - this.at[2]
      let lx = (dx * c - dz * s) * k, lz = (dx * s + dz * c) * k
      const l = Math.hypot(lx, lz), cap = l > 0.5 ? 0 : Math.min(1, 0.03 / (l || 1)); lx *= cap; lz *= cap
      const ly = Math.max(-0.02, Math.min(0.02, dy * k)) * (cap ? 1 : 0), turn = Math.atan2(Math.sin(ry - this.yaw), Math.cos(ry - this.yaw)), w = Math.max(-0.12, Math.min(0.12, turn * 0.4)), ct = Math.cos(-w), st = Math.sin(-w)
      for (const A of [this.P, this.Q]) for (let i = this.s.cols * 3; i < A.length; i += 3) { const x = A[i] - lx, z = A[i + 2] - lz; A[i] = x * ct + z * st; A[i + 1] -= ly; A[i + 2] = z * ct - x * st }
    }
    const STEP = this.dt, drift = Math.hypot(mesh.position.x - this.at[0], mesh.position.z - this.at[2]) + Math.abs(mesh.rotation.y - this.yaw)
    this.at = [mesh.position.x, mesh.position.y, mesh.position.z]; this.yaw = mesh.rotation.y; this.last = t
    let far = 0
    for (let i = 0; i < now.length; i++) far = Math.max(far, Math.abs(now[i] - this.was[i]))
    // хозяин замер, ткань улеглась: пока не шевельнётся, не считаем
    if (first || far > 0.006 || drift > 0.002) this.calm = 0; else this.calm += dt
    if (this.calm > 0.9) return false
    this.left = Math.min(3 * STEP, this.left + (first || dt < 0 || dt > 0.5 ? STEP : dt))
    const due = Math.floor(this.left / STEP + 1e-3), n = Math.min(60, Math.max(due, Math.ceil(far / 0.035), first ? 40 : 0))
    this.left = Math.max(0, this.left - due * STEP)
    if (!n) return false
    // подъём бёдер: 0 стоит, 1 сидит
    const lift = Math.min(1, Math.max(...[0, 3].map((i) => { const c = this.caps[i], d = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]); return 1 + (c.b[1] - c.a[1]) / d })) * 1.4), wind = Math.sin(t * 1.3 + this.at[0]) * 0.5 + Math.sin(t * 2.9 + this.at[2]) * 0.3
    for (let q = 1; q <= n; q++) {
      const k = Math.min(1, q / Math.max(1, n - (first ? 16 : 0))), caps = this.caps.map((c, i): Cap => { const o = i * 6, m = (j: number): number => this.was[o + j] + (now[o + j] - this.was[o + j]) * k; return { a: [m(0), m(1), m(2)], b: [m(3), m(4), m(5)], ra: c.ra, rb: c.rb } })
      for (let i = 0; i < 16; i++) mt.elements[i] = this.wasTrunk.elements[i] + (this.trunk.elements[i] - this.wasTrunk.elements[i]) * k
      this.step(caps, mt, seat, floor, 0.07 * (1 - lift), wind)
    }
    this.was = now; this.wasTrunk.copy(this.trunk)
    return true
  }

  /** Частая гладкая сетка и слои одежды поверх неё */
  write(pos: Float32Array, nor: Float32Array): void {
    const { P, fine: F, nor: N, fc, fr } = this, { cols, rows, closed, node, off, first } = this.s
    const col = (c: number): number => (closed ? (c + cols) % cols : Math.max(0, Math.min(cols - 1, c))), fcol = (c: number): number => (closed ? (c + fc) % fc : Math.max(0, Math.min(fc - 1, c)))
    for (let r = 0; r < rows; r++) for (let c = 0; c < fc; c++) {
      const o = (r * 2 * fc + c) * 3, h = c >> 1, a = (r * cols + col(h)) * 3
      if (c & 1) { const z = (r * cols + col(h - 1)) * 3, b = (r * cols + col(h + 1)) * 3, d = (r * cols + col(h + 2)) * 3; for (let q = 0; q < 3; q++) F[o + q] = (P[a + q] + P[b + q]) * 0.5625 - (P[z + q] + P[d + q]) * 0.0625 }
      else for (let q = 0; q < 3; q++) F[o + q] = P[a + q]
    }
    for (let r = 1; r < fr; r += 2) for (let c = 0; c < fc; c++) {
      const at = (e: number): number => (Math.max(0, Math.min(fr - 1, e)) * fc + c) * 3, o = at(r), a = at(r - 1), b = at(r + 1), z = at(r - 3), d = at(r + 3)
      for (let q = 0; q < 3; q++) F[o + q] = (F[a + q] + F[b + q]) * 0.5625 - (F[z + q] + F[d + q]) * 0.0625
    }
    for (let r = 0; r < fr; r++) for (let c = 0; c < fc; c++) {
      const u = (Math.max(0, r - 1) * fc + c) * 3, d = (Math.min(fr - 1, r + 1) * fc + c) * 3, l = (r * fc + fcol(c - 1)) * 3, k = (r * fc + fcol(c + 1)) * 3, o = (r * fc + c) * 3
      const ax = F[d] - F[u], ay = F[d + 1] - F[u + 1], az = F[d + 2] - F[u + 2], bx = F[k] - F[l], by = F[k + 1] - F[l + 1], bz = F[k + 2] - F[l + 2]
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, s = Math.hypot(x, y, z) || 1
      N[o] = x / s; N[o + 1] = y / s; N[o + 2] = z / s
    }
    for (let i = 0; i < node.length; i++) {
      const o = (first + i) * 3, n = node[i] * 3
      for (let q = 0; q < 3; q++) { pos[o + q] = F[n + q] + N[n + q] * off[i]; nor[o + q] = N[n + q] }
    }
  }
}
