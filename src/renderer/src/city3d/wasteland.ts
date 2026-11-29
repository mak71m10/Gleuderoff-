import type { BucketLike, CityCustomCtx, CustomMonInfo, P2, V3 } from './customCtx'

const slugOfSeed = (seedName: string): string => seedName.replace(/^map-city-/, '').toLowerCase()

const PAL = {
  marble: '#242029',
  marbleMid: '#312b38',
  marbleLight: '#463e4f',
  marbleCrack: '#564c60',
  sand: '#c8ae78',
  sandDark: '#b09662',
  clay: '#b89c70',
  clayDark: '#997f56',
  stone: '#a8946e',
  stoneDark: '#877554',
  timber: '#523d26',
  rope: '#a88a58',
  water: '#24586c',
  brackish: '#3a6c60',
  salt: '#f0ece2',
  saltCrust: '#e0dad0',
  reed: '#a68f56',
  reedDark: '#847040',
  bronze: '#b8883a',
  charcoal: '#1c181a',
  chalk: '#dfd8c8'
}

const LEATHER_TENTS = ['#7a6147', '#6a543c', '#886d50', '#635950']
const GREY_TENTS = ['#6a6761', '#5c5953', '#77736c', '#4e4b46']
const SHEIKH_TENTS = ['#8c2e28', '#b88234', '#2f566e', '#c8b282', '#6a2e48']
const CARPETS = ['#8c2420', '#27486e', '#c08830', '#2b6456', '#722c4a']
const MARBLE_SPOLIA = [PAL.marble, PAL.marbleMid, PAL.marbleLight, '#1b1820']

/** Вспомогательный проектор в локальные координаты (u, v) от центра монумента */
function makeLocal(ctx: CityCustomCtx, m: CustomMonInfo) {
  const c = Math.cos(m.rot)
  const s = Math.sin(m.rot)
  const X = (u: number, v: number): number => m.x + u * c - v * s
  const Z = (u: number, v: number): number => m.z + u * s + v * c
  const box = (u: number, v: number, dy: number, su: number, sy: number, sv: number, col: string, extraRot = 0): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).solid.box(wx, m.y + dy, wz, su, sy, sv, col, m.rot + extraRot)
  }
  const boxAtGround = (u: number, v: number, dy: number, su: number, sy: number, sv: number, col: string, extraRot = 0): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).solid.box(wx, ctx.heightAt(wx, wz) + dy, wz, su, sy, sv, col, m.rot + extraRot)
  }
  const cyl = (u: number, v: number, dy: number, r: number, h: number, n: number, col: string, r2 = r, cap = true, extraRot = 0): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).solid.cyl(wx, m.y + dy, wz, r, h, n, col, r2, cap, m.rot + extraRot)
  }
  const glow = (u: number, v: number, dy: number, su: number, sy: number, sv: number, extraRot = 0, addPt = false): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).glow.box(wx, m.y + dy, wz, su, sy, sv, '#ffffff', m.rot + extraRot)
    if (addPt) ctx.glows.push(wx, m.y + dy + sy * 0.5, wz)
  }
  const blockArea = (u0: number, v0: number, u1: number, v1: number, w: number): void => {
    ctx.fillLine([[X(u0, v0), Z(u0, v0)], [X(u1, v1), Z(u1, v1)]], w, m.i + 1)
  }
  return { X, Z, box, boxAtGround, cyl, glow, blockArea }
}

/** Лежачий или наклонный цилиндр (для поваленных мраморных колонн) */
function drawLyingCyl(
  solid: BucketLike,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  r: number,
  sides: number,
  col: string
): void {
  const dx = bx - ax
  const dy = by - ay
  const dz = bz - az
  const len = Math.hypot(dx, dy, dz) || 1
  const ux = dx / len
  const uy = dy / len
  const uz = dz / len
  // Первый ортогональный вектор к оси
  let px = -uz
  let py = 0
  let pz = ux
  let pl = Math.hypot(px, py, pz)
  if (pl < 1e-4) {
    px = 1
    py = 0
    pz = 0
    pl = 1
  }
  px /= pl
  py /= pl
  pz /= pl
  // Второй ортогональный вектор (u × p)
  const qx = uy * pz - uz * py
  const qy = uz * px - ux * pz
  const qz = ux * py - uy * px

  const ringPt = (cx: number, cy: number, cz: number, ang: number): V3 => {
    const ca = Math.cos(ang) * r
    const sa = Math.sin(ang) * r
    return [cx + px * ca + qx * sa, cy + py * ca + qy * sa, cz + pz * ca + qz * sa]
  }
  const capA: V3 = [ax, ay, az]
  const capB: V3 = [bx, by, bz]
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2
    const a1 = ((i + 1) / sides) * Math.PI * 2
    const A0 = ringPt(ax, ay, az, a0)
    const A1 = ringPt(ax, ay, az, a1)
    const B0 = ringPt(bx, by, bz, a0)
    const B1 = ringPt(bx, by, bz, a1)
    solid.quad(A0, A1, B1, B0, col, 0.96)
    solid.tri(capA, A1, A0, col, 0.85)
    solid.tri(capB, B0, B1, col, 1.05)
  }
}

/** Свисающая со стены верёвка с узлами */
function drawHangingRope(
  ctx: CityCustomCtx,
  x: number,
  z: number,
  topY: number,
  botY: number,
  nx: number,
  nz: number,
  rot: number
): void {
  const ch = ctx.chunkAt(x, z)
  const span = Math.max(2, topY - botY)
  const segs = Math.max(5, Math.round(span / 0.85))
  // Крепёжный кол/брус наверху
  ch.solid.box(x - nx * 0.15, topY + 0.05, z - nz * 0.15, 0.35, 0.22, 0.75, PAL.timber, rot)
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs
    const t1 = (i + 1) / segs
    const y0 = topY - t0 * span
    const y1 = topY - t1 * span
    const sway0 = Math.sin(t0 * 7.5) * 0.11 + t0 * 0.18
    const sway1 = Math.sin(t1 * 7.5) * 0.11 + t1 * 0.18
    const mx = x + nx * (0.22 + (sway0 + sway1) * 0.5)
    const mz = z + nz * (0.22 + (sway0 + sway1) * 0.5)
    const h = Math.max(0.2, y0 - y1)
    ch.solid.box(mx, y1, mz, 0.12, h + 0.04, 0.12, PAL.rope, rot + (i % 2 ? 0.06 : -0.06))
    if (i > 0 && i % 2 === 0) {
      ch.solid.box(mx, y0 - 0.08, mz, 0.2, 0.18, 0.2, ctx.mixHex(PAL.rope, '#2a1c0e', 0.22), rot)
    }
  }
}

/** Пустая арка руин (два пилона, каменный свод и песчаные наносы у основания) */
function drawEmptyArch(
  ctx: CityCustomCtx,
  cx: number,
  cz: number,
  y: number,
  rot: number,
  span: number,
  h: number,
  brokenTop = false
): void {
  const ch = ctx.chunkAt(cx, cz)
  const ux = Math.cos(rot)
  const uz = Math.sin(rot)
  const pw = 0.85
  const pd = 0.95
  const half = span / 2

  for (const sd of [-1, 1]) {
    const px = cx + ux * sd * half
    const pz = cz + uz * sd * half
    const py = ctx.heightAt(px, pz)
    const colH = brokenTop && sd > 0 ? h * 0.72 : h
    ch.solid.box(px, py - 0.5, pz, pw, colH + 0.5, pd, PAL.stone, rot)
    ch.solid.box(px, py + 0.4, pz, pw + 0.14, 0.55, pd + 0.14, PAL.marbleMid, rot)
    // Песчаный нанос у основания
    ch.solid.cyl(px, py - 0.1, pz, 1.35, 0.85, 7, PAL.sand, 0.35, true, rot)
  }
  if (!brokenTop) {
    const nArch = 7
    const archR = half - pw * 0.4
    for (let i = 0; i < nArch; i++) {
      const a = (i / (nArch - 1)) * Math.PI
      const u = -Math.cos(a) * archR
      const vY = y + h * 0.72 + Math.sin(a) * (archR * 0.75)
      const ax = cx + ux * u
      const az = cz + uz * u
      const col = i % 3 === 1 ? PAL.marbleMid : PAL.stone
      ch.solid.box(ax, vY, az, (span / nArch) + 0.18, 0.65, pd * 0.92, col, rot)
    }
  }
}

/** Кожаный шатёр */
function drawTent(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  col: string,
  rot: number,
  cone = true
): void {
  const ch = ctx.chunkAt(x, z)
  if (cone) {
    ch.solid.cyl(x, y - 0.15, z, r, h * 0.42, 7, col, r * 0.82, false, rot)
    ch.roof.cyl(x, y + h * 0.27, z, r * 0.84, h * 0.72, 7, ctx.mixHex(col, '#000', 0.12), 0.08, false, rot)
    // Торчащие шесты у вершины
    for (let i = 0; i < 3; i++) {
      const a = rot + (i / 3) * Math.PI * 2
      ch.solid.box(x + Math.cos(a) * 0.18, y + h * 0.85, z + Math.sin(a) * 0.18, 0.07, 0.65, 0.07, PAL.timber, a)
    }
  } else {
    // Прямоугольный кочевой шатёр с перекладиной и скатами
    const L = r * 2.1
    const W = r * 1.55
    ch.solid.box(x, y - 0.15, z, L, h * 0.56, W, col, rot)
    ch.roof.cyl(x, y + h * 0.41, z, Math.max(L, W) * 0.68, h * 0.52, 4, ctx.mixHex(col, '#000', 0.14), 0.1, false, rot + Math.PI / 4)
    for (const sd of [-1, 1]) {
      ch.solid.box(x + Math.cos(rot) * sd * (L * 0.46), y + h * 0.9, z + Math.sin(rot) * sd * (L * 0.46), 0.08, 0.45, 0.08, PAL.timber, rot)
    }
  }
  // Входной тёмный полог
  ch.solid.box(x + Math.cos(rot) * (r * 0.78), y, z + Math.sin(rot) * (r * 0.78), 0.18, Math.min(1.3, h * 0.62), Math.min(1.0, r * 0.7), '#1e1814', rot)
}

