import type { BucketLike, CityCustomCtx, Country3dModule, CustomMonInfo, P2, V3 } from './customCtx'

const slugOfSeed = (seedName: string): string => seedName.replace(/^map-city-/, '').toLowerCase()

/** Палитра Одзукавы: мокрый кедр, серая черепица, белёная глина, тусклая латунь, масляно-серый цоколь */
const PAL = {
  cedar: '#493a2e',
  cedarDark: '#362a21',
  cedarLight: '#5e4b3c',
  deck: '#5a4636',
  tile: '#434e52',
  tileDark: '#353e42',
  tileMid: '#4f5a5e',
  tileWarm: '#565048',
  clay: '#d5c6aa',
  clayLight: '#dfd2b8',
  clayShade: '#c8b89a',
  plinth: '#545a5e',
  plinthDark: '#484e52',
  plinthLight: '#686f74',
  brass: '#a77541',
  brassBright: '#bf8b52',
  brassDark: '#7d562d',
  water: '#3a6c76',
  waterLight: '#4e8894',
  paper: '#ece2cd',
  lacquerRed: '#6e2e24',
  lacquerBlack: '#222428',
  hemp: '#b89c68',
  fishDry: '#c4a676',
  lime: '#ebe6d6',
  wetStone: '#2e3538',
  recess: '#1d2022',
  bannerNavy: '#244457',
  bannerTeal: '#325349',
  grain: '#d4be82',
} as const

// ---------- Классификаторы именных узлов и посёлков ----------
const isWarehousePerimeter = (n: string): boolean => /складск.*периметр|двенадцат.*склад/i.test(n)
const isMeasuringTower = (n: string): boolean => /мерн.*башн/i.test(n)
const isTwoTowersHQ = (n: string): boolean => /служб.*двух башен/i.test(n)
const isQuietFireHall = (n: string): boolean => /дом.*тих.*огн/i.test(n)
const isSlipway = (n: string): boolean => /стапел|комигав.*верф/i.test(n)
const isCoastGuardWharf = (n: string): boolean => /берегов.*страж/i.test(n)
const isPilotShelter = (n: string): boolean => /лоцман.*двор|навес.*спасател/i.test(n)
const isFoundryTanks = (n: string): boolean => /литья|литейн|втулок|эталонных баков/i.test(n)
const isClockmakers = (n: string): boolean => /часовщик|мерных реек/i.test(n)
const isSokokiharaFort = (n: string): boolean => /цоколь.*форт|сококихар.*форт/i.test(n)
const isSokokiharaMole = (n: string): boolean => /обваливш.*мол/i.test(n)
const isSokokiharaRocks = (n: string): boolean => /приливн.*камн/i.test(n)

const isVillageFishingYard = (n: string): boolean =>
  /выкладк|сушильн.*козл|запасных в[её]сел|починки сетей|лодочные навесы|дощатый склад|сушильные рамы рыб|коптильн.*бухт|каменная лестница/i.test(n)
const isVillageCraftYard = (n: string): boolean =>
  /мостки свежего|сушильни лака|часовых кукол|сигнальных стволов|мачтового леса|канатн.*двор|кровельной драни|лесные дворы|выгон/i.test(n)
const isVillageStoneOrHearth = (n: string): boolean =>
  /каменот[её]с|приливных рисок|пекарня|таможенн.*обоз|общая печь/i.test(n)

export function customMonSize(name: string, N: number, style: string): [number, number] | null {
  if (style !== 'odzukava') return null
  if (isWarehousePerimeter(name)) return [30, 13]
  if (isTwoTowersHQ(name)) return [36, 24]
  if (isSlipway(name)) return [34, 16]
  if (isCoastGuardWharf(name)) return [32, 15]
  if (isQuietFireHall(name)) return [26, 14]
  if (isMeasuringTower(name)) return [19, 13]
  if (isPilotShelter(name) || isFoundryTanks(name) || isClockmakers(name)) {
    return N >= 60 ? [20, 14] : [17, 12]
  }
  if (isSokokiharaFort(name)) return [16, 13]
  if (isSokokiharaMole(name)) return [16, 8]
  if (isSokokiharaRocks(name)) return [15, 7]
  if (isVillageFishingYard(name) || isVillageCraftYard(name) || isVillageStoneOrHearth(name)) {
    return [17, 12]
  }
  return null
}

// ---------- Локальные фреймы и базовые примитивы (строго без крестов!) ----------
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
    if (addPt && ctx.glows.length < 940) ctx.glows.push(wx, y + dy + sy * 0.5, wz)
  }
  return { X, Z, P, box, cyl, glow, x, y, z, rot }
}

type Frame = ReturnType<typeof makeFrame>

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

function isPointFree(ctx: CityCustomCtx, x: number, z: number, minH = 0.25): boolean {
  if (x < 8 || z < 8 || x > ctx.W - 8 || z > ctx.H - 8) return false
  return ctx.gridAt(x, z) === 0 && ctx.heightAt(x, z) >= minH
}

function pushRoofQuad(roof: BucketLike, A: V3, B: V3, D: V3, E: V3, col: string, k = 1): void {
  const uva = [A[0] / 2.4, A[2] / 2.4, B[0] / 2.4, B[2] / 2.4, D[0] / 2.4, D[2] / 2.4]
  const uvb = [A[0] / 2.4, A[2] / 2.4, D[0] / 2.4, D[2] / 2.4, E[0] / 2.4, E[2] / 2.4]
  roof.tri(A, B, D, col, k, uva)
  roof.tri(A, D, E, col, k, uvb)
}

/** Четырёхскатная черепичная крыша Одзукавы с лёгким разлётом углов и открытыми стропилами (БЕЗ крестов) */
function drawSlateRoof(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  su: number,
  sv: number,
  rise: number,
  col: string = PAL.tile,
  opts: { flare?: number; rafters?: boolean; brassCaps?: boolean } = {}
): void {
  const ch = ctx.chunkAt(F.X(u, v), F.Z(u, v))
  const flare = opts.flare ?? Math.min(0.45, Math.max(0.14, Math.min(su, sv) * 0.04))
  const hu = su / 2
  const hv = sv / 2
  const alongU = su >= sv
  const ru = alongU ? Math.max(0.18, hu - hv * 0.54) : 0.12
  const rv = alongU ? 0.12 : Math.max(0.18, hv - hu * 0.54)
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

  const rOuter = ringPts(hu, hv, 0, flare, 1.03)
  const rMid = ringPts(mu, mv, rise * 0.36, flare * 0.2, 1.01)
  const rTop = ringPts(ru, rv, rise, 0, 1)

  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    const shade = i % 2 === 0 ? 1.0 : 0.93
    pushRoofQuad(ch.roof, rOuter[i], rOuter[j], rMid[j], rMid[i], col, shade)
    pushRoofQuad(ch.roof, rMid[i], rMid[j], rTop[j], rTop[i], col, shade * 1.04)
  }
  const topCenter = F.P(u, v, dy + rise + 0.02)
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    ch.roof.tri(rTop[i], rTop[j], topCenter, PAL.tileDark, 1, [
      rTop[i][0] / 2.4, rTop[i][2] / 2.4,
      rTop[j][0] / 2.4, rTop[j][2] / 2.4,
      topCenter[0] / 2.4, topCenter[2] / 2.4,
    ])
  }

  // Тёмный черепичный конёк с латунными торцами
  if (alongU) {
    F.box(u, v, dy + rise - 0.04, ru * 2 + 0.24, 0.2, 0.24, PAL.tileDark)
    if (opts.brassCaps !== false) {
      for (const sd of [-1, 1]) F.box(u + sd * (ru + 0.12), v, dy + rise + 0.04, 0.2, 0.32, 0.26, PAL.brass)
    }
  } else {
    F.box(u, v, dy + rise - 0.04, 0.24, 0.2, rv * 2 + 0.24, PAL.tileDark)
    if (opts.brassCaps !== false) {
      for (const sd of [-1, 1]) F.box(u, v + sd * (rv + 0.12), dy + rise + 0.04, 0.26, 0.32, 0.2, PAL.brass)
    }
  }

  if (opts.rafters !== false) {
    const nu = Math.max(2, Math.floor(su / 2.2))
    for (let i = 0; i < nu; i++) {
      const pu = u - hu * 0.78 + (su * 0.78 * i) / Math.max(1, nu - 1)
      F.box(pu, v + hv * 0.85, dy - 0.1, 0.12, 0.14, 0.75, PAL.cedar)
      F.box(pu, v - hv * 0.85, dy - 0.1, 0.12, 0.14, 0.75, PAL.cedar)
    }
  }
}

/** Гладкий медный/латунный диск Дома тихого огня (СТРОГО без лучей и без крестов!) */
function drawSmoothBrassDisc(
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
  const segs = 18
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
    ch.solid.tri(cf, f0, f1, PAL.brassBright, 1.04)
    ch.solid.tri(cb, b1, b0, PAL.brassDark, 0.94)
    ch.solid.quad(f0, b0, b1, f1, PAL.brass, 0.98)
  }
}

