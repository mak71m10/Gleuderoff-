import type { BucketLike, ChunkLike, CityCustomCtx, CustomMonInfo, P2, V3 } from './customCtx'

const TIMBER = '#2e2015'
const TIMBER_LIGHT = '#523822'
const STONE_PALE = '#dfd8c8'
const STONE_DARK = '#7b7468'
const IRON = '#27262a'
const ROPE = '#9b8358'
const SAIL_PALE = '#efe7d2'
const SAIL_AGED = '#dfd2b5'
const SAIL_DARK = '#322923'
const CLAN_COLORS = ['#b5342a', '#2d5278', '#22242a', '#6d4a7a', '#4f7a38', '#4c889e']

function citySlug(ctx: CityCustomCtx): string {
  return ctx.seedName.replace(/^map-city-/, '')
}

function townScaleOf(N: number): number {
  return N < 60 ? 0.42 : N < 150 ? 0.62 : N < 500 ? 0.84 : 1
}

/** Локальная система координат ориентира: +u — вдоль L, +v — вперёд (к центру) */
function makeFrame(x: number, y: number, z: number, rot: number) {
  const co = Math.cos(rot)
  const si = Math.sin(rot)
  const X = (u: number, v: number): number => x + u * co - v * si
  const Z = (u: number, v: number): number => z + u * si + v * co
  const P = (u: number, v: number, dy: number): V3 => [X(u, v), y + dy, Z(u, v)]
  const P2 = (u: number, v: number): P2 => [X(u, v), Z(u, v)]
  const box = (bk: BucketLike, u: number, v: number, dy: number, su: number, sy: number, sv: number, col: string, dRot = 0): void =>
    bk.box(X(u, v), y + dy, Z(u, v), su, sy, sv, col, rot + dRot)
  const cyl = (bk: BucketLike, u: number, v: number, dy: number, r: number, h: number, n: number, col: string, r2 = r, cap = true, dRot = 0): void =>
    bk.cyl(X(u, v), y + dy, Z(u, v), r, h, n, col, r2, cap, rot + dRot)
  return { X, Z, P, P2, box, cyl }
}

/** 3D-балка / весло / ствол / канат между двумя мировыми точками */
function addBeam(bk: BucketLike, a: V3, b: V3, r: number, col: string): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]
  const L = Math.hypot(dx, dy, dz)
  if (L < 0.02) return
  const ux = dx / L, uy = dy / L, uz = dz / L
  // Перпендикулярный базис (px, py, pz) и (qx, qy, qz)
  let rx = 0, ry = 1, rz = 0
  if (Math.abs(uy) > 0.9) { rx = 1; ry = 0; rz = 0 }
  let px = uy * rz - uz * ry, py = uz * rx - ux * rz, pz = ux * ry - uy * rx
  const pl = Math.hypot(px, py, pz) || 1
  px /= pl; py /= pl; pz /= pl
  const qx = uy * pz - uz * py, qy = uz * px - ux * pz, qz = ux * py - uy * px
  const corners = (pt: V3): V3[] => [
    [pt[0] + (-px - qx) * r, pt[1] + (-py - qy) * r, pt[2] + (-pz - qz) * r],
    [pt[0] + (px - qx) * r, pt[1] + (py - qy) * r, pt[2] + (pz - qz) * r],
    [pt[0] + (px + qx) * r, pt[1] + (py + qy) * r, pt[2] + (pz + qz) * r],
    [pt[0] + (-px + qx) * r, pt[1] + (-py + qy) * r, pt[2] + (-pz + qz) * r],
  ]
  const A = corners(a), B = corners(b)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    bk.quad(A[i], A[j], B[j], B[i], col)
  }
  bk.quad(A[3], A[2], A[1], A[0], col, 0.9)
  bk.quad(B[0], B[1], B[2], B[3], col, 1.05)
}

/** Двускатная крыша с корректными UV для черепицы */
function addGable(
  ch: ChunkLike,
  F: ReturnType<typeof makeFrame>,
  u: number,
  v: number,
  dy: number,
  su: number,
  sv: number,
  rise: number,
  roofCol: string,
  wallCol: string,
  alongV = false
): void {
  const hu = su / 2, hv = sv / 2
  const V = (du: number, dv: number, dh: number): V3 => F.P(u + du, v + dv, dy + dh)
  const putQuad = (A: V3, B: V3, D: V3, E: V3, len: number, wid: number): void => {
    ch.roof.tri(A, B, D, roofCol, 1, [0, 0, len, 0, len, wid])
    ch.roof.tri(A, D, E, roofCol, 1, [0, 0, len, wid, 0, wid])
  }
  if (!alongV) {
    const lu = su / 2.4, lv = Math.hypot(hv, rise) / 2.4
    putQuad(V(-hu, -hv, 0), V(hu, -hv, 0), V(hu, 0, rise), V(-hu, 0, rise), lu, lv)
    putQuad(V(-hu, hv, 0), V(hu, hv, 0), V(hu, 0, rise), V(-hu, 0, rise), lu, lv)
    ch.solid.tri(V(-hu, -hv, 0), V(-hu, hv, 0), V(-hu, 0, rise), wallCol)
    ch.solid.tri(V(hu, -hv, 0), V(hu, hv, 0), V(hu, 0, rise), wallCol)
  } else {
    const lu = sv / 2.4, lv = Math.hypot(hu, rise) / 2.4
    putQuad(V(-hu, -hv, 0), V(-hu, hv, 0), V(0, hv, rise), V(0, -hv, rise), lu, lv)
    putQuad(V(hu, -hv, 0), V(hu, hv, 0), V(0, hv, rise), V(0, -hv, rise), lu, lv)
    ch.solid.tri(V(-hu, -hv, 0), V(hu, -hv, 0), V(0, -hv, rise), wallCol)
    ch.solid.tri(V(-hu, hv, 0), V(hu, hv, 0), V(0, hv, rise), wallCol)
  }
}

/** Бочка с железными обручами */
function addBarrel(bk: BucketLike, x: number, y: number, z: number, r = 0.36, h = 0.88, wood = '#634124'): void {
  bk.cyl(x, y, z, r * 0.92, h * 0.5, 8, wood, r, false)
  bk.cyl(x, y + h * 0.5, z, r, h * 0.5, 8, wood, r * 0.92, true)
  bk.cyl(x, y + h * 0.2, z, r * 1.02, 0.07, 8, IRON, r * 1.02, false)
  bk.cyl(x, y + h * 0.78, z, r * 1.02, 0.07, 8, IRON, r * 1.02, false)
}

/** Парусный навес на смолёных шестах */
function addSailAwning(
  bk: BucketLike,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  rot: number,
  sailCol: string,
  stripeCol?: string
): void {
  const F = makeFrame(x, y, z, rot)
  const hw = w / 2, hd = d / 2
  const hFront = h - 0.35
  for (const sx of [-1, 1]) {
    F.box(bk, sx * hw, -hd, -0.1, 0.14, h + 0.25, 0.14, TIMBER)
    F.box(bk, sx * hw, hd, -0.1, 0.14, hFront + 0.2, 0.14, TIMBER)
  }
  const A = F.P(-hw - 0.2, -hd - 0.15, h + 0.1)
  const B = F.P(hw + 0.2, -hd - 0.15, h + 0.1)
  const D = F.P(hw + 0.2, hd + 0.15, hFront)
  const E = F.P(-hw - 0.2, hd + 0.15, hFront)
  bk.quad(A, B, D, E, sailCol, 1.02)
  bk.quad(E, D, B, A, sailCol, 0.88)
  if (stripeCol) {
    const sA = F.P(-hw * 0.3, -hd - 0.12, h + 0.14)
    const sB = F.P(hw * 0.3, -hd - 0.12, h + 0.14)
    const sD = F.P(hw * 0.3, hd + 0.12, hFront + 0.04)
    const sE = F.P(-hw * 0.3, hd + 0.12, hFront + 0.04)
    bk.quad(sA, sB, sD, sE, stripeCol, 1)
  }
}

/** Пирамидка пушечных ядер */
function addCannonballPyramid(bk: BucketLike, x: number, y: number, z: number, rot: number, ballR = 0.17): void {
  const F = makeFrame(x, y, z, rot)
  const step = ballR * 2.05
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) F.cyl(bk, i * step, j * step, 0, ballR, ballR * 1.7, 6, IRON, ballR * 0.7)
  for (let i = -0.5; i <= 0.5; i += 1) for (let j = -0.5; j <= 0.5; j += 1) F.cyl(bk, i * step, j * step, ballR * 1.35, ballR, ballR * 1.7, 6, IRON, ballR * 0.7)
  F.cyl(bk, 0, 0, ballR * 2.7, ballR, ballR * 1.7, 6, IRON, ballR * 0.65)
}

/** Пушка на колёсном лафете (разнокалиберная) */
function addCannon(bk: BucketLike, x: number, y: number, z: number, rot: number, scale: number, barrelLen: number, barrelR: number, barrelCol: string): void {
  const F = makeFrame(x, y, z, rot)
  const cw = 0.62 * scale, cl = 1.65 * scale
  // Колёса и щёки лафета
  for (const sd of [-1, 1]) {
    F.box(bk, 0, sd * cw, 0.2 * scale, cl, 0.52 * scale, 0.18 * scale, TIMBER_LIGHT)
    F.box(bk, cl * 0.25, sd * (cw + 0.14 * scale), 0, 0.7 * scale, 0.7 * scale, 0.16 * scale, TIMBER)
    F.box(bk, -cl * 0.3, sd * (cw + 0.14 * scale), 0, 0.58 * scale, 0.58 * scale, 0.14 * scale, TIMBER)
    F.box(bk, cl * 0.25, sd * (cw + 0.23 * scale), 0.25 * scale, 0.2 * scale, 0.2 * scale, 0.06 * scale, IRON)
    F.box(bk, -cl * 0.3, sd * (cw + 0.22 * scale), 0.2 * scale, 0.18 * scale, 0.18 * scale, 0.06 * scale, IRON)
  }
  F.box(bk, 0, 0, 0.28 * scale, cl * 0.85, 0.3 * scale, cw * 1.7, TIMBER)
  // Ствол слегка задран вверх
  const p0 = F.P(-cl * 0.35, 0, 0.72 * scale)
  const p1 = F.P(barrelLen, 0, 0.92 * scale)
  addBeam(bk, p0, p1, barrelR, barrelCol)
  F.cyl(bk, -cl * 0.42, 0, 0.66 * scale, barrelR * 0.75, 0.24 * scale, 6, barrelCol)
  addCannonballPyramid(bk, F.X(-cl * 0.4, cw * 2.2), y, F.Z(-cl * 0.4, cw * 2.2), rot, Math.max(0.11, barrelR * 0.7))
}