/** Цветной узорчатый ковёр на земле */
function drawCarpet(
  ctx: CityCustomCtx,
  x: number,
  z: number,
  len: number,
  wid: number,
  col: string,
  rot: number
): void {
  const y = ctx.heightAt(x, z)
  const ch = ctx.chunkAt(x, z)
  const trim = '#dfd0a4'
  const inner = ctx.mixHex(col, '#1c1210', 0.35)
  ch.solid.box(x, y + 0.02, z, len, 0.05, wid, col, rot)
  ch.solid.box(x, y + 0.05, z, len * 0.82, 0.03, wid * 0.78, trim, rot)
  ch.solid.box(x, y + 0.07, z, len * 0.64, 0.03, wid * 0.56, inner, rot)
  ch.solid.box(x, y + 0.09, z, len * 0.24, 0.02, wid * 0.24, '#d8aa4a', rot)
}

/** Каменный колодец пустоши (живой, сухой, открытый или с цепью) */
function drawWastelandWell(
  ctx: CityCustomCtx,
  wx: number,
  wz: number,
  y: number,
  opts: {
    radius?: number
    dry?: boolean
    openOnly?: boolean
    hasBowl?: boolean
    hasChain?: boolean
    hasRoof?: boolean
    brackish?: boolean
    ringOnly?: boolean
  } = {}
): void {
  const ch = ctx.chunkAt(wx, wz)
  const R = opts.radius ?? 1.55
  const hWall = opts.openOnly ? 1.05 : 0.96

  // Каменная отмостка
  ch.solid.cyl(wx, y - 0.15, wz, R + 0.6, 0.24, 12, PAL.stoneDark)

  if (opts.ringOnly) {
    // Поверх существующего стандартного малого колодца: наращиваем мраморный венец и ставим кувшины
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2
      const sx = wx + Math.cos(a) * 1.46
      const sz = wz + Math.sin(a) * 1.46
      ch.solid.box(sx, y + 0.72, sz, 0.92, 0.34, 0.44, i % 2 ? PAL.marbleMid : PAL.stone, a + Math.PI / 2)
    }
    ch.solid.cyl(wx + 1.65, y + 0.08, wz + 0.55, 0.22, 0.55, 7, PAL.clay, 0.14)
    ch.solid.cyl(wx - 1.55, y + 0.08, wz - 0.45, 0.2, 0.46, 7, PAL.clayDark, 0.12)
    return
  }

  ch.solid.cyl(wx, y + 0.08, wz, R, hWall, 12, PAL.stone)
  // Венец из резных плит тёмного мрамора и песчаника
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const rx = wx + Math.cos(a) * (R * 0.88)
    const rz = wz + Math.sin(a) * (R * 0.88)
    const blockH = opts.dry && i % 5 === 0 ? 0.14 : 0.28
    ch.solid.box(rx, y + hWall, rz, (2 * Math.PI * R) / 12 + 0.05, blockH, 0.42, i % 2 === 0 ? PAL.marbleMid : PAL.stoneDark, a + Math.PI / 2)
  }

  if (opts.dry) {
    // Сухой колодец: песчаное дно внутри почти до половины
    ch.solid.cyl(wx, y + 0.48, wz, R * 0.76, 0.08, 12, PAL.sand)
  } else {
    // Вода внутри
    ch.solid.cyl(wx, y + hWall - 0.04, wz, R * 0.74, 0.05, 12, opts.brackish ? PAL.brackish : PAL.water)
  }

  if (opts.hasBowl) {
    // Сумиен: полная чаша воды на самом каменном венце для Пророка
    const bx = wx + R * 0.86
    const bz = wz
    ch.solid.cyl(bx, y + hWall + 0.28, bz, 0.44, 0.26, 10, PAL.bronze, 0.3)
    ch.solid.cyl(bx, y + hWall + 0.52, bz, 0.36, 0.03, 10, '#3e92b4')
  }

  if (opts.hasChain) {
    // Гхашала: каменная тумба, звеньевая цепь и бронзовая мерка
    const tx = wx + R + 1.05
    const tz = wz + 0.3
    ch.solid.box(tx, y + 0.08, tz, 0.7, 0.85, 0.7, PAL.marble)
    ch.solid.cyl(tx, y + 0.93, tz, 0.2, 0.34, 8, PAL.bronze, 0.18)
    for (let k = 0; k < 6; k++) {
      const f = k / 5
      ch.solid.box(wx + R * 0.86 + f * (tx - wx - R * 0.86), y + 0.9 + Math.sin(f * Math.PI) * -0.14, wz + f * 0.3, 0.2, 0.08, 0.12, '#3a3430', f * 0.7)
    }
  }

  if (!opts.openOnly) {
    for (const sd of [-1, 1]) {
      ch.solid.box(wx + sd * (R + 0.06), y + 0.08, wz, 0.16, 2.2, 0.16, PAL.timber)
    }
    ch.solid.box(wx, y + 2.2, wz, R * 2 + 0.4, 0.18, 0.18, PAL.timber)
    drawLyingCyl(ch.solid, wx - R * 0.65, y + 2.28, wz, wx + R * 0.65, y + 2.28, wz, 0.22, 8, PAL.rope)
    if (!opts.dry) ch.solid.box(wx, y + 1.15, wz, 0.08, 1.1, 0.08, PAL.rope)
    if (opts.hasRoof) {
      ch.roof.cyl(wx, y + 2.35, wz, R + 0.5, 1.05, 4, PAL.sandDark, 0, false, Math.PI / 4)
    }
  }
  if (!opts.dry) {
    ch.solid.cyl(wx + R + 0.45, y + 0.08, wz - 0.45, 0.22, 0.55, 7, PAL.clay, 0.14)
  }
}