/** Многоячейковое окно/ширма рабочего яруса (3×2 или 4×2 ячейки — БЕЗ одиночного креста!) */
function drawShojiWindow(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  width: number,
  height: number,
  extraRot = 0,
  lit = true,
  addGlowPt = false
): void {
  const wx = F.X(u, v)
  const wz = F.Z(u, v)
  const wy = F.y + dy
  const SF = makeFrame(ctx, wx, wy, wz, F.rot + extraRot)
  const ch = ctx.chunkAt(wx, wz)

  SF.box(0, 0, height - 0.08, width + 0.08, 0.1, 0.14, PAL.cedar)
  SF.box(0, 0, -0.04, width + 0.08, 0.08, 0.14, PAL.cedar)
  for (const sd of [-1, 1]) SF.box(sd * (width / 2), 0, -0.04, 0.1, height + 0.08, 0.14, PAL.cedar)

  if (lit) {
    ch.solid.box(wx, wy + 0.02, wz, width - 0.1, height - 0.06, 0.04, PAL.paper, SF.rot)
    ch.glow.box(wx, wy + 0.04, wz, width - 0.14, height - 0.1, 0.08, '#ffffff', SF.rot)
    if (addGlowPt && ctx.glows.length < 940) ctx.glows.push(wx, wy + height * 0.5, wz)
  } else {
    ch.solid.box(wx, wy + 0.02, wz, width - 0.1, height - 0.06, 0.05, PAL.cedarDark, SF.rot)
  }

  for (const fx of [-0.28, 0, 0.28]) SF.box(fx * width, 0, 0, 0.045, height, 0.1, PAL.cedar)
  for (const fy of [0.34, 0.68]) SF.box(0, 0, height * fy, width - 0.08, 0.045, 0.1, PAL.cedar)
}

/** Мерный водяной бак водяных часов с латунными обручами и поплавком со шкалой */
function drawWaterClockTank(F: Frame, u: number, v: number, dy: number, radius: number, height: number): void {
  // Кедровый корпус бака и латунные обручи
  F.cyl(u, v, dy, radius, height, 12, PAL.cedar, radius * 1.02)
  for (const fy of [0.22, 0.55, 0.88]) {
    F.cyl(u, v, dy + height * fy, radius + 0.04, 0.11, 12, PAL.brass, radius + 0.04, false)
  }
  // Чистая вода внутри бака
  F.cyl(u, v, dy + height * 0.86, radius * 0.86, 0.08, 12, PAL.water)
  // Медный поплавок на воде и вертикальная градуированная рейка
  const fr = Math.max(0.28, radius * 0.28)
  F.cyl(u, v, dy + height * 0.88, fr, 0.26, 10, PAL.brassBright, fr * 0.72)
  F.box(u, v, dy + height * 0.9, 0.1, height * 1.15, 0.1, PAL.brass)
  for (let k = 1; k <= 3; k++) {
    F.box(u + 0.12, v, dy + height * 0.95 + k * 0.34, 0.16, 0.04, 0.06, PAL.lime)
  }
}

/** Открытая доска замеров приливов на кедровых стойках с тремя зарубками */
function drawMeasurementBoard(F: Frame, u: number, v: number, dy: number, w: number, h: number, cols = 1): void {
  for (const sd of [-1, 1]) {
    F.box(u + sd * (w * 0.44), v, dy, 0.14, h + 0.4, 0.14, PAL.cedar)
  }
  F.box(u, v, dy + 0.45, w * 0.84, h * 0.68, 0.1, PAL.clayLight)
  F.box(u, v, dy + h + 0.35, w + 0.28, 0.16, 0.45, PAL.tile)
  for (let c = 0; c < cols; c++) {
    const cu = cols === 1 ? u : u + (c === 0 ? -w * 0.2 : w * 0.2)
    const cw = cols === 1 ? w * 0.56 : w * 0.28
    for (let k = 0; k < 3; k++) {
      F.box(cu, v + 0.07, dy + 0.68 + k * (h * 0.18), cw, 0.055, 0.04, k === 1 ? PAL.brassDark : PAL.cedarDark)
    }
  }
}

/** Вертикальный односторонний сигнальный флаг (БЕЗ перекладины-креста) */
function drawSignalPennant(ctx: CityCustomCtx, x: number, y: number, z: number, rot: number, height = 4.6, col: string = PAL.bannerNavy): void {
  const ch = ctx.chunkAt(x, z)
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  ch.solid.box(x, y, z, 0.11, height, 0.11, PAL.cedar)
  ch.solid.cyl(x, y + height, z, 0.12, 0.2, 8, PAL.brass, 0.04)
  const bw = 0.85
  const bh = height * 0.5
  const bx = x + c * (bw * 0.5)
  const bz = z + s * (bw * 0.5)
  const topY = y + height - 0.15
  ch.solid.box(bx, topY, bz, bw + 0.08, 0.07, 0.07, PAL.brass, rot)
  ch.solid.box(bx, topY - bh, bz, bw, bh, 0.05, col, rot)
}

/** Каменная лестница с шагом подъёма для жителей (addClimb) */
function drawStoneStair(ctx: CityCustomCtx, F: Frame, u: number, v0: number, v1: number, dy0: number, dy1: number, width: number, addClimb = true): void {
  const len = Math.abs(v1 - v0)
  const steps = Math.max(3, Math.round(len / 0.6))
  const stepD = len / steps
  const rise = dy1 - dy0
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps
    const sv = v0 + (v1 - v0) * t
    const sh = Math.max(0.2, rise * ((i + 1) / steps))
    F.box(u, sv, dy0, width, sh, stepD + 0.06, i % 2 === 0 ? PAL.plinthLight : PAL.plinth)
  }
  for (const sd of [-1, 1]) {
    F.box(u + sd * (width / 2 + 0.18), (v0 + v1) / 2, dy0, 0.32, Math.max(0.4, rise * 0.75 + 0.25), len + 0.2, PAL.plinthDark)
  }
  if (addClimb) {
    ctx.addClimb(F.X(u, v0), F.Z(u, v0), F.X(u, v1), F.Z(u, v1), width - 0.2, F.y + dy0 + 0.08, F.y + dy1 + 0.08)
  }
}

/** Определяет направление к ближайшей воде в локальных координатах (u, v) или возвращает +1 по v */
function findWaterVSign(ctx: CityCustomCtx, F: Frame, probe = 14): 1 | -1 {
  const hPos = ctx.heightAt(F.X(0, probe), F.Z(0, probe))
  const hNeg = ctx.heightAt(F.X(0, -probe), F.Z(0, -probe))
  return hPos <= hNeg ? 1 : -1
}

/** Кедровый уличный/причальный фонарь Одзукавы */
function drawCedarLantern(ctx: CityCustomCtx, x: number, y: number, z: number, rot = 0, scale = 1.0): void {
  const ch = ctx.chunkAt(x, z)
  const s = scale
  ch.solid.box(x, y - 0.2, z, 0.52 * s, 0.5 * s, 0.52 * s, PAL.plinth, rot)
  ch.solid.box(x, y + 0.3 * s, z, 0.18 * s, 1.55 * s, 0.18 * s, PAL.cedar, rot)
  ch.solid.box(x, y + 1.85 * s, z, 0.44 * s, 0.12 * s, 0.44 * s, PAL.cedarDark, rot)

  const fireY = y + 1.97 * s
  const fireH = 0.48 * s
  ch.glow.box(x, fireY, z, 0.3 * s, fireH, 0.3 * s, '#ffffff', rot)
  for (const a of [0.785, 2.356, 3.927, 5.498]) {
    const px = x + Math.cos(rot + a) * 0.2 * s
    const pz = z + Math.sin(rot + a) * 0.2 * s
    ctx.chunkAt(px, pz).solid.box(px, fireY, pz, 0.06 * s, fireH, 0.06 * s, PAL.cedar, rot)
  }
  if (ctx.glows.length < 940) ctx.glows.push(x, fireY + fireH * 0.5, z)

  ch.roof.cyl(x, fireY + fireH, z, 0.54 * s, 0.32 * s, 4, PAL.tile, 0.12 * s, true, rot + Math.PI / 4)
  ch.solid.cyl(x, fireY + fireH + 0.32 * s, z, 0.09 * s, 0.18 * s, 6, PAL.brass, 0.02 * s)
  ctx.blockProp(x, z, 0.45 * s)
}

/** Лодка/сторожевое судно Одзукавы (кедровый корпус, БЕЗ крестообразных мачт!) */
function drawOdzukavaBoat(
  ctx: CityCustomCtx,
  x: number,
  z: number,
  rot: number,
  len: number,
  variant: 'guard' | 'rescue' | 'work' | 'fishing'
): void {
  const ch = ctx.chunkAt(x, z)
  const fx = Math.cos(rot)
  const fz = Math.sin(rot)
  const wd = len * (variant === 'guard' ? 0.26 : 0.3)
  const hullCol = variant === 'guard' ? PAL.cedar : variant === 'rescue' ? PAL.cedarLight : PAL.deck

  ch.solid.box(x, -0.4, z, len * 0.76, 1.15, wd, hullCol, rot)
  ch.solid.box(x, 0.75, z, len * 0.68, 0.12, wd * 0.88, PAL.clayShade, rot)
  ch.solid.cyl(x + fx * (len * 0.42), -0.32, z + fz * (len * 0.42), wd * 0.4, 1.25, 4, hullCol, 0.08, true, rot)

  if (variant === 'guard') {
    // Сторожевое судно Варутамуры: медная оковка носа, рубка под серой черепицей, кормовой фонарь и односторонний флаг
    ch.solid.box(x + fx * (len * 0.47), -0.08, z + fz * (len * 0.47), 1.1, 0.45, 0.38, PAL.brass, rot)
    ch.solid.box(x - fx * (len * 0.14), 0.87, z - fz * (len * 0.14), len * 0.32, 1.15, wd * 0.8, PAL.clay, rot)
    ch.roof.cyl(x - fx * (len * 0.14), 2.02, z - fz * (len * 0.14), wd * 0.56, 0.7, 4, PAL.tile, 0.15, true, rot + Math.PI / 4)
    ch.glow.box(x + fx * (len * 0.36), 1.0, z + fz * (len * 0.36), 0.22, 0.3, 0.22, '#ffffff', rot)
    drawSignalPennant(ctx, x - fx * (len * 0.34), 0.88, z - fz * (len * 0.34), rot, 3.4, PAL.bannerNavy)
  } else if (variant === 'rescue') {
    // Лодка спасателей Сэки: скамьи, спасательный буй/шест и яркий фонарь на носу
    ch.solid.box(x - fx * (len * 0.16), 0.86, z - fz * (len * 0.16), len * 0.28, 0.65, wd * 0.72, PAL.tileMid, rot)
    ch.solid.cyl(x + fx * (len * 0.32), 0.85, z + fz * (len * 0.32), 0.07, 1.5, 6, PAL.cedar)
    ch.glow.box(x + fx * (len * 0.32), 2.25, z + fz * (len * 0.32), 0.26, 0.34, 0.26, '#ffffff', rot)
  } else {
    // Рыбацкая или рабочая лодка
    ch.solid.box(x - fx * (len * 0.16), 0.86, z - fz * (len * 0.16), len * 0.24, 0.6, wd * 0.66, PAL.cedarLight, rot)
    ch.glow.box(x - fx * (len * 0.3), 1.35, z - fz * (len * 0.3), 0.2, 0.26, 0.2, '#ffffff', rot)
  }
}

