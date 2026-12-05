import type { BucketLike, CityCustomCtx, Country3dModule, CustomMonInfo, P2, V3 } from './customCtx'

const slugOfSeed = (seedName: string): string => seedName.replace(/^map-city-/, '').toLowerCase()

/** Палитра Гор Века (ансамбль Лхасы и Обет дороги — белёные откосы, красный зал монастырей, сланец, тёмное дерево, золотой свет Обета) */
const PAL = {
  lime: '#eee1c5',
  limeMid: '#e5d6b6',
  limeBright: '#f3ead4',
  limeShade: '#d4c39e',
  crimson: '#752f33',
  crimsonBright: '#8a3236',
  crimsonDark: '#5b2226',
  slate: '#465b6a',
  slateDark: '#374d49',
  slateMid: '#556975',
  stone: '#7a7e82',
  stoneLight: '#979a9c',
  stoneDark: '#565a5e',
  timber: '#614426',
  timberDark: '#4a321e',
  timberLight: '#7b5834',
  gold: '#edcc83',
  brass: '#c99b44',
  salt: '#f4efe6',
  burlap: '#c4ae82',
  wool: '#e8e0cf',
  woolDyed: '#7a3538',
  steinerTrim: '#655776',
  hay: '#d4bd72',
  hempA: '#c9b078',
  hempB: '#6a4630',
  clayPot: '#b06444',
  herb: '#4f7342',
  herbBright: '#618850',
  leather: '#6d3f26',
  iron: '#2d3136',
  water: '#3c6e80',
  ember: '#e87830',
} as const

type VekaMonKey =
  | 'dalenberg_monastery'
  | 'dalenberg_books'
  | 'dalenberg_terraces'
  | 'dalenberg_packyard'
  | 'korfeld_courtyard'
  | 'korfeld_salt_warehouses'
  | 'korfeld_outpost'
  | 'korenburg_garrison'
  | 'korenburg_market_canopy'
  | 'korenburg_east_gate'
  | 'holtsshtein_shelter'
  | 'oberbruk_bridge'
  | 'untererburg_fork'
  | 'gertal_outpost'
  | 'roiinbah_herbs'
  | 'lininfeld_mill'
  | 'zonindorf_poles'
  | 'rostal_ropewalk'
  | 'ostengard_sheds'
  | 'badshtadt_washyard'
  | 'elmhaim_shingles'
  | 'amerveiler_windbreaks'
  | 'norenlage_paddocks'
  | 'orberg_kilns'
  | 'korintal_granary'
  | 'vedenberg_watch'
  | 'dornelgard_harness'
  | 'kirhelburg_lamps'
  | 'generic_vow_post'

const MON_SPECS: readonly { key: VekaMonKey; match: RegExp; size: [number, number] }[] = [
  // Столица Дальенберг
  { key: 'dalenberg_monastery', match: /ступенчат.*монастыр.*красной кровл|монастыр.*красной кровл/i, size: [40, 22] },
  { key: 'dalenberg_books', match: /красн.*зал путев.*книг/i, size: [20, 14] },
  { key: 'dalenberg_terraces', match: /бел.*гостев.*террас/i, size: [20, 14] },
  { key: 'dalenberg_packyard', match: /вьючн.*двор под ступен/i, size: [20, 14] },
  // Город Корфельд
  { key: 'korfeld_courtyard', match: /при[её]мн.*двор ротман|двор ротманов/i, size: [20, 14] },
  { key: 'korfeld_salt_warehouses', match: /солян.*склад/i, size: [28, 13] },
  { key: 'korfeld_outpost', match: /застава солян.*тракт/i, size: [20, 14] },
  // Город Коренбург
  { key: 'korenburg_garrison', match: /гарнизон.*монастырск.*двор.*коренбург/i, size: [34, 18] },
  { key: 'korenburg_market_canopy', match: /торгов.*навес шерст/i, size: [20, 14] },
  { key: 'korenburg_east_gate', match: /восточн.*ворота коренбург/i, size: [20, 14] },
  // Ключевые посты и речные поселения
  { key: 'holtsshtein_shelter', match: /резервн.*приют.*лежан/i, size: [17, 12] },
  { key: 'oberbruk_bridge', match: /осевш.*мост обербрук/i, size: [17, 12] },
  { key: 'untererburg_fork', match: /западн.*развилк.*доска рут/i, size: [17, 12] },
  { key: 'gertal_outpost', match: /восточн.*сменн.*застава гертал/i, size: [17, 12] },
  { key: 'roiinbah_herbs', match: /сушильн.*лекарствен.*трав|речн.*настил.*ройинбах/i, size: [17, 12] },
  { key: 'lininfeld_mill', match: /приречн.*мельниц.*лининфельд/i, size: [17, 12] },
  // Остальные 12 горных сёл
  { key: 'zonindorf_poles', match: /смолист.*жерд.*зониндорф/i, size: [17, 12] },
  { key: 'rostal_ropewalk', match: /канатн.*двор.*пеньк.*ростал/i, size: [17, 12] },
  { key: 'ostengard_sheds', match: /два навес.*вьюк.*остенгард/i, size: [17, 12] },
  { key: 'badshtadt_washyard', match: /купальн.*двор шерст.*бадштадт/i, size: [17, 12] },
  { key: 'elmhaim_shingles', match: /дверн.*щеп.*бир.*эльмхайм/i, size: [17, 12] },
  { key: 'amerveiler_windbreaks', match: /ветрозащитн.*террас.*амервейлер/i, size: [17, 12] },
  { key: 'norenlage_paddocks', match: /карманн.*загон.*норенлаг/i, size: [17, 12] },
  { key: 'orberg_kilns', match: /гончарн.*печ.*орберг/i, size: [17, 12] },
  { key: 'korintal_granary', match: /амбар овса.*весов.*коринтал/i, size: [22, 12] },
  { key: 'vedenberg_watch', match: /дозорн.*пост.*веденберг/i, size: [17, 12] },
  { key: 'dornelgard_harness', match: /ременно-скобян.*дорнельгард/i, size: [17, 12] },
  { key: 'kirhelburg_lamps', match: /мастерск.*ламп.*кирхельбург/i, size: [17, 12] },
  // Безопасный fallback
  { key: 'generic_vow_post', match: /дорожн.*приют.*застава обета/i, size: [17, 12] },
]

function matchMonKey(name: string): { key: VekaMonKey; size: [number, number] } | null {
  for (const spec of MON_SPECS) {
    if (spec.match.test(name)) return { key: spec.key, size: spec.size }
  }
  return null
}

/** Размеры особых зданий Гор Века (строго не больше MON_SIZE[kind]) */
export function customMonSize(name: string, _N: number, style: string): [number, number] | null {
  if (style !== 'veka') return null
  const hit = matchMonKey(name)
  return hit ? [hit.size[0], hit.size[1]] : null
}

// ============================================================================
// ЛОКАЛЬНЫЕ КООРДИНАТЫ И БАЗОВЫЕ ПРИМИТИВЫ ЛХАСЫ И ОБЕТА (СТРОГО БЕЗ КРЕСТОВ!)
// ============================================================================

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
    if (addPt && ctx.glows.length < 960) ctx.glows.push(wx, y + dy + sy * 0.5, wz)
  }

  const glowCyl = (u: number, v: number, dy: number, r: number, h: number, n: number, addPt = false): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).glow.cyl(wx, y + dy, wz, r, h, n, '#ffffff', r)
    if (addPt && ctx.glows.length < 960) ctx.glows.push(wx, y + dy + h * 0.5, wz)
  }

  return { X, Z, P, box, cyl, glow, glowCyl, x, y, z, rot }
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

function pushRoofQuad(roof: BucketLike, A: V3, B: V3, D: V3, E: V3, col: string, k = 1): void {
  const uva = [A[0] / 2.4, A[2] / 2.4, B[0] / 2.4, B[2] / 2.4, D[0] / 2.4, D[2] / 2.4]
  const uvb = [A[0] / 2.4, A[2] / 2.4, D[0] / 2.4, D[2] / 2.4, E[0] / 2.4, E[2] / 2.4]
  roof.tri(A, B, D, col, k, uva)
  roof.tri(A, D, E, col, k, uvb)
}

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

function isPointFree(ctx: CityCustomCtx, x: number, z: number, minH = 0.25): boolean {
  if (x < 8 || z < 8 || x > ctx.W - 8 || z > ctx.H - 8) return false
  return ctx.gridAt(x, z) === 0 && ctx.heightAt(x, z) >= minH
}

function isRectClear(
  ctx: CityCustomCtx,
  x: number,
  z: number,
  rot: number,
  halfL: number,
  halfW: number,
  roadPad = 0.65,
  minH = 0.28
): boolean {
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  for (const u of [-halfL, 0, halfL]) {
    for (const v of [-halfW, 0, halfW]) {
      const wx = x + u * c - v * s
      const wz = z + u * s + v * c
      if (!isPointFree(ctx, wx, wz, minH)) return false
      if (nearAnyRoad(ctx, wx, wz, roadPad)) return false
      if (nearAnyBridge(ctx, wx, wz, roadPad + 0.8)) return false
    }
  }
  return true
}

function markFootprint(ctx: CityCustomCtx, B: Frame, L: number, W: number, m: CustomMonInfo): void {
  ctx.fillLine(
    [
      [B.X(-L * 0.48, 0), B.Z(-L * 0.48, 0)],
      [B.X(L * 0.48, 0), B.Z(L * 0.48, 0)],
    ],
    W * 0.96,
    m.i + 1
  )
}

/** Наклонный тибетский откос (трапециевидный корпус Поталы: шире у основания, сужается кверху) */
function drawBatteredBlock(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  su: number,
  sy: number,
  sv: number,
  col: string,
  batter = 0.34,
  friezeCol?: string
): void {
  const ch = ctx.chunkAt(F.X(u, v), F.Z(u, v))
  const hu0 = su * 0.5
  const hv0 = sv * 0.5
  const hu1 = Math.max(0.4, hu0 - batter)
  const hv1 = Math.max(0.4, hv0 - batter)

  const b0 = F.P(u - hu0, v - hv0, dy)
  const b1 = F.P(u + hu0, v - hv0, dy)
  const b2 = F.P(u + hu0, v + hv0, dy)
  const b3 = F.P(u - hu0, v + hv0, dy)
  const t0 = F.P(u - hu1, v - hv1, dy + sy)
  const t1 = F.P(u + hu1, v - hv1, dy + sy)
  const t2 = F.P(u + hu1, v + hv1, dy + sy)
  const t3 = F.P(u - hu1, v + hv1, dy + sy)

  ch.solid.quad(b0, b1, t1, t0, col, 0.94)
  ch.solid.quad(b1, b2, t2, t1, col, 1.0)
  ch.solid.quad(b2, b3, t3, t2, col, 0.97)
  ch.solid.quad(b3, b0, t0, t3, col, 1.0)
  ch.solid.quad(t0, t1, t2, t3, PAL.slateDark, 1.02)

  // Тёмный деревянный карниз и фриз Лхасы под кровлей
  const fCol = friezeCol ?? PAL.timber
  F.box(u, v, dy + sy - 0.24, hu1 * 2 + 0.3, 0.24, hv1 * 2 + 0.3, fCol)
  F.box(u, v, dy + sy, hu1 * 2 + 0.45, 0.16, hv1 * 2 + 0.45, PAL.timberDark)
}