/** 1. Гхашор: Руины Великого храма Наллы — самая крупная особая постройка */
function buildGreatTempleRuins(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, boxAtGround, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(26, m.L)
  const W = Math.max(20, m.W)
  const L2 = L / 2
  const W2 = W / 2
  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 901)

  // Грандиозный ступенчатый стилобат из тёмного мрамора (4 уступа, с глубоким фундаментом)
  const steps = 4
  const stepH = 0.82
  for (let i = 0; i < steps; i++) {
    const sl = L - i * 3.0
    const sw = W - i * 2.6
    const col = [PAL.marble, PAL.marbleMid, PAL.marbleLight, PAL.marbleMid][i]
    box(0, 0, -2.6 + i * stepH, sl, stepH + (i === 0 ? 2.6 : 0.05), sw, col)
  }
  const topY = steps * stepH

  // Выломы и песчаные наносы по углам и ступеням стилобата
  for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    box(su * (L2 - 2.4), sv * (W2 - 2.0), topY - 1.4, 4.4, 1.6, 3.8, PAL.sand)
  }
  box(L * 0.14, W2 - 1.1, -0.2, 6.4, 2.2, 3.2, PAL.sandDark)
  box(-L * 0.22, -W2 + 1.2, -0.2, 5.2, 1.8, 2.8, PAL.sand)

  // Разрушенные стены целлы из тёмного мрамора (рваные огрызки от взрыва культистов Хаоса)
  const cellL = L * 0.54
  const cellW = W * 0.44
  for (let i = 0; i < 6; i++) {
    const u = -cellL * 0.46 + (i * cellL * 0.92) / 5
    const hN = i === 2 || i === 3 ? 2.2 + R() * 1.4 : 4.2 + R() * 4.5
    const hS = i === 1 || i === 4 ? 1.8 + R() * 1.5 : 3.6 + R() * 4.8
    box(u, -cellW / 2, topY - 0.1, cellL / 6.4, hN, 1.35, i % 2 ? PAL.marble : PAL.marbleMid)
    box(u, cellW / 2, topY - 0.1, cellL / 6.4, hS, 1.35, i % 2 ? PAL.marbleMid : PAL.marbleLight)
  }
  // Торцы целлы: западный высокий обломок, восточный — взорванный проём
  box(-cellL / 2, -cellW * 0.18, topY - 0.1, 1.5, 8.6, cellW * 0.56, PAL.marble)
  box(-cellL / 2, cellW * 0.28, topY - 0.1, 1.5, 4.4, cellW * 0.36, PAL.marbleMid)
  box(cellL / 2, -cellW * 0.32, topY - 0.1, 1.4, 5.2, cellW * 0.28, PAL.marbleLight)
  box(cellL / 2, cellW * 0.3, topY - 0.1, 1.4, 3.1, cellW * 0.3, PAL.marble)

  // Расколотый алтарный камень и тёмная воронка в центре целлы
  cyl(0, 0, topY, 3.2, 0.25, 10, '#141117')
  box(-0.7, 0.2, topY + 0.1, 2.2, 1.1, 1.5, PAL.marbleCrack, 0.24)
  box(1.1, -0.3, topY + 0.1, 1.4, 0.85, 1.1, PAL.marble, -0.45)

  // Массивные колонны по периметру (часть стоит обломанной, часть повалена на ступени и землю)
  const nU = 7
  const nV = 5
  const cL = L * 0.72
  const cW = W * 0.68
  const colPositions: { u: number; v: number; standing: boolean; h: number }[] = []
  for (let i = 0; i < nU; i++) {
    const u = -cL / 2 + (i * cL) / (nU - 1)
    colPositions.push({ u, v: -cW / 2, standing: i % 3 !== 1, h: 3.4 + (i % 4) * 1.9 })
    colPositions.push({ u, v: cW / 2, standing: i % 2 === 0, h: 2.8 + ((i + 2) % 4) * 2.0 })
  }
  for (let j = 1; j < nV - 1; j++) {
    const v = -cW / 2 + (j * cW) / (nV - 1)
    colPositions.push({ u: -cL / 2, v, standing: true, h: 6.5 + (j % 2) * 2.2 })
    colPositions.push({ u: cL / 2, v, standing: j === 2, h: 3.8 + j * 1.1 })
  }

  for (let i = 0; i < colPositions.length; i++) {
    const p = colPositions[i]
    const baseCol = i % 2 ? PAL.marble : PAL.marbleMid
    cyl(p.u, p.v, topY - 0.1, 0.95, 0.65, 8, PAL.marbleLight)
    if (p.standing) {
      cyl(p.u, p.v, topY + 0.5, 0.72, p.h, 8, baseCol, 0.64)
      if (p.h > 7.5) {
        box(p.u, p.v, topY + 0.5 + p.h, 1.9, 0.55, 1.9, PAL.marbleLight)
      }
    } else {
      // Короткий сломанный пенёк на базе
      cyl(p.u, p.v, topY + 0.5, 0.72, 0.9 + (i % 3) * 0.45, 8, baseCol, 0.68)
      // Поваленная и расколотая рядом колонна (2 секции барабана)
      const dirA = m.rot + (p.v < 0 ? -Math.PI / 2 : Math.PI / 2) + (R() - 0.5) * 0.65
      const sx0 = X(p.u, p.v) + Math.cos(dirA) * 1.6
      const sz0 = Z(p.u, p.v) + Math.sin(dirA) * 1.6
      const sy0 = m.y + topY + 0.55
      const ch = ctx.chunkAt(sx0, sz0)
      const sx1 = sx0 + Math.cos(dirA) * 3.1
      const sz1 = sz0 + Math.sin(dirA) * 3.1
      const sy1 = Math.max(ctx.heightAt(sx1, sz1) + 0.65, m.y + topY - 1.2)
      drawLyingCyl(ch.solid, sx0, sy0, sz0, sx1, sy1, sz1, 0.64, 8, PAL.marble)
      // Второй расколотый кусок чуть дальше под углом
      const sx2 = sx1 + Math.cos(dirA + 0.28) * 0.9
      const sz2 = sz1 + Math.sin(dirA + 0.28) * 0.9
      const sx3 = sx2 + Math.cos(dirA + 0.28) * 2.5
      const sz3 = sz2 + Math.sin(dirA + 0.28) * 2.5
      drawLyingCyl(ch.solid, sx2, ctx.heightAt(sx2, sz2) + 0.6, sz2, sx3, ctx.heightAt(sx3, sz3) + 0.58, sz3, 0.6, 8, PAL.marbleLight)
    }
  }

  // Уцелевший фрагмент архитрава на западной паре колонн
  box(-cL / 2, 0, topY + 8.6, 1.85, 1.2, cW * 0.56, PAL.marbleMid)

  // Россыпь крупных обломков тёмного мрамора вокруг стилобата
  const debrisCount = ctx.mobile ? 10 : 20
  for (let i = 0; i < debrisCount; i++) {
    const side = i % 4
    const du = side < 2 ? (R() - 0.5) * L : (side === 2 ? -1 : 1) * (L2 + 0.6 + R() * 1.1)
    const dv = side < 2 ? (side === 0 ? -1 : 1) * (W2 + 0.6 + R() * 1.1) : (R() - 0.5) * W
    const wx = X(du, dv)
    const wz = Z(du, dv)
    if (ctx.gridAt(wx, wz) !== 0) continue
    boxAtGround(du, dv, -0.2, 0.95 + R() * 1.3, 0.65 + R() * 0.9, 0.85 + R() * 1.1, MARBLE_SPOLIA[i % MARBLE_SPOLIA.length], R() * 3)
  }

  blockArea(-L2, 0, L2, 0, W + 2)
  return m.y + topY + 10.2
}

/** 2. Гхашор: Разбитая крепость Шакалов с проломами, колодцем 40 локтей и свисающей верёвкой */
function buildJackalsFortress(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(20, m.L)
  const W = Math.max(16, m.W)
  const L2 = L / 2
  const W2 = W / 2
  const hWall = 6.2

  // Песчано-каменный двор
  box(0, 0, -2.0, L + 1.2, 2.2, W + 1.2, PAL.sandDark)

  // Стены крепости: с широким рваным проломом на передней (южной +v) стене и вторым проломом сбоку
  // Северная (-v) целая с зубцами
  box(0, -W2, -1.5, L, hWall + 1.5, 1.7, PAL.stone)
  for (let u = -L2 + 1; u < L2 - 0.5; u += 2.2) box(u, -W2, hWall, 1.1, 0.9, 1.75, PAL.stoneDark)

  // Восточная (+u) и западная (-u) стены с обвалами
  box(-L2, 0, -1.5, 1.7, hWall + 1.5, W, PAL.stone)
  box(L2, -W * 0.24, -1.5, 1.7, hWall + 1.5, W * 0.45, PAL.stone)
  box(L2, W * 0.28, -1.5, 1.7, hWall * 0.48 + 1.5, W * 0.36, PAL.stoneDark) // боковой пролом

  // Передняя (+v) стена: слева и справа устои, посередине — пролом с завалом камней
  box(-L * 0.32, W2, -1.5, L * 0.34, hWall + 1.5, 1.75, PAL.stone)
  box(L * 0.32, W2, -1.5, L * 0.34, hWall + 1.5, 1.75, PAL.stone)
  box(0, W2, -1.5, L * 0.34, 2.6, 1.85, PAL.stoneDark) // остаток нижней кладки в проломе
  // Завалы рухнувших камней у проломов
  for (let k = -2; k <= 2; k++) {
    box(k * 1.15, W2 + 0.6 + Math.abs(k) * 0.25, -0.2, 1.35, 0.75 + (2 - Math.abs(k)) * 0.3, 1.3, k % 2 ? PAL.marbleMid : PAL.stoneDark, k * 0.4)
  }

  // Угловые башни: три уцелевших / потрёпанных и одна обрушенная наполовину (юго-восточная)
  for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const broken = su > 0 && sv > 0
    const bh = broken ? hWall * 0.58 : hWall + 2.6
    cyl(su * L2, sv * W2, -1.5, 2.35, bh + 1.5, 10, broken ? PAL.stoneDark : PAL.stone)
    if (broken) {
      box(su * (L2 + 1.4), sv * (W2 + 1.1), -0.3, 2.2, 1.1, 2.0, PAL.sand)
    } else {
      for (let q = 0; q < 6; q++) {
        const a = (q / 6) * Math.PI * 2
        box(su * L2 + Math.cos(a) * 2.1, sv * W2 + Math.sin(a) * 2.1, bh, 0.9, 0.8, 0.5, PAL.stoneDark, a)
      }
    }
  }

  // Свисающая верёвка со стены (левая целая часть передней стены + боковая западная)
  const nxFront = -Math.sin(m.rot)
  const nzFront = Math.cos(m.rot)
  drawHangingRope(ctx, X(-L * 0.28, W2 + 0.85), Z(-L * 0.28, W2 + 0.85), m.y + hWall + 0.1, m.y + 0.25, nxFront, nzFront, m.rot)

  // Во дворе: глубокий колодец в сорок локтей и шатровый полог ватаги
  const wX = X(-L * 0.16, -W * 0.08)
  const wZ = Z(-L * 0.16, -W * 0.08)
  drawWastelandWell(ctx, wX, wZ, m.y + 0.2, { radius: 1.75 })
  drawTent(ctx, X(L * 0.18, -W * 0.15), m.y + 0.2, Z(L * 0.18, -W * 0.15), 2.8, 2.6, '#5c4e3e', m.rot + 0.3, false)

  // Шест со знаменем Шакалов на северо-западной башне
  box(-L2, -W2, hWall + 2.6, 0.16, 4.2, 0.16, PAL.timber)
  box(-L2 + 0.9, -W2, hWall + 5.8, 1.8, 1.1, 0.06, '#2a2228')

  blockArea(-L2, 0, L2, 0, W + 2)
  return m.y + hWall + 6.5
}

/** 3. Пепила: Три каменных колодца (1 живой, 2 сухих) */
function buildPepilaThreeWells(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(16, m.L)
  const W = Math.max(12, m.W)

  // Старая мощёная площадка со следами песчаных заносов
  box(0, 0, -1.2, L, 1.35, W, PAL.stoneDark)
  box(L * 0.22, W * 0.16, 0.1, L * 0.45, 0.22, W * 0.5, PAL.sand)

  // 1 живой колодец (с водой и воротом)
  drawWastelandWell(ctx, X(-L * 0.26, -W * 0.06), Z(-L * 0.26, -W * 0.06), m.y + 0.15, { radius: 1.68 })
  // 2 сухих колодца (засыпаны песком)
  drawWastelandWell(ctx, X(L * 0.08, W * 0.14), Z(L * 0.08, W * 0.14), m.y + 0.15, { radius: 1.5, dry: true, openOnly: true })
  drawWastelandWell(ctx, X(L * 0.28, -W * 0.18), Z(L * 0.28, -W * 0.18), m.y + 0.15, { radius: 1.45, dry: true, openOnly: true })

  // Покосившаяся перекладина у сухого и кувшины у живого
  cyl(-L * 0.26 + 2.1, -W * 0.06 + 1.1, 0.15, 0.24, 0.65, 7, PAL.clay, 0.14)
  cyl(-L * 0.26 - 2.0, -W * 0.06 + 1.2, 0.15, 0.22, 0.55, 7, PAL.clayDark, 0.13)

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + 3.2
}

