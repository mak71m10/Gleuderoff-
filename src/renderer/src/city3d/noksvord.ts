import type { BucketLike, CityCustomCtx, Country3dModule, CustomMonInfo, P2, V3 } from './customCtx'

const slugOfSeed = (seedName: string): string => seedName.replace(/^map-city-/, '').toLowerCase()

/** Палитра Ноксворда: известняк, светлая штукатурка, патинированная зелёная медь, тёплая медь ламп и весов, дуб и светлый холст */
const PAL = {
  limestone: '#e8e2d2',
  limestoneMid: '#ded6c2',
  limestoneWarm: '#f0ebdc',
  limestonePlinth: '#aca492',
  limestoneDark: '#8b8372',
  wallStone: '#c2baa6',
  patina: '#3c6e5c',
  patinaLight: '#4a7e68',
  patinaDark: '#2e584a',
  patinaBright: '#568872',
  slate: '#46505a',
  copper: '#b87c42',
  copperLight: '#d29454',
  copperDark: '#88562a',
  gold: '#d4ac54',
  goldDark: '#a68032',
  timber: '#4a3624',
  timberLight: '#6a4e34',
  timberDark: '#302216',
  canvas: '#f0ebdc',
  canvasShade: '#ded6c2',
  clothBlue: '#2a4a5e',
  clothRed: '#8a3c32',
  burlap: '#c4ad82',
  iron: '#2c3036',
  glassDark: '#202830',
  hay: '#c8b26a',
  brick: '#9e5440',
  brickDark: '#7c3f30',
  brickLight: '#b46850',
  ember: '#e87830',
} as const

type NoksMonKey =
  | 'reconciliation'
  | 'hospice'
  | 'library'
  | 'barracks'
  | 'warehouses'
  | 'morenlage_granary'
  | 'morenlage_scales'
  | 'livelshtein_beacon'
  | 'livelshtein_shipyard'
  | 'livelshtein_customs'
  | 'lauenrit_fort'
  | 'dispatch_wall'
  | 'border_castle'
  | 'watchtower'
  | 'winter_post'
  | 'road_hospice'
  | 'town_customs'
  | 'town_hall'
  | 'grain_warehouse'
  | 'wayside_inn'

const MON_SPECS: readonly { key: NoksMonKey; match: RegExp; size: [number, number] }[] = [
  // Эталонные 5 монументов столицы Верендорфа (размер <= MON_SIZE[kind])
  { key: 'reconciliation', match: /палата.*сверки|двор.*сверки/i, size: [40, 24] },
  { key: 'hospice', match: /великий\s+(?:храм[-\s]*)?приют/i, size: [44, 24] },
  { key: 'library', match: /библиотек|книгохранилищ.*марок/i, size: [38, 30] },
  { key: 'barracks', match: /казарм.*верендорф|верендорфск.*когорт/i, size: [50, 40] },
  { key: 'warehouses', match: /лоцманск.*склад|склад.*ливен/i, size: [30, 13] },
  // Именные ключевые города и замки Ноксворда
  { key: 'morenlage_granary', match: /зернов.*(?:склад|двор|амбар).*переход|зернов.*моренлаг/i, size: [30, 13] },
  { key: 'morenlage_scales', match: /палата.*поверенн.*вес/i, size: [38, 22] },
  { key: 'livelshtein_beacon', match: /двухщелев.*маяк|маяк.*ливельштейн|берегов.*маяк/i, size: [11, 11] },
  { key: 'livelshtein_shipyard', match: /верф.*ливельштейн|лоцманск.*верф/i, size: [34, 16] },
  { key: 'livelshtein_customs', match: /купеческ.*таможн|таможн.*весов/i, size: [26, 18] },
  { key: 'lauenrit_fort', match: /двойн.*двор.*лауенрит|ставка.*лауенрит/i, size: [46, 36] },
  { key: 'dispatch_wall', match: /стена рассылки|доск.*приказ/i, size: [20, 14] },
  { key: 'border_castle', match: /ставка.*нейинвальд|крепость-ставка/i, size: [44, 34] },
  { key: 'watchtower', match: /почтово-дозорн.*башн|башня эльмервальд/i, size: [24, 18] },
  { key: 'winter_post', match: /зимн.*почтов.*станц|палата.*зимн.*станц/i, size: [34, 20] },
  // Типовые здания городков и деревень (<= MON_SIZE[kind])
  { key: 'town_customs', match: /тамож(?:н|енн)/i, size: [24, 16] },
  { key: 'town_hall', match: /палата/i, size: [32, 18] },
  { key: 'grain_warehouse', match: /склад|амбар/i, size: [26, 12] },
  { key: 'wayside_inn', match: /постоял.*двор|почтов.*двор/i, size: [20, 14] },
  { key: 'road_hospice', match: /приют.*дорожных огней|приют.*огней|приют.*братств|приют путник|цех гонц/i, size: [24, 14] },
]

function matchMonKey(name: string): { key: NoksMonKey; size: [number, number] } | null {
  for (const spec of MON_SPECS) {
    if (spec.match.test(name)) return { key: spec.key, size: spec.size }
  }
  return null
}

/** Размеры особых зданий Ноксворда (строго не больше MON_SIZE[kind]) */
export function customMonSize(name: string, N: number, style: string): [number, number] | null {
  if (style !== 'noks') return null
  const hit = matchMonKey(name)
  if (!hit) return null
  if (hit.key === 'watchtower' && N < 60) return [34, 24]
  return [hit.size[0], hit.size[1]]
}

/** Локальная система координат объекта (+u вдоль продольной оси, +v вперёд к площади/центру) */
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

  const cyl = (
    u: number,
    v: number,
    dy: number,
    r: number,
    h: number,
    n: number,
    col: string,
    r2 = r,
    cap = true,
    extraRot = 0
  ): void => {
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

  const glowCyl = (u: number, v: number, dy: number, r: number, h: number, n: number, addPt = false, r2 = r): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).glow.cyl(wx, y + dy, wz, r, h, n, '#ffffff', r2)
    if (addPt) ctx.glows.push(wx, y + dy + h * 0.5, wz)
  }

  return { X, Z, P, box, cyl, glow, glowCyl, x, y, z, rot }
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

/** Триангулированный скат крыши с UV-координатами для текстуры черепицы/фальца */
function pushRoofQuad(roof: BucketLike, A: V3, B: V3, D: V3, E: V3, col: string, k = 1): void {
  const uva = [A[0] / 2.4, A[2] / 2.4, B[0] / 2.4, B[2] / 2.4, D[0] / 2.4, D[2] / 2.4]
  const uvb = [A[0] / 2.4, A[2] / 2.4, D[0] / 2.4, D[2] / 2.4, E[0] / 2.4, E[2] / 2.4]
  roof.tri(A, B, D, col, k, uva)
  roof.tri(A, D, E, col, k, uvb)
}

/** Каменная лестница по оси v (от v0 к v1) с проходом для жителей */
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
  const steps = Math.max(3, Math.round(len / 0.65))
  const stepD = len / steps
  const rise = dy1 - dy0
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps
    const sv = v0 + (v1 - v0) * t
    const sh = Math.max(0.24, rise * ((i + 1) / steps))
    F.box(u, sv, dy0, width, sh, stepD + 0.08, i % 2 === 0 ? PAL.limestone : PAL.limestoneMid)
  }
  for (const sd of [-1, 1]) {
    F.box(u + sd * (width * 0.5 + 0.24), (v0 + v1) * 0.5, dy0, 0.44, Math.max(0.4, rise * 0.8 + 0.35), len + 0.35, PAL.limestonePlinth)
  }
  if (addClimb) {
    ctx.addClimb(F.X(u, v0), F.Z(u, v0), F.X(u, v1), F.Z(u, v1), width - 0.3, F.y + dy0 + 0.08, F.y + dy1 + 0.08)
  }
}

/** Строгий известняковый стилобат под весь монумент (опора в грунт, карниз и крыльцо +v) */
function buildStylobate(
  ctx: CityCustomCtx,
  m: CustomMonInfo,
  L: number,
  W: number,
  deckAboveMaxG: number,
  stairW: number
): { deckY: number; B: Frame } {
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.48, W * 0.48)
  const deckY = maxG + deckAboveMaxG
  const baseH = deckY - (minG - 2.0)
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  B.box(0, 0, -baseH, L * 0.96, baseH, W * 0.94, PAL.limestonePlinth)
  B.box(0, 0, -0.26, L * 0.98, 0.28, W * 0.96, PAL.limestone)
  const groundEdgeDy = ctx.heightAt(B.X(0, W * 0.49), B.Z(0, W * 0.49)) - deckY - 0.15
  drawStoneStair(ctx, B, 0, W * 0.49, W * 0.41, Math.min(-0.4, groundEdgeDy), 0, stairW, true)
  return { deckY, B }
}

/** Двускатная патинированная зелёно-медная кровля со щипцами */
function drawGableRoof(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  su: number,
  sv: number,
  rise: number,
  roofCol: string,
  gableCol: string,
  opts: { alongV?: boolean; eave?: number; ridgeCol?: string } = {}
): void {
  const ch = ctx.chunkAt(F.X(u, v), F.Z(u, v))
  const eave = opts.eave ?? 0.42
  const hu = su * 0.5 + eave
  const hv = sv * 0.5 + eave
  const ridgeCol = opts.ridgeCol ?? PAL.patinaDark

  if (!opts.alongV) {
    const A = F.P(u - hu, v - hv, dy)
    const B = F.P(u + hu, v - hv, dy)
    const C = F.P(u + hu, v, dy + rise)
    const D = F.P(u - hu, v, dy + rise)
    const E = F.P(u - hu, v + hv, dy)
    const G = F.P(u + hu, v + hv, dy)
    pushRoofQuad(ch.roof, A, B, C, D, roofCol, 0.96)
    pushRoofQuad(ch.roof, E, D, C, G, roofCol, 1.04)

    const gU = su * 0.5
    const gV = sv * 0.5
    for (const sd of [-1, 1]) {
      const p0 = F.P(u + sd * gU, v - gV, dy)
      const p1 = F.P(u + sd * gU, v + gV, dy)
      const pk = F.P(u + sd * gU, v, dy + rise - 0.05)
      ch.solid.tri(p0, p1, pk, gableCol, sd > 0 ? 1.0 : 0.94)
    }
    F.box(u, v, dy + rise - 0.08, hu * 2 + 0.2, 0.22, 0.28, ridgeCol)
  } else {
    const A = F.P(u - hu, v - hv, dy)
    const B = F.P(u - hu, v + hv, dy)
    const C = F.P(u, v + hv, dy + rise)
    const D = F.P(u, v - hv, dy + rise)
    const E = F.P(u + hu, v - hv, dy)
    const G = F.P(u + hu, v + hv, dy)
    pushRoofQuad(ch.roof, A, B, C, D, roofCol, 0.96)
    pushRoofQuad(ch.roof, E, D, C, G, roofCol, 1.04)

    const gU = su * 0.5
    const gV = sv * 0.5
    for (const sd of [-1, 1]) {
      const p0 = F.P(u - gU, v + sd * gV, dy)
      const p1 = F.P(u + gU, v + sd * gV, dy)
      const pk = F.P(u, v + sd * gV, dy + rise - 0.05)
      ch.solid.tri(p0, p1, pk, gableCol, sd > 0 ? 1.02 : 0.94)
    }
    F.box(u, v, dy + rise - 0.08, 0.28, 0.22, hv * 2 + 0.2, ridgeCol)
  }
}

/** Вальмовая зелёно-медная крыша с коньком */
function drawHippedRoof(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  su: number,
  sv: number,
  rise: number,
  roofCol: string,
  ridgeCol: string = PAL.patinaDark
): void {
  const ch = ctx.chunkAt(F.X(u, v), F.Z(u, v))
  const hu = su * 0.5 + 0.45
  const hv = sv * 0.5 + 0.45
  const ru = Math.max(0.4, hu - hv * 0.65)
  const A = F.P(u - hu, v - hv, dy)
  const B = F.P(u + hu, v - hv, dy)
  const C = F.P(u + hu, v + hv, dy)
  const D = F.P(u - hu, v + hv, dy)
  const R0 = F.P(u - ru, v, dy + rise)
  const R1 = F.P(u + ru, v, dy + rise)
  pushRoofQuad(ch.roof, A, B, R1, R0, roofCol, 0.95)
  pushRoofQuad(ch.roof, D, R0, R1, C, roofCol, 1.04)
  ch.roof.tri(A, R0, D, roofCol, 0.98, [A[0] / 2.4, A[2] / 2.4, R0[0] / 2.4, R0[2] / 2.4, D[0] / 2.4, D[2] / 2.4])
  ch.roof.tri(B, C, R1, roofCol, 1.0, [B[0] / 2.4, B[2] / 2.4, C[0] / 2.4, C[2] / 2.4, R1[0] / 2.4, R1[2] / 2.4])
  F.box(u, v, dy + rise - 0.06, ru * 2 + 0.35, 0.24, 0.32, ridgeCol)
}

/** Патинированный зелёно-медный купол-ротонда с фонарём (СТРОГО БЕЗ КРЕСТОВ!) */
function drawPatinaDome(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  r: number,
  heightScale: number,
  col: string,
  ribCol: string
): number {
  const ch = ctx.chunkAt(x, z)
  const steps = ctx.mobile ? 5 : 7
  const segs = ctx.mobile ? 12 : 16
  const rh = r * heightScale

  for (let i = 0; i < steps; i++) {
    const a0 = (i / steps) * (Math.PI / 2)
    const a1 = ((i + 1) / steps) * (Math.PI / 2)
    const y0 = y + Math.sin(a0) * rh
    const dy = (Math.sin(a1) - Math.sin(a0)) * rh
    const r0 = Math.cos(a0) * r
    const r1 = Math.max(0.08, Math.cos(a1) * r)
    ch.solid.cyl(x, y0, z, r0, dy, segs, i % 2 === 0 ? col : ribCol, r1, i === steps - 1)
  }

  // Вентиляционный медный фонарик-купол наверху со сферическим навершием (без креста!)
  const cupBase = y + rh - 0.1
  const cupR = Math.max(0.75, r * 0.22)
  const cupH = Math.max(1.1, r * 0.32)
  ch.solid.cyl(x, cupBase, z, cupR * 1.15, 0.26, 8, PAL.limestonePlinth)
  ch.glow.cyl(x, cupBase + 0.26, z, cupR * 0.78, cupH * 0.72, 8, '#ffffff')
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    const px = x + Math.cos(a) * cupR * 0.85
    const pz = z + Math.sin(a) * cupR * 0.85
    ctx.chunkAt(px, pz).solid.box(px, cupBase + 0.26, pz, 0.14, cupH, 0.14, PAL.copperDark)
  }
  const topCapY = cupBase + 0.26 + cupH
  ch.solid.cyl(x, topCapY, z, cupR * 1.18, cupR * 1.05, 8, PAL.copper, 0.08)
  ch.solid.cyl(x, topCapY + cupR * 1.02, z, 0.2, 0.35, 8, PAL.gold, 0.04)
  return topCapY + cupR * 1.02 + 0.4
}

/** Арочное окно с каменной перемычкой и тёплым свечением (без крестообразного переплёта) */
function drawArchedWindow(
  F: Frame,
  u: number,
  v: number,
  dy: number,
  w: number,
  h: number,
  extraRot = 0,
  lit = true,
  addPt = false
): void {
  const cs = Math.cos(extraRot)
  const sn = Math.sin(extraRot)
  const pu = (du: number, dv: number): [number, number] => [u + du * cs - dv * sn, v + du * sn + dv * cs]
  const [su, sv] = pu(0, 0)
  F.box(su, sv, dy - 0.12, w + 0.26, 0.14, 0.24, PAL.limestonePlinth, extraRot)
  if (lit) {
    F.glow(su, sv, dy + 0.02, w * 0.86, h * 0.86, 0.12, extraRot, addPt)
  } else {
    F.box(su, sv, dy + 0.02, w * 0.86, h * 0.86, 0.1, PAL.glassDark, extraRot)
  }
  // Верхняя арочная перемычка и вертикальные стойки по бокам
  F.box(su, sv, dy + h * 0.88, w + 0.22, 0.2, 0.2, PAL.limestonePlinth, extraRot)
  F.box(su, sv, dy + h * 1.06, w * 0.65, 0.16, 0.18, PAL.limestoneMid, extraRot)
  for (const sd of [-1, 1]) {
    const [ju, jv] = pu(sd * (w * 0.48), 0)
    F.box(ju, jv, dy, 0.14, h * 0.92, 0.18, PAL.timberDark, extraRot)
  }
}