/** Двускатная сланцевая/деревянная крыша долины с тёмным коньком и стропилами (без крестов) */
function drawSlateGable(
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
  opts: { alongV?: boolean; eave?: number; rafters?: boolean } = {}
): void {
  const ch = ctx.chunkAt(F.X(u, v), F.Z(u, v))
  const eave = opts.eave ?? 0.38
  const hu = su * 0.5 + eave
  const hv = sv * 0.5 + eave

  if (!opts.alongV) {
    const A = F.P(u - hu, v - hv, dy)
    const B = F.P(u + hu, v - hv, dy)
    const C = F.P(u + hu, v + hv, dy)
    const D = F.P(u - hu, v + hv, dy)
    const R0 = F.P(u - hu, v, dy + rise)
    const R1 = F.P(u + hu, v, dy + rise)
    pushRoofQuad(ch.roof, A, B, R1, R0, roofCol, 0.96)
    pushRoofQuad(ch.roof, C, D, R0, R1, roofCol, 1.02)
    ch.solid.tri(F.P(u - su * 0.5, v - sv * 0.5, dy), F.P(u - su * 0.5, v + sv * 0.5, dy), F.P(u - su * 0.5, v, dy + rise), gableCol, 0.95)
    ch.solid.tri(F.P(u + su * 0.5, v - sv * 0.5, dy), F.P(u + su * 0.5, v, dy + rise), F.P(u + su * 0.5, v + sv * 0.5, dy), gableCol, 0.95)
    F.box(u, v, dy + rise - 0.06, hu * 2 + 0.14, 0.18, 0.24, PAL.timberDark)
  } else {
    const A = F.P(u - hu, v - hv, dy)
    const B = F.P(u - hu, v + hv, dy)
    const C = F.P(u + hu, v + hv, dy)
    const D = F.P(u + hu, v - hv, dy)
    const R0 = F.P(u, v - hv, dy + rise)
    const R1 = F.P(u, v + hv, dy + rise)
    pushRoofQuad(ch.roof, A, B, R1, R0, roofCol, 0.96)
    pushRoofQuad(ch.roof, C, D, R0, R1, roofCol, 1.02)
    ch.solid.tri(F.P(u - su * 0.5, v - sv * 0.5, dy), F.P(u + su * 0.5, v - sv * 0.5, dy), F.P(u, v - sv * 0.5, dy + rise), gableCol, 0.95)
    ch.solid.tri(F.P(u - su * 0.5, v + sv * 0.5, dy), F.P(u, v + sv * 0.5, dy + rise), F.P(u + su * 0.5, v + sv * 0.5, dy), gableCol, 0.95)
    F.box(u, v, dy + rise - 0.06, 0.24, 0.18, hv * 2 + 0.14, PAL.timberDark)
  }

  if (opts.rafters !== false) {
    const n = Math.max(2, Math.floor(su / 2.2))
    for (let i = 0; i < n; i++) {
      const ru = u - su * 0.42 + (su * 0.84 * i) / Math.max(1, n - 1)
      F.box(ru, v + hv * 0.9, dy - 0.08, 0.12, 0.12, 0.48, PAL.timber)
      F.box(ru, v - hv * 0.9, dy - 0.08, 0.12, 0.12, 0.48, PAL.timber)
    }
  }
}

/** Открытый деревянный навес на стойках (для приютов, застав и дворов) */
function drawTimberCanopy(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  su: number,
  sv: number,
  postH: number,
  roofRise: number,
  roofCol: string = PAL.slate,
  opts: { cols?: number; closedBack?: boolean } = {}
): void {
  const cols = Math.max(2, opts.cols ?? 3)
  for (let i = 0; i < cols; i++) {
    const pu = u - su * 0.44 + (su * 0.88 * i) / (cols - 1)
    for (const sd of [-1, 1]) {
      F.box(pu, v + sd * (sv * 0.44), dy, 0.18, postH, 0.18, PAL.timberDark)
    }
  }
  if (opts.closedBack) {
    F.box(u, v - sv * 0.44, dy, su * 0.92, postH, 0.14, PAL.limeMid)
  }
  F.box(u, v, dy + postH - 0.12, su + 0.16, 0.16, sv + 0.16, PAL.timber)
  drawSlateGable(ctx, F, u, v, dy + postH, su, sv, roofRise, roofCol, PAL.timber, { eave: 0.34, rafters: false })
}

/** Тибетское трапециевидное окно с тёмным обрамлением и вертикальными перекладинами (БЕЗ одиночного креста!) */
function drawTibetanWindow(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  w: number,
  h: number,
  lit = true,
  addGlowPt = false,
  alongU = true
): void {
  const wx = F.X(u, v)
  const wz = F.Z(u, v)
  const WF = makeFrame(ctx, wx, F.y + dy, wz, F.rot + (alongU ? 0 : Math.PI / 2))
  // Тёмное трапециевидное обрамление (шире внизу, характерно для Лхасы)
  WF.box(0, 0, 0, w + 0.34, h + 0.18, 0.08, PAL.iron)
  WF.box(0, 0, h + 0.14, w + 0.46, 0.14, 0.14, PAL.crimson)
  WF.box(0, 0, -0.06, w + 0.42, 0.1, 0.16, PAL.timberDark)
  if (lit) {
    WF.glow(0, 0.03, 0.04, w - 0.08, h - 0.06, 0.06, 0, addGlowPt)
  } else {
    WF.box(0, 0.03, 0.04, w - 0.08, h - 0.06, 0.06, PAL.slateDark)
  }
  // Только 2 вертикальные стойки — НИКОГДА крест!
  for (const fx of [-0.18, 0.18]) {
    WF.box(fx * w, 0.05, 0.04, 0.05, h - 0.06, 0.08, PAL.timberDark)
  }
}

/**
 * Вертикальный круглый диск / медальон в плоскости (u, y), смотрящий вдоль ±v (0 крестов).
 * Используется для круглого светильника Знака Обета и золотого солнечного диска Красного зала.
 */
function drawVerticalDisc(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  r: number,
  thick: number,
  segs: number,
  col: string,
  opts?: { glow?: boolean; addPt?: boolean }
): void {
  const ch = ctx.chunkAt(F.X(u, v), F.Z(u, v))
  const bucket = opts?.glow ? ch.glow : ch.solid
  const drawCol = opts?.glow ? '#ffffff' : col
  const halfT = thick * 0.5
  const fc = F.P(u, v + halfT, dy)
  const bc = F.P(u, v - halfT, dy)

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2
    const a1 = ((i + 1) / segs) * Math.PI * 2
    const u0 = u + Math.cos(a0) * r
    const y0 = dy + Math.sin(a0) * r
    const u1 = u + Math.cos(a1) * r
    const y1 = dy + Math.sin(a1) * r

    const f0 = F.P(u0, v + halfT, y0)
    const f1 = F.P(u1, v + halfT, y1)
    const b0 = F.P(u0, v - halfT, y0)
    const b1 = F.P(u1, v - halfT, y1)

    bucket.tri(fc, f0, f1, drawCol)
    bucket.tri(bc, b1, b0, drawCol)
    bucket.quad(f0, b0, b1, f1, drawCol)
  }

  if (opts?.glow && opts?.addPt && ctx.glows.length < 960) {
    ctx.glows.push(F.X(u, v + halfT * 0.5), F.y + dy, F.Z(u, v + halfT * 0.5))
  }
}

/**
 * Ориентированный брус в плоскости (v, y), вытянутый вдоль u на [u0..u1],
 * соединяющий (vA, yA) и (vB, yB) с перпендикулярной полутолщиной halfT (для спиц и лопастей водяного колеса).
 */
function drawVYPrism(
  ctx: CityCustomCtx,
  F: Frame,
  u0: number,
  u1: number,
  vA: number,
  yA: number,
  vB: number,
  yB: number,
  halfT: number,
  col: string
): void {
  const ch = ctx.chunkAt(F.X((u0 + u1) * 0.5, (vA + vB) * 0.5), F.Z((u0 + u1) * 0.5, (vA + vB) * 0.5))
  const dv = vB - vA
  const dy = yB - yA
  const len = Math.hypot(dv, dy) || 1
  const nv = (-dy / len) * halfT
  const ny = (dv / len) * halfT

  const lA1 = F.P(u0, vA + nv, yA + ny)
  const lA2 = F.P(u0, vA - nv, yA - ny)
  const lB2 = F.P(u0, vB - nv, yB - ny)
  const lB1 = F.P(u0, vB + nv, yB + ny)
  const rA1 = F.P(u1, vA + nv, yA + ny)
  const rA2 = F.P(u1, vA - nv, yA - ny)
  const rB2 = F.P(u1, vB - nv, yB - ny)
  const rB1 = F.P(u1, vB + nv, yB + ny)

  ch.solid.quad(lA1, lB1, lB2, lA2, col)
  ch.solid.quad(rA1, rA2, rB2, rB1, col)
  ch.solid.quad(lA1, rA1, rB1, lB1, col)
  ch.solid.quad(lA2, lB2, rB2, rA2, col)
  ch.solid.quad(lA1, lA2, rA2, rA1, col)
  ch.solid.quad(lB1, rB1, rB2, lB2, col)
}

/**
 * Знак Обета (БЕЗ креста!): две открытые створки (влево и вправо) с круглым золотистым светильником между ними.
 * Повторяет геральдический знак openDoor Гор Века.
 */
function drawVowSign(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  rot: number,
  scale = 1.0,
  addGlowPt = true
): void {
  const F = makeFrame(ctx, x, y, z, rot)
  const s = scale
  // Каменная подставка / порог
  F.box(0, 0, 0, 1.55 * s, 0.34 * s, 0.56 * s, PAL.stoneDark)
  F.box(0, 0, 0.34 * s, 1.32 * s, 0.14 * s, 0.44 * s, PAL.timberDark)
  // Две открытые створки, распахнутые наружу под углом (±0.55 рад)
  for (const sd of [-1, 1]) {
    F.box(sd * 0.48 * s, 0.14 * s, 0.48 * s, 0.52 * s, 1.05 * s, 0.09 * s, PAL.crimson, sd * 0.52)
    F.box(sd * 0.48 * s, 0.14 * s, 0.48 * s, 0.56 * s, 0.12 * s, 0.11 * s, PAL.timberDark, sd * 0.52)
    F.box(sd * 0.48 * s, 0.14 * s, 1.42 * s, 0.56 * s, 0.12 * s, 0.11 * s, PAL.timberDark, sd * 0.52)
  }
  // Центральный вертикальный круглый золотистый светильник между створками (БЕЗ креста!)
  F.box(0, 0, 0.48 * s, 0.18 * s, 0.42 * s, 0.18 * s, PAL.brass)
  drawVerticalDisc(ctx, F, 0, 0.04 * s, 1.04 * s, 0.28 * s, 0.14 * s, 14, PAL.brass)
  drawVerticalDisc(ctx, F, 0, 0.04 * s, 1.04 * s, 0.23 * s, 0.17 * s, 14, PAL.gold)
  drawVerticalDisc(ctx, F, 0, 0.04 * s, 1.04 * s, 0.18 * s, 0.2 * s, 12, '#ffffff', {
    glow: true,
    addPt: addGlowPt,
  })
}

/** Тёплый фонарь Обета на стойке или настенном кронштейне (БЕЗ крестов) */
function drawVowLantern(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  rot: number,
  scale = 1.0,
  opts: { postH?: number; plinth?: boolean; addGlowPt?: boolean } = {}
): void {
  const F = makeFrame(ctx, x, y, z, rot)
  const s = scale
  const postH = opts.postH ?? 2.1 * s
  let topY = 0
  if (opts.plinth !== false && postH > 0) {
    F.box(0, 0, -0.06, 0.58 * s, 0.38 * s, 0.58 * s, PAL.stoneDark)
    topY = 0.32 * s
  }
  if (postH > 0) {
    F.box(0, 0, topY, 0.15 * s, postH, 0.15 * s, PAL.timberDark)
    topY += postH
  }
  // Полка, две малые боковые створки, светящийся фонарь и сланцевый козырёк
  F.box(0, 0, topY, 0.44 * s, 0.09 * s, 0.44 * s, PAL.timber)
  const lY = topY + 0.09 * s
  const lH = 0.42 * s
  F.glow(0, 0, lY, 0.28 * s, lH, 0.28 * s, 0, opts.addGlowPt !== false)
  for (const sd of [-1, 1]) {
    F.box(sd * 0.22 * s, 0.06 * s, lY, 0.14 * s, lH, 0.05 * s, PAL.crimson, sd * 0.45)
  }
  F.cyl(0, 0, lY + lH, 0.34 * s, 0.24 * s, 4, PAL.slateDark, 0.08, true, Math.PI / 4)
  F.cyl(0, 0, lY + lH + 0.24 * s, 0.09 * s, 0.12 * s, 8, PAL.gold, 0.03)
}

