import type { BucketLike, CityCustomCtx, CustomMonInfo, P2, V3 } from './customCtx'

/** Палитра Ятагана: дварфийский базальт, белёная штукатурка, тёмное дерево сёдзи, сливово-синие крыши и золото солнечного диска */
const PAL = {
  basalt: '#3a3c42',
  basaltDark: '#2b2d33',
  basaltMid: '#504e56',
  basaltLight: '#68666e',
  plaster: '#ede6da',
  plasterWarm: '#e0d6c6',
  plasterShade: '#cfc4b0',
  timber: '#3c251d',
  timberMid: '#553528',
  timberLight: '#785038',
  plum: '#4d1b36',
  plumDeep: '#342230',
  plumBright: '#5b1e3f',
  plumRoyal: '#66123f',
  indigoDark: '#252630',
  indigoDeep: '#1c1d24',
  gold: '#d8b468',
  goldDark: '#a68238',
  shojiPaper: '#f4ede0',
  iron: '#26272c',
  steel: '#8c949e',
  grain: '#d6be7a',
} as const

const isForbiddenCourt = (n: string): boolean =>
  /запретн.*двор|первой ширм|обител.*архонт/i.test(n)
const isThreeScreens = (n: string): boolean =>
  /тр[её]х ширм|бакуфу|ставка с[её]гуна/i.test(n)
const isLegionBarracks = (n: string): boolean =>
  /казарм.*легион|пограничн.*легион/i.test(n)
const isArmoryForge = (n: string): boolean =>
  /оружейн.*литейн|литей.*цех|оружейн.*цех|сменной вахт/i.test(n)

export function customMonSize(name: string, _N: number, style: string): [number, number] | null {
  if (style !== 'yatagan') return null
  if (isForbiddenCourt(name)) return [50, 28]
  if (isThreeScreens(name)) return [38, 24]
  if (isLegionBarracks(name)) return [48, 38]
  if (isArmoryForge(name)) return [32, 15]
  return null
}

/** Локальная система координат объекта: +u вдоль оси, +v вперёд (к площади/центру) */
function makeFrame(ctx: CityCustomCtx, x: number, y: number, z: number, rot: number) {
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const X = (u: number, v: number): number => x + u * c - v * s
  const Z = (u: number, v: number): number => z + u * s + v * c
  const P = (u: number, v: number, dy: number): V3 => [X(u, v), y + dy, Z(u, v)]
  const box = (u: number, v: number, dy: number, su: number, sy: number, sv: number, col: string, extraRot = 0): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).solid.box(wx, y + dy, wz, su, sy, sv, col, rot + extraRot)
  }
  const cyl = (u: number, v: number, dy: number, r: number, h: number, n: number, col: string, r2 = r, cap = true, extraRot = 0): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).solid.cyl(wx, y + dy, wz, r, h, n, col, r2, cap, rot + extraRot)
  }
  const glow = (u: number, v: number, dy: number, su: number, sy: number, sv: number, extraRot = 0, addPt = false): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).glow.box(wx, y + dy, wz, su, sy, sv, '#ffffff', rot + extraRot)
    if (addPt) ctx.glows.push(wx, y + dy + sy * 0.5, wz)
  }
  return { X, Z, P, box, cyl, glow, x, y, z, rot }
}

type Frame = ReturnType<typeof makeFrame>

/** Диапазон высот рельефа под пятном сооружения */
function groundRange(ctx: CityCustomCtx, F: Frame, hu: number, hv: number): { minG: number; maxG: number } {
  let minG = 1e9
  let maxG = -1e9
  for (const su of [-hu, 0, hu]) {
    for (const sv of [-hv, 0, hv]) {
      const h = ctx.heightAt(F.X(su, sv), F.Z(su, sv))
      if (h < minG) minG = h
      if (h > maxG) maxG = h
    }
  }
  return { minG, maxG }
}

/** Проверяет, свободен ли прямоугольник на земле от застройки, дорог, стен и воды */
function isRectClear(ctx: CityCustomCtx, x: number, z: number, rot: number, halfL: number, halfW: number, minH = 0.25): boolean {
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  for (const u of [-halfL, 0, halfL]) {
    for (const v of [-halfW, 0, halfW]) {
      const wx = x + u * c - v * s
      const wz = z + u * s + v * c
      if (wx < 8 || wz < 8 || wx > ctx.W - 8 || wz > ctx.H - 8) return false
      if (ctx.gridAt(wx, wz) !== 0) return false
      if (ctx.heightAt(wx, wz) < minH) return false
    }
  }
  return true
}

/** Проверяет, находится ли точка на допустимой свободной земле */
function isPointFree(ctx: CityCustomCtx, x: number, z: number, minH = 0.25): boolean {
  if (x < 8 || z < 8 || x > ctx.W - 8 || z > ctx.H - 8) return false
  return ctx.gridAt(x, z) === 0 && ctx.heightAt(x, z) >= minH
}

/** Триангулированный скат крыши с UV-координатами для текстуры черепицы */
function pushRoofQuad(roof: BucketLike, A: V3, B: V3, D: V3, E: V3, col: string, k = 1): void {
  const uva = [A[0] / 2.4, A[2] / 2.4, B[0] / 2.4, B[2] / 2.4, D[0] / 2.4, D[2] / 2.4]
  const uvb = [A[0] / 2.4, A[2] / 2.4, D[0] / 2.4, D[2] / 2.4, E[0] / 2.4, E[2] / 2.4]
  roof.tri(A, B, D, col, k, uva)
  roof.tri(A, D, E, col, k, uvb)
}

