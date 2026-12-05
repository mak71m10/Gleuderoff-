import type { BucketLike, CityCustomCtx, CustomMonInfo, P2, V3 } from './customCtx'

const slugOfSeed = (seedName: string): string => seedName.replace(/^map-city-/, '').toLowerCase()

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
  bark: '#6a4b32',
  plum: '#4d1b36',
  plumDeep: '#342230',
  plumBright: '#5b1e3f',
  plumRoyal: '#66123f',
  indigoDark: '#252630',
  indigoDeep: '#1c1d24',
  gold: '#d8b468',
  goldDark: '#a68238',
  copper: '#c98848',
  copperDark: '#945d28',
  shojiPaper: '#f4ede0',
  iron: '#26272c',
  steel: '#8c949e',
  grain: '#d6be7a',
  charcoal: '#1a191e',
  tarpaulin: '#3b434f',
  fishDry: '#c4a676',
} as const

const isForbiddenCourt = (n: string): boolean =>
  /запретн.*двор|первой ширм|обител.*архонт/i.test(n)
const isThreeScreens = (n: string): boolean =>
  /тр[её]х ширм|бакуфу|ставка с[её]гуна/i.test(n)
const isLegionBarracks = (n: string): boolean =>
  /казарм.*легион|пограничн.*легион/i.test(n)
const isCrossbowArsenal = (n: string): boolean =>
  /самострельщ|арбалет/i.test(n)
const isArmoryForge = (n: string): boolean =>
  !isCrossbowArsenal(n) && /оружейн.*литейн|литей.*цех|оружейн.*цех|сменной вахт|кузн.*горн/i.test(n)
const isKokuGranary = (n: string): boolean =>
  /амбар/i.test(n)
const isCastleKeep = (n: string): boolean =>
  /дз[её]камати|замок.*эльмин|замок.*остау|твердын.*ведел|фон штайн|замок.*морау/i.test(n)
const isSunShrine = (n: string): boolean =>
  !isForbiddenCourt(n) && /святилищ.*ораме|святилищ.*свет|храм рассвет|ораме.*аматерас/i.test(n)
const isBakufuHall = (n: string): boolean =>
  !isThreeScreens(n) &&
  (/сч[её]тн.*палат|приходных книг|штаб.*легиона|двор каменоломен|медн.*кузн.*плац/i.test(n))
const isCharcoalYard = (n: string): boolean =>
  /углежог|дровян|поленниц/i.test(n)
const isMineAdit = (n: string): boolean =>
  !isCharcoalYard(n) && /штольн|выработк|рудник|копи/i.test(n)
const isFishSmokehouse = (n: string): boolean =>
  /коптильн|вешал.*рыб|рыбн.*лабаз/i.test(n)
const isHarborDock = (n: string): boolean =>
  !isKokuGranary(n) && /причал|гаван.*страж|лодочн/i.test(n)
const isToriiOutpost = (n: string): boolean =>
  !isSunShrine(n) && /тории|сч[её]тн.*столб|караульн|огненн.*торо|маячн.*торо/i.test(n)

export function customMonSize(name: string, _N: number, style: string): [number, number] | null {
  if (style !== 'yatagan') return null
  if (isForbiddenCourt(name)) return [50, 28]
  if (isThreeScreens(name)) return [38, 24]
  if (isLegionBarracks(name)) return [48, 38]
  if (isCrossbowArsenal(name)) return [30, 14]
  if (isArmoryForge(name)) return /кузн.*горн/i.test(name) ? [17, 12] : [32, 15]
  if (isKokuGranary(name)) return [28, 12]
  if (isSunShrine(name)) return [28, 15]
  if (isBakufuHall(name)) return /палат/i.test(name) ? [36, 22] : [17, 12]
  if (isToriiOutpost(name)) return /маячн/i.test(name) ? [11, 11] : [17, 12]
  if (
    isCastleKeep(name) ||
    isCharcoalYard(name) ||
    isMineAdit(name) ||
    isFishSmokehouse(name) ||
    isHarborDock(name)
  ) {
    return [17, 12]
  }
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

/** 4. Оружейный и литейный цех сменной вахты (и кузницы Остау/деревень): каменный горн с дымом, свечение печи, навес и стойка ятаганов */
function buildArmoryForge(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const full = m.L >= 26 && m.W >= 14
  const L = full ? Math.max(24, m.L) : m.L
  const W = full ? Math.max(12, m.W) : m.W
  const sc = full ? 1 : Math.min(1, L / 32, W / 15)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.48, W * 0.48)
  const deckY = maxG + 0.85 * sc
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 2.0)
  B.box(0, 0, -baseH, L * 0.96, baseH, W * 0.94, PAL.basaltDark)

  // Тяжёлый каменный плавильный горн и дымовая труба (-u)
  const fu = -L * 0.3
  const fv = -W * 0.1
  const fSize = 4.6 * sc
  const fW = 4.4 * sc
  const fBaseH = 3.2 * sc
  const stackH = 5.8 * sc
  B.box(fu, fv, 0, fSize, fBaseH, fW, PAL.basalt)
  B.cyl(fu, fv, fBaseH, 1.75 * sc, stackH, 8, PAL.basaltMid, 1.05 * sc)
  B.cyl(fu, fv, fBaseH + stackH, 1.25 * sc, 0.35 * sc, 8, PAL.iron, 1.25 * sc)
  // Раскалённый зев печи и жар наверху трубы
  B.glow(fu + fSize * 0.505, fv, 0.45 * sc, 0.16 * sc, 1.35 * sc, 1.45 * sc, 0, true)
  B.glow(fu, fv + fW * 0.505, 0.45 * sc, 1.35 * sc, 1.25 * sc, 0.16 * sc, 0, true)
  B.glow(fu, fv, fBaseH + stackH + 0.25 * sc, 0.85 * sc, 0.15 * sc, 0.85 * sc, 0, false)
  const chimneyTop = fBaseH + stackH + 0.6 * sc
  ctx.smokeSrc.push([B.X(fu, fv), deckY + chimneyTop, B.Z(fu, fv)])

  // Длинный кузнечный навес (+u)
  const su = L * 0.12
  const sv = -W * 0.08
  const sL = L * 0.54
  const sW = W * 0.56
  const eaveH = 3.4 * sc
  for (let i = -2; i <= 2; i++) {
    for (const sd of [-1, 1]) {
      B.cyl(su + i * (sL * 0.22), sv + sd * (sW * 0.42), 0, 0.18 * sc, eaveH, 6, PAL.timber)
    }
  }
  drawPagodaRoof(ctx, B, su, sv, eaveH, sL + 1.4 * sc, sW + 1.2 * sc, 1.8 * sc, PAL.indigoDark, {
    flare: 0.32 * sc,
    rafters: full,
  })

  // Под навесом: горны, наковальни и стойка готовых клинков
  for (const hu of [su - sL * 0.24, su + sL * 0.16]) {
    B.box(hu, sv - sW * 0.24, 0, 1.8 * sc, 1.1 * sc, 1.4 * sc, PAL.basaltMid)
    B.glow(hu, sv - sW * 0.24, 1.05 * sc, 0.85 * sc, 0.24 * sc, 0.65 * sc, 0, true)
    B.cyl(hu, sv + 0.6 * sc, 0, 0.32 * sc, 0.55 * sc, 7, PAL.timber)
    B.box(hu, sv + 0.6 * sc, 0.55 * sc, 0.72 * sc, 0.28 * sc, 0.34 * sc, PAL.iron)
  }
  if (full) {
    drawCurvedYataganRack(ctx, B, su + sL * 0.34, sv + 0.5, 0)
  } else {
    B.box(su + sL * 0.34, sv + 0.4 * sc, 0, 1.6 * sc, 0.9 * sc, 0.45 * sc, PAL.timber)
    B.box(su + sL * 0.34, sv + 0.4 * sc, 0.9 * sc, 1.4 * sc, 0.28 * sc, 0.12 * sc, PAL.steel)
  }

  // Ящики с рудой, углём и слитками на передней площадке (+v)
  for (let k = -2; k <= 2; k++) {
    const cu = k * (L * 0.16)
    const cv = W * 0.3
    B.box(cu, cv, 0, 1.65 * sc, 0.85 * sc, 1.2 * sc, PAL.timberLight)
    B.box(cu, cv, 0.82 * sc, 1.3 * sc, 0.28 * sc, 0.9 * sc, k % 2 === 0 ? PAL.basaltMid : PAL.steel)
    if (k % 2 === 0 && full) B.box(cu + 1.25, cv, 0, 0.85, 0.52, 0.7, PAL.indigoDeep)
  }
  drawToroLantern(ctx, B.X(L * 0.42, W * 0.34), deckY, B.Z(L * 0.42, W * 0.34), m.rot, 0.92 * sc)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 1.2, m.i + 1)
  return deckY + chimneyTop
}