// ============================================================================
// ПОСТРОЙКИ ИМЕННЫХ УЗЛОВ И ПОСЁЛКОВ (строго внутри m.L × m.W!)
// ============================================================================

/** 1. Складской периметр Двенадцати Складов (Варутамура, Дэдзима-стиль) */
function buildDejimaWarehouses(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.55
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  // Масляно-серая насыпная кромка / основание
  const baseH = deckY - (minG - 1.6)
  B.box(0, 0, -baseH, L * 0.96, baseH, W * 0.92, PAL.plinth)
  B.box(0, 0, -0.15, L * 0.98, 0.18, W * 0.94, PAL.plinthLight)
  // Центральный прямой проезд между двумя рядами из 6 складов
  B.box(0, 0, 0.02, L * 0.92, 0.06, W * 0.22, PAL.clayShade)

  // Сухой въезд (-u) и отдельные грузовые ворота к воде (+u) — БЕЗ крестов!
  for (const [gu, isWaterGate] of [[-L * 0.45, false], [L * 0.45, true]] as const) {
    for (const sd of [-1, 1]) {
      B.box(gu, sd * (W * 0.14), 0.04, 0.35, 3.0, 0.35, PAL.cedar)
    }
    B.box(gu, 0, 2.75, 0.45, 0.24, W * 0.34, PAL.cedarDark)
    drawSlateRoof(ctx, B, gu, 0, 2.98, 1.5, W * 0.4, 0.72, isWaterGate ? PAL.tileMid : PAL.tileDark, {
      flare: 0.16,
      rafters: false,
      brassCaps: false,
    })
    B.glow(gu, 0, 2.25, 0.22, 0.3, 0.22, 0, true)
  }

  // ДВЕНАДЦАТЬ СЕКЦИЙ ИМПЕРСКИХ СКЛАДОВ (6 вдоль +v и 6 вдоль -v)
  const baySpan = L * 0.74
  const bayL = (baySpan / 6) * 0.88
  const bayW = W * 0.26
  const bayH = 2.55
  for (let i = 0; i < 6; i++) {
    const bu = -baySpan * 0.5 + (baySpan * (i + 0.5)) / 6
    for (const sd of [-1, 1]) {
      const bv = sd * (W * 0.29)
      B.box(bu, bv, 0.04, bayL, bayH, bayW, i % 2 === 0 ? PAL.clay : PAL.clayLight)
      // Кедровые стойки секции и деревянные двери к прямому проезду
      B.box(bu - bayL * 0.46, bv - sd * (bayW * 0.48), 0.04, 0.14, bayH, 0.14, PAL.cedar)
      B.box(bu + bayL * 0.46, bv - sd * (bayW * 0.48), 0.04, 0.14, bayH, 0.14, PAL.cedar)
      B.box(bu, bv - sd * (bayW * 0.5 + 0.03), 0.08, bayL * 0.46, 1.75, 0.06, PAL.cedarDark)
      if (i % 2 === 0) {
        B.glow(bu + bayL * 0.28, bv - sd * (bayW * 0.5 + 0.04), 1.35, 0.36, 0.44, 0.07, 0, i === 2 && sd > 0)
      }
      drawSlateRoof(ctx, B, bu, bv, 0.04 + bayH, bayL + 0.25, bayW + 0.45, 0.95, sd > 0 ? PAL.tile : PAL.tileDark, {
        flare: 0.14,
        rafters: false,
        brassCaps: false,
      })
    }
    if (i % 2 === 1) {
      B.box(bu, W * 0.08, 0.04, 0.85, 0.68, 0.7, PAL.deck)
    }
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.95, m.i + 1)
  return deckY + 3.8
}

/** 2. Мерная башня (Восточная в Варутамуре / Западная в Фурунасато): цоколь, открытый бак с поплавком внизу, верхний сигнальный ярус */
function buildMeasuringTower(ctx: CityCustomCtx, m: CustomMonInfo, isFurunasato: boolean): number {
  const L = m.L
  const W = m.W
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.45, W * 0.45)
  const deckY = maxG + 1.85
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const tv = -W * 0.04
  const maxRoofSpan = Math.min(L * 0.88, W * 0.84)
  const tw = Math.min(L * 0.56, maxRoofSpan - 1.6, 7.2)

  // Масляно-серый свайно-каменный цоколь
  const baseH = deckY - (minG - 2.0)
  B.box(0, 0, -baseH, L * 0.88, baseH, W * 0.88, PAL.plinth)
  B.box(0, 0, -0.22, L * 0.9, 0.24, W * 0.9, PAL.plinthLight)
  if (isFurunasato) {
    // Свайно-каменное обрамление цоколя у Фурунасато
    for (const su of [-L * 0.42, L * 0.42]) {
      for (const sv of [-W * 0.42, W * 0.42]) {
        B.cyl(su, sv, -baseH, 0.32, baseH + 0.2, 8, PAL.cedarDark)
      }
    }
  }

  // Ступени со стороны площади/причала (+v)
  const stairW = Math.min(3.2, tw * 0.52)
  drawStoneStair(ctx, B, -L * 0.08, W * 0.46, W * 0.34, minG - deckY - 0.1, 0, stairW, true)

  // Открытая доска трёх зарубок (у цоколя со стороны причала/площади)
  drawMeasurementBoard(B, Math.min(L * 0.3, tw * 0.45), W * 0.34, 0, 1.55, 1.85, 1)

  // ЯРУС 1 (нижний, открытый со всех сторон): 4 кедровых столба, мерный водяной бак и латунный поплавок
  const h1 = 3.6
  for (const su of [-tw * 0.44, tw * 0.44]) {
    for (const sv of [-tw * 0.44, tw * 0.44]) {
      B.box(su, tv + sv, 0, 0.42, h1, 0.42, PAL.cedar)
    }
  }
  // Открытый мерный бак и латунный поплавок внутри нижнего яруса!
  drawWaterClockTank(B, 0, tv, 0, tw * 0.26, 1.9)
  // Тёплое рабочее свечение нижнего яруса вокруг бака
  B.glow(0, tv + tw * 0.34, 2.55, tw * 0.36, 0.45, 0.18, 0, true)
  B.glow(0, tv - tw * 0.34, 2.55, tw * 0.36, 0.45, 0.18, 0, false)
  const roof1 = Math.min(tw + 1.6, maxRoofSpan)
  drawSlateRoof(ctx, B, 0, tv, h1, roof1, roof1, 1.35, PAL.tile, { flare: 0.26 })

  // ЯРУС 2 (средний, закрытая камера смотрителя из белёной глины)
  const y2 = h1 + 0.9
  const w2 = tw * 0.78
  const h2 = 3.1
  B.box(0, tv, y2, w2, h2, w2, PAL.clay)
  for (const su of [-w2 * 0.48, w2 * 0.48]) {
    for (const sv of [-w2 * 0.48, w2 * 0.48]) {
      B.box(su, tv + sv, y2, 0.24, h2, 0.24, PAL.cedar)
    }
  }
  // Несветящиеся окна среднего яруса (ночью светятся только нижний рабочий и один верхний сигнальный ярус!)
  drawShojiWindow(ctx, B, 0, tv + w2 * 0.5 + 0.02, y2 + 0.7, w2 * 0.52, 1.4, 0, false, false)
  drawSlateRoof(ctx, B, 0, tv, y2 + h2, w2 + 1.8, w2 + 1.8, 1.25, PAL.tileDark, { flare: 0.28 })

  // ЯРУС 3 (ОДИН верхний сигнальный ярус со светом и сигнальным фонарём)
  const y3 = y2 + h2 + 0.85
  const w3 = w2 * 0.72
  const h3 = 2.9
  B.box(0, tv, y3, w3 + 1.1, 0.2, w3 + 1.1, PAL.cedarDark)
  for (const su of [-w3 * 0.46, w3 * 0.46]) {
    for (const sv of [-w3 * 0.46, w3 * 0.46]) {
      B.box(su, tv + sv, y3 + 0.2, 0.22, h3, 0.22, PAL.cedar)
    }
  }
  // Поручни яруса сигнальщиков и светящаяся сигнальная фонарная клеть
  for (const sd of [-1, 1]) {
    B.box(0, tv + sd * (w3 * 0.5 + 0.35), y3 + 0.2, w3 + 0.9, 0.75, 0.1, PAL.cedar)
    B.box(sd * (w3 * 0.5 + 0.35), tv, y3 + 0.2, 0.1, 0.75, w3 + 0.9, PAL.cedar)
  }
  B.glow(0, tv, y3 + 0.75, w3 * 0.56, 1.75, w3 * 0.56, 0, true)
  drawSlateRoof(ctx, B, 0, tv, y3 + 0.2 + h3, w3 + 1.8, w3 + 1.8, 1.65, PAL.tile, { flare: 0.36 })

  // Латунный шпиль без крестов и односторонний сигнальный вымпел
  const apex = y3 + 0.2 + h3 + 1.65
  B.cyl(0, tv, apex - 0.1, 0.36, 0.45, 8, PAL.brass, 0.16)
  B.cyl(0, tv, apex + 0.35, 0.12, 1.2, 6, PAL.brassBright, 0.05)
  drawSignalPennant(ctx, B.X(w3 * 0.45, tv), deckY + y3 + 0.2, B.Z(w3 * 0.45, tv), m.rot, 3.6, PAL.brass)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.92, m.i + 1)
  return deckY + apex + 1.6
}