/** Светлый полотняный навес галереи или лавки на деревянных/каменных опорах */
function drawCanopy(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  len: number,
  depth: number,
  postsH: number,
  slopeDrop: number,
  opts: { col?: string; trim?: string; pillars?: boolean; extraRot?: number; posts?: number } = {}
): void {
  const col = opts.col ?? PAL.canvas
  const trim = opts.trim ?? PAL.patina
  const extraRot = opts.extraRot ?? 0
  const cs = Math.cos(extraRot)
  const sn = Math.sin(extraRot)
  const P2L = (du: number, dv: number): [number, number] => [u + du * cs - dv * sn, v + du * sn + dv * cs]

  const nPosts = opts.posts ?? Math.max(2, Math.round(len / 4.2) + 1)
  for (let i = 0; i < nPosts; i++) {
    const lu = -len * 0.46 + (len * 0.92 * i) / Math.max(1, nPosts - 1)
    const [pu, pv] = P2L(lu, depth * 0.44)
    if (opts.pillars) {
      F.cyl(pu, pv, dy, 0.24, postsH, 8, PAL.limestone)
      F.box(pu, pv, dy + postsH - 0.16, 0.56, 0.18, 0.56, PAL.limestonePlinth, extraRot)
    } else {
      F.box(pu, pv, dy, 0.18, postsH, 0.18, PAL.timber, extraRot)
    }
  }
  const [bu, bv] = P2L(0, 0)
  const wx = F.X(bu, bv)
  const wz = F.Z(bu, bv)
  const ch = ctx.chunkAt(wx, wz)
  const toWorld = (du: number, dv: number, yOff: number): V3 => {
    const [lu, lv] = P2L(du, dv)
    return F.P(lu, lv, dy + postsH + yOff)
  }
  const hl = len * 0.52
  const hd = depth * 0.52
  const A = toWorld(-hl, -hd, slopeDrop)
  const B = toWorld(hl, -hd, slopeDrop)
  const C = toWorld(hl, hd, 0)
  const D = toWorld(-hl, hd, 0)
  ch.solid.quad(A, B, C, D, col, 1.02)
  ch.solid.quad(D, C, B, A, PAL.canvasShade, 0.94)

  // Декоративный фестон-кайма по переднему краю полотна
  const [fu, fv] = P2L(0, hd)
  F.box(fu, fv, dy + postsH - 0.24, len + 0.18, 0.26, 0.08, trim, extraRot)
}

/**
 * Характерная МЕДНАЯ ДВУХЗАСЛОНОЧНАЯ ДОРОЖНАЯ ЛАМПА Братства дорожных огней:
 * светящееся ядро между двумя наклонными/откидными медными заслонками-створками (НИ ОДНОГО КРЕСТА).
 */
function drawDoubleShutterLamp(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  rot: number,
  scale = 1.0,
  opts: {
    postH?: number
    plinth?: boolean
    addGlowPt?: boolean
    leftShutter?: number
    rightShutter?: number
  } = {}
): number {
  const F = makeFrame(ctx, x, y, z, rot)
  const s = scale
  const postH = opts.postH ?? 0
  let curY = 0

  if (postH > 0) {
    if (opts.plinth !== false) {
      F.box(0, 0, -0.2, 0.62 * s, 0.55 * s, 0.62 * s, PAL.limestonePlinth)
      curY = 0.35 * s
    }
    F.cyl(0, 0, curY, 0.13 * s, postH, 8, PAL.timberDark, 0.1 * s)
    F.cyl(0, 0, curY + postH * 0.72, 0.16 * s, 0.14 * s, 8, PAL.copperDark)
    curY += postH
  }

  // Медная чаша-основание фонаря
  F.cyl(0, 0, curY, 0.2 * s, 0.18 * s, 8, PAL.copperDark, 0.36 * s)
  const chamberY = curY + 0.18 * s
  const chamberH = 0.52 * s
  const chamberW = 0.32 * s

  // Светящееся ядро лампы
  F.glow(0, 0, chamberY, chamberW, chamberH, chamberW, 0, opts.addGlowPt !== false)

  // Четыре угловые медные стойки корпуса (без крестовин!)
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      F.box(su * chamberW * 0.52, sv * chamberW * 0.52, chamberY, 0.055 * s, chamberH, 0.055 * s, PAL.copperDark)
    }
  }

  // ДВЕ НАКЛОННЫЕ / РАСПАШНЫЕ МЕДНЫЕ ЗАСЛОНКИ-СТВОРКИ по бокам камеры
  const leftAng = Math.abs(opts.leftShutter ?? 0.48)
  const rightAng = Math.abs(opts.rightShutter ?? 0.62)
  for (const [sd, a] of [
    [-1, leftAng],
    [1, rightAng],
  ] as const) {
    const leafW = 0.36 * s
    const leafCenterU = sd * (chamberW * 0.52 + Math.cos(a) * leafW * 0.48)
    const leafCenterV = chamberW * 0.45 + Math.sin(a) * leafW * 0.48
    const inNormU = -sd * Math.sin(a) * 0.032 * s
    const inNormV = Math.cos(a) * 0.032 * s
    // Внешняя патинированная створка заслонки и внутренний медный отражатель
    F.box(leafCenterU, leafCenterV, chamberY - 0.02 * s, leafW, chamberH * 1.06, 0.045 * s, PAL.patina, sd * a)
    F.box(leafCenterU + inNormU, leafCenterV + inNormV, chamberY, leafW * 0.86, chamberH * 0.9, 0.02 * s, PAL.copperLight, sd * a)
  }

  // Медный колпак-навершие без креста
  const hoodY = chamberY + chamberH
  F.cyl(0, 0, hoodY, 0.38 * s, 0.24 * s, 8, PAL.patinaDark, 0.12 * s)
  F.cyl(0, 0, hoodY + 0.24 * s, 0.11 * s, 0.16 * s, 8, PAL.copperLight, 0.03 * s)
  return y + hoodY + 0.4 * s
}

/** Символические медные весы-коромысла (стойка, перекладина и две подвешенные чаши — не крест!) */
function drawCopperScales(F: Frame, u: number, v: number, dy: number, scale = 1.0): void {
  const s = scale
  // Известняковый постамент
  F.cyl(u, v, dy, 0.85 * s, 0.85 * s, 8, PAL.limestonePlinth, 0.72 * s)
  F.box(u, v, dy + 0.85 * s, 1.35 * s, 0.18 * s, 1.35 * s, PAL.limestone)
  const base = dy + 1.03 * s

  // Центральная медная колонна и коромысло у самого верха
  const colH = 2.3 * s
  F.cyl(u, v, base, 0.14 * s, colH, 8, PAL.copperDark, 0.09 * s)
  F.cyl(u, v, base + colH, 0.15 * s, 0.22 * s, 8, PAL.gold, 0.06 * s)
  const beamY = base + colH - 0.12 * s
  const span = 2.0 * s
  F.box(u, v, beamY, span, 0.1 * s, 0.1 * s, PAL.copperLight, 0.04)

  // Подвесы и две широкие медные чаши весов по концам коромысла
  for (const sd of [-1, 1]) {
    const pu = u + sd * (span * 0.46)
    const tipY = beamY + sd * 0.04 * s
    const panY = tipY - 1.15 * s
    F.box(pu, v, panY, 0.045 * s, 1.15 * s, 0.045 * s, PAL.copperDark)
    F.cyl(pu, v, panY - 0.12 * s, 0.42 * s, 0.12 * s, 10, PAL.gold, 0.56 * s)
    F.cyl(pu, v, panY - 0.18 * s, 0.26 * s, 0.07 * s, 10, PAL.copperDark, 0.42 * s)
  }
}

/** Длинный поверочный стол Двора сверки с расколотыми корешками и ведомостями */
function drawVerificationTable(F: Frame, u: number, v: number, dy: number, len: number, wid: number): void {
  const legH = 0.78
  for (const su of [-len * 0.4, 0, len * 0.4]) {
    for (const sv of [-wid * 0.36, wid * 0.36]) {
      F.box(u + su, v + sv, dy, 0.14, legH, 0.14, PAL.timberDark)
    }
  }
  F.box(u, v, dy + legH, len, 0.12, wid, PAL.timber)
  // Расколотые бирки-корешки и листы ведомостей на столе
  for (let k = -2; k <= 2; k++) {
    const ku = u + k * (len * 0.18)
    F.box(ku, v + (k % 2 ? 0.15 : -0.15), dy + legH + 0.12, 0.46, 0.04, 0.34, PAL.limestoneWarm, k * 0.18)
    if (k % 2 === 0) {
      F.box(ku + 0.32, v - 0.12, dy + legH + 0.12, 0.32, 0.08, 0.12, PAL.timberLight, 0.25)
    }
  }
  F.cyl(u, v, dy + legH + 0.12, 0.18, 0.32, 8, PAL.copper, 0.14)
}

/** Вертикальный зелёно-золотой штандарт (без креста: односторонняя верхняя планка в +u) */
function drawNoksStandard(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  rot: number,
  height = 5.2,
  clothCol: string = PAL.patina,
  trimCol: string = PAL.gold
): void {
  const ch = ctx.chunkAt(x, z)
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  ch.solid.cyl(x, y - 0.1, z, 0.26, 0.42, 8, PAL.limestonePlinth)
  ch.solid.cyl(x, y + 0.32, z, 0.07, height, 6, PAL.timberDark)
  ch.solid.cyl(x, y + 0.32 + height, z, 0.14, 0.26, 8, PAL.copperLight, 0.04)

  const bw = 0.95
  const bh = height * 0.56
  const bx = x + c * (bw * 0.52)
  const bz = z + s * (bw * 0.52)
  const topY = y + height + 0.12
  ch.solid.box(bx, topY, bz, bw + 0.12, 0.08, 0.08, PAL.copperDark, rot)
  ch.solid.box(bx, topY - bh, bz, bw, bh, 0.05, clothCol, rot)
  ch.solid.box(bx, topY - bh * 0.88, bz, bw * 0.32, bh * 0.78, 0.07, trimCol, rot)
}

/** Тюки сукна и мешки с зерном и светлыми бирками (для складов, обозов и лавок) */
function drawCargoProps(F: Frame, u: number, v: number, dy: number, variant = 0): void {
  const clothCols = [PAL.clothBlue, PAL.clothRed, PAL.patina] as const
  const cCol = clothCols[variant % clothCols.length]
  // Сложенные тюки сукна с перевязкой
  F.box(u - 0.55, v, dy, 1.05, 0.62, 0.78, cCol, 0.15)
  F.box(u - 0.55, v, dy + 0.62, 0.95, 0.52, 0.7, clothCols[(variant + 1) % clothCols.length], -0.1)
  F.box(u - 0.55, v, dy + 0.26, 1.08, 0.08, 0.82, PAL.burlap, 0.15)

  // Мешки с зерном и белыми бирками
  for (let i = 0; i < 2; i++) {
    const su = u + 0.55 + i * 0.62
    const sv = v + (i === 0 ? -0.18 : 0.24)
    F.cyl(su, sv, dy, 0.3, 0.72, 8, PAL.burlap, 0.22)
    F.cyl(su, sv, dy + 0.72, 0.14, 0.14, 6, PAL.timberLight, 0.2)
    // Светлая бирка с пометкой веса на мешке
    F.box(su, sv + 0.28, dy + 0.32, 0.22, 0.26, 0.04, PAL.limestoneWarm, 0.15 * (i + 1))
  }
}

/** Наклонная деревянная балка (стрела крана / раскос) между двумя мировыми точками */
function drawTiltedTimber(bk: BucketLike, a: V3, b: V3, rA: number, rB: number, col: string): void {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const dz = b[2] - a[2]
  const len = Math.hypot(dx, dy, dz)
  if (len < 0.02) return
  const ux = dx / len
  const uy = dy / len
  const uz = dz / len

  let rx = 0
  let ry = 1
  let rz = 0
  if (Math.abs(uy) > 0.9) {
    rx = 1
    ry = 0
    rz = 0
  }
  let px = uy * rz - uz * ry
  let py = uz * rx - ux * rz
  let pz = ux * ry - uy * rx
  const pl = Math.hypot(px, py, pz) || 1
  px /= pl
  py /= pl
  pz /= pl
  const qx = uy * pz - uz * py
  const qy = uz * px - ux * pz
  const qz = ux * py - uy * px

  const pt = (o: V3, r: number, ang: number): V3 => [
    o[0] + px * Math.cos(ang) * r + qx * Math.sin(ang) * r,
    o[1] + py * Math.cos(ang) * r + qy * Math.sin(ang) * r,
    o[2] + pz * Math.cos(ang) * r + qz * Math.sin(ang) * r,
  ]
  const sides = 6
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2
    const a1 = ((i + 1) / sides) * Math.PI * 2
    const A0 = pt(a, rA, a0)
    const A1 = pt(a, rA, a1)
    const B0 = pt(b, rB, a0)
    const B1 = pt(b, rB, a1)
    bk.quad(A0, A1, B1, B0, col, 0.96)
    bk.tri(a, A1, A0, col, 0.88)
    bk.tri(b, B0, B1, col, 1.04)
  }
}

/** 1. Палата Двора сверки: известняковый цоколь, зелёно-медные скаты и щипцы, галереи с навесами, площадка споров и весы */
function buildReconciliationHall(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = Math.max(28, m.L)
  const W = Math.max(18, m.W)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.72, 7.6)

  // Вымостка открытой площадки споров впереди (+v)
  B.box(0, W * 0.18, -0.04, L * 0.86, 0.1, W * 0.46, PAL.limestoneWarm)

  // Главный корпус канцелярии (-v)
  const hallV = -W * 0.19
  const hallL = L * 0.72
  const hallW = W * 0.44
  const h1 = 4.2
  const h2 = 3.2
  B.box(0, hallV, 0, hallL, h1, hallW, PAL.limestone)
  B.box(0, hallV, h1, hallL + 0.35, 0.28, hallW + 0.35, PAL.limestonePlinth)
  B.box(0, hallV, h1 + 0.28, hallL * 0.96, h2, hallW * 0.94, PAL.limestoneWarm)

  // Пилястры и тёплые арочные окна по фасадам
  const bays = ctx.mobile ? 4 : 6
  for (let i = 0; i < bays; i++) {
    const bu = -hallL * 0.4 + (hallL * 0.8 * i) / Math.max(1, bays - 1)
    B.box(bu, hallV + hallW * 0.5 + 0.08, 0, 0.34, h1 + h2 + 0.25, 0.24, PAL.limestonePlinth)
    if (i < bays - 1) {
      const wu = bu + (hallL * 0.8) / Math.max(1, bays - 1) * 0.5
      drawArchedWindow(B, wu, hallV + hallW * 0.5 + 0.02, 1.35, 0.95, 1.75, 0, true, i === 2)
      drawArchedWindow(B, wu, hallV + hallW * 0.47 + 0.02, h1 + 0.95, 0.85, 1.45, 0, true, false)
      drawArchedWindow(B, wu, hallV - hallW * 0.47 - 0.02, h1 + 0.95, 0.85, 1.45, 0, i % 2 === 0, false)
    }
  }

  // Патинированная зелёно-медная крыша со щипцами и центральным поперечным фронтоном
  const roofBase = h1 + h2 + 0.28
  const mainRise = 3.4
  drawGableRoof(ctx, B, 0, hallV, roofBase, hallL * 0.96, hallW * 0.94, mainRise, PAL.patina, PAL.limestone)
  drawGableRoof(ctx, B, 0, hallV + 0.4, roofBase, hallL * 0.28, hallW * 1.02, mainRise * 0.92, PAL.patinaLight, PAL.limestoneWarm, {
    alongV: true,
    eave: 0.35,
  })

  // Медный фонарь-башенка на коньке (без креста!)
  const cupBase = roofBase + mainRise - 0.2
  B.cyl(0, hallV, cupBase, 1.45, 1.15, 8, PAL.limestone)
  B.glowCyl(0, hallV, cupBase + 1.15, 0.95, 1.1, 8, true)
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    B.box(Math.cos(a) * 1.08, hallV + Math.sin(a) * 1.08, cupBase + 1.15, 0.16, 1.15, 0.16, PAL.copperDark, a)
  }
  const cupTop = drawPatinaDome(ctx, B.X(0, hallV), deckY + cupBase + 2.25, B.Z(0, hallV), 1.35, 1.1, PAL.patinaLight, PAL.patinaBright)

  // Длинные открытые галереи со светлыми полотняными навесами (#f0ebdc) с обеих сторон и вдоль фасада
  for (const sd of [-1, 1]) {
    const gu = sd * (hallL * 0.5 + L * 0.095)
    B.box(gu, hallV * 0.35, 0, L * 0.19, 0.14, W * 0.66, PAL.limestoneMid)
    drawCanopy(ctx, B, gu, hallV * 0.35, 0, W * 0.66, L * 0.19, 3.25, 0.75, {
      col: PAL.canvas,
      trim: PAL.patina,
      pillars: true,
      extraRot: sd > 0 ? -Math.PI / 2 : Math.PI / 2,
      posts: 4,
    })
  }
  drawCanopy(ctx, B, 0, hallV + hallW * 0.5 + 1.65, 0, hallL * 0.84, 3.1, 3.35, 0.85, {
    col: PAL.canvas,
    trim: PAL.patinaLight,
    pillars: true,
    posts: 5,
  })

  // Открытая площадка споров впереди (+v): два длинных поверочных стола и символические медные весы-коромысла
  drawVerificationTable(B, -L * 0.18, W * 0.21, 0, 5.2, 1.25)
  drawVerificationTable(B, L * 0.18, W * 0.21, 0, 5.2, 1.25)
  drawCopperScales(B, 0, W * 0.23, 0, 1.15)

  // Медные двухзаслоночные фонари у входа и по краям открытой площадки
  for (const [lu, lv] of [
    [-4.4, W * 0.41],
    [4.4, W * 0.41],
    [-L * 0.37, W * 0.36],
    [L * 0.37, W * 0.36],
  ] as const) {
    drawDoubleShutterLamp(ctx, B.X(lu, lv), deckY, B.Z(lu, lv), m.rot, 1.05, { postH: 2.35, plinth: true, addGlowPt: true })
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 1.0, m.i + 1)
  return Math.max(cupTop, deckY + roofBase + mainRise + 1.2)
}