/** 4. Пепила: Пустые арки руин с засыпанными песком основаниями */
function buildPepilaEmptyArches(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, blockArea } = makeLocal(ctx, m)
  const L = Math.max(22, m.L)
  const W = Math.max(14, m.W)

  // Песчаные дюны, захлестнувшие основание руин
  box(0, 0, -1.0, L + 1, 1.4, W + 1, PAL.sand)
  box(-L * 0.18, W * 0.18, 0.3, L * 0.55, 0.9, W * 0.45, PAL.sandDark)

  // Две параллельные линии пустых арок (часть пролётов разрушена)
  for (const rv of [-W * 0.24, W * 0.24]) {
    const nSpan = 3
    const spLen = (L * 0.78) / nSpan
    for (let i = 0; i < nSpan; i++) {
      const u = -L * 0.39 + (i + 0.5) * spLen
      const cx = X(u, rv)
      const cz = Z(u, rv)
      drawEmptyArch(ctx, cx, cz, ctx.heightAt(cx, cz), m.rot, spLen * 0.88, 6.2, i === 1 && rv > 0)
    }
  }
  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + 8.0
}

/** 5. Гхашаор: Крытая купольная цистерна времён Джакасты */
function buildGhashaorCistern(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(18, m.L)
  const W = Math.max(16, m.W)
  const side = Math.min(L, W) * 0.72
  const wallH = 4.6

  // Ступенчатая платформа
  box(0, 0, -1.6, side + 4.0, 1.9, side + 4.0, PAL.stoneDark)
  box(0, 0, 0.3, side + 2.0, 0.5, side + 2.0, PAL.marbleMid)
  // Основной корпус цистерны со слепыми контрфорсами
  box(0, 0, 0.8, side, wallH, side, PAL.stone)
  box(0, 0, 0.8 + wallH, side + 0.7, 0.55, side + 0.7, PAL.marble)
  for (let k = -1; k <= 1; k++) {
    box(k * (side * 0.32), -side / 2 - 0.25, 0.8, 0.9, wallH * 0.9, 0.5, PAL.stoneDark)
    box(-side / 2 - 0.25, k * (side * 0.32), 0.8, 0.5, wallH * 0.9, 0.9, PAL.stoneDark)
    box(side / 2 + 0.25, k * (side * 0.32), 0.8, 0.5, wallH * 0.9, 0.9, PAL.stoneDark)
  }

  // Большой ребристый купол из ярусов колец
  const domeY = 0.8 + wallH + 0.55
  const domeR = side * 0.46
  const steps = 6
  for (let i = 0; i < steps; i++) {
    const a0 = (i / steps) * (Math.PI / 2)
    const a1 = ((i + 1) / steps) * (Math.PI / 2)
    const r0 = Math.cos(a0) * domeR
    const r1 = Math.max(0.15, Math.cos(a1) * domeR)
    const y0 = domeY + Math.sin(a0) * domeR * 0.82
    const hS = (Math.sin(a1) - Math.sin(a0)) * domeR * 0.82
    cyl(0, 0, y0, r0, hS, 14, i % 2 ? PAL.stone : PAL.clay, r1, false)
  }
  // Верхний световой/вентиляционный фонарь купола
  cyl(0, 0, domeY + domeR * 0.8, 1.25, 1.3, 8, PAL.marbleMid)
  cyl(0, 0, domeY + domeR * 0.8 + 1.3, 1.45, 0.7, 8, PAL.bronze, 0.05)

  // Глубокий входной портал в сторону +v и ковёр Харуна у входа
  box(0, side / 2 + 0.7, 0.8, 4.2, 3.6, 1.8, PAL.marbleMid)
  box(0, side / 2 + 1.55, 0.8, 2.4, 2.7, 0.3, '#0b0a0d')
  drawCarpet(ctx, X(0, side / 2 + 3.1), Z(0, side / 2 + 3.1), 3.4, 2.2, CARPETS[0], m.rot)
  cyl(2.2, side / 2 + 2.2, 0.3, 0.25, 0.65, 7, PAL.clay, 0.14)

  blockArea(-L / 2, 0, L / 2, 0, W + 2)
  return m.y + domeY + domeR + 2.2
}

/** 6. Гхашаор: Лагерь шейхов (цветные ковры на земле и шатры вокруг) */
function buildSheikhsCamp(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(20, m.L)
  const W = Math.max(16, m.W)

  box(0, 0, -1.0, L, 1.05, W, PAL.sandDark)

  // Главный ковёр собраний и 4 цветных ковра вокруг кострища
  drawCarpet(ctx, X(0, 1.2), Z(0, 1.2), 6.4, 4.4, CARPETS[0], m.rot)
  drawCarpet(ctx, X(-4.5, -1.8), Z(-4.5, -1.8), 3.6, 2.4, CARPETS[1], m.rot + 0.35)
  drawCarpet(ctx, X(4.6, -1.4), Z(4.6, -1.4), 3.6, 2.4, CARPETS[2], m.rot - 0.3)
  drawCarpet(ctx, X(-3.2, 4.6), Z(-3.2, 4.6), 3.4, 2.2, CARPETS[3], m.rot + 0.15)
  drawCarpet(ctx, X(3.6, 4.4), Z(3.6, 4.4), 3.4, 2.2, CARPETS[4], m.rot - 0.2)

  // Посередине — каменная чаша-очаг
  cyl(0, 1.2, 0.1, 0.85, 0.42, 10, PAL.marble)
  glow(0, 1.2, 0.5, 0.75, 0.28, 0.75, 0, true)

  // Главный шатёр шейха на заднем крае + шатры свиты полукругом
  drawTent(ctx, X(0, -W * 0.26), m.y + 0.05, Z(0, -W * 0.26), 3.2, 4.2, SHEIKH_TENTS[0], m.rot, false)
  const ringPts: [number, number, number][] = [
    [-L * 0.34, -W * 0.12, 0.5],
    [L * 0.34, -W * 0.12, -0.5],
    [-L * 0.32, W * 0.24, 1.1],
    [L * 0.32, W * 0.24, -1.1]
  ]
  ringPts.forEach(([u, v, rOff], idx) => {
    drawTent(ctx, X(u, v), m.y + 0.05, Z(u, v), 2.1, 2.6, SHEIKH_TENTS[(idx + 1) % SHEIKH_TENTS.length], m.rot + rOff, true)
  })

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + 4.8
}

/** 7. Войель: Караванный колодец, ковры и столб с ценой ведра углём */
function buildVoielWell(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, blockArea } = makeLocal(ctx, m)
  const L = Math.max(15, m.L)
  const W = Math.max(13, m.W)

  box(0, 0, -1.0, L, 1.1, W, PAL.sandDark)
  drawWastelandWell(ctx, X(-1.2, -0.5), Z(-1.2, -0.5), m.y + 0.1, { radius: 1.75 })

  // Каменная поилка для верблюдов рядом
  box(-4.2, -0.8, 0.1, 2.6, 0.65, 1.1, PAL.stone)
  box(-4.2, -0.8, 0.68, 2.2, 0.08, 0.75, PAL.water)

  // Цветные ковры караванного базара на земле
  drawCarpet(ctx, X(3.2, 2.2), Z(3.2, 2.2), 3.8, 2.5, CARPETS[2], m.rot + 0.18)
  drawCarpet(ctx, X(-2.4, 3.2), Z(-2.4, 3.2), 3.4, 2.2, CARPETS[0], m.rot - 0.25)
  drawCarpet(ctx, X(3.6, -2.5), Z(3.6, -2.5), 3.2, 2.2, CARPETS[1], m.rot + 0.4)

  // Высокий столб с доской цены ведра (угольные записи и перечёркивания)
  const px = 4.6
  const pz = 0.2
  box(px, pz, 0.1, 0.26, 3.8, 0.26, PAL.timber)
  box(px, pz + 0.15, 2.35, 1.65, 1.15, 0.14, PAL.chalk)
  for (let row = 0; row < 3; row++) {
    box(px, pz + 0.24, 2.55 + row * 0.28, 1.25, 0.08, 0.03, PAL.charcoal)
  }
  // Косое перечёркивание старой цены
  box(px, pz + 0.26, 2.68, 1.35, 0.08, 0.03, PAL.charcoal, 0.45)

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + 4.2
}