/** 3. Ставка Службы двух башен (Варутамура): управа, караул, доска замеров трёх приливов */
function buildTwoTowersHQ(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.9
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.8)
  B.box(0, 0, -baseH, L * 0.94, baseH, W * 0.92, PAL.plinth)
  B.box(0, 0, -0.18, L * 0.96, 0.22, W * 0.94, PAL.plinthLight)
  drawStoneStair(ctx, B, 0, W * 0.48, W * 0.38, minG - deckY - 0.1, 0, Math.min(5.2, L * 0.22), true)

  // Главный корпус управы в глубине двора (-v)
  const hu = 0
  const hv = -W * 0.18
  const hL = L * 0.72
  const hW = W * 0.4
  const h1 = 3.8
  B.box(hu, hv, 0, hL + 1.0, 0.26, hW + 1.2, PAL.cedarDark)
  B.box(hu, hv, 0.26, hL, h1, hW, PAL.clay)
  for (let k = -3; k <= 3; k++) {
    B.box(k * (hL * 0.145), hv + hW * 0.5 + 0.03, 0.26, 0.2, h1, 0.2, PAL.cedar)
  }
  // Нижние рабочие окна светятся ночью
  for (const su of [-hL * 0.28, 0, hL * 0.28]) {
    drawShojiWindow(ctx, B, su, hv + hW * 0.5 + 0.05, 0.65, hL * 0.2, 2.0, 0, true, su === 0)
  }
  drawSlateRoof(ctx, B, hu, hv, 0.26 + h1, hL + 2.0, hW + 2.0, 2.0, PAL.tile, { flare: 0.34 })

  // Второй ярус управы (без сплошного свечения, под черепичной крышей и латунным диском)
  const y2 = 0.26 + h1 + 1.15
  B.box(hu, hv, y2, hL * 0.48, 2.5, hW * 0.62, PAL.clayLight)
  drawShojiWindow(ctx, B, 0, hv + hW * 0.31 + 0.04, y2 + 0.45, hL * 0.28, 1.5, 0, false, false)
  drawSlateRoof(ctx, B, hu, hv, y2 + 2.5, hL * 0.58, hW * 0.78, 1.6, PAL.tileDark, { flare: 0.26 })

  // Доска замеров трёх приливов (с двумя колонками башен) во дворе (+v)
  drawMeasurementBoard(B, -L * 0.16, W * 0.16, 0, Math.min(4.2, L * 0.16), 2.3, 2)
  // Резервный малый бак во дворе и караульное крыло (+u)
  drawWaterClockTank(B, L * 0.2, W * 0.16, 0, 1.05, 1.5)
  drawSignalPennant(ctx, B.X(-L * 0.36, W * 0.32), deckY, B.Z(-L * 0.36, W * 0.32), m.rot, 4.4, PAL.bannerNavy)
  drawSignalPennant(ctx, B.X(L * 0.36, W * 0.32), deckY, B.Z(L * 0.36, W * 0.32), m.rot, 4.4, PAL.brass)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.94, m.i + 1)
  return deckY + y2 + 4.3
}

/** 4. Дом тихого огня (Фурунасато): белёный зал, серая черепица, открытое кедровое крыльцо и ГЛАДКИЙ медный диск (БЕЗ крестов!) */
function buildHouseOfQuietFire(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.85
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.6)
  B.box(0, 0, -baseH, L * 0.94, baseH, W * 0.9, PAL.plinth)
  drawStoneStair(ctx, B, 0, W * 0.47, W * 0.37, minG - deckY - 0.1, 0, Math.min(4.8, L * 0.26), true)

  // Основной белёный зал Дома Света (-v)
  const hL = L * 0.82
  const hW = W * 0.52
  const hv = -W * 0.1
  const h1 = 4.2
  B.box(0, hv, 0, hL, h1, hW, PAL.clay)
  for (const su of [-hL * 0.48, -hL * 0.16, hL * 0.16, hL * 0.48]) {
    B.box(su, hv + hW * 0.5 + 0.02, 0, 0.2, h1, 0.2, PAL.cedar)
    B.box(su, hv - hW * 0.5 - 0.02, 0, 0.2, h1, 0.2, PAL.cedar)
  }
  // Тёплый свет нижних рабочих окон зала приюта
  for (const su of [-hL * 0.32, hL * 0.32]) {
    drawShojiWindow(ctx, B, su, hv + hW * 0.5 + 0.04, 0.65, hL * 0.22, 2.0, 0, true, su < 0)
    drawShojiWindow(ctx, B, su, hv - hW * 0.5 - 0.04, 0.65, hL * 0.22, 2.0, 0, true, false)
  }
  drawSlateRoof(ctx, B, 0, hv, h1, hL + 1.6, hW + 1.8, 2.2, PAL.tile, { flare: 0.32, brassCaps: false })

  // Открытое кедровое крыльцо на +v с гладким медным диском над входом!
  const porchW = W * 0.24
  const pv = hv + hW * 0.5 + porchW * 0.5
  const pL = hL * 0.54
  B.box(0, pv, 0, pL, 0.22, porchW, PAL.cedarDark)
  for (const su of [-pL * 0.44, -pL * 0.18, pL * 0.18, pL * 0.44]) {
    B.box(su, pv + porchW * 0.44, 0.22, 0.2, 3.0, 0.2, PAL.cedar)
  }
  drawSlateRoof(ctx, B, 0, pv, 3.22, pL + 0.9, porchW + 0.9, 1.1, PAL.tileDark, { flare: 0.18, rafters: false, brassCaps: false })
  // Тёплый входной свет крыльца
  B.glow(0, hv + hW * 0.5 + 0.06, 0.35, 1.8, 2.3, 0.12, 0, true)

  // ГЛАДКИЙ МЕДНЫЙ/ЛАТУННЫЙ ДИСК (БЕЗ крестов и без лучей!) над входом крыльца
  const discR = Math.min(1.05, pL * 0.11)
  drawSmoothBrassDisc(ctx, B.X(0, pv + porchW * 0.5 + 0.32), deckY + 3.15, B.Z(0, pv + porchW * 0.5 + 0.32), discR, 0.18, m.rot)

  // Скамьи и сложенные сухие одеяла под крыльцом
  for (const sd of [-1, 1]) {
    B.box(sd * (pL * 0.32), pv, 0.22, 1.35, 0.45, 0.65, PAL.clayLight)
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.92, m.i + 1)
  return deckY + h1 + 2.4
}

/** 5. Комигавский стапель-верфь: наклонный стапель с килевыми клетками, ремонтируемым корпусом и лебёдкой */
function buildKomigawaSlipway(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.6
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const wSign = findWaterVSign(ctx, F, Math.max(8, W * 0.6))
  const baseH = deckY - (minG - 1.6)
  B.box(0, 0, -baseH, L * 0.94, baseH, W * 0.9, PAL.plinthDark)

  // Сухой навес мастерских и штабели кедра на верхней стороне (-wSign * v)
  const shedV = -wSign * (W * 0.26)
  const shedL = L * 0.42
  const shedW = W * 0.34
  const shH = 3.2
  B.box(-L * 0.22, shedV, 0, shedL, shH, shedW, PAL.clayShade)
  drawShojiWindow(ctx, B, -L * 0.22, shedV + wSign * (shedW * 0.5 + 0.03), 0.55, shedL * 0.6, 1.45, 0, true, true)
  drawSlateRoof(ctx, B, -L * 0.22, shedV, shH, shedL + 0.9, shedW + 0.9, 1.35, PAL.tile, { flare: 0.2, brassCaps: false })

  // Штабели строевого леса
  for (let r = 0; r < 3; r++) {
    B.box(L * 0.24, shedV, r * 0.38, L * 0.34, 0.34, 1.2 - r * 0.25, PAL.cedarLight)
  }

  // Лебёдка на верхней кромке стапеля
  const wu = 0
  const wv = -wSign * (W * 0.04)
  B.box(wu, wv, 0, 1.6, 0.45, 1.6, PAL.cedarDark)
  B.cyl(wu, wv, 0.45, 0.52, 1.15, 8, PAL.cedar)
  B.box(wu, wv, 1.35, 1.9, 0.14, 0.14, PAL.brass)

  // Наклонный стапель с килевыми клетками (идёт вдоль v к воде wSign)
  const slipLen = W * 0.58
  const vTop = -wSign * (W * 0.02)
  const vBot = wSign * (W * 0.44)
  const steps = 6
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1)
    const sv = vTop + (vBot - vTop) * t
    const sy = 0.65 * (1 - t)
    for (const su of [-1.4, 1.4]) {
      B.box(su, sv, -0.1, 0.32, sy + 0.25, slipLen / steps, PAL.cedarDark)
    }
    // Поперечные килевые клетки
    B.box(0, sv, sy, 2.2, 0.38, 0.48, PAL.cedar)
  }
  // Наклонные продольные рельсы стапеля к воде и корпус ремонтируемого судна на килевых клетках
  const chSlip = ctx.chunkAt(B.X(0, vTop), B.Z(0, vTop))
  for (const su of [-1.4, 1.4]) {
    const aL = B.P(su - 0.14, vTop, 0.65)
    const aR = B.P(su + 0.14, vTop, 0.65)
    const bR = B.P(su + 0.14, vBot, 0.02)
    const bL = B.P(su - 0.14, vBot, 0.02)
    chSlip.solid.quad(aL, aR, bR, bL, PAL.cedarLight)
  }
  const hullV = (vTop + vBot) * 0.52
  const hullLen = Math.min(L * 0.54, 13.5)
  B.box(0, hullV, 0.72, hullLen, 1.45, 3.1, PAL.cedarLight)
  B.box(0, hullV, 2.15, hullLen * 0.72, 0.4, 2.3, PAL.deck)
  B.cyl(hullLen * 0.54, hullV, 0.75, 1.45, 1.65, 3, PAL.cedar, 0.1)
  B.glow(-L * 0.22, wSign * (W * 0.36), 0.2, 0.3, 0.4, 0.3, 0, true)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.92, m.i + 1)
  return deckY + shH + 1.5
}