/** 2. Великий приют дорожных огней: павильон с медно-зелёной ротондой (БЕЗ крестов), башня-маяк с большой двухзаслоночной лампой и фонари двора */
function buildGrandHospice(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = Math.max(30, m.L)
  const W = Math.max(18, m.W)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.72, 7.2)

  // Два боковых крыла-приюта (ночлег и больничный приют — как две створки лампы!)
  const wingV = -W * 0.16
  const wingL = L * 0.88
  const wingW = W * 0.38
  const wingH = 4.5
  B.box(0, wingV, 0, wingL, wingH, wingW, PAL.limestoneMid)
  drawGableRoof(ctx, B, 0, wingV, wingH, wingL, wingW, 2.35, PAL.patinaDark, PAL.limestone)
  for (const sd of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const wu = sd * (L * 0.25 + k * 3.1)
      drawArchedWindow(B, wu, wingV + wingW * 0.5 + 0.02, 1.45, 0.9, 1.75, 0, true, false)
    }
    // Полотняные навесы крыльев и скамьи для путников
    drawCanopy(ctx, B, sd * (L * 0.28), wingV + wingW * 0.5 + 1.4, 0, L * 0.26, 2.5, 2.95, 0.65, {
      col: PAL.canvas,
      trim: PAL.patina,
      posts: 3,
    })
    B.box(sd * (L * 0.28), wingV + wingW * 0.5 + 1.15, 0, 2.6, 0.45, 0.55, PAL.timberLight)
  }
  // Тёплый очаг-труба приюта
  B.box(-L * 0.34, wingV - wingW * 0.32, wingH, 0.85, 3.6, 0.85, PAL.limestonePlinth)
  ctx.smokeSrc.push([B.X(-L * 0.34, wingV - wingW * 0.32), deckY + wingH + 3.8, B.Z(-L * 0.34, wingV - wingW * 0.32)])

  // Центральная известняковая ротонда и патинированная зелёно-медная купольная крыша (СТРОГО БЕЗ КРЕСТОВ!)
  const rotR = Math.min(L * 0.22, W * 0.34, 7.2)
  const rotH = 6.6
  B.cyl(0, wingV + 0.4, 0, rotR + 0.45, 0.55, 12, PAL.limestonePlinth)
  B.cyl(0, wingV + 0.4, 0.55, rotR, rotH, 12, PAL.limestone)
  B.cyl(0, wingV + 0.4, 0.55 + rotH, rotR + 0.38, 0.42, 12, PAL.limestonePlinth)

  // Высокие светящиеся окна ротонды
  const nWin = ctx.mobile ? 6 : 8
  for (let k = 0; k < nWin; k++) {
    const a = (k / nWin) * Math.PI * 2
    const wx = Math.cos(a) * (rotR + 0.02)
    const wz = wingV + 0.4 + Math.sin(a) * (rotR + 0.02)
    B.glow(wx, wz, 2.0, 0.14, 2.8, 0.72, a, k % 2 === 0)
  }
  // Главная входная арка ротонды на передний двор
  B.box(0, wingV + 0.4 + rotR, 0, 3.4, 3.8, 1.3, PAL.limestoneMid)
  B.glow(0, wingV + 0.4 + rotR + 0.66, 0.35, 1.65, 2.85, 0.14, 0, true)

  const domeTop = drawPatinaDome(ctx, B.X(0, wingV + 0.4), deckY + 0.97 + rotH, B.Z(0, wingV + 0.4), rotR + 0.15, 0.85, PAL.patina, PAL.patinaBright)

  // ВЫСОКАЯ КАМЕННАЯ БАШНЯ-МАЯК ПЕРЕДНЕГО ДВОРА (+v, смещена чуть вбок или перед входом, чтобы проход оставался свободным)
  const twU = L * 0.16
  const twV = W * 0.26
  const twBaseW = 4.2
  const twH1 = 7.4
  const twH2 = 6.6
  B.box(twU, twV, 0, twBaseW + 0.7, 1.1, twBaseW + 0.7, PAL.limestonePlinth)
  B.box(twU, twV, 1.1, twBaseW, twH1, twBaseW, PAL.limestone)
  // Угловые каменные пилястры башни
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      B.box(twU + su * (twBaseW * 0.48), twV + sv * (twBaseW * 0.48), 1.1, 0.55, twH1, 0.55, PAL.limestonePlinth)
    }
  }
  const midY = 1.1 + twH1
  B.box(twU, twV, midY, twBaseW + 0.45, 0.42, twBaseW + 0.45, PAL.limestonePlinth)
  B.cyl(twU, twV, midY + 0.42, twBaseW * 0.45, twH2, 8, PAL.limestoneWarm, twBaseW * 0.38)
  for (const dy of [3.2, 6.0, midY + 2.5, midY + 5.0]) {
    B.glow(twU, twV + (dy < midY ? twBaseW * 0.5 + 0.03 : twBaseW * 0.41), dy, 0.46, 1.15, 0.12)
  }

  // Смотровая площадка и БОЛЬШАЯ МЕДНАЯ ДВУХЗАСЛОНОЧНАЯ ЛАМПА НАВЕРХУ БАШНИ-МАЯКА
  const platY = midY + 0.42 + twH2
  B.cyl(twU, twV, platY, twBaseW * 0.56, 0.48, 8, PAL.limestonePlinth)
  const lampTop = drawDoubleShutterLamp(
    ctx,
    B.X(twU, twV),
    deckY + platY + 0.48,
    B.Z(twU, twV),
    m.rot,
    2.7,
    { postH: 0.45, plinth: false, addGlowPt: true, leftShutter: -0.52, rightShutter: 0.64 }
  )

  // Малые дорожные двухзаслоночные фонари по краям приютного двора для странников
  for (const [lu, lv] of [
    [-L * 0.36, W * 0.34],
    [-L * 0.14, W * 0.36],
    [L * 0.36, W * 0.34],
    [-4.2, W * 0.42],
    [4.2, W * 0.42],
  ] as const) {
    drawDoubleShutterLamp(ctx, B.X(lu, lv), deckY, B.Z(lu, lv), m.rot, 0.95, { postH: 2.1, plinth: true, addGlowPt: true })
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 1.0, m.i + 1)
  return Math.max(domeTop, lampTop)
}

/** 3. Библиотека и книгохранилище марок: высокий известняковый стилобат, 2-ярусный корпус, ритмичные арочные окна, портик и фонарь на коньке */
function buildMarkLibrary(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = Math.max(26, m.L)
  const W = Math.max(18, m.W)
  // Высокий известняковый стилобат (~1.75 м над рельефом)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 1.75, 8.2)

  // Дополнительная верхняя ступень стилобата
  B.box(0, -W * 0.03, 0, L * 0.88, 0.42, W * 0.78, PAL.limestone)
  const base = 0.42

  // Длинный двухъярусный корпус книгохранилища
  const bodyL = L * 0.82
  const bodyW = W * 0.6
  const bodyV = -W * 0.04
  const h1 = 4.6
  const h2 = 4.2
  B.box(0, bodyV, base, bodyL, h1, bodyW, PAL.limestoneMid)
  B.box(0, bodyV, base + h1, bodyL + 0.45, 0.35, bodyW + 0.45, PAL.limestonePlinth)
  B.box(0, bodyV, base + h1 + 0.35, bodyL * 0.96, h2, bodyW * 0.94, PAL.limestone)
  B.box(0, bodyV, base + h1 + 0.35 + h2, bodyL + 0.35, 0.32, bodyW + 0.35, PAL.limestonePlinth)

  // Ритмичные пилястры и арочные окна по всем четырём сторонам
  const uBays = ctx.mobile ? 5 : 7
  for (let i = 0; i < uBays; i++) {
    const u = -bodyL * 0.42 + (bodyL * 0.84 * i) / Math.max(1, uBays - 1)
    for (const sd of [-1, 1]) {
      B.box(u, bodyV + sd * (bodyW * 0.5 + 0.05), base, 0.36, h1 + h2 + 0.35, 0.24, PAL.limestonePlinth)
      if (i < uBays - 1 && (sd < 0 || Math.abs(u) > 3.2)) {
        const wu = u + (bodyL * 0.84) / Math.max(1, uBays - 1) * 0.5
        drawArchedWindow(B, wu, bodyV + sd * (bodyW * 0.5 + 0.02), base + 1.35, 0.9, 2.05, 0, true, sd > 0 && i === 1)
        drawArchedWindow(B, wu, bodyV + sd * (bodyW * 0.47 + 0.02), base + h1 + 1.1, 0.9, 1.9, 0, true, false)
      }
    }
  }
  const vBays = ctx.mobile ? 3 : 4
  for (let i = 0; i < vBays; i++) {
    const v = bodyV - bodyW * 0.36 + (bodyW * 0.72 * i) / Math.max(1, vBays - 1)
    for (const sd of [-1, 1]) {
      drawArchedWindow(B, sd * (bodyL * 0.5 + 0.02), v, base + 1.35, 0.85, 1.9, Math.PI / 2, i % 2 === 0, false)
      drawArchedWindow(B, sd * (bodyL * 0.48 + 0.02), v, base + h1 + 1.1, 0.85, 1.8, Math.PI / 2, true, false)
    }
  }

  // Входной портик (+v): 6 известняковых колонн, антаблемент и медный треугольный фронтон
  const portW = Math.min(11.5, bodyL * 0.38)
  const portD = 3.4
  const portV = bodyV + bodyW * 0.5 + portD * 0.5
  B.box(0, portV, base - 0.1, portW + 0.8, 0.25, portD + 0.6, PAL.limestonePlinth)
  for (let i = 0; i < 6; i++) {
    const cu = -portW * 0.44 + (portW * 0.88 * i) / 5
    B.cyl(cu, portV + portD * 0.42, base + 0.15, 0.34, h1 + 0.5, 10, PAL.limestoneWarm)
  }
  B.box(0, portV, base + h1 + 0.65, portW + 0.6, 0.65, portD + 0.5, PAL.limestonePlinth)
  drawGableRoof(ctx, B, 0, portV, base + h1 + 1.3, portW + 0.4, portD + 0.4, 2.2, PAL.patinaLight, PAL.limestoneWarm, {
    alongV: true,
    eave: 0.32,
  })
  B.box(0, bodyV + bodyW * 0.5 + 0.06, base, 2.6, 3.6, 0.2, PAL.timber)
  B.glow(0, bodyV + bodyW * 0.5 + 0.14, base + 3.65, 1.6, 0.55, 0.1, 0, true)

  // Вальмовая зелёно-медная крыша и большой МЕДНЫЙ ФОНАРЬ-НАДСТРОЙКА НА КОНЬКЕ
  const roofBase = base + h1 + h2 + 0.67
  const roofRise = 3.6
  drawHippedRoof(ctx, B, 0, bodyV, roofBase, bodyL * 0.96, bodyW * 0.94, roofRise, PAL.patina)

  const lanBase = roofBase + roofRise - 0.2
  const lanL = Math.min(8.5, bodyL * 0.28)
  const lanW = Math.min(5.2, bodyW * 0.34)
  const lanH = 2.45
  B.box(0, bodyV, lanBase, lanL + 0.5, 0.55, lanW + 0.5, PAL.limestonePlinth)
  B.box(0, bodyV, lanBase + 0.55, lanL, lanH, lanW, PAL.copperDark)
  for (const sd of [-1, 1]) {
    B.glow(0, bodyV + sd * (lanW * 0.5 + 0.03), lanBase + 0.85, lanL * 0.78, lanH * 0.68, 0.1, 0, sd > 0)
    B.glow(sd * (lanL * 0.5 + 0.03), bodyV, lanBase + 0.85, 0.1, lanH * 0.68, lanW * 0.72, 0, false)
  }
  drawHippedRoof(ctx, B, 0, bodyV, lanBase + 0.55 + lanH, lanL + 0.6, lanW + 0.6, 1.85, PAL.patinaBright, PAL.copper)
  B.cyl(0, bodyV, lanBase + 0.55 + lanH + 1.85, 0.24, 1.1, 8, PAL.copperLight, 0.05)

  // Пара дорожных ламп Братства по бокам парадного входа
  for (const sd of [-1, 1]) {
    const lu = sd * (portW * 0.56)
    const lv = W * 0.42
    drawDoubleShutterLamp(ctx, B.X(lu, lv), deckY, B.Z(lu, lv), m.rot, 1.0, { postH: 2.2, plinth: true, addGlowPt: true })
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 1.0, m.i + 1)
  return deckY + lanBase + 0.55 + lanH + 3.1
}