/** Традиционные врата тории Орамея и Аматерасу (две опоры + изогнутая двойная перекладина — СТРОГО БЕЗ КРЕСТОВ!) */
function drawToriiGate(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  rot: number,
  span: number,
  height: number,
  col: string = PAL.plumRoyal,
  withLantern = false
): void {
  const F = makeFrame(ctx, x, y, z, rot)
  const postU = span * 0.42
  const rBase = Math.max(0.16, span * 0.055)
  const rPost = Math.max(0.11, span * 0.036)
  for (const sd of [-1, 1]) {
    F.cyl(sd * postU, 0, -0.2, rBase, 0.55, 6, PAL.basaltDark)
    F.cyl(sd * postU, 0, 0.35, rPost, height - 0.35, 8, col, rPost * 0.9)
  }
  // Нижняя связующая балка нуки и верхняя изогнутая касаги
  F.box(0, 0, height * 0.74, span * 0.98, Math.max(0.18, height * 0.06), rPost * 1.9, PAL.timber)
  F.box(0, 0, height - 0.08, span * 1.12, Math.max(0.24, height * 0.075), rPost * 2.5, PAL.indigoDeep)
  F.box(0, 0, height + 0.14, span * 1.16, Math.max(0.16, height * 0.05), rPost * 2.7, col)
  // Загнутые кверху окончания верхней перекладины
  for (const sd of [-1, 1]) {
    const wx = F.X(sd * span * 0.54, 0)
    const wz = F.Z(sd * span * 0.54, 0)
    ctx.chunkAt(wx, wz).solid.box(wx, y + height + 0.22, wz, span * 0.16, Math.max(0.18, height * 0.055), rPost * 2.6, PAL.indigoDeep, rot)
  }
  // Круглый солнечный медальон по центру перемычки (вместо вертикальной рейки — никакой формы креста!)
  F.cyl(0, 0, height * 0.78, Math.max(0.22, height * 0.075), Math.max(0.18, rPost * 2.1), 10, PAL.gold)
  if (withLantern) {
    const lx = F.X(postU * 0.65, 0.18)
    const lz = F.Z(postU * 0.65, 0.18)
    ctx.chunkAt(lx, lz).solid.box(lx, y + height * 0.74 - 0.25, lz, 0.05, 0.28, 0.05, PAL.timber)
    ctx.chunkAt(lx, lz).glow.box(lx, y + height * 0.74 - 0.62, lz, 0.22, 0.34, 0.22, '#ffffff', rot)
    ctx.glows.push(lx, y + height * 0.74 - 0.45, lz)
  }
}

/** Мишень для испытания тяжёлых арбалетов гномов (концентрические круги, БЕЗ креста) */
function drawCrossbowTarget(F: Frame, u: number, v: number, dy: number, sc = 1): void {
  F.box(u - 0.42 * sc, v - 0.28 * sc, dy, 0.12 * sc, 1.7 * sc, 0.12 * sc, PAL.timber)
  F.box(u + 0.42 * sc, v - 0.28 * sc, dy, 0.12 * sc, 1.7 * sc, 0.12 * sc, PAL.timber)
  F.box(u, v + 0.16 * sc, dy + 0.85 * sc, 1.15 * sc, 1.15 * sc, 0.14 * sc, PAL.plasterWarm)
  F.box(u, v + 0.24 * sc, dy + 1.0 * sc, 0.78 * sc, 0.78 * sc, 0.08 * sc, PAL.plumRoyal)
  F.box(u, v + 0.28 * sc, dy + 1.18 * sc, 0.36 * sc, 0.36 * sc, 0.08 * sc, PAL.gold)
}

/** Поленница дров для углежогов */
function drawCordwoodPile(ctx: CityCustomCtx, F: Frame, u: number, v: number, dy: number, len: number, rows: number, extraRot = 0): void {
  const px = F.X(u, v)
  const pz = F.Z(u, v)
  const LF = makeFrame(ctx, px, F.y + dy, pz, F.rot + extraRot)
  for (let r = 0; r < rows; r++) {
    const cols = Math.max(2, rows + 1 - r)
    for (let c = 0; c < cols; c++) {
      const sv = (c - (cols - 1) / 2) * 0.34
      LF.box(0, sv, r * 0.28, len, 0.26, 0.28, (r + c) % 2 ? PAL.bark : PAL.timberMid)
    }
  }
  LF.box(-len * 0.45, 0, 0, 0.14, rows * 0.3 + 0.2, (rows + 1) * 0.36, PAL.timber)
  LF.box(len * 0.45, 0, 0, 0.14, rows * 0.3 + 0.2, (rows + 1) * 0.36, PAL.timber)
}