/** Белые кружевные (или чёрные траурные) занавески на одном оконном проёме */
function addWindowCurtains(
  bk: BucketLike,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  nx: number,
  nz: number,
  yBot: number,
  yTop: number,
  col: string,
  trimCol: string,
  lacy: boolean
): void {
  const dx = bx - ax, dz = bz - az, w = Math.hypot(dx, dz)
  if (w < 0.35) return
  const ux = dx / w, uz = dz / w
  const off = 0.14
  const P = (t: number, y: number, out = off): V3 => [ax + ux * (t * w) + nx * out, y, az + uz * (t * w) + nz * out]
  // Верхний перетянутый ламбрекен и две боковые портьеры
  bk.quad(P(0, yTop - 0.28), P(1, yTop - 0.28), P(1, yTop + 0.04), P(0, yTop + 0.04), col, 1.04)
  bk.quad(P(0, yTop - 0.31, off + 0.02), P(1, yTop - 0.31, off + 0.02), P(1, yTop - 0.25, off + 0.02), P(0, yTop - 0.25, off + 0.02), trimCol, 1)
  const cw = Math.min(0.32, w * 0.28) / w
  const midY = (yBot + yTop) * 0.52
  for (const [t0, t1, sgn] of [[0, cw, 1], [1 - cw, 1, -1]] as const) {
    const pinch = sgn * cw * 0.35
    bk.quad(P(t0, midY), P(t1, midY), P(t1, yTop), P(t0, yTop), col, 1)
    bk.quad(P(t0 + pinch * 0.3, yBot), P(t1 + pinch * 0.3, yBot), P(t1, midY), P(t0, midY), col, 0.94)
    if (lacy) {
      // Тонкие ажурные перемычки и светлая кайма для кружева
      bk.quad(P(t0 + (sgn > 0 ? cw * 0.72 : 0), yBot, off + 0.02), P(t0 + (sgn > 0 ? cw : cw * 0.28), yBot, off + 0.02), P(t0 + (sgn > 0 ? cw : cw * 0.28), yTop, off + 0.02), P(t0 + (sgn > 0 ? cw * 0.72 : 0), yTop, off + 0.02), trimCol, 1.05)
    } else {
      bk.quad(P(t0, yBot + 0.08, off + 0.02), P(t1, yBot + 0.08, off + 0.02), P(t1, yBot + 0.14, off + 0.02), P(t0, yBot + 0.14, off + 0.02), trimCol, 1)
    }
  }
}

/** Отрисовка цепей с разбитыми кандалами на пролёте ворот */
function addGateShackles(bk: BucketLike, cx: number, cz: number, y: number, ux: number, uz: number, nx: number, nz: number, span: number, hArch: number): void {
  for (const side of [-1, 1]) {
    const px = cx + ux * side * span, pz = cz + uz * side * span
    for (const f of [-1, 1]) {
      const fx = px + nx * f * 0.95, fz = pz + nz * f * 0.95
      // Повешенная цепь и раскрытые кандальные кольца на пилоне
      addBeam(bk, [fx, y + 3.6, fz], [fx, y + 2.1, fz], 0.07, IRON)
      bk.cyl(fx, y + 1.85, fz, 0.24, 0.14, 8, IRON, 0.24, false)
      bk.cyl(fx - ux * side * 0.26, y + 1.72, fz - uz * side * 0.26, 0.2, 0.12, 7, '#4c4c52', 0.2, false)
    }
  }
  // Гирлянда цепи над аркой с тремя свисающими обручами кандалов
  for (const f of [-1, 1]) {
    const aL: V3 = [cx - ux * (span * 0.75) + nx * f * 1.15, y + hArch + 0.6, cz - uz * (span * 0.75) + nz * f * 1.15]
    const aM: V3 = [cx + nx * f * 1.2, y + hArch - 0.15, cz + nz * f * 1.2]
    const aR: V3 = [cx + ux * (span * 0.75) + nx * f * 1.15, y + hArch + 0.6, cz + uz * (span * 0.75) + nz * f * 1.15]
    addBeam(bk, aL, aM, 0.07, IRON)
    addBeam(bk, aM, aR, 0.07, IRON)
    for (const u of [-0.9, 0, 0.9]) {
      const kx = cx + ux * u + nx * f * 1.2, kz = cz + uz * u + nz * f * 1.2
      addBeam(bk, [kx, y + hArch + 0.1, kz], [kx, y + hArch - 0.75, kz], 0.05, IRON)
      bk.cyl(kx, y + hArch - 0.95, kz, 0.22, 0.12, 8, '#3f3e44', 0.22, false)
    }
  }
}

/** Прибрежная пиратская лодка / гребная галера / бриг */
function addPirateVessel(
  solid: BucketLike,
  glow: BucketLike,
  x: number,
  y: number,
  z: number,
  rot: number,
  len: number,
  kind: 'boat' | 'galley' | 'brig',
  flagCol: string,
  sailCol: string,
  oarsDark = false
): void {
  const F = makeFrame(x, y, z, rot)
  if (kind === 'boat' || kind === 'galley') {
    const wd = kind === 'galley' ? len * 0.22 : len * 0.3
    const hc = oarsDark ? '#231912' : '#4a311c'
    F.box(solid, 0, 0, 0, len * 0.7, 0.72, wd, hc)
    F.box(solid, 0, 0, 0.72, len * 0.66, 0.1, wd * 0.85, '#6a4a2d')
    F.cyl(solid, len * 0.4, 0, 0.04, wd * 0.5, 0.85, 3, hc, wd * 0.08, true, 0)
    F.cyl(solid, -len * 0.38, 0, 0.04, wd * 0.45, 0.78, 3, hc, wd * 0.18, true, Math.PI)
    const benches = kind === 'galley' ? 5 : 3
    for (const benchesIdx of Array.from({ length: benches }, (_, k) => k)) {
      const u = -len * 0.26 + (benchesIdx / Math.max(1, benches - 1)) * len * 0.52
      F.box(solid, u, 0, 0.82, 0.36, 0.1, wd * 0.84, TIMBER_LIGHT)
      if (kind === 'galley') {
        const oarCol = oarsDark ? '#181412' : '#7a5c3a'
        for (const sd of [-1, 1]) {
          const tip = F.P(u - 0.5, sd * (wd * 0.5 + 2.2), -0.05)
          addBeam(solid, F.P(u, sd * wd * 0.35, 0.9), tip, 0.05, oarCol)
          solid.box(tip[0], tip[1], tip[2], 0.45, 0.08, 0.18, oarCol, rot - sd * 0.22)
        }
      }
    }
    if (kind === 'galley') {
      F.box(solid, 0.4, 0, 0.8, 0.24, len * 0.56, 0.24, TIMBER)
      F.box(solid, 0.55, 0, len * 0.45, 0.14, len * 0.32, wd * 1.45, sailCol)
      F.box(solid, 0.5, 0, len * 0.6 + 0.5, 1.3, 0.6, 0.05, flagCol)
    }
    return
  }

  // Двухмачтовый пиратский бриг
  const wd = len * 0.25
  const hc = '#2b1c12'
  F.box(solid, 0, 0, -0.5, len * 0.76, 2.3, wd, hc)
  F.box(solid, len * 0.42, 0, -0.2, len * 0.24, 2.1, wd * 0.55, hc)
  F.box(solid, -len * 0.36, 0, 1.8, len * 0.26, 1.6, wd * 0.95, '#3b2819')
  F.box(solid, 0, 0, 1.8, len * 0.76, 0.2, wd * 1.03, '#b8944a')
  // Бушприт
  addBeam(solid, F.P(len * 0.44, 0, 1.7), F.P(len * 0.74, 0, 3.0), 0.18, TIMBER)
  // Пушечные порты по бортам
  for (let k = -2; k <= 2; k++) {
    for (const sd of [-1, 1]) F.box(solid, k * len * 0.12, sd * (wd / 2 + 0.04), 0.7, 0.85, 0.6, 0.1, '#120e0b')
  }
  // Кормовые фонари
  F.box(glow, -len * 0.5, 0, 2.6, 0.16, 0.65, 1.1, '#ffffff')
  for (const m of [-0.2, 0.22]) {
    const mu = m * len
    const mh = m > 0 ? len * 0.58 : len * 0.66
    F.box(solid, mu, 0, 1.9, 0.42, mh, 0.42, TIMBER)
    // Реи и паруса с трофейными заплатами
    for (const yv of [0.35, 0.72]) {
      const sw = wd * (1.75 - yv * 0.6)
      F.box(solid, mu + 0.18, 0, 1.9 + mh * yv, 0.16, 0.18, sw * 1.08, TIMBER)
      F.box(solid, mu + 0.28, 0, 1.9 + mh * (yv - 0.17), 0.1, mh * 0.3, sw, sailCol)
      F.box(solid, mu + 0.34, sw * 0.18, 1.9 + mh * (yv - 0.14), 0.08, mh * 0.11, sw * 0.28, flagCol)
    }
    if (m < 0) F.box(solid, mu - 0.9, 0, 1.9 + mh - 0.4, 1.8, 1.0, 0.06, '#171418')
    else F.box(solid, mu - 0.7, 0, 1.9 + mh - 0.3, 1.4, 0.75, 0.06, flagCol)
  }
}

/**
 * Поиск ближайшего уреза воды и пологой точки берега рядом с (sx, sz).
 * Возвращает точку берега на суше (shore), направление к воде (dir) и точку в воде (wet).
 */