/** 4. Казармы Верендорфской когорты: каменное каре с башенками под зелёно-медными колпаками, арсеналы, конюшенный навес и плац */
function buildCohortBarracks(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = Math.max(36, m.L)
  const W = Math.max(28, m.W)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.65, 8.2)

  // Гравийный плац внутри каре
  B.box(0, 0.04, -0.04, L * 0.86, 0.08, W * 0.84, PAL.limestoneMid)

  // Каменное каре стен с воротами (+v) и башенками под зелёными медными колпаками
  const wallH = 4.6
  const gateGap = 7.4
  const fSeg = (L * 0.92 - gateGap) * 0.5
  B.box(0, -W * 0.45, 0, L * 0.92, wallH, 1.4, PAL.wallStone)
  for (const sd of [-1, 1]) {
    B.box(sd * L * 0.45, 0, 0, 1.4, wallH, W * 0.9, PAL.wallStone)
    B.box(sd * (gateGap * 0.5 + fSeg * 0.5), W * 0.45, 0, fSeg, wallH, 1.4, PAL.wallStone)
  }
  // Надвратная арка
  B.box(0, W * 0.45, wallH * 0.62, gateGap + 1.2, wallH * 0.42, 1.8, PAL.limestonePlinth)

  // 4 угловые и 2 привратные башенки с зелёными медными колпаками (БЕЗ крестов!)
  const turrets: { u: number; v: number; r: number; h: number }[] = [
    { u: -L * 0.45, v: -W * 0.45, r: 2.75, h: 7.4 },
    { u: L * 0.45, v: -W * 0.45, r: 2.75, h: 7.4 },
    { u: -L * 0.45, v: W * 0.45, r: 2.65, h: 6.8 },
    { u: L * 0.45, v: W * 0.45, r: 2.65, h: 6.8 },
    { u: -gateGap * 0.5 - 1.15, v: W * 0.45, r: 2.05, h: 7.6 },
    { u: gateGap * 0.5 + 1.15, v: W * 0.45, r: 2.05, h: 7.6 },
  ]
  let maxTop = deckY + 12
  for (const t of turrets) {
    B.cyl(t.u, t.v, 0, t.r, t.h, 8, PAL.limestoneMid)
    B.cyl(t.u, t.v, t.h, t.r + 0.35, 0.36, 8, PAL.limestonePlinth)
    const coneH = t.r * 1.95
    B.cyl(t.u, t.v, t.h + 0.36, t.r + 0.42, coneH, 8, PAL.patina, 0.04)
    B.cyl(t.u, t.v, t.h + 0.36 + coneH, 0.14, 0.7, 6, PAL.copperLight, 0.03)
    B.glow(t.u, t.v + t.r * 0.96, t.h * 0.55, 0.42, 0.95, 0.14)
    maxTop = Math.max(maxTop, deckY + t.h + 0.36 + coneH + 0.8)
  }

  // Длинные арсеналы и казармы вдоль задней (-v) и левой (-u) сторон двора
  const rearL = L * 0.66
  const rearW = W * 0.25
  const rearV = -W * 0.26
  B.box(-L * 0.05, rearV, 0, rearL, 5.0, rearW, PAL.limestone)
  drawGableRoof(ctx, B, -L * 0.05, rearV, 5.0, rearL, rearW, 2.4, PAL.patinaLight, PAL.limestoneMid)
  for (let k = -3; k <= 3; k++) {
    B.glow(-L * 0.05 + k * (rearL * 0.13), rearV + rearW * 0.5 + 0.03, 1.9, 0.72, 1.35, 0.1)
  }
  B.box(-L * 0.32, rearV - rearW * 0.25, 5.0, 0.85, 3.4, 0.85, PAL.limestonePlinth)
  ctx.smokeSrc.push([B.X(-L * 0.32, rearV - rearW * 0.25), deckY + 8.5, B.Z(-L * 0.32, rearV - rearW * 0.25)])

  // Левое крыло арсенала (-u)
  const armU = -L * 0.32
  const armL = L * 0.17
  const armW = W * 0.42
  B.box(armU, W * 0.08, 0, armL, 4.0, armW, PAL.limestoneMid)
  drawGableRoof(ctx, B, armU, W * 0.08, 4.0, armL, armW, 1.9, PAL.patinaDark, PAL.limestone, { alongV: true })
  for (let j = -1; j <= 1; j++) {
    B.box(armU + armL * 0.5 + 0.06, W * 0.08 + j * (armW * 0.28), 0, 0.14, 2.5, 1.8, PAL.timber)
  }

  // Конюшенно-почтовый навес обозов для сменной лошади (+u, скат внутрь к плацу -u)
  const stU = L * 0.29
  const stV = W * 0.04
  const stL = L * 0.22
  const stW = W * 0.5
  drawCanopy(ctx, B, stU, stV, 0, stW, stL, 3.2, 0.75, {
    col: PAL.patinaLight,
    trim: PAL.timber,
    pillars: false,
    extraRot: Math.PI / 2,
    posts: 4,
  })
  // Кормушки, коновязь и обозная повозка с холщовым верхом и стоячими колёсами
  B.box(stU + stL * 0.25, stV, 0, 1.1, 0.65, stW * 0.74, PAL.timberLight)
  B.box(stU + stL * 0.25, stV, 0.65, 0.85, 0.28, stW * 0.68, PAL.hay)
  const bkBarracks = ctx.chunkAt(B.X(stU, stV), B.Z(stU, stV)).solid
  for (const wv of [-W * 0.08, W * 0.16]) {
    B.box(stU - 1.4, wv, 0.48, 2.8, 0.75, 1.45, PAL.timber)
    B.box(stU - 1.4, wv, 1.23, 2.5, 1.05, 1.35, PAL.canvas)
    for (const wx of [-0.9, 0.9]) {
      for (const wz of [-0.76, 0.76]) {
        const axA = B.P(stU - 1.4 + wx, wv + wz - 0.07, 0.44)
        const axB = B.P(stU - 1.4 + wx, wv + wz + 0.07, 0.44)
        drawTiltedTimber(bkBarracks, axA, axB, 0.44, 0.44, PAL.timberDark)
      }
    }
  }

  // Тренировочный плац: мишени/стойки, зелёно-золотые штандарты (БЕЗ крестов!) и факелы/фонари
  for (let t = -1; t <= 1; t++) {
    const tu = t * 2.4
    B.cyl(tu, W * 0.06, 0, 0.12, 1.7, 6, PAL.timber)
    B.box(tu, W * 0.06, 0.9, 0.95, 0.95, 0.16, PAL.limestoneWarm)
    B.box(tu, W * 0.06 + 0.1, 1.15, 0.42, 0.42, 0.06, PAL.patina)
  }
  for (const [su, sv] of [
    [-L * 0.14, W * 0.26],
    [L * 0.14, W * 0.26],
    [-L * 0.14, -W * 0.08],
    [L * 0.14, -W * 0.08],
  ] as const) {
    drawNoksStandard(ctx, B.X(su, sv), deckY, B.Z(su, sv), m.rot, 5.0, PAL.patina, PAL.gold)
  }
  for (const [fu, fv] of [
    [-gateGap * 0.5 - 2.4, W * 0.39],
    [gateGap * 0.5 + 2.4, W * 0.39],
    [-L * 0.22, W * 0.24],
    [L * 0.16, W * 0.24],
  ] as const) {
    drawDoubleShutterLamp(ctx, B.X(fu, fv), deckY, B.Z(fu, fv), m.rot, 1.0, { postH: 2.15, plinth: true, addGlowPt: true })
  }

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 1.0, m.i + 1)
  return maxTop
}

/** 5. Лоцманские склады Ливенов: длинные пакгаузы на каменных арках, деревянный кран-лебёдка, тюки сукна, мешки с бирками и речной фонарь */
function buildLivenWarehouses(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = Math.max(22, m.L)
  const W = Math.max(10, m.W)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.55, 5.4)

  // Длинные пакгаузы на каменных арках (сдвинуты к -v, чтобы на пристани +v работала кран-лебёдка)
  const whV = -W * 0.14
  const whL = L * 0.88
  const whW = W * 0.54
  const archH = 2.85
  const upperH = 2.45

  // Каменная аркада нижнего яруса (ряд столбов + прогоны арок + тёмные складские ворота в глубине)
  const bays = ctx.mobile ? 4 : 6
  const bayStep = whL / bays
  B.box(0, whV - whW * 0.22, 0, whL * 0.96, archH, whW * 0.56, PAL.limestoneMid)
  for (let i = 0; i <= bays; i++) {
    const pu = -whL * 0.48 + (whL * 0.96 * i) / bays
    B.box(pu, whV + whW * 0.44, 0, 0.68, archH, 0.72, PAL.limestonePlinth)
    if (i < bays) {
      const midU = pu + bayStep * 0.48
      B.box(midU, whV + whW * 0.44, archH - 0.55, bayStep, 0.55, 0.72, PAL.limestone)
      B.box(midU, whV + whW * 0.08, 0, bayStep * 0.58, archH * 0.82, 0.16, PAL.timber)
      if (i % 2 === 1) B.glow(midU, whV + whW * 0.18, 1.9, 0.42, 0.42, 0.12, 0, i === 1)
    }
  }

  // Верхний складской ярус и патинированная зелёно-медная кровля с погрузочными люкарнами
  B.box(0, whV, archH, whL, upperH, whW, PAL.limestoneWarm)
  for (let i = 0; i < bays; i++) {
    const bu = -whL * 0.4 + (whL * 0.8 * i) / Math.max(1, bays - 1)
    B.box(bu, whV + whW * 0.5 + 0.04, archH, 0.18, upperH, 0.12, PAL.timber)
    B.box(bu + 1.1, whV + whW * 0.5 + 0.04, archH + 0.5, 1.15, 1.45, 0.12, PAL.timberDark)
  }
  const roofY = archH + upperH
  const roofRise = 2.4
  drawGableRoof(ctx, B, 0, whV, roofY, whL, whW, roofRise, PAL.patina, PAL.limestone)
  // Выступающая балка-подъёмник люкарны в центре
  B.box(0, whV + whW * 0.5 + 0.55, roofY + 0.85, 0.24, 0.24, 1.4, PAL.timberDark)

  // ДЕРЕВЯННЫЙ КРАН-ЛЕБЁДКА НА ПРИСТАНИ (+v)
  const crU = L * 0.24
  const crV = W * 0.3
  B.box(crU, crV, 0, 1.5, 0.55, 1.5, PAL.limestonePlinth)
  B.cyl(crU, crV, 0.55, 0.26, 4.4, 8, PAL.timberDark)
  const mastTop = B.P(crU, crV, 4.8)
  const jibTip = B.P(crU + 2.8, crV + 2.1, 6.2)
  const bkSolid = ctx.chunkAt(mastTop[0], mastTop[2]).solid
  // Горизонтальный барабан лебёдки и колесо
  drawTiltedTimber(bkSolid, B.P(crU - 0.9, crV, 1.55), B.P(crU - 0.15, crV, 1.55), 0.28, 0.28, PAL.timberLight)
  drawTiltedTimber(bkSolid, B.P(crU - 0.96, crV, 1.55), B.P(crU - 0.86, crV, 1.55), 0.72, 0.72, PAL.timber)
  // Наклонная стрела крана и подвешенный груз
  drawTiltedTimber(bkSolid, mastTop, jibTip, 0.18, 0.13, PAL.timber)
  drawTiltedTimber(bkSolid, B.P(crU, crV, 2.2), B.P(crU + 1.9, crV + 1.4, 5.5), 0.12, 0.1, PAL.timberLight)
  B.box(crU + 2.8, crV + 2.1, 1.65, 0.05, 4.55, 0.05, PAL.burlap)
  B.box(crU + 2.8, crV + 2.1, 0.9, 0.95, 0.75, 0.95, PAL.timberLight, 0.3)

  // Тюки сукна, мешки с бирками, причальные кнехты и весы зерна вдоль пристани
  drawCargoProps(B, -L * 0.28, W * 0.28, 0, 0)
  drawCargoProps(B, -L * 0.06, W * 0.3, 0, 1)
  drawCopperScales(B, L * 0.06, W * 0.28, 0, 0.78)
  for (const bu of [-L * 0.4, -L * 0.18, L * 0.38]) {
    B.cyl(bu, W * 0.42, 0, 0.24, 0.72, 8, PAL.timberDark)
    B.cyl(bu, W * 0.42, 0.72, 0.28, 0.1, 8, PAL.iron)
  }

  // РЕЧНОЙ ДВУХЗАСЛОНОЧНЫЙ СИГНАЛЬНЫЙ ФОНАРЬ НА ПРИСТАНИ (-u, +v)
  const sigTop = drawDoubleShutterLamp(
    ctx,
    B.X(-L * 0.42, W * 0.36),
    deckY,
    B.Z(-L * 0.42, W * 0.36),
    m.rot,
    1.55,
    { postH: 4.1, plinth: true, addGlowPt: true, leftShutter: -0.5, rightShutter: 0.58 }
  )

  ctx.fillLine([[B.X(-L / 2, 0), B.Z(-L / 2, 0)], [B.X(L / 2, 0), B.Z(L / 2, 0)]], W + 1.0, m.i + 1)
  return Math.max(deckY + roofY + roofRise + 0.6, sigTop)
}

/** Почтовая повозка с холщовым верхом и стоячими колёсами (без крестовин) */
function drawCoveredWagon(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  scale = 1.0,
  extraRot = 0
): void {
  const s = scale
  const cs = Math.cos(extraRot)
  const sn = Math.sin(extraRot)
  const P2 = (du: number, dv: number): [number, number] => [u + du * cs - dv * sn, v + du * sn + dv * cs]
  const [bu, bv] = P2(0, 0)
  F.box(bu, bv, dy + 0.45 * s, 2.7 * s, 0.72 * s, 1.42 * s, PAL.timber, extraRot)
  F.box(bu, bv, dy + 1.17 * s, 2.4 * s, 0.96 * s, 1.32 * s, PAL.canvas, extraRot)
  const bk = ctx.chunkAt(F.X(bu, bv), F.Z(bu, bv)).solid
  for (const wx of [-0.88 * s, 0.88 * s]) {
    for (const wz of [-0.74 * s, 0.74 * s]) {
      const [au, av] = P2(wx, wz - 0.06 * s)
      const [cu, cv] = P2(wx, wz + 0.06 * s)
      drawTiltedTimber(bk, F.P(au, av, dy + 0.42 * s), F.P(cu, cv, dy + 0.42 * s), 0.42 * s, 0.42 * s, PAL.timberDark)
    }
  }
}

/** Сложенная зимняя поленница дров под двускатным козырьком */
function drawFirewoodPile(F: Frame, u: number, v: number, dy: number, len: number, scale = 1.0): void {
  const s = scale
  F.box(u, v, dy, len, 0.14 * s, 1.15 * s, PAL.limestonePlinth)
  const cols = Math.max(3, Math.round(len / (0.42 * s)))
  for (let i = 0; i < cols; i++) {
    const lu = u - len * 0.44 + (len * 0.88 * i) / Math.max(1, cols - 1)
    for (let r = 0; r < 2; r++) {
      F.cyl(lu, v, dy + 0.24 * s + r * 0.34 * s, 0.14 * s, 0.95 * s, 6, (i + r) % 2 ? PAL.timberLight : PAL.timber, 0.14 * s, true, Math.PI / 2)
    }
  }
  F.box(u, v, dy + 0.92 * s, len + 0.2 * s, 0.12 * s, 1.28 * s, PAL.patinaDark, 0.06)
}

/** Настенная доска приказов и расписаний смен (без крестов) */
function drawOrderBoard(F: Frame, u: number, v: number, dy: number, w: number, h: number, extraRot = 0): void {
  F.box(u, v, dy, w + 0.22, h + 0.22, 0.14, PAL.timberDark, extraRot)
  F.box(u, v, dy + 0.08, w, h, 0.18, PAL.limestoneWarm, extraRot)
  F.box(u, v, dy + h + 0.05, w + 0.36, 0.16, 0.26, PAL.patina, extraRot)
  const rows = 3
  for (let r = 0; r < rows; r++) {
    const ry = dy + h * (0.24 + r * 0.25)
    F.box(u, v, ry, w * 0.78, 0.08, 0.21, r === 0 ? PAL.clothRed : PAL.slate, extraRot)
  }
}

/** Завершающая регистрация пятна монумента (строго в границах m.L × m.W) */
function markFootprint(ctx: CityCustomCtx, B: Frame, L: number, W: number, m: CustomMonInfo): void {
  ctx.fillLine([[B.X(-L * 0.46, 0), B.Z(-L * 0.46, 0)], [B.X(L * 0.46, 0), B.Z(L * 0.46, 0)]], W * 0.94, m.i + 1)
}