/** 5. Свайные зерновые амбары меры коку (Шёненхольм и сёла, строго в пределах m.L × m.W) */
function buildKokuGranary(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const sc = Math.min(1, L / 26, W / 11)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + Math.max(0.95, 1.7 * sc)
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  // Свайный фундамент с противокрысиными щитками
  const nCols = L >= 18 ? 4 : 3
  for (let i = 0; i < nCols; i++) {
    const su = -L * 0.41 + (L * 0.82 * i) / (nCols - 1)
    for (const sv of [-W * 0.38, 0, W * 0.38]) {
      const px = F.X(su, sv)
      const pz = F.Z(su, sv)
      const gy = ctx.heightAt(px, pz)
      const bot = gy - 1.2
      const ph = Math.max(1.2, deckY - bot)
      const ch = ctx.chunkAt(px, pz)
      ch.solid.cyl(px, bot, pz, 0.2 * sc + 0.08, ph, 6, PAL.timber)
      ch.solid.cyl(px, deckY - 0.35 * sc, pz, 0.4 * sc + 0.1, 0.1, 8, PAL.basaltMid)
    }
  }

  // Настил и лесенка
  B.box(0, 0, 0, L * 0.94, 0.24, W * 0.92, PAL.timberMid)
  if (L >= 14) {
    drawStoneStair(ctx, B, 0, W * 0.49, W * 0.4, minG - deckY - 0.1, 0, Math.min(3.6, L * 0.22), true)
  }

  // Срубные камеры амбара (сдвинуты на -v, чтобы на передней веранде +v стояли лари коку)
  const bL = L * 0.82
  const bW = W * 0.56
  const bV = -W * 0.12
  const wallH = Math.max(2.3, 3.3 * sc)
  B.box(0, bV, 0.24, bL, wallH, bW, PAL.plasterWarm)
  const bays = L >= 18 ? 3 : 2
  for (let i = 0; i <= bays; i++) {
    const bu = -bL * 0.5 + (bL * i) / bays
    B.box(bu, bV + bW * 0.5 + 0.04, 0.24, 0.24, wallH, 0.24, PAL.timber)
    B.box(bu, bV - bW * 0.5 - 0.04, 0.24, 0.24, wallH, 0.24, PAL.timber)
  }
  // Вентиляционные решётки амбара и световые фонарики
  for (let i = 0; i < bays; i++) {
    const bu = -bL * 0.5 + (bL * (i + 0.5)) / bays
    B.box(bu, bV + bW * 0.5 + 0.05, 0.65, bL / bays * 0.56, wallH * 0.55, 0.08, PAL.timberLight)
    B.box(bu, bV + bW * 0.5 + 0.09, 0.85, bL / bays * 0.44, 0.12, 0.08, PAL.iron)
  }
  drawPagodaRoof(ctx, B, 0, bV, 0.24 + wallH, Math.min(L * 0.96, bL + 2.2 * sc), Math.min(W * 0.72, bW + 1.8 * sc), 1.65 * sc + 0.4, PAL.indigoDark, {
    flare: 0.34 * sc + 0.1,
    rafters: L >= 16,
  })

  // Навес веранды, мерные лари коку и кули зерна на +v
  const nBins = L >= 18 ? 3 : 2
  for (let i = 0; i < nBins; i++) {
    const ku = (i - (nBins - 1) / 2) * (L * 0.26)
    drawKokuBin(B, ku, W * 0.28, 0.24, 1.5 * sc + 0.35, 0.95 * sc + 0.25, 0.72 * sc + 0.15)
  }
  B.glow(0, bV + bW * 0.5 + 0.25, wallH * 0.75, 0.28, 0.4, 0.28, 0, true)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 0.8, m.i + 1)
  return deckY + 0.24 + wallH + 1.65 * sc + 0.6
}

/** 6. Арсенал гномов-самострельщиков (Шёненхольм) */
function buildCrossbowArsenal(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const sc = Math.min(1, L / 28, W / 13)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.48, W * 0.48)
  const deckY = maxG + 0.75
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.8)
  B.box(0, 0, -baseH, L * 0.96, baseH, W * 0.94, PAL.basaltDark)

  // Цех клепальщиков (-u) под медным коньком и сливовой кровлей
  const hU = -L * 0.18
  const hL = L * 0.54
  const hW = W * 0.66
  const wallH = 3.8 * sc + 0.4
  B.box(hU, -W * 0.06, 0, hL, wallH, hW, PAL.plasterWarm)
  B.box(hU, -W * 0.06, wallH - 0.3, hL + 0.3, 0.28, hW + 0.3, PAL.copperDark)
  drawShojiScreen(ctx, B, hU, -W * 0.06 + hW * 0.5 + 0.04, 0.6, hL * 0.54, 2.0 * sc, 0, { addGlowPt: true })
  drawPagodaRoof(ctx, B, hU, -W * 0.06, wallH, hL + 1.6 * sc, hW + 1.6 * sc, 1.8 * sc, PAL.indigoDark, { flare: 0.32 * sc })

  // Горн и труба закалки арбалетных дуг (-u край)
  const cu = -L * 0.41
  const cv = -W * 0.24
  B.box(cu, cv, 0, 2.2 * sc, 2.0 * sc, 2.0 * sc, PAL.basalt)
  B.cyl(cu, cv, 2.0 * sc, 0.75 * sc, 3.6 * sc, 8, PAL.basaltMid, 0.52 * sc)
  B.glow(cu + 1.12 * sc, cv, 0.4, 0.14, 0.75 * sc, 0.75 * sc, 0, true)
  ctx.smokeSrc.push([B.X(cu, cv), deckY + 5.8 * sc, B.Z(cu, cv)])

  // Стрельбище и тяжёлые станочные арбалеты на козлах (+u)
  const yardU = L * 0.26
  for (const tv of [-W * 0.18, W * 0.18]) {
    // Станок арбалета: деревянное ложе + изогнутая стальная дуга (без формы креста)
    B.box(yardU - 1.4 * sc, tv, 0, 0.16, 0.95, 0.65, PAL.timber)
    B.box(yardU - 1.4 * sc, tv, 0.95, 2.0 * sc, 0.18, 0.24, PAL.timberLight)
    B.box(yardU - 0.5 * sc, tv, 1.05, 0.22, 0.16, 1.75 * sc, PAL.steel)
    drawCrossbowTarget(B, yardU + L * 0.16, tv, 0, sc * 0.95)
  }
  // Ящики с арбалетными болтами
  B.box(0, W * 0.32, 0, 2.0 * sc, 0.75, 1.0 * sc, PAL.timberLight)
  B.box(0, W * 0.32, 0.75, 1.6 * sc, 0.22, 0.75 * sc, PAL.copper)
  drawToroLantern(ctx, B.X(L * 0.42, W * 0.34), deckY, B.Z(L * 0.42, W * 0.34), m.rot, 0.85 * sc)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 0.8, m.i + 1)
  return deckY + wallH + 2.2 * sc
}

/** 7. Храм/святилище Света Орамея и Аматерасу (тории, сёдзи, солнечный диск — БЕЗ КРЕСТОВ!) */
function buildSunShrine(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const sc = Math.min(1, L / 28, W / 15)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.8 * sc + 0.25
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.8)
  B.box(0, 0, -baseH, L * 0.94, baseH, W * 0.9, PAL.basalt)
  if (L >= 14) {
    drawStoneStair(ctx, B, 0, W * 0.48, W * 0.38, minG - deckY - 0.1, 0, Math.min(4.2, L * 0.24), true)
  }

  // Священная арка тории у входа (+v)
  drawToriiGate(ctx, B.X(0, W * 0.28), deckY, B.Z(0, W * 0.28), m.rot, Math.min(L * 0.44, 5.4 * sc + 1.4), 2.8 * sc + 1.0, PAL.plumRoyal, true)

  // Главный павильон хаиден (-v)
  const pL = L * 0.64
  const pW = W * 0.46
  const pV = -W * 0.16
  const pH = 2.6 * sc + 1.1
  B.box(0, pV, 0, pL + 0.8 * sc, 0.24, pW + 0.8 * sc, PAL.timber)
  B.box(0, pV, 0.24, pL, pH, pW, PAL.plaster)
  drawShojiScreen(ctx, B, 0, pV + pW * 0.5 + 0.04, 0.45, pL * 0.56, pH * 0.72, 0, { addGlowPt: true })
  const roofTop = 0.24 + pH + 1.6 * sc + 0.4
  drawPagodaRoof(ctx, B, 0, pV, 0.24 + pH, Math.min(L * 0.86, pL + 2.2 * sc), Math.min(W * 0.64, pW + 1.8 * sc), 1.6 * sc + 0.4, PAL.plum, {
    flare: 0.35 * sc + 0.12,
    gableFront: L >= 15,
  })
  drawSunDisc(ctx, B.X(0, pV), deckY + roofTop + 0.15, B.Z(0, pV), Math.max(0.55, 1.05 * sc), 0.18, m.rot, true)

  for (const sd of [-1, 1]) {
    drawToroLantern(ctx, B.X(sd * L * 0.34, W * 0.26), deckY, B.Z(sd * L * 0.34, W * 0.26), m.rot, 0.68 * sc + 0.22)
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 0.8, m.i + 1)
  return deckY + roofTop + 2.2
}