/** 6. Причал и верфь Береговой стражи (Варутамура) */
function buildCoastGuardWharf(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.6
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.5)
  B.box(0, 0, -baseH, L * 0.94, baseH, W * 0.9, PAL.plinth)
  B.box(0, 0, 0, L * 0.9, 0.16, W * 0.86, PAL.deck)

  // Караульный причальный лабаз (-u)
  const su = -L * 0.22
  const sv = -W * 0.1
  const sL = L * 0.44
  const sW = W * 0.54
  B.box(su, sv, 0.16, sL, 2.8, sW, PAL.clay)
  drawShojiWindow(ctx, B, su, sv + sW * 0.5 + 0.03, 0.55, sL * 0.56, 1.5, 0, true, true)
  drawSlateRoof(ctx, B, su, sv, 2.96, sL + 0.8, sW + 0.9, 1.35, PAL.tile, { flare: 0.2, brassCaps: false })

  // Поплавковый столб уреза и доска очереди судов стражи (+u)
  drawMeasurementBoard(B, L * 0.22, -W * 0.12, 0.16, 2.2, 1.85, 1)
  B.cyl(L * 0.36, W * 0.22, 0.16, 0.32, 2.4, 8, PAL.cedar)
  B.cyl(L * 0.36, W * 0.22, 2.56, 0.22, 0.35, 8, PAL.brassBright, 0.08)
  B.glow(L * 0.36, W * 0.22, 2.1, 0.32, 0.38, 0.32, 0, true)
  drawSignalPennant(ctx, B.X(-L * 0.42, W * 0.32), deckY + 0.16, B.Z(-L * 0.42, W * 0.32), m.rot, 4.0, PAL.bannerNavy)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.92, m.i + 1)
  return deckY + 4.4
}

/** 7. Лоцманский двор и длинный открытый навес спасателей Сэки (Фурунасато) */
function buildPilotRescueShelter(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.45, W * 0.45)
  const deckY = maxG + 0.45
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.4)
  B.box(0, 0, -baseH, L * 0.94, baseH, W * 0.9, PAL.plinth)

  // Длинный открытый кедровый навес (-v) для спасательных лодок
  const nv = -W * 0.12
  const nL = L * 0.82
  const nW = W * 0.5
  const nh = 2.75
  for (let i = 0; i <= 4; i++) {
    const pu = -nL * 0.46 + (nL * 0.92 * i) / 4
    for (const sd of [-1, 1]) {
      B.box(pu, nv + sd * (nW * 0.44), 0, 0.22, nh, 0.22, PAL.cedar)
    }
  }
  drawSlateRoof(ctx, B, 0, nv, nh, nL + 0.7, nW + 0.8, 1.15, PAL.tile, { flare: 0.18, brassCaps: false })

  // Спасательные лодки под навесом на килевых подпорках
  for (const bu of [-nL * 0.25, nL * 0.18]) {
    B.box(bu, nv, 0.15, Math.min(4.6, nL * 0.32), 0.72, 1.45, PAL.cedarLight)
    B.box(bu, nv, 0.87, Math.min(3.8, nL * 0.26), 0.18, 1.15, PAL.clayShade)
  }

  // Сушильные рамы сетей на переднем краю двора (+v)
  for (const ru of [-L * 0.24, L * 0.24]) {
    const rv = W * 0.3
    B.box(ru - 1.3, rv, 0, 0.12, 1.9, 0.12, PAL.cedar)
    B.box(ru + 1.3, rv, 0, 0.12, 1.9, 0.12, PAL.cedar)
    B.box(ru, rv, 1.82, 2.8, 0.1, 0.1, PAL.cedarLight)
    B.box(ru, rv, 0.72, 2.2, 1.05, 0.08, PAL.hemp)
  }
  B.glow(0, nv + nW * 0.46, 2.05, 0.32, 0.4, 0.32, 0, true)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.92, m.i + 1)
  return deckY + nh + 1.3
}

/** 8. Двор литья втулок и открытый кедровый навес для эталонных водяных баков (Комигава) */
function buildFoundryAndTanks(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.45, W * 0.45)
  const deckY = maxG + 0.55
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.5)
  B.box(0, 0, -baseH, L * 0.94, baseH, W * 0.9, PAL.plinth)

  // Левая половина (-u): литейный цех с дымящей трубой (ctx.smokeSrc)
  const fu = -L * 0.23
  const fL = L * 0.42
  const fW = W * 0.66
  const fh = 3.2
  B.box(fu, 0, 0, fL, fh, fW, PAL.plinthDark)
  drawSlateRoof(ctx, B, fu, 0, fh, fL + 0.5, fW + 0.6, 1.25, PAL.tileDark, { flare: 0.14, brassCaps: false })
  // Высокая дымовая труба печи Мори
  const cu = fu - fL * 0.26
  const cv = -fW * 0.24
  B.cyl(cu, cv, 0, 0.65, fh + 4.4, 8, PAL.plinthDark, 0.45)
  ctx.smokeSrc.push([B.X(cu, cv), deckY + fh + 4.6, B.Z(cu, cv)])
  // Светящийся горн/печь внизу
  B.glow(fu + fL * 0.16, fW * 0.5 + 0.04, 0.35, 1.35, 1.15, 0.14, 0, true)

  // Правая половина (+u): ОТКРЫТЫЙ кедровый навес для эталонных водяных баков и латунных поплавков!
  const tu = L * 0.22
  const tL = L * 0.4
  const tW = W * 0.68
  const th = 2.95
  for (const su of [-tL * 0.44, tL * 0.44]) {
    for (const sv of [-tW * 0.44, tW * 0.44]) {
      B.box(tu + su, sv, 0, 0.22, th, 0.22, PAL.cedar)
    }
  }
  drawSlateRoof(ctx, B, tu, 0, th, tL + 0.7, tW + 0.7, 1.15, PAL.tile, { flare: 0.18, brassCaps: false })
  drawWaterClockTank(B, tu - tL * 0.16, -tW * 0.1, 0, 1.05, 1.55)
  drawWaterClockTank(B, tu + tL * 0.18, tW * 0.1, 0, 0.95, 1.45)
  // Отлитые медные втулки на стеллаже
  B.box(tu, tW * 0.34, 0, 2.0, 0.55, 0.7, PAL.brass)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.92, m.i + 1)
  return deckY + fh + 4.6
}

/** 9. Мастерская часовщиков и мерных реек (Комигава) */
function buildClockmakersWorkshop(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.45, W * 0.45)
  const deckY = maxG + 0.5
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.4)
  B.box(0, 0, -baseH, L * 0.92, baseH, W * 0.88, PAL.plinth)

  // Мастерская из белёной глины (-u)
  const mu = -L * 0.18
  const mL = L * 0.5
  const mW = W * 0.64
  const mh = 3.1
  B.box(mu, 0, 0, mL, mh, mW, PAL.clay)
  drawShojiWindow(ctx, B, mu, mW * 0.5 + 0.03, 0.55, mL * 0.62, 1.65, 0, true, true)
  drawSlateRoof(ctx, B, mu, 0, mh, mL + 0.7, mW + 0.8, 1.3, PAL.tile, { flare: 0.18, brassCaps: false })

  // Открытый двор со стойкой мерных реек и испытательным баком (+u)
  drawMeasurementBoard(B, L * 0.25, W * 0.18, 0, 2.2, 1.9, 1)
  drawWaterClockTank(B, L * 0.25, -W * 0.2, 0, 0.9, 1.45)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.92, m.i + 1)
  return deckY + mh + 1.5
}

// ============================================================================
// 10. РУИНЫ СОКОКИХАРЫ (БЕЗ целой башни, БЕЗ крыши!)
// ============================================================================