/** 6. Моренлаге: кирпично-известняковые зерновые дворы с крытыми навесными переходами над улицей */
function buildMorenlageGranaryCourts(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 28, W / 12)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.36 * s, Math.min(4.8, L * 0.22))

  // Центральная мощёная улица между двумя зерновыми дворами (вдоль v через u = 0)
  const laneW = L * 0.24
  B.box(0, 0, -0.02, laneW, 0.08, W * 0.92, PAL.wallStone)
  for (const su of [-1, 1]) {
    B.box(su * (laneW * 0.5 + 0.12), 0, 0, 0.2, 0.16, W * 0.9, PAL.limestonePlinth)
  }

  // Два кирпично-известняковых корпуса зерновых дворов слева и справа от улицы
  const wingU = L * 0.31
  const wingL = L * 0.33
  const wingW = W * 0.84
  const h1 = 3.1 * s
  const h2 = 2.4 * s
  const roofRise = 1.9 * s

  for (const sd of [-1, 1]) {
    const cu = sd * wingU
    // Каменный цоколь, угловые пилястры и тёплый кирпичный верх
    B.box(cu, 0, 0, wingL, h1, wingW, PAL.brick)
    B.box(cu, 0, h1, wingL + 0.22 * s, 0.22 * s, wingW + 0.22 * s, PAL.limestonePlinth)
    B.box(cu, 0, h1 + 0.22 * s, wingL * 0.96, h2, wingW * 0.94, PAL.brickLight)
    for (const qu of [-1, 1]) {
      for (const qv of [-1, 1]) {
        B.box(cu + qu * (wingL * 0.47), qv * (wingW * 0.47), 0, 0.36 * s, h1 + h2 + 0.22 * s, 0.36 * s, PAL.limestone)
      }
    }
    // Ворота погрузки во двор улицы и верхние арочные окна галерей
    const innerFace = cu - sd * (wingL * 0.5 + 0.03)
    B.box(innerFace, -wingW * 0.18, 0, 0.14, 2.2 * s, 1.5 * s, PAL.timberDark)
    B.box(innerFace, wingW * 0.2, 0, 0.14, 2.2 * s, 1.5 * s, PAL.timberDark)
    drawArchedWindow(B, cu, wingW * 0.47 + 0.02, h1 + 0.65 * s, 0.72 * s, 1.2 * s, 0, true, false)
    drawArchedWindow(B, cu, -wingW * 0.47 - 0.02, h1 + 0.65 * s, 0.72 * s, 1.2 * s, 0, sd > 0, false)
    drawGableRoof(ctx, B, cu, 0, h1 + h2 + 0.22 * s, wingL * 0.96, wingW * 0.94, roofRise, PAL.patina, PAL.limestone, {
      alongV: true,
      eave: 0.28 * s,
    })
  }

  // ДВА КРЫТЫХ НАВЕСНЫХ ПЕРЕХОДА/МОСТКА НАД УЛИЦЕЙ (соединяют левый и правый дворы)
  const bridgeSpan = L * 0.32
  const deckH = h1 + 0.1 * s
  const bk = ctx.chunkAt(B.X(0, 0), B.Z(0, 0)).solid
  for (const [bv, bw, bh, col] of [
    [-W * 0.18, W * 0.28, 2.15 * s, PAL.brickDark],
    [W * 0.21, W * 0.2, 1.85 * s, PAL.limestoneWarm],
  ] as const) {
    B.box(0, bv, deckH, bridgeSpan, bh, bw, col)
    B.box(0, bv, deckH - 0.18 * s, bridgeSpan + 0.2, 0.2 * s, bw + 0.18 * s, PAL.timberDark)
    drawGableRoof(ctx, B, 0, bv, deckH + bh, bridgeSpan, bw, 1.05 * s, PAL.patinaLight, PAL.limestone, { eave: 0.18 * s })
    drawArchedWindow(B, 0, bv + bw * 0.5 + 0.03, deckH + 0.45 * s, 0.62 * s, 0.95 * s, 0, true, bv < 0)
    drawArchedWindow(B, 0, bv - bw * 0.5 - 0.03, deckH + 0.45 * s, 0.62 * s, 0.95 * s, 0, false, false)
    // Деревянные подкосы переходов от кирпичных стен
    for (const sd of [-1, 1]) {
      drawTiltedTimber(bk, B.P(sd * (laneW * 0.5), bv, deckH - 1.15 * s), B.P(sd * (laneW * 0.18), bv, deckH - 0.12 * s), 0.12 * s, 0.1 * s, PAL.timber)
    }
  }

  // Зерновая телега под переходом, мешки с бирками и дорожные лампы Братства у въезда
  drawCargoProps(B, -L * 0.06, -W * 0.34, 0, 0)
  drawCoveredWagon(ctx, B, L * 0.02, W * 0.28, 0, 0.62 * s, Math.PI / 2)
  for (const sd of [-1, 1]) {
    drawDoubleShutterLamp(ctx, B.X(sd * (laneW * 0.55), W * 0.4), deckY, B.Z(sd * (laneW * 0.55), W * 0.4), m.rot, 0.85 * s, {
      postH: 2.0 * s,
      plinth: true,
      addGlowPt: sd > 0,
    })
  }

  markFootprint(ctx, B, L, W, m)
  return deckY + h1 + h2 + 0.22 * s + roofRise + 0.6
}

/** 7. Палата поверенных весов Моренлаге и окружные палаты мер и сборов */
function buildTownScalesHall(ctx: CityCustomCtx, m: CustomMonInfo, withBrickAccent = false): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 34, W / 20)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.55 * s, Math.min(6.4, L * 0.24))

  // Площадка перед палатой (+v)
  B.box(0, W * 0.18, -0.02, L * 0.86, 0.08, W * 0.44, PAL.limestoneWarm)

  // Главный корпус палаты (-v)
  const hallV = -W * 0.16
  const hallL = L * 0.78
  const hallW = W * 0.46
  const h1 = 3.6 * s
  const h2 = 2.6 * s
  const wallCol = withBrickAccent ? PAL.brick : PAL.limestoneMid
  B.box(0, hallV, 0, hallL, h1, hallW, wallCol)
  B.box(0, hallV, h1, hallL + 0.25 * s, 0.24 * s, hallW + 0.25 * s, PAL.limestonePlinth)
  B.box(0, hallV, h1 + 0.24 * s, hallL * 0.96, h2, hallW * 0.94, PAL.limestoneWarm)

  const bays = ctx.mobile ? 3 : 5
  for (let i = 0; i < bays; i++) {
    const bu = -hallL * 0.38 + (hallL * 0.76 * i) / Math.max(1, bays - 1)
    B.box(bu, hallV + hallW * 0.5 + 0.05, 0, 0.28 * s, h1 + h2 + 0.2 * s, 0.2 * s, PAL.limestonePlinth)
    if (i < bays - 1) {
      const wu = bu + (hallL * 0.76) / Math.max(1, bays - 1) * 0.5
      drawArchedWindow(B, wu, hallV + hallW * 0.5 + 0.02, 1.15 * s, 0.78 * s, 1.45 * s, 0, true, i === 1)
      drawArchedWindow(B, wu, hallV + hallW * 0.47 + 0.02, h1 + 0.75 * s, 0.72 * s, 1.25 * s, 0, true, false)
    }
  }

  const roofBase = h1 + h2 + 0.24 * s
  const roofRise = 2.6 * s
  drawGableRoof(ctx, B, 0, hallV, roofBase, hallL * 0.96, hallW * 0.94, roofRise, PAL.patina, PAL.limestone)

  // Полотняный навес крыльца и вывешенное полотно возврата платы (для Моренлаге)
  drawCanopy(ctx, B, 0, hallV + hallW * 0.5 + 1.35 * s, 0, hallL * 0.64, 2.5 * s, 2.9 * s, 0.6 * s, {
    col: PAL.canvas,
    trim: withBrickAccent ? PAL.clothRed : PAL.patina,
    pillars: true,
    posts: 4,
  })
  if (withBrickAccent) {
    B.box(L * 0.22, hallV + hallW * 0.5 + 0.2 * s, 1.65 * s, 2.1 * s, 1.85 * s, 0.08, PAL.canvas)
    B.box(L * 0.22, hallV + hallW * 0.5 + 0.24 * s, 2.35 * s, 1.75 * s, 0.18 * s, 0.1, PAL.clothRed)
  }

  // Поверочный стол, медные весы-коромысла и эталонный мешок на площади (+v)
  drawCopperScales(B, 0, W * 0.2, 0, Math.max(0.72, 1.08 * s))
  drawVerificationTable(B, -L * 0.22, W * 0.18, 0, 3.8 * s, 1.05 * s)
  if (withBrickAccent) {
    B.box(L * 0.22, W * 0.2, 0, 1.35 * s, 0.65 * s, 1.35 * s, PAL.limestonePlinth)
    B.cyl(L * 0.22, W * 0.2, 0.65 * s, 0.36 * s, 0.85 * s, 8, PAL.burlap, 0.24 * s)
    B.box(L * 0.22, W * 0.2 + 0.34 * s, 1.0 * s, 0.26 * s, 0.3 * s, 0.05, PAL.limestoneWarm)
  }

  for (const sd of [-1, 1]) {
    drawDoubleShutterLamp(ctx, B.X(sd * L * 0.34, W * 0.35), deckY, B.Z(sd * L * 0.34, W * 0.35), m.rot, 0.92 * s, {
      postH: 2.1 * s,
      plinth: true,
      addGlowPt: true,
    })
  }

  let topY = deckY + roofBase + roofRise + 0.8 * s
  if (L >= 22) {
    topY = drawPatinaDome(ctx, B.X(0, hallV), deckY + roofBase + roofRise - 0.15, B.Z(0, hallV), Math.min(2.1, hallW * 0.24), 0.95, PAL.patinaLight, PAL.patinaBright)
  }
  markFootprint(ctx, B, L, W, m)
  return topY
}

/** 8. Двухщелевой маяк Ливельштейна (и прибрежные сигнальные маяки) на тёмно-дубовом причале */
function buildLivelshteinBeacon(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L, W) / 11
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.45, W * 0.45)
  const deckY = maxG + 0.65 * s
  const pileH = deckY - (minG - 2.2)
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  // Тёмно-дубовый свайный причал Ливельштейна
  for (const su of [-L * 0.4, 0, L * 0.4]) {
    for (const sv of [-W * 0.4, 0, W * 0.4]) {
      B.cyl(su, sv, -pileH, 0.26 * s, pileH, 6, PAL.timberDark)
    }
  }
  B.box(0, 0, -0.32 * s, L * 0.92, 0.34 * s, W * 0.92, PAL.timberDark)
  B.box(0, 0, -0.04 * s, L * 0.88, 0.12 * s, W * 0.88, PAL.timber)

  // Известняковый волнорезный цоколь и восьмигранная башня маяка
  const baseR = 2.45 * s
  const topR = 1.65 * s
  const shaftH = 15.5 * s
  B.cyl(0, 0, 0, baseR + 0.65 * s, 1.45 * s, 8, PAL.limestonePlinth)
  B.cyl(0, 0, 1.45 * s, baseR, shaftH, 8, PAL.limestone, topR)

  // Патинированные медные пояса и узкие светящиеся щели-бойницы по стволу
  for (let i = 0; i < 3; i++) {
    const ry = (3.6 + i * 4.6) * s
    const rr = baseR + (topR - baseR) * ((ry - 1.45 * s) / shaftH)
    B.cyl(0, 0, ry, rr + 0.14 * s, 0.38 * s, 8, i % 2 ? PAL.copperDark : PAL.patina)
    B.glow(0, rr + 0.04, ry + 1.4 * s, 0.24 * s, 0.9 * s, 0.1, 0, false)
  }

  // Смотровая площадка с медным ограждением
  const galY = 1.45 * s + shaftH
  B.cyl(0, 0, galY, topR + 0.55 * s, 0.42 * s, 8, PAL.limestonePlinth)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2
    B.box(Math.cos(a) * (topR + 0.42 * s), Math.sin(a) * (topR + 0.42 * s), galY + 0.42 * s, 0.12 * s, 0.85 * s, 0.12 * s, PAL.copperDark, a)
  }

  // ДВУХЩЕЛЕВАЯ СИГНАЛЬНАЯ КАМЕРА МАЯКА БРАТСТВА ДОРОЖНЫХ ОГНЕЙ (БЕЗ КРЕСТОВ!)
  const lanY = galY + 0.42 * s
  const lanR = topR * 0.88
  const lanH = 2.95 * s
  // Светящееся ядро маяка
  B.glowCyl(0, 0, lanY, lanR * 0.72, lanH, 10, true)
  // Медный кожух с ДВУМЯ отчётливыми вертикальными щелями света спереди и сзади
  for (const sd of [-1, 1]) {
    // Центральная глухая медная створка между двумя щелями
    B.box(0, sd * lanR * 0.84, lanY, lanR * 0.38, lanH, 0.16 * s, PAL.copperDark)
    // Внешние распашные патинированные заслонки-отражатели, задающие две вертикальные щели
    for (const side of [-1, 1]) {
      B.box(side * lanR * 0.76, sd * lanR * 0.72, lanY, lanR * 0.56, lanH * 1.04, 0.14 * s, PAL.patina, sd * side * 0.46)
      B.box(side * lanR * 0.68, sd * lanR * 0.68, lanY + 0.05 * s, lanR * 0.44, lanH * 0.88, 0.08 * s, PAL.copperLight, sd * side * 0.46)
    }
  }
  // Конический патинированный медный колпак маяка без креста
  const hoodY = lanY + lanH
  B.cyl(0, 0, hoodY, lanR * 1.32, 2.25 * s, 8, PAL.patinaDark, 0.14 * s)
  B.cyl(0, 0, hoodY + 2.25 * s, 0.28 * s, 0.48 * s, 8, PAL.gold, 0.06 * s)

  // Причальные кнехты на дубовом настиле
  for (const [bu, bv] of [[-L * 0.34, W * 0.34], [L * 0.34, W * 0.34]] as const) {
    B.cyl(bu, bv, 0.08 * s, 0.2 * s, 0.55 * s, 6, PAL.timberDark)
    B.cyl(bu, bv, 0.62 * s, 0.24 * s, 0.08 * s, 6, PAL.iron)
  }

  markFootprint(ctx, B, L, W, m)
  return deckY + hoodY + 2.8 * s
}

/** 9. Лоцманская верфь Ливельштейна на тёмно-дубовом причале */
function buildLivelshteinShipyard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 30, W / 14)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.48 * s
  const pileH = deckY - (minG - 2.0)
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  // Широкий тёмно-дубовый причал на сваях
  for (let i = -2; i <= 2; i++) {
    for (const sv of [-W * 0.4, W * 0.4]) {
      B.cyl((L * 0.42 * i) / 2, sv, -pileH, 0.24 * s, pileH, 6, PAL.timberDark)
    }
  }
  B.box(0, 0, -0.26 * s, L * 0.94, 0.28 * s, W * 0.9, PAL.timberDark)
  B.box(0, 0, -0.02 * s, L * 0.92, 0.1 * s, W * 0.88, PAL.timber)

  // Левая половина: крытый навес верфи с зелёно-медной кровлей и грузами
  const shedU = -L * 0.24
  const shedL = L * 0.4
  const shedW = W * 0.66
  const shedH = 3.8 * s
  for (const su of [-shedL * 0.45, 0, shedL * 0.45]) {
    for (const sv of [-shedW * 0.44, shedW * 0.44]) {
      B.box(shedU + su, sv, 0, 0.26 * s, shedH, 0.26 * s, PAL.timberDark)
    }
  }
  drawGableRoof(ctx, B, shedU, 0, shedH, shedL, shedW, 2.0 * s, PAL.patina, PAL.timber)
  drawCargoProps(B, shedU - shedL * 0.2, 0, 0.06, 0)
  drawCargoProps(B, shedU + shedL * 0.18, -shedW * 0.12, 0.06, 1)

  // Правая половина: судно на стапеле и деревянный кран-стрела
  const shipU = L * 0.18
  const shipL = L * 0.42
  const shipW = W * 0.36
  for (const ku of [-shipL * 0.34, 0, shipL * 0.34]) {
    B.box(shipU + ku, 0, 0.08, 0.45 * s, 0.55 * s, shipW * 1.1, PAL.timberDark)
  }
  B.box(shipU, 0, 0.62 * s, shipL * 0.88, 1.35 * s, shipW, PAL.timber)
  B.box(shipU, 0, 1.95 * s, shipL * 0.72, 0.45 * s, shipW * 0.82, PAL.timberLight)
  B.cyl(shipU + shipL * 0.42, 0, 0.75 * s, shipW * 0.44, 1.9 * s, 3, PAL.timberDark, 0.08 * s, true, Math.PI / 2)
  B.box(shipU - shipL * 0.32, 0, 2.4 * s, shipL * 0.24, 1.2 * s, shipW * 0.74, PAL.timberDark)
  B.glow(shipU - shipL * 0.2, shipW * 0.38, 2.75 * s, 0.35 * s, 0.35 * s, 0.1, 0, false)
  B.cyl(shipU, 0, 2.4 * s, 0.2 * s, 6.2 * s, 8, PAL.timberDark)

  const bk = ctx.chunkAt(B.X(shipU, 0), B.Z(shipU, 0)).solid
  drawTiltedTimber(bk, B.P(shipU - shipL * 0.42, -W * 0.34, 0.1), B.P(shipU - shipL * 0.2, -W * 0.1, 5.2 * s), 0.18 * s, 0.12 * s, PAL.timberLight)

  // Кнехты и дорожный фонарь пристани
  for (const bu of [-L * 0.38, 0, L * 0.38]) {
    B.cyl(bu, W * 0.4, 0.08, 0.2 * s, 0.55 * s, 6, PAL.timberDark)
    B.cyl(bu, W * 0.4, 0.62 * s, 0.24 * s, 0.08 * s, 6, PAL.iron)
  }
  drawDoubleShutterLamp(ctx, B.X(-L * 0.04, W * 0.36), deckY, B.Z(-L * 0.04, W * 0.36), m.rot, 1.0 * s, {
    postH: 2.3 * s,
    plinth: true,
    addGlowPt: true,
  })

  markFootprint(ctx, B, L, W, m)
  return deckY + 8.6 * s
}