/** Изогнутая японская крыша пагоды с выгнутыми вверх углами, открытыми стропилами и золотыми навершиями конька */
function drawPagodaRoof(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  su: number,
  sv: number,
  rise: number,
  col: string,
  opts: { flare?: number; gableFront?: boolean; rafters?: boolean } = {}
): void {
  const ch = ctx.chunkAt(F.X(u, v), F.Z(u, v))
  const flare = opts.flare ?? Math.min(0.75, Math.max(0.28, Math.min(su, sv) * 0.05))
  const hu = su / 2
  const hv = sv / 2
  const alongU = su >= sv
  const ru = alongU ? Math.max(0.24, hu - hv * 0.56) : 0.14
  const rv = alongU ? 0.14 : Math.max(0.24, hv - hu * 0.56)
  const mu = (hu + ru) * 0.56
  const mv = (hv + rv) * 0.56

  const ringPts = (a: number, b: number, yOff: number, cornerLift: number, cornerOut: number): V3[] => {
    const ca = a * cornerOut
    const cb = b * cornerOut
    const coords: [number, number, number][] = [
      [0, -b, 0],
      [ca, -cb, cornerLift],
      [a, 0, 0],
      [ca, cb, cornerLift],
      [0, b, 0],
      [-ca, cb, cornerLift],
      [-a, 0, 0],
      [-ca, -cb, cornerLift],
    ]
    return coords.map(([du, dv, lift]) => F.P(u + du, v + dv, dy + yOff + lift))
  }

  const rOuter = ringPts(hu, hv, 0, flare, 1.045)
  const rMid = ringPts(mu, mv, rise * 0.34, flare * 0.22, 1.01)
  const rTop = ringPts(ru, rv, rise, 0, 1)

  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    const shade = i % 2 === 0 ? 1.0 : 0.94
    pushRoofQuad(ch.roof, rOuter[i], rOuter[j], rMid[j], rMid[i], col, shade)
    pushRoofQuad(ch.roof, rMid[i], rMid[j], rTop[j], rTop[i], col, shade * 1.03)
  }
  // Верхняя площадка конька
  const topCenter = F.P(u, v, dy + rise + 0.02)
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    ch.roof.tri(rTop[i], rTop[j], topCenter, PAL.indigoDeep, 1, [
      rTop[i][0] / 2.4, rTop[i][2] / 2.4,
      rTop[j][0] / 2.4, rTop[j][2] / 2.4,
      topCenter[0] / 2.4, topCenter[2] / 2.4,
    ])
  }

  // Тёмный конёк и золочёные концевые украшения (без крестов)
  if (alongU) {
    F.box(u, v, dy + rise - 0.05, ru * 2 + 0.4, 0.24, 0.3, PAL.indigoDeep)
    for (const sd of [-1, 1]) {
      F.box(u + sd * (ru + 0.18), v, dy + rise + 0.08, 0.28, 0.45, 0.34, PAL.gold)
    }
  } else {
    F.box(u, v, dy + rise - 0.05, 0.3, 0.24, rv * 2 + 0.4, PAL.indigoDeep)
    for (const sd of [-1, 1]) {
      F.box(u, v + sd * (rv + 0.18), dy + rise + 0.08, 0.34, 0.45, 0.28, PAL.gold)
    }
  }

  // Выступающие тёмные стропила под свесами
  if (opts.rafters !== false) {
    const nu = Math.max(3, Math.floor(su / 2.4))
    for (let i = 0; i < nu; i++) {
      const pu = u - hu * 0.8 + (su * 0.8 * i) / Math.max(1, nu - 1)
      F.box(pu, v + hv * 0.86, dy - 0.12, 0.14, 0.16, 0.9, PAL.timber)
      F.box(pu, v - hv * 0.86, dy - 0.12, 0.14, 0.16, 0.9, PAL.timber)
    }
  }

  // Белёный треугольный щипец тидори-хафу на переднем (+v) скате
  if (opts.gableFront) {
    const gw = Math.min(su * 0.38, sv * 0.45)
    const gh = rise * 0.56
    const gv = v + hv * 0.66
    const gy = dy + rise * 0.22
    const A = F.P(u - gw / 2, gv, gy)
    const B = F.P(u + gw / 2, gv, gy)
    const T = F.P(u, gv - hv * 0.22, gy + gh)
    ch.solid.tri(A, B, T, PAL.plaster)
    const S1 = F.P(u - gw * 0.55, gv + 0.18, gy - 0.1)
    const S2 = F.P(u + gw * 0.55, gv + 0.18, gy - 0.1)
    const ST = F.P(u, gv - hv * 0.22 + 0.2, gy + gh + 0.22)
    pushRoofQuad(ch.roof, S1, ST, F.P(u, gv - hv * 0.38, gy + gh + 0.22), F.P(u - gw * 0.55, gv - hv * 0.15, gy - 0.1), col)
    pushRoofQuad(ch.roof, ST, S2, F.P(u + gw * 0.55, gv - hv * 0.15, gy - 0.1), F.P(u, gv - hv * 0.38, gy + gh + 0.22), col)
  }
}

/** Золотой солнечный диск Орамея и Аматерасу с полукругом-серпом снизу (СТРОГО БЕЗ КРЕСТОВ) */
function drawSunDisc(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  radius: number,
  thickness: number,
  rot: number,
  withCrescent = true
): void {
  const ch = ctx.chunkAt(x, z)
  const F = makeFrame(ctx, x, y, z, rot)
  const segs = 16
  const ht = thickness / 2
  const cf = F.P(0, ht, radius)
  const cb = F.P(0, -ht, radius)

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2
    const a1 = ((i + 1) / segs) * Math.PI * 2
    const f0 = F.P(Math.cos(a0) * radius, ht, radius + Math.sin(a0) * radius)
    const f1 = F.P(Math.cos(a1) * radius, ht, radius + Math.sin(a1) * radius)
    const b0 = F.P(Math.cos(a0) * radius, -ht, radius + Math.sin(a0) * radius)
    const b1 = F.P(Math.cos(a1) * radius, -ht, radius + Math.sin(a1) * radius)
    ch.solid.tri(cf, f0, f1, PAL.gold, 1.05)
    ch.solid.tri(cb, b1, b0, PAL.goldDark, 0.95)
    ch.solid.quad(f0, b0, b1, f1, PAL.goldDark, 0.98)
  }

  // 12 коротких лучей со смещением фазы (никогда не образуют 4-конечный крест)
  const rays = 12
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + 0.13
    const da = 0.09
    const rIn = radius * 0.96
    const rOut = radius * 1.28
    const pA = F.P(Math.cos(a - da) * rIn, 0, radius + Math.sin(a - da) * rIn)
    const pB = F.P(Math.cos(a + da) * rIn, 0, radius + Math.sin(a + da) * rIn)
    const pTip = F.P(Math.cos(a) * rOut, 0, radius + Math.sin(a) * rOut)
    ch.solid.tri(pA, pB, pTip, PAL.gold, 1.08)
  }

  // Полумесяц-колыбель снизу
  if (withCrescent) {
    const crSegs = 8
    const rCr = radius * 1.18
    for (let i = 0; i < crSegs; i++) {
      const a0 = Math.PI + (i / crSegs) * Math.PI
      const a1 = Math.PI + ((i + 1) / crSegs) * Math.PI
      const u0 = Math.cos(a0) * rCr
      const y0 = radius * 0.72 + Math.sin(a0) * rCr * 0.68
      const u1 = Math.cos(a1) * rCr
      const y1 = radius * 0.72 + Math.sin(a1) * rCr * 0.68
      ch.solid.quad(
        F.P(u0, -ht * 0.7, y0 - 0.14),
        F.P(u1, -ht * 0.7, y1 - 0.14),
        F.P(u1, ht * 0.7, y1 + 0.08),
        F.P(u0, ht * 0.7, y0 + 0.08),
        PAL.goldDark
      )
    }
  }
}

/** Золочёный веерный герб-полукруг с тёмными спицами */
function drawFanCrest(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  radius: number,
  thickness: number,
  rot: number
): void {
  const ch = ctx.chunkAt(x, z)
  const F = makeFrame(ctx, x, y, z, rot)
  const segs = 10
  const ht = thickness / 2
  const baseF = F.P(0, ht, 0)
  const baseB = F.P(0, -ht, 0)

  for (let i = 0; i < segs; i++) {
    const a0 = 0.15 + (i / segs) * (Math.PI - 0.3)
    const a1 = 0.15 + ((i + 1) / segs) * (Math.PI - 0.3)
    const f0 = F.P(Math.cos(a0) * radius, ht, Math.sin(a0) * radius)
    const f1 = F.P(Math.cos(a1) * radius, ht, Math.sin(a1) * radius)
    const b0 = F.P(Math.cos(a0) * radius, -ht, Math.sin(a0) * radius)
    const b1 = F.P(Math.cos(a1) * radius, -ht, Math.sin(a1) * radius)
    const col = i % 2 === 0 ? PAL.gold : PAL.goldDark
    ch.solid.tri(baseF, f0, f1, col, 1.05)
    ch.solid.tri(baseB, b1, b0, col, 0.94)
    ch.solid.quad(f0, b0, b1, f1, PAL.plumRoyal)
  }

  // Тёмные веерные спицы поверх полотна
  for (let i = 1; i < 6; i++) {
    const a = 0.15 + (i / 6) * (Math.PI - 0.3)
    const tip = F.P(Math.cos(a) * radius * 0.92, ht + 0.03, Math.sin(a) * radius * 0.92)
    ch.solid.tri(F.P(-0.04, ht + 0.03, 0), F.P(0.04, ht + 0.03, 0), tip, PAL.timber)
  }
  F.box(0, 0, -0.06, radius * 0.32, 0.16, thickness + 0.08, PAL.timber)
}