/** 8. Именные 3-ярусные замки-дзёкамати (Эльминвальд, Остау, Ведельведель, Линберг, Морау — БЕЗ КРЕСТОВ!) */
function buildCastleKeep(ctx: CityCustomCtx, m: CustomMonInfo, slug: string): number {
  const L = m.L
  const W = m.W
  const sc = Math.min(1, L / 17, W / 12)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 1.15 * sc
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  // Базальтовый цоколь исигаки с контрфорсами
  const baseH = deckY - (minG - 2.2)
  B.box(0, 0, -baseH, L * 0.94, baseH, W * 0.92, PAL.basaltDark)
  B.box(0, 0, -0.22, L * 0.97, 0.28, W * 0.95, PAL.basaltLight)
  for (const su of [-L * 0.45, L * 0.45]) {
    for (const sv of [-W * 0.44, W * 0.44]) {
      B.box(su, sv, -baseH, 0.95 * sc, baseH + 0.3, 0.95 * sc, PAL.basalt)
    }
  }
  drawStoneStair(ctx, B, 0, W * 0.48, W * 0.36, minG - deckY - 0.1, 0, Math.min(3.8, L * 0.25), true)

  const ku = 0
  const kv = -W * 0.08
  const trimCol = slug === 'elminvald' ? PAL.copper : slug === 'linberg' ? PAL.steel : PAL.goldDark
  const roof1 = slug === 'linberg' ? PAL.indigoDark : PAL.plum
  const roof2 = slug === 'ostau' || slug === 'linberg' ? PAL.plumDeep : PAL.indigoDark
  const roof3 = slug === 'morau' ? PAL.plumRoyal : PAL.plum

  // Ярус 1: каменное основание и белёный первый этаж
  const k1L = L * 0.72
  const k1W = W * 0.66
  const ishiH = 1.8 * sc
  B.box(ku, kv, 0, k1L + 0.6 * sc, ishiH, k1W + 0.6 * sc, PAL.basalt)
  const y1 = ishiH
  const h1 = 2.8 * sc
  B.box(ku, kv, y1, k1L, h1, k1W, PAL.plaster)
  B.box(ku, kv, y1 + h1 - 0.22, k1L + 0.3, 0.22, k1W + 0.3, trimCol)
  drawShojiScreen(ctx, B, ku, kv + k1W * 0.5 + 0.03, y1 + 0.35 * sc, k1L * 0.54, h1 * 0.7, 0, { addGlowPt: true })
  drawPagodaRoof(ctx, B, ku, kv, y1 + h1, Math.min(L * 0.94, k1L + 2.4 * sc), Math.min(W * 0.84, k1W + 2.2 * sc), 1.4 * sc, roof1, {
    flare: 0.32 * sc,
    gableFront: true,
    rafters: false,
  })

  // Ярус 2
  const y2 = y1 + h1 + 0.9 * sc
  const h2 = 2.4 * sc
  const k2L = k1L * 0.72
  const k2W = k1W * 0.72
  B.box(ku, kv, y2, k2L + 0.7 * sc, 0.2, k2W + 0.7 * sc, PAL.timber)
  B.box(ku, kv, y2 + 0.2, k2L, h2, k2W, PAL.plasterWarm)
  drawShojiScreen(ctx, B, ku, kv + k2W * 0.5 + 0.03, y2 + 0.45 * sc, k2L * 0.56, h2 * 0.66, 0)
  drawPagodaRoof(ctx, B, ku, kv, y2 + 0.2 + h2, k2L + 2.1 * sc, k2W + 1.9 * sc, 1.3 * sc, roof2, {
    flare: 0.28 * sc,
    rafters: false,
  })

  // Ярус 3 (верхний донжон-наблюдатель)
  const y3 = y2 + 0.2 + h2 + 0.85 * sc
  const h3 = 2.1 * sc
  const k3L = k2L * 0.66
  const k3W = k2W * 0.68
  B.box(ku, kv, y3, k3L + 0.5 * sc, 0.18, k3W + 0.5 * sc, PAL.timber)
  B.box(ku, kv, y3 + 0.18, k3L, h3, k3W, PAL.plaster)
  drawShojiScreen(ctx, B, ku, kv + k3W * 0.5 + 0.03, y3 + 0.4 * sc, k3L * 0.6, h3 * 0.64, 0, { addGlowPt: true })
  const topRoofRise = 1.65 * sc
  drawPagodaRoof(ctx, B, ku, kv, y3 + 0.18 + h3, k3L + 2.0 * sc, k3W + 1.8 * sc, topRoofRise, roof3, {
    flare: 0.34 * sc,
    rafters: false,
  })
  const apexY = y3 + 0.18 + h3 + topRoofRise

  // Венец крыши (солнечный диск в Морау или веерный герб сёгуната, НИКАКИХ крестов)
  if (slug === 'morau') {
    drawSunDisc(ctx, B.X(ku, kv), deckY + apexY + 0.2, B.Z(ku, kv), 0.9 * sc, 0.18, m.rot, true)
  } else {
    drawFanCrest(ctx, B.X(ku, kv), deckY + apexY + 0.12, B.Z(ku, kv), 0.82 * sc, 0.16, m.rot)
  }

  // Характерные приметы каждого замка
  if (slug === 'elminvald') {
    B.glow(ku, kv + k3W * 0.5 + 0.35, y3 + 0.5, 0.4, 0.5, 0.4, 0, true)
    B.box(L * 0.32, W * 0.3, 0, 1.3 * sc, 0.7 * sc, 0.9 * sc, PAL.copper)
  } else if (slug === 'ostau') {
    B.box(-L * 0.32, W * 0.28, 0, 1.4 * sc, 0.8 * sc, 0.8 * sc, PAL.timber)
    B.box(-L * 0.32, W * 0.28, 0.8 * sc, 1.2 * sc, 0.24, 0.12, PAL.steel)
  } else if (slug === 'vedelvedel') {
    drawNoboriBanner(ctx, B.X(-L * 0.36, W * 0.34), deckY, B.Z(-L * 0.36, W * 0.34), m.rot, 3.6 * sc, PAL.indigoDark)
    drawNoboriBanner(ctx, B.X(L * 0.36, W * 0.34), deckY, B.Z(L * 0.36, W * 0.34), m.rot, 3.6 * sc, PAL.plumRoyal)
  } else {
    drawToroLantern(ctx, B.X(-L * 0.35, W * 0.32), deckY, B.Z(-L * 0.35, W * 0.32), m.rot, 0.72 * sc)
    drawToroLantern(ctx, B.X(L * 0.35, W * 0.32), deckY, B.Z(L * 0.35, W * 0.32), m.rot, 0.72 * sc)
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 0.8, m.i + 1)
  return deckY + apexY + 1.8
}