function findCoastNear(
  ctx: CityCustomCtx,
  sx: number,
  sz: number,
  maxR = 40
): { shore: P2; wet: P2; rotToSea: number } | null {
  let best: { d: number; wx: number; wz: number; a: number } | null = null
  for (let d = 3; d <= maxR; d += 3) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2
      const x = sx + Math.cos(a) * d, z = sz + Math.sin(a) * d
      if (ctx.heightAt(x, z) < -0.75) {
        best = { d, wx: x, wz: z, a }
        break
      }
    }
    if (best) break
  }
  if (!best) return null
  const ux = Math.cos(best.a), uz = Math.sin(best.a)
  let landD = 0
  for (let t = best.d; t >= 0; t -= 1.2) {
    const px = sx + ux * t, pz = sz + uz * t
    if (ctx.heightAt(px, pz) > 0.12 && ctx.gridAt(px, pz) <= 0) {
      landD = t
      break
    }
  }
  return {
    shore: [sx + ux * landD, sz + uz * landD],
    wet: [best.wx, best.wz],
    rotToSea: best.a,
  }
}

/** Оценка размеров особых построек для расчистки площадки в city3d.ts */
export function customMonSize(name: string, N: number, style: string): [number, number] | null {
  if (style !== 'pirt') return null
  const n = name.toLowerCase()
  const ts = townScaleOf(N)
  if (/корабл.*(братств|ортерелл|зал)/.test(n)) {
    return [Math.min(54, Math.round(28 / ts)), Math.min(24, Math.round(12 / ts))]
  }
  if (/дом судьи берега/.test(n)) return [34, 20]
  if (/гавань ч[ёе]рных в[ёе]сел/.test(n)) return [26, 14]
  if (/пустой сундук/.test(n)) return [28, 18]
  if (/дом морганти/.test(n)) return [28, 18]
  if (/рынок добычи|склады.*добыч|склады берега/.test(n)) return [30, 14]
  if (/крепост.*серини/.test(n)) return [Math.min(46, Math.round(28 / ts)), Math.min(36, Math.round(21 / ts))]
  if (/крепост.*братств.*цепи/.test(n)) return [Math.min(44, Math.round(26 / ts)), Math.min(34, Math.round(20 / ts))]
  if (/дом ферраро/.test(n)) return [26, 16]
  if (/орочья литейная/.test(n)) return [36, 26]
  if (/дом вдов/.test(n)) return [28, 18]
  if (/жемчужн.*причал/.test(n)) return [26, 14]
  if (/отмель поединков/.test(n)) return [26, 18]
  if (/скала отлива/.test(n)) return [24, 18]
  if (/причал чаек/.test(n)) return [22, 14]
  if (/пустая звонница/.test(n)) return [14, 14]
  return null
}