/** Раздвижная или стоячая решётчатая ширма сёдзи (3×3/4×3 ячейки — БЕЗ одиночных крестов!) */
function drawShojiScreen(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  width: number,
  height: number,
  extraRot = 0,
  opts: { trimCol?: string; addGlowPt?: boolean; standing?: boolean } = {}
): void {
  const ch = ctx.chunkAt(F.X(u, v), F.Z(u, v))
  const screenRot = F.rot + extraRot
  const wx = F.X(u, v)
  const wz = F.Z(u, v)
  const wy = F.y + dy
  const SF = makeFrame(ctx, wx, wy, wz, screenRot)
  const frameCol = opts.trimCol ?? PAL.timber

  // Нижние лаковые опоры (если ширма стоит на террасе)
  if (opts.standing) {
    for (const sd of [-1, 1]) {
      SF.box(sd * (width * 0.44), 0, 0, 0.24, 0.18, 0.72, PAL.timber)
      SF.box(sd * (width * 0.44), 0, 0.16, 0.16, 0.22, 0.16, PAL.gold)
    }
    SF.box(0, 0, 0.16, width, 0.48, 0.14, PAL.plumDeep)
  }

  // Внешняя деревянная рама и боковые стойки
  const innerY = opts.standing ? 0.64 : 0.08
  const innerH = height - innerY - 0.1
  SF.box(0, 0, innerY + innerH, width + 0.1, 0.14, 0.16, frameCol)
  SF.box(0, 0, innerY - 0.08, width + 0.1, 0.1, 0.14, frameCol)
  for (const sd of [-1, 1]) {
    SF.box(sd * (width / 2), 0, innerY - 0.08, 0.14, innerH + 0.14, 0.16, frameCol)
  }

  // Тёплая рисовая бумага внутри + светящийся слой glow с обоих сторон без Z-fighting
  ch.solid.box(wx, wy + innerY, wz, width - 0.14, innerH, 0.04, PAL.shojiPaper, screenRot)
  ch.glow.box(wx, wy + innerY + 0.04, wz, width - 0.24, innerH - 0.08, 0.09, '#ffffff', screenRot)
  if (opts.addGlowPt) ctx.glows.push(wx, wy + innerY + innerH * 0.55, wz)

  // Многоячейковая решётка кумико: 3 вертикальных и 2 горизонтальных рейки
  for (const fx of [-0.26, 0, 0.26]) {
    SF.box(fx * width, 0, innerY, 0.055, innerH, 0.12, PAL.timber)
  }
  for (const fy of [0.34, 0.68]) {
    SF.box(0, 0, innerY + innerH * fy, width - 0.1, 0.055, 0.12, PAL.timber)
  }
}

/** Каменный японский фонарь торо (tōrō): каменный столбик + светящийся фонарь + сливовая шапочка */
function drawToroLantern(ctx: CityCustomCtx, x: number, y: number, z: number, rot = 0, scale = 1.0): void {
  const ch = ctx.chunkAt(x, z)
  const s = scale
  ch.solid.cyl(x, y - 0.25, z, 0.48 * s, 0.45 * s, 6, PAL.basalt, 0.4 * s, true, rot)
  ch.solid.cyl(x, y + 0.2 * s, z, 0.18 * s, 1.35 * s, 6, PAL.basaltMid, 0.15 * s, true, rot)
  ch.solid.cyl(x, y + 1.55 * s, z, 0.38 * s, 0.2 * s, 6, PAL.basalt, 0.42 * s, true, rot)

  const fireY = y + 1.75 * s
  const fireH = 0.52 * s
  ch.glow.box(x, fireY, z, 0.34 * s, fireH, 0.34 * s, '#ffffff', rot)
  for (const a of [0.785, 2.356, 3.927, 5.498]) {
    const px = x + Math.cos(rot + a) * 0.24 * s
    const pz = z + Math.sin(rot + a) * 0.24 * s
    ctx.chunkAt(px, pz).solid.box(px, fireY, pz, 0.08 * s, fireH, 0.08 * s, PAL.timber, rot)
  }
  ctx.glows.push(x, fireY + fireH * 0.5, z)

  // Выгнутая сливовая шапочка и золотое навершие хоудзю
  const capY = fireY + fireH
  ch.roof.cyl(x, capY, z, 0.64 * s, 0.38 * s, 4, PAL.plum, 0.14 * s, true, rot + Math.PI / 4)
  ch.solid.cyl(x, capY + 0.38 * s, z, 0.11 * s, 0.22 * s, 6, PAL.gold, 0.02 * s)
  ctx.blockProp(x, z, 0.52 * s)
}

/** Вертикальный штандарт нобори (без крестообразной перекладины: верхняя рейка отходит в одну сторону +u) */
function drawNoboriBanner(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  rot: number,
  height = 5.4,
  clothCol: string = PAL.plumRoyal
): void {
  const ch = ctx.chunkAt(x, z)
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  ch.solid.box(x, y - 0.1, z, 0.36, 0.5, 0.36, PAL.basalt, rot)
  ch.solid.box(x, y + 0.4, z, 0.12, height, 0.12, PAL.timber)
  // Навершие — золотой шар
  ch.solid.cyl(x, y + 0.4 + height, z, 0.16, 0.28, 8, PAL.gold, 0.06)
  // Односторонняя верхняя планка (+u) и вертикальное полотнище
  const bw = 1.05
  const bh = height * 0.58
  const bx = x + c * (bw * 0.52)
  const bz = z + s * (bw * 0.52)
  const topY = y + height + 0.15
  ch.solid.box(bx, topY, bz, bw + 0.14, 0.08, 0.08, PAL.goldDark, rot)
  ch.solid.box(bx, topY - bh, bz, bw, bh, 0.05, clothCol, rot)
  ch.solid.box(bx, topY - bh * 0.9, bz, bw * 0.35, bh * 0.8, 0.07, PAL.gold, rot)
}

/** Стойка с изогнутыми стальными ятаганами */
function drawCurvedYataganRack(ctx: CityCustomCtx, F: Frame, u: number, v: number, dy: number): void {
  const ch = ctx.chunkAt(F.X(u, v), F.Z(u, v))
  F.box(u - 1.1, v, dy, 0.14, 1.35, 0.42, PAL.timber)
  F.box(u + 1.1, v, dy, 0.14, 1.35, 0.42, PAL.timber)
  F.box(u, v, dy + 0.35, 2.35, 0.1, 0.12, PAL.timberMid)
  F.box(u, v, dy + 1.05, 2.35, 0.1, 0.12, PAL.timberMid)
  for (let k = -1; k <= 1; k++) {
    const ku = u + k * 0.62
    // Рукоять, перекрестье-гарда-диск (цуба) и два изогнутых сегмента лезвия
    F.box(ku, v - 0.12, dy + 0.42, 0.07, 0.28, 0.07, PAL.timber)
    F.cyl(ku, v - 0.12, dy + 0.68, 0.09, 0.05, 6, PAL.gold)
    const b1 = F.P(ku, v - 0.12, dy + 0.72)
    const b2 = F.P(ku + 0.14, v + 0.04, dy + 1.14)
    const b3 = F.P(ku + 0.36, v + 0.16, dy + 1.46)
    ch.solid.tri(b1, [b1[0] + 0.06, b1[1], b1[2]], b2, PAL.steel)
    ch.solid.tri([b1[0] + 0.06, b1[1], b1[2]], [b2[0] + 0.06, b2[1], b2[2]], b2, PAL.steel)
    ch.solid.tri(b2, [b2[0] + 0.05, b2[1], b2[2]], b3, PAL.steel)
  }
}