/** 9. Палата счёта коку / штаб когорты / плац стражи (строго внутри m.L × m.W) */
function buildBakufuHall(ctx: CityCustomCtx, m: CustomMonInfo, slug: string): number {
  const L = m.L
  const W = m.W
  const sc = Math.min(1, L / 34, W / 20)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.9 * sc + 0.2
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.8)
  B.box(0, 0, -baseH, L * 0.94, baseH, W * 0.92, PAL.basalt)
  if (L >= 14) {
    drawStoneStair(ctx, B, 0, W * 0.48, W * 0.38, minG - deckY - 0.1, 0, Math.min(5.2, L * 0.24), true)
  }

  // Основной корпус с деревянной верандой
  const hL = L * 0.76
  const hW = W * 0.48
  const hV = -W * 0.16
  const h1 = 2.6 * sc + 1.1
  B.box(0, hV, 0, hL + 0.9 * sc, 0.24, hW + 0.9 * sc, PAL.timber)
  B.box(0, hV, 0.24, hL, h1, hW, PAL.plaster)
  drawShojiScreen(ctx, B, 0, hV + hW * 0.5 + 0.04, 0.5, hL * 0.58, h1 * 0.68, 0, { addGlowPt: true })
  const rise = 1.6 * sc + 0.4
  drawPagodaRoof(ctx, B, 0, hV, 0.24 + h1, Math.min(L * 0.92, hL + 2.2 * sc), Math.min(W * 0.68, hW + 1.8 * sc), rise, PAL.indigoDark, {
    flare: 0.34 * sc + 0.1,
    gableFront: L >= 18,
    rafters: L >= 18,
  })
  drawFanCrest(ctx, B.X(0, hV + hW * 0.5 + 0.7 * sc), deckY + 0.24 + h1, B.Z(0, hV + hW * 0.5 + 0.7 * sc), 0.72 * sc + 0.3, 0.16, m.rot)

  // Лари коку / медные слитки / штандарты на передней террасе (+v)
  drawKokuBin(B, -L * 0.26, W * 0.22, 0, 1.4 * sc + 0.4, 0.9 * sc + 0.3, 0.65 * sc + 0.2)
  if (slug === 'elminvald') {
    B.box(L * 0.26, W * 0.22, 0, 1.8 * sc, 0.65, 1.1 * sc, PAL.copper)
  } else if (slug === 'vedelvedel' || slug === 'morau') {
    drawNoboriBanner(ctx, B.X(L * 0.32, W * 0.26), deckY, B.Z(L * 0.32, W * 0.26), m.rot, 3.6 * sc + 0.8, PAL.plumRoyal)
  } else {
    drawKokuBin(B, L * 0.26, W * 0.22, 0, 1.4 * sc + 0.4, 0.9 * sc + 0.3, 0.65 * sc + 0.2)
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 0.8, m.i + 1)
  return deckY + 0.24 + h1 + rise + 1.2
}

/** 10. Двор углежогов и дровяных поленниц (Ордорф, Хольцхаузен) */
function buildCharcoalYard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const sc = Math.min(1, L / 17, W / 12)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.45
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.5)
  B.box(0, 0, -baseH, L * 0.92, baseH, W * 0.9, PAL.basaltDark)

  // Две купольные печи-углежоги (сумигама) с дымом и жаром
  for (const ku of [-L * 0.24, -L * 0.02]) {
    const kv = -W * 0.14
    B.cyl(ku, kv, 0, 1.5 * sc, 1.15 * sc, 8, PAL.basaltMid, 1.2 * sc)
    B.cyl(ku, kv, 1.15 * sc, 1.2 * sc, 0.95 * sc, 8, PAL.basalt, 0.35 * sc)
    B.cyl(ku, kv, 2.0 * sc, 0.32 * sc, 1.4 * sc, 6, PAL.iron, 0.25 * sc)
    B.glow(ku, kv + 1.35 * sc, 0.3 * sc, 0.55 * sc, 0.42 * sc, 0.16, 0, ku < -L * 0.1)
    ctx.smokeSrc.push([B.X(ku, kv), deckY + 3.5 * sc, B.Z(ku, kv)])
  }

  // Поленницы горного леса и мешки древесного угля (+u)
  drawCordwoodPile(ctx, B, L * 0.25, -W * 0.14, 0, 3.4 * sc, 3)
  drawCordwoodPile(ctx, B, L * 0.25, W * 0.22, 0, 3.0 * sc, 2, 0.18)
  for (let k = -2; k <= 0; k++) {
    B.cyl(-L * 0.28 + (k + 2) * 0.9 * sc, W * 0.26, 0, 0.32 * sc, 0.72 * sc, 7, PAL.charcoal, 0.26 * sc)
  }
  drawToroLantern(ctx, B.X(-L * 0.38, W * 0.3), deckY, B.Z(-L * 0.38, W * 0.3), m.rot, 0.72 * sc)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 0.6, m.i + 1)
  return deckY + 3.8 * sc
}

/** 11. Серебряные и железные штольни (с заколоченным обвалившимся входом для Линдорфа/Митхаузена — БЕЗ крестов!) */
function buildMineAdit(ctx: CityCustomCtx, m: CustomMonInfo, opts: { collapsed: boolean; hasSmelter: boolean }): number {
  const L = m.L
  const W = m.W
  const sc = Math.min(1, L / 17, W / 12)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.45
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.5)
  B.box(0, 0, -baseH, L * 0.94, baseH, W * 0.9, PAL.basaltDark)

  // Скальный горный уступ с проёмом штольни (-u, -v)
  const mu = -L * 0.14
  const mv = -W * 0.14
  const mL = L * 0.46
  const mW = W * 0.48
  const mH = 3.2 * sc
  B.box(mu, mv, 0, mL, mH, mW, PAL.basalt)
  B.box(mu, mv - mW * 0.1, mH, mL * 0.76, 1.3 * sc, mW * 0.76, PAL.basaltMid)
  // Деревянная крепь портала штольни (+v)
  const doorV = mv + mW * 0.5
  const pSpan = 2.4 * sc
  const pH = 2.35 * sc
  B.box(mu, doorV + 0.04, 0, pSpan * 0.86, pH, 0.25, '#0b0b0e')
  B.box(mu - pSpan * 0.45, doorV + 0.12, 0, 0.26 * sc, pH + 0.2, 0.36 * sc, PAL.timber)
  B.box(mu + pSpan * 0.45, doorV + 0.12, 0, 0.26 * sc, pH + 0.2, 0.36 * sc, PAL.timber)
  B.box(mu, doorV + 0.12, pH, pSpan + 0.4 * sc, 0.28 * sc, 0.42 * sc, PAL.timberMid)

  if (opts.collapsed) {
    // Заколоченный параллельными досками завал (БЕЗ перекрестья в X или +!)
    for (let k = 0; k < 3; k++) {
      B.box(mu, doorV + 0.22, 0.45 * sc + k * 0.65 * sc, pSpan + 0.35 * sc, 0.22 * sc, 0.14, k % 2 ? PAL.timberLight : PAL.timberMid, (k - 1) * 0.05)
    }
    // Обвалившиеся глыбы породы перед входом
    B.cyl(mu - 0.55 * sc, doorV + 0.55 * sc, 0, 0.65 * sc, 0.7 * sc, 6, PAL.basaltLight, 0.4 * sc)
    B.cyl(mu + 0.45 * sc, doorV + 0.48 * sc, 0, 0.52 * sc, 0.55 * sc, 6, PAL.basaltMid, 0.35 * sc)
  } else {
    B.glow(mu, doorV + 0.15, pH - 0.35 * sc, 0.22, 0.28, 0.22, 0, true)
  }

  // Рудные отвалы с серебряным/железным блеском и вагонетка (+u)
  const su = L * 0.26
  if (opts.hasSmelter) {
    B.box(su, -W * 0.12, 0, 2.2 * sc, 1.8 * sc, 2.0 * sc, PAL.basaltMid)
    B.cyl(su, -W * 0.12, 1.8 * sc, 0.68 * sc, 2.6 * sc, 7, PAL.basalt, 0.46 * sc)
    B.glow(su, -W * 0.12 + 1.02 * sc, 0.38 * sc, 0.65 * sc, 0.55 * sc, 0.14, 0, true)
    ctx.smokeSrc.push([B.X(su, -W * 0.12), deckY + 4.5 * sc, B.Z(su, -W * 0.12)])
  } else {
    B.cyl(su, -W * 0.1, 0, 1.9 * sc, 1.4 * sc, 7, PAL.basaltLight, 0.45 * sc)
    B.cyl(su + 0.7 * sc, W * 0.1, 0, 1.25 * sc, 0.9 * sc, 6, PAL.basaltMid, 0.35 * sc)
    B.box(su - 0.4 * sc, W * 0.24, 0, 1.3 * sc, 0.6 * sc, 0.9 * sc, PAL.timberLight)
    B.box(su - 0.4 * sc, W * 0.24, 0.6 * sc, 1.0 * sc, 0.24 * sc, 0.65 * sc, PAL.steel)
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 0.6, m.i + 1)
  return deckY + 4.6 * sc
}