/** Ниша для мокрой обуви внизу монастырской лестницы (обязательна по брифу) */
function drawShoeNiche(F: Frame, u: number, v: number, dy: number, s = 1.0): void {
  F.box(u, v, dy, 1.9 * s, 1.35 * s, 0.72 * s, PAL.limeMid)
  F.box(u, v + 0.26 * s, dy + 0.1 * s, 1.45 * s, 0.95 * s, 0.28 * s, PAL.iron)
  F.box(u, v + 0.24 * s, dy + 0.52 * s, 1.42 * s, 0.08 * s, 0.32 * s, PAL.timber)
  F.box(u, v, dy + 1.35 * s, 2.05 * s, 0.18 * s, 0.85 * s, PAL.crimson)
  // Пары горной обуви на полке и внизу ниши
  for (const rowDy of [0.16 * s, 0.6 * s]) {
    for (const px of [-0.46, 0, 0.46]) {
      F.box(u + px * s, v + 0.28 * s, dy + rowDy, 0.14 * s, 0.18 * s, 0.26 * s, PAL.leather)
      F.box(u + (px + 0.17) * s, v + 0.28 * s, dy + rowDy, 0.14 * s, 0.18 * s, 0.26 * s, PAL.timberDark)
    }
  }
}

/** Доска дежурных с навесом и висящими щепками с именами (щепки дежурных) */
function drawDutyShingleBoard(F: Frame, u: number, v: number, dy: number, w = 1.8, h = 1.4): void {
  for (const sd of [-1, 1]) {
    F.box(u + sd * (w * 0.44), v, dy, 0.12, h + 0.25, 0.12, PAL.timberDark)
  }
  F.box(u, v, dy + 0.36, w * 0.86, h * 0.68, 0.08, PAL.timber)
  F.box(u, v, dy + h + 0.18, w + 0.24, 0.14, 0.36, PAL.slate)
  // Две открытые боковые створки доски
  for (const sd of [-1, 1]) {
    F.box(u + sd * (w * 0.52), v + 0.12, dy + 0.36, w * 0.24, h * 0.66, 0.06, PAL.crimson, sd * 0.45)
  }
  // Щепки дежурных на доске
  for (let i = 0; i < 4; i++) {
    const su = u - w * 0.28 + (w * 0.56 * i) / 3
    F.box(su, v + 0.06, dy + 0.55, 0.14, 0.42, 0.04, i === 0 ? PAL.gold : PAL.limeBright)
  }
}

/** Штабель сухих поленьев или строевых жердей */
function drawTimberStack(F: Frame, u: number, v: number, dy: number, len = 2.0, wid = 0.85, col: string = PAL.timberLight): void {
  for (let row = 0; row < 3; row++) {
    F.box(u, v, dy + row * 0.24, len - row * 0.15, 0.22, wid - row * 0.12, row % 2 === 0 ? col : PAL.timber)
  }
}

/** Каменная лестница по оси v (с addClimb для прогулки жителей) */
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
  const steps = Math.max(3, Math.round(len / 0.58))
  const stepD = len / steps
  const rise = dy1 - dy0
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps
    const sv = v0 + (v1 - v0) * t
    const sh = Math.max(0.22, rise * ((i + 1) / steps))
    F.box(u, sv, dy0, width, sh, stepD + 0.08, i % 2 === 0 ? PAL.lime : PAL.stoneLight)
  }
  for (const sd of [-1, 1]) {
    F.box(
      u + sd * (width * 0.5 + 0.22),
      (v0 + v1) * 0.5,
      dy0,
      0.38,
      Math.max(0.45, rise * 0.78 + 0.35),
      len + 0.28,
      PAL.limeMid
    )
  }
  if (addClimb) {
    ctx.addClimb(F.X(u, v0), F.Z(u, v0), F.X(u, v1), F.Z(u, v1), width - 0.25, F.y + dy0 + 0.08, F.y + dy1 + 0.08)
  }
}

/** Белёный террасный стилобат, привязанный к перепаду рельефа */
function buildTerraceBase(
  ctx: CityCustomCtx,
  m: CustomMonInfo,
  L: number,
  W: number,
  deckAboveMaxG: number,
  col: string = PAL.limeMid
): { deckY: number; B: Frame } {
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.47, W * 0.47)
  const deckY = maxG + deckAboveMaxG
  const baseH = deckY - (minG - 2.2)
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)
  B.box(0, 0, -baseH, L * 0.96, baseH, W * 0.94, PAL.stoneDark)
  B.box(0, 0, -0.3, L * 0.98, 0.32, W * 0.96, col)
  return { deckY, B }
}

/** Золотой круглый знак и шпиль ганджира над монастырём (0 крестов!) */
function drawGanjiraFinial(F: Frame, u: number, v: number, dy: number, s = 1.0): void {
  F.cyl(u, v, dy, 0.55 * s, 0.24 * s, 12, PAL.brass)
  F.cyl(u, v, dy + 0.24 * s, 0.42 * s, 0.48 * s, 12, PAL.gold, 0.26 * s)
  F.cyl(u, v, dy + 0.72 * s, 0.28 * s, 0.32 * s, 12, PAL.gold, 0.1 * s)
  F.cyl(u, v, dy + 1.04 * s, 0.1 * s, 0.45 * s, 8, PAL.gold, 0.02 * s)
}

// ============================================================================
// 1. СТОЛИЦА ДАЛЬЕНБЕРГ (ЛХАСА / ПОТАЛА + КРАСНЫЙ ЗАЛ + ЦЕПЬ ЛАМП НА ЛЕСТНИЦЕ)
// ============================================================================

/** Ступенчатый монастырь Красной Кровли (Дальенберг) */
function buildRedRoofMonastery(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 34, W / 19)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.47, W * 0.47)
  const deckY = maxG + 0.65 * s
  const baseH = deckY - (minG - 2.4)
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  // Каменное основание террасы
  B.box(0, 0, -baseH, L * 0.96, baseH, W * 0.95, PAL.stoneDark)
  B.box(0, 0, -0.25, L * 0.98, 0.28, W * 0.97, PAL.limeMid)

  // --- ТРИ БЕЛЫЕ СТУПЕНЧАТЫЕ ТЕРРАСЫ (откосы в духе Поталы Лхасы, поднимающиеся к -v) ---
  const t1H = 2.9 * s
  const t1V = -W * 0.11
  const t1L = L * 0.9
  const t1W = W * 0.64
  drawBatteredBlock(ctx, B, 0, t1V, 0, t1L, t1H, t1W, PAL.lime, 0.45 * s)

  // Боковые крылья гостевых откосов с окнами (свечение ночью)
  for (const sd of [-1, 1]) {
    for (const frac of [0.22, 0.36]) {
      drawTibetanWindow(ctx, B, sd * t1L * frac, t1V + t1W * 0.48, 0.95 * s, 1.15 * s, 1.3 * s, true, frac > 0.3 && sd > 0)
    }
  }

  const t2H = 3.1 * s
  const t2V = -W * 0.21
  const t2L = L * 0.72
  const t2W = W * 0.44
  drawBatteredBlock(ctx, B, 0, t2V, t1H, t2L, t2H, t2W, PAL.limeBright, 0.38 * s)
  for (const sd of [-1, 1]) {
    drawTibetanWindow(ctx, B, sd * t2L * 0.34, t2V + t2W * 0.47, t1H + 0.95 * s, 1.1 * s, 1.25 * s, true, false)
  }

  // --- КРАСНЫЙ ЗАЛ РЕЕСТРА ОБЕТА НА ВЕРШИНЕ (Потала, #752f33 + тёмные деревянные карнизы + золотой знак) ---
  const redY = t1H + t2H
  const redH = 4.3 * s
  const redL = L * 0.44
  const redW = W * 0.32
  const redV = -W * 0.27
  drawBatteredBlock(ctx, B, 0, redV, redY, redL, redH, redW, PAL.crimson, 0.32 * s, PAL.timberDark)

  // Золотой фриз Обета под карнизом Красного зала + гладкий вертикальный золотой диск на фронтоне (0 крестов!)
  B.box(0, redV + redW * 0.48, redY + redH - 0.55 * s, redL * 0.88, 0.22 * s, 0.12 * s, PAL.gold)
  drawVerticalDisc(ctx, B, 0, redV + redW * 0.51, redY + redH - 0.72 * s, 0.62 * s, 0.16 * s, 16, PAL.gold)
  for (const sd of [-1, 1]) {
    drawTibetanWindow(ctx, B, sd * redL * 0.27, redV + redW * 0.47, redY + 1.15 * s, 1.2 * s, 1.55 * s, true, sd < 0)
    // Позолоченные цилиндрические навершия-гьялцэны по краям кровли (БЕЗ крестов)
    B.cyl(sd * redL * 0.38, redV, redY + redH + 0.16 * s, 0.3 * s, 0.95 * s, 8, PAL.gold, 0.24 * s)
  }
  drawGanjiraFinial(B, 0, redV, redY + redH + 0.16 * s, 1.15 * s)
  // Красный портал входа в Зал реестра наверху лестницы + Знак Обета
  B.glow(0, redV + redW * 0.47, redY + 0.35 * s, 1.75 * s, 2.35 * s, 0.14 * s, 0, true)
  drawVowSign(ctx, B.X(0, redV + redW * 0.5 + 0.45 * s), deckY + redY + 2.75 * s, B.Z(0, redV + redW * 0.5 + 0.45 * s), m.rot, 0.72 * s, true)

  // --- ШИРОКАЯ ПАРАДНАЯ ЛЕСТНИЦА С ПРОМЕЖУТОЧНЫМИ ПЛОЩАДКАМИ ОТ ПОДНОЖИЯ К КРАСНОМУ ЗАЛУ ---
  const stairW = Math.min(4.2 * s, L * 0.16)
  const vFoot = W * 0.49
  const vLand1 = W * 0.24
  const vLand1End = W * 0.16
  const vLand2 = 0.02 * W
  const vLand2End = -0.05 * W
  const vTop = redV + redW * 0.5 + 0.15 * s

  const dyLand1 = t1H * 0.55
  const dyLand2 = t1H + t2H * 0.48
  const dyTop = redY

  const footGroundDy = ctx.heightAt(B.X(0, vFoot), B.Z(0, vFoot)) - deckY - 0.08
  drawStoneStair(ctx, B, 0, vFoot, vLand1, Math.min(-0.15, footGroundDy), dyLand1, stairW, true)
  // Площадка 1
  B.box(0, (vLand1 + vLand1End) * 0.5, 0, stairW + 0.9 * s, dyLand1, Math.abs(vLand1 - vLand1End) + 0.3, PAL.limeMid)
  ctx.addClimb(B.X(0, vLand1), B.Z(0, vLand1), B.X(0, vLand1End), B.Z(0, vLand1End), stairW - 0.2, deckY + dyLand1 + 0.08, deckY + dyLand1 + 0.08)

  drawStoneStair(ctx, B, 0, vLand1End, vLand2, dyLand1, dyLand2, stairW * 0.92, true)
  // Площадка 2
  B.box(0, (vLand2 + vLand2End) * 0.5, 0, stairW + 0.7 * s, dyLand2, Math.abs(vLand2 - vLand2End) + 0.3, PAL.limeBright)
  ctx.addClimb(B.X(0, vLand2), B.Z(0, vLand2), B.X(0, vLand2End), B.Z(0, vLand2End), stairW - 0.3, deckY + dyLand2 + 0.08, deckY + dyLand2 + 0.08)

  drawStoneStair(ctx, B, 0, vLand2End, vTop, dyLand2, dyTop, stairW * 0.85, true)

  // --- ЦЕПЬ ТЁПЛЫХ ЛАМП ВДОЛЬ ВСЕЙ ЛЕСТНИЦЫ (ярко светящихся ночью!) ---
  const lampStops: [number, number][] = [
    [vFoot - 0.4 * s, Math.max(-0.1, footGroundDy + 0.25)],
    [(vFoot + vLand1) * 0.5, dyLand1 * 0.55],
    [vLand1, dyLand1 + 0.15],
    [(vLand1End + vLand2) * 0.5, (dyLand1 + dyLand2) * 0.52],
    [vLand2, dyLand2 + 0.15],
    [(vLand2End + vTop) * 0.5, (dyLand2 + dyTop) * 0.52],
    [vTop + 0.25 * s, dyTop + 0.15],
  ]
  for (let i = 0; i < lampStops.length; i++) {
    const [lv, lDy] = lampStops[i]
    for (const sd of [-1, 1]) {
      const lu = sd * (stairW * 0.5 + 0.32 * s)
      drawVowLantern(ctx, B.X(lu, lv), deckY + lDy, B.Z(lu, lv), m.rot, 0.76 * s, {
        postH: 0.75 * s,
        plinth: true,
        addGlowPt: true,
      })
    }
  }

  // --- НИША МОКРОЙ ОБУВИ У ПОДНОЖИЯ ЛЕСТНИЦЫ + ГЛАВНЫЙ ЗНАК ОБЕТА ---
  drawShoeNiche(B, -stairW * 0.5 - 1.65 * s, vFoot - 0.75 * s, 0, 0.9 * s)
  drawVowSign(ctx, B.X(stairW * 0.5 + 1.55 * s, vFoot - 0.65 * s), deckY, B.Z(stairW * 0.5 + 1.55 * s, vFoot - 0.65 * s), m.rot, 1.05 * s, true)

  markFootprint(ctx, B, L, W, m)
  return deckY + redY + redH + 1.65 * s
}