/** Деревянный пайковый ларь меры зерна коку */
function drawKokuBin(F: Frame, u: number, v: number, dy: number, w = 1.6, d = 1.15, h = 0.85): void {
  F.box(u, v, dy, w, h, d, PAL.timberLight)
  for (const sd of [-1, 1]) {
    F.box(u + sd * (w * 0.46), v, dy, 0.1, h + 0.04, d + 0.06, PAL.timber)
    F.box(u, v + sd * (d * 0.46), dy, w + 0.06, h + 0.04, 0.1, PAL.timber)
  }
  F.box(u, v, dy + h * 0.45, w + 0.06, 0.08, d + 0.06, PAL.iron)
  // Насыпь зерна сверху
  F.box(u, v, dy + h - 0.04, w * 0.84, 0.16, d * 0.8, PAL.grain)
  F.cyl(u + w * 0.18, v, dy + h + 0.08, 0.24, 0.22, 6, PAL.timberMid, 0.28)
}

/** Без-крестовый сливовый павильон-ворота (4 опоры, двойная балка, выгнутая крыша и солнечный веер) */
function drawPlumGatePavilion(ctx: CityCustomCtx, F: Frame, u: number, v: number, dy: number, span = 5.4, h = 4.2, extraRot = 0): void {
  const gx = F.X(u, v)
  const gz = F.Z(u, v)
  const GF = makeFrame(ctx, gx, F.y + dy, gz, F.rot + extraRot)
  const postU = span * 0.46
  const postV = 1.05
  for (const su of [-postU, postU]) {
    for (const sv of [-postV, postV]) {
      GF.cyl(su, sv, 0, 0.34, 0.45, 6, PAL.basalt)
      GF.cyl(su, sv, 0.45, 0.2, h - 0.45, 8, PAL.timber)
    }
    GF.box(su, 0, h * 0.72, 0.24, 0.26, postV * 2 + 0.4, PAL.timberMid)
  }
  // Двойные продольные перемычки (без вертикального ствола посредине — никакой формы креста!)
  GF.box(0, 0, h * 0.78, span + 0.8, 0.32, 0.42, PAL.plumDeep)
  GF.box(0, 0, h - 0.1, span + 1.2, 0.36, 0.56, PAL.timber)
  drawPagodaRoof(ctx, GF, 0, 0, h + 0.22, span + 2.6, 3.8, 1.5, PAL.plum, { flare: 0.42, rafters: true })
  drawFanCrest(ctx, GF.X(0, 1.55), GF.y + h + 0.08, GF.Z(0, 1.55), 0.78, 0.16, GF.rot)
  // Подвесные бумажные фонарики под перекладиной по краям прохода
  for (const sd of [-1, 1]) {
    const lx = GF.X(sd * (postU - 0.85), postV * 0.5)
    const lz = GF.Z(sd * (postU - 0.85), postV * 0.5)
    ctx.chunkAt(lx, lz).solid.box(lx, GF.y + h * 0.72 - 0.25, lz, 0.05, 0.3, 0.05, PAL.timber)
    ctx.chunkAt(lx, lz).glow.box(lx, GF.y + h * 0.72 - 0.72, lz, 0.28, 0.42, 0.28, '#ffffff', GF.rot)
    ctx.glows.push(lx, GF.y + h * 0.72 - 0.5, lz)
  }
}

/** Каменная лестница по оси v (от v0 на уровне y0 к v1 на уровне y1) */
function drawStoneStair(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v0: number,
  v1: number,
  dy0: number,
  dy1: number,
  width: number,
  addClimb = true
): void {
  const len = Math.abs(v1 - v0)
  const steps = Math.max(4, Math.round(len / 0.65))
  const stepD = len / steps
  const rise = dy1 - dy0
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps
    const sv = v0 + (v1 - v0) * t
    const sh = Math.max(0.25, rise * ((i + 1) / steps))
    F.box(u, sv, dy0, width, sh, stepD + 0.08, i % 2 === 0 ? PAL.basaltLight : PAL.basaltMid)
  }
  for (const sd of [-1, 1]) {
    const su = u + sd * (width / 2 + 0.25)
    F.box(su, (v0 + v1) / 2, dy0, 0.48, Math.max(0.5, rise * 0.75 + 0.35), len + 0.4, PAL.basaltDark)
  }
  if (addClimb) {
    ctx.addClimb(F.X(u, v0), F.Z(u, v0), F.X(u, v1), F.Z(u, v1), width - 0.3, F.y + dy0 + 0.1, F.y + dy1 + 0.1)
  }
}