/** 12. Коптильни и вешала сушёной рыбы (Зигмюнде и рыбацкие сёла) */
function buildFishSmokehouse(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const sc = Math.min(1, L / 17, W / 12)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.45
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.5)
  B.box(0, 0, -baseH, L * 0.92, baseH, W * 0.9, PAL.basaltDark)

  // Коптильня (-u)
  const hu = -L * 0.22
  const hv = -W * 0.08
  B.box(hu, hv, 0, L * 0.38, 2.5 * sc, W * 0.56, PAL.timberMid)
  drawPagodaRoof(ctx, B, hu, hv, 2.5 * sc, L * 0.46, W * 0.66, 1.35 * sc, PAL.indigoDark, { flare: 0.22 * sc, rafters: false })
  B.box(hu - L * 0.1, hv - W * 0.14, 3.2 * sc, 0.65 * sc, 1.3 * sc, 0.65 * sc, PAL.basalt)
  ctx.smokeSrc.push([B.X(hu - L * 0.1, hv - W * 0.14), deckY + 4.6 * sc, B.Z(hu - L * 0.1, hv - W * 0.14)])
  B.glow(hu + L * 0.19 + 0.03, hv, 0.65 * sc, 0.08, 0.7 * sc, 0.65 * sc, 0, true)

  // Деревянные вешала с рядами сушёной рыбы (+u)
  for (const rv of [-W * 0.18, W * 0.18]) {
    const ru = L * 0.2
    const fLen = L * 0.36
    B.box(ru - fLen * 0.45, rv, 0, 0.14, 2.1 * sc, 0.14, PAL.timber)
    B.box(ru + fLen * 0.45, rv, 0, 0.14, 2.1 * sc, 0.14, PAL.timber)
    B.box(ru, rv, 2.0 * sc, fLen + 0.2, 0.12, 0.12, PAL.timberLight)
    for (let k = -2; k <= 2; k++) {
      B.box(ru + k * (fLen * 0.18), rv, 1.15 * sc, 0.18 * sc, 0.72 * sc, 0.08, PAL.fishDry)
    }
  }
  B.cyl(0, W * 0.3, 0, 0.35 * sc, 0.75 * sc, 8, PAL.timberLight)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 0.6, m.i + 1)
  return deckY + 4.8 * sc
}

/** 13. Береговой причал коку / гавань Береговой стражи / тайная бухта Зонендорфа */
function buildHarborDock(ctx: CityCustomCtx, m: CustomMonInfo, isSecretBarge: boolean): number {
  const L = m.L
  const W = m.W
  const sc = Math.min(1, L / 17, W / 12)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.55
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.5)
  B.box(0, 0, -baseH, L * 0.94, baseH, W * 0.92, PAL.basaltDark)
  B.box(0, 0, 0, L * 0.9, 0.18, W * 0.88, PAL.timberMid)

  // Лабаз причала под сливово-индиговой кровлей (-u)
  const su = -L * 0.2
  const sv = -W * 0.08
  B.box(su, sv, 0.18, L * 0.42, 2.5 * sc, W * 0.58, PAL.plasterWarm)
  drawShojiScreen(ctx, B, su, sv + W * 0.29 + 0.03, 0.45, L * 0.28, 1.55 * sc, 0, { addGlowPt: true })
  drawPagodaRoof(ctx, B, su, sv, 0.18 + 2.5 * sc, L * 0.5, W * 0.68, 1.35 * sc, PAL.plumDeep, { flare: 0.24 * sc, rafters: false })

  // Укрытые мешки/ящики зерна коку (+u) и причальные палы
  const cu = L * 0.22
  drawKokuBin(B, cu, -W * 0.12, 0.18, 1.65 * sc, 1.1 * sc, 0.78 * sc)
  if (isSecretBarge) {
    B.box(cu, W * 0.2, 0.18, 2.2 * sc, 0.95 * sc, 1.45 * sc, PAL.tarpaulin)
    B.box(cu, W * 0.2, 1.12 * sc, 1.8 * sc, 0.2, 1.1 * sc, PAL.grain)
  } else {
    B.box(cu, W * 0.2, 0.18, 1.5 * sc, 0.75 * sc, 1.0 * sc, PAL.copper)
  }
  drawToroLantern(ctx, B.X(L * 0.4, W * 0.32), deckY + 0.18, B.Z(L * 0.4, W * 0.32), m.rot, 0.78 * sc)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 0.6, m.i + 1)
  return deckY + 4.4 * sc
}

/** 14. Святилище тории и маячный торо / караульня сёдзи (Бадерталь и деревни) */
function buildToriiOutpost(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const sc = Math.min(1, L / 17, W / 12)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.6
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.6)
  B.box(0, 0, -baseH, L * 0.9, baseH, W * 0.86, PAL.basalt)
  drawToriiGate(ctx, B.X(-L * 0.12, W * 0.14), deckY, B.Z(-L * 0.12, W * 0.14), m.rot, 4.4 * sc, 3.2 * sc, PAL.plumRoyal, true)
  drawToroLantern(ctx, B.X(L * 0.28, -W * 0.08), deckY, B.Z(L * 0.28, -W * 0.08), m.rot, 1.15 * sc)
  // Небольшой павильон счёта коку (-v)
  B.box(-L * 0.14, -W * 0.22, 0, L * 0.34, 2.2 * sc, W * 0.32, PAL.plasterWarm)
  drawPagodaRoof(ctx, B, -L * 0.14, -W * 0.22, 2.2 * sc, L * 0.42, W * 0.42, 1.1 * sc, PAL.plum, { flare: 0.2 * sc, rafters: false })

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 0.6, m.i + 1)
  return deckY + 3.8 * sc
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  if (ctx.style !== 'yatagan') return null
  const slug = slugOfSeed(ctx.seedName)
  const name = m.name || ''
  if (isForbiddenCourt(name)) return buildForbiddenCourt(ctx, m)
  if (isThreeScreens(name)) return buildThreeScreensHall(ctx, m)
  if (isLegionBarracks(name)) return buildLegionBarracks(ctx, m)
  if (isCrossbowArsenal(name)) return buildCrossbowArsenal(ctx, m)
  if (isArmoryForge(name)) return buildArmoryForge(ctx, m)
  if (isKokuGranary(name)) return buildKokuGranary(ctx, m)
  if (isSunShrine(name)) return buildSunShrine(ctx, m)
  if (isCastleKeep(name)) return buildCastleKeep(ctx, m, slug)
  if (isBakufuHall(name)) return buildBakufuHall(ctx, m, slug)
  if (isCharcoalYard(name)) return buildCharcoalYard(ctx, m)
  if (isMineAdit(name)) {
    return buildMineAdit(ctx, m, {
      collapsed: slug === 'lindorf' || slug === 'mithauzen',
      hasSmelter: slug === 'mithauzen' || slug === 'linberg',
    })
  }
  if (isFishSmokehouse(name)) return buildFishSmokehouse(ctx, m)
  if (isHarborDock(name)) return buildHarborDock(ctx, m, slug === 'zonendorf')
  if (isToriiOutpost(name)) return buildToriiOutpost(ctx, m)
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