/** Красный зал путевых книг / палата настоятельницы Ирмы Эренвальд (Дальенберг) */
function buildRedBookHall(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 17, W / 12)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.42 * s)

  const hL = L * 0.82
  const hW = W * 0.52
  const hv = -W * 0.14
  drawBatteredBlock(ctx, B, 0, hv, 0, hL, 2.3 * s, hW, PAL.lime, 0.24 * s)
  drawBatteredBlock(ctx, B, 0, hv, 2.3 * s, hL * 0.86, 2.6 * s, hW * 0.86, PAL.crimson, 0.22 * s, PAL.timberDark)
  drawGanjiraFinial(B, 0, hv, 4.9 * s + 0.16 * s, 0.85 * s)

  for (const sd of [-1, 1]) {
    drawTibetanWindow(ctx, B, sd * hL * 0.26, hv + hW * 0.44, 2.85 * s, 1.05 * s, 1.2 * s, true, sd > 0)
  }
  B.glow(0, hv + hW * 0.49, 0.25 * s, 1.5 * s, 1.85 * s, 0.12 * s, 0, true)

  drawStoneStair(ctx, B, 0, W * 0.46, hv + hW * 0.5, -0.35, 0, 2.8 * s, true)
  drawShoeNiche(B, -L * 0.3, W * 0.26, 0, 0.72 * s)
  drawDutyShingleBoard(B, L * 0.3, W * 0.24, 0, 1.85 * s, 1.35 * s)
  drawVowSign(ctx, B.X(0, W * 0.36), deckY, B.Z(0, W * 0.36), m.rot, 0.85 * s, true)

  markFootprint(ctx, B, L, W, m)
  return deckY + 6.0 * s
}

/** Белые гостевые террасы (Дальенберг) */
function buildWhiteGuestTerraces(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 17, W / 12)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.38 * s)

  drawBatteredBlock(ctx, B, 0, W * 0.04, 0, L * 0.86, 2.4 * s, W * 0.48, PAL.limeBright, 0.22 * s)
  drawBatteredBlock(ctx, B, 0, -W * 0.2, 2.4 * s, L * 0.78, 2.3 * s, W * 0.38, PAL.lime, 0.2 * s, PAL.crimson)
  for (let i = -2; i <= 2; i++) {
    drawTibetanWindow(ctx, B, i * L * 0.14, W * 0.27, 0.65 * s, 0.85 * s, 1.05 * s, i % 2 === 0, i === 0)
    drawTibetanWindow(ctx, B, i * L * 0.13, -W * 0.02, 2.95 * s, 0.8 * s, 1.0 * s, i !== 0, false)
  }
  drawShoeNiche(B, -L * 0.32, W * 0.36, 0, 0.7 * s)
  drawVowSign(ctx, B.X(L * 0.3, W * 0.36), deckY, B.Z(L * 0.3, W * 0.36), m.rot, 0.78 * s, true)

  markFootprint(ctx, B, L, W, m)
  return deckY + 5.0 * s
}

/** Вьючный двор под ступенями (Дальенберг) */
function buildPackYard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 17, W / 12)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.28 * s)

  // Низкая белёная ограда вьючного двора
  B.box(0, -W * 0.42, 0, L * 0.9, 1.15 * s, 0.42 * s, PAL.limeMid)
  drawTimberCanopy(ctx, B, -L * 0.2, -W * 0.12, 0, L * 0.46, W * 0.48, 2.35 * s, 0.9 * s, PAL.slate, { cols: 3 })
  // Вьюки, мешки соли/ячменя и ясли с сеном
  for (const bu of [-L * 0.28, -L * 0.12]) {
    B.cyl(bu, -W * 0.12, 0, 0.38 * s, 0.75 * s, 8, PAL.burlap, 0.28 * s)
  }
  B.box(L * 0.24, -W * 0.14, 0, L * 0.32, 0.75 * s, 0.7 * s, PAL.timber)
  B.box(L * 0.24, -W * 0.14, 0.75 * s, L * 0.28, 0.28 * s, 0.58 * s, PAL.hay)
  drawTimberStack(B, L * 0.24, W * 0.22, 0, 2.2 * s, 0.85 * s)
  // Широкие распашные створки купеческого / вьючного двора на дорогу (+v)
  for (const sd of [-1, 1]) {
    B.box(sd * 1.48 * s, W * 0.43, 0, 0.34 * s, 2.15 * s, 0.36 * s, PAL.stoneDark)
    B.box(sd * 1.48 * s, W * 0.43, 2.15 * s, 0.42 * s, 0.2 * s, 0.44 * s, PAL.limeMid)
    B.box(sd * 0.92 * s, W * 0.46, 0.08 * s, 1.05 * s, 1.85 * s, 0.12 * s, PAL.timber, sd * 0.55)
    B.box(sd * 0.92 * s, W * 0.46, 0.98 * s, 1.08 * s, 0.12 * s, 0.15 * s, PAL.brass, sd * 0.55)
  }
  drawVowLantern(ctx, B.X(-L * 0.38, W * 0.34), deckY, B.Z(-L * 0.38, W * 0.34), m.rot, 0.82 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + 3.4 * s
}

// ============================================================================
// 2. ГОРОДА КОРФЕЛЬД И КОРЕНБУРГ
// ============================================================================

/** Западный приёмный двор Ротманов (Корфельд — широкая распашная створка на дорогу!) */
function buildRothmannCourtyard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 17, W / 12)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.36 * s)

  // Основной белёный корпус Ротманов в глубине двора (-v)
  drawBatteredBlock(ctx, B, 0, -W * 0.18, 0, L * 0.8, 3.2 * s, W * 0.44, PAL.lime, 0.22 * s, PAL.crimson)
  drawSlateGable(ctx, B, 0, -W * 0.18, 3.36 * s, L * 0.82, W * 0.46, 1.35 * s, PAL.slate, PAL.limeMid)
  drawTibetanWindow(ctx, B, -L * 0.22, W * 0.04, 1.0 * s, 1.0 * s, 1.2 * s, true, true)
  drawTibetanWindow(ctx, B, L * 0.22, W * 0.04, 1.0 * s, 1.0 * s, 1.2 * s, true, false)

  // Боковые стены двора и ШИРОКАЯ РАСПАШНАЯ СТВОРКА на дорогу (+v)
  for (const sd of [-1, 1]) {
    B.box(sd * L * 0.43, W * 0.14, 0, 0.45 * s, 1.65 * s, W * 0.62, PAL.limeMid)
    B.box(sd * L * 0.28, W * 0.42, 0, L * 0.26, 1.85 * s, 0.48 * s, PAL.lime)
    // Распашные широкие створки, распахнутые наружу к тракту
    B.box(sd * 1.45 * s, W * 0.48, 0.05, 1.65 * s, 1.9 * s, 0.14 * s, PAL.timberDark, sd * 0.72)
  }
  drawDutyShingleBoard(B, -L * 0.22, W * 0.24, 0, 1.5 * s, 1.25 * s)
  drawVowSign(ctx, B.X(L * 0.22, W * 0.46), deckY, B.Z(L * 0.22, W * 0.46), m.rot, 0.82 * s, true)

  markFootprint(ctx, B, L, W, m)
  return deckY + 4.9 * s
}

/** Соляные склады тракта (Корфельд — мешки и соляные штабеля, размер <= MON_SIZE.warehouse [30, 13]) */
function buildSaltWarehouses(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 24, W / 11)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.34 * s)

  const whV = -W * 0.12
  const whL = L * 0.88
  const whW = W * 0.56
  const whH = 3.2 * s
  drawBatteredBlock(ctx, B, 0, whV, 0, whL, whH, whW, PAL.lime, 0.22 * s, PAL.timber)
  drawSlateGable(ctx, B, 0, whV, whH + 0.16 * s, whL, whW, 1.6 * s, PAL.slate, PAL.limeMid)

  // Двойные грузовые ворота склада
  for (const gu of [-whL * 0.24, whL * 0.24]) {
    B.box(gu, whV + whW * 0.49, 0.05, 2.2 * s, 2.1 * s, 0.14 * s, PAL.timberDark)
  }
  // Белые штабеля соли и мешки на помосте (+v)
  for (let i = 0; i < 4; i++) {
    const su = -L * 0.34 + (L * 0.68 * i) / 3
    B.box(su, W * 0.28, 0, 1.35 * s, 0.72 * s, 0.95 * s, PAL.salt)
    B.cyl(su + 0.85 * s, W * 0.28, 0, 0.32 * s, 0.68 * s, 8, PAL.burlap, 0.22 * s)
  }
  drawVowLantern(ctx, B.X(0, W * 0.36), deckY, B.Z(0, W * 0.36), m.rot, 0.85 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + whH + 1.8 * s
}

/** Застава (Корфельд / Остенгард / Унтерербург / Герталь / Веденберг) — низкая белёная стенка, фонарь, навес */
function buildOutpostWallAndShed(
  ctx: CityCustomCtx,
  m: CustomMonInfo,
  variant: 'korfeld' | 'untererburg' | 'gertal' | 'ostengard' | 'vedenberg' | 'korenburg_gate'
): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 17, W / 12)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.32 * s)

  // Низкая белёная стена заставы с тёмным карнизом
  if (variant === 'korenburg_gate') {
    for (const sd of [-1, 1]) {
      drawBatteredBlock(ctx, B, sd * L * 0.28, 0, 0, L * 0.3, 2.8 * s, W * 0.44, PAL.lime, 0.24 * s, PAL.crimson)
      B.box(sd * 1.45 * s, W * 0.12, 0.05, 1.6 * s, 2.4 * s, 0.16 * s, PAL.timberDark, sd * 0.62)
      drawVowLantern(ctx, B.X(sd * L * 0.26, W * 0.34), deckY, B.Z(sd * L * 0.26, W * 0.34), m.rot, 0.86 * s)
    }
    drawDutyShingleBoard(B, 0, -W * 0.24, 0, 1.8 * s, 1.35 * s)
    drawVowSign(ctx, B.X(0, W * 0.34), deckY, B.Z(0, W * 0.34), m.rot, 0.82 * s, true)
    markFootprint(ctx, B, L, W, m)
    return deckY + 3.4 * s
  }

  // Низкая каменная белёная стенка заставы (+v или -u)
  B.box(-L * 0.16, W * 0.26, 0, L * 0.56, 1.25 * s, 0.52 * s, PAL.lime)
  B.box(-L * 0.16, W * 0.26, 1.25 * s, L * 0.58, 0.16 * s, 0.62 * s, PAL.timberDark)

  if (variant === 'ostengard') {
    // Остенгард: ДВА низких навеса для смен и вьюков
    drawTimberCanopy(ctx, B, -L * 0.22, -W * 0.14, 0, L * 0.38, W * 0.48, 1.95 * s, 0.72 * s, PAL.slate, { cols: 2 })
    drawTimberCanopy(ctx, B, L * 0.22, -W * 0.14, 0, L * 0.38, W * 0.48, 1.95 * s, 0.72 * s, PAL.slateDark, { cols: 2 })
    B.cyl(L * 0.22, -W * 0.12, 0, 0.36 * s, 0.7 * s, 8, PAL.burlap, 0.24 * s)
    drawVowLantern(ctx, B.X(L * 0.34, W * 0.28), deckY, B.Z(L * 0.34, W * 0.28), m.rot, 0.86 * s)
  } else if (variant === 'gertal') {
    // Герталь: открытый навес над ступенями для провожатых и сухих расписок
    drawStoneStair(ctx, B, 0, W * 0.38, -W * 0.18, -0.1, 1.35 * s, 2.8 * s, true)
    drawTimberCanopy(ctx, B, 0, -W * 0.02, 1.35 * s, L * 0.52, W * 0.56, 2.15 * s, 0.8 * s, PAL.slate, { cols: 3 })
    drawDutyShingleBoard(B, -L * 0.24, -W * 0.22, 1.35 * s, 1.55 * s, 1.2 * s)
    drawVowLantern(ctx, B.X(L * 0.34, W * 0.28), deckY, B.Z(L * 0.34, W * 0.28), m.rot, 0.86 * s)
  } else if (variant === 'untererburg') {
    // Унтерербург: западная развилка и доска Руты с двумя створками
    drawTimberCanopy(ctx, B, -L * 0.22, -W * 0.16, 0, L * 0.42, W * 0.48, 2.15 * s, 0.82 * s, PAL.slate, { cols: 2, closedBack: true })
    drawDutyShingleBoard(B, L * 0.22, 0, 0, 2.2 * s, 1.6 * s)
    drawVowLantern(ctx, B.X(-L * 0.36, W * 0.32), deckY, B.Z(-L * 0.36, W * 0.32), m.rot, 0.9 * s)
    drawVowSign(ctx, B.X(L * 0.32, W * 0.32), deckY, B.Z(L * 0.32, W * 0.32), m.rot, 0.86 * s, true)
  } else if (variant === 'vedenberg') {
    // Веденберг: высокий дозор и ОДИН дозорный светильник к ночлегу
    drawBatteredBlock(ctx, B, -L * 0.2, -W * 0.14, 0, L * 0.44, 3.2 * s, W * 0.48, PAL.lime, 0.22 * s, PAL.slateDark)
    drawVowLantern(ctx, B.X(L * 0.26, W * 0.22), deckY, B.Z(L * 0.26, W * 0.22), m.rot, 1.05 * s, {
      postH: 2.8 * s,
      plinth: true,
      addGlowPt: true,
    })
  } else {
    // Корфельдская застава
    drawTimberCanopy(ctx, B, -L * 0.2, -W * 0.14, 0, L * 0.44, W * 0.48, 2.2 * s, 0.85 * s, PAL.slate, { cols: 2, closedBack: true })
    drawVowSign(ctx, B.X(L * 0.24, W * 0.26), deckY, B.Z(L * 0.24, W * 0.26), m.rot, 0.9 * s, true)
    drawVowLantern(ctx, B.X(-L * 0.34, W * 0.34), deckY, B.Z(-L * 0.34, W * 0.34), m.rot, 0.9 * s)
  }

  markFootprint(ctx, B, L, W, m)
  return deckY + 4.1 * s
}