/** 3D-геометрия особых пиратских ориентиров и построек */
export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  const n = m.name.toLowerCase()
  const ch = ctx.chunkAt(m.x, m.z)
  const F = makeFrame(m.x, m.y, m.z, m.rot)
  const L = m.L, W = m.W, L2 = L / 2, W2 = W / 2
  const roofCol = ctx.st.roof[0] ?? '#9e543a'

  // 1) Новико: Дом Судьи Берега (с доской для споров перед крыльцом и столбом Кодекса)
  if (/дом судьи берега/.test(n)) {
    const h = 7.6, bh = L * 0.72, bd = W * 0.56
    F.box(ch.solid, 0, -W * 0.14, -1.6, bh + 1.4, 2.2, bd + 1.4, STONE_DARK)
    F.box(ch.solid, 0, -W * 0.14, 0.6, bh, h, bd, STONE_PALE)
    F.box(ch.solid, 0, -W * 0.14, 0.6 + h, bh + 0.5, 0.35, bd + 0.5, TIMBER)
    addGable(ch, F, 0, -W * 0.14, 0.95 + h, bh + 0.8, bd + 0.8, 3.2, roofCol, STONE_PALE)
    // Угловые смолёные стойки и ставни
    for (const su of [-1, 1]) {
      for (const sv of [-1, 1]) F.box(ch.solid, su * (bh / 2 - 0.15), -W * 0.14 + sv * (bd / 2 - 0.15), 0.6, 0.45, h, 0.45, TIMBER)
      for (const lv of [1.8, 5.2]) {
        ch.glow.box(F.X(su * bh * 0.28, -W * 0.14 + bd / 2 + 0.06), m.y + lv, F.Z(su * bh * 0.28, -W * 0.14 + bd / 2 + 0.06), 1.0, 1.5, 0.1, '#ffffff', m.rot)
        F.box(ch.solid, su * bh * 0.28 - 0.72, -W * 0.14 + bd / 2 + 0.08, lv, 0.36, 1.5, 0.08, ctx.st.shutter[0])
        F.box(ch.solid, su * bh * 0.28 + 0.72, -W * 0.14 + bd / 2 + 0.08, lv, 0.36, 1.5, 0.08, ctx.st.shutter[0])
      }
    }
    // Фронтон со скрещёнными чёрными вёслами
    addBeam(ch.solid, F.P(-1.8, -W * 0.14 + bd / 2 + 0.15, 5.5), F.P(1.8, -W * 0.14 + bd / 2 + 0.15, 7.6), 0.09, '#171414')
    addBeam(ch.solid, F.P(1.8, -W * 0.14 + bd / 2 + 0.15, 5.5), F.P(-1.8, -W * 0.14 + bd / 2 + 0.15, 7.6), 0.09, '#171414')
    F.box(ch.solid, 1.65, -W * 0.14 + bd / 2 + 0.18, 7.3, 0.48, 0.26, 0.06, '#171414', 0.45)
    F.box(ch.solid, -1.65, -W * 0.14 + bd / 2 + 0.18, 7.3, 0.48, 0.26, 0.06, '#171414', -0.45)
    // Крыльцо-портик спереди (+v)
    const pv = -W * 0.14 + bd / 2 + 1.4
    F.box(ch.solid, 0, pv, -0.3, bh * 0.46, 0.9, 3.0, STONE_DARK)
    for (const cu of [-bh * 0.18, -bh * 0.06, bh * 0.06, bh * 0.18]) {
      F.cyl(ch.solid, cu, pv + 1.15, 0.6, 0.28, 3.9, 8, STONE_PALE)
    }
    F.box(ch.solid, 0, pv, 4.5, bh * 0.48, 0.35, 3.0, TIMBER)
    addGable(ch, F, 0, pv, 4.85, bh * 0.48, 3.0, 1.5, roofCol, STONE_PALE, true)
    ch.glow.box(F.X(0, -W * 0.14 + bd / 2 + 0.06), m.y + 0.6, F.Z(0, -W * 0.14 + bd / 2 + 0.06), 1.8, 2.7, 0.12, '#ffffff', m.rot)
    // Доска перед крыльцом для споров (поднятая широкая доска на козлах + щит-доска)
    const dv = pv + 3.8
    F.box(ch.solid, -1.6, dv, 0.65, 6.2, 0.18, 1.3, TIMBER_LIGHT)
    for (const du of [-4.2, -1.6, 1.0]) F.box(ch.solid, du, dv, -0.2, 0.25, 0.9, 1.45, TIMBER)
    // Щит-доска переходов клочков рядом с доской споров
    F.box(ch.solid, -4.8, dv - 1.2, 0, 0.2, 2.8, 0.2, TIMBER)
    F.box(ch.solid, -3.2, dv - 1.2, 0, 0.2, 2.8, 0.2, TIMBER)
    F.box(ch.solid, -4.0, dv - 1.2, 1.2, 1.8, 1.4, 0.14, '#5a3d24')
    F.box(ch.solid, -4.0, dv - 1.11, 1.4, 1.3, 0.9, 0.06, '#e8dcc0')
    // Столб Кодекса справа от крыльца с книгой в промасленной коже и фонарём
    const kx = F.X(bh * 0.32, dv - 0.5), kz = F.Z(bh * 0.32, dv - 0.5)
    F.cyl(ch.solid, bh * 0.32, dv - 0.5, -0.2, 0.62, 1.1, 8, STONE_DARK)
    F.cyl(ch.solid, bh * 0.32, dv - 0.5, 0.9, 0.3, 3.6, 8, STONE_PALE)
    F.box(ch.solid, bh * 0.32, dv - 0.5, 4.5, 1.1, 0.22, 1.1, TIMBER)
    ch.glow.box(kx, m.y + 4.72, kz, 0.45, 0.55, 0.45, '#ffffff', m.rot)
    F.box(ch.solid, bh * 0.32, dv - 0.5, 5.27, 0.7, 0.25, 0.7, IRON)
    // Пюпитр с Кодексом у подножия столба
    F.box(ch.solid, bh * 0.32, dv + 0.6, 0.75, 0.95, 0.18, 0.7, TIMBER_LIGHT)
    F.box(ch.solid, bh * 0.32, dv + 0.6, 0.93, 0.72, 0.16, 0.5, '#3b2517')
    ctx.glows.push(kx, m.y + 5.0, kz)
    ctx.fillLine([F.P2(-4.8, dv), F.P2(bh * 0.35, dv)], 2.6, m.i + 1)
    return m.y + h + 4.6
  }

  // 2) Вериния: Таверна «Пустой сундук» (бочки, парусный навес, открытый пустой сундук)
  if (/пустой сундук/.test(n)) {
    const h = 6.2, bh = L * 0.84, bd = W * 0.56
    F.box(ch.solid, 0, -W * 0.14, -1.2, bh + 0.8, 1.7, bd + 0.8, STONE_DARK)
    F.box(ch.solid, 0, -W * 0.14, 0.5, bh, h, bd, '#e6ddca')
    for (let u = -bh * 0.45; u <= bh * 0.45; u += bh * 0.3) {
      F.box(ch.solid, u, -W * 0.14 + bd / 2 + 0.03, 0.5, 0.26, h, 0.08, TIMBER)
    }
    F.box(ch.solid, 0, -W * 0.14, 3.6, bh + 0.15, 0.22, bd + 0.15, TIMBER)
    addGable(ch, F, 0, -W * 0.14, 0.5 + h, bh + 0.8, bd + 0.8, 3.0, '#8e382e', '#e6ddca')
    for (const su of [-bh * 0.28, 0, bh * 0.28]) {
      ch.glow.box(F.X(su, -W * 0.14 + bd / 2 + 0.06), m.y + 4.3, F.Z(su, -W * 0.14 + bd / 2 + 0.06), 0.95, 1.25, 0.1, '#ffffff', m.rot)
      if (su !== 0) ch.glow.box(F.X(su, -W * 0.14 + bd / 2 + 0.06), m.y + 1.5, F.Z(su, -W * 0.14 + bd / 2 + 0.06), 0.95, 1.25, 0.1, '#ffffff', m.rot)
    }
    // Парусный навес вдоль фасада
    const av = -W * 0.14 + bd / 2 + 2.1
    addSailAwning(ch.solid, F.X(0, av), m.y, F.Z(0, av), bh * 0.9, 3.8, 3.2, m.rot, SAIL_PALE, '#9e3c2e')
    // Пирамиды бочек и столы под навесом
    for (let k = -2; k <= 2; k++) {
      if (k === 0) continue
      const bx = F.X(k * (bh * 0.17), av + 0.4), bz = F.Z(k * (bh * 0.17), av + 0.4)
      addBarrel(ch.solid, bx, m.y, bz, 0.4, 0.95)
      if (Math.abs(k) === 2) addBarrel(ch.solid, bx + 0.55, m.y, bz, 0.38, 0.9)
      if (k === -2) addBarrel(ch.solid, bx + 0.25, m.y + 0.92, bz, 0.36, 0.85)
    }
    // Открытый пустой сундук на тумбе и вывеска
    const cx = F.X(0, av + 1.3), cz = F.Z(0, av + 1.3)
    F.box(ch.solid, 0, av + 1.3, 0, 1.5, 0.45, 1.1, STONE_DARK)
    F.box(ch.solid, 0, av + 1.3, 0.45, 1.25, 0.65, 0.82, '#4a301a')
    F.box(ch.solid, 0, av + 1.3, 1.05, 1.28, 0.16, 0.84, IRON)
    F.box(ch.solid, 0, av + 0.95, 1.15, 1.25, 0.65, 0.16, '#5c3c22') // откинутая крышка
    F.box(ch.solid, bh * 0.42, av + 1.6, 0, 0.16, 4.0, 0.16, TIMBER)
    F.box(ch.solid, bh * 0.42 + 0.55, av + 1.6, 3.7, 1.2, 0.1, 0.1, TIMBER)
    F.box(ch.solid, bh * 0.42 + 0.6, av + 1.6, 2.85, 0.85, 0.7, 0.08, '#c89b38')
    ch.glow.box(cx, m.y + 2.8, cz, 0.28, 0.38, 0.28, '#ffffff', m.rot)
    ctx.glows.push(cx, m.y + 3.0, cz)
    ctx.fillLine([F.P2(-bh * 0.45, av + 0.5), F.P2(bh * 0.45, av + 0.5)], 3.8, m.i + 1)
    return m.y + h + 3.6
  }

  // 3) Вериния: Дом Морганти (белые кружевные занавески на всех окнах и портике!)
  if (/морганти/.test(n)) {
    const h = 7.4, bh = L * 0.82, bd = W * 0.62
    F.box(ch.solid, 0, -W * 0.1, -1.2, bh + 1.0, 1.8, bd + 1.0, STONE_DARK)
    F.box(ch.solid, 0, -W * 0.1, 0.6, bh, h, bd, '#f3efe6')
    F.box(ch.solid, 0, -W * 0.1, 0.6 + h, bh + 0.6, 0.35, bd + 0.6, STONE_PALE)
    addGable(ch, F, 0, -W * 0.1, 0.95 + h, bh + 0.9, bd + 0.9, 3.0, '#9e543a', '#f3efe6')
    // Портик с колоннами спереди (+v)
    const pv = -W * 0.1 + bd / 2 + 1.3
    F.box(ch.solid, 0, pv, -0.3, bh * 0.64, 0.9, 2.6, STONE_DARK)
    const cols = 4
    for (let i = 0; i < cols; i++) {
      const u = -bh * 0.27 + (i / (cols - 1)) * bh * 0.54
      F.cyl(ch.solid, u, pv + 1.0, 0.6, 0.26, 4.0, 8, '#f5f1e6')
      if (i < cols - 1) {
        const u2 = -bh * 0.27 + ((i + 1) / (cols - 1)) * bh * 0.54
        // Белые кружевные занавески в пролётах портика
        addWindowCurtains(
          ch.solid,
          F.X(u + 0.2, pv + 1.0), F.Z(u + 0.2, pv + 1.0),
          F.X(u2 - 0.2, pv + 1.0), F.Z(u2 - 0.2, pv + 1.0),
          -Math.sin(m.rot), Math.cos(m.rot),
          m.y + 1.2, m.y + 4.4,
          '#fcfaf4', '#ffffff', true
        )
      }
    }
    F.box(ch.solid, 0, pv, 4.6, bh * 0.68, 0.3, 2.8, '#e8e0d0')
    // Окна 2-го этажа и боковых стен с белыми кружевными занавесками
    const nWin = Math.max(3, Math.floor(bh / 4.2))
    for (let i = 0; i < nWin; i++) {
      const u = -bh * 0.36 + (i / Math.max(1, nWin - 1)) * bh * 0.72
      const fz = -W * 0.1 + bd / 2
      ch.glow.box(F.X(u, fz + 0.06), m.y + 5.2, F.Z(u, fz + 0.06), 1.15, 1.65, 0.1, '#ffffff', m.rot)
      addWindowCurtains(
        ch.solid,
        F.X(u - 0.62, fz), F.Z(u - 0.62, fz),
        F.X(u + 0.62, fz), F.Z(u + 0.62, fz),
        -Math.sin(m.rot), Math.cos(m.rot),
        m.y + 5.05, m.y + 6.95,
        '#fdfbf5', '#ffffff', true
      )
    }
    // Алые флаги клана Морганти
    for (const su of [-bh * 0.42, bh * 0.42]) {
      F.box(ch.solid, su, -W * 0.1 + bd / 2 + 0.2, 4.2, 0.1, 4.2, 0.1, TIMBER)
      F.box(ch.solid, su + 0.55, -W * 0.1 + bd / 2 + 0.2, 7.6, 1.1, 0.75, 0.06, '#b5342a')
    }
    return m.y + h + 4.2
  }

  // 4) Вериния / Новико: Прибрежные склады / Рынок добычи
  if (/рынок добычи|склады.*добыч|склады берега/.test(n)) {
    const h = 5.2, bh = L * 0.88, bd = W * 0.68
    F.box(ch.solid, 0, 0, -1.2, bh + 0.6, 1.5, bd + 0.6, STONE_DARK)
    F.box(ch.solid, 0, 0, 0.3, bh, h, bd, STONE_PALE)
    addGable(ch, F, 0, 0, 0.3 + h, bh + 0.6, bd + 0.6, 2.8, '#6e4830', STONE_PALE)
    const nDoors = Math.max(2, Math.floor(bh / 7))
    for (let i = 0; i < nDoors; i++) {
      const u = -bh * 0.34 + (i / Math.max(1, nDoors - 1)) * bh * 0.68
      F.box(ch.solid, u, bd / 2 + 0.05, 0.3, 2.8, 3.4, 0.15, TIMBER)
      addSailAwning(ch.solid, F.X(u, bd / 2 + 1.5), m.y, F.Z(u, bd / 2 + 1.5), 4.2, 2.8, 3.0, m.rot, SAIL_AGED, '#3c5f78')
      addBarrel(ch.solid, F.X(u + 1.6, bd / 2 + 1.4), m.y, F.Z(u + 1.6, bd / 2 + 1.4))
      F.box(ch.solid, u - 1.5, bd / 2 + 1.4, 0.3, 1.1, 0.9, 1.1, '#85623d')
    }
    return m.y + h + 3.2
  }

  // 5) Новико: Гавань Чёрных Вёсел / Санаре: Причал Чаек / Луката: Жемчужные причалы
  if (/гавань ч[ёе]рных в[ёе]сел|причал чаек|жемчужн.*причал/.test(n)) {
    const isPearls = /жемчужн/.test(n)
    const isOars = /ч[ёе]рных/.test(n)
    const h = 4.6, bh = L * 0.78, bd = W * 0.56
    F.box(ch.solid, 0, -W * 0.1, -1.0, bh + 0.5, 1.3, bd + 0.5, STONE_DARK)
    F.box(ch.solid, 0, -W * 0.1, 0.3, bh, h, bd, STONE_PALE)
    addGable(ch, F, 0, -W * 0.1, 0.3 + h, bh + 0.6, bd + 0.6, 2.2, isPearls ? '#3a4a58' : '#6e4830', STONE_PALE)
    const av = -W * 0.1 + bd / 2 + 1.9
    addSailAwning(
      ch.solid, F.X(0, av), m.y, F.Z(0, av),
      bh * 0.92, 3.4, 3.1, m.rot,
      isPearls ? '#ece8f0' : SAIL_AGED,
      isPearls ? '#1c1522' : isOars ? '#18181d' : '#4c889e'
    )
    if (isOars) {
      // Стойки с длинными чёрными вёслами у арсенала
      for (let i = -3; i <= 3; i++) {
        addBeam(ch.solid, F.P(i * 1.1, av - 0.6, 0), F.P(i * 1.1 + 0.3, av - 1.2, 3.2), 0.06, '#151418')
        F.box(ch.solid, i * 1.1 + 0.3, av - 1.2, 2.75, 0.24, 0.65, 0.07, '#151418')
      }
      addBarrel(ch.solid, F.X(-bh * 0.3, av + 0.6), m.y, F.Z(-bh * 0.3, av + 0.6), 0.42, 0.95, '#2b2017')
    } else if (isPearls) {
      // Столы с перламутровыми раковинами и жемчугом, траурные полотнища
      for (const u of [-bh * 0.22, 0, bh * 0.22]) {
        F.box(ch.solid, u, av, 0.3, 2.2, 0.85, 1.0, TIMBER_LIGHT)
        F.cyl(ch.solid, u - 0.4, av, 1.15, 0.3, 0.18, 7, '#f7f5f0', 0.15)
        F.cyl(ch.solid, u + 0.4, av, 1.15, 0.25, 0.25, 7, '#ffffff', 0.25)
      }
      ch.glow.box(F.X(0, av + 1.5), m.y + 2.6, F.Z(0, av + 1.5), 0.35, 0.45, 0.35, '#ffffff', m.rot)
      ctx.glows.push(F.X(0, av + 1.5), m.y + 2.8, F.Z(0, av + 1.5))
    } else {
      // Причал Чаек: ящики с двойным дном и сети
      for (const u of [-bh * 0.25, bh * 0.2]) F.box(ch.solid, u, av + 0.5, 0.2, 1.4, 0.85, 0.9, '#7a5936')
      F.box(ch.solid, 0, av + 0.6, 0.2, 2.6, 0.35, 1.4, '#8a7e5c')
    }
    return m.y + h + 2.6
  }

  // 6) Сериния: Крепость на скале с тремя разнокалиберными пушками и парусами-трофеями на стенах
  if (/крепост.*серини/.test(n) || (citySlug(ctx) === 'seriniya' && m.kind === 'castle')) {
    const rH = 3.2, wh = 6.2, cw = L * 0.86, cd = W * 0.86, cw2 = cw / 2, cd2 = cd / 2
    // Скальный утёс под крепостью
    F.cyl(ch.solid, 0, 0, -4.0, Math.max(L2, W2) * 1.1, rH + 4.0, 7, STONE_DARK, Math.max(L2, W2) * 0.95)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.4
      F.cyl(ch.solid, Math.cos(a) * L2 * 0.72, Math.sin(a) * W2 * 0.72, -3.0, 3.2, rH + 2.2, 5, '#645e52', 1.2)
    }
    // Стены и 4 угловых бастиона
    for (const sd of [-1, 1]) {
      F.box(ch.solid, 0, sd * cd2, rH - 0.5, cw, wh + 0.5, 1.7, STONE_PALE)
      F.box(ch.solid, sd * cw2, 0, rH - 0.5, 1.7, wh + 0.5, cd, STONE_PALE)
    }
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      F.cyl(ch.solid, su * cw2, sv * cd2, rH - 1.0, 2.9, wh + 2.0, 8, STONE_PALE)
    }
    // Донжон в центре крепости + флаг клана Ферраро
    F.box(ch.solid, 0, -cd * 0.1, rH, cw * 0.38, wh * 1.8, cd * 0.38, STONE_PALE)
    addGable(ch, F, 0, -cd * 0.1, rH + wh * 1.8, cw * 0.4, cd * 0.4, 2.4, '#2d5278', STONE_PALE)
    F.box(ch.solid, 0, -cd * 0.1, rH + wh * 1.8 + 2.2, 0.15, 4.2, 0.15, TIMBER)
    F.box(ch.solid, 1.0, -cd * 0.1, rH + wh * 1.8 + 5.2, 2.0, 1.15, 0.06, '#2d5278')
    F.box(ch.solid, 1.0, -cd * 0.1, rH + wh * 1.8 + 5.2, 0.7, 0.65, 0.09, '#e0b040')
    // Три разнокалиберные пушки на трёх бастионах!
    // 1) Большая осадная бронзовая бомбарда на переднем правом бастионе
    addCannon(ch.solid, F.X(cw2, cd2), m.y + rH + wh + 1.0, F.Z(cw2, cd2), m.rot + 0.4, 1.25, 3.2, 0.34, '#7d612a')
    // 2) Длинная чугунная кулеврина на переднем левом бастионе
    addCannon(ch.solid, F.X(-cw2, cd2), m.y + rH + wh + 1.0, F.Z(-cw2, cd2), m.rot + 1.1, 1.0, 3.6, 0.18, '#28282d')
    // 3) Короткая толстая мортира-карронада на заднем бастионе
    addCannon(ch.solid, F.X(cw2, -cd2), m.y + rH + wh + 1.0, F.Z(cw2, -cd2), m.rot - 0.8, 0.9, 1.75, 0.38, '#3b3733')
    // Разноцветные паруса-трофеи, растянутые прямо по крепостным стенам
    const trophCols = ['#2d5278', '#d4a63e', '#b5342a', SAIL_PALE]
    for (let k = 0; k < 4; k++) {
      const u = -cw * 0.28 + k * cw * 0.18
      F.box(ch.solid, u, cd2 + 0.95, rH + 1.2, 2.8, 3.4, 0.1, trophCols[k % trophCols.length])
      F.box(ch.solid, u + 0.4, cd2 + 0.98, rH + 2.4, 0.9, 1.1, 0.1, SAIL_PALE)
    }
    F.box(ch.solid, 0, cd2 + 0.1, rH, 3.4, 3.6, 1.9, TIMBER) // ворота
    return m.y + rH + wh * 1.8 + 6.5
  }

  // 7) Ортерелла: Огромный старый корабль на берегу вместо зала собраний (с палубой, мачтами, скамьями и addClimb)
  if (/корабл.*(братств|ортерелл|зал)/.test(n)) {
    const len = Math.max(L, 26), wd = Math.max(W * 0.9, 10.5)
    const hullH = 3.2, deckY = m.y + hullH, poopY = deckY + 1.55
    // Деревянные кильблоки/подпорки под остовом на суше
    for (const u of [-len * 0.3, -len * 0.1, len * 0.1, len * 0.3]) {
      F.box(ch.solid, u, 0, -0.6, 1.3, 1.5, wd * 0.85, TIMBER)
    }
    // Корпус вытащенного на сушу корабля (бортa по бокам, проходная палуба сверху)
    F.box(ch.solid, 0, 0, 0.2, len * 0.76, hullH - 0.2, wd, '#362417')
    F.box(ch.solid, 0, 0, hullH - 0.15, len * 0.74, 0.22, wd * 0.94, '#704f32') // настил главной палубы
    // Нос (бак) и бушприт
    F.cyl(ch.solid, len * 0.42, 0, 0.4, wd * 0.52, 3.3, 3, '#362417', wd * 0.08, true, 0)
    addBeam(ch.solid, F.P(len * 0.44, 0, hullH + 0.2), F.P(len * 0.7, 0, hullH + 2.1), 0.2, TIMBER)
    // Кормовой ют (возвышение с трибуной)
    F.box(ch.solid, -len * 0.33, 0, hullH, len * 0.22, 1.55, wd * 0.96, '#48301e')
    F.box(ch.solid, -len * 0.33, 0, hullH + 1.55, len * 0.22, 0.85, wd * 0.96, TIMBER)
    ch.glow.box(F.X(-len * 0.45, 0), m.y + hullH + 1.1, F.Z(-len * 0.45, 0), 0.18, 0.75, 1.8, '#ffffff', m.rot)
    // Фальшборта (с вырезом под входной трап на +v стороне!)
    F.box(ch.solid, 0, -wd * 0.47, hullH, len * 0.74, 0.95, 0.32, TIMBER)
    F.box(ch.solid, -len * 0.2, wd * 0.47, hullH, len * 0.34, 0.95, 0.32, TIMBER)
    F.box(ch.solid, len * 0.24, wd * 0.47, hullH, len * 0.26, 0.95, 0.32, TIMBER)
    // Скамьи для голосования вдоль палубы
    for (let u = -len * 0.15; u <= len * 0.25; u += 2.2) {
      for (const sd of [-wd * 0.26, wd * 0.26]) {
        F.box(ch.solid, u, sd, hullH + 0.08, 1.3, 0.48, 0.62, '#8b6640')
      }
    }
    // Трибуна капитана на юте с разорванной цепью
    F.box(ch.solid, -len * 0.25, 0, hullH + 1.6, 1.2, 1.0, 1.8, TIMBER)
    F.cyl(ch.solid, -len * 0.24, 0.6, hullH + 2.6, 0.2, 0.12, 8, IRON, 0.2, false)
    F.cyl(ch.solid, -len * 0.24, -0.6, hullH + 2.6, 0.2, 0.12, 8, IRON, 0.2, false)
    // Три мачты со старыми парусами и флагом Братства Цепи
    for (const [mu, mh, hasSail] of [[-len * 0.24, 10.5, false], [0, 13.5, true], [len * 0.24, 11.0, true]] as [number, number, boolean][]) {
      F.box(ch.solid, mu, 0, hullH, 0.44, mh, 0.44, TIMBER)
      F.box(ch.solid, mu + 0.2, 0, hullH + mh * 0.62, 0.18, 0.18, wd * 1.1, TIMBER)
      if (hasSail) {
        F.box(ch.solid, mu + 0.3, 0, hullH + mh * 0.38, 0.12, mh * 0.26, wd * 0.95, SAIL_AGED)
      }
      if (mu === 0) F.box(ch.solid, mu - 1.1, 0, hullH + mh - 0.5, 2.2, 1.2, 0.06, '#201410')
    }
    // Сходни-трап с земли на палубу (+v сторона) и проходимость через addClimb!
    const rampStart = F.P(0.3, wd * 0.47 + 4.8, 0)
    const rampEnd = F.P(0.3, wd * 0.45, hullH + 0.08)
    addBeam(ch.solid, [rampStart[0], m.y, rampStart[2]], [rampEnd[0], deckY - 0.12, rampEnd[2]], 0.15, TIMBER_LIGHT)
    const steps = 6
    for (let s = 0; s < steps; s++) {
      const f = (s + 0.5) / steps
      const sx = rampStart[0] + (rampEnd[0] - rampStart[0]) * f
      const sz = rampStart[2] + (rampEnd[2] - rampStart[2]) * f
      const sy = m.y + hullH * f
      ch.solid.box(sx, sy - 0.1, sz, 2.2, 0.18, 0.95, TIMBER_LIGHT, m.rot)
    }
    ctx.addClimb(rampStart[0], rampStart[2], rampEnd[0], rampEnd[2], 2.2, m.y, deckY)
    const deckA = F.P(-len * 0.22, 0, 0), deckB = F.P(len * 0.36, 0, 0)
    ctx.addClimb(deckA[0], deckA[2], deckB[0], deckB[2], wd * 0.72, deckY, deckY)
    // Лестница на ют
    const pStairA = F.P(-len * 0.18, 0, 0), pStairB = F.P(-len * 0.24, 0, 0)
    ctx.addClimb(pStairA[0], pStairA[2], pStairB[0], pStairB[2], 2.4, deckY, poopY)
    const poopA = F.P(-len * 0.24, 0, 0), poopB = F.P(-len * 0.42, 0, 0)
    ctx.addClimb(poopA[0], poopA[2], poopB[0], poopB[2], wd * 0.75, poopY, poopY)
    ctx.fillLine([F.P2(-len * 0.42, 0), F.P2(len * 0.42, 0)], wd + 0.6, m.i + 1)
    return m.y + hullH + 14.5
  }

  // 8) Ортерелла: Крепость Братства Цепи (скала + кандалы на воротах цитадели)
  if (/крепост.*братств.*цепи/.test(n)) {
    const rH = 2.8, wh = 6.0, cw = L * 0.85, cd = W * 0.85, cw2 = cw / 2, cd2 = cd / 2
    F.cyl(ch.solid, 0, 0, -3.5, Math.max(L2, W2) * 1.06, rH + 3.5, 7, STONE_DARK, Math.max(L2, W2) * 0.92)
    for (const sd of [-1, 1]) {
      F.box(ch.solid, 0, sd * cd2, rH - 0.4, cw, wh + 0.4, 1.7, STONE_PALE)
      F.box(ch.solid, sd * cw2, 0, rH - 0.4, 1.7, wh + 0.4, cd, STONE_PALE)
    }
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      F.cyl(ch.solid, su * cw2, sv * cd2, rH - 0.8, 2.7, wh + 1.8, 8, STONE_PALE)
    }
    F.box(ch.solid, 0, -cd * 0.08, rH, cw * 0.36, wh * 1.65, cd * 0.36, STONE_PALE)
    F.box(ch.solid, 0, cd2 + 0.1, rH, 3.6, 3.8, 1.9, TIMBER)
    addGateShackles(ch.solid, F.X(0, cd2), F.Z(0, cd2), m.y + rH, Math.cos(m.rot), Math.sin(m.rot), -Math.sin(m.rot), Math.cos(m.rot), 2.1, 3.8)
    return m.y + rH + wh * 1.65 + 2.0
  }

  // 9) Фероне: Орочья литейная яма (расплав + огонь + smokeSrc + колокола + пирамидки ядер + бочка пороха-трон)
  if (/орочья литейная/.test(n)) {
    const pitR = Math.min(2.7, Math.min(L2, W2) * 0.56)
    // Основание и каменное кольцо литейной ямы
    F.cyl(ch.solid, -1.2, 0, -0.3, pitR + 1.0, 0.8, 10, '#443e38')
    F.cyl(ch.solid, -1.2, 0, 0.3, pitR + 0.35, 0.65, 10, '#6a5d50', pitR + 0.25, false)
    // Расплав и жар (в solid чтобы пылал днём, и в glow чтобы светился ночью!)
    const px = F.X(-1.2, 0), pz = F.Z(-1.2, 0)
    ch.solid.cyl(px, m.y + 0.35, pz, pitR * 0.78, 0.14, 10, '#d84512')
    ch.solid.cyl(px, m.y + 0.42, pz, pitR * 0.5, 0.12, 8, '#ff9824')
    ch.glow.cyl(px, m.y + 0.48, pz, pitR * 0.65, 0.16, 8, '#ffffff')
    // Горн с трубой сзади и дымом в smokeSrc
    F.box(ch.solid, -1.2 - pitR - 0.8, -1.4, -0.2, 1.8, 4.4, 1.8, '#544a42')
    F.cyl(ch.solid, -1.2 - pitR - 0.8, -1.4, 4.2, 0.7, 2.2, 8, '#38322e', 0.45)
    ctx.smokeSrc.push([px, m.y + 1.6, pz], [F.X(-1.2 - pitR - 0.8, -1.4), m.y + 6.5, F.Z(-1.2 - pitR - 0.8, -1.4)])
    ctx.glows.push(px, m.y + 1.2, pz)
    // Журавль с тиглем над ямой
    F.box(ch.solid, -1.2 - pitR - 0.6, 1.4, -0.2, 0.34, 4.4, 0.34, TIMBER)
    addBeam(ch.solid, F.P(-1.2 - pitR - 0.6, 1.4, 4.0), F.P(-1.0, 0, 3.6), 0.14, TIMBER)
    addBeam(ch.solid, F.P(-1.2, 0, 3.6), F.P(-1.2, 0, 1.9), 0.05, IRON)
    F.cyl(ch.solid, -1.2, 0, 1.2, 0.45, 0.75, 8, IRON, 0.35)
    // Церковные колокола (под переплавку) и пирамидки ядер
    F.cyl(ch.solid, 2.6, -2.0, 0, 0.85, 1.45, 9, '#8c6e32', 0.42)
    F.cyl(ch.solid, 4.0, -0.8, 0, 0.65, 1.05, 8, '#7a5d28', 0.35)
    addCannonballPyramid(ch.solid, F.X(2.4, 1.8), m.y, F.Z(2.4, 1.8), m.rot, 0.2)
    addCannonballPyramid(ch.solid, F.X(3.7, 1.5), m.y, F.Z(3.7, 1.5), m.rot + 0.4, 0.18)
    // Бочка пороха-трон вожачки Гхарзы на помосте + знамя Клыка
    F.box(ch.solid, 3.8, -3.0, 0, 2.0, 0.3, 2.0, TIMBER_LIGHT)
    addBarrel(ch.solid, F.X(3.8, -3.0), m.y + 0.3, F.Z(3.8, -3.0), 0.56, 1.25, '#3b2416')
    F.box(ch.solid, 3.8, -3.35, 1.15, 0.9, 1.1, 0.18, TIMBER)
    F.box(ch.solid, 4.7, -3.5, 0, 0.12, 4.2, 0.12, TIMBER)
    F.box(ch.solid, 5.4, -3.5, 3.4, 1.4, 0.85, 0.06, '#4f7a38')
    ctx.fillLine([F.P2(-4.0, 0), F.P2(4.8, 0)], 6.5, m.i + 1)
    return m.y + 6.4
  }

  // 10) Луката: Дом Вдов (чёрные траурные занавески на фасаде и портике + сундук Бьянки)
  if (/дом вдов/.test(n)) {
    const h = 6.8, bh = L * 0.8, bd = W * 0.6
    F.box(ch.solid, 0, -W * 0.08, -1.2, bh + 0.8, 1.6, bd + 0.8, STONE_DARK)
    F.box(ch.solid, 0, -W * 0.08, 0.4, bh, h, bd, STONE_PALE)
    addGable(ch, F, 0, -W * 0.08, 0.4 + h, bh + 0.8, bd + 0.8, 2.9, '#3a4a58', STONE_PALE)
    const pv = -W * 0.08 + bd / 2 + 1.2
    F.box(ch.solid, 0, pv, -0.3, bh * 0.6, 0.8, 2.4, STONE_DARK)
    for (let i = 0; i < 4; i++) {
      const u = -bh * 0.25 + (i / 3) * bh * 0.5
      F.cyl(ch.solid, u, pv + 0.9, 0.5, 0.24, 3.6, 8, STONE_PALE)
      if (i < 3) {
        const u2 = -bh * 0.25 + ((i + 1) / 3) * bh * 0.5
        addWindowCurtains(
          ch.solid,
          F.X(u + 0.2, pv + 0.9), F.Z(u + 0.2, pv + 0.9),
          F.X(u2 - 0.2, pv + 0.9), F.Z(u2 - 0.2, pv + 0.9),
          -Math.sin(m.rot), Math.cos(m.rot),
          m.y + 1.0, m.y + 4.1,
          '#17131a', '#cfc6d8', false
        )
      }
    }
    F.box(ch.solid, 0, pv, 4.1, bh * 0.64, 0.3, 2.5, TIMBER)
    const nWin = Math.max(3, Math.floor(bh / 4.2))
    for (let i = 0; i < nWin; i++) {
      const u = -bh * 0.36 + (i / Math.max(1, nWin - 1)) * bh * 0.72
      const fz = -W * 0.08 + bd / 2
      ch.glow.box(F.X(u, fz + 0.06), m.y + 4.8, F.Z(u, fz + 0.06), 1.05, 1.5, 0.1, '#ffffff', m.rot)
      addWindowCurtains(
        ch.solid,
        F.X(u - 0.6, fz), F.Z(u - 0.6, fz),
        F.X(u + 0.6, fz), F.Z(u + 0.6, fz),
        -Math.sin(m.rot), Math.cos(m.rot),
        m.y + 4.6, m.y + 6.5,
        '#17131a', '#b6a8c4', false
      )
    }
    // Закрытый сундук с жемчужными накладками под портиком
    F.box(ch.solid, 0, pv + 0.5, 0.5, 1.4, 0.75, 0.9, '#2b1f29')
    F.box(ch.solid, 0, pv + 0.98, 0.95, 1.45, 0.14, 0.18, '#e8e4ee')
    return m.y + h + 3.5
  }

  // 11) Белинико: Отмель поединков на прибрежном песке, огороженная перекрещёнными вёслами
  if (/отмель поединков/.test(n)) {
    const coast = ctx.hasWater ? findCoastNear(ctx, m.x, m.z, 40) : null
    const cx = coast ? coast.shore[0] : m.x
    const cz = coast ? coast.shore[1] : m.z
    const cy = Math.max(0.1, ctx.heightAt(cx, cz))
    const chShoal = ctx.chunkAt(cx, cz)
    const rad = Math.max(4.8, Math.min(6.4, Math.max(L2, W2)))
    // Ровная площадка светлого прибрежного песка
    chShoal.solid.cyl(cx, cy - 0.5, cz, rad + 1.0, 0.65, 16, '#d8c493', rad)
    chShoal.solid.cyl(cx, cy + 0.15, cz, rad - 0.2, 0.08, 16, '#e7d5a8')
    // Воткнутые перекрещённые вёсла по периметру (оставляя два прохода)
    const pairs = 10
    for (let i = 0; i < pairs; i++) {
      if (i === 0 || i === 5) continue
      const a = (i / pairs) * Math.PI * 2
      const bx = cx + Math.cos(a) * (rad - 0.45), bz = cz + Math.sin(a) * (rad - 0.45)
      const tx = -Math.sin(a), tz = Math.cos(a)
      const col = CLAN_COLORS[i % CLAN_COLORS.length]
      addBeam(chShoal.solid, [bx - tx * 0.65, cy + 0.1, bz - tz * 0.65], [bx + tx * 0.45, cy + 2.15, bz + tz * 0.45], 0.055, TIMBER_LIGHT)
      addBeam(chShoal.solid, [bx + tx * 0.65, cy + 0.1, bz + tz * 0.65], [bx - tx * 0.45, cy + 2.15, bz - tz * 0.45], 0.055, TIMBER_LIGHT)
      // Лопасти вёсел наверху
      chShoal.solid.box(bx + tx * 0.35, cy + 1.85, bz + tz * 0.35, 0.24, 0.55, 0.06, col, a + Math.PI / 2)
      chShoal.solid.box(bx - tx * 0.35, cy + 1.85, bz - tz * 0.35, 0.24, 0.55, 0.06, CLAN_COLORS[(i + 2) % CLAN_COLORS.length], a + Math.PI / 2)
      const nextA = ((i + 1) / pairs) * Math.PI * 2
      if (i + 1 !== 5 && i + 1 !== pairs) {
        addBeam(chShoal.solid, [bx, cy + 1.15, bz], [cx + Math.cos(nextA) * (rad - 0.45), cy + 1.15, cz + Math.sin(nextA) * (rad - 0.45)], 0.035, ROPE)
      }
    }
    // Скамья Судьи и фонарный колышек у входа
    const rot = coast ? coast.rotToSea : m.rot
    chShoal.solid.box(cx - Math.sin(rot) * (rad + 0.8), cy + 0.1, cz + Math.cos(rot) * (rad + 0.8), 2.4, 0.55, 0.7, TIMBER_LIGHT, rot)
    const lx = cx + Math.cos(rot) * rad, lz = cz + Math.sin(rot) * rad
    chShoal.solid.box(lx, cy + 0.1, lz, 0.12, 2.2, 0.12, TIMBER)
    chShoal.glow.box(lx, cy + 2.3, lz, 0.26, 0.32, 0.26, '#ffffff', rot)
    ctx.glows.push(lx, cy + 2.4, lz)
    ctx.fillLine([[cx - rad * 0.8, cz], [cx + rad * 0.8, cz]], rad * 1.5, m.i + 1)
    return cy + 2.8
  }

  // 12) Боскинате: Скала отлива на берегу
  if (/скала отлива/.test(n)) {
    const coast = ctx.hasWater ? findCoastNear(ctx, m.x, m.z, 40) : null
    const sx = coast ? coast.shore[0] : m.x
    const sz = coast ? coast.shore[1] : m.z
    const sy = Math.max(-0.2, ctx.heightAt(sx, sz))
    const chRock = ctx.chunkAt(sx, sz)
    const rot = coast ? coast.rotToSea : m.rot
    const R = makeFrame(sx, sy, sz, rot)
    // Слоистая береговая скала (несколько пиков и уступов к морю)
    R.cyl(chRock.solid, 0, 0, -2.5, 4.4, 5.2, 6, '#5c5850', 2.4, true, 0.2)
    R.cyl(chRock.solid, -0.6, -0.4, 2.5, 2.5, 5.6, 5, '#6d685e', 0.45, false, 0.5)
    R.cyl(chRock.solid, 1.5, 1.2, -1.8, 2.8, 4.4, 5, '#4c4942', 1.1, false, 1.1)
    // 8 белых/золотистых меток уровня отлива на стороне суши (-u)
    for (let k = 0; k < 8; k++) {
      const hy = 0.4 + k * 0.7
      R.box(chRock.solid, -2.1 + k * 0.16, 0, hy, 0.22, 0.14, 1.35 - k * 0.08, k === 4 ? '#d8b048' : '#ece7da')
    }
    // Каменный столб-метка тени отлива у подножия и привязанная лодка
    R.box(chRock.solid, -4.6, 1.2, -0.2, 0.9, 2.2, 0.9, STONE_PALE)
    if (coast) addPirateVessel(chRock.solid, chRock.glow, coast.wet[0], 0.05, coast.wet[1], rot + 1.2, 4.8, 'boat', '#b5342a', SAIL_PALE)
    ctx.fillLine([[sx - 3.6, sz], [sx + 3.6, sz]], 7.5, m.i + 1)
    return sy + 8.4
  }

  // 13) Дом Ферраро в Серинии (с сушилкой парусов-трофеев)
  if (/дом ферраро/.test(n)) {
    const h = 6.2, bh = L * 0.78, bd = W * 0.58
    F.box(ch.solid, 0, 0, -1.0, bh + 0.6, 1.4, bd + 0.6, STONE_DARK)
    F.box(ch.solid, 0, 0, 0.4, bh, h, bd, STONE_PALE)
    addGable(ch, F, 0, 0, 0.4 + h, bh + 0.6, bd + 0.6, 2.6, '#2d5278', STONE_PALE)
    for (const su of [-bh * 0.25, bh * 0.25]) ch.glow.box(F.X(su, bd / 2 + 0.06), m.y + 3.2, F.Z(su, bd / 2 + 0.06), 1.0, 1.4, 0.1, '#ffffff', m.rot)
    addSailAwning(ch.solid, F.X(0, bd / 2 + 1.6), m.y, F.Z(0, bd / 2 + 1.6), bh * 0.7, 2.8, 3.0, m.rot, '#2d5278', '#e0b040')
    return m.y + h + 3.0
  }

  // 14) Пустая звонница (колокольня без колокола — колокол ушёл на ядра)
  if (/пустая звонница/.test(n)) {
    const w = Math.min(L, W) * 0.68, h = 10.5
    F.box(ch.solid, 0, 0, -1.0, w, h + 1.0, w, STONE_PALE)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.box(ch.solid, sx * (w * 0.36), sz * (w * 0.36), h, 0.55, 2.8, 0.55, STONE_PALE)
    F.box(ch.solid, 0, 0, h + 2.8, w + 0.4, 0.35, w + 0.4, STONE_DARK)
    ch.roof.cyl(m.x, m.y + h + 3.15, m.z, w * 0.68, 2.6, 4, roofCol, 0, false, m.rot + Math.PI / 4)
    return m.y + h + 5.8
  }

  return null
}