/** Цоколь имперского форта Сококихары: масляно-серый цоколь, обрушенный край, гнёзда балок */
function buildSokokiharaFortPlinth(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.45, W * 0.45)
  const deckY = maxG + 0.25
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.5)
  const fL = L * 0.86
  const fW = W * 0.84

  // Низкий масляно-серый фундамент-платформа (никакой крыши и целой башни!)
  B.box(0, 0, -baseH, fL, baseH + 0.85, fW, PAL.plinthDark)
  B.box(0, 0, 0.85, fL * 0.94, 0.35, fW * 0.94, PAL.plinth)

  // Уцелевшая северная стена (-v) и боковые обрушенные стены с зубцами разлома
  const wallH = 2.6
  B.box(0, -fW * 0.4, 0.85, fL * 0.9, wallH, 1.15, PAL.plinth)
  // Ступенчатый обрушенный край кладки на западном и восточном крыльях
  B.box(-fL * 0.4, -fW * 0.08, 0.85, 1.15, wallH * 0.85, fW * 0.65, PAL.plinthDark)
  B.box(-fL * 0.4, fW * 0.28, 0.85, 1.1, wallH * 0.42, fW * 0.28, PAL.plinth)
  B.box(fL * 0.4, -fW * 0.14, 0.85, 1.15, wallH * 0.68, fW * 0.52, PAL.plinthDark)

  // Ряд пустых прямоугольных гнёзд балок в уцелевшей стене + 3 обломанных конца балок
  const beamY = 2.55
  const sockets = 6
  for (let i = 0; i < sockets; i++) {
    const bu = -fL * 0.34 + (fL * 0.68 * i) / (sockets - 1)
    // Тёмная полость-гнездо
    B.box(bu, -fW * 0.4 + 0.54, beamY, 0.34, 0.34, 0.18, PAL.recess)
    if (i === 1 || i === 4) {
      // Выступающий обломок старой кедровой балки
      B.box(bu, -fW * 0.4 + 0.9, beamY + 0.03, 0.26, 0.24, 1.1, PAL.cedarDark)
    }
  }
  // Гнёзда балок и на боковой стене
  for (let i = 0; i < 3; i++) {
    const bv = -fW * 0.26 + i * (fW * 0.2)
    B.box(-fL * 0.4 + 0.54, bv, beamY - 0.15, 0.18, 0.32, 0.32, PAL.recess)
  }

  // Поваленные обломки кладки внутри и у обрушенного южного края (+v)
  B.box(-L * 0.12, W * 0.18, 0.8, 1.4, 0.72, 1.0, PAL.plinthLight, 0.35)
  B.box(L * 0.18, W * 0.24, 0.6, 1.1, 0.55, 0.9, PAL.plinth, -0.45)
  B.box(L * 0.04, -W * 0.06, 0.85, 0.9, 0.45, 0.85, PAL.plinthDark, 0.2)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.9, m.i + 1)
  return deckY + 0.85 + wallH + 0.4
}

/** Обвалившийся мол Сококихары (в пределах m.L × m.W, ориентируется к воде) */
function buildSokokiharaCollapsedMole(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.44, W * 0.44)
  const deckY = maxG + 0.15
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  const baseH = deckY - (minG - 1.4)
  // Сломанная каменная стенка мола с разрывами (3 уцелевших звена и поваленные блоки в разрывах)
  B.box(-L * 0.32, 0, -baseH, L * 0.26, baseH + 1.25, W * 0.62, PAL.plinth)
  B.box(-L * 0.32, 0, -baseH, L * 0.24, 0.9, W * 0.68, PAL.wetStone)
  B.box(-L * 0.05, 0.3, -baseH, L * 0.12, baseH + 0.45, W * 0.42, PAL.plinthDark, 0.22)
  B.box(L * 0.14, -0.1, -baseH, L * 0.2, baseH + 1.0, W * 0.56, PAL.plinth)
  B.box(L * 0.36, 0.2, -baseH, L * 0.16, baseH + 0.38, W * 0.48, PAL.plinthLight, -0.3)
  // Тусклый латунный причальный пал/кольцо на уцелевшем звене
  B.cyl(-L * 0.28, 0, 1.25, 0.22, 0.45, 8, PAL.brassDark)

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.85, m.i + 1)
  return deckY + 1.7
}

/** Линия приливных камней Сококихары с известковыми отметками воды */
function buildSokokiharaTideRocks(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.44, W * 0.44)
  const deckY = maxG + 0.1
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)
  const baseH = deckY - (minG - 1.2)

  // Пять валунов вдоль линии с белыми/известковыми приливными отметками
  const rocks = [-0.38, -0.19, 0, 0.19, 0.38]
  for (let i = 0; i < rocks.length; i++) {
    const ru = rocks[i] * L
    const rv = ((i % 2) - 0.5) * (W * 0.25)
    const rRad = Math.min(W * 0.28, 0.95 + (i % 3) * 0.16)
    const rH = 1.25 + (i % 2) * 0.35
    B.cyl(ru, rv, -baseH, rRad, baseH + rH, 7, i % 2 === 0 ? PAL.plinth : PAL.plinthDark, rRad * 0.52, true, i * 0.7)
    // Белая известковая приливная полоса поперёк камня
    B.cyl(ru, rv, 0.48, rRad * 0.86, 0.16, 7, PAL.lime, rRad * 0.82, false, i * 0.7)
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.85, m.i + 1)
  return deckY + 1.7
}

// ============================================================================
// 11. ПОСЁЛКОВЫЕ ДВОРЫ (все 20 деревень и рыбацких слобод внутри m.L × m.W)
// ============================================================================