/** Расстояние от точки до ближайшего отрезка городской стены */
function nearWall(ctx: CityCustomCtx, x: number, z: number, pad: number): boolean {
  for (const w of ctx.walls) {
    const r = w.r
    for (let i = 0; i < r.length; i++) {
      const a = r[i]
      const b = r[(i + 1) % r.length]
      const dx = b[0] - a[0]
      const dz = b[1] - a[1]
      const l2 = dx * dx + dz * dz
      const t = l2 > 0.01 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0
      if (Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < pad) return true
    }
  }
  return false
}

/** Ярусные воротца-пагоды и веерные стенды указов о пайках коку у площади и главных путей */
function buildGatesAndFanStands(ctx: CityCustomCtx, R: () => number): P2[] {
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
      if (nearWall(ctx, gx, gz, 10)) continue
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
  return placed
}

/** Придорожные арки тории Орамея и Аматерасу на въездах и подходах к храмам (БЕЗ крестов) */
function buildToriiWaypoints(ctx: CityCustomCtx, occupied: P2[], R: () => number): void {
  const maxTorii = ctx.N < 70 ? 1 : ctx.mobile ? 1 : 2
  let count = 0
  for (const rd of ctx.roads) {
    if (count >= maxTorii || rd.r.length < 2) continue
    for (let i = 1; i < rd.r.length && count < maxTorii; i++) {
      const a = rd.r[i - 1]
      const b = rd.r[i]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (len < 7) continue
      const t = 0.25 + R() * 0.5
      const gx = a[0] + (b[0] - a[0]) * t
      const gz = a[1] + (b[1] - a[1]) * t
      const dist = Math.hypot(gx - ctx.center[0], gz - ctx.center[1])
      if (dist < 10 || dist > ctx.radius * 0.96) continue
      if (nearWall(ctx, gx, gz, 9)) continue
      if (occupied.some((p) => Math.hypot(p[0] - gx, p[1] - gz) < 24)) continue
      const rot = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2
      const span = Math.max(4.4, rd.w + 1.2)
      const c = Math.cos(rot)
      const s = Math.sin(rot)
      const pL: P2 = [gx - c * span * 0.42, gz - s * span * 0.42]
      const pR: P2 = [gx + c * span * 0.42, gz + s * span * 0.42]
      if (!isPointFree(ctx, pL[0], pL[1], 0.3) || !isPointFree(ctx, pR[0], pR[1], 0.3)) continue
      occupied.push([gx, gz])
      const gy = Math.max(ctx.heightAt(pL[0], pL[1]), ctx.heightAt(pR[0], pR[1]))
      drawToriiGate(ctx, gx, gy, gz, rot, span, 3.8, PAL.plumRoyal, true)
      ctx.blockProp(pL[0], pL[1], 0.55)
      ctx.blockProp(pR[0], pR[1], 0.55)
      count++
    }
  }
}

/** Именные региональные детали на свободных участках (поленницы углежогов, отвалы рудников, лабазы коку, арбалетные мишени) */
function buildRegionalProps(ctx: CityCustomCtx, slug: string, R: () => number): void {
  const findClearSpots = (want: number, halfL: number, halfW: number, minRad: number, maxRad: number, sep: number): { x: number; z: number; rot: number }[] => {
    const out: { x: number; z: number; rot: number }[] = []
    for (let t = 0; t < 160 && out.length < want; t++) {
      const a = R() * Math.PI * 2
      const r = minRad + R() * (maxRad - minRad)
      const x = ctx.center[0] + Math.cos(a) * r
      const z = ctx.center[1] + Math.sin(a) * r
      const rot = a + Math.PI / 2
      if (!isRectClear(ctx, x, z, rot, halfL, halfW, 0.35)) continue
      if (nearWall(ctx, x, z, 6)) continue
      if (out.some((q) => Math.hypot(q.x - x, q.z - z) < sep)) continue
      out.push({ x, z, rot })
    }
    return out
  }

  // Шёненхольм: дополнительные свайные лари коку и арбалетные стенды
  if (slug === 'shenenholm') {
    const spots = findClearSpots(ctx.mobile ? 2 : 3, 2.8, 2.0, 22, ctx.radius * 0.9, 24)
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i]
      const y = ctx.heightAt(sp.x, sp.z)
      const F = makeFrame(ctx, sp.x, y, sp.z, sp.rot)
      if (i % 2 === 0) {
        drawKokuBin(F, 0, 0, 0, 2.0, 1.3, 0.95)
        drawKokuBin(F, 2.1, 0.2, 0, 1.5, 1.0, 0.8)
      } else {
        drawCrossbowTarget(F, 1.2, 0, 0, 1.0)
        F.box(-1.2, 0, 0, 1.5, 0.7, 0.9, PAL.timberLight)
      }
      ctx.blockProp(sp.x, sp.z, 2.2)
    }
    return
  }

  // Ордорф и Хольцхаузен: поленницы дров и малые углежогные кучи с дымом
  if (slug === 'ordorf' || slug === 'holtshauzen') {
    const spots = findClearSpots(ctx.mobile ? 2 : 3, 2.4, 1.8, 12, Math.max(42, ctx.radius * 0.92), 18)
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i]
      const y = ctx.heightAt(sp.x, sp.z)
      const F = makeFrame(ctx, sp.x, y, sp.z, sp.rot)
      drawCordwoodPile(ctx, F, -0.8, 0, 0, 2.4, 3)
      if (i === 0) {
        F.cyl(1.4, 0, 0, 1.0, 0.9, 7, PAL.basaltMid, 0.35)
        ctx.smokeSrc.push([F.X(1.4, 0), y + 1.1, F.Z(1.4, 0)])
      }
      ctx.blockProp(sp.x, sp.z, 2.0)
    }
    return
  }

  // Линдорф, Митхаузен, Линберг: рудничные отвалы серебра/железа и брошенные крепи
  if (slug === 'lindorf' || slug === 'mithauzen' || slug === 'linberg') {
    const spots = findClearSpots(2, 2.4, 1.8, 14, Math.max(46, ctx.radius * 0.95), 20)
    for (const sp of spots) {
      const y = ctx.heightAt(sp.x, sp.z)
      const F = makeFrame(ctx, sp.x, y, sp.z, sp.rot)
      F.cyl(0, 0, -0.2, 1.8, 1.35, 6, PAL.basaltLight, 0.45)
      F.box(1.3, 0.4, 0, 1.0, 0.55, 0.8, PAL.timberLight)
      F.box(1.3, 0.4, 0.55, 0.75, 0.2, 0.55, PAL.steel)
      ctx.blockProp(sp.x, sp.z, 2.0)
    }
    return
  }

  // Замковые города: стойки ятаганов / блоки каменоломни на плацу
  if (slug === 'ostau' || slug === 'vedelvedel' || slug === 'elminvald' || slug === 'morau') {
    const spots = findClearSpots(2, 2.2, 1.6, 16, ctx.radius * 0.85, 22)
    for (const sp of spots) {
      const y = ctx.heightAt(sp.x, sp.z)
      const F = makeFrame(ctx, sp.x, y, sp.z, sp.rot)
      if (slug === 'vedelvedel' || slug === 'morau') {
        F.box(-0.7, 0, 0, 1.4, 0.9, 1.2, PAL.basaltMid)
        F.box(0.9, 0.2, 0, 1.1, 0.75, 1.0, PAL.basaltLight)
      } else {
        drawCurvedYataganRack(ctx, F, 0, 0, 0)
      }
      ctx.blockProp(sp.x, sp.z, 1.8)
    }
  }
}