/** 8. Чероель: Каменоломня на уступе, штабеля тёмно-мраморных блоков и вороты */
function buildCheroelQuarry(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, blockArea } = makeLocal(ctx, m)
  const L = Math.max(22, m.L)
  const W = Math.max(16, m.W)

  box(0, 0, -1.6, L, 1.8, W, PAL.stoneDark)

  // Ступенчатый уступ забоя тёмного мрамора (3 резких террасы сзади)
  for (let t = 0; t < 3; t++) {
    const hT = 1.8 + t * 1.9
    box(0, -W * 0.28 - t * 1.1, 0.1, L * (0.9 - t * 0.08), hT, 2.6, [PAL.marble, PAL.marbleMid, PAL.marbleLight][t])
  }

  // Штабеля выпиленных тёмно-мраморных блоков внизу
  for (let st = 0; st < 3; st++) {
    const su = -L * 0.28 + st * 4.2
    const sv = W * 0.18
    for (let row = 0; row < (st === 1 ? 3 : 2); row++) {
      for (let b = 0; b < 2; b++) {
        box(su + (b - 0.5) * 1.45, sv, 0.2 + row * 0.92, 1.3, 0.85, 2.0, (row + b) % 2 ? PAL.marble : PAL.marbleMid)
      }
    }
  }

  // Два подъёмных деревянных ворота / крана-стрелы на уступе
  for (const ku of [-L * 0.24, L * 0.22]) {
    box(ku, -W * 0.06, 0.2, 0.36, 5.4, 0.36, PAL.timber)
    box(ku + 1.4, -W * 0.06, 5.2, 3.4, 0.28, 0.28, PAL.timber, 0.22)
    const wx0 = X(ku - 0.8, -W * 0.06 - 0.55)
    const wz0 = Z(ku - 0.8, -W * 0.06 - 0.55)
    const wx1 = X(ku - 0.8, -W * 0.06 + 0.55)
    const wz1 = Z(ku - 0.8, -W * 0.06 + 0.55)
    drawLyingCyl(ctx.chunkAt(wx0, wz0).solid, wx0, m.y + 1.25, wz0, wx1, m.y + 1.25, wz1, 0.35, 8, PAL.rope)
    box(ku + 2.6, -W * 0.06, 2.4, 0.08, 2.9, 0.08, PAL.rope)
    box(ku + 2.6, -W * 0.06, 1.3, 1.15, 0.9, 1.15, PAL.marbleLight)
  }

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + 6.4
}

/** 9. Чероель: Подземная цистерна под каменоломней */
function buildCheroelCistern(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(12, m.L)
  const W = Math.max(10, m.W)

  box(0, 0, -1.2, L, 1.35, W, PAL.stoneDark)
  // Низкий каменный свод входа и ступени, уходящие под землю
  box(0, -W * 0.14, 0.15, 5.6, 2.8, 5.2, PAL.marbleMid)
  cyl(0, -W * 0.14, 2.95, 2.8, 1.3, 10, PAL.stone, 0.9, false)
  box(0, W * 0.15, 0.15, 3.0, 2.1, 0.35, '#09090d')
  // Ворот у люка и пара мраморных блоков
  for (const sd of [-1.4, 1.4]) box(sd, W * 0.24, 0.15, 0.16, 2.1, 0.16, PAL.timber)
  box(0, W * 0.24, 2.2, 3.1, 0.18, 0.18, PAL.timber)
  box(3.8, 0.8, 0.15, 1.6, 0.95, 1.2, PAL.marble)

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + 4.4
}

/** 10. Тениань: Гавань и пристань людоящеров (без огней!) */
function buildTenianHarbor(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(16, m.L)
  const W = Math.max(12, m.W)

  // Свайный помост из тёмного дерева и тростника
  for (let u = -L * 0.42; u <= L * 0.42; u += 3.2) {
    for (const v of [-W * 0.34, W * 0.34]) {
      box(u, v, -2.5, 0.32, 3.8, 0.32, PAL.timber)
    }
  }
  box(0, 0, 1.25, L * 0.92, 0.26, W * 0.82, '#62482c')

  // Свайная тростниковая хижина скупщика должников (СТРОГО без glow!)
  const hw = L * 0.46
  const hd = W * 0.48
  box(-L * 0.14, -W * 0.08, 1.5, hw, 2.5, hd, PAL.reed)
  box(-L * 0.14, -W * 0.08, 2.4, hw + 0.15, 0.16, hd + 0.15, PAL.reedDark)
  cyl(-L * 0.14, -W * 0.08, 4.0, Math.max(hw, hd) * 0.72, 2.1, 4, PAL.reedDark, 0.1, false, Math.PI / 4)
  // Связки раковин на шесте и сушилка
  box(L * 0.28, W * 0.16, 1.5, 0.12, 2.6, 0.12, PAL.timber)
  box(L * 0.28, W * 0.16, 3.6, 1.1, 0.12, 0.12, PAL.timber)

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + 6.2
}

/** 11. Гхашала: Соляные чеки на побережье */
function buildSaltPansComplex(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(18, m.L)
  const W = Math.max(14, m.W)

  box(0, 0, -1.2, L + 0.8, 1.35, W + 0.8, PAL.sandDark)
  // Сетка 3×2 квадратных соляных чеков
  const cols = 3
  const rows = 2
  const cellS = Math.min((L - 3) / cols, (W - 2.5) / rows) - 0.5
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const u = (i - 1) * (cellS + 0.85)
      const v = (j - 0.5) * (cellS + 0.85)
      box(u, v, 0.12, cellS + 0.4, 0.36, cellS + 0.4, PAL.stoneDark)
      box(u, v, 0.38, cellS - 0.2, 0.1, cellS - 0.2, (i + j) % 2 ? PAL.salt : PAL.saltCrust)
    }
  }
  // Пирамидки сгребённой соли и сарай-весы Матерей
  cyl(L * 0.34, W * 0.3, 0.15, 0.95, 1.25, 8, PAL.salt, 0.08)
  cyl(L * 0.22, W * 0.34, 0.15, 0.72, 0.95, 8, PAL.saltCrust, 0.06)

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + 2.2
}

/** 12. Скорбиен: Загон для ездовых варанов среди серых кожаных шатров */
function buildVaranPen(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(16, m.L)
  const W = Math.max(13, m.W)
  const L2 = L / 2
  const W2 = W / 2

  box(0, 0, -1.0, L, 1.1, W, PAL.sand)
  // Ограда из тёмных брёвен и костяных столбов
  const step = 1.65
  for (let u = -L2 + 0.5; u <= L2 - 0.5; u += step) {
    for (const sv of [-W2 + 0.3, W2 - 0.3]) {
      if (sv > 0 && Math.abs(u) < 1.6) continue // ворота загона
      cyl(u, sv, 0.1, 0.18, 1.9, 6, PAL.timber)
    }
  }
  for (let v = -W2 + 0.5; v <= W2 - 0.5; v += step) {
    for (const su of [-L2 + 0.3, L2 - 0.3]) {
      cyl(su, v, 0.1, 0.18, 1.9, 6, PAL.timber)
    }
  }
  // Поперечины и костяные выступы по углам
  for (const sv of [-W2 + 0.3, W2 - 0.3]) box(0, sv, 1.15, L - 0.8, 0.14, 0.14, PAL.timber)
  for (const su of [-L2 + 0.3, L2 - 0.3]) box(su, 0, 1.15, 0.14, 0.14, W - 0.8, PAL.timber)
  for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    cyl(su * (L2 - 0.3), sv * (W2 - 0.3), 1.9, 0.15, 0.85, 5, PAL.chalk, 0.04)
  }

  // Кожаный теневой навес и поилка
  box(-L * 0.25, -W * 0.22, 2.2, 5.2, 0.12, 3.6, GREY_TENTS[0])
  box(L * 0.25, -W * 0.2, 0.1, 2.2, 0.55, 1.0, PAL.stone)
  box(L * 0.25, -W * 0.2, 0.58, 1.8, 0.08, 0.7, PAL.water)

  // Три крупных варана в загоне (вытянутое тело, лапы, гребень, голова, хвост)
  const varans: [number, number, number][] = [
    [-2.5, 1.4, 0.35],
    [1.8, 0.6, -0.8],
    [-0.4, -1.6, 2.1]
  ]
  for (const [vu, vv, vr] of varans) {
    const col = '#4a5a3a'
    const dark = '#36422a'
    box(vu, vv, 0.42, 2.4, 0.55, 0.82, col, vr) // тело
    box(vu + Math.cos(vr) * 1.4, vv + Math.sin(vr) * 1.4, 0.58, 0.85, 0.42, 0.56, dark, vr) // голова
    box(vu - Math.cos(vr) * 1.8, vv - Math.sin(vr) * 1.8, 0.28, 1.8, 0.28, 0.34, dark, vr) // хвост
    box(vu, vv, 0.96, 1.8, 0.24, 0.14, '#7a6842', vr) // спинной гребень
    for (const [lu, lv] of [[-0.7, -0.55], [0.7, -0.55], [-0.7, 0.55], [0.7, 0.55]] as const) {
      const rx = vu + lu * Math.cos(vr) - lv * Math.sin(vr)
      const rz = vv + lu * Math.sin(vr) + lv * Math.cos(vr)
      box(rx, rz, 0.1, 0.28, 0.45, 0.28, dark, vr)
    }
  }

  blockArea(-L2, 0, L2, 0, W + 1.5)
  return m.y + 3.2
}

/** 13. Сумиен: Открытый колодец Ждущих с чашей воды на каменном венце */
function buildSumienWell(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(14, m.L)
  const W = Math.max(12, m.W)

  // Открытая круглая вымощенная площадка (без крыши, навесов и стен)
  cyl(0, 0, -0.6, Math.min(L, W) * 0.42, 0.72, 18, PAL.stoneDark)
  drawWastelandWell(ctx, m.x, m.z, m.y + 0.12, {
    radius: 2.05,
    dry: true,
    openOnly: true,
    hasBowl: true
  })
  // Низкие каменные скамьи общины вокруг колодца
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.45
    box(Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0.12, 2.2, 0.45, 0.65, PAL.stone, a + Math.PI / 2)
  }

  blockArea(-L / 2, 0, L / 2, 0, W + 1.2)
  return m.y + 2.4
}