/** Гарнизон II легиона и монастырский двор Коренбурга */
function buildKorenburgGarrison(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 29, W / 16)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.55 * s)

  // Левое крыло (-u): укреплённый гарнизон с бастионной башней
  drawBatteredBlock(ctx, B, -L * 0.24, -W * 0.08, 0, L * 0.4, 3.6 * s, W * 0.56, PAL.lime, 0.26 * s, PAL.slateDark)
  drawBatteredBlock(ctx, B, -L * 0.34, -W * 0.18, 3.6 * s, L * 0.18, 2.4 * s, W * 0.3, PAL.limeMid, 0.18 * s, PAL.crimson)
  // Односторонний стяг легиона (БЕЗ креста)
  B.box(-L * 0.34, -W * 0.18, 6.0 * s, 0.12 * s, 2.6 * s, 0.12 * s, PAL.timberDark)
  B.box(-L * 0.29, -W * 0.18, 7.6 * s, 1.2 * s, 0.8 * s, 0.06 * s, PAL.crimson)

  // Правое крыло (+u): монастырский двор Красной Кровли с нишей для обуви и Знаком Обета
  drawBatteredBlock(ctx, B, L * 0.2, -W * 0.1, 0, L * 0.38, 3.8 * s, W * 0.52, PAL.crimson, 0.26 * s, PAL.timberDark)
  drawGanjiraFinial(B, L * 0.2, -W * 0.1, 3.96 * s, 0.95 * s)
  drawTibetanWindow(ctx, B, L * 0.2, W * 0.15, 1.35 * s, 1.4 * s, 1.45 * s, true, true)
  drawStoneStair(ctx, B, L * 0.2, W * 0.44, W * 0.18, -0.25, 0, 2.8 * s, true)
  drawShoeNiche(B, L * 0.05, W * 0.32, 0, 0.78 * s)
  drawVowSign(ctx, B.X(0, W * 0.36), deckY, B.Z(0, W * 0.36), m.rot, 0.9 * s, true)

  markFootprint(ctx, B, L, W, m)
  return deckY + 8.6 * s
}

/** Торговый навес шерсти и ремней (Коренбург — длинный кедровый навес) */
function buildKorenburgMarketCanopy(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 17, W / 12)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.3 * s)

  drawTimberCanopy(ctx, B, 0, -W * 0.08, 0, L * 0.86, W * 0.54, 2.45 * s, 1.05 * s, PAL.slate, { cols: 4 })
  // Тюки белой и крашеной шерсти и связки кожаных ремней
  for (let i = 0; i < 4; i++) {
    const bu = -L * 0.28 + (L * 0.56 * i) / 3
    B.cyl(bu, -W * 0.08, 0, 0.45 * s, 0.65 * s, 8, i % 2 === 0 ? PAL.wool : PAL.woolDyed)
    B.box(bu, W * 0.24, 0, 1.15 * s, 0.42 * s, 0.72 * s, PAL.leather)
  }
  drawVowLantern(ctx, B.X(-L * 0.36, W * 0.32), deckY, B.Z(-L * 0.36, W * 0.32), m.rot, 0.84 * s)
  drawVowLantern(ctx, B.X(L * 0.36, W * 0.32), deckY, B.Z(L * 0.36, W * 0.32), m.rot, 0.84 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + 3.6 * s
}

// ============================================================================
// 3. ХОЛЬЦШТЕЙН И ОБЕРБРУК (КРИТИЧНЫЕ МОДЕЛИ ПО БРИФУ!)
// ============================================================================

/**
 * Резервный приют с длинной лежанкой (4026 Хольцштейн).
 * КРИТИЧНО: открытый деревянный навес -> низкая топящаяся печь -> длинная лежанка -> щепки и стойка обуви,
 * И РОВНО ОДИН НИЗКИЙ ТЁПЛЫЙ СВЕТИЛЬНИК НАД ДВЕРЬЮ!
 */
function buildHoltsshteinShelter(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 17, W / 12)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.32 * s)

  // Каменная задняя половина с низкой топящейся печью (-v)
  const hL = L * 0.78
  const hW = W * 0.4
  const hV = -W * 0.22
  const hH = 2.65 * s
  drawBatteredBlock(ctx, B, 0, hV, 0, hL, hH, hW, PAL.lime, 0.2 * s, PAL.timber)
  drawSlateGable(ctx, B, 0, hV, hH + 0.16 * s, hL, hW, 1.15 * s, PAL.slateDark, PAL.limeMid)

  // Низкая каменная печь и дымоход (smokeSrc)
  const stoveU = -hL * 0.26
  const stoveV = hV + 0.15 * s
  B.box(stoveU, stoveV, 0, 1.8 * s, 1.45 * s, 1.5 * s, PAL.stoneDark)
  B.cyl(stoveU, stoveV, 1.45 * s, 0.42 * s, 2.35 * s, 8, PAL.stone, 0.32 * s)
  ctx.smokeSrc.push([B.X(stoveU, stoveV), deckY + 3.95 * s, B.Z(stoveU, stoveV)])
  // Тёплое устье топки внутри печи (под навесом, не наружный уличный фонарь)
  B.box(stoveU, hV + hW * 0.46, 0.32 * s, 0.65 * s, 0.55 * s, 0.14 * s, PAL.ember)

  // Открытый деревянный навес (+v), ведущий к печи и длинной лежанке!
  const porchV = hV + hW * 0.5 + W * 0.22
  drawTimberCanopy(ctx, B, 0, porchV, 0, L * 0.76, W * 0.4, 2.15 * s, 0.75 * s, PAL.timberLight, { cols: 4 })

  // ДЛИННАЯ ДЕРЕВЯННАЯ ЛЕЖАНКА под открытым навесом (8 мест Штайнеров с полосатыми шерстяными одеялами)
  const bunkL = L * 0.54
  B.box(L * 0.08, porchV - W * 0.04, 0, bunkL, 0.52 * s, 1.55 * s, PAL.timber)
  for (let i = 0; i < 4; i++) {
    const bu = L * 0.08 - bunkL * 0.36 + (bunkL * 0.72 * i) / 3
    B.box(bu, porchV - W * 0.04, 0.52 * s, 1.15 * s, 0.18 * s, 1.3 * s, PAL.wool)
    B.box(bu, porchV + W * 0.01, 0.7 * s, 1.1 * s, 0.07 * s, 0.28 * s, i % 2 === 0 ? PAL.steinerTrim : PAL.crimson)
  }

  // Стойка для мокрой обуви и доска со щепками дежурных
  drawShoeNiche(B, -L * 0.28, porchV + W * 0.12, 0, 0.68 * s)
  drawDutyShingleBoard(B, L * 0.32, hV + hW * 0.48, 0.2 * s, 1.35 * s, 1.15 * s)
  drawTimberStack(B, -L * 0.34, hV, 0, 1.45 * s, 0.7 * s)

  // КРИТИЧНО: РОВНО ОДИН НИЗКИЙ ТЁПЛЫЙ СВЕТИЛЬНИК НАД ДВЕРЬЮ ПРИЮТА!
  const doorV = porchV + W * 0.2
  B.box(0, doorV + 0.04, 1.85 * s, 0.34 * s, 0.1 * s, 0.34 * s, PAL.timberDark)
  B.glow(0, doorV + 0.06, 1.48 * s, 0.28 * s, 0.34 * s, 0.28 * s, 0, true)

  markFootprint(ctx, B, L, W, m)
  return deckY + hH + 1.5 * s
}

/**
 * Осевший мост Обербрука (3939 Обербрук).
 * Вне дороги, строго внутри m.L × m.W:
 * каменные береговые устои, провисший/перекошенный пролёт, каменные завалы,
 * висящий строительный ОТВЕС под пролётом, штабель запасных стропил и пост мостовщиков Брукнеров!
 */