function buildVillageLandmark(ctx: CityCustomCtx, m: CustomMonInfo, slug: string): number {
  const L = m.L
  const W = m.W
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.44, W * 0.44)
  const deckY = maxG + 0.4
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)
  const baseH = deckY - (minG - 1.3)
  const name = m.name || ''

  B.box(0, 0, -baseH, L * 0.9, baseH, W * 0.86, PAL.plinthDark)

  if (isVillageFishingYard(name)) {
    // Открытый кедровый сарай/навес без стен (-u) + сушильные рамы/рыбные вешала (+u)
    const su = -L * 0.2
    const sL = L * 0.42
    const sW = W * 0.56
    const sh = 2.4
    for (const pu of [-sL * 0.42, 0, sL * 0.42]) {
      for (const pv of [-sW * 0.42, sW * 0.42]) {
        B.box(su + pu, pv, 0, 0.16, sh, 0.16, PAL.cedar)
      }
    }
    if (slug === 'sekora' || slug === 'motatasato') {
      // У Сэкоры и Мотатасато — глухая задняя стенка / коптильня с дымом
      B.box(su, -sW * 0.42, 0, sL * 0.9, sh, 0.16, PAL.cedarDark)
      if (slug === 'motatasato') {
        B.box(su - sL * 0.22, -sW * 0.18, sh + 0.3, 0.48, 1.3, 0.48, PAL.plinth)
        ctx.smokeSrc.push([B.X(su - sL * 0.22, -sW * 0.18), deckY + sh + 1.65, B.Z(su - sL * 0.22, -sW * 0.18)])
      }
    }
    drawSlateRoof(ctx, B, su, 0, sh, sL + 0.5, sW + 0.6, 1.0, PAL.tile, { flare: 0.14, rafters: false, brassCaps: false })
    B.glow(su + sL * 0.44, 0, 1.65, 0.24, 0.3, 0.24, 0, true)

    // Сушильные рамы сетей / рыбы (+u)
    for (const rv of [-W * 0.18, W * 0.18]) {
      const ru = L * 0.22
      const fLen = L * 0.32
      B.box(ru - fLen * 0.44, rv, 0, 0.12, 1.75, 0.12, PAL.cedar)
      B.box(ru + fLen * 0.44, rv, 0, 0.12, 1.75, 0.12, PAL.cedar)
      B.box(ru, rv, 1.7, fLen + 0.16, 0.1, 0.1, PAL.cedarLight)
      B.box(ru, rv, 0.65, fLen * 0.78, 0.95, 0.08, slug === 'yunoka' || slug === 'motatasato' ? PAL.fishDry : PAL.hemp)
    }
    ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.9, m.i + 1)
    return deckY + sh + 1.2
  }

  if (isVillageStoneOrHearth(name)) {
    // Каменотёсный двор / пекарня / обозный двор с общей печью
    const su = -L * 0.18
    const sL = L * 0.44
    const sW = W * 0.56
    const sh = 2.55
    B.box(su, 0, 0, sL, sh, sW, slug === 'sami' || slug === 'sakioka' ? PAL.clay : PAL.plinth)
    drawShojiWindow(ctx, B, su, sW * 0.5 + 0.03, 0.5, sL * 0.52, 1.25, 0, true, true)
    drawSlateRoof(ctx, B, su, 0, sh, sL + 0.5, sW + 0.5, 1.05, PAL.tileDark, { flare: 0.12, rafters: false, brassCaps: false })

    if (slug === 'sami' || slug === 'sakioka') {
      // Дымящая печь и родниковый чан с чистой водой
      B.cyl(su - sL * 0.25, -sW * 0.2, sh + 0.3, 0.38, 1.35, 7, PAL.plinthDark, 0.28)
      ctx.smokeSrc.push([B.X(su - sL * 0.25, -sW * 0.2), deckY + sh + 1.75, B.Z(su - sL * 0.25, -sW * 0.2)])
      if (slug === 'sami') {
        B.cyl(L * 0.24, 0, 0, 1.1, 0.72, 10, PAL.plinthLight)
        B.cyl(L * 0.24, 0, 0.72, 0.85, 0.06, 10, PAL.waterLight)
      } else {
        B.box(L * 0.24, 0, 0, 2.0, 0.65, 1.3, PAL.cedarLight)
      }
    } else if (slug === 'sinokioka') {
      // Таможенные ворота с известковыми отметками
      for (const sd of [-1, 1]) B.box(L * 0.24, sd * 1.2, 0, 0.28, 2.5, 0.28, PAL.cedar)
      B.box(L * 0.24, 0, 2.4, 0.35, 0.2, 2.8, PAL.lime)
    } else {
      // Заготовки цоколей и каменных ступеней (Ханокияма / Ронососато)
      B.box(L * 0.22, -W * 0.16, 0, 1.6, 0.9, 1.2, PAL.plinthLight)
      B.box(L * 0.24, W * 0.16, 0, 1.3, 0.55, 1.4, PAL.plinth)
    }
    ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.9, m.i + 1)
    return deckY + sh + 1.6
  }

  // Ремесленные дворы (Мокаяма 1043, Мокояма 1119, Матамияма, Минадзима, Симисато, Киками, Юкорумура, Рисорадзима)
  const su = -L * 0.2
  const sL = L * 0.44
  const sW = W * 0.58
  const sh = 2.6
  const isClosedDryer = slug === 'mokoyama' // 1119 Мокояма — закрытые сушильни лака!
  if (isClosedDryer) {
    B.box(su, 0, 0, sL, sh, sW, PAL.clayShade)
    drawShojiWindow(ctx, B, su, sW * 0.5 + 0.03, 0.5, sL * 0.48, 1.2, 0, true, true)
  } else {
    // Открытый кедровый навес с чистой водой и сухим лаком / поделками
    for (const pu of [-sL * 0.42, sL * 0.42]) {
      for (const pv of [-sW * 0.42, sW * 0.42]) {
        B.box(su + pu, pv, 0, 0.18, sh, 0.18, PAL.cedar)
      }
    }
    B.glow(su, sW * 0.36, 1.8, 0.24, 0.28, 0.24, 0, true)
  }
  drawSlateRoof(ctx, B, su, 0, sh, sL + 0.55, sW + 0.65, 1.05, PAL.tile, { flare: 0.15, rafters: false, brassCaps: false })

  // Тематическое наполнение двора (+u)
  if (slug === 'mokayama' || slug === 'mokoyama') {
    // Сухой лак и ёмкость с чистой водой + образцы лакового покрытия (у 1043 Мокаямы — ещё и узкие мостки пробы)
    B.box(L * 0.2, -W * 0.15, 0, 1.5, 0.52, 0.9, PAL.lacquerRed)
    B.box(L * 0.2, W * 0.15, 0, 1.3, 0.52, 0.9, PAL.lacquerBlack)
    B.cyl(su, 0, 0, 0.65, 0.6, 8, PAL.water)
    if (slug === 'mokayama') B.box(L * 0.24, 0, 0.02, 2.6, 0.12, 0.7, PAL.deck)
  } else if (slug === 'kikami') {
    // Канатный стан и бухты пенькового линя
    B.box(L * 0.22, 0, 0, L * 0.34, 0.6, 0.18, PAL.hemp)
    B.cyl(L * 0.1, W * 0.22, 0, 0.55, 0.45, 8, PAL.hemp)
    B.cyl(L * 0.32, -W * 0.2, 0, 0.5, 0.4, 8, PAL.bannerNavy)
  } else if (slug === 'risoradzima') {
    // Низкие каменные стены выгона и поднятая наверх лодка
    B.box(L * 0.24, -W * 0.32, 0, L * 0.36, 0.85, 0.45, PAL.plinth)
    B.box(L * 0.24, W * 0.32, 0, L * 0.36, 0.85, 0.45, PAL.plinth)
    B.box(L * 0.22, 0, 0.05, 2.8, 0.65, 1.15, PAL.cedarLight)
  } else {
    // Прямые кедровые стволы, дрань или часовые куклы на полках (Матамияма, Минадзима, Симисато, Юкорумура)
    B.box(L * 0.22, -W * 0.14, 0, L * 0.34, 0.55, 1.0, PAL.cedarLight)
    B.cyl(L * 0.22, W * 0.2, 0, 0.62, 0.65, 8, PAL.water)
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W * 0.9, m.i + 1)
  return deckY + sh + 1.2
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  if (ctx.style !== 'odzukava') return null
  const slug = slugOfSeed(ctx.seedName)
  const name = m.name || ''

  if (isWarehousePerimeter(name)) return buildDejimaWarehouses(ctx, m)
  if (isMeasuringTower(name)) return buildMeasuringTower(ctx, m, slug === 'furunasato')
  if (isTwoTowersHQ(name)) return buildTwoTowersHQ(ctx, m)
  if (isQuietFireHall(name)) return buildHouseOfQuietFire(ctx, m)
  if (isSlipway(name)) return buildKomigawaSlipway(ctx, m)
  if (isCoastGuardWharf(name)) return buildCoastGuardWharf(ctx, m)
  if (isPilotShelter(name)) return buildPilotRescueShelter(ctx, m)
  if (isFoundryTanks(name)) return buildFoundryAndTanks(ctx, m)
  if (isClockmakers(name)) return buildClockmakersWorkshop(ctx, m)
  if (isSokokiharaFort(name)) return buildSokokiharaFortPlinth(ctx, m)
  if (isSokokiharaMole(name)) return buildSokokiharaCollapsedMole(ctx, m)
  if (isSokokiharaRocks(name)) return buildSokokiharaTideRocks(ctx, m)
  if (isVillageFishingYard(name) || isVillageCraftYard(name) || isVillageStoneOrHearth(name)) {
    return buildVillageLandmark(ctx, m, slug)
  }
  return null
}

// ============================================================================
// ОКРУЖЕНИЕ СТРАНЫ (buildCountryFeatures)
// ============================================================================

/** Спецслой руин Сококихары: обломки мола, камни с приливными метками у уреза и одинокий буй Судзу на воде */
function buildSokokiharaEnvironment(ctx: CityCustomCtx, R: () => number): void {
  // 1. Обломки камня на берегу и у разрушенного мола
  let rubble = 0
  for (let i = 0; i < 160 && rubble < 10; i++) {
    const x = ctx.center[0] + (R() - 0.5) * 95
    const z = ctx.center[1] + (R() - 0.5) * 95
    const h = ctx.heightAt(x, z)
    if (h < -0.35 || h > 3.5 || !isRectClear(ctx, x, z, R() * 3, 1.2, 1.0, -0.35)) continue
    rubble++
    const ch = ctx.chunkAt(x, z)
    const rot = R() * Math.PI
    ch.solid.box(x, h - 0.1, z, 1.3 + R() * 0.9, 0.55 + R() * 0.5, 0.9 + R() * 0.7, rubble % 2 === 0 ? PAL.plinth : PAL.plinthDark, rot)
    ctx.blockProp(x, z, 1.1)
  }

  // 2. Дополнительные приливные камни с известковыми полосами у самого уреза воды (-0.25 .. +0.45 м)
  let tideStones = 0
  for (let x = 14; x < ctx.W - 14 && tideStones < 14; x += 9) {
    for (let z = 14; z < ctx.H - 14 && tideStones < 14; z += 9) {
      const h = ctx.heightAt(x, z)
      if (h < -0.25 || h > 0.45 || ctx.gridAt(x, z) === -3 || ctx.gridAt(x, z) > 0) continue
      tideStones++
      const ch = ctx.chunkAt(x, z)
      const rad = 0.7 + R() * 0.45
      ch.solid.cyl(x, h - 0.2, z, rad, 1.05, 6, PAL.plinthDark, rad * 0.5, true, R() * 3)
      ch.solid.cyl(x, h + 0.32, z, rad * 0.85, 0.14, 6, PAL.lime, rad * 0.8, false)
    }
  }

  // 3. Одинокий сигнальный спасательный буй Судзу на чистой глубокой воде
  if (!ctx.hasWater) return
  for (let pass = 0; pass < 2; pass++) {
    const minDepth = pass === 0 ? -1.4 : -0.8
    for (let x = 20; x < ctx.W - 20; x += 6) {
      for (let z = 20; z < ctx.H - 20; z += 6) {
        if (ctx.heightAt(x, z) > minDepth || ctx.gridAt(x, z) !== -2) continue
        // Проверяем, что буй достаточно близко к береговой кромке (16..34 м) и далеко от причала (-3)
        let nearShore = false
        let clear = true
        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2
          if (ctx.gridAt(x + Math.cos(ang) * 8, z + Math.sin(ang) * 8) === -3) clear = false
          if (ctx.heightAt(x + Math.cos(ang) * 20, z + Math.sin(ang) * 20) > 0.3) nearShore = true
        }
        if (!clear || !nearShore) continue
        const ch = ctx.chunkAt(x, z)
        ch.solid.cyl(x, -0.35, z, 0.85, 0.8, 8, PAL.cedarDark, 0.72)
        ch.solid.cyl(x, 0.45, z, 0.14, 2.3, 6, PAL.cedar)
        ch.solid.cyl(x, 1.55, z, 0.28, 0.25, 8, PAL.brass, 0.22)
        ch.glow.box(x, 2.75, z, 0.38, 0.48, 0.38, '#ffffff')
        ch.solid.cyl(x, 3.23, z, 0.34, 0.28, 4, PAL.tile, 0.08)
        if (ctx.glows.length < 940) ctx.glows.push(x, 3.0, z)
        return
      }
    }
  }
}