/** 1. Запретный Двор Первой Ширмы (цитадель): ступенчатый базальтовый стилобат, 3-ярусный тэнсюкаку, сёдзи, торо, солнечный диск без крестов */
function buildForbiddenCourt(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = Math.max(36, m.L)
  const W = Math.max(22, m.W)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.48, W * 0.48)
  const deck1Y = maxG + 1.35
  const deck2Y = deck1Y + 1.35
  const B = makeFrame(ctx, m.x, deck1Y, m.z, m.rot)

  // Нижний массивный дварфийский стилобат (глубоко вкопан в склон)
  const baseDepth = deck1Y - (minG - 2.6)
  B.box(0, 0, -baseDepth, L * 0.96, baseDepth, W * 0.92, PAL.basalt)
  // Угловые и боковые контрфорсы стилобата
  for (const su of [-L * 0.48, -L * 0.24, 0, L * 0.24, L * 0.48]) {
    for (const sv of [-W * 0.46, W * 0.46]) {
      B.box(su, sv, -baseDepth, 1.3, baseDepth + 0.4, 1.1, PAL.basaltDark)
    }
  }
  // Верхняя терраса Запретного Двора
  B.box(0, -W * 0.08, 0, L * 0.7, 1.35, W * 0.68, PAL.basaltMid)
  // Каменные лестницы на стилобат и на верхнюю террасу (+v)
  drawStoneStair(ctx, B, 0, W * 0.49, W * 0.37, minG - deck1Y - 0.2, 0, 7.2, true)
  drawStoneStair(ctx, B, 0, W * 0.27, W * 0.16, 0, 1.35, 6.2, true)

  // Без-крестовые сливовые ворота на нижней террасе перед лестницей
  drawPlumGatePavilion(ctx, B, 0, W * 0.34, 0, 5.8, 4.3)

  // Боковые галереи сёдзи по флангам двора
  for (const sd of [-1, 1]) {
    const wu = sd * (L * 0.36)
    const wv = -W * 0.06
    B.box(wu, wv, 0, L * 0.16, 0.35, W * 0.56, PAL.basalt)
    B.box(wu, wv, 0.35, L * 0.13, 3.6, W * 0.5, PAL.plasterWarm)
    drawPagodaRoof(ctx, B, wu, wv, 3.95, L * 0.18, W * 0.56, 1.5, PAL.plumDeep, { flare: 0.32 })
    drawShojiScreen(ctx, B, wu - sd * (L * 0.066), wv, 0.65, W * 0.34, 2.5, Math.PI / 2, { addGlowPt: true })
  }

  // Главный 3-ярусный замок-пагода (тэнсюкаку) на верхней террасе (dy = 1.35 от deck1Y -> deck2Y)
  const ku = 0
  const kv = -W * 0.1
  const d2 = 1.35
  // Каменный цоколь-исигаки замка
  const kBaseL = Math.min(16.5, L * 0.34)
  const kBaseW = Math.min(12.2, W * 0.44)
  const ishiH = 3.0
  B.box(ku, kv, d2, kBaseL, ishiH, kBaseW, PAL.basaltDark)
  B.box(ku, kv, d2 + ishiH - 0.3, kBaseL + 0.5, 0.35, kBaseW + 0.5, PAL.basaltLight)

  // Ярус 1: белёный зал Архонта с тёмным деревом и сёдзи
  const y1 = d2 + ishiH + 0.05
  const h1 = 4.2
  const w1L = kBaseL * 0.86
  const w1W = kBaseW * 0.84
  B.box(ku, kv, y1, w1L, h1, w1W, PAL.plaster)
  for (const su of [-w1L * 0.48, 0, w1L * 0.48]) {
    for (const sv of [-w1W * 0.48, w1W * 0.48]) {
      B.box(ku + su, kv + sv, y1, 0.34, h1, 0.34, PAL.timber)
    }
  }
  for (const sv of [-w1W * 0.5 - 0.02, w1W * 0.5 + 0.02]) {
    drawShojiScreen(ctx, B, ku, kv + sv, y1 + 0.55, w1L * 0.56, 2.75, 0, { addGlowPt: sv > 0 })
  }
  drawPagodaRoof(ctx, B, ku, kv, y1 + h1, w1L + 3.8, w1W + 3.6, 2.2, PAL.plum, { flare: 0.58, gableFront: true })

  // Ярус 2: ярусные галереи с верандой и сёдзи
  const y2 = y1 + h1 + 1.35
  const h2 = 3.7
  const w2L = w1L * 0.74
  const w2W = w1W * 0.74
  B.box(ku, kv, y2, w2L + 1.2, 0.25, w2W + 1.2, PAL.timber)
  B.box(ku, kv, y2 + 0.25, w2L, h2, w2W, PAL.plasterWarm)
  for (const sv of [-w2W * 0.5 - 0.02, w2W * 0.5 + 0.02]) {
    drawShojiScreen(ctx, B, ku, kv + sv, y2 + 0.6, w2L * 0.54, 2.45, 0)
  }
  drawPagodaRoof(ctx, B, ku, kv, y2 + 0.25 + h2, w2L + 3.4, w2W + 3.2, 2.0, PAL.plumBright, { flare: 0.52, gableFront: true })

  // Ярус 3: верхнее святилище Света под солнечным диском
  const y3 = y2 + 0.25 + h2 + 1.2
  const h3 = 3.4
  const w3L = w2L * 0.66
  const w3W = w2W * 0.68
  B.box(ku, kv, y3, w3L + 0.9, 0.22, w3W + 0.9, PAL.timber)
  B.box(ku, kv, y3 + 0.22, w3L, h3, w3W, PAL.plaster)
  drawShojiScreen(ctx, B, ku, kv + w3W * 0.5 + 0.02, y3 + 0.55, w3L * 0.62, 2.15, 0, { addGlowPt: true })
  drawShojiScreen(ctx, B, ku, kv - w3W * 0.5 - 0.02, y3 + 0.55, w3L * 0.62, 2.15, 0)
  drawPagodaRoof(ctx, B, ku, kv, y3 + 0.22 + h3, w3L + 3.2, w3W + 3.0, 2.3, PAL.plum, { flare: 0.55 })

  // Золотой солнечный диск-венец на верхушке пагоды (БЕЗ креста!)
  const apexLocal = y3 + 0.22 + h3 + 2.3
  B.cyl(ku, kv, apexLocal - 0.2, 0.65, 0.55, 8, PAL.goldDark, 0.42)
  drawSunDisc(ctx, B.X(ku, kv), deck1Y + apexLocal + 0.35, B.Z(ku, kv), 1.45, 0.28, m.rot, true)

  // Каменные фонари торо по углам двора и на входе
  const toroCoords: [number, number, number][] = [
    [-L * 0.32, W * 0.22, d2],
    [L * 0.32, W * 0.22, d2],
    [-L * 0.32, -W * 0.36, d2],
    [L * 0.32, -W * 0.36, d2],
    [-4.4, W * 0.43, 0],
    [4.4, W * 0.43, 0],
  ]
  for (const [tu, tv, tdy] of toroCoords) {
    drawToroLantern(ctx, B.X(tu, tv), deck1Y + tdy, B.Z(tu, tv), m.rot, 1.05)
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 1.2, m.i + 1)
  return deck1Y + apexLocal + 3.8
}

/** 2. Палата Трёх Ширм (Бакуфу): ставка с тремя светящимися ширмами сёдзи, веером и ларями коку */
function buildThreeScreensHall(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = Math.max(28, m.L)
  const W = Math.max(18, m.W)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.48, W * 0.48)
  const deckY = maxG + 1.15
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  // Базальтовая терраса и ступени к площади (+v)
  const baseH = deckY - (minG - 2.2)
  B.box(0, 0, -baseH, L * 0.96, baseH, W * 0.94, PAL.basalt)
  B.box(0, 0, -0.25, L * 0.98, 0.28, W * 0.96, PAL.basaltLight)
  drawStoneStair(ctx, B, 0, W * 0.5, W * 0.41, minG - deckY - 0.1, 0, 7.6, true)

  // Главный корпус Ставки Бакуфу в глубине террасы (-v)
  const hallV = -W * 0.19
  const hallL = L * 0.8
  const hallW = W * 0.44
  const h1 = 4.4
  B.box(0, hallV, 0, hallL + 1.6, 0.32, hallW + 2.2, PAL.timber) // деревянная веранда энгава
  B.box(0, hallV, 0.32, hallL, h1, hallW, PAL.plaster)
  for (let k = -3; k <= 3; k++) {
    B.box(k * (hallL * 0.145), hallV + hallW * 0.5 + 0.04, 0.32, 0.24, h1, 0.24, PAL.timber)
  }
  for (const su of [-hallL * 0.28, 0, hallL * 0.28]) {
    drawShojiScreen(ctx, B, su, hallV + hallW * 0.5 + 0.05, 0.65, hallL * 0.22, 2.75, 0, { addGlowPt: su === 0 })
  }
  drawPagodaRoof(ctx, B, 0, hallV, 0.32 + h1, hallL + 3.4, hallW + 3.2, 2.4, PAL.indigoDark, { flare: 0.48, gableFront: true })

  // Верхний ярус зала сверки ставок
  const h2 = 3.2
  const topY = 0.32 + h1 + 1.25
  B.box(0, hallV, topY, hallL * 0.48, h2, hallW * 0.64, PAL.plasterWarm)
  drawShojiScreen(ctx, B, 0, hallV + hallW * 0.32 + 0.03, topY + 0.45, hallL * 0.3, 1.9, 0)
  drawPagodaRoof(ctx, B, 0, hallV, topY + h2, hallL * 0.58, hallW * 0.82, 2.0, PAL.plum, { flare: 0.44 })

  // Золотой веерный герб-полукруг над передним свесом главного фасада
  drawFanCrest(ctx, B.X(0, hallV + hallW * 0.5 + 1.48), deckY + 0.32 + h1 - 0.12, B.Z(0, hallV + hallW * 0.5 + 1.48), 1.95, 0.24, m.rot)

  // ТРИ НАГЛЯДНЫЕ РАЗДВИНУТЫЕ СВЕТЯЩИЕСЯ ШИРМЫ (Архонт — Сёгун — Сиккэн) на открытой передней террасе!
  const screens: { u: number; v: number; rot: number; trim: string; crest: 'sun' | 'fan' | 'none' }[] = [
    { u: -L * 0.18, v: W * 0.14, rot: 0.18, trim: PAL.timber, crest: 'sun' },
    { u: 0, v: W * 0.2, rot: -0.05, trim: PAL.plumBright, crest: 'fan' },
    { u: L * 0.18, v: W * 0.27, rot: -0.22, trim: PAL.timberMid, crest: 'none' },
  ]
  for (const sc of screens) {
    // Каждая ширма — двухстворчатый светящийся сёдзи-складень (byōbu) в тёмной раме
    drawShojiScreen(ctx, B, sc.u - 1.05, sc.v, 0, 2.25, 3.35, sc.rot + 0.18, {
      trimCol: sc.trim,
      addGlowPt: true,
      standing: true,
    })
    drawShojiScreen(ctx, B, sc.u + 1.05, sc.v + 0.18, 0, 2.25, 3.35, sc.rot - 0.18, {
      trimCol: sc.trim,
      addGlowPt: false,
      standing: true,
    })
    if (sc.crest === 'sun') {
      drawSunDisc(ctx, B.X(sc.u, sc.v), deckY + 3.4, B.Z(sc.u, sc.v), 0.52, 0.12, m.rot + sc.rot, false)
    } else if (sc.crest === 'fan') {
      drawFanCrest(ctx, B.X(sc.u, sc.v + 0.1), deckY + 3.42, B.Z(sc.u, sc.v + 0.1), 0.68, 0.12, m.rot + sc.rot)
    }
  }

  // Зерновые мерные лари коку и кули по краям открытой террасы
  for (const sd of [-1, 1]) {
    const ku = sd * (L * 0.36)
    drawKokuBin(B, ku, W * 0.14, 0, 1.8, 1.2, 0.9)
    drawKokuBin(B, ku, W * 0.28, 0, 1.6, 1.15, 0.85)
    B.cyl(ku - sd * 1.35, W * 0.21, 0, 0.36, 0.72, 7, PAL.plasterWarm, 0.28)
  }

  // Фонари торо по бокам лестницы
  for (const sd of [-1, 1]) {
    drawToroLantern(ctx, B.X(sd * 4.8, W * 0.42), deckY, B.Z(sd * 4.8, W * 0.42), m.rot, 1.0)
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 1.2, m.i + 1)
  return deckY + topY + h2 + 2.2
}