/** 14. Прочие пустынные особые постройки (Морор, Гхашоище, Кроваен, Гхашиен, Сумаель) */
function buildMinorRuinedLandmark(ctx: CityCustomCtx, m: CustomMonInfo, mode: 'moror' | 'shrine' | 'broken' | 'post'): number {
  const { X, Z, box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(14, m.L)
  const W = Math.max(12, m.W)

  box(0, 0, -1.2, L, 1.35, W, PAL.stoneDark)
  if (mode === 'moror') {
    box(-L * 0.25, -W * 0.2, 0.15, L * 0.42, 5.2, 1.4, PAL.stone)
    box(-L * 0.42, 0, 0.15, 1.4, 4.4, W * 0.75, PAL.stoneDark)
    box(L * 0.26, W * 0.2, 0.15, 3.6, 6.2, 3.6, PAL.stone)
    drawWastelandWell(ctx, X(0.5, 0.5), Z(0.5, 0.5), m.y + 0.15, { radius: 1.4, dry: true })
  } else if (mode === 'broken') {
    // Кроваен: одна высокая уцелевшая стена святилища с нишей
    box(0, -W * 0.22, 0.15, L * 0.72, 6.4, 1.35, PAL.marbleMid)
    box(0, -W * 0.22, 6.55, L * 0.44, 1.4, 1.35, PAL.marble)
    box(0, W * 0.16, 0.15, L * 0.65, 0.65, W * 0.55, PAL.stone)
    drawWastelandWell(ctx, X(0, W * 0.18), Z(0, W * 0.18), m.y + 0.15, { radius: 1.35, dry: true, openOnly: true })
  } else if (mode === 'shrine') {
    // Гхашоище: уцелевшая молельня из тёмного мрамора и святой колодец
    box(-L * 0.18, 0, 0.15, L * 0.46, 3.8, W * 0.56, PAL.marbleMid)
    cyl(-L * 0.18, 0, 3.95, W * 0.34, 1.6, 8, PAL.stone, 0.2)
    drawWastelandWell(ctx, X(L * 0.24, 0), Z(L * 0.24, 0), m.y + 0.15, { radius: 1.48 })
  } else {
    // Гхашиен, Сумаель: остатки старого имперского поста + колодец
    box(-L * 0.22, -W * 0.14, 0.15, 5.4, 5.6, 5.4, '#8e7358')
    box(-L * 0.22, -W * 0.14, 5.75, 2.8, 1.6, 5.4, '#7a624a')
    drawTent(ctx, X(L * 0.22, -W * 0.14), m.y + 0.15, Z(L * 0.22, -W * 0.14), 2.5, 2.7, LEATHER_TENTS[0], m.rot, false)
    drawWastelandWell(ctx, X(0.5, W * 0.24), Z(0.5, W * 0.24), m.y + 0.15, { radius: 1.45 })
  }

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + 7.2
}

export function customMonSize(name: string, _N: number, style: string): [number, number] | null {
  if (style !== 'nall') return null
  if (/руины великого храма/i.test(name)) return [58, 44] // крупнейшая особая постройка!
  if (/пустые арки пепилы/i.test(name)) return [34, 24]
  if (/лагерь шейхов/i.test(name)) return [32, 24]
  if (/каменоломня мраморщиков/i.test(name)) return [32, 24]
  if (/разбитая крепость шакалов/i.test(name)) return [30, 24]
  if (/купольная цистерна/i.test(name)) return [28, 24]
  if (/соляные чеки/i.test(name)) return [28, 22]
  if (/полуразрушенная крепость морор/i.test(name)) return [28, 22]
  if (/загон для варанов/i.test(name)) return [26, 20]
  if (/три каменных колодца/i.test(name)) return [24, 18]
  if (/пристань людоящеров/i.test(name)) return [24, 18]
  if (/остатки имперского поста/i.test(name)) return [24, 18]
  if (/караванный колодец/i.test(name)) return [22, 18]
  if (/святой колодец и молельня|обломок святилища/i.test(name)) return [22, 16]
  if (/открытый колодец ждущих/i.test(name)) return [20, 18]
  if (/подземная цистерна/i.test(name)) return [20, 16]
  if (/сол[её]ный родник|родник на цепи|колодец пепельных/i.test(name)) return [18, 16]
  return null
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  const slug = slugOfSeed(ctx.seedName)
  const n = m.name || ''

  if (/руины великого храма/i.test(n)) return buildGreatTempleRuins(ctx, m)
  if (/разбитая крепость шакалов/i.test(n) || (slug === 'ghashor' && m.kind === 'castle')) return buildJackalsFortress(ctx, m)
  if (/три каменных колодца/i.test(n)) return buildPepilaThreeWells(ctx, m)
  if (/пустые арки пепилы/i.test(n)) return buildPepilaEmptyArches(ctx, m)
  if (/купольная цистерна/i.test(n)) return buildGhashaorCistern(ctx, m)
  if (/лагерь шейхов/i.test(n)) return buildSheikhsCamp(ctx, m)
  if (/караванный колодец/i.test(n)) return buildVoielWell(ctx, m)
  if (/каменоломня мраморщиков/i.test(n)) return buildCheroelQuarry(ctx, m)
  if (/подземная цистерна/i.test(n)) return buildCheroelCistern(ctx, m)
  if (/пристань людоящеров/i.test(n)) return buildTenianHarbor(ctx, m)
  if (/сол[её]ный родник/i.test(n)) {
    drawWastelandWell(ctx, m.x, m.z, m.y + 0.1, { radius: 1.85, openOnly: true, brackish: true })
    ctx.blockProp(m.x, m.z, 2.2)
    return m.y + 2.2
  }
  if (/соляные чеки/i.test(n)) return buildSaltPansComplex(ctx, m)
  if (/родник на цепи/i.test(n)) {
    drawWastelandWell(ctx, m.x, m.z, m.y + 0.1, { radius: 1.7, openOnly: true, hasChain: true })
    ctx.blockProp(m.x, m.z, 2.6)
    return m.y + 2.4
  }
  if (/загон для варанов/i.test(n)) return buildVaranPen(ctx, m)
  if (/колодец пепельных/i.test(n)) {
    drawWastelandWell(ctx, m.x, m.z, m.y + 0.1, { radius: 1.75 })
    ctx.blockProp(m.x, m.z, 2.2)
    return m.y + 2.8
  }
  if (/открытый колодец ждущих/i.test(n) || slug === 'sumien') return buildSumienWell(ctx, m)
  if (/полуразрушенная крепость морор/i.test(n)) return buildMinorRuinedLandmark(ctx, m, 'moror')
  if (/святой колодец и молельня/i.test(n)) return buildMinorRuinedLandmark(ctx, m, 'shrine')
  if (/обломок святилища/i.test(n)) return buildMinorRuinedLandmark(ctx, m, 'broken')
  if (/остатки имперского поста/i.test(n)) return buildMinorRuinedLandmark(ctx, m, 'post')
  return null
}

/** Проверка: точка свободна от домов, стен, воды, дорог и площадей */
function isClearSpot(ctx: CityCustomCtx, x: number, z: number, rad: number): boolean {
  if (x < 6 || z < 6 || x > ctx.W - 6 || z > ctx.H - 6) return false
  for (const [ox, oz] of [[0, 0], [rad, 0], [-rad, 0], [0, rad], [0, -rad]] as const) {
    const px = x + ox
    const pz = z + oz
    if (ctx.gridAt(px, pz) !== 0) return false
    if (ctx.heightAt(px, pz) < 0.35) return false
  }
  for (const sq of ctx.squares) if (ctx.pointIn([x, z], sq)) return false
  const segDist = (a: P2, b: P2): number => {
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)))
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)
  }
  for (const r of ctx.roads) {
    for (let i = 1; i < r.r.length; i++) if (segDist(r.r[i - 1], r.r[i]) < r.w / 2 + rad + 1.2) return false
  }
  for (const w of ctx.walls) {
    for (let i = 0; i < w.r.length; i++) if (segDist(w.r[i], w.r[(i + 1) % w.r.length]) < w.w / 2 + rad + 1.8) return false
  }
  return true
}

/** Тёмный мрамор в стенах лачуг (сполии) во всех поселениях Пустоши Наллы */
function addDarkMarbleSpolia(ctx: CityCustomCtx, slug: string): void {
  const heavy = new Set(['gluhoen', 'kroviar', 'sumaische', 'mglaische', 'cheroische', 'pepila', 'ghashor', 'cheroel'])
  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 3313)
  const stride = ctx.mobile ? 2 : 1

  for (let idx = 0; idx < ctx.blds.length; idx += stride) {
    const b = ctx.blds[idx]
    if (b.special || ctx.marks.has(idx) || b.r.length < 3) continue
    const ctr = ctx.centerOf(b.r)
    // Снесённые дома (улицами или монументами) имеют gridAt !== idx + 1
    if (ctx.gridAt(ctr[0], ctr[1]) !== idx + 1) continue
    if (!heavy.has(slug) && R() > 0.78) continue

    const y = ctx.heightAt(ctr[0], ctr[1])
    if (y < 0.1) continue
    const ch = ctx.chunkAt(ctr[0], ctr[1])
    const orient = ctx.areaOf(b.r) > 0 ? 1 : -1

    let placed = 0
    for (let i = 0; i < b.r.length && placed < 4; i++) {
      const a = b.r[i]
      const c = b.r[(i + 1) % b.r.length]
      const len = Math.hypot(c[0] - a[0], c[1] - a[1])
      if (len < 2.2) continue
      const nx = ((c[1] - a[1]) / len) * orient
      const nz = (-(c[0] - a[0]) / len) * orient
      const mx = (a[0] + c[0]) / 2 + nx * 0.9
      const mz = (a[1] + c[1]) / 2 + nz * 0.9
      const other = ctx.gridAt(mx, mz)
      if (other > 0 && other !== idx + 1) continue

      const rot = Math.atan2(c[1] - a[1], c[0] - a[0])
      const t = 0.15 + R() * 0.7
      const sx = a[0] + (c[0] - a[0]) * t + nx * 0.06
      const sz = a[1] + (c[1] - a[1]) * t + nz * 0.06
      const sy = y + 0.15 + R() * 1.65
      const bw = Math.min(len * 0.34, 0.7 + R() * 0.95)
      const bh = 0.42 + R() * 0.65
      ch.solid.box(sx, sy, sz, bw, bh, 0.16, MARBLE_SPOLIA[Math.floor(R() * MARBLE_SPOLIA.length)], rot)
      placed++

      if (heavy.has(slug) && R() < 0.55) {
        // Второй угловой блок-сполия у цоколя
        const ux = a[0] + (c[0] - a[0]) * 0.1 + nx * 0.07
        const uz = a[1] + (c[1] - a[1]) * 0.1 + nz * 0.07
        ch.solid.box(ux, y + 0.05, uz, 0.65, 0.72, 0.18, PAL.marble, rot)
      }
    }
  }
}