/** 10. Купеческая таможня и весовая (Ливельштейн, Герельштейн) */
function buildCustomsHouse(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 24, W / 16)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.52 * s, Math.min(5.2, L * 0.26))

  const bodyV = -W * 0.14
  const bodyL = L * 0.8
  const bodyW = W * 0.48
  const bodyH = 4.6 * s
  B.box(0, bodyV, 0, bodyL, bodyH, bodyW, PAL.limestone)
  B.box(0, bodyV, bodyH, bodyL + 0.25 * s, 0.24 * s, bodyW + 0.25 * s, PAL.limestonePlinth)
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue
    drawArchedWindow(B, i * (bodyL * 0.19), bodyV + bodyW * 0.5 + 0.02, 1.45 * s, 0.78 * s, 1.65 * s, 0, true, i === 1)
  }
  const roofRise = 2.4 * s
  drawHippedRoof(ctx, B, 0, bodyV, bodyH + 0.24 * s, bodyL, bodyW, roofRise, PAL.patina)

  // Портик и навес с таможенным столом корешков, весами и грузами
  drawCanopy(ctx, B, 0, bodyV + bodyW * 0.5 + 1.45 * s, 0, bodyL * 0.76, 2.7 * s, 2.85 * s, 0.55 * s, {
    col: PAL.canvas,
    trim: PAL.clothBlue,
    pillars: true,
    posts: 4,
  })
  drawVerificationTable(B, -L * 0.2, W * 0.22, 0, 3.6 * s, 1.05 * s)
  drawCopperScales(B, 0, W * 0.22, 0, 0.9 * s)
  drawCargoProps(B, L * 0.22, W * 0.22, 0, 0)
  drawDoubleShutterLamp(ctx, B.X(-L * 0.34, W * 0.34), deckY, B.Z(-L * 0.34, W * 0.34), m.rot, 0.9 * s, {
    postH: 2.0 * s,
    plinth: true,
    addGlowPt: true,
  })
  drawDoubleShutterLamp(ctx, B.X(L * 0.34, W * 0.34), deckY, B.Z(L * 0.34, W * 0.34), m.rot, 0.9 * s, {
    postH: 2.0 * s,
    plinth: true,
    addGlowPt: true,
  })

  markFootprint(ctx, B, L, W, m)
  return deckY + bodyH + roofRise + 1.0
}

/** 11. Лауенрит: крепость с двойным укреплённым двором, кузней, лазаретом и досками приказов */
function buildLauenritFortress(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 42, W / 32)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.55 * s, Math.min(6.4, L * 0.2))

  B.box(0, 0, -0.02, L * 0.86, 0.08, W * 0.84, PAL.limestoneMid)

  // Внешнее укреплённое каре + внутренняя разделительная стена (двойной двор!)
  const wallH = 3.8 * s
  const gateGap = Math.max(4.4, L * 0.16)
  const fSeg = (L * 0.9 - gateGap) * 0.5
  B.box(0, -W * 0.44, 0, L * 0.9, wallH, 1.15 * s, PAL.wallStone)
  for (const sd of [-1, 1]) {
    B.box(sd * L * 0.44, 0, 0, 1.15 * s, wallH, W * 0.88, PAL.wallStone)
    B.box(sd * (gateGap * 0.5 + fSeg * 0.5), W * 0.44, 0, fSeg, wallH, 1.15 * s, PAL.wallStone)
    // Разделительная стена между внутренним (-v) и наружным (+v) дворами
    B.box(sd * (gateGap * 0.45 + (L * 0.42 - gateGap * 0.45) * 0.5), -W * 0.02, 0, L * 0.42 - gateGap * 0.45, wallH * 0.88, 1.0 * s, PAL.wallStone)
  }
  B.box(0, W * 0.44, wallH * 0.62, gateGap + 0.9, wallH * 0.4, 1.45 * s, PAL.limestonePlinth)
  B.box(0, -W * 0.02, wallH * 0.58, gateGap * 0.92, wallH * 0.34, 1.25 * s, PAL.limestonePlinth)

  // 4 угловые и 2 привратные башенки с зелёными медными колпаками (БЕЗ крестов)
  const turrets = [
    { u: -L * 0.44, v: -W * 0.44, r: 2.1 * s, h: 5.8 * s },
    { u: L * 0.44, v: -W * 0.44, r: 2.1 * s, h: 5.8 * s },
    { u: -L * 0.44, v: W * 0.44, r: 2.0 * s, h: 5.4 * s },
    { u: L * 0.44, v: W * 0.44, r: 2.0 * s, h: 5.4 * s },
    { u: -gateGap * 0.5 - 0.85 * s, v: W * 0.44, r: 1.55 * s, h: 6.1 * s },
    { u: gateGap * 0.5 + 0.85 * s, v: W * 0.44, r: 1.55 * s, h: 6.1 * s },
  ]
  let maxTop = deckY + 10 * s
  for (const t of turrets) {
    B.cyl(t.u, t.v, 0, t.r, t.h, 8, PAL.limestoneMid)
    B.cyl(t.u, t.v, t.h, t.r + 0.25 * s, 0.28 * s, 8, PAL.limestonePlinth)
    const coneH = t.r * 1.85
    B.cyl(t.u, t.v, t.h + 0.28 * s, t.r + 0.3 * s, coneH, 8, PAL.patina, 0.04)
    B.glow(t.u, t.v + t.r * 0.94, t.h * 0.55, 0.35 * s, 0.78 * s, 0.12)
    maxTop = Math.max(maxTop, deckY + t.h + 0.28 * s + coneH + 0.4)
  }

  // ВНУТРЕННИЙ ДВОР (-v): дом смотрителя Лауэнов и казарменный зал
  const keepL = L * 0.52
  const keepW = W * 0.24
  const keepV = -W * 0.23
  B.box(0, keepV, 0, keepL, 4.4 * s, keepW, PAL.limestone)
  drawGableRoof(ctx, B, 0, keepV, 4.4 * s, keepL, keepW, 2.0 * s, PAL.patinaLight, PAL.limestoneMid)
  for (let k = -2; k <= 2; k++) {
    B.glow(k * (keepL * 0.18), keepV + keepW * 0.5 + 0.03, 1.7 * s, 0.65 * s, 1.2 * s, 0.1)
  }

  // НАРУЖНЫЙ ДВОР (+v): КУЗНИЦА когорты (-u) и ЛАЗАРЕТ когорты (+u)
  const smU = -L * 0.26
  const smV = W * 0.2
  const smL = L * 0.24
  const smW = W * 0.28
  B.box(smU, smV, 0, smL, 3.1 * s, smW, PAL.wallStone)
  drawGableRoof(ctx, B, smU, smV, 3.1 * s, smL, smW, 1.45 * s, PAL.slate, PAL.wallStone)
  // Горн, дымоход, наковальня и корыто закалки
  B.box(smU - smL * 0.25, smV - smW * 0.25, 3.1 * s, 0.75 * s, 2.8 * s, 0.75 * s, PAL.limestonePlinth)
  ctx.smokeSrc.push([B.X(smU - smL * 0.25, smV - smW * 0.25), deckY + 6.0 * s, B.Z(smU - smL * 0.25, smV - smW * 0.25)])
  B.box(smU + smL * 0.36, smV + smW * 0.2, 0, 1.0 * s, 0.85 * s, 0.9 * s, PAL.limestonePlinth)
  B.glow(smU + smL * 0.36, smV + smW * 0.2, 0.85 * s, 0.62 * s, 0.48 * s, 0.56 * s, 0, true)
  B.box(smU + smL * 0.12, smV + smW * 0.56, 0, 0.7 * s, 0.65 * s, 0.45 * s, PAL.iron)

  // Лазарет Восточной когорты (+u) с белым навесом перевязочной
  const infU = L * 0.26
  const infV = W * 0.2
  B.box(infU, infV, 0, smL, 3.4 * s, smW, PAL.limestoneWarm)
  drawGableRoof(ctx, B, infU, infV, 3.4 * s, smL, smW, 1.55 * s, PAL.patina, PAL.limestone)
  drawCanopy(ctx, B, infU, infV + smW * 0.5 + 1.15 * s, 0, smL * 0.84, 2.1 * s, 2.45 * s, 0.45 * s, {
    col: PAL.canvas,
    trim: PAL.patinaLight,
    posts: 3,
  })
  B.glow(infU, infV + smW * 0.5 + 0.03, 1.45 * s, 0.8 * s, 1.25 * s, 0.1)

  // Доски приказов на разделительной стене, штандарты и дорожные лампы
  for (const sd of [-1, 1]) {
    drawOrderBoard(B, sd * L * 0.18, -W * 0.02 + 0.55 * s, 1.15 * s, 2.2 * s, 1.25 * s)
    drawNoksStandard(ctx, B.X(sd * L * 0.12, -W * 0.09), deckY, B.Z(sd * L * 0.12, -W * 0.09), m.rot, 4.2 * s, PAL.patina, PAL.gold)
    drawDoubleShutterLamp(ctx, B.X(sd * (gateGap * 0.5 + 1.8 * s), W * 0.36), deckY, B.Z(sd * (gateGap * 0.5 + 1.8 * s), W * 0.36), m.rot, 0.9 * s, {
      postH: 1.9 * s,
      plinth: true,
      addGlowPt: true,
    })
  }

  markFootprint(ctx, B, L, W, m)
  return maxTop
}

/** 12. Стена рассылки с досками приказов (Лауенрит) */
function buildDispatchWall(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 14, W / 10)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.34 * s, Math.min(4.2, L * 0.32))

  B.box(0, 0.1 * W, -0.02, L * 0.88, 0.08, W * 0.7, PAL.limestoneWarm)
  const wallV = -W * 0.24
  const wallL = L * 0.86
  const wallH = 3.1 * s
  B.box(0, wallV, 0, wallL, wallH, 0.95 * s, PAL.limestoneMid)
  drawGableRoof(ctx, B, 0, wallV, wallH, wallL, 1.15 * s, 0.72 * s, PAL.patina, PAL.limestone, { eave: 0.15 * s })

  // Четыре доски приказов с графиком смен и навесом над ними
  const nBoards = 4
  for (let i = 0; i < nBoards; i++) {
    const bu = -wallL * 0.34 + (wallL * 0.68 * i) / (nBoards - 1)
    drawOrderBoard(B, bu, wallV + 0.54 * s, 0.9 * s, 1.65 * s, 1.25 * s)
  }
  drawCanopy(ctx, B, 0, wallV + 1.45 * s, 0, wallL * 0.86, 1.9 * s, 2.55 * s, 0.45 * s, {
    col: PAL.canvas,
    trim: PAL.patina,
    posts: 4,
  })

  // Скамья для гонцов, коновязь и пара медных дорожных ламп
  B.box(0, W * 0.18, 0, wallL * 0.48, 0.42 * s, 0.6 * s, PAL.timberLight)
  for (const sd of [-1, 1]) {
    drawDoubleShutterLamp(ctx, B.X(sd * L * 0.36, W * 0.28), deckY, B.Z(sd * L * 0.36, W * 0.28), m.rot, 0.85 * s, {
      postH: 1.85 * s,
      plinth: true,
      addGlowPt: true,
    })
  }

  markFootprint(ctx, B, L, W, m)
  return deckY + wallH + 1.0 * s
}

/** 13. Горная крепость пограничной стражи (Нейинвальд) */
function buildBorderCastleKeep(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 40, W / 30)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.55 * s, Math.min(6.0, L * 0.22))

  const wallH = 4.0 * s
  const gateGap = Math.max(4.0, L * 0.16)
  const fSeg = (L * 0.9 - gateGap) * 0.5
  B.box(0, -W * 0.44, 0, L * 0.9, wallH, 1.15 * s, PAL.wallStone)
  for (const sd of [-1, 1]) {
    B.box(sd * L * 0.44, 0, 0, 1.15 * s, wallH, W * 0.88, PAL.wallStone)
    B.box(sd * (gateGap * 0.5 + fSeg * 0.5), W * 0.44, 0, fSeg, wallH, 1.15 * s, PAL.wallStone)
    for (const qv of [-1, 1]) {
      const tr = 2.0 * s
      const th = 6.2 * s
      B.cyl(sd * L * 0.44, qv * W * 0.44, 0, tr, th, 8, PAL.limestoneMid)
      B.cyl(sd * L * 0.44, qv * W * 0.44, th, tr + 0.3 * s, tr * 1.9, 8, PAL.patina, 0.05)
    }
  }
  B.box(0, W * 0.44, wallH * 0.62, gateGap + 0.8, wallH * 0.4, 1.4 * s, PAL.limestonePlinth)

  // Высокий дозорный донжон пограничной стражи с сигнальным фонарём наверху
  const kS = Math.min(L * 0.3, W * 0.34)
  const kH = 9.5 * s
  B.box(0, -W * 0.12, 0, kS, kH, kS * 0.9, PAL.limestone)
  drawHippedRoof(ctx, B, 0, -W * 0.12, kH, kS, kS * 0.9, 2.2 * s, PAL.patina)
  for (const dy of [2.5 * s, 5.5 * s]) {
    B.glow(0, -W * 0.12 + kS * 0.45 + 0.03, dy, 0.65 * s, 1.15 * s, 0.1, 0, dy > 4 * s)
  }
  const topLan = drawDoubleShutterLamp(ctx, B.X(0, -W * 0.12), deckY + kH + 2.1 * s, B.Z(0, -W * 0.12), m.rot, 1.35 * s, {
    postH: 0.4 * s,
    plinth: false,
    addGlowPt: true,
  })

  // Навес стражи и штандарт
  drawCanopy(ctx, B, -L * 0.24, W * 0.16, 0, L * 0.26, W * 0.22, 2.5 * s, 0.5 * s, {
    col: PAL.canvas,
    trim: PAL.patina,
    posts: 3,
  })
  drawNoksStandard(ctx, B.X(L * 0.2, W * 0.16), deckY, B.Z(L * 0.2, W * 0.16), m.rot, 4.4 * s, PAL.patina, PAL.gold)

  markFootprint(ctx, B, L, W, m)
  return topLan
}

/** 14. Эльмервальд: почтово-дозорная башня с двухщелевым сигнальным фонарём и конюшней гонцов */
function buildPostWatchtower(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 14, W / 10)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.42 * s, Math.min(3.8, L * 0.3))

  // Каменная ограда башенного двора
  B.box(0, -W * 0.42, 0, L * 0.88, 1.6 * s, 0.55 * s, PAL.wallStone)
  for (const sd of [-1, 1]) {
    B.box(sd * L * 0.42, 0, 0, 0.55 * s, 1.6 * s, W * 0.84, PAL.wallStone)
  }

  // Почтовая конюшня и навес у подножия башни (-u)
  const stU = -L * 0.18
  const stL = L * 0.42
  const stW = W * 0.54
  B.box(stU, -W * 0.08, 0, stL, 2.6 * s, stW, PAL.limestoneMid)
  drawGableRoof(ctx, B, stU, -W * 0.08, 2.6 * s, stL, stW, 1.3 * s, PAL.patina, PAL.limestone)
  drawCanopy(ctx, B, stU, W * 0.24, 0, stL * 0.9, W * 0.24, 2.1 * s, 0.4 * s, {
    col: PAL.canvas,
    trim: PAL.patinaLight,
    posts: 3,
  })
  B.box(stU, W * 0.26, 0, stL * 0.6, 0.55 * s, 0.55 * s, PAL.hay)

  // Высокая каменная почтово-дозорная башня (+u)
  const twU = L * 0.2
  const twV = -W * 0.06
  const baseW = Math.min(L * 0.32, W * 0.44, 4.2 * s)
  const h1 = 6.2 * s
  const h2 = 5.4 * s
  B.box(twU, twV, 0, baseW + 0.45 * s, 0.8 * s, baseW + 0.45 * s, PAL.limestonePlinth)
  B.box(twU, twV, 0.8 * s, baseW, h1, baseW, PAL.limestone)
  B.box(twU, twV, 0.8 * s + h1, baseW + 0.35 * s, 0.35 * s, baseW + 0.35 * s, PAL.limestonePlinth)
  B.cyl(twU, twV, 1.15 * s + h1, baseW * 0.44, h2, 8, PAL.limestoneWarm, baseW * 0.38)
  for (const dy of [2.8 * s, 5.2 * s, 1.15 * s + h1 + 2.4 * s]) {
    B.glow(twU, twV + (dy < 1.15 * s + h1 ? baseW * 0.5 + 0.03 : baseW * 0.41), dy, 0.36 * s, 0.9 * s, 0.1)
  }

  // Смотровая площадка и крупная двухщелевая сигнальная лампа Братства на вершине
  const platY = 1.15 * s + h1 + h2
  B.cyl(twU, twV, platY, baseW * 0.52, 0.36 * s, 8, PAL.limestonePlinth)
  const lampTop = drawDoubleShutterLamp(ctx, B.X(twU, twV), deckY + platY + 0.36 * s, B.Z(twU, twV), m.rot, 1.85 * s, {
    postH: 0.4 * s,
    plinth: false,
    addGlowPt: true,
    leftShutter: -0.5,
    rightShutter: 0.6,
  })

  markFootprint(ctx, B, L, W, m)
  return lampTop
}

