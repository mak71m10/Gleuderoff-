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
} as const

type NoksMonKey = 'reconciliation' | 'hospice' | 'library' | 'barracks' | 'warehouses'

const MON_SPECS: readonly { key: NoksMonKey; match: RegExp; size: [number, number] }[] = [
  { key: 'reconciliation', match: /палата.*сверки|двор.*сверки/i, size: [40, 24] },
  { key: 'hospice', match: /великий приют|дорожных огней|дом света/i, size: [44, 24] },
  { key: 'library', match: /библиотек|книгохранилищ.*марок/i, size: [38, 30] },
  { key: 'barracks', match: /казарм.*когорт|верендорфск.*когорт/i, size: [50, 40] },
  { key: 'warehouses', match: /лоцманск.*склад|склад.*ливен/i, size: [30, 13] },
]

function matchMonKey(name: string): { key: NoksMonKey; size: [number, number] } | null {
  for (const spec of MON_SPECS) {
    if (spec.match.test(name)) return { key: spec.key, size: spec.size }
  }
  return null
}

/** Размеры особых зданий Верендорфа (не больше MON_SIZE[kind]) */
export function customMonSize(name: string, _N: number, style: string): [number, number] | null {
  if (style !== 'noks') return null
  const hit = matchMonKey(name)
  return hit ? [hit.size[0], hit.size[1]] : null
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

/** Особенности Верендорфа: столбы Братства дорожных огней с медными двухзаслоночными лампами, причальные тумбы и полотняные лавки */
export function buildCountryFeatures(ctx: CityCustomCtx): void {
  const slug = slugOfSeed(ctx.seedName)
  if (slug !== 'verendorf' && ctx.style !== 'noks') return

  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 7393)
  const lampPts: P2[] = []
  const glowCap = ctx.mobile ? 780 : 1080
  const maxLamps = ctx.mobile ? 28 : 54

  const tryPlaceRoadLamp = (x: number, z: number, rot: number, scale = 0.96, minSep = 16): boolean => {
    if (lampPts.length >= maxLamps || ctx.glows.length >= glowCap) return false
    if (!isPointFree(ctx, x, z, 0.28)) return false
    if (nearAnyRoad(ctx, x, z, 0.35) || nearAnyBridge(ctx, x, z, 0.8)) return false
    if (lampPts.some((p) => Math.hypot(p[0] - x, p[1] - z) < minSep)) return false
    lampPts.push([x, z])
    const y = ctx.heightAt(x, z)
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

  // 2. Дорожные столбы Братства вдоль основных дорог и по краям площадей
  for (const sq of ctx.squares) {
    const c = ctx.centerOf(sq)
    for (let i = 0; i < sq.length; i += 2) {
      const p = sq[i]
      const lx = p[0] + (c[0] - p[0]) * 0.14
      const lz = p[1] + (c[1] - p[1]) * 0.14
      tryPlaceRoadLamp(lx, lz, Math.atan2(c[1] - lz, c[0] - lx), 0.98, 10)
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
      for (let t = roadStep - acc; t < len; t += roadStep) {
        const mx = a[0] + ux * t
        const mz = a[1] + uz * t
        if (Math.hypot(mx - ctx.center[0], mz - ctx.center[1]) > ctx.radius * 1.25) continue
        const sd = lampPts.length % 2 === 0 ? 1 : -1
        const off = rd.w * 0.5 + 1.55
        tryPlaceRoadLamp(mx - uz * off * sd, mz + ux * off * sd, Math.atan2(uz, ux), 0.95, 18)
      }
      acc = (acc + len) % roadStep
    }
  }

  // 3. Деревянно-каменные причальные тумбы вдоль обоих берегов реки (gridAt === 0)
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

  // 4. Полотняные навесы-лавки вдоль площади и речной набережной (gridAt === 0)
  const stalls: P2[] = []
  const maxStalls = ctx.mobile ? 6 : 12
  const tryPlaceStall = (x: number, z: number, rot: number): boolean => {
    if (stalls.length >= maxStalls) return false
    if (!isRectClear(ctx, x, z, rot, 2.0, 1.35, 0.65)) return false
    if (stalls.some((p) => Math.hypot(p[0] - x, p[1] - z) < 11)) return false
    if (lampPts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.6)) return false
    if (bollards.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.6)) return false
    stalls.push([x, z])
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