function buildOberbrukSubsidedBridge(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 17, W / 12)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.47, W * 0.47)
  const deckY = maxG + 0.25 * s
  const baseH = deckY - (minG - 2.0)
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  // Глубокая каменная проселина / ущелье под пролётом по центру
  B.box(0, 0, -baseH, L * 0.96, baseH, W * 0.94, PAL.stoneDark)

  // Левый и правый каменные береговые устои моста (-u и +u)
  const abutH = 2.45 * s
  B.box(-L * 0.32, 0, 0, L * 0.26, abutH, W * 0.62, PAL.stone)
  B.box(L * 0.32, 0, 0, L * 0.26, abutH, W * 0.62, PAL.stone)
  for (const sd of [-1, 1]) {
    B.box(sd * L * 0.32, 0, abutH, L * 0.28, 0.22 * s, W * 0.65, PAL.limeMid)
  }

  // Завалы и сдвинутые каменные блоки обвала по низу пролёта
  B.box(-L * 0.08, -W * 0.14, 0, 1.45 * s, 0.72 * s, 1.15 * s, PAL.stoneLight, 0.35)
  B.box(L * 0.06, W * 0.16, 0, 1.25 * s, 0.65 * s, 1.05 * s, PAL.stoneDark, -0.45)
  B.box(0, 0.05 * s, 0, 1.1 * s, 0.45 * s, 0.95 * s, PAL.stone, 0.18)

  // Провисший / опустившийся пролёт моста (две надломленные перекошенные секции из наклонных плит)
  const spanY = abutH - 0.55 * s
  const ch = ctx.chunkAt(B.X(0, 0), B.Z(0, 0))
  const deckHalfW = W * 0.23
  const beamH = 0.38 * s
  const curbW = 0.14 * s
  const curbH = 0.22 * s
  const spanPts = [
    { u: -L * 0.2, v: 0, y: abutH - 0.15 * s, roll: 0.04 * s },
    { u: -0.02 * L, v: 0.16 * s, y: spanY - 0.75 * s, roll: 0.18 * s },
    { u: L * 0.2, v: 0, y: abutH - 0.22 * s, roll: -0.05 * s },
  ]
  for (let i = 0; i < 2; i++) {
    const a = spanPts[i]
    const b = spanPts[i + 1]
    const ftA = B.P(a.u, a.v + deckHalfW, a.y - a.roll)
    const btA = B.P(a.u, a.v - deckHalfW, a.y + a.roll)
    const fbA = B.P(a.u, a.v + deckHalfW, a.y - a.roll - beamH)
    const bbA = B.P(a.u, a.v - deckHalfW, a.y + a.roll - beamH)
    const ftB = B.P(b.u, b.v + deckHalfW, b.y - b.roll)
    const btB = B.P(b.u, b.v - deckHalfW, b.y + b.roll)
    const fbB = B.P(b.u, b.v + deckHalfW, b.y - b.roll - beamH)
    const bbB = B.P(b.u, b.v - deckHalfW, b.y + b.roll - beamH)

    ch.solid.quad(btA, ftA, ftB, btB, PAL.stoneLight)
    ch.solid.quad(fbA, bbA, bbB, fbB, PAL.stoneDark)
    ch.solid.quad(ftA, fbA, fbB, ftB, PAL.timberDark)
    ch.solid.quad(btA, btB, bbB, bbA, PAL.timberDark)

    // Наклонные парапетные брусья по обоим краям перекошенного настила
    for (const [vOffOut, vOffIn, rollSign] of [
      [-deckHalfW, -deckHalfW + curbW, 1],
      [deckHalfW - curbW, deckHalfW, -1],
    ] as const) {
      const yA = a.y + rollSign * a.roll
      const yB = b.y + rollSign * b.roll
      const ltA = B.P(a.u, a.v + vOffOut, yA + curbH)
      const htA = B.P(a.u, a.v + vOffIn, yA + curbH)
      const lbA = B.P(a.u, a.v + vOffOut, yA)
      const hbA = B.P(a.u, a.v + vOffIn, yA)
      const ltB = B.P(b.u, b.v + vOffOut, yB + curbH)
      const htB = B.P(b.u, b.v + vOffIn, yB + curbH)
      const lbB = B.P(b.u, b.v + vOffOut, yB)
      const hbB = B.P(b.u, b.v + vOffIn, yB)
      ch.solid.quad(ltA, htA, htB, ltB, PAL.stone)
      ch.solid.quad(htA, hbA, hbB, htB, PAL.timber)
      ch.solid.quad(ltA, ltB, lbB, lbA, PAL.timber)
    }
  }

  // ВИСЯЩИЙ СТРОИТЕЛЬНЫЙ ОТВЕС ПОД ПРОЛЁТОМ (шнур + бронзовый конический груз!)
  const plumbU = 0.01 * L
  const plumbV = W * 0.25
  const topPlumbDy = spanY - 0.78 * s
  const botPlumbDy = 0.52 * s
  B.box(plumbU, plumbV * 0.65, topPlumbDy, 0.18 * s, 0.18 * s, 0.9 * s, PAL.timber)
  // Натянутый светлый шнур отвеса
  B.box(plumbU, plumbV, botPlumbDy + 0.35 * s, 0.05 * s, Math.max(0.4, topPlumbDy - botPlumbDy - 0.35 * s), 0.05 * s, PAL.limeBright)
  // Коническое грузило отвеса (остриём вниз)
  B.cyl(plumbU, plumbV, botPlumbDy, 0.03 * s, 0.38 * s, 10, PAL.brass, 0.24 * s)

  // ШТАБЕЛЬ ЗАПАСНЫХ СТРОПИЛ У КЛАДКИ (+u, +v)
  for (let row = 0; row < 3; row++) {
    B.box(L * 0.33, W * 0.34, abutH + 0.22 * s + row * 0.24 * s, L * 0.24, 0.2 * s, 0.85 * s, row % 2 === 0 ? PAL.timberLight : PAL.timber)
  }
  // Небольшой пост мостовщиков Брукнеров (-u, -v) и лампа осмотра
  B.box(-L * 0.33, -W * 0.16, abutH + 0.2 * s, L * 0.18, 1.55 * s, W * 0.26, PAL.lime)
  drawSlateGable(ctx, B, -L * 0.33, -W * 0.16, abutH + 1.75 * s, L * 0.18, W * 0.26, 0.72 * s, PAL.slate, PAL.limeMid, {
    rafters: false,
  })
  drawVowLantern(ctx, B.X(-L * 0.18, W * 0.26), deckY + abutH + 0.22 * s, B.Z(-L * 0.18, W * 0.26), m.rot, 0.78 * s, {
    postH: 1.55 * s,
    plinth: false,
    addGlowPt: true,
  })

  markFootprint(ctx, B, L, W, m)
  return deckY + abutH + 2.6 * s
}

// ============================================================================
// 4. РЕЧНЫЕ ТЕРРАСЫ РОЙИНБАХА И ЛИНИНФЕЛЬДА + 12 ГОРНЫХ СЁЛ
// ============================================================================

/** Сушильни лекарственных трав и разборные речные настилы (4049 Ройинбах) */
function buildRoiinbahHerbTerraces(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 17, W / 12)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.35 * s)

  // Верхняя береговая терраса (-v) с белёной стеной и домом травницы Нелы Ротман
  B.box(0, -W * 0.18, 0, L * 0.9, 0.85 * s, W * 0.44, PAL.limeMid)
  drawBatteredBlock(ctx, B, -L * 0.22, -W * 0.18, 0.85 * s, L * 0.4, 2.35 * s, W * 0.4, PAL.lime, 0.18 * s)
  drawSlateGable(ctx, B, -L * 0.22, -W * 0.18, 3.35 * s, L * 0.4, W * 0.4, 1.05 * s, PAL.slateDark, PAL.limeMid)
  // Полка для сушки промокших записок под карнизом
  B.box(-L * 0.22, W * 0.05, 1.75 * s, L * 0.28, 0.09 * s, 0.45 * s, PAL.timberLight)
  B.box(-L * 0.22, W * 0.07, 1.84 * s, L * 0.22, 0.06 * s, 0.32 * s, PAL.salt)

  // Сушильни лекарственных трав на береговой террасе (+u)
  for (const rv of [-W * 0.26, -W * 0.08]) {
    B.box(L * 0.1, rv, 0.85 * s, 0.12 * s, 1.65 * s, 0.12 * s, PAL.timberDark)
    B.box(L * 0.36, rv, 0.85 * s, 0.12 * s, 1.65 * s, 0.12 * s, PAL.timberDark)
    B.box(L * 0.23, rv, 2.42 * s, L * 0.28, 0.1 * s, 0.1 * s, PAL.timber)
    B.box(L * 0.23, rv, 1.35 * s, L * 0.23, 0.95 * s, 0.12 * s, PAL.herb)
  }

  // Разборные деревянные настилы на нижней кромке (+v)
  for (const pu of [-L * 0.24, L * 0.16]) {
    B.box(pu, W * 0.28, 0, L * 0.34, 0.16 * s, 1.65 * s, PAL.timberLight)
    for (const sd of [-1, 1]) {
      B.box(pu + sd * L * 0.14, W * 0.28, 0.16 * s, 0.16 * s, 0.08 * s, 1.7 * s, PAL.timberDark)
    }
  }
  drawVowLantern(ctx, B.X(-L * 0.02, W * 0.18), deckY, B.Z(-L * 0.02, W * 0.18), m.rot, 0.8 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + 4.5 * s
}

/** Приречная мельница с высоким деревянным погрузочным помостом над водой (4098 Лининфельд) */
function buildLininfeldRiverMill(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 17, W / 12)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.4 * s)

  // Мельничный корпус на береговой террасе (-u)
  const mU = -L * 0.2
  const mL = L * 0.44
  const mW = W * 0.56
  drawBatteredBlock(ctx, B, mU, -W * 0.06, 0, mL, 3.2 * s, mW, PAL.lime, 0.22 * s, PAL.timber)
  drawSlateGable(ctx, B, mU, -W * 0.06, 3.36 * s, mL, mW, 1.45 * s, PAL.slate, PAL.limeMid)
  drawTibetanWindow(ctx, B, mU, W * 0.21, 1.15 * s, 0.9 * s, 1.1 * s, true, true)

  // Вертикальное мельничное колесо сбоку (-u - mL/2) в плоскости (v, y) со спицами и лопастями
  const wU = mU - mL * 0.5 - 0.32 * s
  const wV = -W * 0.06
  const wY = 1.45 * s
  const wR = 1.25 * s
  const wHalf = 0.22 * s
  B.box(wU + 0.2 * s, wV, wY - 0.11 * s, 0.68 * s, 0.22 * s, 0.22 * s, PAL.iron)
  B.box(wU, wV, wY - 0.2 * s, 0.52 * s, 0.4 * s, 0.4 * s, PAL.timberDark)
  const wheelSegs = 8
  for (let i = 0; i < wheelSegs; i++) {
    const a0 = (i / wheelSegs) * Math.PI * 2
    const a1 = ((i + 1) / wheelSegs) * Math.PI * 2
    const c0 = Math.cos(a0)
    const s0 = Math.sin(a0)
    const c1 = Math.cos(a1)
    const s1 = Math.sin(a1)
    // Два боковых обода (ближний и дальний по u)
    drawVYPrism(ctx, B, wU - wHalf, wU - wHalf * 0.55, wV + c0 * wR * 0.88, wY + s0 * wR * 0.88, wV + c1 * wR * 0.88, wY + s1 * wR * 0.88, 0.08 * s, PAL.timber)
    drawVYPrism(ctx, B, wU + wHalf * 0.55, wU + wHalf, wV + c0 * wR * 0.88, wY + s0 * wR * 0.88, wV + c1 * wR * 0.88, wY + s1 * wR * 0.88, 0.08 * s, PAL.timber)
    // Радиальная спица
    drawVYPrism(ctx, B, wU - wHalf * 0.35, wU + wHalf * 0.35, wV, wY, wV + c0 * wR * 0.86, wY + s0 * wR * 0.86, 0.065 * s, PAL.timberLight)
    // Поперечная лопасть колеса между ободами
    drawVYPrism(ctx, B, wU - wHalf * 1.05, wU + wHalf * 1.05, wV + c0 * wR * 0.72, wY + s0 * wR * 0.72, wV + c0 * wR * 1.08, wY + s0 * wR * 1.08, 0.06 * s, PAL.timberDark)
  }

  // ВЫСОКИЙ ДЕРЕВЯННЫЙ ПОГРУЗОЧНЫЙ ПОМОСТ НАД ВОДОЙ (+u)
  const pU = L * 0.24
  const pL = L * 0.4
  const pW = W * 0.7
  const pH = 2.45 * s
  for (const su of [-pL * 0.42, 0, pL * 0.42]) {
    for (const sv of [-pW * 0.42, pW * 0.42]) {
      B.box(pU + su, sv, -0.35, 0.24 * s, pH + 0.35, 0.24 * s, PAL.timberDark)
    }
  }
  B.box(pU, 0, pH, pL, 0.22 * s, pW, PAL.timberLight)
  // Перила помоста и погрузочный кран-журавль с мешками
  for (const sv of [-pW * 0.46, pW * 0.46]) {
    B.box(pU, sv, pH + 0.72 * s, pL, 0.1 * s, 0.1 * s, PAL.timberDark)
  }
  B.box(pU + pL * 0.25, 0, pH + 0.22 * s, 0.22 * s, 2.35 * s, 0.22 * s, PAL.timberDark)
  B.box(pU + pL * 0.38, 0, pH + 2.45 * s, 1.45 * s, 0.16 * s, 0.16 * s, PAL.timber)
  B.cyl(pU - pL * 0.12, 0, pH + 0.22 * s, 0.35 * s, 0.65 * s, 8, PAL.burlap, 0.24 * s)
  drawStoneStair(ctx, B, pU - pL * 0.48, W * 0.24, -W * 0.04, 0, pH, 1.5 * s, true)
  drawVowLantern(ctx, B.X(pU + pL * 0.38, W * 0.32), deckY + pH + 0.22 * s, B.Z(pU + pL * 0.38, W * 0.32), m.rot, 0.78 * s, {
    postH: 1.4 * s,
    plinth: false,
    addGlowPt: true,
  })

  markFootprint(ctx, B, L, W, m)
  return deckY + 5.1 * s
}