/** Колодцы в центре всех поселений и обрамление площадей */
function addCenterWells(ctx: CityCustomCtx, slug: string): void {
  const customWellTowns = new Set(['pepila', 'ghashaor', 'voiel', 'cheroel', 'tenian', 'ghashala', 'skorbien', 'sumien'])

  if (ctx.squares.length) {
    ctx.squares.forEach((sq, si) => {
      const [cx, cz] = ctx.centerOf(sq)
      const area = Math.abs(ctx.areaOf(sq))
      const y = ctx.heightAt(cx, cz)
      if (y < 0.1) return

      if (area <= 500) {
        // Деревни и малые площади: обогащаем стандартный колодец тёмным мрамором
        drawWastelandWell(ctx, cx, cz, y, { ringOnly: true })
      } else if (si === 0) {
        const ch = ctx.chunkAt(cx, cz)
        if (slug === 'sumien') {
          // Скрываем стандартный фонтан-шпиль под сухим каменным знаком общины и чашей воды для Пророка
          ch.solid.cyl(cx, y, cz, 3.65, 1.05, 16, PAL.stoneDark)
          ch.solid.cyl(cx, y + 1.05, cz, 1.85, 2.2, 10, PAL.marbleMid, 1.55)
          ch.solid.cyl(cx, y + 3.25, cz, 0.65, 0.28, 10, PAL.bronze, 0.45)
          ch.solid.cyl(cx, y + 3.51, cz, 0.55, 0.03, 10, '#3e92b4')
        } else {
          // Крупные города: перекрываем стандартный фонтан каменным колодезным срубом с тёмно-мраморным венцом
          ch.solid.cyl(cx, y, cz, 3.6, 1.05, 16, PAL.stoneDark)
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2
            ch.solid.box(cx + Math.cos(a) * 3.45, y + 1.05, cz + Math.sin(a) * 3.45, 1.38, 0.34, 0.56, i % 2 ? PAL.marbleMid : PAL.stone, a + Math.PI / 2)
          }
          // Надстройка поверх центрального столба фонтана (скрывает чашу и имитирует каменный/шатровый оголовок колодца)
          ch.solid.cyl(cx, y + 1.05, cz, 1.68, 2.18, 10, PAL.stone)
          if (!customWellTowns.has(slug)) {
            for (let k = 0; k < 4; k++) {
              const a = (k / 4) * Math.PI * 2 + Math.PI / 4
              ch.solid.box(cx + Math.cos(a) * 2.2, y + 1.05, cz + Math.sin(a) * 2.2, 0.22, 2.35, 0.22, PAL.timber)
            }
            ch.roof.cyl(cx, y + 3.28, cz, 3.3, 1.35, 4, PAL.sandDark, 0.15, false, Math.PI / 4)
          } else {
            ch.solid.cyl(cx, y + 3.23, cz, 1.85, 0.28, 10, PAL.marbleMid, 0.4)
          }
        }
        // Ковры вокруг главной площади в Гхашаоре и Войеле
        if (slug === 'ghashaor' || slug === 'voiel') {
          for (let k = 0; k < 4; k++) {
            const a = k * (Math.PI / 2) + 0.4
            const kx = cx + Math.cos(a) * 7.2
            const kz = cz + Math.sin(a) * 7.2
            if (ctx.gridAt(kx, kz) === 0 && ctx.pointIn([kx, kz], sq)) {
              drawCarpet(ctx, kx, kz, 3.4, 2.1, CARPETS[k % CARPETS.length], a + Math.PI / 2)
            }
          }
        }
      }
    })
  } else {
    // Запасной центральный колодец, если площадей в плане нет
    const [cx, cz] = ctx.center
    if (ctx.gridAt(cx, cz) === 0 && ctx.heightAt(cx, cz) > 0.2) {
      drawWastelandWell(ctx, cx, cz, ctx.heightAt(cx, cz), { radius: 1.55 })
      ctx.blockProp(cx, cz, 2.1)
    }
  }
}

/** Кожаные шатры и обломки руин по свободным местам */
function addTentsAndRuins(ctx: CityCustomCtx, slug: string, R: () => number): void {
  const isSkorbien = slug === 'skorbien'
  const isGhashaor = slug === 'ghashaor'
  const isPepila = slug === 'pepila'
  const tentGoal = ctx.mobile ? (isSkorbien ? 12 : 4) : (isSkorbien ? 26 : isGhashaor ? 16 : Math.min(12, Math.max(3, Math.round(ctx.N / 22))))
  const ruinGoal = ctx.mobile ? 4 : (isPepila ? 14 : Math.min(10, Math.max(3, Math.round(ctx.N / 28))))

  const placed: P2[] = []
  let tents = 0
  let ruins = 0
  const maxTry = (tentGoal + ruinGoal) * 28

  for (let i = 0; i < maxTry && (tents < tentGoal || ruins < ruinGoal); i++) {
    const a = R() * Math.PI * 2
    const d = (0.18 + R() * 0.92) * Math.max(36, ctx.radius)
    const x = ctx.center[0] + Math.cos(a) * d
    const z = ctx.center[1] + Math.sin(a) * d
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < (isSkorbien ? 6.2 : 8.5))) continue
    if (!isClearSpot(ctx, x, z, 2.6)) continue

    placed.push([x, z])
    const y = ctx.heightAt(x, z)
    const rot = R() * Math.PI * 2

    if (tents < tentGoal && (ruins >= ruinGoal || R() < (isSkorbien ? 0.8 : 0.6))) {
      const palette = isSkorbien ? GREY_TENTS : isGhashaor ? SHEIKH_TENTS : LEATHER_TENTS
      const col = palette[tents % palette.length]
      const rad = 1.65 + R() * (isSkorbien ? 1.15 : 0.75)
      const h = 2.05 + R() * 1.15
      drawTent(ctx, x, y, z, rad, h, col, rot, R() < 0.7)
      if (isGhashaor && R() < 0.55) {
        const cx = x + Math.cos(rot) * (rad + 1.5)
        const cz = z + Math.sin(rot) * (rad + 1.5)
        if (isClearSpot(ctx, cx, cz, 1.4)) drawCarpet(ctx, cx, cz, 2.8, 1.9, CARPETS[tents % CARPETS.length], rot)
      }
      ctx.blockProp(x, z, rad + 0.4)
      tents++
    } else if (ruins < ruinGoal) {
      const ch = ctx.chunkAt(x, z)
      if (isPepila && ruins % 2 === 0) {
        // Пустые арки руин с песчаным наносом
        drawEmptyArch(ctx, x, z, y, rot, 4.6 + R() * 1.4, 4.8 + R() * 1.2, R() < 0.3)
        ctx.blockProp(x, z, 3.0)
      } else {
        // Сломанный мраморный столп и поваленный барабан колонны
        ch.solid.cyl(x, y - 0.2, z, 0.55, 1.4 + R() * 1.8, 8, PAL.marbleMid)
        drawLyingCyl(ch.solid, x + 1.2, y + 0.42, z, x + 1.2 + Math.cos(rot) * 2.2, ctx.heightAt(x + 1.2 + Math.cos(rot) * 2.2, z + Math.sin(rot) * 2.2) + 0.42, z + Math.sin(rot) * 2.2, 0.45, 7, PAL.marble)
        ch.solid.box(x - 1.1, y - 0.1, z + 0.8, 1.2, 0.65, 0.85, PAL.stoneDark, rot + 0.6)
        ctx.blockProp(x, z, 2.2)
      }
      ruins++
    }
  }
}