/** 3. Казармы I Пограничного легиона: укреплённый плац, 2-ярусная дозорная пагода, арсенал с ятаганами, нобори и жаровни */
function buildLegionBarracks(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = Math.max(36, m.L)
  const W = Math.max(28, m.W)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.48, W * 0.48)
  const deckY = maxG + 1.1
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  // Каменная платформа плаца и подпорная стена
  const baseH = deckY - (minG - 2.4)
  B.box(0, 0, -baseH, L * 0.96, baseH, W * 0.94, PAL.basalt)
  B.box(0, 0, -0.08, L * 0.9, 0.14, W * 0.88, PAL.basaltMid)

  // Укреплённый каменный парапет по периметру с широкими воротами на +v
  const wallH = 2.0
  const gateHalf = 4.2
  const segLen = L * 0.46 - gateHalf
  B.box(0, -W * 0.45, 0, L * 0.94, wallH, 1.35, PAL.basaltDark)
  for (const sd of [-1, 1]) {
    B.box(sd * L * 0.46, 0, 0, 1.35, wallH, W * 0.92, PAL.basaltDark)
    B.box(sd * (gateHalf + segLen / 2), W * 0.45, 0, segLen, wallH, 1.35, PAL.basaltDark)
    // Массивные привратные пилоны с веерными гербами
    B.box(sd * (gateHalf + 0.9), W * 0.45, 0, 2.2, 3.6, 2.2, PAL.basalt)
    drawFanCrest(ctx, B.X(sd * (gateHalf + 0.9), W * 0.45 + 1.15), deckY + 2.4, B.Z(sd * (gateHalf + 0.9), W * 0.45 + 1.15), 0.72, 0.14, m.rot)
  }
  drawStoneStair(ctx, B, 0, W * 0.51, W * 0.43, minG - deckY - 0.1, 0, 7.6, true)

  // 2-ярусная дозорная пагода в северо-западной четверти (-u, -v)
  const pu = -L * 0.26
  const pv = -W * 0.21
  const ps = 9.2
  B.box(pu, pv, 0, ps, 2.8, ps, PAL.basalt)
  B.box(pu, pv, 2.8, ps * 0.82, 4.0, ps * 0.82, PAL.plaster)
  drawShojiScreen(ctx, B, pu, pv + ps * 0.41 + 0.04, 3.3, ps * 0.5, 2.2, 0)
  drawPagodaRoof(ctx, B, pu, pv, 6.8, ps + 1.8, ps + 1.8, 2.0, PAL.plum, { flare: 0.45 })

  const y2 = 8.0
  const ps2 = ps * 0.62
  B.box(pu, pv, y2, ps2 + 1.0, 0.25, ps2 + 1.0, PAL.timber)
  B.box(pu, pv, y2 + 0.25, ps2, 3.4, ps2, PAL.plasterWarm)
  for (const sv of [-ps2 * 0.5 - 0.03, ps2 * 0.5 + 0.03]) {
    drawShojiScreen(ctx, B, pu, pv + sv, y2 + 0.65, ps2 * 0.58, 1.9, 0, { addGlowPt: sv > 0 })
  }
  drawPagodaRoof(ctx, B, pu, pv, y2 + 3.65, ps2 + 2.4, ps2 + 2.4, 2.2, PAL.indigoDark, { flare: 0.45 })
  const towerTop = y2 + 5.85
  drawSunDisc(ctx, B.X(pu, pv), deckY + towerTop + 0.2, B.Z(pu, pv), 0.9, 0.18, m.rot, false)

  // Казарменный корпус сменной вахты (+u, -v)
  const bu = L * 0.16
  const bv = -W * 0.24
  B.box(bu, bv, 0, L * 0.48, 3.8, W * 0.28, PAL.plaster)
  for (let k = -2; k <= 2; k++) {
    B.box(bu + k * (L * 0.095), bv + W * 0.14 + 0.05, 0, 0.22, 3.8, 0.22, PAL.timber)
  }
  drawShojiScreen(ctx, B, bu, bv + W * 0.14 + 0.06, 0.7, L * 0.32, 2.2, 0)
  drawPagodaRoof(ctx, B, bu, bv, 3.8, L * 0.52, W * 0.34, 1.9, PAL.plumDeep, { flare: 0.38 })

  // Длинный арсенальный навес (+u) со стойками изогнутых ятаганов
  const au = L * 0.31
  const av = W * 0.09
  const aL = 5.4
  const aW = W * 0.46
  for (const su of [-aL * 0.42, aL * 0.42]) {
    for (let j = -2; j <= 2; j++) {
      B.cyl(au + su, av + j * (aW * 0.21), 0, 0.18, 3.2, 6, PAL.timber)
    }
  }
  drawPagodaRoof(ctx, B, au, av, 3.2, aL + 1.4, aW + 1.6, 1.5, PAL.plum, { flare: 0.32 })
  for (let j = -1; j <= 1; j++) {
    drawCurvedYataganRack(ctx, B, au - 0.5, av + j * (aW * 0.26), 0)
  }
  // Ящики с лориками рядом с навесом
  for (let k = 0; k < 3; k++) {
    B.box(au - 2.6, av + (k - 1) * 1.5, 0, 1.2, 0.8, 0.9, PAL.timberLight)
  }

  // Сливово-золотые вертикальные штандарты нобори (строго БЕЗ крестов!)
  for (const [nu, nv] of [[-L * 0.14, W * 0.36], [L * 0.14, W * 0.36], [-L * 0.05, -W * 0.05], [L * 0.16, W * 0.12]] as const) {
    drawNoboriBanner(ctx, B.X(nu, nv), deckY, B.Z(nu, nv), m.rot, 5.2, PAL.plumRoyal)
  }

  // Факельные жаровни по углам плаца
  for (const [fu, fv] of [[-L * 0.36, W * 0.34], [L * 0.36, W * 0.34], [-L * 0.36, -W * 0.04], [L * 0.16, -W * 0.04]] as const) {
    B.cyl(fu, fv, 0, 0.45, 0.7, 6, PAL.basalt, 0.35)
    B.cyl(fu, fv, 0.7, 0.32, 0.45, 8, PAL.iron, 0.55)
    B.glow(fu, fv, 1.05, 0.55, 0.45, 0.55, 0, true)
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 1.2, m.i + 1)
  return deckY + towerTop + 2.4
}