/** 15. Тирерталь: зимняя почтовая станция Западной когорты с конюшнями и навесами возчиков */
function buildWinterPostStation(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 28, W / 16)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.48 * s, Math.min(5.6, L * 0.24))

  // Главный тёплый дом зимней почтовой станции (-v)
  const hallV = -W * 0.2
  const hallL = L * 0.68
  const hallW = W * 0.36
  const h1 = 3.2 * s
  const h2 = 2.4 * s
  B.box(0, hallV, 0, hallL, h1, hallW, PAL.limestoneMid)
  B.box(0, hallV, h1, hallL + 0.25 * s, 0.22 * s, hallW + 0.25 * s, PAL.limestonePlinth)
  B.box(0, hallV, h1 + 0.22 * s, hallL * 0.95, h2, hallW * 0.92, PAL.limestoneWarm)
  for (let i = -2; i <= 2; i++) {
    drawArchedWindow(B, i * (hallL * 0.18), hallV + hallW * 0.5 + 0.02, 1.0 * s, 0.72 * s, 1.35 * s, 0, true, i === 0)
    drawArchedWindow(B, i * (hallL * 0.18), hallV + hallW * 0.47 + 0.02, h1 + 0.7 * s, 0.68 * s, 1.15 * s, 0, true, false)
  }
  const roofRise = 2.2 * s
  drawGableRoof(ctx, B, 0, hallV, h1 + h2 + 0.22 * s, hallL * 0.95, hallW * 0.92, roofRise, PAL.patina, PAL.limestone)
  // Большой очаг-труба станции (зимний обогрев возчиков)
  B.box(-hallL * 0.3, hallV - hallW * 0.24, h1 + h2 + 0.22 * s, 0.85 * s, 3.1 * s, 0.85 * s, PAL.limestonePlinth)
  ctx.smokeSrc.push([B.X(-hallL * 0.3, hallV - hallW * 0.24), deckY + h1 + h2 + 3.4 * s, B.Z(-hallL * 0.3, hallV - hallW * 0.24)])

  // Левое крыло (-u): конюшня сменных лошадей Западной когорты с кормушками сена
  const stU = -L * 0.31
  const stV = W * 0.16
  const stL = L * 0.26
  const stW = W * 0.48
  B.box(stU, stV, 0, stL, 2.7 * s, stW, PAL.timber)
  drawGableRoof(ctx, B, stU, stV, 2.7 * s, stL, stW, 1.45 * s, PAL.patinaDark, PAL.timberLight, { alongV: true })
  B.box(stU + stL * 0.52, stV, 0, 0.85 * s, 0.65 * s, stW * 0.76, PAL.timberLight)
  B.box(stU + stL * 0.52, stV, 0.65 * s, 0.68 * s, 0.26 * s, stW * 0.68, PAL.hay)

  // Правое крыло (+u): длинный навес возчиков со стоящими почтовыми повозками
  const shU = L * 0.28
  const shV = W * 0.16
  drawCanopy(ctx, B, shU, shV, 0, W * 0.52, L * 0.28, 2.85 * s, 0.65 * s, {
    col: PAL.canvas,
    trim: PAL.patina,
    pillars: false,
    extraRot: Math.PI / 2,
    posts: 4,
  })
  drawCoveredWagon(ctx, B, shU - L * 0.04, shV - W * 0.08, 0, 0.78 * s, 0)
  drawCoveredWagon(ctx, B, shU - L * 0.04, shV + W * 0.14, 0, 0.78 * s, 0)

  // Зимние поленницы дров, доска смен гонцов, штандарт и дорожные лампы Братства
  drawFirewoodPile(B, 0, W * 0.04, 0, L * 0.24, s)
  drawOrderBoard(B, L * 0.16, hallV + hallW * 0.5 + 0.12, 1.05 * s, 1.8 * s, 1.05 * s)
  drawNoksStandard(ctx, B.X(-L * 0.14, W * 0.24), deckY, B.Z(-L * 0.14, W * 0.24), m.rot, 4.0 * s, PAL.patina, PAL.gold)
  for (const sd of [-1, 1]) {
    drawDoubleShutterLamp(ctx, B.X(sd * L * 0.18, W * 0.36), deckY, B.Z(sd * L * 0.18, W * 0.36), m.rot, 0.9 * s, {
      postH: 2.0 * s,
      plinth: true,
      addGlowPt: true,
    })
  }

  markFootprint(ctx, B, L, W, m)
  return deckY + h1 + h2 + roofRise + 1.0 * s
}

/** 16. Окружной и придорожный приют Братства дорожных огней (строго без крестов!) */
function buildBrotherhoodHospice(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 22, W / 13)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.44 * s, Math.min(4.6, L * 0.26))

  const wingV = -W * 0.14
  const wingL = L * 0.84
  const wingW = W * 0.44
  const wingH = 3.5 * s
  B.box(0, wingV, 0, wingL, wingH, wingW, PAL.limestoneMid)
  drawGableRoof(ctx, B, 0, wingV, wingH, wingL, wingW, 1.85 * s, PAL.patinaDark, PAL.limestone)
  B.box(-wingL * 0.34, wingV - wingW * 0.25, wingH, 0.65 * s, 2.6 * s, 0.65 * s, PAL.limestonePlinth)
  ctx.smokeSrc.push([B.X(-wingL * 0.34, wingV - wingW * 0.25), deckY + wingH + 2.8 * s, B.Z(-wingL * 0.34, wingV - wingW * 0.25)])

  // Центральная ротонда с патинированным медным куполом (БЕЗ крестов)
  const rotR = Math.min(L * 0.2, W * 0.3, 4.2)
  const rotH = 4.6 * s
  B.cyl(0, wingV + 0.25 * s, 0, rotR, rotH, 10, PAL.limestone)
  B.cyl(0, wingV + 0.25 * s, rotH, rotR + 0.22 * s, 0.28 * s, 10, PAL.limestonePlinth)
  B.glow(0, wingV + 0.25 * s + rotR + 0.02, 1.15 * s, 1.15 * s, 2.0 * s, 0.12, 0, true)
  let topY = deckY + rotH + 2.4 * s
  if (rotR >= 2.2) {
    topY = drawPatinaDome(ctx, B.X(0, wingV + 0.25 * s), deckY + rotH + 0.28 * s, B.Z(0, wingV + 0.25 * s), rotR + 0.1, 0.85, PAL.patina, PAL.patinaBright)
  } else {
    B.cyl(0, wingV + 0.25 * s, rotH + 0.28 * s, rotR * 1.12, rotR * 1.15, 10, PAL.patina, 0.12)
    B.cyl(0, wingV + 0.25 * s, rotH + 0.28 * s + rotR * 1.15, 0.18 * s, 0.32 * s, 8, PAL.gold, 0.04)
    topY = deckY + rotH + 0.6 * s + rotR * 1.15
  }

  // Полотняный навес у входа и скамьи для путников + пара двухзаслоночных ламп
  drawCanopy(ctx, B, 0, wingV + wingW * 0.5 + 1.1 * s, 0, wingL * 0.72, 2.1 * s, 2.4 * s, 0.45 * s, {
    col: PAL.canvas,
    trim: PAL.patina,
    posts: 4,
  })
  for (const sd of [-1, 1]) {
    drawDoubleShutterLamp(ctx, B.X(sd * L * 0.28, W * 0.34), deckY, B.Z(sd * L * 0.28, W * 0.34), m.rot, 0.88 * s, {
      postH: 1.9 * s,
      plinth: true,
      addGlowPt: true,
    })
  }

  markFootprint(ctx, B, L, W, m)
  return topY
}

/** 17. Зерновые и речные амбары Ноксворда (для городков и сёл) */
function buildGrainWarehouse(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 22, W / 11)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.3 * s, Math.min(3.8, L * 0.28))

  const whV = -W * 0.12
  const whL = L * 0.86
  const whW = W * 0.56
  const h1 = 3.4 * s
  B.box(0, whV, 0, whL, h1, whW, PAL.limestoneWarm)
  const bays = L > 14 ? 4 : 2
  for (let i = 0; i <= bays; i++) {
    const pu = -whL * 0.44 + (whL * 0.88 * i) / bays
    B.box(pu, whV + whW * 0.5 + 0.04, 0, 0.34 * s, h1, 0.26 * s, PAL.limestonePlinth)
  }
  B.box(0, whV + whW * 0.5 + 0.05, 0, whL * 0.26, 2.1 * s, 0.14, PAL.timberDark)
  const roofRise = 1.9 * s
  drawGableRoof(ctx, B, 0, whV, h1, whL, whW, roofRise, PAL.patina, PAL.limestone)
  B.box(0, whV + whW * 0.5 + 0.4 * s, h1 + 0.55 * s, 0.18 * s, 0.18 * s, 0.95 * s, PAL.timberDark)

  drawCargoProps(B, -L * 0.2, W * 0.26, 0, 0)
  if (s > 0.52) drawCopperScales(B, L * 0.18, W * 0.26, 0, 0.72 * s)
  drawDoubleShutterLamp(ctx, B.X(L * 0.34, W * 0.3), deckY, B.Z(L * 0.34, W * 0.3), m.rot, 0.82 * s, {
    postH: 1.8 * s,
    plinth: true,
    addGlowPt: true,
  })

  markFootprint(ctx, B, L, W, m)
  return deckY + h1 + roofRise + 0.5
}

/** 18. Постоялый и почтовый двор на тракте */
function buildWaysidePostInn(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 16, W / 11)
  const { deckY, B } = buildStylobate(ctx, m, L, W, 0.32 * s, Math.min(3.8, L * 0.3))

  const innV = -W * 0.18
  const innL = L * 0.78
  const innW = W * 0.44
  const h = 3.8 * s
  B.box(0, innV, 0, innL, h, innW, PAL.limestone)
  drawGableRoof(ctx, B, 0, innV, h, innL, innW, 1.8 * s, PAL.patinaLight, PAL.limestoneMid)
  B.glow(0, innV + innW * 0.5 + 0.03, 1.35 * s, 0.9 * s, 1.2 * s, 0.1, 0, true)
  B.box(innL * 0.3, innV - innW * 0.25, h, 0.58 * s, 2.3 * s, 0.58 * s, PAL.limestonePlinth)
  ctx.smokeSrc.push([B.X(innL * 0.3, innV - innW * 0.25), deckY + h + 2.5 * s, B.Z(innL * 0.3, innV - innW * 0.25)])

  drawCanopy(ctx, B, -L * 0.12, W * 0.18, 0, L * 0.54, W * 0.34, 2.2 * s, 0.45 * s, {
    col: PAL.canvas,
    trim: PAL.patina,
    posts: 3,
  })
  drawCoveredWagon(ctx, B, -L * 0.12, W * 0.2, 0, 0.65 * s, 0)
  drawDoubleShutterLamp(ctx, B.X(L * 0.3, W * 0.3), deckY, B.Z(L * 0.3, W * 0.3), m.rot, 0.85 * s, {
    postH: 1.85 * s,
    plinth: true,
    addGlowPt: true,
  })

  markFootprint(ctx, B, L, W, m)
  return deckY + h + 2.2 * s
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  const hit = matchMonKey(m.name || '')
  if (!hit && ctx.style !== 'noks') return null
  switch (hit?.key) {
    case 'reconciliation':
      return buildReconciliationHall(ctx, m)
    case 'hospice':
      return buildGrandHospice(ctx, m)
    case 'library':
      return buildMarkLibrary(ctx, m)
    case 'barracks':
      return buildCohortBarracks(ctx, m)
    case 'warehouses':
      return buildLivenWarehouses(ctx, m)
    case 'morenlage_granary':
      return buildMorenlageGranaryCourts(ctx, m)
    case 'morenlage_scales':
      return buildTownScalesHall(ctx, m, true)
    case 'livelshtein_beacon':
      return buildLivelshteinBeacon(ctx, m)
    case 'livelshtein_shipyard':
      return buildLivelshteinShipyard(ctx, m)
    case 'livelshtein_customs':
    case 'town_customs':
      return buildCustomsHouse(ctx, m)
    case 'lauenrit_fort':
      return buildLauenritFortress(ctx, m)
    case 'dispatch_wall':
      return buildDispatchWall(ctx, m)
    case 'border_castle':
      return buildBorderCastleKeep(ctx, m)
    case 'watchtower':
      return buildPostWatchtower(ctx, m)
    case 'winter_post':
      return buildWinterPostStation(ctx, m)
    case 'road_hospice':
      return buildBrotherhoodHospice(ctx, m)
    case 'town_hall':
      return buildTownScalesHall(ctx, m, false)
    case 'grain_warehouse':
      return buildGrainWarehouse(ctx, m)
    case 'wayside_inn':
      return buildWaysidePostInn(ctx, m)
    default:
      return null
  }
}

/** Расстояние до проезжей части всех дорог */
function nearAnyRoad(ctx: CityCustomCtx, x: number, z: number, pad: number): boolean {
  for (const q of ctx.roads) {
    const r = q.r
    const lim = q.w * 0.5 + pad
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1]
      const b = r[i]
      const dx = b[0] - a[0]
      const dz = b[1] - a[1]
      const l2 = dx * dx + dz * dz
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0
      if (Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < lim) return true
    }
  }
  return false
}

/** Расстояние до мостов */
function nearAnyBridge(ctx: CityCustomCtx, x: number, z: number, pad: number): boolean {
  for (const B of ctx.bridges) {
    const px = x - B.a[0]
    const pz = z - B.a[1]
    const d = px * B.ux + pz * B.uz
    if (d < -pad || d > B.L + pad) continue
    if (Math.abs(-px * B.uz + pz * B.ux) < B.w * 0.5 + pad) return true
  }
  return false
}

/** Проверка свободной точки на суше (строго gridAt === 0) */
function isPointFree(ctx: CityCustomCtx, x: number, z: number, minH = 0.25): boolean {
  if (x < 8 || z < 8 || x > ctx.W - 8 || z > ctx.H - 8) return false
  return ctx.gridAt(x, z) === 0 && ctx.heightAt(x, z) >= minH
}

/** Проверка прямоугольного пятна на свободной земле без дорог, мостов, воды и зданий */
function isRectClear(
  ctx: CityCustomCtx,
  x: number,
  z: number,
  rot: number,
  halfL: number,
  halfW: number,
  roadPad: number
): boolean {
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  for (const u of [-halfL, 0, halfL]) {
    for (const v of [-halfW, 0, halfW]) {
      const wx = x + u * c - v * s
      const wz = z + u * s + v * c
      if (!isPointFree(ctx, wx, wz, 0.28)) return false
      if (nearAnyRoad(ctx, wx, wz, roadPad)) return false
      if (nearAnyBridge(ctx, wx, wz, roadPad + 0.8)) return false
    }
  }
  return true
}

/** Деревянно-каменная причальная тумба с верёвкой */
function drawMooringBollard(ctx: CityCustomCtx, x: number, z: number, rot: number, withSack: boolean): void {
  const y = ctx.heightAt(x, z)
  const ch = ctx.chunkAt(x, z)
  ch.solid.cyl(x, y - 0.15, z, 0.55, 0.38, 8, PAL.limestonePlinth)
  ch.solid.cyl(x, y + 0.23, z, 0.24, 0.85, 8, PAL.timberDark)
  ch.solid.cyl(x, y + 0.58, z, 0.29, 0.14, 8, PAL.burlap)
  ch.solid.cyl(x, y + 1.08, z, 0.28, 0.12, 8, PAL.copperDark)
  if (withSack) {
    const F = makeFrame(ctx, x, y, z, rot)
    F.cyl(0.68, 0.2, 0, 0.26, 0.62, 8, PAL.burlap, 0.18)
    F.box(0.68, 0.44, 0.28, 0.18, 0.2, 0.04, PAL.limestoneWarm, 0.2)
  }
  ctx.blockProp(x, z, 0.68)
}