/** Гхашор: проломы и свисающая верёвка на стене из плана */
function addGhashorWallBreachAndRope(ctx: CityCustomCtx): void {
  if (!ctx.walls.length) return
  // Берём самую внутреннюю (цитадельную) или единственную стену
  const wall = ctx.walls[ctx.walls.length - 1]
  if (wall.r.length < 3) return
  const wc = ctx.centerOf(wall.r)

  let bestSeg: { a: P2; b: P2; len: number } | null = null
  let secondSeg: { a: P2; b: P2; len: number } | null = null
  for (let i = 0; i < wall.r.length; i++) {
    const a = wall.r[i]
    const b = wall.r[(i + 1) % wall.r.length]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len < 12) continue
    if (!bestSeg || len > bestSeg.len) {
      secondSeg = bestSeg
      bestSeg = { a, b, len }
    } else if (!secondSeg || len > secondSeg.len) {
      secondSeg = { a, b, len }
    }
  }

  const wh = ctx.walls.length > 1 ? 9.0 : 7.0
  if (bestSeg) {
    const mx = (bestSeg.a[0] + bestSeg.b[0]) / 2
    const mz = (bestSeg.a[1] + bestSeg.b[1]) / 2
    const ux = (bestSeg.b[0] - bestSeg.a[0]) / bestSeg.len
    const uz = (bestSeg.b[1] - bestSeg.a[1]) / bestSeg.len
    let nx = -uz
    let nz = ux
    if ((wc[0] - mx) * nx + (wc[1] - mz) * nz > 0) {
      nx = -nx
      nz = -nz
    }
    const y = ctx.heightAt(mx, mz)
    const rot = Math.atan2(uz, ux)
    // Верёвка с внешней стороны стены цитадели от зубцов до самой земли
    drawHangingRope(ctx, mx + nx * 1.4, mz + nz * 1.4, y + wh, y + 0.2, nx, nz, rot)
  }
  if (secondSeg) {
    const mx = (secondSeg.a[0] + secondSeg.b[0]) / 2
    const mz = (secondSeg.a[1] + secondSeg.b[1]) / 2
    const y = ctx.heightAt(mx, mz)
    const rot = Math.atan2(secondSeg.b[1] - secondSeg.a[1], secondSeg.b[0] - secondSeg.a[0])
    const ch = ctx.chunkAt(mx, mz)
    // Пролом и обломки кладки у стены
    ch.solid.box(mx, y + wh * 0.45, mz, 3.8, 2.4, 3.6, '#1f1a16', rot)
    for (let k = -1; k <= 1; k++) {
      ch.solid.box(mx + k * 1.4, y - 0.1, mz + 2.2, 1.3, 0.85, 1.2, PAL.stoneDark, rot + k * 0.5)
    }
  }
}

/** Чероель: дополнительные штабеля тёмно-мраморных блоков по городу */
function addCheroelMarbleStacks(ctx: CityCustomCtx, R: () => number): void {
  const goal = ctx.mobile ? 4 : 8
  let made = 0
  for (let i = 0; i < 160 && made < goal; i++) {
    const a = R() * Math.PI * 2
    const d = 18 + R() * Math.max(40, ctx.radius * 0.78)
    const x = ctx.center[0] + Math.cos(a) * d
    const z = ctx.center[1] + Math.sin(a) * d
    if (!isClearSpot(ctx, x, z, 2.2)) continue
    const y = ctx.heightAt(x, z)
    const ch = ctx.chunkAt(x, z)
    const rot = R() * Math.PI
    for (let row = 0; row < 2; row++) {
      ch.solid.box(x, y + row * 0.78, z, 2.4, 0.74, 1.25, row ? PAL.marbleLight : PAL.marble, rot)
    }
    ctx.blockProp(x, z, 1.8)
    made++
  }
}

/** Гхашала: береговые квадратные соляные чеки на плоском побережье */
function addGhashalaSaltPans(ctx: CityCustomCtx): void {
  const maxClusters = ctx.mobile ? 3 : 5
  const clusters: P2[] = []
  const step = ctx.mobile ? 12 : 8
  for (let x = 18; x < ctx.W - 18 && clusters.length < maxClusters; x += step) {
    for (let z = 18; z < ctx.H - 18 && clusters.length < maxClusters; z += step) {
      if (ctx.gridAt(x, z) !== 0) continue
      const h = ctx.heightAt(x, z)
      if (h < 0.25 || h > 1.8) continue
      let nearWater = false
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        if (ctx.heightAt(x + Math.cos(a) * 10, z + Math.sin(a) * 10) < -0.4) {
          nearWater = true
          break
        }
      }
      if (!nearWater || clusters.some((p) => Math.hypot(p[0] - x, p[1] - z) < 15)) continue
      if (!isClearSpot(ctx, x, z, 4.8)) continue
      clusters.push([x, z])

      const ch = ctx.chunkAt(x, z)
      for (let ix = -1; ix <= 1; ix += 2) {
        for (let iz = -1; iz <= 1; iz += 2) {
          const px = x + ix * 2.2
          const pz = z + iz * 2.2
          const py = ctx.heightAt(px, pz)
          ch.solid.box(px, py - 0.1, pz, 3.8, 0.34, 3.8, PAL.stoneDark)
          ch.solid.box(px, py + 0.16, pz, 3.2, 0.08, 3.2, (ix + iz) === 0 ? PAL.salt : PAL.saltCrust)
        }
      }
      ctx.blockProp(x, z, 4.5)
    }
  }
}

/** Тениань и рыбацкие берега: свайные хижины из тростника и ночные лодки без фонарей */
function addLizardHarborAndBoats(ctx: CityCustomCtx, slug: string, R: () => number): void {
  const isTenian = slug === 'tenian'
  const isFish = isTenian || slug === 'pepaor' || slug === 'krovan' || slug === 'pepen' || slug === 'skorbola'
  if (!isFish) return

  // 1. Ночные лодки без фонарей (строго 0 glow)
  const maxBoats = ctx.mobile ? 5 : isTenian ? 14 : 6
  const boats: P2[] = []
  for (let i = 0; i < 480 && boats.length < maxBoats; i++) {
    const x = 14 + R() * (ctx.W - 28)
    const z = 14 + R() * (ctx.H - 28)
    const h = ctx.heightAt(x, z)
    if (h >= -0.45 || h < -3.0) continue
    let nearLand = false
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      if (ctx.heightAt(x + Math.cos(a) * 14, z + Math.sin(a) * 14) > 0.25) {
        nearLand = true
        break
      }
    }
    if (!nearLand || boats.some((b) => Math.hypot(b[0] - x, b[1] - z) < 9.5)) continue
    boats.push([x, z])
    const rot = R() * Math.PI * 2
    const ch = ctx.chunkAt(x, z)
    ch.solid.box(x, -0.04, z, 5.2, 0.52, 1.32, '#2a2018', rot)
    ch.solid.box(x, 0.48, z, 4.1, 0.07, 0.92, '#3d2f22', rot)
    // Вёсла вдоль бортов, без фонарей
    ch.solid.box(x, 0.54, z, 2.8, 0.08, 0.14, PAL.timber, rot + 0.1)
  }

  if (!isTenian) return

  // 2. Свайные хижины из тростника над мелководьем в Тениане (без glow!)
  const maxHuts = ctx.mobile ? 8 : 18
  const huts: P2[] = []
  const step = ctx.mobile ? 11 : 8
  for (let x = 16; x < ctx.W - 16 && huts.length < maxHuts; x += step) {
    for (let z = 16; z < ctx.H - 16 && huts.length < maxHuts; z += step) {
      const h = ctx.heightAt(x, z)
      if (h > -0.2 || h < -1.8) continue
      if (ctx.gridAt(x, z) > 0) continue
      let landDir: { d: number; a: number } | null = null
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        for (let d = 4; d <= 16; d += 3) {
          if (ctx.heightAt(x + Math.cos(a) * d, z + Math.sin(a) * d) > 0.3) {
            if (!landDir || d < landDir.d) landDir = { d, a }
            break
          }
        }
      }
      if (!landDir || huts.some((q) => Math.hypot(q[0] - x, q[1] - z) < 10.5)) continue
      huts.push([x, z])

      const w = 5.4 + R() * 2.2
      const d = 4.4 + R() * 1.8
      const rot = landDir.a
      const ch = ctx.chunkAt(x, z)
      const deckY = ctx.DECK
      // Помост и сваи в воде
      ch.solid.box(x, deckY - 0.22, z, w + 1.8, 0.26, d + 1.8, '#5c432b', rot)
      for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        const lx = x + Math.cos(rot) * ox * (w / 2 + 0.5) - Math.sin(rot) * oz * (d / 2 + 0.5)
        const lz = z + Math.sin(rot) * ox * (w / 2 + 0.5) + Math.cos(rot) * oz * (d / 2 + 0.5)
        ch.solid.box(lx, -2.8, lz, 0.34, deckY + 3.0, 0.34, PAL.timber)
      }
      // Тростниковые стены и покатая крыша без светящихся окон
      ch.solid.box(x, deckY + 0.04, z, w, 2.35, d, PAL.reed, rot)
      ch.roof.cyl(x, deckY + 2.38, z, Math.max(w, d) * 0.72, 1.75, 4, PAL.reedDark, 0.05, false, rot + Math.PI / 4)
      // Мостки к берегу
      ch.solid.box(x + Math.cos(rot) * (landDir.d * 0.5), deckY - 0.2, z + Math.sin(rot) * (landDir.d * 0.5), landDir.d + 1.4, 0.18, 1.35, '#5c432b', rot)
    }
  }
}

export function buildCountryFeatures(ctx: CityCustomCtx): void {
  const slug = slugOfSeed(ctx.seedName)
  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 6109)

  // 1. Вставки тёмного мрамора в стенах лачуг (сполии) во всех поселениях
  addDarkMarbleSpolia(ctx, slug)

  // 2. Колодцы в центре всех поселений и обрамление площадей
  addCenterWells(ctx, slug)

  // 3. Кожаные шатры и обломки руин по свободным местам
  addTentsAndRuins(ctx, slug, R)

  // 4. Городские особенности
  if (slug === 'ghashor') addGhashorWallBreachAndRope(ctx)
  if (slug === 'cheroel') addCheroelMarbleStacks(ctx, R)
  if (slug === 'ghashala' && ctx.hasWater) addGhashalaSaltPans(ctx)
  if (ctx.hasWater) addLizardHarborAndBoats(ctx, slug, R)
}