/** 4. Оружейный и литейный цех сменной вахты: каменный горн с дымом, свечение печи, навес кузницы и ящики с рудой */
function buildArmoryForge(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = Math.max(24, m.L)
  const W = Math.max(12, m.W)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.48, W * 0.48)
  const deckY = maxG + 0.85
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 2.0)
  B.box(0, 0, -baseH, L * 0.96, baseH, W * 0.94, PAL.basaltDark)

  // Тяжёлый каменный плавильный горн и дымовая труба (-u)
  const fu = -L * 0.3
  const fv = -W * 0.1
  B.box(fu, fv, 0, 4.6, 3.2, 4.4, PAL.basalt)
  B.cyl(fu, fv, 3.2, 1.75, 5.8, 8, PAL.basaltMid, 1.05)
  B.cyl(fu, fv, 9.0, 1.25, 0.35, 8, PAL.iron, 1.25)
  // Раскалённый зев печи и жар наверху трубы
  B.glow(fu + 2.32, fv, 0.45, 0.16, 1.35, 1.45, 0, true)
  B.glow(fu, fv + 2.22, 0.45, 1.35, 1.25, 0.16, 0, true)
  B.glow(fu, fv, 9.25, 0.85, 0.15, 0.85, 0, false)
  ctx.smokeSrc.push([B.X(fu, fv), deckY + 9.6, B.Z(fu, fv)])

  // Длинный кузнечный навес (+u)
  const su = L * 0.12
  const sv = -W * 0.08
  const sL = L * 0.56
  const sW = W * 0.58
  for (let i = -2; i <= 2; i++) {
    for (const sd of [-1, 1]) {
      B.cyl(su + i * (sL * 0.22), sv + sd * (sW * 0.42), 0, 0.18, 3.4, 6, PAL.timber)
    }
  }
  drawPagodaRoof(ctx, B, su, sv, 3.4, sL + 1.8, sW + 1.6, 1.8, PAL.indigoDark, { flare: 0.34 })

  // Под навесом: два кузнечных горна, наковальни и стойка готовых клинков
  for (const hu of [su - sL * 0.24, su + sL * 0.16]) {
    B.box(hu, sv - sW * 0.24, 0, 1.8, 1.1, 1.4, PAL.basaltMid)
    B.glow(hu, sv - sW * 0.24, 1.05, 0.85, 0.24, 0.65, 0, true)
    B.cyl(hu, sv + 0.6, 0, 0.32, 0.55, 7, PAL.timber)
    B.box(hu, sv + 0.6, 0.55, 0.72, 0.28, 0.34, PAL.iron)
  }
  drawCurvedYataganRack(ctx, B, su + sL * 0.34, sv + 0.5, 0)

  // Ящики с железной и серебряной рудой, уголь и слитки на передней площадке (+v)
  for (let k = -2; k <= 2; k++) {
    const cu = k * (L * 0.16)
    const cv = W * 0.3
    B.box(cu, cv, 0, 1.65, 0.85, 1.2, PAL.timberLight)
    B.box(cu, cv, 0.82, 1.3, 0.28, 0.9, k % 2 === 0 ? PAL.basaltMid : PAL.steel)
    if (k % 2 === 0) B.box(cu + 1.25, cv, 0, 0.85, 0.52, 0.7, PAL.indigoDeep)
  }
  drawToroLantern(ctx, B.X(L * 0.42, W * 0.34), deckY, B.Z(L * 0.42, W * 0.34), m.rot, 0.92)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 1.2, m.i + 1)
  return deckY + 9.6
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  if (ctx.style !== 'yatagan') return null
  const name = m.name || ''
  if (isForbiddenCourt(name)) return buildForbiddenCourt(ctx, m)
  if (isThreeScreens(name)) return buildThreeScreensHall(ctx, m)
  if (isLegionBarracks(name)) return buildLegionBarracks(ctx, m)
  if (isArmoryForge(name)) return buildArmoryForge(ctx, m)
  return null
}

/** Расставляет японские каменные фонари торо на подходах к памятникам, площадях, мостах и вдоль главных дорог */
function buildToroNetwork(ctx: CityCustomCtx): void {
  const placed: P2[] = []
  const maxLamps = ctx.mobile ? 22 : 48
  const minSep = 15

  const tryPlace = (x: number, z: number, rot: number, scale = 0.95): boolean => {
    if (placed.length >= maxLamps || ctx.glows.length > 940) return false
    if (!isPointFree(ctx, x, z, 0.25)) return false
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < minSep)) return false
    placed.push([x, z])
    drawToroLantern(ctx, x, ctx.heightAt(x, z), z, rot, scale)
    return true
  }

  // 1. Подходы к главным памятникам (особенно Запретный Двор и Палата Трёх Ширм)
  const hub = ctx.squares[0] ? ctx.centerOf(ctx.squares[0]) : ctx.center
  for (const [bi] of ctx.marks) {
    const b = ctx.blds[bi]
    if (!b) continue
    const o = ctx.obbOf(b.r)
    let rot = Math.atan2(o.uz, o.ux)
    if (-Math.sin(rot) * (hub[0] - o.cx) + Math.cos(rot) * (hub[1] - o.cz) < 0) rot += Math.PI
    const fx = -Math.sin(rot)
    const fz = Math.cos(rot)
    const ux = Math.cos(rot)
    const uz = Math.sin(rot)
    for (const sd of [-1, 1]) {
      const dist = o.W * 0.5 + 4.2
      tryPlace(o.cx + fx * dist + ux * sd * 4.5, o.cz + fz * dist + uz * sd * 4.5, rot, 1.0)
    }
  }

  // 2. Углы и края главных площадей
  for (const sq of ctx.squares) {
    const c = ctx.centerOf(sq)
    for (let i = 0; i < sq.length; i++) {
      const p = sq[i]
      const q = sq[(i + 1) % sq.length]
      const mx = (p[0] + q[0]) * 0.5
      const mz = (p[1] + q[1]) * 0.5
      const ix = mx + (c[0] - mx) * 0.14
      const iz = mz + (c[1] - mz) * 0.14
      tryPlace(ix, iz, Math.atan2(c[1] - mz, c[0] - mx), 1.0)
    }
  }

  // 3. Мосты (если есть)
  for (const br of ctx.bridges) {
    const px = -br.uz
    const pz = br.ux
    for (const d of [0.8, br.L - 0.8]) {
      for (const sd of [-1, 1]) {
        const bx = br.a[0] + br.ux * d + px * sd * (br.w * 0.5 + 0.8)
        const bz = br.a[1] + br.uz * d + pz * sd * (br.w * 0.5 + 0.8)
        tryPlace(bx, bz, Math.atan2(br.uz, br.ux), 0.9)
      }
    }
  }

  // 4. Главные дороги через город
  const roadStep = ctx.mobile ? 38 : 26
  for (const rd of ctx.roads) {
    let acc = 10
    for (let i = 1; i < rd.r.length; i++) {
      const a = rd.r[i - 1]
      const b = rd.r[i]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (len < 1) continue
      const ux = (b[0] - a[0]) / len
      const uz = (b[1] - a[1]) / len
      for (let t = roadStep - acc; t < len; t += roadStep) {
        const px = a[0] + ux * t
        const pz = a[1] + uz * t
        if (Math.hypot(px - ctx.center[0], pz - ctx.center[1]) > ctx.radius * 1.18) continue
        const sd = placed.length % 2 === 0 ? 1 : -1
        const off = rd.w * 0.5 + 1.35
        tryPlace(px - uz * off * sd, pz + ux * off * sd, Math.atan2(uz, ux), 0.92)
      }
      acc = (acc + len) % roadStep
    }
  }
}