/** 12 горных сёл — тематические дворы по тексту veka-detail.mjs */
function buildVillageCraftYard(ctx: CityCustomCtx, m: CustomMonInfo, key: VekaMonKey): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 17, W / 12)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.3 * s)

  switch (key) {
    case 'zonindorf_poles': {
      // 3895 Зониндорф: крытый двор со связками смолистых жердей у школьной лампы
      drawTimberCanopy(ctx, B, -L * 0.18, -W * 0.1, 0, L * 0.48, W * 0.6, 2.3 * s, 0.9 * s, PAL.slate, { cols: 3, closedBack: true })
      drawTimberStack(B, -L * 0.18, -W * 0.1, 0, L * 0.42, 1.05 * s, PAL.timberDark)
      drawTimberStack(B, L * 0.24, -W * 0.1, 0, L * 0.32, 0.95 * s, PAL.timber)
      drawVowLantern(ctx, B.X(L * 0.06, W * 0.26), deckY, B.Z(L * 0.06, W * 0.26), m.rot, 0.92 * s)
      break
    }
    case 'rostal_ropewalk': {
      // 3911 Росталь: канатные станы и поручни из двух цветов пеньки
      drawTimberCanopy(ctx, B, -L * 0.26, -W * 0.1, 0, L * 0.34, W * 0.56, 2.2 * s, 0.8 * s, PAL.slateDark, { cols: 2 })
      for (const rv of [-W * 0.16, W * 0.14]) {
        for (const ru of [-L * 0.05, L * 0.38]) {
          B.box(ru, rv, 0, 0.16 * s, 1.45 * s, 0.16 * s, PAL.timberDark)
        }
        // Две параллельные цветные пряди (светлая и тёмная пенька)
        B.box(L * 0.16, rv - 0.1 * s, 1.15 * s, L * 0.44, 0.09 * s, 0.09 * s, PAL.hempA)
        B.box(L * 0.16, rv + 0.1 * s, 1.15 * s, L * 0.44, 0.09 * s, 0.09 * s, PAL.hempB)
      }
      B.cyl(L * 0.24, W * 0.28, 0, 0.48 * s, 0.44 * s, 10, PAL.hempA)
      drawVowLantern(ctx, B.X(-L * 0.36, W * 0.28), deckY, B.Z(-L * 0.36, W * 0.28), m.rot, 0.8 * s)
      break
    }
    case 'badshtadt_washyard': {
      // 3979 Бадштадт: купальный двор шерсти, каменные корыта и сушильня рукавиц у лампы
      B.box(0, -W * 0.38, 0, L * 0.86, 0.95 * s, 0.42 * s, PAL.limeMid)
      for (const vu of [-L * 0.22, L * 0.06]) {
        B.box(vu, -W * 0.12, 0, 2.2 * s, 0.72 * s, 1.45 * s, PAL.stone)
        B.box(vu, -W * 0.12, 0.68 * s, 1.8 * s, 0.08 * s, 1.1 * s, PAL.water)
      }
      // Вешала шерстяных покрывал и сушильня рукавиц
      B.box(L * 0.28, -W * 0.1, 0, 0.12 * s, 1.8 * s, 0.12 * s, PAL.timberDark)
      B.box(L * 0.28, W * 0.22, 0, 0.12 * s, 1.8 * s, 0.12 * s, PAL.timberDark)
      B.box(L * 0.28, W * 0.06, 1.72 * s, 0.1 * s, 0.1 * s, W * 0.36, PAL.timber)
      B.box(L * 0.28, W * 0.06, 0.75 * s, 0.08 * s, 0.95 * s, W * 0.26, PAL.wool)
      drawVowLantern(ctx, B.X(-L * 0.32, W * 0.28), deckY, B.Z(-L * 0.32, W * 0.28), m.rot, 0.85 * s)
      break
    }
    case 'elmhaim_shingles': {
      // 3994 Эльмхайм: мастерская дверных щепок и бирок
      drawBatteredBlock(ctx, B, -L * 0.2, -W * 0.12, 0, L * 0.44, 2.45 * s, W * 0.56, PAL.lime, 0.18 * s)
      drawSlateGable(ctx, B, -L * 0.2, -W * 0.12, 2.61 * s, L * 0.44, W * 0.56, 1.1 * s, PAL.slate, PAL.limeMid)
      drawTibetanWindow(ctx, B, -L * 0.2, W * 0.15, 0.75 * s, 0.9 * s, 1.0 * s, true, true)
      // Стол строгания и стопки резных щепок/бирок
      B.box(L * 0.22, -W * 0.06, 0, L * 0.26, 0.75 * s, W * 0.32, PAL.timberLight)
      for (let i = 0; i < 4; i++) {
        B.box(L * 0.14 + i * 0.45 * s, -W * 0.06, 0.75 * s, 0.26 * s, 0.22 * s, 0.55 * s, PAL.limeBright)
      }
      drawDutyShingleBoard(B, L * 0.24, W * 0.28, 0, 1.65 * s, 1.2 * s)
      break
    }
    case 'amerveiler_windbreaks': {
      // 4016 Амервейлер: две нижние террасы с высокими стенами от ветра и ворохом ячменя
      B.box(0, -W * 0.38, 0, L * 0.9, 2.55 * s, 0.55 * s, PAL.lime)
      B.box(-L * 0.42, 0, 0, 0.55 * s, 2.35 * s, W * 0.78, PAL.limeMid)
      B.box(0, -W * 0.12, 0, L * 0.76, 0.42 * s, W * 0.46, PAL.limeBright)
      B.cyl(-L * 0.12, -W * 0.12, 0.42 * s, 1.15 * s, 0.85 * s, 10, PAL.hay, 0.25 * s)
      B.cyl(L * 0.18, W * 0.22, 0, 0.85 * s, 0.65 * s, 8, PAL.hay, 0.2 * s)
      drawVowLantern(ctx, B.X(L * 0.34, W * 0.32), deckY, B.Z(L * 0.34, W * 0.32), m.rot, 0.8 * s)
      break
    }
    case 'norenlage_paddocks': {
      // 4038 Норенлаге: загоны со стенами с карманами для сена
      for (const sd of [-1, 1]) {
        B.box(0, sd * W * 0.36, 0, L * 0.88, 1.25 * s, 0.48 * s, PAL.stone)
        B.box(sd * L * 0.42, 0, 0, 0.48 * s, 1.25 * s, W * 0.72, PAL.stoneDark)
      }
      // Карманы для сена вдоль стен загона
      for (const pu of [-L * 0.24, 0, L * 0.24]) {
        B.box(pu, -W * 0.26, 0.35 * s, 1.15 * s, 0.52 * s, 0.48 * s, PAL.hay)
        B.box(pu, W * 0.26, 0.35 * s, 1.15 * s, 0.52 * s, 0.48 * s, PAL.hay)
      }
      drawTimberCanopy(ctx, B, -L * 0.2, 0, 0, L * 0.34, W * 0.36, 1.85 * s, 0.65 * s, PAL.slateDark, { cols: 2 })
      drawVowLantern(ctx, B.X(L * 0.34, W * 0.36), deckY, B.Z(L * 0.34, W * 0.36), m.rot, 0.8 * s)
      break
    }
    case 'orberg_kilns': {
      // 4043 Орберг: гончарная печь с дымом и каменные столы с подставками для ламп
      B.cyl(-L * 0.22, -W * 0.1, 0, 1.85 * s, 2.2 * s, 12, PAL.stoneDark, 1.45 * s)
      B.cyl(-L * 0.22, -W * 0.1, 2.2 * s, 1.45 * s, 1.05 * s, 10, PAL.clayPot, 0.45 * s)
      ctx.smokeSrc.push([B.X(-L * 0.22, -W * 0.1), deckY + 3.45 * s, B.Z(-L * 0.22, -W * 0.1)])
      B.glow(-L * 0.22, -W * 0.1 + 1.55 * s, 0.25 * s, 0.9 * s, 0.75 * s, 0.14 * s, 0, true)
      // Каменные столы с обожжёнными глиняными подставками для ламп (+u)
      B.box(L * 0.2, -W * 0.06, 0, L * 0.38, 0.68 * s, W * 0.52, PAL.stoneLight)
      for (let i = 0; i < 4; i++) {
        const gu = L * 0.08 + (L * 0.24 * i) / 3
        B.cyl(gu, -W * 0.14, 0.68 * s, 0.22 * s, 0.42 * s, 8, PAL.clayPot, 0.14 * s)
        B.cyl(gu, W * 0.06, 0.68 * s, 0.22 * s, 0.42 * s, 8, PAL.clayPot, 0.14 * s)
      }
      break
    }
    case 'korintal_granary': {
      // 4074 Коринталь: овсяной амбар и нижняя ниша с весовым камнем
      const gL = L * 0.74
      const gW = W * 0.56
      drawBatteredBlock(ctx, B, -L * 0.06, -W * 0.1, 0, gL, 2.9 * s, gW, PAL.lime, 0.2 * s, PAL.timber)
      drawSlateGable(ctx, B, -L * 0.06, -W * 0.1, 3.06 * s, gL, gW, 1.25 * s, PAL.slate, PAL.limeMid)
      // Нижняя арочная ниша амбара с весовым камнем и коромыслом
      B.box(L * 0.12, W * 0.18, 0, 2.2 * s, 1.75 * s, 0.45 * s, PAL.iron)
      B.cyl(L * 0.12, W * 0.22, 0.15 * s, 0.55 * s, 0.72 * s, 10, PAL.stoneLight, 0.42 * s)
      B.box(L * 0.12, W * 0.22, 1.35 * s, 1.8 * s, 0.12 * s, 0.12 * s, PAL.brass)
      B.cyl(-L * 0.28, W * 0.26, 0, 0.36 * s, 0.75 * s, 8, PAL.burlap, 0.24 * s)
      drawVowLantern(ctx, B.X(L * 0.36, W * 0.3), deckY, B.Z(L * 0.36, W * 0.3), m.rot, 0.82 * s)
      break
    }
    case 'dornelgard_harness': {
      // 4085 Дорнельгард: ременно-скобяная мастерская упряжи
      drawBatteredBlock(ctx, B, -L * 0.2, -W * 0.12, 0, L * 0.44, 2.55 * s, W * 0.56, PAL.lime, 0.18 * s)
      drawSlateGable(ctx, B, -L * 0.2, -W * 0.12, 2.71 * s, L * 0.44, W * 0.56, 1.1 * s, PAL.slateDark, PAL.limeMid)
      drawTibetanWindow(ctx, B, -L * 0.2, W * 0.15, 0.85 * s, 0.9 * s, 1.0 * s, true, true)
      // Стойки кожаных ремней и малый скобяной горн (+u)
      B.box(L * 0.2, -W * 0.14, 0, L * 0.3, 0.75 * s, 0.85 * s, PAL.leather)
      B.cyl(L * 0.24, W * 0.2, 0, 0.55 * s, 0.85 * s, 8, PAL.stoneDark)
      B.glow(L * 0.24, W * 0.2, 0.85 * s, 0.55 * s, 0.28 * s, 0.55 * s, 0, true)
      B.box(L * 0.08, W * 0.2, 0, 0.65 * s, 0.55 * s, 0.38 * s, PAL.iron)
      break
    }
    case 'kirhelburg_lamps': {
      // 4117 Кирхельбург: нижний дом под лестницей, поленья и починка дорожных ламп
      drawBatteredBlock(ctx, B, -L * 0.2, -W * 0.12, 0, L * 0.44, 2.35 * s, W * 0.52, PAL.lime, 0.18 * s)
      drawSlateGable(ctx, B, -L * 0.2, -W * 0.12, 2.51 * s, L * 0.44, W * 0.52, 1.05 * s, PAL.slate, PAL.limeMid)
      drawStoneStair(ctx, B, L * 0.26, W * 0.34, -W * 0.32, 0, 2.3 * s, 2.1 * s, true)
      // Сухие поленья под лестницей и стол ремонта ламп
      drawTimberStack(B, 0.06 * L, W * 0.22, 0, 1.85 * s, 0.85 * s)
      drawVowLantern(ctx, B.X(-L * 0.2, W * 0.24), deckY, B.Z(-L * 0.2, W * 0.24), m.rot, 0.88 * s)
      drawVowLantern(ctx, B.X(L * 0.04, -W * 0.18), deckY, B.Z(L * 0.04, -W * 0.18), m.rot, 0.72 * s, {
        postH: 0.9 * s,
        plinth: false,
        addGlowPt: true,
      })
      break
    }
    default: {
      // Безопасный общий приют Обета
      drawTimberCanopy(ctx, B, 0, -W * 0.08, 0, L * 0.74, W * 0.5, 2.2 * s, 0.85 * s, PAL.slate, { cols: 3, closedBack: true })
      // Длинная деревянная лежанка с шерстяными одеялами под навесом
      for (const sd of [-1, 1]) {
        B.box(sd * L * 0.22, -W * 0.08, 0, 0.24 * s, 0.24 * s, 0.88 * s, PAL.timberDark)
      }
      B.box(0, -W * 0.08, 0.24 * s, L * 0.54, 0.14 * s, 0.95 * s, PAL.timberLight)
      B.box(-L * 0.14, -W * 0.08, 0.38 * s, L * 0.18, 0.09 * s, 0.76 * s, PAL.wool)
      B.box(L * 0.12, -W * 0.08, 0.38 * s, L * 0.18, 0.09 * s, 0.76 * s, PAL.woolDyed)
      drawDutyShingleBoard(B, -L * 0.2, W * 0.24, 0, 1.5 * s, 1.2 * s)
      drawVowSign(ctx, B.X(L * 0.22, W * 0.28), deckY, B.Z(L * 0.22, W * 0.28), m.rot, 0.85 * s, true)
      break
    }
  }

  markFootprint(ctx, B, L, W, m)
  return deckY + 4.4 * s
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  if (ctx.style !== 'veka') return null
  const hit = matchMonKey(m.name || '')
  if (!hit) return null

  switch (hit.key) {
    case 'dalenberg_monastery':
      return buildRedRoofMonastery(ctx, m)
    case 'dalenberg_books':
      return buildRedBookHall(ctx, m)
    case 'dalenberg_terraces':
      return buildWhiteGuestTerraces(ctx, m)
    case 'dalenberg_packyard':
      return buildPackYard(ctx, m)
    case 'korfeld_courtyard':
      return buildRothmannCourtyard(ctx, m)
    case 'korfeld_salt_warehouses':
      return buildSaltWarehouses(ctx, m)
    case 'korfeld_outpost':
      return buildOutpostWallAndShed(ctx, m, 'korfeld')
    case 'korenburg_garrison':
      return buildKorenburgGarrison(ctx, m)
    case 'korenburg_market_canopy':
      return buildKorenburgMarketCanopy(ctx, m)
    case 'korenburg_east_gate':
      return buildOutpostWallAndShed(ctx, m, 'korenburg_gate')
    case 'holtsshtein_shelter':
      return buildHoltsshteinShelter(ctx, m)
    case 'oberbruk_bridge':
      return buildOberbrukSubsidedBridge(ctx, m)
    case 'untererburg_fork':
      return buildOutpostWallAndShed(ctx, m, 'untererburg')
    case 'gertal_outpost':
      return buildOutpostWallAndShed(ctx, m, 'gertal')
    case 'ostengard_sheds':
      return buildOutpostWallAndShed(ctx, m, 'ostengard')
    case 'vedenberg_watch':
      return buildOutpostWallAndShed(ctx, m, 'vedenberg')
    case 'roiinbah_herbs':
      return buildRoiinbahHerbTerraces(ctx, m)
    case 'lininfeld_mill':
      return buildLininfeldRiverMill(ctx, m)
    default:
      return buildVillageCraftYard(ctx, m, hit.key)
  }
}