/**
 * Общий колорит всех 31 земель Пиратов (белёный камень, смолёное дерево, парусные навесы, трофеи, лодки и бриги в бухтах)
 * + специальные городские украшения: Ортерелла (кандалы на воротах), Сериния (паруса на стенах),
 * Луката (дома под чёрными занавесками и жемчужные причалы), Вериния (кружева на знатных домах).
 */
export function buildCountryFeatures(ctx: CityCustomCtx): void {
  const slug = citySlug(ctx)
  const r = ctx.rng(ctx.hashOf(ctx.seedName) + 7711)
  const isOrterella = slug === 'orterella'
  const isSeriniya = slug === 'seriniya'
  const isLukata = slug === 'lukata'
  const isVeriniya = slug === 'veriniya'
  const isNoviko = slug === 'noviko'

  // 1) Ортерелла: цепи с разбитыми галерными кандалами на всех воротах крепости и города
  if (isOrterella && ctx.walls.length && ctx.roads.length) {
    const seenGates: P2[] = []
    for (const w of ctx.walls) {
      for (let i = 0; i < w.r.length; i++) {
        const a = w.r[i], b = w.r[(i + 1) % w.r.length]
        const len = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (len < 1) continue
        const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, nx = -uz, nz = ux
        for (const q of ctx.roads) {
          for (let s = 1; s < q.r.length; s++) {
            const c = q.r[s - 1], d = q.r[s]
            const denom = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0])
            if (Math.abs(denom) < 1e-6) continue
            const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / denom
            const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / denom
            if (t < 0 || t > 1 || u < 0 || u > 1) continue
            const gx = a[0] + ux * (t * len), gz = a[1] + uz * (t * len)
            if (seenGates.some((p) => Math.hypot(p[0] - gx, p[1] - gz) < 4)) continue
            seenGates.push([gx, gz])
            addGateShackles(ctx.chunkAt(gx, gz).solid, gx, gz, ctx.heightAt(gx, gz), ux, uz, nx, nz, 3.2, 4.9)
          }
        }
      }
    }
  }

  // 2) Сериния: паруса-трофеи на городских и крепостных стенах
  if (isSeriniya && ctx.walls.length) {
    const tCols = ['#2d5278', '#d4a63e', '#b5342a', SAIL_PALE]
    let ci = 0
    for (const w of ctx.walls) {
      for (let i = 0; i < w.r.length; i += 2) {
        const a = w.r[i], b = w.r[(i + 1) % w.r.length]
        const len = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (len < 8) continue
        const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2
        const y = ctx.heightAt(mx, mz)
        if (y < 0.2) continue
        const rot = Math.atan2(uz, ux)
        const ch = ctx.chunkAt(mx, mz).solid
        ch.box(mx - uz * 1.4, y + 2.4, mz + ux * 1.4, 3.2, 3.8, 0.14, tCols[ci++ % tCols.length], rot)
        ch.box(mx + uz * 1.4, y + 2.4, mz - ux * 1.4, 3.2, 3.8, 0.14, tCols[ci++ % tCols.length], rot)
      }
    }
  }

  // 3) Луката (чёрные траурные занавески на фасадах домов) и Вериния (кружевные занавески на знатных домах)
  if (isLukata || isVeriniya) {
    const maxHouses = ctx.mobile ? (isLukata ? 42 : 12) : isLukata ? 140 : 28
    const hub = ctx.squares[0] ? ctx.centerOf(ctx.squares[0]) : ctx.center
    let decorated = 0
    for (let idx = 0; idx < ctx.blds.length && decorated < maxHouses; idx++) {
      const b = ctx.blds[idx]
      if (b.special || ctx.marks.has(idx) || b.r.length < 3) continue
      const ctr = ctx.centerOf(b.r)
      if (isVeriniya && Math.hypot(ctr[0] - hub[0], ctr[1] - hub[1]) > 75) continue
      const area = Math.abs(ctx.areaOf(b.r))
      if (area < 28) continue
      const orient = ctx.areaOf(b.r) > 0 ? 1 : -1
      const base = ctx.heightAt(ctr[0], ctr[1])
      if (base < 0.1) continue
      const floors = 1 + (area > 55 ? 1 : 0) + (ctx.N > 200 && ctx.dists.length ? ctx.st.floors : 0)
      const eave = 0.5 + floors * 3
      const ch = ctx.chunkAt(ctr[0], ctr[1]).solid
      let edgeDone = 0
      for (let e = 0; e < b.r.length && edgeDone < 2; e++) {
        const a = b.r[e], c = b.r[(e + 1) % b.r.length]
        const l = Math.hypot(c[0] - a[0], c[1] - a[1])
        if (l < 3.4) continue
        const nx = ((c[1] - a[1]) / l) * orient, nz = (-(c[0] - a[0]) / l) * orient
        const mx = (a[0] + c[0]) / 2 + nx * 1.1, mz = (a[1] + c[1]) / 2 + nz * 1.1
        const other = ctx.gridAt(mx, mz)
        if (other > 0 && other !== idx + 1) continue
        const nWin = Math.min(2, Math.floor(l / 3.2))
        for (let k = 0; k < nWin; k++) {
          const t = (k + 0.5) / nWin
          if (edgeDone === 0 && nWin === 1 && Math.abs(t - 0.5) < 0.1) continue // середина у двери
          const wx = a[0] + (c[0] - a[0]) * t, wz = a[1] + (c[1] - a[1]) * t
          const ux = (c[0] - a[0]) / l, uz = (c[1] - a[1]) / l
          const hw = 0.55
          for (let fl = 0; fl < Math.min(2, floors); fl++) {
            const wy = base + 0.5 + fl * 3.0 + 0.95
            if (wy + 1.3 > base + eave - 0.15) continue
            addWindowCurtains(
              ch,
              wx - ux * hw, wz - uz * hw,
              wx + ux * hw, wz + uz * hw,
              nx, nz, wy, wy + 1.25,
              isLukata ? '#161219' : '#fcfaf4',
              isLukata ? '#b6a8c4' : '#ffffff',
              isVeriniya
            )
          }
        }
        edgeDone++
      }
      if (edgeDone > 0) decorated++
    }
  }

  // 4) Парусные навесы и пиратские трофеи на площадях и в кварталах (для всех 31 земель!)
  const maxSqDecor = ctx.mobile ? 4 : 8
  ctx.squares.forEach((sq, si) => {
    const [cx, cz] = ctx.centerOf(sq)
    const area = Math.abs(ctx.areaOf(sq))
    const rad = Math.min(18, Math.sqrt(area) * 0.28)
    if (rad < 4) return
    const nCanopy = Math.min(maxSqDecor, Math.max(2, Math.floor(rad / 3)))
    for (let i = 0; i < nCanopy; i++) {
      const a = si * 1.1 + (i / nCanopy) * Math.PI * 2 + 0.4
      const sx = cx + Math.cos(a) * rad, sz = cz + Math.sin(a) * rad
      if (!ctx.pointIn([sx, sz], sq) || ctx.gridAt(sx, sz) !== 0) continue
      const y = ctx.heightAt(sx, sz)
      if (y < 0.2) continue
      const rot = a + Math.PI / 2
      const ch = ctx.chunkAt(sx, sz)
      addSailAwning(ch.solid, sx, y, sz, 3.2, 2.0, 2.55, rot, i % 2 ? SAIL_PALE : SAIL_AGED, CLAN_COLORS[(i + si) % CLAN_COLORS.length])
      addBarrel(ch.solid, sx + Math.cos(rot) * 1.1, y, sz + Math.sin(rot) * 1.1, 0.34, 0.85)
      if (i % 2 === 0) ch.solid.box(sx - Math.cos(rot) * 1.0, y, sz - Math.sin(rot) * 1.0, 0.9, 0.65, 0.8, '#7a5936', rot)
      if (i === 0) {
        // Пиратский флаг/трофейный шест у площади
        ch.solid.box(sx + Math.cos(a) * 1.4, y, sz + Math.sin(a) * 1.4, 0.12, 4.6, 0.12, TIMBER)
        ch.solid.box(sx + Math.cos(a) * 1.4 + 0.6, y + 3.9, sz + Math.sin(a) * 1.4, 1.2, 0.75, 0.05, CLAN_COLORS[ctx.hashOf(ctx.seedName) % CLAN_COLORS.length], rot)
      }
      ctx.blockProp(sx, sz, 1.8)
    }
  })

  // 5) Бухты: пиратские лодки, бриги и причальные навесы с трофеями (для всех земель с водой)
  if (!ctx.hasWater) return
  const isW = (x: number, z: number): boolean => ctx.heightAt(x, z) < -0.9
  const toLand = (x: number, z: number): { d: number; a: number } | null => {
    let best: { d: number; a: number } | null = null
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2
      for (let d = 4; d <= 68; d += 4) {
        if (ctx.heightAt(x + Math.cos(a) * d, z + Math.sin(a) * d) > 0.3) {
          if (!best || d < best.d) best = { d, a }
          break
        }
      }
    }
    return best
  }
  const spots: { x: number; z: number; d: number; a: number }[] = []
  const step = ctx.mobile ? 12 : 8
  scan: for (let x = -28; x < ctx.W + 28; x += step) {
    for (let z = -28; z < ctx.H + 28; z += step) {
      if (!isW(x, z)) continue
      let near = false
      for (let k = 0; k < 8 && !near; k++) {
        for (const dd of [10, 24, 40, 56]) {
          if (ctx.heightAt(x + Math.cos(k * 0.785) * dd, z + Math.sin(k * 0.785) * dd) > 0.3) {
            near = true
            break
          }
        }
      }
      if (!near) continue
      const l = toLand(x + (r() - 0.5) * step, z + (r() - 0.5) * step)
      if (l) spots.push({ x, z, ...l })
      if (spots.length > 3500) break scan
    }
  }

  // Крупные пиратские бриги на рейде (больше в портах, 1–2 в бухтах)
  const placed: { x: number; z: number }[] = []
  const maxBrigs = ctx.mobile ? 3 : ctx.N >= 150 ? 9 : 2
  const brigSpots = spots.filter((p) => p.d >= 18 && p.d <= 58).sort(() => r() - 0.5)
  for (const p of brigSpots) {
    if (placed.length >= maxBrigs) break
    if (placed.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 28)) continue
    placed.push(p)
    const ch = ctx.chunkAt(p.x, p.z)
    const fCol = isNoviko ? '#19191f' : isLukata ? '#6d4a7a' : CLAN_COLORS[placed.length % CLAN_COLORS.length]
    const sCol = isLukata && placed.length % 2 ? '#d6cde0' : placed.length % 3 === 0 ? SAIL_DARK : SAIL_PALE
    addPirateVessel(ch.solid, ch.glow, p.x, 0, p.z, p.a + Math.PI / 2, 16 + r() * 11, 'brig', fCol, sCol)
  }

  // Пиратские лодки и гребные галеры Чёрных Вёсел ближе к берегу
  const maxBoats = ctx.mobile ? 4 : ctx.N >= 150 ? 11 : 5
  const boatSpots = spots.filter((p) => p.d >= 6 && p.d <= 18).sort(() => r() - 0.5)
  for (const p of boatSpots) {
    if (placed.length >= maxBrigs + maxBoats) break
    if (placed.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 11)) continue
    placed.push(p)
    const ch = ctx.chunkAt(p.x, p.z)
    const kind = isNoviko && placed.length % 2 === 0 ? 'galley' : 'boat'
    const len = kind === 'galley' ? 11.5 + r() * 3.5 : 4.8 + r() * 2.4
    addPirateVessel(ch.solid, ch.glow, p.x, 0.02, p.z, p.a + Math.PI / 2 + (r() - 0.5) * 0.4, len, kind, '#19191f', SAIL_AGED, isNoviko)
  }

  // Набережные навесы, жемчужные лавки (в Лукате), смоляные костры и вытащенные лодки на суше у кромки
  const shoreDecorCap = ctx.mobile ? 3 : ctx.N >= 150 ? 8 : 4
  let shoreMade = 0
  for (const p of boatSpots) {
    if (shoreMade >= shoreDecorCap) break
    const lx = p.x + Math.cos(p.a) * (p.d + 3.2), lz = p.z + Math.sin(p.a) * (p.d + 3.2)
    if (ctx.gridAt(lx, lz) !== 0) continue
    const ly = ctx.heightAt(lx, lz)
    if (ly < 0.25 || ly > 2.2) continue
    if (placed.some((q) => Math.hypot(q.x - lx, q.z - lz) < 13)) continue
    placed.push({ x: lx, z: lz })
    const ch = ctx.chunkAt(lx, lz)
    const rot = p.a
    if (shoreMade % 2 === 0) {
      addSailAwning(ch.solid, lx, ly, lz, 3.6, 2.2, 2.5, rot, isLukata ? '#ded8e8' : SAIL_PALE, isLukata ? '#241830' : '#8e382e')
      addBarrel(ch.solid, lx + 1.0, ly, lz, 0.36, 0.9)
      if (isLukata) ch.solid.cyl(lx - 0.8, ly + 0.85, lz, 0.28, 0.22, 6, '#f6f4fa')
      ch.glow.box(lx, ly + 2.1, lz, 0.26, 0.34, 0.26, '#ffffff', rot)
      ctx.glows.push(lx, ly + 2.2, lz)
      ctx.blockProp(lx, lz, 1.8)
    } else {
      addPirateVessel(ch.solid, ch.glow, lx, ly + 0.05, lz, rot + 0.25, 4.6, 'boat', '#19191f', SAIL_AGED, isNoviko)
      ctx.blockProp(lx, lz, 2.2)
    }
    shoreMade++
  }
}