/** Дварфийские подпорные стены с контрфорсами на крутых свободных склонах */
function buildDwarvenRetainingWalls(ctx: CityCustomCtx): void {
  const maxWalls = ctx.mobile ? 6 : 12
  const step = ctx.mobile ? 13 : 10
  const cands: { x: number; z: number; rot: number; slope: number }[] = []

  for (let x = 18; x < ctx.W - 18; x += step) {
    for (let z = 18; z < ctx.H - 18; z += step) {
      const dist = Math.hypot(x - ctx.center[0], z - ctx.center[1])
      if (dist < 16 || dist > Math.max(120, ctx.radius * 1.25)) continue
      const gx = ctx.heightAt(x + 5, z) - ctx.heightAt(x - 5, z)
      const gz = ctx.heightAt(x, z + 5) - ctx.heightAt(x, z - 5)
      const slope = Math.hypot(gx, gz)
      if (slope < 1.1) continue
      // Стена идёт поперёк градиента склона (+v смотрит вниз по склону)
      const rot = Math.atan2(-gz, -gx) - Math.PI / 2
      if (!isRectClear(ctx, x, z, rot, 4.8, 1.8, 0.4)) continue
      cands.push({ x, z, rot, slope })
    }
  }

  cands.sort((a, b) => b.slope - a.slope)
  const placed: P2[] = []
  for (const c of cands) {
    if (placed.length >= maxWalls) break
    if (placed.some((p) => Math.hypot(p[0] - c.x, p[1] - c.z) < 19)) continue
    placed.push([c.x, c.z])

    const wallLen = 7.8
    const F = makeFrame(ctx, c.x, 0, c.z, c.rot)
    const { minG, maxG } = groundRange(ctx, F, wallLen * 0.48, 1.2)
    const topY = maxG + 1.55
    const wallH = Math.max(2.6, topY - (minG - 1.8))
    const B = makeFrame(ctx, c.x, topY, c.z, c.rot)

    B.box(0, 0, -wallH, wallLen, wallH, 1.15, PAL.basalt)
    B.box(0, 0, -0.18, wallLen + 0.35, 0.24, 1.38, PAL.basaltLight)
    for (const bu of [-wallLen * 0.36, 0, wallLen * 0.36]) {
      B.box(bu, 0.65, -wallH, 0.95, wallH * 0.9, 0.85, PAL.basaltDark)
    }
    drawToroLantern(ctx, B.X(wallLen * 0.42, 0), topY + 0.06, B.Z(wallLen * 0.42, 0), c.rot, 0.82)
    ctx.fillLine([[B.X(-wallLen / 2, 0), B.Z(-wallLen / 2, 0)], [B.X(wallLen / 2, 0), B.Z(wallLen / 2, 0)]], 2.2, -1)
  }
}

/** Ярусные воротца-пагоды и веерные стенды указов о пайках коку у площади и главных путей */
function buildGatesAndFanStands(ctx: CityCustomCtx, R: () => number): void {
  const placed: P2[] = []
  const sq = ctx.squares[0]
  if (sq) {
    const sc = ctx.centerOf(sq)
    // Веерный стенд-доска указов коку на краю главной площади
    for (let i = 0; i < sq.length && placed.length < 1; i++) {
      const p = sq[i]
      const q = sq[(i + 1) % sq.length]
      const mx = (p[0] + q[0]) * 0.5
      const mz = (p[1] + q[1]) * 0.5
      const sx = mx + (sc[0] - mx) * 0.2
      const sz = mz + (sc[1] - mz) * 0.2
      const rot = Math.atan2(sc[1] - mz, sc[0] - mx) - Math.PI / 2
      if (!isRectClear(ctx, sx, sz, rot, 2.2, 1.2, 0.3)) continue
      placed.push([sx, sz])
      const y = ctx.heightAt(sx, sz)
      const F = makeFrame(ctx, sx, y, sz, rot)
      F.box(-1.15, 0, -0.1, 0.22, 2.75, 0.22, PAL.timber)
      F.box(1.15, 0, -0.1, 0.22, 2.75, 0.22, PAL.timber)
      F.box(0, 0, 0.85, 2.15, 1.35, 0.14, PAL.plasterWarm)
      F.box(0, 0, 2.15, 2.4, 0.14, 0.22, PAL.plumRoyal)
      drawPagodaRoof(ctx, F, 0, 0, 2.65, 3.2, 1.6, 0.95, PAL.plum, { flare: 0.28, rafters: false })
      drawFanCrest(ctx, F.X(0, 0), y + 3.62, F.Z(0, 0), 0.62, 0.12, rot)
      ctx.blockProp(sx, sz, 1.5)
    }
  }

  // Декоративные сливовые воротца-пагоды на подходах вдоль главных дорог к центру
  const maxGates = ctx.mobile ? 2 : 3
  let gateCount = 0
  for (const rd of ctx.roads) {
    if (gateCount >= maxGates || rd.r.length < 2) continue
    for (let i = 1; i < rd.r.length && gateCount < maxGates; i++) {
      const a = rd.r[i - 1]
      const b = rd.r[i]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (len < 8) continue
      const t = 0.4 + R() * 0.2
      const gx = a[0] + (b[0] - a[0]) * t
      const gz = a[1] + (b[1] - a[1]) * t
      const dist = Math.hypot(gx - ctx.center[0], gz - ctx.center[1])
      if (dist < 18 || dist > ctx.radius * 0.88) continue
      if (placed.some((p) => Math.hypot(p[0] - gx, p[1] - gz) < 32)) continue
      const rot = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2
      const postSpan = Math.max(4.6, rd.w + 1.4)
      const c = Math.cos(rot)
      const s = Math.sin(rot)
      const pL: P2 = [gx - c * postSpan * 0.46, gz - s * postSpan * 0.46]
      const pR: P2 = [gx + c * postSpan * 0.46, gz + s * postSpan * 0.46]
      if (!isPointFree(ctx, pL[0], pL[1], 0.3) || !isPointFree(ctx, pR[0], pR[1], 0.3)) continue
      placed.push([gx, gz])
      const gy = Math.max(ctx.heightAt(pL[0], pL[1]), ctx.heightAt(pR[0], pR[1]))
      const F = makeFrame(ctx, gx, gy, gz, rot)
      drawPlumGatePavilion(ctx, F, 0, 0, 0, postSpan, 4.1)
      ctx.blockProp(pL[0], pL[1], 0.6)
      ctx.blockProp(pR[0], pR[1], 0.6)
      gateCount++
    }
  }
}

export function buildCountryFeatures(ctx: CityCustomCtx): void {
  if (ctx.style !== 'yatagan') return
  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 9311)
  buildToroNetwork(ctx)
  buildDwarvenRetainingWalls(ctx)
  buildGatesAndFanStands(ctx, R)
}