/** Полотняный навес-лавка с весами и товаром */
function drawMarketStall(ctx: CityCustomCtx, x: number, z: number, rot: number, variant: number, withLamp: boolean): void {
  const y = ctx.heightAt(x, z)
  const F = makeFrame(ctx, x, y, z, rot)
  drawCanopy(ctx, F, 0, 0, 0, 3.6, 2.3, 2.35, 0.42, {
    col: PAL.canvas,
    trim: variant % 2 === 0 ? PAL.patina : PAL.copper,
    pillars: false,
    posts: 2,
  })
  // Задние стойки навеса
  for (const su of [-1.62, 1.62]) {
    F.box(su, -1.0, 0, 0.16, 2.75, 0.16, PAL.timber)
  }
  // Прилавок с сукном, мешком и медной чашей весов
  F.box(0, 0.2, 0, 2.9, 0.78, 0.85, PAL.timberLight)
  F.box(-0.7, 0.2, 0.78, 0.85, 0.36, 0.55, variant % 2 === 0 ? PAL.clothBlue : PAL.clothRed, 0.12)
  F.cyl(0.35, 0.2, 0.78, 0.2, 0.38, 8, PAL.copper, 0.26)
  F.cyl(-1.05, -0.45, 0, 0.28, 0.68, 8, PAL.burlap, 0.2)
  F.box(-1.05, -0.18, 0.3, 0.18, 0.2, 0.04, PAL.limestoneWarm)
  if (withLamp) {
    drawDoubleShutterLamp(ctx, F.X(1.62, 1.0), y + 1.4, F.Z(1.62, 1.0), rot, 0.65, {
      postH: 0,
      plinth: false,
      addGlowPt: true,
    })
  }
  ctx.blockProp(x, z, 1.85)
}

/** Укладка известняковых плит мостовой на ровном свободном участке (без блокировки прохода) */
function drawStonePavingPad(ctx: CityCustomCtx, x: number, z: number, rot: number, len = 2.6, wid = 1.6): void {
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const h0 = ctx.heightAt(x, z)
  for (const su of [-len * 0.38, len * 0.38]) {
    for (const sv of [-wid * 0.38, wid * 0.38]) {
      if (Math.abs(ctx.heightAt(x + su * c - sv * s, z + su * s + sv * c) - h0) > 0.32) return
    }
  }
  const ch = ctx.chunkAt(x, z)
  const cols = Math.max(2, Math.round(len / 0.85))
  const rows = Math.max(2, Math.round(wid / 0.78))
  const sw = len / cols - 0.08
  const sd = wid / rows - 0.08
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const lu = -len * 0.5 + (i + 0.5) * (len / cols)
      const lv = -wid * 0.5 + (j + 0.5) * (wid / rows)
      const px = x + lu * c - lv * s
      const pz = z + lu * s + lv * c
      const py = ctx.heightAt(px, pz)
      ch.solid.box(px, py - 0.05, pz, sw, 0.09, sd, (i + j) % 2 === 0 ? PAL.limestoneMid : PAL.wallStone, rot)
    }
  }
}

/** Почтовый столб Братства дорожных огней: цоколь, односторонний указатель (БЕЗ креста!) и медная двухзаслоночная лампа */
function drawPostalMilepost(ctx: CityCustomCtx, x: number, z: number, rot: number, addGlowPt: boolean): void {
  const y = ctx.heightAt(x, z)
  const F = makeFrame(ctx, x, y, z, rot)
  // Известняковая отмостка и цоколь столба
  F.box(0, 0, -0.04, 1.25, 0.1, 1.25, PAL.wallStone)
  F.box(0, 0, 0.04, 0.7, 0.42, 0.7, PAL.limestonePlinth)
  F.cyl(0, 0, 0.46, 0.14, 2.75, 8, PAL.timberDark, 0.11)
  // Медный почтовый ящик корешков сбоку от столба
  F.box(0.18, 0, 1.25, 0.28, 0.42, 0.24, PAL.copperDark)
  F.box(0.24, 0, 1.55, 0.34, 0.08, 0.28, PAL.patina)
  // Односторонняя дорожная планка-указатель (+u, НЕ крестовина!)
  F.box(0.56, 0, 2.38, 0.96, 0.26, 0.07, PAL.timberLight)
  F.box(0.6, 0.03, 2.43, 0.72, 0.16, 0.04, PAL.limestoneWarm)
  // Компактная двухзаслоночная медная лампа на вершине столба
  drawDoubleShutterLamp(ctx, x, y + 3.21, z, rot, 0.74, { postH: 0, plinth: false, addGlowPt })
  ctx.blockProp(x, z, 0.65)
}

/** Особенности поселений Ноксворда: каменные мостовые, столбы Братства дорожных огней, почтовые столбы, причальные тумбы и лавки */
export function buildCountryFeatures(ctx: CityCustomCtx): void {
  const slug = slugOfSeed(ctx.seedName)
  if (slug !== 'verendorf' && ctx.style !== 'noks') return

  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 7393)
  const lampPts: P2[] = []
  const postPts: P2[] = []
  const glowCap = ctx.mobile ? 780 : 1080
  const maxLamps = ctx.mobile ? 28 : 54
  const maxPosts = ctx.mobile ? 8 : 16

  const tryPlaceRoadLamp = (x: number, z: number, rot: number, scale = 0.96, minSep = 16): boolean => {
    if (lampPts.length >= maxLamps || ctx.glows.length >= glowCap) return false
    if (!isPointFree(ctx, x, z, 0.28)) return false
    if (nearAnyRoad(ctx, x, z, 0.35) || nearAnyBridge(ctx, x, z, 0.8)) return false
    if (lampPts.some((p) => Math.hypot(p[0] - x, p[1] - z) < minSep)) return false
    lampPts.push([x, z])
    const y = ctx.heightAt(x, z)
    ctx.chunkAt(x, z).solid.box(x, y - 0.04, z, 1.05, 0.08, 1.05, PAL.wallStone, rot)
    drawDoubleShutterLamp(ctx, x, y, z, rot, scale, { postH: 2.55, plinth: true, addGlowPt: true })
    ctx.blockProp(x, z, 0.52)
    return true
  }

  // 1. Дорожные столбы Братства у мостов (подходы к мостам + при отсутствии свободного берега — на устоях моста)
  for (const br of ctx.bridges) {
    const px = -br.uz
    const pz = br.ux
    const rot = Math.atan2(br.uz, br.ux)
    for (const [d, yEnd] of [
      [-1.4, br.ya],
      [br.L + 1.4, br.yb],
    ] as const) {
      for (const sd of [-1, 1]) {
        const ax = br.a[0] + br.ux * d + px * sd * (br.w * 0.5 + 0.95)
        const az = br.a[1] + br.uz * d + pz * sd * (br.w * 0.5 + 0.95)
        if (!tryPlaceRoadLamp(ax, az, rot, 1.0, 4.0) && ctx.glows.length < glowCap) {
          // Устанавливаем компактную лампу Братства прямо на каменный торец парапета моста
          const dPier = d < 0 ? 0.35 : br.L - 0.35
          const bx = br.a[0] + br.ux * dPier + px * sd * (br.w * 0.5 - 0.22)
          const bz = br.a[1] + br.uz * dPier + pz * sd * (br.w * 0.5 - 0.22)
          drawDoubleShutterLamp(ctx, bx, yEnd + 1.2, bz, rot, 0.78, { postH: 0.45, plinth: false, addGlowPt: true })
        }
      }
    }
  }

  // 2. Дорожные столбы Братства и каменная мостовая по краям площадей и вдоль дорог
  for (const sq of ctx.squares) {
    const c = ctx.centerOf(sq)
    for (let i = 0; i < sq.length; i += 2) {
      const p = sq[i]
      const lx = p[0] + (c[0] - p[0]) * 0.14
      const lz = p[1] + (c[1] - p[1]) * 0.14
      tryPlaceRoadLamp(lx, lz, Math.atan2(c[1] - lz, c[0] - lx), 0.98, 10)
    }
    // Плиты каменной мостовой вдоль сторон площади
    const maxPads = ctx.mobile ? 4 : 8
    let pads = 0
    for (let i = 0; i < sq.length && pads < maxPads; i++) {
      const a = sq[i]
      const b = sq[(i + 1) % sq.length]
      const mx = (a[0] + b[0]) * 0.5
      const mz = (a[1] + b[1]) * 0.5
      const px = mx + (c[0] - mx) * 0.18
      const pz = mz + (c[1] - mz) * 0.18
      const rot = Math.atan2(b[1] - a[1], b[0] - a[0])
      if (isRectClear(ctx, px, pz, rot, 1.35, 0.85, 0.25)) {
        drawStonePavingPad(ctx, px, pz, rot, 2.5, 1.55)
        pads++
      }
    }
  }

  const roadStep = ctx.mobile ? 38 : 26
  for (const rd of ctx.roads) {
    let acc = 10
    for (let i = 1; i < rd.r.length; i++) {
      const a = rd.r[i - 1]
      const b = rd.r[i]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (len < 2) continue
      const ux = (b[0] - a[0]) / len
      const uz = (b[1] - a[1]) / len
      const rot = Math.atan2(uz, ux)
      for (let t = roadStep - acc; t < len; t += roadStep) {
        const mx = a[0] + ux * t
        const mz = a[1] + uz * t
        if (Math.hypot(mx - ctx.center[0], mz - ctx.center[1]) > ctx.radius * 1.25) continue
        const sd = (lampPts.length + postPts.length) % 2 === 0 ? 1 : -1
        const off = rd.w * 0.5 + 1.55
        const px = mx - uz * off * sd
        const pz = mz + ux * off * sd

        // Чередуем придорожные почтовые столбы Братства и обычные дорожные фонари
        if (
          postPts.length < maxPosts &&
          (lampPts.length + postPts.length) % 3 === 1 &&
          isRectClear(ctx, px, pz, rot, 0.85, 0.85, 0.45) &&
          !postPts.some((p) => Math.hypot(p[0] - px, p[1] - pz) < 28) &&
          !lampPts.some((p) => Math.hypot(p[0] - px, p[1] - pz) < 12)
        ) {
          postPts.push([px, pz])
          drawPostalMilepost(ctx, px, pz, rot, ctx.glows.length < glowCap)
        } else {
          tryPlaceRoadLamp(px, pz, rot, 0.95, 18)
        }
      }
      acc = (acc + len) % roadStep
    }
  }

  // 3. Деревянно-каменные причальные тумбы вдоль речных и морских берегов (gridAt === 0)
  const bollards: P2[] = []
  const maxBollards = ctx.mobile ? 18 : 34
  for (const rv of ctx.rivers) {
    let distAcc = 0
    for (let i = 1; i < rv.r.length && bollards.length < maxBollards; i++) {
      const a = rv.r[i - 1]
      const b = rv.r[i]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (len < 1) continue
      const ux = (b[0] - a[0]) / len
      const uz = (b[1] - a[1]) / len
      const nx = -uz
      const nz = ux
      for (let t = 0; t < len && bollards.length < maxBollards; t += 4.5) {
        distAcc += 4.5
        if (distAcc < 8.5) continue
        const rx = a[0] + ux * t
        const rz = a[1] + uz * t
        if (Math.hypot(rx - ctx.center[0], rz - ctx.center[1]) > ctx.radius * 1.15) continue
        for (const sd of [-1, 1]) {
          for (const off of [rv.w * 0.5 + 1.8, rv.w * 0.5 + 3.0, rv.w * 0.5 + 4.4]) {
            const bx = rx + nx * sd * off
            const bz = rz + nz * sd * off
            if (!isPointFree(ctx, bx, bz, 0.15)) continue
            if (nearAnyRoad(ctx, bx, bz, 0.6) || nearAnyBridge(ctx, bx, bz, 2.2)) continue
            if (bollards.some((p) => Math.hypot(p[0] - bx, p[1] - bz) < 8.5)) continue
            if (lampPts.some((p) => Math.hypot(p[0] - bx, p[1] - bz) < 2.0)) continue
            bollards.push([bx, bz])
            drawMooringBollard(ctx, bx, bz, Math.atan2(uz, ux), bollards.length % 3 === 0)
            distAcc = 0
            break
          }
        }
      }
    }
  }

  // Причальные тумбы и фонари на морской набережной (Ливельштейн, рыбацкие посёлки)
  if (ctx.hasWater && ctx.waters.length) {
    const seaStep = ctx.mobile ? 18 : 12
    for (let x = 16; x < ctx.W - 16 && bollards.length < maxBollards; x += seaStep) {
      for (let z = 16; z < ctx.H - 16 && bollards.length < maxBollards; z += seaStep) {
        if (Math.hypot(x - ctx.center[0], z - ctx.center[1]) > ctx.radius * 1.05) continue
        if (!isPointFree(ctx, x, z, 0.12)) continue
        const h = ctx.heightAt(x, z)
        if (h > 2.2 || nearAnyRoad(ctx, x, z, 0.8) || nearAnyBridge(ctx, x, z, 2.0)) continue
        let waterAng: number | null = null
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2
          if (ctx.heightAt(x + Math.cos(a) * 7, z + Math.sin(a) * 7) < -0.35) {
            waterAng = a
            break
          }
        }
        if (waterAng === null) continue
        if (bollards.some((p) => Math.hypot(p[0] - x, p[1] - z) < 10)) continue
        if (lampPts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3.0)) continue
        bollards.push([x, z])
        drawMooringBollard(ctx, x, z, waterAng, bollards.length % 2 === 0)
      }
    }
  }

  // 4. Полотняные навесы-лавки вдоль площади и речной набережной (gridAt === 0)
  const stalls: P2[] = []
  const maxStalls = ctx.mobile ? 6 : 12
  const tryPlaceStall = (x: number, z: number, rot: number): boolean => {
    if (stalls.length >= maxStalls) return false
    if (!isRectClear(ctx, x, z, rot, 2.0, 1.35, 0.65)) return false
    if (stalls.some((p) => Math.hypot(p[0] - x, p[1] - z) < 11)) return false
    if (lampPts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.6)) return false
    if (postPts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.6)) return false
    if (bollards.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.6)) return false
    stalls.push([x, z])
    drawStonePavingPad(ctx, x, z, rot, 3.6, 2.3)
    drawMarketStall(ctx, x, z, rot, stalls.length, ctx.glows.length < glowCap && stalls.length % 2 === 1)
    return true
  }

  // Лавки по периметру площадей
  for (const sq of ctx.squares) {
    const c = ctx.centerOf(sq)
    for (let i = 0; i < sq.length && stalls.length < maxStalls; i++) {
      const a = sq[i]
      const b = sq[(i + 1) % sq.length]
      const mx = (a[0] + b[0]) * 0.5
      const mz = (a[1] + b[1]) * 0.5
      const sx = mx + (c[0] - mx) * 0.24
      const sz = mz + (c[1] - mz) * 0.24
      const rot = Math.atan2(c[1] - mz, c[0] - mx) - Math.PI / 2
      tryPlaceStall(sx, sz, rot)
    }
  }

  // Лавки вдоль свободной речной набережной
  for (const rv of ctx.rivers) {
    for (let i = 1; i < rv.r.length && stalls.length < maxStalls; i++) {
      const a = rv.r[i - 1]
      const b = rv.r[i]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (len < 4) continue
      const ux = (b[0] - a[0]) / len
      const uz = (b[1] - a[1]) / len
      const mx = (a[0] + b[0]) * 0.5
      const mz = (a[1] + b[1]) * 0.5
      if (Math.hypot(mx - ctx.center[0], mz - ctx.center[1]) > ctx.radius * 0.95) continue
      const sd = (i + Math.floor(R() * 2)) % 2 === 0 ? 1 : -1
      const off = rv.w * 0.5 + 5.2
      const rot = Math.atan2(uz, ux) + (sd > 0 ? 0 : Math.PI)
      tryPlaceStall(mx - uz * off * sd, mz + ux * off * sd, rot)
    }
  }
}

const _moduleCheck: Country3dModule = {
  customMonSize,
  buildCustomLandmark,
  buildCountryFeatures,
}
void _moduleCheck