/** Прибрежные суда Ятагана: 4 галеры стражи Эльминвальда, тайные зерновые барки Зонендорфа, купеческие джонки Шёненхольма (БЕЗ крестообразных мачт) */
function buildYataganFleet(ctx: CityCustomCtx, slug: string, R: () => number): void {
  if (!ctx.hasWater || ctx.waters.length === 0) return

  const isGuardPort = slug === 'elminvald'
  const isTradePort = slug === 'shenenholm'
  const isSecretCove = slug === 'zonendorf'
  const isLarge = isGuardPort || isTradePort
  const wantCount = isGuardPort ? 4 : isTradePort ? (ctx.mobile ? 4 : 6) : isSecretCove ? 4 : ctx.mobile ? 2 : 3
  const minLandDist = isTradePort ? 14 : isGuardPort ? 12 : 8
  const maxLandDist = isTradePort ? 56 : isGuardPort ? 44 : 28
  const step = ctx.mobile ? 10 : 7

  const candidates: { x: number; z: number; d: number; a: number }[] = []
  scan: for (let x = -16; x < ctx.W + 16; x += step) {
    for (let z = -16; z < ctx.H + 16; z += step) {
      if (ctx.heightAt(x, z) > -0.95 || ctx.gridAt(x, z) === -3) continue
      let best: { d: number; a: number } | null = null
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        for (let d = 4; d <= maxLandDist; d += 4) {
          if (ctx.heightAt(x + Math.cos(a) * d, z + Math.sin(a) * d) > 0.3) {
            if (!best || d < best.d) best = { d, a }
            break
          }
        }
      }
      if (best && best.d >= minLandDist && best.d <= maxLandDist) {
        candidates.push({ x, z, ...best })
      }
      if (candidates.length > 2000) break scan
    }
  }

  candidates.sort(() => R() - 0.5)
  const placed: P2[] = []
  const minSep = isLarge ? 22 : 14

  for (const sp of candidates) {
    if (placed.length >= wantCount) break
    if (placed.some((p) => Math.hypot(p[0] - sp.x, p[1] - sp.z) < minSep)) continue

    const rot = sp.a + Math.PI / 2 + (R() - 0.5) * 0.35
    const fx = Math.cos(rot)
    const fz = Math.sin(rot)
    const len = isGuardPort ? 16.5 : isTradePort ? 15 + R() * 8 : isSecretCove ? 11.5 + R() * 2.5 : 7.5 + R() * 2.5
    const wd = len * (isGuardPort ? 0.24 : 0.28)
    // Не ставим корабль поверх деревянных пирсов (-3), бортами к причалу и на мелководье
    let clear = true
    checkLoop: for (const u of [-len * 0.54, -len * 0.25, 0, len * 0.25, len * 0.54]) {
      for (const v of [-wd * 0.9 - 3.5, 0, wd * 0.9 + 3.5]) {
        const px = sp.x + fx * u - fz * v
        const pz = sp.z + fz * u + fx * v
        if (ctx.heightAt(px, pz) > -1.2 || ctx.gridAt(px, pz) === -3) {
          clear = false
          break checkLoop
        }
      }
    }
    if (!clear) continue
    placed.push([sp.x, sp.z])

    const ch = ctx.chunkAt(sp.x, sp.z)
    const hullCol = isGuardPort ? PAL.timber : PAL.bark
    ch.solid.box(sp.x, -0.45, sp.z, len * 0.78, 1.35, wd, hullCol, rot)
    ch.solid.box(sp.x, 0.85, sp.z, len * 0.7, 0.14, wd * 0.9, PAL.timberLight, rot)
    // Заострённый нос
    ch.solid.cyl(sp.x + fx * (len * 0.43), -0.35, sp.z + fz * (len * 0.43), wd * 0.42, 1.5, 4, hullCol, 0.08, true, rot)

    if (isGuardPort) {
      // Боевая галера Береговой стражи Эльминвальда: медный таран, навес, ряды вёсел и кормовой нобори
      ch.solid.box(sp.x + fx * (len * 0.49), -0.15, sp.z + fz * (len * 0.49), 1.4, 0.55, 0.48, PAL.copper, rot)
      ch.solid.box(sp.x - fx * (len * 0.28), 0.98, sp.z - fz * (len * 0.28), len * 0.28, 1.25, wd * 0.86, PAL.plumDeep, rot)
      for (let k = -2; k <= 2; k++) {
        for (const sd of [-1, 1]) {
          const ox = sp.x + fx * (k * 1.9) - fz * sd * (wd * 0.55)
          const oz = sp.z + fz * (k * 1.9) + fx * sd * (wd * 0.55)
          ctx.chunkAt(ox, oz).solid.box(ox, 0.15, oz, 0.12, 0.12, 2.2, PAL.timberLight, rot + sd * 0.2)
        }
      }
      drawNoboriBanner(ctx, sp.x - fx * (len * 0.34), 1.0, sp.z - fz * (len * 0.34), rot, 4.0, PAL.plumRoyal)
    } else if (isSecretCove) {
      // Потайные зерновые барки купцов Шёненхольма в бухте Зонендорфа: зерновые лари под брезентом
      ch.solid.box(sp.x + fx * 0.6, 0.98, sp.z + fz * 0.6, len * 0.44, 0.95, wd * 0.72, PAL.tarpaulin, rot)
      ch.solid.box(sp.x - fx * 1.8, 0.98, sp.z - fz * 1.8, len * 0.22, 0.75, wd * 0.66, PAL.grain, rot)
      ch.glow.box(sp.x - fx * (len * 0.34), 1.35, sp.z - fz * (len * 0.34), 0.24, 0.32, 0.24, '#ffffff', rot)
    } else if (isTradePort) {
      // Хлебные джонки Шёненхольма с косым рейковым парусом-веером (асимметричный парус БЕЗ креста!) и палубным зерном
      ch.solid.box(sp.x - fx * (len * 0.24), 0.98, sp.z - fz * (len * 0.24), len * 0.24, 1.3, wd * 0.84, PAL.grain, rot)
      const mastH = len * 0.56
      ch.solid.cyl(sp.x + fx * 1.2, 0.9, sp.z + fz * 1.2, 0.16, mastH, 6, PAL.timber)
      // Парус сдвинут на одну сторону мачты (никакого перекрестья)
      ch.solid.box(sp.x + fx * (1.2 - len * 0.14), 2.1, sp.z + fz * (1.2 - len * 0.14), len * 0.32, mastH * 0.68, 0.12, PAL.plumDeep, rot)
      drawNoboriBanner(ctx, sp.x - fx * (len * 0.35), 1.0, sp.z - fz * (len * 0.35), rot, 3.6, PAL.indigoDark)
    } else {
      // Рыбацкие лодки бухт с кормовым фонарём
      ch.solid.box(sp.x - fx * (len * 0.18), 0.95, sp.z - fz * (len * 0.18), len * 0.24, 0.75, wd * 0.7, PAL.timberMid, rot)
      ch.glow.box(sp.x - fx * (len * 0.32), 1.65, sp.z - fz * (len * 0.32), 0.22, 0.3, 0.22, '#ffffff', rot)
    }
  }
}

export function buildCountryFeatures(ctx: CityCustomCtx): void {
  if (ctx.style !== 'yatagan') return
  const slug = slugOfSeed(ctx.seedName)
  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 9311)
  buildToroNetwork(ctx)
  buildDwarvenRetainingWalls(ctx)
  const occupied = buildGatesAndFanStands(ctx, R)
  buildToriiWaypoints(ctx, occupied, R)
  buildRegionalProps(ctx, slug, R)
  buildYataganFleet(ctx, slug, R)
}