// ============================================================================
// ОКРУЖЕНИЕ СТРАНЫ (террасные стенки, знаки Обета, речные настилы, фонари)
// ============================================================================

/** Белёная каменная террасная стенка с тёмным деревянным карнизом */
function drawTerraceWallSegment(ctx: CityCustomCtx, x: number, z: number, rot: number, len: number): void {
  const y = ctx.heightAt(x, z)
  const F = makeFrame(ctx, x, y, z, rot)
  F.box(0, 0, -0.25, len, 1.15, 0.56, PAL.limeMid)
  F.box(0, 0, 0.9, len + 0.12, 0.16, 0.68, PAL.timberDark)
  ctx.blockProp(x, z, len * 0.45)
}

/** Приречный разборный деревянный настил и береговая сушильня/поддон (Ройинбах / Лининфельд) */
function drawRiverBoardwalk(ctx: CityCustomCtx, x: number, z: number, rot: number, isHerbTown: boolean): void {
  const y = ctx.heightAt(x, z)
  const F = makeFrame(ctx, x, y, z, rot)
  F.box(0, 0, -0.1, 3.6, 0.24, 1.65, PAL.stoneDark)
  F.box(0, 0, 0.14, 3.5, 0.16, 1.55, PAL.timberLight)
  for (const sd of [-1, 1]) {
    F.box(sd * 1.45, 0, 0.3, 0.18, 0.1, 1.6, PAL.timberDark)
  }
  if (isHerbTown) {
    F.box(-1.1, -0.5, 0.3, 0.1, 1.35, 0.1, PAL.timber)
    F.box(1.1, -0.5, 0.3, 0.1, 1.35, 0.1, PAL.timber)
    F.box(0, -0.5, 1.55, 2.35, 0.08, 0.08, PAL.timber)
    F.box(0, -0.5, 0.85, 2.0, 0.65, 0.08, PAL.herbBright)
  } else {
    F.cyl(0.6, 0, 0.3, 0.32, 0.62, 8, PAL.burlap, 0.22)
    F.box(-0.7, 0, 0.3, 1.1, 0.45, 0.75, PAL.timber)
  }
  ctx.blockProp(x, z, 1.75)
}

export function buildCountryFeatures(ctx: CityCustomCtx): void {
  if (ctx.style !== 'veka') return
  const slug = slugOfSeed(ctx.seedName)
  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 6417)
  const isHoltzstein = slug === 'holtsshtein'
  const isVedenberg = slug === 'vedenberg'
  const isDalenberg = slug === 'dalenberg'
  const isRiverTown = slug === 'roiinbah' || slug === 'lininfeld'

  const placed: P2[] = []
  const tooClose = (x: number, z: number, minDist: number): boolean =>
    placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < minDist)

  // 1. Белёные террасные стенки и знаки Обета (две открытые створки + светильник) у площадей и входов
  const maxTerraceWalls = ctx.mobile ? 6 : isDalenberg ? 16 : 10
  let wallCount = 0
  for (const sq of ctx.squares) {
    const c = ctx.centerOf(sq)
    for (let i = 0; i < sq.length; i++) {
      const a = sq[i]
      const b = sq[(i + 1) % sq.length]
      const mx = (a[0] + b[0]) * 0.5
      const mz = (a[1] + b[1]) * 0.5
      const rot = Math.atan2(b[1] - a[1], b[0] - a[0])
      const lx = mx + (c[0] - mx) * 0.14
      const lz = mz + (c[1] - mz) * 0.14

      if (i % 2 === 1 && wallCount < maxTerraceWalls && isRectClear(ctx, lx, lz, rot, 1.85, 0.6, 0.45)) {
        drawTerraceWallSegment(ctx, lx, lz, rot, 3.2)
        placed.push([lx, lz])
        wallCount++
      }
      // В Хольцштейне и Веденберге НЕ ставим лишние яркие фонари на площадях!
      if (!isHoltzstein && !isVedenberg && i % 3 === 0 && !tooClose(lx, lz, 12) && isRectClear(ctx, lx, lz, rot, 0.9, 0.6, 0.45)) {
        drawVowSign(ctx, lx, ctx.heightAt(lx, lz), lz, Math.atan2(c[1] - lz, c[0] - lx) - Math.PI / 2, 0.86, true)
        ctx.blockProp(lx, lz, 0.75)
        placed.push([lx, lz])
      }
    }
  }

  // 2. Вдоль дорог: белёные террасные стенки (везде) и тёплые лампы Обета (в Дальенберге чаще; в Хольцштейне и Веденберге — 0)
  const roadStep = ctx.mobile ? 38 : isDalenberg ? 22 : 30
  const maxLamps = ctx.mobile ? 10 : isDalenberg ? 34 : 18
  let lampCount = 0
  for (const rd of ctx.roads) {
    let acc = 8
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
        if (Math.hypot(mx - ctx.center[0], mz - ctx.center[1]) > ctx.radius * 1.15) continue
        const sd = (lampCount + wallCount) % 2 === 0 ? 1 : -1
        const off = rd.w * 0.5 + 1.55
        const px = mx - uz * off * sd
        const pz = mz + ux * off * sd
        if (tooClose(px, pz, 11)) continue

        if (!isHoltzstein && !isVedenberg && lampCount < maxLamps && (lampCount + wallCount) % 2 === 0 && isRectClear(ctx, px, pz, rot, 0.7, 0.7, 0.55)) {
          drawVowLantern(ctx, px, ctx.heightAt(px, pz), pz, rot, isDalenberg ? 0.96 : 0.88, {
            postH: isDalenberg ? 2.15 : 1.9,
            plinth: true,
            addGlowPt: true,
          })
          ctx.blockProp(px, pz, 0.5)
          placed.push([px, pz])
          lampCount++
        } else if (wallCount < maxTerraceWalls && isRectClear(ctx, px, pz, rot, 1.75, 0.55, 0.55)) {
          drawTerraceWallSegment(ctx, px, pz, rot, 3.0)
          placed.push([px, pz])
          wallCount++
        }
      }
      acc = (acc + len) % roadStep
    }
  }

  // 3. Приречные террасы и разборные настилы вдоль воды (Ройинбах и Лининфельд)
  if (isRiverTown && ctx.rivers.length) {
    const maxDecks = ctx.mobile ? 4 : 8
    let decks = 0
    for (const rv of ctx.rivers) {
      for (let i = 1; i < rv.r.length && decks < maxDecks; i++) {
        const a = rv.r[i - 1]
        const b = rv.r[i]
        const len = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (len < 3) continue
        const ux = (b[0] - a[0]) / len
        const uz = (b[1] - a[1]) / len
        const rot = Math.atan2(uz, ux)
        const mx = (a[0] + b[0]) * 0.5
        const mz = (a[1] + b[1]) * 0.5
        if (Math.hypot(mx - ctx.center[0], mz - ctx.center[1]) > ctx.radius * 1.1) continue
        for (const sd of [-1, 1]) {
          if (decks >= maxDecks) break
          const off = rv.w * 0.5 + 2.8
          const bx = mx - uz * off * sd
          const bz = mz + ux * off * sd
          if (tooClose(bx, bz, 10) || !isRectClear(ctx, bx, bz, rot, 1.9, 0.95, 0.5, 0.15)) continue
          drawRiverBoardwalk(ctx, bx, bz, rot, slug === 'roiinbah')
          placed.push([bx, bz])
          decks++
        }
      }
    }
  }

  // 4. Загоны с карманами для сена (Норенлаге), поленницы приютов (Хольцштейн, Кирхельбург) и открытые навесы
  const extraSpots = ctx.mobile ? 2 : 5
  let extras = 0
  for (let t = 0; t < 180 && extras < extraSpots; t++) {
    const a = R() * Math.PI * 2
    const r = 12 + R() * Math.max(24, ctx.radius * 0.85)
    const x = ctx.center[0] + Math.cos(a) * r
    const z = ctx.center[1] + Math.sin(a) * r
    const rot = a + Math.PI / 2
    if (tooClose(x, z, 14) || !isRectClear(ctx, x, z, rot, 1.8, 1.1, 0.65)) continue
    const y = ctx.heightAt(x, z)
    const F = makeFrame(ctx, x, y, z, rot)
    if (slug === 'norenlage') {
      // Каменная стенка загона с карманами для сена
      F.box(0, 0, -0.1, 3.2, 1.1, 0.45, PAL.stone)
      F.box(-0.75, 0.25, 0.35, 0.9, 0.42, 0.38, PAL.hay)
      F.box(0.75, 0.25, 0.35, 0.9, 0.42, 0.38, PAL.hay)
    } else if (isHoltzstein || slug === 'kirhelburg') {
      // Сухие поленницы дров для приютов и поздних смен (без фонарей!)
      drawTimberStack(F, 0, 0, 0, 2.2, 0.9, PAL.timberLight)
    } else {
      // Тибетская белёная стенка-терраса с деревянным навесиком-полкой путника
      F.box(0, 0, -0.15, 2.8, 1.1, 0.48, PAL.lime)
      F.box(0, 0, 0.95, 2.95, 0.14, 0.6, PAL.timberDark)
    }
    ctx.blockProp(x, z, 1.65)
    placed.push([x, z])
    extras++
  }
}

const _moduleCheck: Country3dModule = {
  customMonSize,
  buildCustomLandmark,
  buildCountryFeatures,
}
void _moduleCheck