/** Сеть кедровых фонарей на подходах, площадях, мостах и главных дорогах */
function buildCedarLanternNetwork(ctx: CityCustomCtx): void {
  const placed: P2[] = []
  const maxLamps = ctx.mobile ? 18 : 38
  const minSep = 16

  const tryPlace = (x: number, z: number, rot: number, scale = 0.92): boolean => {
    if (placed.length >= maxLamps || ctx.glows.length > 920) return false
    if (!isPointFree(ctx, x, z, 0.25)) return false
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < minSep)) return false
    placed.push([x, z])
    drawCedarLantern(ctx, x, ctx.heightAt(x, z), z, rot, scale)
    return true
  }

  for (const sq of ctx.squares) {
    const c = ctx.centerOf(sq)
    for (let i = 0; i < sq.length; i++) {
      const p = sq[i]
      const q = sq[(i + 1) % sq.length]
      const mx = (p[0] + q[0]) * 0.5
      const mz = (p[1] + q[1]) * 0.5
      tryPlace(mx + (c[0] - mx) * 0.14, mz + (c[1] - mz) * 0.14, Math.atan2(c[1] - mz, c[0] - mx), 0.95)
    }
  }

  for (const br of ctx.bridges) {
    const px = -br.uz
    const pz = br.ux
    for (const d of [0.8, br.L - 0.8]) {
      for (const sd of [-1, 1]) {
        tryPlace(br.a[0] + br.ux * d + px * sd * (br.w * 0.5 + 0.8), br.a[1] + br.uz * d + pz * sd * (br.w * 0.5 + 0.8), Math.atan2(br.uz, br.ux), 0.88)
      }
    }
  }

  const roadStep = ctx.mobile ? 40 : 28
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
        if (Math.hypot(px - ctx.center[0], pz - ctx.center[1]) > ctx.radius * 1.15) continue
        const sd = placed.length % 2 === 0 ? 1 : -1
        const off = rd.w * 0.5 + 1.25
        tryPlace(px - uz * off * sd, pz + ux * off * sd, Math.atan2(uz, ux), 0.9)
      }
      acc = (acc + len) % roadStep
    }
  }
}

/** Открытые доски замеров и поплавки у причалов, ремесленные навесы с чистой водой и сухим лаком, сушильные рамы */
function buildCoastalAndCraftProps(ctx: CityCustomCtx, slug: string, R: () => number): void {
  const findClearSpots = (want: number, halfL: number, halfW: number, minH: number, maxH: number, sep: number): { x: number; z: number; rot: number }[] => {
    const out: { x: number; z: number; rot: number }[] = []
    for (let t = 0; t < 240 && out.length < want; t++) {
      const a = R() * Math.PI * 2
      const r = 10 + R() * Math.max(40, ctx.radius * 0.95)
      const x = ctx.center[0] + Math.cos(a) * r
      const z = ctx.center[1] + Math.sin(a) * r
      const rot = a + Math.PI / 2
      const h = ctx.heightAt(x, z)
      if (h < minH || h > maxH) continue
      if (!isRectClear(ctx, x, z, rot, halfL, halfW, minH)) continue
      if (out.some((q) => Math.hypot(q.x - x, q.z - z) < sep)) continue
      out.push({ x, z, rot })
    }
    return out
  }

  // 1. Ремесленные навесы с чистой водой и сухим лаком (по всему государству)
  const craftGoal = ctx.N > 150 ? (ctx.mobile ? 2 : 3) : 1
  const craftSpots = findClearSpots(craftGoal, 2.4, 1.8, 0.35, 18, 22)
  for (const sp of craftSpots) {
    const y = ctx.heightAt(sp.x, sp.z)
    const F = makeFrame(ctx, sp.x, y, sp.z, sp.rot)
    for (const su of [-1.4, 1.4]) {
      for (const sv of [-1.0, 1.0]) {
        F.box(su, sv, 0, 0.16, 2.35, 0.16, PAL.cedar)
      }
    }
    drawSlateRoof(ctx, F, 0, 0, 2.35, 3.4, 2.6, 0.85, PAL.tile, { flare: 0.14, rafters: false, brassCaps: false })
    F.cyl(-0.7, 0, 0, 0.52, 0.55, 8, PAL.water)
    F.box(0.65, -0.3, 0, 0.95, 0.45, 0.6, PAL.lacquerRed)
    F.box(0.65, 0.38, 0, 0.85, 0.4, 0.55, PAL.lacquerBlack)
    ctx.blockProp(sp.x, sp.z, 1.9)
  }

  if (!ctx.hasWater) return

  // 2. Открытые доски замеров и сушильные рамы на береговой кромке
  const shoreGoal = ctx.N > 150 ? 3 : 2
  const shoreSpots = findClearSpots(shoreGoal, 2.2, 1.5, 0.28, 3.2, 18)
  for (let i = 0; i < shoreSpots.length; i++) {
    const sp = shoreSpots[i]
    const y = ctx.heightAt(sp.x, sp.z)
    const F = makeFrame(ctx, sp.x, y, sp.z, sp.rot)
    if (i === 0 || slug === 'varutamura' || slug === 'furunasato' || slug === 'komigava') {
      drawMeasurementBoard(F, 0, 0, 0, 1.8, 1.75, 1)
    } else {
      F.box(-1.2, 0, 0, 0.12, 1.7, 0.12, PAL.cedar)
      F.box(1.2, 0, 0, 0.12, 1.7, 0.12, PAL.cedar)
      F.box(0, 0, 1.65, 2.6, 0.1, 0.1, PAL.cedarLight)
      F.box(0, 0, 0.65, 2.1, 0.9, 0.08, PAL.fishDry)
    }
    ctx.blockProp(sp.x, sp.z, 1.6)
  }

  // 3. Поплавки у причалов на мелководье (чисто на воде, подальше от пирсов -3)
  let floats = 0
  const maxFloats = ctx.N > 150 ? 4 : 2
  for (let x = 18; x < ctx.W - 18 && floats < maxFloats; x += 12) {
    for (let z = 18; z < ctx.H - 18 && floats < maxFloats; z += 12) {
      const h = ctx.heightAt(x, z)
      if (h > -0.35 || h < -1.1 || ctx.gridAt(x, z) !== -2) continue
      let nearPier = false
      for (const [dx, dz] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) {
        if (ctx.gridAt(x + dx, z + dz) === -3) nearPier = true
      }
      if (nearPier) continue
      floats++
      const ch = ctx.chunkAt(x, z)
      ch.solid.cyl(x, -0.25, z, 0.32, 0.45, 8, PAL.cedar)
      ch.solid.cyl(x, 0.2, z, 0.12, 0.9, 6, PAL.brass)
    }
  }
}

/** Флот и лодки на чистой воде (с проверкой глубины и радиуса от planks / -3, чтобы не задевали пирсы) */
function buildOdzukavaFleet(ctx: CityCustomCtx, slug: string, R: () => number): void {
  if (!ctx.hasWater || ctx.waters.length === 0) return

  const isVarutamura = slug === 'varutamura'
  const isFurunasato = slug === 'furunasato'
  const isKomigava = slug === 'komigava'
  const isLarge = isVarutamura || isFurunasato || isKomigava
  const wantCount = isVarutamura ? 4 : isFurunasato ? 4 : isKomigava ? 3 : ctx.mobile ? 2 : 3
  const minLandDist = isLarge ? 13 : 9
  const maxLandDist = isLarge ? 52 : 30
  const step = ctx.mobile ? 10 : 7

  const candidates: { x: number; z: number; d: number; a: number }[] = []
  scan: for (let x = -12; x < ctx.W + 12; x += step) {
    for (let z = -12; z < ctx.H + 12; z += step) {
      if (ctx.heightAt(x, z) > -1.05 || ctx.gridAt(x, z) !== -2) continue
      let best: { d: number; a: number } | null = null
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        for (let d = 5; d <= maxLandDist; d += 4) {
          if (ctx.heightAt(x + Math.cos(a) * d, z + Math.sin(a) * d) > 0.3) {
            if (!best || d < best.d) best = { d, a }
            break
          }
        }
      }
      if (best && best.d >= minLandDist && best.d <= maxLandDist) {
        candidates.push({ x, z, ...best })
      }
      if (candidates.length > 1800) break scan
    }
  }

  candidates.sort(() => R() - 0.5)
  const placed: P2[] = []
  const minSep = isLarge ? 20 : 14

  for (const sp of candidates) {
    if (placed.length >= wantCount) break
    if (placed.some((p) => Math.hypot(p[0] - sp.x, p[1] - sp.z) < minSep)) continue

    const rot = sp.a + Math.PI / 2 + (R() - 0.5) * 0.3
    const fx = Math.cos(rot)
    const fz = Math.sin(rot)
    const len = isVarutamura ? 15.5 : isFurunasato ? 11.5 : isKomigava ? 12.5 : 7.8 + R() * 2.0
    const wd = len * 0.28

    // Жёсткая проверка чистой воды и запаса радиуса от причалов (gridAt === -3) и берега!
    let clear = true
    checkLoop: for (const u of [-len * 0.65 - 3, -len * 0.3, 0, len * 0.3, len * 0.65 + 3]) {
      for (const v of [-wd - 4.5, -wd * 0.5, 0, wd * 0.5, wd + 4.5]) {
        const px = sp.x + fx * u - fz * v
        const pz = sp.z + fz * u + fx * v
        if (ctx.heightAt(px, pz) > -1.05 || ctx.gridAt(px, pz) === -3) {
          clear = false
          break checkLoop
        }
      }
    }
    if (!clear) continue
    placed.push([sp.x, sp.z])

    // В Варутамуре первые 3 судна — сторожевые суда Береговой стражи; в Фурунасато — лодки спасателей; в Комигаве — рабочие баркасы
    const variant = isVarutamura && placed.length <= 3
      ? 'guard'
      : isFurunasato
        ? 'rescue'
        : isKomigava
          ? 'work'
          : 'fishing'
    drawOdzukavaBoat(ctx, sp.x, sp.z, rot, len, variant)
  }
}

export function buildCountryFeatures(ctx: CityCustomCtx): void {
  if (ctx.style !== 'odzukava') return
  const slug = slugOfSeed(ctx.seedName)
  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 8421)

  if (slug === 'sokokihara') {
    buildSokokiharaEnvironment(ctx, R)
    return
  }

  buildCedarLanternNetwork(ctx)
  buildCoastalAndCraftProps(ctx, slug, R)
  buildOdzukavaFleet(ctx, slug, R)
}

const _moduleCheck: Country3dModule = {
  customMonSize,
  buildCustomLandmark,
  buildCountryFeatures,
}
void _moduleCheck
