import type { BucketLike, CityCustomCtx, Country3dModule, CustomMonInfo, P2, V3 } from './customCtx'

const slugOfSeed = (seedName: string): string => seedName.replace(/^map-city-/, '').toLowerCase()

/** Палитра Дзань Цинь (Двор двусторонней печати, 58 поселений на Лизе, СТРОГО БЕЗ крестов) */
const PAL = {
  // Охристая штукатурка
  ochre: '#d9c08e',
  ochreMid: '#cfb27c',
  ochreLight: '#e2cca0',
  ochreShade: '#c4a46c',
  // Тёмное промасленное дерево
  timber: '#34261c',
  timberDark: '#271c14',
  timberLight: '#4b3828',
  // Серый камень и мокрый берег
  stone: '#7a7872',
  stoneDark: '#585652',
  stoneLight: '#928f88',
  wetShore: '#5a4f42',
  wetShoreDark: '#473e33',
  // Бумажные навесы, глина и черепица
  paper: '#eee6d0',
  paperBright: '#f5efe0',
  clay: '#a66a48',
  clayDark: '#8c5234',
  clayWarm: '#b97d56',
  roofSlate: '#3f464c',
  roofDark: '#353a3e',
  roofPlum: '#4a3536',
  roofTeal: '#335356',
  // Бордово-грушевая резьба
  pear: '#6d2d34',
  pearBright: '#84363e',
  pearDark: '#552127',
  // Причальные сваи: чёрный ствол + белая накладка
  pileBlack: '#232022',
  pileWhite: '#f2efe8',
  // Бирюзовые тенты и шелка
  teal: '#2e7278',
  tealBright: '#3b888f',
  tealDark: '#245b60',
  // Материалы ремёсел и грузов
  iron: '#2b2d30',
  brass: '#b88d44',
  brassDark: '#8c682d',
  salt: '#f0ece0',
  grain: '#bfa474',
  grainGold: '#d8be7c',
  water: '#3b6f78',
  waterBright: '#4a8590',
  soot: '#1d1b1d',
  sootWall: '#312e30',
  ember: '#e87a30',
  hemp: '#c8b282',
  felt: '#9c9282',
  fishDry: '#b89668',
} as const

type DzanMonKey =
  | 'double_press'
  | 'scribes_school'
  | 'paper_silk_market'
  | 'saltpeter_warehouse'
  | 'return_court'
  | 'grain_court_barn'
  | 'trade_gate'
  | 'coast_guard_pier'
  | 'fishing_piles_yard'
  | 'kharsarum_warehouse'
  | 'tsinshan_temple'
  | 'temple_paper_yard'
  | 'liyan_weigh_yard'
  | 'xu_grain_court'
  | 'shantin_gate_gallery'
  | 'syuenin_paper_vats'
  | 'antszyan_watch_yard'
  | 'bridge_outpost'
  | 'fish_smoke_yard'
  | 'oar_net_racks'
  | 'salt_plates'
  | 'soot_kilns'
  | 'hoop_smithy'
  | 'road_stone_columns'
  | 'castle_outpost'
  | 'harbor_craft_yard'
  | 'paper_textile_yard'
  | 'caravan_supply_yard'
  | 'dzan_temple_generic'
  | 'dzan_civic_generic'

interface MonSpecEntry {
  key: DzanMonKey
  match: RegExp
  size: (name: string) => [number, number]
}

const MON_SPECS: readonly MonSpecEntry[] = [
  // 3291 Тяньян (столица)
  { key: 'double_press', match: /двор двусторонней печати|печатн.*двор.*тяньян|поворотн.*доск/i, size: () => [36, 20] },
  { key: 'scribes_school', match: /школа писар|школа обратной резьбы|писар.*архив/i, size: () => [28, 18] },
  { key: 'paper_silk_market', match: /рынок бумажных расписок|расписок и ш[её]лка|рынок ш[её]лка/i, size: () => [24, 16] },
  { key: 'saltpeter_warehouse', match: /склад.*каз[её]нной селитры|склад.*селитр/i, size: () => [24, 13] },

  // 3305 Сянин (городок)
  { key: 'return_court', match: /суд обратного листа|возвратн.*суд/i, size: () => [28, 18] },
  {
    key: 'grain_court_barn',
    match: /хлебные дворы|амбар.*залогов|зернов.*амбар.*сянин/i,
    size: (n) => (/склад|амбар/i.test(n) ? [22, 13] : [22, 14]),
  },
  { key: 'trade_gate', match: /торговые ворота|пробн.*оттиск.*ворот/i, size: () => [20, 14] },

  // 3271 Фэнлин (рыбацкая гавань и база флота)
  { key: 'coast_guard_pier', match: /причал береговой стражи|две галер|береговой стражи.*галер/i, size: () => [26, 15] },
  { key: 'fishing_piles_yard', match: /рыбацк.*двор белых свай|двор белых свай/i, size: () => [20, 14] },
  { key: 'kharsarum_warehouse', match: /склад харсарумск|харсарумских грузов/i, size: () => [22, 13] },

  // 3324 Циншань (храм)
  { key: 'temple_paper_yard', match: /двор храмовой бумаги|храмовой бумаги и ламп/i, size: () => [20, 14] },
  { key: 'tsinshan_temple', match: /обитель циншань|поминальный двор|храм циншань/i, size: () => [36, 22] },

  // 3498 Лиян (замок и весовой двор)
  { key: 'xu_grain_court', match: /зерновой суд|дома сюй|каз[её]нных закуп/i, size: () => [24, 15] },
  { key: 'liyan_weigh_yard', match: /лиянский весовой двор|весовой двор и ворота/i, size: () => [28, 16] },

  // 3388 Шаньтин, 3397 Сюэнин, 3507 Аньцзян
  { key: 'shantin_gate_gallery', match: /шаньтин.*ворот|нижн.*галере.*шаньтин|ворота.*нижняя галерея/i, size: () => [26, 16] },
  { key: 'syuenin_paper_vats', match: /бумажн.*чан|сушильн.*рамк.*сюэнин|промыв.*волокн.*сюэнин/i, size: () => [20, 14] },
  { key: 'antszyan_watch_yard', match: /нижний караульный двор аньцзяна|караульный двор аньцзяна/i, size: () => [24, 15] },

  // Выразительные типовые узлы остальных поселений
  { key: 'bridge_outpost', match: /мостов.*застав|тяньхэ/i, size: () => [18, 13] },
  { key: 'fish_smoke_yard', match: /чжоунин|коптильн.*рыб|вялен.*рыб|коптильн/i, size: () => [18, 13] },
  { key: 'oar_net_racks', match: /лунчжоу|стоек.*сет.*в[её]сел|сети и в[её]сла/i, size: () => [18, 13] },
  { key: 'salt_plates', match: /минань|морск.*сол|солян.*плит|плоских плит/i, size: () => [18, 13] },
  { key: 'soot_kilns', match: /сюэян|чернильн.*саж|ч[её]рной штукатурк|низк.*печ|сажи/i, size: () => [18, 13] },
  { key: 'hoop_smithy', match: /юцзян|железн.*обруч|наковал|кузниц/i, size: () => [18, 13] },
  { key: 'road_stone_columns', match: /чжоуян|колонн.*образц|дорожн.*камн/i, size: () => [18, 13] },
  {
    key: 'castle_outpost',
    match: /замок|палата|караул|застав|гарнизон|цитадел|крепост|знам[её]н|сячэн|миннин|ютин|сюэцзян|хуашань|шаньшань|цинан|хуалин/i,
    size: (n) => (/склад|амбар/i.test(n) ? [22, 13] : [22, 14]),
  },
  {
    key: 'harbor_craft_yard',
    match: /юнин|сяань|линин|лихэ|шаньчэн|цзинцзян|аньань|чжоухэ|причал|парус|лодк|сетей|отмел|лоз/i,
    size: (n) => (/склад|амбар/i.test(n) ? [18, 13] : [18, 13]),
  },
  {
    key: 'paper_textile_yard',
    match: /фэнхэ|чжоучжоу|цинцзян|хуацзян|байшань|юшан|лунлин|сялин|минян|цинлин|бумаг|волокн|ш[её]лк|шерст|холст|резьб|дос(?:к|ок)|восков/i,
    size: () => [18, 13],
  },
  {
    key: 'caravan_supply_yard',
    match: /фэншань|байнин|юшань|сюэлин|байтин|циннин|минчэн|минтин|тяньтин|фэнань|лиань|ючэн|хэхэ|цинхэ|минлин|цзинань|фэннин|сюэшань|вьюк|обоз|двор|навес|клад|колодец|стойл|просо|уголь|масл|смол|ов[её]с|садов/i,
    size: (n) => (/склад|амбар/i.test(n) ? [18, 13] : [18, 13]),
  },
  { key: 'dzan_temple_generic', match: /храм|обител|кумирн/i, size: () => [24, 15] },
  { key: 'dzan_civic_generic', match: /ратуш|управ|совет|суд|рынок/i, size: () => [20, 14] },
]

/** Согласует размер с лимитами MON_SIZE из city3dMonuments.ts */
function clampToMonSize(name: string, N: number, size: [number, number]): [number, number] {
  const n = name.toLowerCase()
  let maxL = 39
  let maxW = 23
  if (/немая палата|серый дом/.test(n)) {
    maxL = 17
    maxW = 17
  } else if (/маяк(?! *совет)|маячн/.test(n)) {
    maxL = 10
    maxW = 10
  } else if (/колокольн|звонниц|вышка/.test(n)) {
    maxL = 8
    maxW = 8
  } else if (/склад|пакгауз|амбар/.test(n)) {
    maxL = 29
    maxW = 13
  } else if (/верф/.test(n)) {
    maxL = 33
    maxW = 15
  } else if (/мануфактур|цеха|литейн|оружейн|солеварн|пивоварн/.test(n)) {
    maxL = 31
    maxW = 14
  } else if (/биржа|банк|вексельн|монетн|меняльн|таможн/.test(n)) {
    maxL = 25
    maxW = 17
  } else if (/академ|библиотек|университет|школа|редакц|типограф/.test(n) && N > 40) {
    maxL = 37
    maxW = 29
  } else if (/кастра|казармы|ставка|комендатур|управа|морского ордена|святого ордена/.test(n)) {
    maxL = 49
    maxW = 39
  } else if (/замок|цитадел|гнездо/.test(n) && N > 150) {
    maxL = 57
    maxW = 47
  }
  return [Math.min(size[0], maxL), Math.min(size[1], maxW)]
}

function matchMonKey(name: string): { key: DzanMonKey; size: [number, number] } | null {
  for (const spec of MON_SPECS) {
    if (spec.match.test(name)) return { key: spec.key, size: spec.size(name) }
  }
  return null
}

/** Размеры особых зданий Дзань Цинь (строго в пределах MON_SIZE) */
export function customMonSize(name: string, N: number, style: string): [number, number] | null {
  if (style !== 'dzan') return null
  const hit = matchMonKey(name)
  return hit ? clampToMonSize(name, N, hit.size) : null
}

// ============================================================================
// ЛОКАЛЬНАЯ СИСТЕМА КООРДИНАТ И БАЗОВЫЕ ПРИМИТИВЫ (СТРОГО БЕЗ КРЕСТОВ!)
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
    if (addPt && ctx.glows.length < 936) ctx.glows.push(wx, y + dy + sy * 0.5, wz)
  }

  const glowCyl = (u: number, v: number, dy: number, r: number, h: number, n: number, addPt = false): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).glow.cyl(wx, y + dy, wz, r, h, n, '#ffffff', r)
    if (addPt && ctx.glows.length < 936) ctx.glows.push(wx, y + dy + h * 0.5, wz)
  }

  return { X, Z, P, box, cyl, glow, glowCyl, x, y, z, rot }
}

type Frame = ReturnType<typeof makeFrame>

function groundRange(ctx: CityCustomCtx, F: Frame, hu: number, hv: number): { minG: number; maxG: number } {
  let minG = 1e9
  let maxG = -1e9
  for (const fu of [-1, -0.5, 0, 0.5, 1]) {
    for (const fv of [-1, -0.5, 0, 0.5, 1]) {
      const h = ctx.heightAt(F.X(fu * hu, fv * hv), F.Z(fu * hu, fv * hv))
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
  roadPad = 0.75,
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
      if (nearAnyBridge(ctx, wx, wz, roadPad + 0.9)) return false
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

function findWaterVSign(ctx: CityCustomCtx, F: Frame, probe = 14): 1 | -1 {
  const hPos = Math.min(
    ctx.heightAt(F.X(0, probe), F.Z(0, probe)),
    ctx.heightAt(F.X(0, probe * 1.45), F.Z(0, probe * 1.45))
  )
  const hNeg = Math.min(
    ctx.heightAt(F.X(0, -probe), F.Z(0, -probe)),
    ctx.heightAt(F.X(0, -probe * 1.45), F.Z(0, -probe * 1.45))
  )
  return hPos <= hNeg ? 1 : -1
}

/** Террасное основание: сажается на minG .. maxG без провисания даже на склонах terrain 4 / 6 */
function buildTerraceBase(
  ctx: CityCustomCtx,
  m: CustomMonInfo,
  L: number,
  W: number,
  deckAboveMaxG: number,
  topCol: string = PAL.stoneLight,
  baseCol: string = PAL.stoneDark,
  extraBottomDepth = 2.4
): { deckY: number; minG: number; maxG: number; B: Frame } {
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + deckAboveMaxG
  const baseH = deckY - (minG - extraBottomDepth)
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)
  B.box(0, 0, -baseH, L * 0.95, baseH, W * 0.93, baseCol)
  B.box(0, 0, -0.26, L * 0.97, 0.28, W * 0.95, topCol)
  return { deckY, minG, maxG, B }
}

/** Двускатная крыша Дзань Цинь с мягким переломом ската, открытыми стропилами и бордово-грушевым коньком */
function drawDzanRoof(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  su: number,
  sv: number,
  rise: number,
  roofCol: string = PAL.roofSlate,
  gableCol: string = PAL.ochreMid,
  opts: { alongV?: boolean; eave?: number; rafters?: boolean; ridgePear?: boolean } = {}
): void {
  const ch = ctx.chunkAt(F.X(u, v), F.Z(u, v))
  const eave = opts.eave ?? 0.34
  const hu = su * 0.5 + eave
  const hv = sv * 0.5 + eave
  const flare = Math.min(0.28, rise * 0.16)
  const ridgeCol = opts.ridgePear !== false ? PAL.pear : PAL.timberDark

  if (!opts.alongV) {
    const A0 = F.P(u - hu, v - hv, dy + flare * 0.35)
    const B0 = F.P(u + hu, v - hv, dy + flare * 0.35)
    const C0 = F.P(u + hu, v + hv, dy + flare * 0.35)
    const D0 = F.P(u - hu, v + hv, dy + flare * 0.35)
    const M0 = F.P(u - hu * 0.98, v - hv * 0.48, dy + rise * 0.42)
    const M1 = F.P(u + hu * 0.98, v - hv * 0.48, dy + rise * 0.42)
    const M2 = F.P(u + hu * 0.98, v + hv * 0.48, dy + rise * 0.42)
    const M3 = F.P(u - hu * 0.98, v + hv * 0.48, dy + rise * 0.42)
    const R0 = F.P(u - hu * 0.96, v, dy + rise)
    const R1 = F.P(u + hu * 0.96, v, dy + rise)

    pushRoofQuad(ch.roof, A0, B0, M1, M0, roofCol, 0.94)
    pushRoofQuad(ch.roof, M0, M1, R1, R0, roofCol, 1.0)
    pushRoofQuad(ch.roof, C0, D0, M3, M2, roofCol, 0.98)
    pushRoofQuad(ch.roof, M2, M3, R0, R1, roofCol, 1.04)

    ch.solid.tri(F.P(u - su * 0.5, v - sv * 0.5, dy), F.P(u - su * 0.5, v + sv * 0.5, dy), F.P(u - su * 0.5, v, dy + rise), gableCol, 0.94)
    ch.solid.tri(F.P(u + su * 0.5, v - sv * 0.5, dy), F.P(u + su * 0.5, v, dy + rise), F.P(u + su * 0.5, v + sv * 0.5, dy), gableCol, 0.94)

    F.box(u, v, dy + rise - 0.06, hu * 1.94, 0.18, 0.22, ridgeCol)
    for (const sd of [-1, 1]) F.box(u + sd * hu * 0.96, v, dy + rise + 0.02, 0.18, 0.26, 0.24, PAL.timberDark)
  } else {
    const A0 = F.P(u - hu, v - hv, dy + flare * 0.35)
    const B0 = F.P(u - hu, v + hv, dy + flare * 0.35)
    const C0 = F.P(u + hu, v + hv, dy + flare * 0.35)
    const D0 = F.P(u + hu, v - hv, dy + flare * 0.35)
    const M0 = F.P(u - hu * 0.48, v - hv * 0.98, dy + rise * 0.42)
    const M1 = F.P(u - hu * 0.48, v + hv * 0.98, dy + rise * 0.42)
    const M2 = F.P(u + hu * 0.48, v + hv * 0.98, dy + rise * 0.42)
    const M3 = F.P(u + hu * 0.48, v - hv * 0.98, dy + rise * 0.42)
    const R0 = F.P(u, v - hv * 0.96, dy + rise)
    const R1 = F.P(u, v + hv * 0.96, dy + rise)

    pushRoofQuad(ch.roof, A0, B0, M1, M0, roofCol, 0.94)
    pushRoofQuad(ch.roof, M0, M1, R1, R0, roofCol, 1.0)
    pushRoofQuad(ch.roof, C0, D0, M3, M2, roofCol, 0.98)
    pushRoofQuad(ch.roof, M2, M3, R0, R1, roofCol, 1.04)

    ch.solid.tri(F.P(u - su * 0.5, v - sv * 0.5, dy), F.P(u + su * 0.5, v - sv * 0.5, dy), F.P(u, v - sv * 0.5, dy + rise), gableCol, 0.94)
    ch.solid.tri(F.P(u - su * 0.5, v + sv * 0.5, dy), F.P(u, v + sv * 0.5, dy + rise), F.P(u + su * 0.5, v + sv * 0.5, dy), gableCol, 0.94)

    F.box(u, v, dy + rise - 0.06, 0.22, 0.18, hv * 1.94, ridgeCol)
    for (const sd of [-1, 1]) F.box(u, v + sd * hv * 0.96, dy + rise + 0.02, 0.24, 0.26, 0.18, PAL.timberDark)
  }

  if (opts.rafters !== false) {
    const n = Math.max(2, Math.floor(su / 2.2))
    for (let i = 0; i < n; i++) {
      const ru = u - su * 0.42 + (su * 0.84 * i) / Math.max(1, n - 1)
      F.box(ru, v + hv * 0.88, dy - 0.08, 0.11, 0.11, 0.44, PAL.timber)
      F.box(ru, v - hv * 0.88, dy - 0.08, 0.11, 0.11, 0.44, PAL.timber)
    }
  }
}

/** Открытый навес с бирюзовым или бумажным тентом на тёмных промасленных столбах */
function drawAwningCanopy(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  su: number,
  sv: number,
  postH: number,
  rise: number,
  awningCol: string = PAL.teal,
  opts: { cols?: number; closedBack?: boolean; paperSides?: boolean; backCol?: string; polePress?: boolean } = {}
): void {
  const cols = Math.max(2, opts.cols ?? 3)
  for (let i = 0; i < cols; i++) {
    const pu = u - su * 0.44 + (su * 0.88 * i) / (cols - 1)
    for (const sd of [-1, 1]) {
      F.box(pu, v + sd * (sv * 0.44), dy, 0.16, postH, 0.16, PAL.timberDark)
    }
  }
  if (opts.closedBack) {
    F.box(u, v - sv * 0.44, dy, su * 0.92, postH, 0.16, opts.backCol ?? PAL.ochreMid)
  }
  F.box(u, v, dy + postH - 0.1, su + 0.16, 0.14, sv + 0.14, PAL.timber)
  const ch = ctx.chunkAt(F.X(u, v), F.Z(u, v))
  const hu = su * 0.52
  const hv = sv * 0.54
  const A = F.P(u - hu, v - hv, dy + postH + rise)
  const B = F.P(u + hu, v - hv, dy + postH + rise)
  const C = F.P(u + hu, v + hv, dy + postH)
  const D = F.P(u - hu, v + hv, dy + postH)
  ch.solid.quad(A, B, C, D, awningCol, 1.0)
  // Бордюрный подзор тента и прижимные жерди (для приморских ветров)
  F.box(u, v + hv * 0.96, dy + postH - 0.14, hu * 2, 0.16, 0.06, awningCol === PAL.paper ? PAL.teal : PAL.pear)
  if (opts.polePress) {
    for (const sd of [-1, 1]) F.box(u + sd * hu * 0.5, v, dy + postH + rise * 0.5 + 0.06, 0.1, 0.1, sv * 1.04, PAL.timberLight)
  }
  if (opts.paperSides) {
    for (const sd of [-1, 1]) F.box(u + sd * su * 0.45, v, dy + postH * 0.45, 0.06, postH * 0.5, sv * 0.68, PAL.paper)
  }
}

/** Многоячейковое бумажное окно Дзань Цинь (4×3 ячейки, строго без одиночного креста!) */
function drawDzanLatticeWindow(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  w: number,
  h: number,
  lit = true,
  addPt = false,
  alongU = true
): void {
  const wx = F.X(u, v)
  const wz = F.Z(u, v)
  const WF = makeFrame(ctx, wx, F.y + dy, wz, F.rot + (alongU ? 0 : Math.PI / 2))
  WF.box(0, 0, -0.05, w + 0.24, h + 0.16, 0.1, PAL.pear)
  WF.box(0, 0, h + 0.08, w + 0.34, 0.12, 0.14, PAL.timberDark)
  if (lit) {
    WF.glow(0, 0.03, 0.02, w - 0.08, h - 0.04, 0.06, 0, addPt)
  } else {
    WF.box(0, 0.03, 0.02, w - 0.08, h - 0.04, 0.06, PAL.paper)
  }
  // 3 вертикальные и 2 горизонтальные планки — никогда не дают одиночный крест
  for (const fx of [-0.26, 0, 0.26]) WF.box(fx * w, 0.05, 0.02, 0.045, h - 0.04, 0.07, PAL.timber)
  for (const fy of [0.33, 0.67]) WF.box(0, 0.05, fy * h, w - 0.08, 0.045, 0.07, PAL.timber)
}

/** Низкая глиняная лампа Дзань Цинь с тёплым свечением ночью */
function drawClayLamp(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  scale = 1.0,
  opts: { plinthH?: number; addPt?: boolean } = {}
): void {
  const ch = ctx.chunkAt(x, z)
  const s = scale
  const ph = opts.plinthH ?? 0.14 * s
  if (ph > 0.01) ch.solid.box(x, y - 0.05, z, 0.46 * s, ph + 0.05, 0.46 * s, PAL.stoneDark)
  const baseY = y + ph
  ch.solid.cyl(x, baseY, z, 0.17 * s, 0.28 * s, 8, PAL.clay, 0.13 * s)
  ch.solid.cyl(x, baseY + 0.28 * s, z, 0.13 * s, 0.17 * s, 8, PAL.clayDark, 0.27 * s)
  ch.glow.cyl(x, baseY + 0.42 * s, z, 0.11 * s, 0.18 * s, 7, '#ffffff', 0.04 * s)
  if (opts.addPt !== false && ctx.glows.length < 936) ctx.glows.push(x, baseY + 0.52 * s, z)
}

/** Фонарь на тёмно-деревянном столбике или на причальной свае (БЕЗ крестов) */
function drawPostLantern(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  rot = 0,
  scale = 1.0,
  opts: { postH?: number; onPile?: boolean; addPt?: boolean } = {}
): void {
  const ch = ctx.chunkAt(x, z)
  const s = scale
  const postH = opts.postH ?? 1.9 * s
  if (!opts.onPile) ch.solid.box(x, y - 0.1, z, 0.44 * s, 0.3 * s, 0.44 * s, PAL.stoneDark, rot)
  const pTop = y + (opts.onPile ? 0 : 0.2 * s) + postH
  if (postH > 0) ch.solid.box(x, y + (opts.onPile ? 0 : 0.2 * s), z, 0.14 * s, postH, 0.14 * s, PAL.timberDark, rot)
  ch.solid.box(x, pTop, z, 0.42 * s, 0.09 * s, 0.42 * s, PAL.pear, rot)
  ch.glow.box(x, pTop + 0.09 * s, z, 0.26 * s, 0.38 * s, 0.26 * s, '#ffffff', rot)
  for (const a of [0.785, 2.356, 3.927, 5.498]) {
    ch.solid.box(x + Math.cos(rot + a) * 0.17 * s, pTop + 0.09 * s, z + Math.sin(rot + a) * 0.17 * s, 0.05 * s, 0.38 * s, 0.05 * s, PAL.timber)
  }
  ch.roof.cyl(x, pTop + 0.47 * s, z, 0.44 * s, 0.24 * s, 4, PAL.roofSlate, 0.08 * s, true, rot + Math.PI / 4)
  ch.solid.cyl(x, pTop + 0.71 * s, z, 0.08 * s, 0.12 * s, 6, PAL.brass, 0.02 * s)
  if (opts.addPt !== false && ctx.glows.length < 936) ctx.glows.push(x, pTop + 0.28 * s, z)
}

/** Двусторонняя бордово-грушевая резная доска на двух опорах (лицевая и оборотная резьба, без крестов) */
function drawPearCarvedBoard(
  F: Frame,
  u: number,
  v: number,
  dy: number,
  w: number,
  h: number,
  opts: { pivotTilt?: number; canopy?: boolean; heavyPiers?: boolean } = {}
): void {
  const pierW = opts.heavyPiers ? 0.34 : 0.16
  const pierD = opts.heavyPiers ? 0.38 : 0.18
  for (const sd of [-1, 1]) {
    if (opts.heavyPiers) {
      F.box(u + sd * (w * 0.56), v, dy, pierW * 1.45, 0.36, pierD * 1.45, PAL.stoneDark)
      F.box(u + sd * (w * 0.56), v, dy + 0.36, pierW, h * 0.92, pierD, PAL.timberDark)
      F.box(u + sd * (w * 0.56), v, dy + h * 0.95, pierW * 1.35, 0.24, pierD * 1.35, PAL.pear)
    } else {
      F.box(u + sd * (w * 0.52), v, dy, pierW, h, pierD, PAL.timberDark)
    }
  }
  // Горизонтальная поворотная ось и цапфы
  const midY = dy + h * 0.55
  F.box(u, v, midY - 0.06, w * 1.18, 0.12, 0.12, PAL.brass)
  // Сама двусторонняя резная доска (слегка повёрнута по оси, если pivotTilt)
  const boardH = h * 0.62
  const boardY = midY - boardH * 0.48
  const tilt = opts.pivotTilt ?? 0
  F.box(u, v, boardY, w * 0.88, boardH, 0.16, PAL.pear, tilt)
  F.box(u, v, boardY + 0.08, w * 0.78, boardH * 0.84, 0.2, PAL.pearBright, tilt)
  // Резная светлая печатная пластина с ОБЕИХ сторон (лицевая и оборотная!)
  const cosT = Math.cos(tilt)
  const sinT = Math.sin(tilt)
  for (const side of [-1, 1]) {
    const off = side * 0.11
    F.box(u - off * sinT, v + off * cosT, boardY + boardH * 0.16, w * 0.66, boardH * 0.66, 0.04, PAL.paper, tilt)
    for (let r = 0; r < 3; r++) {
      F.box(
        u - (off + side * 0.025) * sinT,
        v + (off + side * 0.025) * cosT,
        boardY + boardH * (0.26 + r * 0.18),
        w * (r === 2 ? 0.36 : 0.52),
        0.055,
        0.03,
        r === 2 ? PAL.pearDark : PAL.timberDark,
        tilt
      )
    }
  }
  if (opts.canopy) {
    F.box(u, v, dy + h + 0.04, w * 1.24, 0.14, 0.55, PAL.roofSlate)
    F.box(u, v, dy + h + 0.18, w * 1.12, 0.1, 0.22, PAL.pear)
  }
}

/** Чёрная причальная свая с белой верхушкой (+ опциональный тёплый фонарь сверху) */
function drawWhiteCapPile(
  ctx: CityCustomCtx,
  x: number,
  yBot: number,
  yTop: number,
  z: number,
  r = 0.22,
  withLantern = false,
  rot = 0
): void {
  const ch = ctx.chunkAt(x, z)
  const totalH = Math.max(0.8, yTop - yBot)
  const capH = Math.min(0.38, totalH * 0.28)
  ch.solid.cyl(x, yBot, z, r * 1.06, totalH - capH, 8, PAL.pileBlack, r)
  ch.solid.cyl(x, yTop - capH, z, r * 1.08, capH, 8, PAL.pileWhite, r * 1.04)
  if (withLantern) {
    drawPostLantern(ctx, x, yTop, z, rot, 0.72, { postH: 0.72, onPile: true, addPt: true })
  }
}

/** Каменная лестница по оси v с регистрацией addClimb */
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
  const steps = Math.max(3, Math.round(len / 0.56))
  const stepD = len / steps
  const rise = dy1 - dy0
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps
    const sv = v0 + (v1 - v0) * t
    const sh = Math.max(0.22, rise * ((i + 1) / steps))
    F.box(u, sv, dy0, width, sh, stepD + 0.08, i % 2 === 0 ? PAL.stoneLight : PAL.stone)
  }
  for (const sd of [-1, 1]) {
    F.box(u + sd * (width * 0.5 + 0.2), (v0 + v1) * 0.5, dy0, 0.34, Math.max(0.4, rise * 0.78 + 0.3), len + 0.24, PAL.stoneDark)
  }
  if (addClimb) {
    ctx.addClimb(F.X(u, v0), F.Z(u, v0), F.X(u, v1), F.Z(u, v1), width - 0.24, F.y + dy0 + 0.08, F.y + dy1 + 0.08)
  }
}

/** Вертикальная деревянная рамка натянутого листа бумаги (опционально с двумя длинными волокнами на свету) */
function drawPaperFrame(
  F: Frame,
  u: number,
  v: number,
  dy: number,
  w: number,
  h: number,
  twoFibers = false,
  extraRot = 0
): void {
  const c = Math.cos(extraRot)
  const s = Math.sin(extraRot)
  const px = (du: number, dv: number): [number, number] => [u + du * c - dv * s, v + du * s + dv * c]
  for (const sd of [-1, 1]) {
    const [su, sv] = px(sd * w * 0.46, 0)
    F.box(su, sv, dy, 0.1, h, 0.1, PAL.timberDark, extraRot)
  }
  F.box(u, v, dy + h * 0.92, w, 0.09, 0.1, PAL.timber, extraRot)
  F.box(u, v, dy + h * 0.14, w, 0.09, 0.1, PAL.timber, extraRot)
  // Бумажный натянутый лист
  F.box(u, v, dy + h * 0.18, w * 0.84, h * 0.72, 0.04, PAL.paperBright, extraRot)
  if (twoFibers) {
    for (const sd of [-1, 1]) {
      const [fu, fv] = px(sd * w * 0.16, 0)
      F.box(fu, fv, dy + h * 0.2, 0.055, h * 0.68, 0.065, PAL.pear, extraRot)
    }
  }
}

/** Стойка сушки сетей и/или вёсел */
function drawNetRack(F: Frame, u: number, v: number, dy: number, w: number, h: number, mode: 'nets' | 'oars' | 'both'): void {
  for (const sd of [-1, 1]) {
    F.box(u + sd * w * 0.45, v, dy, 0.12, h, 0.12, PAL.timberDark)
  }
  F.box(u, v, dy + h * 0.92, w, 0.1, 0.1, PAL.timber)
  F.box(u, v, dy + h * 0.36, w, 0.08, 0.08, PAL.timberLight)
  if (mode === 'nets' || mode === 'both') {
    F.box(u, v, dy + h * 0.24, w * 0.82, h * 0.64, 0.06, PAL.hemp)
  }
  if (mode === 'oars' || mode === 'both') {
    const nOars = 4
    for (let i = 0; i < nOars; i++) {
      const ou = u - w * 0.34 + (w * 0.68 * i) / (nOars - 1)
      F.box(ou, v + 0.18, dy + 0.04, 0.09, h * 0.92, 0.08, PAL.timberLight)
      F.box(ou, v + 0.18, dy + 0.06, 0.18, h * 0.34, 0.05, PAL.clayWarm)
    }
  }
}

/** Коромысловые весы на П-образной раме (БЕЗ креста!) */
function drawBeamScales(F: Frame, u: number, v: number, dy: number, s = 1.0, withSacks = true): void {
  F.box(u, v, dy, 2.3 * s, 0.22 * s, 1.15 * s, PAL.stoneDark)
  for (const sd of [-1, 1]) {
    F.box(u + sd * 0.92 * s, v, dy + 0.22 * s, 0.14 * s, 1.9 * s, 0.14 * s, PAL.timberDark)
  }
  F.box(u, v, dy + 2.02 * s, 2.05 * s, 0.14 * s, 0.16 * s, PAL.timber)
  // Наклонное коромысло с двумя чашами на подвесах
  F.box(u, v, dy + 1.65 * s, 1.7 * s, 0.1 * s, 0.1 * s, PAL.brass, 0.08)
  for (const sd of [-1, 1]) {
    const cu = u + sd * 0.72 * s
    F.box(cu, v, dy + 0.88 * s, 0.04 * s, 0.78 * s, 0.04 * s, PAL.iron)
    F.cyl(cu, v, dy + 0.76 * s, 0.32 * s, 0.14 * s, 8, PAL.brassDark)
    if (withSacks && sd > 0) {
      F.cyl(cu, v, dy + 0.9 * s, 0.22 * s, 0.42 * s, 8, PAL.grain, 0.16 * s)
    } else if (sd < 0) {
      F.cyl(cu, v, dy + 0.9 * s, 0.16 * s, 0.24 * s, 8, PAL.iron, 0.12 * s)
    }
  }
}

/** Односторонний вымпел/знамя Дзань Цинь (БЕЗ крестовой перекладины) */
function drawBanner(ctx: CityCustomCtx, x: number, y: number, z: number, rot: number, height = 3.8, col: string = PAL.pear): void {
  const ch = ctx.chunkAt(x, z)
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  ch.solid.box(x, y, z, 0.1, height, 0.1, PAL.timberDark)
  ch.solid.cyl(x, y + height, z, 0.11, 0.18, 8, PAL.brass, 0.04)
  const bw = 0.85
  const bh = height * 0.46
  ch.solid.box(x + c * bw * 0.5, y + height - 0.14, z + s * bw * 0.5, bw + 0.06, 0.06, 0.06, PAL.brass, rot)
  ch.solid.box(x + c * bw * 0.5, y + height - 0.14 - bh, z + s * bw * 0.5, bw, bh, 0.05, col, rot)
}

/** Сторожевая галера Фэнлина или прибрежная джонка (с вёслами, бирюзовым/бордовым парусом/тентом, кормовыми огнями, БЕЗ крестов) */
function drawGalleyOrBoat(
  ctx: CityCustomCtx,
  x: number,
  yWater: number,
  z: number,
  rot: number,
  len: number,
  variant: 'galley' | 'junk',
  altColor = false
): void {
  const F = makeFrame(ctx, x, yWater, z, rot)
  const isGalley = variant === 'galley'
  const wd = len * (isGalley ? 0.26 : 0.34)
  const hullH = isGalley ? 1.05 : 0.72
  const hullCol = isGalley ? PAL.timberDark : PAL.timberLight
  const trimCol = altColor ? PAL.teal : PAL.pear

  // Килевой корпус, палуба и острый нос
  F.box(0, 0, -0.22, len * 0.74, hullH, wd, hullCol)
  F.box(0, 0, hullH - 0.24, len * 0.68, 0.1, wd * 0.88, PAL.ochreShade)
  F.box(0, wd * 0.48, hullH - 0.24, len * 0.72, 0.24, 0.12, trimCol)
  F.box(0, -wd * 0.48, hullH - 0.24, len * 0.72, 0.24, 0.12, trimCol)
  F.cyl(len * 0.42, 0, -0.18, wd * 0.42, hullH + 0.18, 3, hullCol, 0.08)

  if (isGalley) {
    // Кормовая рубка под бирюзовым или бордово-грушевым тентом
    F.box(-len * 0.18, 0, hullH - 0.14, len * 0.28, 0.95, wd * 0.78, PAL.ochreMid)
    F.box(-len * 0.18, 0, hullH + 0.81, len * 0.32, 0.16, wd * 0.86, trimCol)
    // Асимметричный парус джонки с бамбуковыми латтами (смещён от мачты к корме — БЕЗ креста!)
    const mastU = len * 0.14
    const mastH = Math.min(4.8, len * 0.46)
    F.cyl(mastU, 0, hullH - 0.14, 0.1, mastH, 6, PAL.timber)
    const sailW = len * 0.26
    const sailH = mastH * 0.72
    const sailU = mastU - sailW * 0.48
    F.box(sailU, 0, hullH + mastH * 0.2, sailW, sailH, 0.06, altColor ? PAL.pear : PAL.tealBright)
    for (let r = 0; r < 3; r++) {
      F.box(sailU, 0, hullH + mastH * (0.28 + r * 0.24), sailW + 0.1, 0.06, 0.09, PAL.timberDark)
    }
    // Ряды вёсел по обоим бортам
    const oarCount = Math.max(4, Math.round(len / 1.8))
    for (let i = 0; i < oarCount; i++) {
      const ou = -len * 0.02 + (len * 0.34 * i) / Math.max(1, oarCount - 1)
      for (const sd of [-1, 1]) {
        const ox = F.X(ou, sd * (wd * 0.56))
        const oz = F.Z(ou, sd * (wd * 0.56))
        ctx.chunkAt(ox, oz).solid.box(ox, yWater + 0.24, oz, 0.08, 0.08, wd * 0.95, PAL.timberLight, rot + sd * 0.22)
      }
    }
    // Кормовой фонарь
    F.box(-len * 0.35, 0, hullH - 0.14, 0.1, 1.35, 0.1, PAL.timberDark)
    F.glow(-len * 0.35, 0, hullH + 1.12, 0.26, 0.34, 0.26, 0, true)
    drawBanner(ctx, F.X(-len * 0.3, -wd * 0.32), yWater + hullH - 0.14, F.Z(-len * 0.3, -wd * 0.32), rot, 2.5, PAL.teal)
  } else {
    // Прибрежная джонка/лодка с бирюзовым тентом
    F.box(-len * 0.06, 0, hullH - 0.16, len * 0.38, 0.62, wd * 0.74, PAL.timber)
    F.box(-len * 0.06, 0, hullH + 0.44, len * 0.42, 0.14, wd * 0.82, PAL.tealBright)
    for (const sd of [-1, 1]) {
      F.box(len * 0.08, sd * (wd * 0.55), 0.18, 0.07, 0.07, wd * 0.8, PAL.timberLight)
    }
    F.glow(-len * 0.3, 0, hullH + 0.12, 0.18, 0.24, 0.18, 0, true)
  }
}

/** Замковая стена с зубцами и опциональным проёмом/башенкой */
function drawWallSegment(F: Frame, u: number, v: number, dy: number, len: number, h: number, thick: number, merlons = true): void {
  F.box(u, v, dy, len, h, thick, PAL.stone)
  F.box(u, v, dy + h, len + 0.14, 0.18, thick + 0.16, PAL.stoneLight)
  if (merlons) {
    const n = Math.max(2, Math.floor(len / 1.4))
    for (let i = 0; i < n; i++) {
      const mu = u - len * 0.44 + (len * 0.88 * i) / Math.max(1, n - 1)
      F.box(mu, v, dy + h + 0.18, 0.55, 0.58, thick * 0.85, PAL.stoneLight)
    }
  }
}

// ============================================================================
// 1. ТЯНЬЯН (3291): ДВОР ПЕЧАТИ, ШКОЛА ПИСАРЕЙ, РЫНОК, СЕЛИТРА
// ============================================================================

/** 1. Двор двусторонней печати (36×20): сквозной зал, ступени с обеих сторон, поворотная двусторонняя доска, свет обоих входов */
function buildDoublePressCourt(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 32, W / 18)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.5 * s, PAL.stoneLight, PAL.stoneDark, 2.8)

  // Широкие открытые каменные ступени по ОБЕ стороны зала (+v и -v)
  const stairW = Math.min(L * 0.34, 9.5 * s)
  for (const side of [-1, 1] as const) {
    const vOuter = side * W * 0.49
    const vInner = side * W * 0.27
    const gOut = Math.min(-0.12, ctx.heightAt(B.X(0, vOuter), B.Z(0, vOuter)) - deckY - 0.1)
    drawStoneStair(ctx, B, 0, vOuter, vInner, gOut, 0, stairW, true)
    // Лампы по обоим краям каждой лестницы (освещение ОБОИХ входов ночью!)
    for (const sd of [-1, 1]) {
      drawClayLamp(ctx, B.X(sd * (stairW * 0.52 + 0.55 * s), side * W * 0.36), deckY, B.Z(sd * (stairW * 0.52 + 0.55 * s), side * W * 0.36), 1.05 * s)
      drawPostLantern(ctx, B.X(sd * (stairW * 0.45), side * W * 0.25), deckY, B.Z(sd * (stairW * 0.45), side * W * 0.25), m.rot, 0.85 * s, {
        postH: 2.0 * s,
        addPt: true,
      })
    }
  }

  // Сквозной проходной зал Двора печати: открытые ступени по обе стороны (+v/-v), парящая крыша на резных колоннах
  // и компактные шкафы резчиков только по внешним краям (±0.42 L), чтобы поворотная доска читалась со всех 4 сторон!
  const hallW = W * 0.54
  const wingH = 3.9 * s
  const pillarUs = [-L * 0.42, -L * 0.16, L * 0.16, L * 0.42]
  for (const pu of pillarUs) {
    for (const pv of [-hallW * 0.46, hallW * 0.46]) {
      B.box(pu, pv, 0, 0.52 * s, 0.42 * s, 0.52 * s, PAL.stoneDark)
      B.box(pu, pv, 0.42 * s, 0.34 * s, wingH - 0.42 * s, 0.34 * s, PAL.timberDark)
      B.box(pu, pv, wingH - 0.32 * s, 0.48 * s, 0.28 * s, 0.48 * s, PAL.pear)
    }
  }
  // Резные продольные обвязки-архитравы под кровлей + невысокие балюстрады между наружными пролётами
  for (const pv of [-hallW * 0.46, hallW * 0.46]) {
    B.box(0, pv, wingH - 0.3 * s, L * 0.88, 0.28 * s, 0.28 * s, PAL.pear)
  }
  for (const sd of [-1, 1]) {
    // Открытые столы резчиков и невысокий шкафчик с бумагой под крайними пролётами
    const edgeU = sd * L * 0.31
    B.box(edgeU, -hallW * 0.32, 0, 1.45 * s, 0.72 * s, 1.85 * s, PAL.timberLight)
    B.box(edgeU, -hallW * 0.32, 0.72 * s, 0.75 * s, 0.08 * s, 0.85 * s, PAL.paperBright)
    B.box(edgeU, hallW * 0.32, 0, 1.45 * s, 0.72 * s, 1.85 * s, PAL.timberLight)
    B.box(edgeU, hallW * 0.32, 0.72 * s, 0.65 * s, 0.12 * s, 0.65 * s, PAL.pear)
    // Невысокие резные перильца на наружных краях (±0.42 L), середина у входов (±v) остаётся полностью открытой
    B.box(sd * L * 0.42, 0, 0, 0.2 * s, 0.85 * s, hallW * 0.86, PAL.pearDark)
  }

  // Единая высокая проходная крыша над всем залом + повышенный световой фонарь-ярус над центром
  drawDzanRoof(ctx, B, 0, 0, wingH, L * 0.92, hallW + 0.55 * s, 2.0 * s, PAL.roofSlate, PAL.ochreMid, { eave: 0.5 * s })
  const lanternY = wingH + 1.3 * s
  B.box(0, 0, lanternY, L * 0.36, 1.15 * s, hallW * 0.48, PAL.pearDark)
  drawDzanRoof(ctx, B, 0, 0, lanternY + 1.15 * s, L * 0.4, hallW * 0.52, 1.15 * s, PAL.roofPlum, PAL.pear, { eave: 0.3 * s })

  // ЦЕНТРАЛЬНАЯ КРУПНАЯ ПОВОРОТНАЯ ДВУСТОРОННЯЯ РЕЗНАЯ ДОСКА НА ДВУХ МОЩНЫХ РЕЗНЫХ ОПОРАХ!
  B.box(0, 0, 0, 5.4 * s, 0.4 * s, 2.4 * s, PAL.stoneLight)
  drawPearCarvedBoard(B, 0, 0, 0.4 * s, 3.8 * s, 3.3 * s, { pivotTilt: 0.24, canopy: false, heavyPiers: true })
  // Яркие подвесные светильники по обеим сторонам доски и на обоих проходных входах (±v)
  for (const side of [-1, 1]) {
    B.glow(0, side * 1.45 * s, 2.75 * s, 0.38 * s, 0.46 * s, 0.38 * s, 0, true)
    B.glow(0, side * hallW * 0.44, 2.85 * s, 0.42 * s, 0.44 * s, 0.42 * s, 0, true)
  }

  markFootprint(ctx, B, L, W, m)
  return deckY + lanternY + 2.4 * s
}

/** 2. Школа писарей и архив (28×18): учебный зал со столиками с дощечками + высокий закрытый бумажный архив со стеллажами */
function buildScribesSchoolArchive(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 24, W / 16)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.42 * s)

  // Левая половина (-u): открытый учебный зал писарей с рядами столиков и дощечками
  const sU = -L * 0.21
  const sL = L * 0.46
  const sW = W * 0.72
  const sh = 2.95 * s
  drawAwningCanopy(ctx, B, sU, 0, 0, sL, sW, sh, 0.9 * s, PAL.paper, { cols: 3, closedBack: true, backCol: PAL.ochre })
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const du = sU - sL * 0.28 + (sL * 0.56 * col) / 2
      const dv = -sW * 0.12 + row * sW * 0.32
      B.box(du, dv, 0, 1.35 * s, 0.68 * s, 0.85 * s, PAL.timberLight)
      B.box(du, dv, 0.68 * s, 0.56 * s, 0.07 * s, 0.44 * s, PAL.paperBright)
      B.box(du + 0.36 * s, dv, 0.68 * s, 0.28 * s, 0.1 * s, 0.28 * s, PAL.pear)
    }
  }
  drawPearCarvedBoard(B, sU, -sW * 0.36, 0, 2.2 * s, 1.8 * s)

  // Правая половина (+u): высокий закрытый бумажный архив со стеллажами
  const aU = L * 0.25
  const aL = L * 0.38
  const aW = W * 0.74
  const ah = 4.6 * s
  B.box(aU, 0, 0, aL, ah, aW, PAL.ochreMid)
  B.box(aU, 0, ah - 0.26 * s, aL + 0.2 * s, 0.28 * s, aW + 0.2 * s, PAL.pear)
  drawDzanRoof(ctx, B, aU, 0, ah, aL, aW, 1.85 * s, PAL.roofPlum, PAL.ochre, { alongV: true, eave: 0.36 * s })
  // Закрытая дверь архива с бордовой рамой и засовами
  B.box(aU, aW * 0.5 + 0.04, 0, 1.9 * s, 2.6 * s, 0.14 * s, PAL.pear)
  B.box(aU, aW * 0.5 + 0.1, 1.2 * s, 1.5 * s, 0.16 * s, 0.1 * s, PAL.iron)
  // Открытая галерея/окно стеллажей архива со свитками
  B.box(aU - aL * 0.5 - 0.06, 0, 0.6 * s, 0.38 * s, 2.8 * s, aW * 0.64, PAL.timberDark)
  for (let shelf = 0; shelf < 3; shelf++) {
    const sy = (0.9 + shelf * 0.78) * s
    B.box(aU - aL * 0.5 - 0.12, 0, sy, 0.42 * s, 0.08 * s, aW * 0.58, PAL.timberLight)
    for (let k = -2; k <= 2; k++) {
      B.box(aU - aL * 0.5 - 0.14, k * 0.62 * s, sy + 0.08 * s, 0.3 * s, 0.34 * s, 0.42 * s, k % 2 === 0 ? PAL.paperBright : PAL.hemp)
    }
  }
  drawDzanLatticeWindow(ctx, B, aU, aW * 0.5 + 0.04, 2.9 * s, aL * 0.48, 1.15 * s, true, true)
  drawClayLamp(ctx, B.X(0, W * 0.38), deckY, B.Z(0, W * 0.38), 1.0 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + ah + 1.9 * s
}

/** 3. Рынок бумажных расписок и шёлка (24×16): прилавки с рулонами, бирюзовые и бумажные навесы, доска счетов */
function buildPaperSilkMarket(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 22, W / 15)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.36 * s)

  const cols = [PAL.tealBright, PAL.paper, PAL.teal, PAL.paperBright]
  const silkCols = [PAL.tealBright, PAL.pearBright, PAL.grainGold, PAL.paperBright]

  for (const rowSign of [-1, 1]) {
    const rv = rowSign * W * 0.25
    for (let i = 0; i < 3; i++) {
      const su = -L * 0.28 + (L * 0.56 * i) / 2
      drawAwningCanopy(ctx, B, su, rv, 0, L * 0.24, W * 0.32, 2.35 * s, 0.65 * s, cols[(i + (rowSign > 0 ? 1 : 0)) % cols.length], { cols: 2 })
      B.box(su, rv, 0, L * 0.2, 0.72 * s, 1.05 * s, PAL.timberLight)
      // Рулоны шёлка и стопки расписок на прилавке
      for (let k = 0; k < 3; k++) {
        B.cyl(su - 0.65 * s + k * 0.65 * s, rv, 0.72 * s, 0.22 * s, 0.68 * s, 8, silkCols[(i + k) % silkCols.length])
      }
      B.box(su + 0.85 * s, rv, 0.72 * s, 0.55 * s, 0.22 * s, 0.45 * s, PAL.paperBright)
    }
  }

  // Учебная рыночная доска счетов в центре прохода + лампы
  drawPearCarvedBoard(B, -L * 0.04, 0, 0, 2.3 * s, 1.85 * s, { canopy: true })
  drawClayLamp(ctx, B.X(-L * 0.38, 0), deckY, B.Z(-L * 0.38, 0), 0.95 * s)
  drawClayLamp(ctx, B.X(L * 0.38, 0), deckY, B.Z(L * 0.38, 0), 0.95 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + 3.1 * s
}

/** 4. Склады казённой селитры (24×13): каменные амбары с глухими засовами и бочками под навесом */
function buildSaltpeterWarehouse(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 22, W / 12)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.38 * s)

  const bL = L * 0.58
  const bW = W * 0.62
  const bh = 3.25 * s
  const bu = -L * 0.14
  B.box(bu, -W * 0.08, 0, bL, bh, bW, PAL.stone)
  B.box(bu, -W * 0.08, bh - 0.22 * s, bL + 0.2 * s, 0.22 * s, bW + 0.2 * s, PAL.stoneDark)
  drawDzanRoof(ctx, B, bu, -W * 0.08, bh, bL, bW, 1.45 * s, PAL.roofDark, PAL.stoneLight, { eave: 0.28 * s, ridgePear: false })
  // Контрфорсы и глухие ворота с массивными железными засовами
  for (const du of [-bL * 0.26, bL * 0.26]) {
    B.box(bu + du, -W * 0.08 + bW * 0.5 + 0.04, 0, 2.0 * s, 2.35 * s, 0.14 * s, PAL.timberDark)
    B.box(bu + du, -W * 0.08 + bW * 0.5 + 0.12, 1.05 * s, 2.25 * s, 0.18 * s, 0.12 * s, PAL.iron)
    B.box(bu + du, -W * 0.08 + bW * 0.5 + 0.12, 1.65 * s, 2.25 * s, 0.16 * s, 0.12 * s, PAL.iron)
  }

  // Навес сбоку (+u) с бочками селитры и мешками
  const sU = L * 0.3
  drawAwningCanopy(ctx, B, sU, -W * 0.06, 0, L * 0.28, W * 0.64, 2.55 * s, 0.75 * s, PAL.paper, { cols: 2 })
  for (let i = 0; i < 4; i++) {
    const bv = -W * 0.24 + (W * 0.48 * (i % 2))
    const bu2 = sU + (i < 2 ? -0.65 * s : 0.65 * s)
    B.cyl(bu2, bv, 0, 0.42 * s, 0.92 * s, 9, PAL.timberLight)
    B.cyl(bu2, bv, 0.28 * s, 0.44 * s, 0.09 * s, 9, PAL.iron, 0.44 * s, false)
    B.cyl(bu2, bv, 0.68 * s, 0.44 * s, 0.09 * s, 9, PAL.iron, 0.44 * s, false)
  }
  B.cyl(bu, W * 0.32, 0, 0.45 * s, 0.72 * s, 8, PAL.salt, 0.25 * s)
  drawClayLamp(ctx, B.X(L * 0.12, W * 0.36), deckY, B.Z(L * 0.12, W * 0.36), 0.92 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + bh + 1.55 * s
}

// ============================================================================
// 2. СЯНИН (3305): СУД ОБРАТНОГО ЛИСТА, ХЛЕБНЫЕ ДВОРЫ, ТОРГОВЫЕ ВОРОТА
// ============================================================================

/** 5. Суд обратного листа (28×18): РАЗДЕЛЬНЫЕ рыночные и судебные ворота в два двора; навес, лавки, стойки оглашения, сундуки описей */
function buildReturnCourt(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 26, W / 16)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.45 * s)

  // Внешний периметр стен (с ДВУМЯ раздельными проёмами ворот на +v!) + центральная разделительная стена u = 0
  const wallH = 2.4 * s
  B.box(0, -W * 0.44, 0, L * 0.92, wallH, 0.48 * s, PAL.ochre)
  B.box(0, 0, 0, 0.46 * s, wallH, W * 0.86, PAL.ochreMid) // Разделение на два разных двора!
  B.box(0, 0, wallH, 0.56 * s, 0.2 * s, W * 0.88, PAL.pear)
  for (const sd of [-1, 1]) {
    B.box(sd * L * 0.45, 0, 0, 0.46 * s, wallH, W * 0.86, PAL.ochre)
  }

  // ПЕРЕДНИЕ ВОРОТА: 1) Левые рыночные ворота (-L*0.23, +v); 2) Правые судебные ворота (+L*0.23, +v)
  const frontV = W * 0.42
  B.box(-L * 0.4, frontV, 0, L * 0.14, wallH, 0.46 * s, PAL.ochre)
  B.box(-L * 0.06, frontV, 0, L * 0.1, wallH, 0.46 * s, PAL.ochre)
  B.box(L * 0.06, frontV, 0, L * 0.1, wallH, 0.46 * s, PAL.ochre)
  B.box(L * 0.4, frontV, 0, L * 0.14, wallH, 0.46 * s, PAL.ochre)

  // Надстройка рыночных ворот (-u) — широкий открытый проезд под бирюзово-бумажным козырьком
  const mGateU = -L * 0.23
  for (const sd of [-1, 1]) B.box(mGateU + sd * 1.9 * s, frontV, 0, 0.28 * s, 3.1 * s, 0.4 * s, PAL.timber)
  drawDzanRoof(ctx, B, mGateU, frontV, 3.1 * s, 4.4 * s, 1.8 * s, 0.9 * s, PAL.roofTeal, PAL.ochre, { eave: 0.25 * s })

  // Надстройка судебных ворот (+u) — строгие бордово-грушевые резные столбы и печатный козырёк
  const cGateU = L * 0.23
  for (const sd of [-1, 1]) B.box(cGateU + sd * 1.65 * s, frontV, 0, 0.34 * s, 3.45 * s, 0.46 * s, PAL.pear)
  B.box(cGateU, frontV, 3.05 * s, 3.6 * s, 0.35 * s, 0.48 * s, PAL.pearDark)
  drawDzanRoof(ctx, B, cGateU, frontV, 3.45 * s, 4.2 * s, 1.9 * s, 1.05 * s, PAL.roofPlum, PAL.pear, { eave: 0.26 * s })

  // ЛЕВЫЙ ДВОР (-u): рыночный двор с прилавками, мешками залогов и весами
  drawAwningCanopy(ctx, B, -L * 0.24, -W * 0.22, 0, L * 0.38, W * 0.34, 2.35 * s, 0.7 * s, PAL.tealBright, { cols: 3 })
  B.box(-L * 0.24, -W * 0.16, 0, L * 0.3, 0.7 * s, 0.95 * s, PAL.timberLight)
  B.cyl(-L * 0.34, W * 0.08, 0, 0.42 * s, 0.75 * s, 8, PAL.grain, 0.26 * s)
  drawBeamScales(B, -L * 0.14, W * 0.06, 0, 0.75 * s)

  // ПРАВЫЙ ДВОР (+u): СУДЕБНЫЙ ДВОР — низкий навес возвратного суда, длинные лавки, стойки оглашения и закрытые сундуки!
  const courtU = L * 0.23
  drawAwningCanopy(ctx, B, courtU, -W * 0.22, 0, L * 0.4, W * 0.38, 2.25 * s, 0.72 * s, PAL.paper, {
    cols: 3,
    closedBack: true,
    backCol: PAL.ochreLight,
  })
  // Длинные деревянные лавки
  for (const bv of [W * 0.02, W * 0.15]) {
    B.box(courtU - L * 0.08, bv, 0, L * 0.22, 0.45 * s, 0.56 * s, PAL.timberLight)
  }
  // Стойки оглашения (пюпитры со свитком описи)
  for (const su of [courtU - L * 0.08, courtU + L * 0.08]) {
    B.box(su, -W * 0.08, 0, 0.65 * s, 1.15 * s, 0.55 * s, PAL.pear)
    B.box(su, -W * 0.08, 1.15 * s, 0.55 * s, 0.1 * s, 0.45 * s, PAL.paperBright)
  }
  // Закрытые сундуки для описей под низким навесом (окованы железом и бордовыми печатями)
  for (let i = 0; i < 3; i++) {
    const cu = courtU - L * 0.12 + i * (L * 0.12)
    B.box(cu, -W * 0.27, 0, 1.15 * s, 0.72 * s, 0.72 * s, PAL.timberDark)
    B.box(cu, -W * 0.27, 0.72 * s, 1.18 * s, 0.12 * s, 0.75 * s, PAL.iron)
    B.box(cu, -W * 0.27 + 0.37 * s, 0.46 * s, 0.2 * s, 0.24 * s, 0.06 * s, PAL.pearBright)
  }

  drawClayLamp(ctx, B.X(mGateU + 1.5 * s, frontV + 0.65 * s), deckY, B.Z(mGateU + 1.5 * s, frontV + 0.65 * s), 0.95 * s)
  drawClayLamp(ctx, B.X(cGateU - 1.5 * s, frontV + 0.65 * s), deckY, B.Z(cGateU - 1.5 * s, frontV + 0.65 * s), 0.95 * s)
  B.glow(courtU, -W * 0.14, 1.9 * s, 0.24 * s, 0.3 * s, 0.24 * s, 0, true)

  markFootprint(ctx, B, L, W, m)
  return deckY + 4.5 * s
}

/** 6. Хлебные дворы (амбары залогов) и Торговые ворота с пробным оттиском */
function buildGrainYardOrGate(ctx: CityCustomCtx, m: CustomMonInfo, isGate: boolean): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 20, W / 13)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.38 * s)

  if (isGate) {
    // Проездные торговые ворота со сквозным проездом по u или v + павильон пробного оттиска
    const passW = L * 0.26
    for (const sd of [-1, 1]) {
      const pu = sd * L * 0.28
      B.box(pu, 0, 0, L * 0.26, 3.2 * s, W * 0.56, PAL.ochre)
      B.box(pu, 0, 3.2 * s, L * 0.28, 0.24 * s, W * 0.58, PAL.pear)
      drawDzanLatticeWindow(ctx, B, pu, W * 0.28 + 0.04, 1.0 * s, L * 0.14, 1.3 * s, true, sd > 0)
    }
    B.box(0, 0, 2.75 * s, passW + 1.4 * s, 0.95 * s, W * 0.52, PAL.ochreMid)
    drawDzanRoof(ctx, B, 0, 0, 3.7 * s, L * 0.86, W * 0.6, 1.55 * s, PAL.roofSlate, PAL.ochre, { eave: 0.34 * s })
    // Стойка с пробным оттиском рядом с проездом
    drawPearCarvedBoard(B, -L * 0.16, W * 0.36, 0, 1.65 * s, 1.4 * s, { canopy: true })
    drawClayLamp(ctx, B.X(L * 0.16, W * 0.36), deckY, B.Z(L * 0.16, W * 0.36), 0.95 * s)
    markFootprint(ctx, B, L, W, m)
    return deckY + 5.25 * s
  }

  // Хлебные дворы / амбары залогов
  const bL = L * 0.62
  const bW = W * 0.56
  const bh = 3.1 * s
  B.box(-L * 0.12, -W * 0.12, 0, bL, bh, bW, PAL.ochre)
  drawDzanRoof(ctx, B, -L * 0.12, -W * 0.12, bh, bL, bW, 1.4 * s, PAL.roofPlum, PAL.ochreMid, { eave: 0.3 * s })
  B.box(-L * 0.12, -W * 0.12 + bW * 0.5 + 0.04, 0, 2.1 * s, 2.1 * s, 0.14 * s, PAL.pear)
  B.box(-L * 0.12, -W * 0.12 + bW * 0.5 + 0.12, 1.15 * s, 2.3 * s, 0.14 * s, 0.1 * s, PAL.iron)

  drawAwningCanopy(ctx, B, L * 0.3, 0, 0, L * 0.24, W * 0.64, 2.3 * s, 0.7 * s, PAL.paper, { cols: 2 })
  for (let i = 0; i < 4; i++) {
    B.cyl(-L * 0.26 + i * 1.15 * s, W * 0.28, 0, 0.36 * s, 0.7 * s, 8, PAL.grain, 0.22 * s)
  }
  B.cyl(L * 0.3, W * 0.12, 0, 0.42 * s, 0.55 * s, 8, PAL.timberLight)
  drawClayLamp(ctx, B.X(L * 0.28, W * 0.36), deckY, B.Z(L * 0.28, W * 0.36), 0.9 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + bh + 1.45 * s
}

// ============================================================================
// 3. ФЭНЛИН (3271): ПРИЧАЛ БЕРЕГОВОЙ СТРАЖИ И ДВЕ ГАЛЕРЫ, СВАИ, СКЛАДЫ
// ============================================================================

/** 7. Причал Береговой стражи и две галеры (26×15): белые верхушки чёрных свай, фонари, навес с сундуками, рыбацкий двор и 2 галеры */
function buildFenglinCoastGuardPier(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 24, W / 14)
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const wSign = findWaterVSign(ctx, F, Math.max(8, W * 0.65))
  const { minG, maxG } = groundRange(ctx, F, L * 0.46, W * 0.46)
  const deckY = maxG + 0.38 * s
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)

  // Мокрый берег темнее террас (#5a4f42) на причальной кромке и спуск к бухте
  const baseH = deckY - (minG - 2.2)
  B.box(0, -wSign * W * 0.22, -baseH, L * 0.94, baseH, W * 0.48, PAL.wetShore)
  B.box(0, wSign * W * 0.24, -baseH - 0.8, L * 0.94, Math.max(0.4, baseH * 0.55), W * 0.46, PAL.wetShoreDark)

  // Береговая часть (-wSign * v): 1) Длинный навес Береговой стражи с сундуками описей; 2) Рыбацкий двор
  const shoreV = -wSign * W * 0.23
  const guardU = -L * 0.16
  const guardL = L * 0.56
  const guardW = W * 0.38
  const gh = 2.6 * s
  drawAwningCanopy(ctx, B, guardU, shoreV, 0, guardL, guardW, gh, 0.85 * s, PAL.teal, {
    cols: 4,
    closedBack: true,
    backCol: PAL.ochreMid,
  })
  // Сундуки описей спорных грузов и стойка причальной книги под навесом
  for (let i = 0; i < 4; i++) {
    const cu = guardU - guardL * 0.32 + (guardL * 0.64 * i) / 3
    B.box(cu, shoreV - wSign * guardW * 0.12, 0, 1.05 * s, 0.68 * s, 0.68 * s, PAL.timberDark)
    B.box(cu, shoreV - wSign * guardW * 0.12, 0.68 * s, 1.08 * s, 0.1 * s, 0.7 * s, PAL.iron)
    B.box(cu, shoreV + wSign * 0.36 * s, 0.42 * s, 0.18 * s, 0.22 * s, 0.05 * s, PAL.pearBright)
  }
  drawBanner(ctx, B.X(guardU - guardL * 0.44, shoreV), deckY, B.Z(guardU - guardL * 0.44, shoreV), m.rot, 3.8 * s, PAL.tealBright)

  // Рыбацкий двор (+u на берегу)
  const fishU = L * 0.3
  drawNetRack(B, fishU, shoreV, 0, L * 0.24, 1.85 * s, 'both')
  B.cyl(fishU - 0.8 * s, shoreV + wSign * 1.1 * s, 0, 0.38 * s, 0.68 * s, 8, PAL.timberLight)

  // ЧЁРНЫЕ ПРИЧАЛЬНЫЕ СВАИ С БЕЛЫМИ ВЕРХУШКАМИ + СВАЙНЫЙ НАСТИЛ + НОЧНЫЕ ФОНАРИ НАД СВАЯМИ
  const pierV = wSign * W * 0.05
  B.box(0, pierV, -0.04, L * 0.92, 0.18 * s, W * 0.16, PAL.timberDark)
  const pileCount = 7
  for (let i = 0; i < pileCount; i++) {
    const pu = -L * 0.42 + (L * 0.84 * i) / (pileCount - 1)
    const pv = wSign * W * 0.14
    const hasLight = i === 0 || i === 3 || i === 6
    drawWhiteCapPile(ctx, B.X(pu, pv), deckY - 2.4 * s, deckY + 1.05 * s, B.Z(pu, pv), 0.24 * s, hasLight, m.rot)
  }

  // ДВЕ СТОРОЖЕВЫЕ ГАЛЕРЫ ВДОЛЬ ПРИЧАЛА НА ВОДЕ (если дом на самом урезе у воды — ставим у настила, иначе две галеры ставит береговой слой прямо в бухте)
  const shoreWaterH = ctx.heightAt(B.X(0, wSign * W * 0.34), B.Z(0, wSign * W * 0.34))
  const overRealWater = shoreWaterH < -0.1
  if (overRealWater) {
    const galleyLen = Math.min(L * 0.42, 11.2)
    for (const [idx, gu] of [-L * 0.24, L * 0.24].entries()) {
      drawGalleyOrBoat(ctx, B.X(gu, wSign * W * 0.34), 0.0, B.Z(gu, wSign * W * 0.34), m.rot + (idx === 0 ? 0.06 : -0.06), galleyLen, 'galley', idx === 1)
    }
  } else {
    // Дополнительные высокие причальные чёрные сваи с белыми верхушками и сигнальной стойкой стражи у кромки
    for (const pu of [-L * 0.28, 0, L * 0.28]) {
      drawWhiteCapPile(ctx, B.X(pu, wSign * W * 0.34), -0.4, 1.35 * s, B.Z(pu, wSign * W * 0.34), 0.24 * s, true, m.rot)
    }
  }

  markFootprint(ctx, B, L, W, m)
  return deckY + gh + 1.2 * s
}

/** 8a. Рыбацкий двор белых свай (20×14) */
function buildFishingPilesYard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 18, W / 13)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.32 * s, PAL.wetShore, PAL.wetShoreDark)

  drawAwningCanopy(ctx, B, -L * 0.2, -W * 0.14, 0, L * 0.44, W * 0.5, 2.3 * s, 0.72 * s, PAL.tealBright, { cols: 3 })
  drawNetRack(B, L * 0.24, -W * 0.12, 0, L * 0.3, 1.85 * s, 'both')
  for (let i = 0; i < 4; i++) {
    const pu = -L * 0.34 + (L * 0.68 * i) / 3
    drawWhiteCapPile(ctx, B.X(pu, W * 0.34), deckY - 1.6 * s, deckY + 1.0 * s, B.Z(pu, W * 0.34), 0.21 * s, i === 0 || i === 3, m.rot)
  }
  B.cyl(-L * 0.16, -W * 0.14, 0, 0.4 * s, 0.65 * s, 8, PAL.timberLight)
  markFootprint(ctx, B, L, W, m)
  return deckY + 3.2 * s
}

/** 8b. Склад харсарумских грузов (22×13): бирюзовые тенты и маркированные грузы */
function buildKharsarumWarehouse(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 20, W / 12)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.36 * s, PAL.stoneLight, PAL.wetShore)

  const wL = L * 0.56
  const wW = W * 0.6
  const wh = 3.1 * s
  B.box(-L * 0.14, -W * 0.08, 0, wL, wh, wW, PAL.ochre)
  drawDzanRoof(ctx, B, -L * 0.14, -W * 0.08, wh, wL, wW, 1.35 * s, PAL.roofTeal, PAL.ochreMid, { eave: 0.26 * s })
  B.box(-L * 0.14, -W * 0.08 + wW * 0.5 + 0.04, 0, 2.0 * s, 2.2 * s, 0.12 * s, PAL.pear)

  // Бирюзовый тент приёмки и маркированные грузы с бордовыми печатями
  drawAwningCanopy(ctx, B, L * 0.3, 0, 0, L * 0.26, W * 0.68, 2.4 * s, 0.7 * s, PAL.teal, { cols: 2 })
  for (let i = 0; i < 3; i++) {
    const cu = L * 0.24 + (i % 2) * 1.15 * s
    const cv = -W * 0.2 + i * W * 0.2
    B.box(cu, cv, 0, 1.05 * s, 0.85 * s, 1.05 * s, PAL.timberLight)
    // Яркая грузовая печать-бирка на ящике
    B.box(cu, cv + 0.54 * s, 0.42 * s, 0.42 * s, 0.32 * s, 0.04 * s, PAL.paperBright)
    B.box(cu, cv + 0.56 * s, 0.42 * s, 0.2 * s, 0.18 * s, 0.04 * s, PAL.pearBright)
  }
  drawClayLamp(ctx, B.X(L * 0.1, W * 0.35), deckY, B.Z(L * 0.1, W * 0.35), 0.92 * s)
  markFootprint(ctx, B, L, W, m)
  return deckY + wh + 1.45 * s
}

// ============================================================================
// 4. ЦИНШАНЬ (3324): ОБИТЕЛЬ И ПОМИНАЛЬНЫЙ ДВОР, ДВОР БУМАГИ И ЛАМП
// ============================================================================

/** 9. Обитель Циншань и поминальный двор (36×22): широкая ступень с 2 зарубками, открытый двор впереди, глиняные лампы, дымящий очаг */
function buildTsinshanMonastery(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 32, W / 20)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.44 * s)

  // Широкая каменная ступень с ДВУМЯ ЧЁТКИМИ ЗАРУБКАМИ впереди (+v)
  const stepW = L * 0.46
  const vEdge = W * 0.48
  const gEdge = Math.min(-0.1, ctx.heightAt(B.X(0, vEdge), B.Z(0, vEdge)) - deckY - 0.1)
  drawStoneStair(ctx, B, 0, vEdge, W * 0.34, gEdge, 0, stepW, true)
  // Широкая мемориальная порог-плита с двумя вырезанными зарубками!
  B.box(0, W * 0.33, 0, stepW * 1.02, 0.28 * s, 1.3 * s, PAL.stoneLight)
  for (const sd of [-1, 1]) {
    B.box(sd * stepW * 0.22, W * 0.37, 0.16 * s, 0.52 * s, 0.18 * s, 0.65 * s, PAL.timberDark)
    B.box(sd * stepW * 0.22, W * 0.37, 0.28 * s, 0.44 * s, 0.08 * s, 0.52 * s, PAL.pearDark)
  }

  // ПОЛНОСТЬЮ ОТКРЫТЫЙ ПОМИНАЛЬНЫЙ ДВОР ВПЕРЕДИ (без закрытых стен по периметру впереди!)
  B.box(0, W * 0.08, 0.02, L * 0.72, 0.06, W * 0.48, PAL.stone)
  // Низкие угловые тумбы без ограждения обзора
  for (const sd of [-1, 1]) {
    B.box(sd * L * 0.44, W * 0.38, 0, 0.58 * s, 0.62 * s, 0.58 * s, PAL.stoneDark)
  }

  // Спокойный главный зал Обители Дома Света в глубине двора (-v)
  const hL = L * 0.58
  const hW = W * 0.36
  const hv = -W * 0.24
  const hh = 3.8 * s
  B.box(0, hv, 0, hL, hh, hW, PAL.ochreLight)
  B.box(0, hv, hh - 0.26 * s, hL + 0.2 * s, 0.26 * s, hW + 0.2 * s, PAL.pear)
  for (const su of [-hL * 0.42, -hL * 0.16, hL * 0.16, hL * 0.42]) {
    B.box(su, hv + hW * 0.5 + 0.04, 0, 0.24 * s, hh, 0.24 * s, PAL.timber)
  }
  drawDzanLatticeWindow(ctx, B, -hL * 0.28, hv + hW * 0.5 + 0.05, 0.9 * s, 2.2 * s, 1.75 * s, true, true)
  drawDzanLatticeWindow(ctx, B, hL * 0.28, hv + hW * 0.5 + 0.05, 0.9 * s, 2.2 * s, 1.75 * s, true, false)
  B.glow(0, hv + hW * 0.5 + 0.06, 0.25 * s, 2.2 * s, 2.4 * s, 0.14 * s, 0, true)
  drawDzanRoof(ctx, B, 0, hv, hh, hL, hW, 2.0 * s, PAL.roofSlate, PAL.ochre, { eave: 0.42 * s })
  // Гладкий медный диск Дома Света над входом (БЕЗ креста!)
  B.cyl(0, hv + hW * 0.5 + 0.35 * s, hh - 0.45 * s, 0.55 * s, 0.14 * s, 12, PAL.brass)

  // НИЗКИЕ ГЛИНЯНЫЕ ЛАМПЫ ПО ВСЕМУ ПОМИНАЛЬНОМУ ДВОРУ (12 ламп, горящих ночью!)
  for (let i = 0; i < 4; i++) {
    const lv = W * 0.28 - i * (W * 0.12)
    for (const sd of [-1, 1]) {
      drawClayLamp(ctx, B.X(sd * L * 0.16, lv), deckY, B.Z(sd * L * 0.16, lv), 1.0 * s, { addPt: i % 2 === 0 })
    }
  }
  for (const sd of [-1, 1]) {
    drawClayLamp(ctx, B.X(sd * stepW * 0.56, W * 0.34), deckY, B.Z(sd * stepW * 0.56, W * 0.34), 1.08 * s)
  }
  drawClayLamp(ctx, B.X(-L * 0.28, W * 0.12), deckY, B.Z(-L * 0.28, W * 0.12), 1.0 * s)
  drawClayLamp(ctx, B.X(-L * 0.34, -W * 0.02), deckY, B.Z(-L * 0.34, -W * 0.02), 1.0 * s)

  // ДЫМЯЩИЙ ХРАМОВЫЙ ОЧАГ С КОТЛОМ ДЛЯ ПОХЛЁБКИ ПО СТАТЬЕ «ГОРСТЬ У ПОРОГА» (+u во дворе)
  const hearthU = L * 0.34
  const hearthV = W * 0.06
  drawAwningCanopy(ctx, B, hearthU, hearthV, 0, L * 0.22, W * 0.36, 2.6 * s, 0.72 * s, PAL.paper, { cols: 2 })
  B.box(hearthU, hearthV - W * 0.04, 0, 2.2 * s, 1.05 * s, 1.85 * s, PAL.stoneDark)
  B.glow(hearthU, hearthV + 0.9 * s, 0.25 * s, 0.85 * s, 0.5 * s, 0.16 * s, 0, true)
  // Большой чугунный котёл для похлёбки и дымящая труба очага
  B.cyl(hearthU, hearthV - W * 0.04, 1.05 * s, 0.72 * s, 0.65 * s, 10, PAL.iron, 0.85 * s)
  B.cyl(hearthU + 0.75 * s, hearthV - W * 0.1, 1.05 * s, 0.36 * s, 2.4 * s, 8, PAL.stone, 0.28 * s)
  ctx.smokeSrc.push([B.X(hearthU + 0.75 * s, hearthV - W * 0.1), deckY + 3.55 * s, B.Z(hearthU + 0.75 * s, hearthV - W * 0.1)])
  // Стол раздачи похлёбки с мисками и мешком зерна
  B.box(hearthU - 1.3 * s, hearthV + W * 0.12, 0, 1.7 * s, 0.72 * s, 0.85 * s, PAL.timberLight)
  B.cyl(hearthU - 1.6 * s, hearthV + W * 0.12, 0.72 * s, 0.18 * s, 0.16 * s, 8, PAL.clayWarm)
  B.cyl(hearthU - 1.0 * s, hearthV + W * 0.12, 0.72 * s, 0.18 * s, 0.16 * s, 8, PAL.clayWarm)
  B.cyl(hearthU + 1.2 * s, hearthV + W * 0.12, 0, 0.42 * s, 0.72 * s, 8, PAL.grain, 0.25 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + hh + 2.2 * s
}

/** 10. Двор храмовой бумаги и ламп (20×14): рамы с двумя длинными волокнами на свету и полки глиняных ламп */
function buildTemplePaperYard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 18, W / 13)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.36 * s)

  // Бумажный навес и полки глиняных ламп (-u)
  const sU = -L * 0.22
  drawAwningCanopy(ctx, B, sU, -W * 0.06, 0, L * 0.42, W * 0.62, 2.55 * s, 0.78 * s, PAL.paper, {
    cols: 3,
    closedBack: true,
    backCol: PAL.ochreLight,
  })
  // Многоярусные стеллажи с глиняными лампами
  for (let tier = 0; tier < 3; tier++) {
    const ty = (0.45 + tier * 0.62) * s
    B.box(sU, -W * 0.22, ty, L * 0.34, 0.09 * s, 0.55 * s, PAL.timberLight)
    for (let k = 0; k < 4; k++) {
      const lu = sU - L * 0.12 + (L * 0.24 * k) / 3
      B.cyl(lu, -W * 0.22, ty + 0.09 * s, 0.15 * s, 0.22 * s, 7, PAL.clay, 0.2 * s)
      if (tier === 1 && k % 2 === 0) {
        B.glow(lu, -W * 0.22, ty + 0.31 * s, 0.14 * s, 0.16 * s, 0.14 * s, 0, k === 0)
      }
    }
  }
  drawClayLamp(ctx, B.X(sU + L * 0.1, W * 0.26), deckY, B.Z(sU + L * 0.1, W * 0.26), 0.95 * s)

  // Рамы с ДВУМЯ ДЛИННЫМИ ВОЛОКНАМИ НА СВЕТУ (+u)
  for (let i = 0; i < 3; i++) {
    const fu = L * 0.1 + i * L * 0.14
    const fv = (i % 2 === 0 ? -1 : 1) * W * 0.14
    drawPaperFrame(B, fu, fv, 0, 1.85 * s, 2.15 * s, true, 0.22)
  }

  markFootprint(ctx, B, L, W, m)
  return deckY + 3.4 * s
}

// ============================================================================
// 5. ЛИЯН (3498), ШАНЬТИН (3388), СЮЭНИН (3397), АНЬЦЗЯН (3507)
// ============================================================================

/** 11. Лиянский весовой двор и ворота (28×16): замковая стена, сквозной проход/арка дороги под крышей, весы, мешки, дверь с бордовой рамой */
function buildLiyanWeighYard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 26, W / 15)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.42 * s)

  // УЧАСТОК ЗУБЧАТОЙ ЗАМКОВОЙ СТЕНЫ ПО ОСИ u (со сквозной аркой проезда по центру!)
  const wallV = -W * 0.22
  const archHalfU = L * 0.14
  const wallH = 3.8 * s
  drawWallSegment(B, -L * 0.3, wallV, 0, L * 0.32, wallH, 1.15 * s, true)
  drawWallSegment(B, L * 0.3, wallV, 0, L * 0.32, wallH, 1.15 * s, true)
  // Арка над сквозным проходом дороги (u = 0)
  B.box(0, wallV, 2.75 * s, archHalfU * 2.15, 1.05 * s, 1.2 * s, PAL.stone)
  drawWallSegment(B, 0, wallV, 2.75 * s, archHalfU * 2.15, 1.05 * s, 1.2 * s, true)

  // СКВОЗНОЙ ПРОХОД ВЕСОВОГО ДВОРА ПОД КРЫШЕЙ (дорога свободно идёт по u = -L*0.05 от +v через арку до -v)
  const hallW = W * 0.66
  const roofH = 3.1 * s
  for (const su of [-archHalfU * 1.25, archHalfU * 1.25]) {
    for (const sv of [W * 0.38, W * 0.12, wallV - 1.1 * s]) {
      B.box(su, sv, 0, 0.24 * s, roofH, 0.24 * s, PAL.timberDark)
    }
  }
  drawDzanRoof(ctx, B, 0, W * 0.02, roofH, archHalfU * 2.85, hallW, 1.35 * s, PAL.roofSlate, PAL.ochre, { alongV: true, eave: 0.3 * s })

  // БОЛЬШИЕ КОРОМЫСЛОВЫЕ ВЕСЫ И МЕШКИ С ЗЕРНОМ сбоку от колеи прохода под той же крышей
  drawBeamScales(B, L * 0.075, W * 0.16, 0, 0.95 * s, true)
  for (let i = 0; i < 4; i++) {
    B.cyl(-L * 0.24 + (i % 2) * 0.95 * s, W * 0.18 + Math.floor(i / 2) * 0.95 * s, 0, 0.4 * s, 0.72 * s, 8, PAL.grain, 0.24 * s)
  }

  // ОТДЕЛЬНАЯ ДВЕРЬ В СТЕНЕ К ЗЕРНОВОМУ СУДУ С ЯРКОЙ БОРДОВОЙ РАМОЙ (+u в замковой стене)
  const doorU = L * 0.29
  B.box(doorU, wallV + 0.62 * s, 0, 2.2 * s, 2.55 * s, 0.22 * s, PAL.pearBright)
  B.box(doorU, wallV + 0.7 * s, 0.04 * s, 1.45 * s, 2.1 * s, 0.12 * s, PAL.timberDark)
  B.box(doorU, wallV + 0.66 * s, 2.55 * s, 2.5 * s, 0.22 * s, 0.34 * s, PAL.pear)
  drawClayLamp(ctx, B.X(doorU - 1.35 * s, wallV + 1.0 * s), deckY, B.Z(doorU - 1.35 * s, wallV + 1.0 * s), 0.95 * s)
  drawClayLamp(ctx, B.X(archHalfU + 0.6 * s, W * 0.38), deckY, B.Z(archHalfU + 0.6 * s, W * 0.38), 0.95 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + wallH + 1.0 * s
}

/** 12. Зерновой суд дома Сюй (24×15): палата казённых закупок с весовой книгой и амбаром */
function buildXuGrainCourt(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 22, W / 14)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.4 * s)

  // Палата закупок (-u)
  const pU = -L * 0.2
  const pL = L * 0.44
  const pW = W * 0.6
  const ph = 3.3 * s
  B.box(pU, -W * 0.08, 0, pL, ph, pW, PAL.ochreLight)
  B.box(pU, -W * 0.08, ph - 0.24 * s, pL + 0.16 * s, 0.24 * s, pW + 0.16 * s, PAL.pear)
  drawDzanRoof(ctx, B, pU, -W * 0.08, ph, pL, pW, 1.45 * s, PAL.roofPlum, PAL.ochre, { eave: 0.32 * s })
  drawDzanLatticeWindow(ctx, B, pU, -W * 0.08 + pW * 0.5 + 0.04, 0.85 * s, pL * 0.55, 1.5 * s, true, true)
  // Открытая весовая книга на резной стойке перед палатой
  B.box(pU, W * 0.32, 0, 1.3 * s, 1.05 * s, 0.85 * s, PAL.pear)
  B.box(pU, W * 0.32, 1.05 * s, 1.05 * s, 0.12 * s, 0.65 * s, PAL.paperBright)

  // Зерновой амбар (+u)
  const aU = L * 0.24
  const aL = L * 0.36
  const aW = W * 0.56
  const ah = 2.85 * s
  B.box(aU, -W * 0.08, 0, aL, ah, aW, PAL.stone)
  drawDzanRoof(ctx, B, aU, -W * 0.08, ah, aL, aW, 1.25 * s, PAL.roofSlate, PAL.stoneLight, { eave: 0.26 * s })
  B.box(aU, -W * 0.08 + aW * 0.5 + 0.04, 0, 1.75 * s, 2.0 * s, 0.12 * s, PAL.timberDark)
  for (let i = 0; i < 3; i++) B.cyl(aU - 0.9 * s + i * 0.9 * s, W * 0.28, 0, 0.36 * s, 0.68 * s, 8, PAL.grainGold, 0.22 * s)
  drawClayLamp(ctx, B.X(0, W * 0.35), deckY, B.Z(0, W * 0.35), 0.95 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + ph + 1.5 * s
}

/** 13. Замковые ворота и нижняя галерея Шаньтина (26×16): ворота на подъёме + нижняя галерея для гирь и второй резной доски */
function buildShantinGateGallery(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 24, W / 15)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.45 * s)

  // Верхний каменный подъём (-v) и замковые ворота с надвратной башенкой
  const upY = 1.65 * s
  B.box(0, -W * 0.24, 0, L * 0.88, upY, W * 0.42, PAL.stoneDark)
  drawStoneStair(ctx, B, -L * 0.22, W * 0.08, -W * 0.08, 0, upY, L * 0.24, true)
  drawWallSegment(B, -L * 0.28, -W * 0.24, upY, L * 0.28, 3.1 * s, 1.1 * s, true)
  drawWallSegment(B, L * 0.28, -W * 0.24, upY, L * 0.28, 3.1 * s, 1.1 * s, true)
  B.box(0, -W * 0.24, upY + 2.2 * s, L * 0.32, 1.1 * s, 1.3 * s, PAL.ochre)
  drawDzanRoof(ctx, B, 0, -W * 0.24, upY + 3.3 * s, L * 0.36, 2.2 * s, 1.25 * s, PAL.roofPlum, PAL.ochre, { eave: 0.28 * s })

  // НИЖНЯЯ ГАЛЕРЕЯ ПОД НАВЕСОМ (+v) для гирь и ВТОРОЙ РЕЗНОЙ ДОСКИ
  drawAwningCanopy(ctx, B, L * 0.08, W * 0.22, 0, L * 0.72, W * 0.38, 2.35 * s, 0.72 * s, PAL.teal, { cols: 4 })
  // Набор весовых гирь
  for (let i = 0; i < 4; i++) {
    B.cyl(-L * 0.16 + i * 0.85 * s, W * 0.22, 0, 0.26 * s, (0.35 + (i % 2) * 0.2) * s, 8, PAL.iron, 0.18 * s)
  }
  // Вторая резная бордово-грушевая доска дорожного сбора
  drawPearCarvedBoard(B, L * 0.22, W * 0.22, 0, 2.4 * s, 1.95 * s, { heavyPiers: true })
  drawClayLamp(ctx, B.X(-L * 0.32, W * 0.36), deckY, B.Z(-L * 0.32, W * 0.36), 0.95 * s)
  drawClayLamp(ctx, B.X(L * 0.36, W * 0.36), deckY, B.Z(L * 0.36, W * 0.36), 0.95 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + upY + 4.7 * s
}

/** 14. Бумажные чаны и сушильные рамки Сюэнина (20×14): неглубокие каменные чаны с водой + двор рамок бумаги */
function buildSyueninPaperVats(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 18, W / 13)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.35 * s)

  // Левая половина (-u): неглубокие каменные чаны для промывки волокна с водой внутри
  for (const bv of [-W * 0.18, W * 0.18]) {
    B.box(-L * 0.22, bv, 0, L * 0.36, 0.65 * s, W * 0.28, PAL.stone)
    B.box(-L * 0.22, bv, 0.58 * s, L * 0.3, 0.09 * s, W * 0.22, PAL.waterBright)
    B.box(-L * 0.26, bv, 0.66 * s, L * 0.14, 0.04 * s, W * 0.14, PAL.paperBright)
  }
  // Малый навес над кромкой чанов
  drawAwningCanopy(ctx, B, -L * 0.22, -W * 0.26, 0, L * 0.38, W * 0.22, 2.2 * s, 0.6 * s, PAL.paper, { cols: 2 })

  // Правая половина (+u): двор с вертикальными деревянными рамками натянутых листов бумаги
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const fu = L * 0.12 + col * L * 0.22
      const fv = -W * 0.18 + row * W * 0.36
      drawPaperFrame(B, fu, fv, 0, 1.9 * s, 2.05 * s, true, 0.28)
    }
  }
  drawClayLamp(ctx, B.X(0, W * 0.35), deckY, B.Z(0, W * 0.35), 0.9 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + 3.0 * s
}

/** 15. Нижний караульный двор Аньцзяна (24×15): высокие стены, караульные посты, сушка войлока и вьюков, стенд со сводками */
function buildAntszyanWatchYard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 22, W / 14)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.42 * s)

  // Высокие замковые стены (-v и бока) + две угловые караульные башни
  const wallH = 3.8 * s
  drawWallSegment(B, 0, -W * 0.38, 0, L * 0.88, wallH, 1.15 * s, true)
  for (const sd of [-1, 1]) {
    drawWallSegment(B, sd * L * 0.42, -W * 0.06, 0, 1.0 * s, wallH * 0.86, W * 0.6, false)
    B.box(sd * L * 0.4, -W * 0.36, 0, 2.3 * s, wallH + 1.4 * s, 2.3 * s, PAL.stoneDark)
    drawDzanRoof(ctx, B, sd * L * 0.4, -W * 0.36, wallH + 1.4 * s, 2.5 * s, 2.5 * s, 1.15 * s, PAL.roofSlate, PAL.stoneLight, { eave: 0.22 * s })
    drawBanner(ctx, B.X(sd * L * 0.4, -W * 0.36), deckY + wallH + 1.4 * s, B.Z(sd * L * 0.4, -W * 0.36), m.rot, 2.8 * s, sd < 0 ? PAL.pear : PAL.teal)
  }

  // Открытые навесы для сушки войлока и вьюков внизу
  drawAwningCanopy(ctx, B, -L * 0.14, 0, 0, L * 0.44, W * 0.42, 2.3 * s, 0.72 * s, PAL.teal, { cols: 3 })
  for (const fu of [-L * 0.24, -L * 0.04]) {
    B.box(fu, 0.1 * s, 0.9 * s, 1.25 * s, 0.95 * s, 0.12 * s, PAL.felt)
    B.cyl(fu, W * 0.26, 0, 0.4 * s, 0.65 * s, 8, PAL.hemp, 0.26 * s)
  }

  // Стенд со сводками и караульный фонарь (+u)
  const bU = L * 0.22
  for (const sd of [-1, 1]) B.box(bU + sd * 1.1 * s, W * 0.16, 0, 0.14 * s, 2.1 * s, 0.14 * s, PAL.timberDark)
  B.box(bU, W * 0.16, 0.7 * s, 2.1 * s, 1.25 * s, 0.1 * s, PAL.timber)
  B.box(bU, W * 0.16 + 0.06 * s, 0.9 * s, 0.68 * s, 0.85 * s, 0.04 * s, PAL.paperBright)
  B.box(bU + 0.55 * s, W * 0.16 + 0.06 * s, 0.92 * s, 0.64 * s, 0.78 * s, 0.04 * s, PAL.paper)
  drawClayLamp(ctx, B.X(bU, W * 0.32), deckY, B.Z(bU, W * 0.32), 0.95 * s)

  markFootprint(ctx, B, L, W, m)
  return deckY + wallH + 2.8 * s
}

// ============================================================================
// 6. ТИПОВЫЕ ВЫРАЗИТЕЛЬНЫЕ КОНСТРУКЦИИ ДЛЯ ВСЕХ 58 ПОСЕЛЕНИЙ
// ============================================================================

/** Региональные замки, заставы и палаты (Сячэн, Миннин, Ютин, Сюэцзян, Хуашань, Шаньшань, Цинань, Хуалин) */
function buildRegionalCastleOutpost(ctx: CityCustomCtx, m: CustomMonInfo, slug: string): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 20, W / 13)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.4 * s)

  const wallH = 3.1 * s
  if (slug === 'tsinan') {
    // 3434 Цинань: застава западных холмов с ДВУМЯ раздельными дворами (погонщики и вьюки)
    drawWallSegment(B, 0, -W * 0.36, 0, L * 0.88, wallH, 1.0 * s, true)
    B.box(0, 0, 0, 0.42 * s, 2.1 * s, W * 0.72, PAL.stoneDark)
    drawAwningCanopy(ctx, B, -L * 0.24, 0.05 * W, 0, L * 0.36, W * 0.44, 2.2 * s, 0.65 * s, PAL.paper, { cols: 2 })
    drawAwningCanopy(ctx, B, L * 0.24, 0.05 * W, 0, L * 0.36, W * 0.44, 2.2 * s, 0.65 * s, PAL.teal, { cols: 2 })
    B.cyl(L * 0.24, W * 0.16, 0, 0.42 * s, 0.7 * s, 8, PAL.grain, 0.25 * s)
  } else if (slug === 'shanshan') {
    // 3427 Шаньшань: обшитая деревом палата пограничного торга за воротами
    drawWallSegment(B, -L * 0.28, W * 0.24, 0, L * 0.3, wallH * 0.8, 0.9 * s, true)
    drawWallSegment(B, L * 0.28, W * 0.24, 0, L * 0.3, wallH * 0.8, 0.9 * s, true)
    B.box(0, -W * 0.14, 0, L * 0.66, 3.1 * s, W * 0.44, PAL.timber)
    drawDzanRoof(ctx, B, 0, -W * 0.14, 3.1 * s, L * 0.7, W * 0.48, 1.45 * s, PAL.roofPlum, PAL.timberLight, { eave: 0.3 * s })
    drawDzanLatticeWindow(ctx, B, 0, -W * 0.14 + W * 0.22 + 0.04, 0.9 * s, 2.4 * s, 1.35 * s, true, true)
  } else {
    // Сячэн (сторожка), Миннин (тюки), Ютин (прибрежная смена), Сюэцзян (вьюки), Хуашань (припасы), Хуалин (конский корм)
    drawWallSegment(B, -L * 0.26, -W * 0.32, 0, L * 0.34, wallH, 1.0 * s, true)
    drawWallSegment(B, L * 0.26, -W * 0.32, 0, L * 0.34, wallH, 1.0 * s, true)
    B.box(-L * 0.26, -W * 0.12, 0, L * 0.34, 2.85 * s, W * 0.42, PAL.stone)
    drawDzanRoof(ctx, B, -L * 0.26, -W * 0.12, 2.85 * s, L * 0.38, W * 0.46, 1.25 * s, PAL.roofSlate, PAL.stoneLight, { eave: 0.24 * s })
    drawAwningCanopy(ctx, B, L * 0.2, W * 0.04, 0, L * 0.4, W * 0.5, 2.2 * s, 0.65 * s, PAL.teal, { cols: 2 })
    B.cyl(L * 0.2, W * 0.08, 0, 0.42 * s, 0.68 * s, 8, slug === 'hualin' ? PAL.grainGold : PAL.hemp, 0.26 * s)
    drawBanner(ctx, B.X(-L * 0.36, -W * 0.28), deckY + 2.85 * s, B.Z(-L * 0.36, -W * 0.28), m.rot, 3.0 * s, PAL.pear)
  }
  drawClayLamp(ctx, B.X(0, W * 0.34), deckY, B.Z(0, W * 0.34), 0.95 * s)
  markFootprint(ctx, B, L, W, m)
  return deckY + wallH + 1.8 * s
}

/** Специализированные дворы для деревень и рыбацких гаваней Дзань Цинь */
function buildVillageCraftYard(ctx: CityCustomCtx, m: CustomMonInfo, key: DzanMonKey, slug: string): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 16, W / 11)
  const isShore = key === 'harbor_craft_yard' || key === 'fish_smoke_yard' || key === 'oar_net_racks' || key === 'salt_plates'
  const { deckY, B } = buildTerraceBase(
    ctx,
    m,
    L,
    W,
    0.34 * s,
    isShore ? PAL.wetShore : PAL.stoneLight,
    isShore ? PAL.wetShoreDark : PAL.stoneDark
  )

  switch (key) {
    case 'fish_smoke_yard': {
      // 3365 Чжоунин: коптильня на берегу с дымом (smokeSrc) и вешала с пучками вяленой рыбы
      B.box(-L * 0.22, -W * 0.08, 0, L * 0.38, 2.35 * s, W * 0.54, PAL.stoneDark)
      drawDzanRoof(ctx, B, -L * 0.22, -W * 0.08, 2.35 * s, L * 0.4, W * 0.56, 1.0 * s, PAL.roofDark, PAL.stone, { eave: 0.22 * s, ridgePear: false })
      B.cyl(-L * 0.28, -W * 0.16, 2.35 * s, 0.32 * s, 1.55 * s, 7, PAL.stone, 0.22 * s)
      ctx.smokeSrc.push([B.X(-L * 0.28, -W * 0.16), deckY + 4.0 * s, B.Z(-L * 0.28, -W * 0.16)])
      B.glow(-L * 0.22, W * 0.2, 0.3 * s, 0.65 * s, 0.45 * s, 0.12 * s, 0, true)
      drawNetRack(B, L * 0.22, -W * 0.06, 0, L * 0.34, 1.75 * s, 'nets')
      B.box(L * 0.22, -W * 0.06, 0.72 * s, L * 0.26, 0.55 * s, 0.12 * s, PAL.fishDry)
      break
    }
    case 'oar_net_racks': {
      // 3527 Лунчжоу: двойной ряд стоек для сетей и вёсел + причальные сваи
      for (const rv of [-W * 0.2, W * 0.14]) {
        drawNetRack(B, -L * 0.08, rv, 0, L * 0.54, 1.8 * s, rv < 0 ? 'nets' : 'oars')
      }
      drawAwningCanopy(ctx, B, L * 0.3, 0, 0, L * 0.24, W * 0.62, 2.1 * s, 0.65 * s, PAL.tealBright, { cols: 2 })
      for (const sd of [-1, 1]) {
        drawWhiteCapPile(ctx, B.X(sd * L * 0.38, W * 0.36), deckY - 1.2 * s, deckY + 0.9 * s, B.Z(sd * L * 0.38, W * 0.36), 0.18 * s, sd > 0, m.rot)
      }
      break
    }
    case 'salt_plates': {
      // 3325 Минань: широкие плоские каменные соляные плиты перед домом
      B.box(-L * 0.24, -W * 0.08, 0, L * 0.36, 2.35 * s, W * 0.52, PAL.ochre)
      drawDzanRoof(ctx, B, -L * 0.24, -W * 0.08, 2.35 * s, L * 0.38, W * 0.54, 1.0 * s, PAL.roofSlate, PAL.ochreMid, { eave: 0.22 * s })
      for (const pv of [-W * 0.18, W * 0.18]) {
        B.box(L * 0.18, pv, 0, L * 0.42, 0.22 * s, W * 0.26, PAL.stoneLight)
        B.cyl(L * 0.14, pv, 0.22 * s, 0.52 * s, 0.44 * s, 8, PAL.salt, 0.14 * s)
        B.cyl(L * 0.28, pv, 0.22 * s, 0.38 * s, 0.34 * s, 8, PAL.salt, 0.1 * s)
      }
      break
    }
    case 'soot_kilns': {
      // 3378 Сюэян: тесный двор с низкими печами чернильной сажи и чёрной штукатуркой + smokeSrc
      B.box(-L * 0.2, -W * 0.16, 0, L * 0.44, 2.25 * s, W * 0.44, PAL.sootWall)
      drawDzanRoof(ctx, B, -L * 0.2, -W * 0.16, 2.25 * s, L * 0.46, W * 0.48, 0.95 * s, PAL.roofDark, PAL.sootWall, { eave: 0.2 * s, ridgePear: false })
      for (const ku of [L * 0.12, L * 0.32]) {
        B.cyl(ku, -W * 0.1, 0, 0.85 * s, 1.25 * s, 9, PAL.sootWall, 0.62 * s)
        B.cyl(ku, -W * 0.1, 1.25 * s, 0.28 * s, 1.15 * s, 7, PAL.soot, 0.2 * s)
        ctx.smokeSrc.push([B.X(ku, -W * 0.1), deckY + 2.5 * s, B.Z(ku, -W * 0.1)])
        B.glow(ku, -W * 0.1 + 0.72 * s, 0.2 * s, 0.45 * s, 0.38 * s, 0.12 * s, 0, ku < L * 0.2)
      }
      B.cyl(0, W * 0.24, 0, 0.42 * s, 0.7 * s, 8, PAL.soot)
      break
    }
    case 'hoop_smithy': {
      // 3470 Юцзян: кузница железных обручей для рыночных бочек
      drawAwningCanopy(ctx, B, -L * 0.16, -W * 0.08, 0, L * 0.48, W * 0.56, 2.35 * s, 0.72 * s, PAL.roofDark, { cols: 3, closedBack: true, backCol: PAL.stoneDark })
      B.box(-L * 0.26, -W * 0.1, 0, 1.45 * s, 1.05 * s, 1.25 * s, PAL.stoneDark)
      B.glow(-L * 0.26, -W * 0.1 + 0.64 * s, 0.35 * s, 0.65 * s, 0.4 * s, 0.12 * s, 0, true)
      B.cyl(-L * 0.26, -W * 0.1, 1.05 * s, 0.28 * s, 2.1 * s, 7, PAL.stone, 0.2 * s)
      ctx.smokeSrc.push([B.X(-L * 0.26, -W * 0.1), deckY + 3.25 * s, B.Z(-L * 0.26, -W * 0.1)])
      // Наковальня, железные обручи и бочки
      B.box(0, W * 0.02, 0, 0.72 * s, 0.65 * s, 0.42 * s, PAL.iron)
      for (let i = 0; i < 3; i++) {
        B.cyl(L * 0.24, -W * 0.16 + i * 0.55 * s, 0, 0.42 * s, 0.14 * s, 10, PAL.iron, 0.42 * s, false)
        B.cyl(L * 0.24, W * 0.2, 0, 0.4 * s, 0.75 * s, 8, PAL.timberLight)
      }
      break
    }
    case 'road_stone_columns': {
      // 3458 Чжоуян: колонны образцов дорожного камня перед складом
      B.box(-L * 0.22, -W * 0.14, 0, L * 0.4, 2.35 * s, W * 0.46, PAL.ochreMid)
      drawDzanRoof(ctx, B, -L * 0.22, -W * 0.14, 2.35 * s, L * 0.42, W * 0.48, 0.95 * s, PAL.roofSlate, PAL.ochre, { eave: 0.22 * s })
      const colCols = [PAL.stoneLight, PAL.stone, PAL.stoneDark, PAL.stoneLight, PAL.stone]
      for (let i = 0; i < 5; i++) {
        const cu = -L * 0.14 + (L * 0.52 * i) / 4
        B.cyl(cu, W * 0.2, 0, 0.28 * s, (1.1 + (i % 3) * 0.35) * s, 8, colCols[i], 0.25 * s)
      }
      break
    }
    case 'bridge_outpost': {
      // 3459 Тяньхэ: мостовая застава — караульный навес, парапет подхода и шлагбаум
      B.box(0, W * 0.26, 0, L * 0.88, 0.45 * s, W * 0.28, PAL.stone)
      drawAwningCanopy(ctx, B, -L * 0.18, -W * 0.12, 0, L * 0.46, W * 0.42, 2.25 * s, 0.7 * s, PAL.pear, { cols: 2, closedBack: true })
      B.box(L * 0.22, W * 0.12, 0, 0.2 * s, 1.35 * s, 0.2 * s, PAL.timberDark)
      B.box(L * 0.2, W * 0.26, 0.95 * s, 2.4 * s, 0.12 * s, 0.12 * s, PAL.pearBright, -0.18)
      break
    }
    case 'harbor_craft_yard': {
      // Приморские деревни: Юнин, Сяань, Линин, Лихэ, Шаньчэн, Цзинцзян, Аньань, Чжоухэ
      if (slug === 'anan') {
        // Высокий склад у отмели для сетей и снастей
        B.box(-L * 0.18, -W * 0.08, 0.65 * s, L * 0.44, 2.3 * s, W * 0.5, PAL.ochreMid)
        drawDzanRoof(ctx, B, -L * 0.18, -W * 0.08, 2.95 * s, L * 0.46, W * 0.52, 0.95 * s, PAL.roofTeal, PAL.ochre, { eave: 0.22 * s })
        drawNetRack(B, L * 0.24, -W * 0.06, 0, L * 0.28, 1.75 * s, 'nets')
      } else {
        drawAwningCanopy(ctx, B, -L * 0.18, -W * 0.08, 0, L * 0.46, W * 0.54, slug === 'chzhouhe' ? 2.75 * s : 2.25 * s, 0.7 * s, PAL.tealBright, {
          cols: 3,
          polePress: slug === 'shanchen',
        })
        if (slug === 'linin') {
          drawPaperFrame(B, L * 0.24, -W * 0.08, 0, 1.65 * s, 1.85 * s, true)
        } else if (slug === 'syaan') {
          for (let i = 0; i < 3; i++) B.cyl(L * 0.22, -W * 0.16 + i * 0.7 * s, 0, 0.22 * s, 0.9 * s, 8, PAL.paperBright)
        } else if (slug === 'yunin') {
          drawBeamScales(B, L * 0.24, -W * 0.06, 0, 0.72 * s, false)
        } else if (slug === 'chzhouhe') {
          for (let i = 0; i < 3; i++) B.cyl(L * 0.2 + (i % 2) * 0.7 * s, -W * 0.14 + Math.floor(i / 2) * 0.8 * s, 0, 0.34 * s, 0.72 * s, 8, PAL.hemp)
        } else if (slug === 'tszintszyan') {
          B.box(L * 0.22, 0, 0.06, 2.6 * s, 0.55 * s, 1.15 * s, PAL.timberLight)
        } else {
          drawNetRack(B, L * 0.22, -W * 0.06, 0, L * 0.3, 1.75 * s, 'nets')
        }
      }
      for (const sd of [-1, 1]) {
        drawWhiteCapPile(ctx, B.X(sd * L * 0.36, W * 0.34), deckY - 1.2 * s, deckY + 0.85 * s, B.Z(sd * L * 0.36, W * 0.34), 0.18 * s, sd < 0, m.rot)
      }
      break
    }
    case 'paper_textile_yard': {
      // Фэнхэ, Чжоучжоу, Цинцзян, Хуацзян, Байшань, Лунлин, Сялин, Минян, Цинлин
      drawAwningCanopy(ctx, B, -L * 0.2, -W * 0.08, 0, L * 0.44, W * 0.54, 2.25 * s, 0.7 * s, PAL.paper, { cols: 3 })
      const clothCols = [PAL.tealBright, PAL.pearBright, PAL.paperBright, PAL.felt]
      for (let i = 0; i < 2; i++) {
        const fu = L * 0.16 + i * L * 0.18
        B.box(fu, -W * 0.2, 0, 0.12 * s, 1.85 * s, 0.12 * s, PAL.timberDark)
        B.box(fu, W * 0.18, 0, 0.12 * s, 1.85 * s, 0.12 * s, PAL.timberDark)
        B.box(fu, -0.01 * W, 1.78 * s, 0.1 * s, 0.1 * s, W * 0.4, PAL.timber)
        B.box(fu, -0.01 * W, 0.78 * s, 0.08 * s, 0.96 * s, W * 0.32, clothCols[(i + slug.length) % clothCols.length])
      }
      break
    }
    default: {
      // Обозные, лесные, угольные, масляные, смоляные, кузнечные и ночлежные дворы
      drawAwningCanopy(ctx, B, -L * 0.18, -W * 0.08, 0, L * 0.46, W * 0.54, 2.25 * s, 0.7 * s, slug === 'hehe' || slug === 'fenshan' ? PAL.paper : PAL.teal, { cols: 3, closedBack: true })
      if (slug === 'bainin') {
        // Резервные сваи с белыми торцами
        for (let i = 0; i < 3; i++) B.box(L * 0.22, -W * 0.15 + i * 0.55 * s, 0.15 * s, 2.4 * s, 0.28 * s, 0.28 * s, PAL.pileBlack)
        for (let i = 0; i < 3; i++) B.box(L * 0.22 + 1.15 * s, -W * 0.15 + i * 0.55 * s, 0.15 * s, 0.14 * s, 0.28 * s, 0.28 * s, PAL.pileWhite)
      } else if (slug === 'tszinan') {
        // Колодец между постоялым двором и кузницей
        B.cyl(L * 0.22, 0, 0, 0.72 * s, 0.72 * s, 9, PAL.stone)
        B.cyl(L * 0.22, 0, 0.68 * s, 0.52 * s, 0.06 * s, 9, PAL.water)
      } else if (slug === 'tyantin' || slug === 'tsinhe') {
        for (let i = 0; i < 4; i++) {
          B.cyl(L * 0.14 + (i % 2) * 0.85 * s, -W * 0.14 + Math.floor(i / 2) * 0.85 * s, 0, 0.3 * s, 0.62 * s, 8, slug === 'tyantin' ? PAL.soot : PAL.clay)
        }
      } else {
        B.cyl(L * 0.22, -W * 0.12, 0, 0.42 * s, 0.68 * s, 8, PAL.grain, 0.25 * s)
        B.box(L * 0.22, W * 0.16, 0, 1.45 * s, 0.55 * s, 0.85 * s, PAL.timberLight)
      }
      break
    }
  }

  drawClayLamp(ctx, B.X(0, W * 0.32), deckY, B.Z(0, W * 0.32), 0.9 * s)
  markFootprint(ctx, B, L, W, m)
  return deckY + 3.6 * s
}

/** Безопасные универсальные ориентиры для стиля dzan, если встретятся старые/нестандартные названия */
function buildGenericDzanLandmark(ctx: CityCustomCtx, m: CustomMonInfo, isTemple: boolean): number {
  const L = m.L
  const W = m.W
  const s = Math.min(L / 20, W / 13)
  const { deckY, B } = buildTerraceBase(ctx, m, L, W, 0.4 * s)

  const hL = L * 0.72
  const hW = W * 0.52
  const hh = isTemple ? 3.5 * s : 3.1 * s
  B.box(0, -W * 0.1, 0, hL, hh, hW, PAL.ochre)
  B.box(0, -W * 0.1, hh - 0.24 * s, hL + 0.16 * s, 0.24 * s, hW + 0.16 * s, PAL.pear)
  drawDzanRoof(ctx, B, 0, -W * 0.1, hh, hL, hW, 1.55 * s, isTemple ? PAL.roofSlate : PAL.roofPlum, PAL.ochreMid, { eave: 0.34 * s })
  drawDzanLatticeWindow(ctx, B, -hL * 0.26, -W * 0.1 + hW * 0.5 + 0.04, 0.85 * s, 1.4 * s, 1.4 * s, true, true)
  drawDzanLatticeWindow(ctx, B, hL * 0.26, -W * 0.1 + hW * 0.5 + 0.04, 0.85 * s, 1.4 * s, 1.4 * s, true, false)
  B.glow(0, -W * 0.1 + hW * 0.5 + 0.05, 0.2 * s, 1.6 * s, 2.0 * s, 0.12 * s, 0, true)

  if (!isTemple) {
    drawPearCarvedBoard(B, -L * 0.24, W * 0.28, 0, 1.8 * s, 1.5 * s, { canopy: true })
  }
  drawClayLamp(ctx, B.X(L * 0.22, W * 0.32), deckY, B.Z(L * 0.22, W * 0.32), 0.95 * s)
  markFootprint(ctx, B, L, W, m)
  return deckY + hh + 1.65 * s
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  if (ctx.style !== 'dzan') return null
  const hit = matchMonKey(m.name || '')
  if (!hit) return null
  const slug = slugOfSeed(ctx.seedName)

  switch (hit.key) {
    case 'double_press':
      return buildDoublePressCourt(ctx, m)
    case 'scribes_school':
      return buildScribesSchoolArchive(ctx, m)
    case 'paper_silk_market':
      return buildPaperSilkMarket(ctx, m)
    case 'saltpeter_warehouse':
      return buildSaltpeterWarehouse(ctx, m)
    case 'return_court':
      return buildReturnCourt(ctx, m)
    case 'grain_court_barn':
      return buildGrainYardOrGate(ctx, m, false)
    case 'trade_gate':
      return buildGrainYardOrGate(ctx, m, true)
    case 'coast_guard_pier':
      return buildFenglinCoastGuardPier(ctx, m)
    case 'fishing_piles_yard':
      return buildFishingPilesYard(ctx, m)
    case 'kharsarum_warehouse':
      return buildKharsarumWarehouse(ctx, m)
    case 'tsinshan_temple':
      return buildTsinshanMonastery(ctx, m)
    case 'temple_paper_yard':
      return buildTemplePaperYard(ctx, m)
    case 'liyan_weigh_yard':
      return buildLiyanWeighYard(ctx, m)
    case 'xu_grain_court':
      return buildXuGrainCourt(ctx, m)
    case 'shantin_gate_gallery':
      return buildShantinGateGallery(ctx, m)
    case 'syuenin_paper_vats':
      return buildSyueninPaperVats(ctx, m)
    case 'antszyan_watch_yard':
      return buildAntszyanWatchYard(ctx, m)
    case 'castle_outpost':
      return buildRegionalCastleOutpost(ctx, m, slug)
    case 'dzan_temple_generic':
      return buildGenericDzanLandmark(ctx, m, true)
    case 'dzan_civic_generic':
      return buildGenericDzanLandmark(ctx, m, false)
    default:
      return buildVillageCraftYard(ctx, m, hit.key, slug)
  }
}

// ============================================================================
// ОКРУЖЕНИЕ СТРАНЫ (buildCountryFeatures) — СВАИ, ЛОДКИ/ГАЛЕРЫ, ЛАМПЫ, ТЕНТЫ, ДОСКИ
// ============================================================================

/** Чёрные сваи с белыми верхушками и фонари у берега для приморских поселений + джонки/галеры в бухте */
function buildDzanCoastFeatures(ctx: CityCustomCtx, slug: string, R: () => number): void {
  if (!ctx.hasWater || ctx.waters.length === 0) return

  const isFenglin = slug === 'fenlin'
  const isHarbor = isFenglin || slug === 'chzhounin' || slug === 'lunchzhou'
  let wharfFocus: P2 | null = null
  for (const [bIdx, nm] of ctx.marks) {
    if (/причал береговой стражи|две галер/i.test(nm) && ctx.blds[bIdx]?.r?.length) {
      const r = ctx.blds[bIdx].r
      let sx = 0
      let sz = 0
      for (const p of r) { sx += p[0]; sz += p[1] }
      wharfFocus = [sx / r.length, sz / r.length]
      break
    }
  }

  // 1. Чёрные причальные сваи с белыми верхушками и тёплыми фонарями вдоль берега и у пирсов
  const pilePts: P2[] = []
  const maxPiles = ctx.mobile ? 12 : isFenglin ? 36 : isHarbor ? 24 : 16

  if (isFenglin && ctx.bridges.length) {
    const piers = wharfFocus
      ? [...ctx.bridges].sort((a, b) => {
          const ax = a.a[0] + a.ux * a.L * 0.5
          const az = a.a[1] + a.uz * a.L * 0.5
          const bx = b.a[0] + b.ux * b.L * 0.5
          const bz = b.a[1] + b.uz * b.L * 0.5
          return Math.hypot(ax - wharfFocus![0], az - wharfFocus![1]) - Math.hypot(bx - wharfFocus![0], bz - wharfFocus![1])
        })
      : ctx.bridges
    for (let pi = 0; pi < piers.length && pilePts.length < (ctx.mobile ? 6 : 16); pi++) {
      const br = piers[pi]
      const onWatchPier = pi < 2
      for (const t of onWatchPier ? [0.22, 0.58, 0.96] : [0.95]) {
        for (const sd of onWatchPier ? [-1, 1] : [pi % 2 ? 1 : -1]) {
          const lat = sd * (br.w * 0.5 + 0.95)
          const px = br.a[0] + br.ux * (br.L * t) - br.uz * lat
          const pz = br.a[1] + br.uz * (br.L * t) + br.ux * lat
          const h = ctx.heightAt(px, pz)
          if (h > 0.15 || nearAnyBridge(ctx, px, pz, 0.45)) continue
          if (pilePts.some((p) => Math.hypot(p[0] - px, p[1] - pz) < 3.0)) continue
          pilePts.push([px, pz])
          const lightPile = onWatchPier ? t > 0.5 : t > 0.8
          drawWhiteCapPile(ctx, px, Math.min(h - 0.5, -1.6), Math.max(1.05, h + 1.35), pz, 0.25, lightPile, R() * 3)
          ctx.blockProp(px, pz, 0.6)
        }
      }
    }
  }

  const step = ctx.mobile ? 8 : 5
  const maxR = ctx.radius * 1.25
  const shoreCands: { x: number; z: number; h: number }[] = []

  for (let x = 10; x < ctx.W - 10; x += step) {
    for (let z = 10; z < ctx.H - 10; z += step) {
      if (Math.hypot(x - ctx.center[0], z - ctx.center[1]) > maxR) continue
      const h = ctx.heightAt(x, z)
      if (h < -0.95 || h > 0.25) continue
      const g = ctx.gridAt(x, z)
      if (g > 0 || g === -1 || g === -3) continue
      if (nearAnyRoad(ctx, x, z, 1.3) || nearAnyBridge(ctx, x, z, 1.8)) continue
      shoreCands.push({ x, z, h })
    }
  }
  if (wharfFocus) {
    shoreCands.sort((a, b) => Math.hypot(a.x - wharfFocus![0], a.z - wharfFocus![1]) - Math.hypot(b.x - wharfFocus![0], b.z - wharfFocus![1]))
  }
  for (const sc of shoreCands) {
    if (pilePts.length >= maxPiles) break
    if (pilePts.some((p) => Math.hypot(p[0] - sc.x, p[1] - sc.z) < 5.2)) continue
    pilePts.push([sc.x, sc.z])
    const lightPile = (isFenglin && pilePts.length % 2 === 1) || (isHarbor && pilePts.length % 3 === 1)
    drawWhiteCapPile(ctx, sc.x, Math.min(sc.h - 0.5, -1.2), Math.max(0.7, sc.h + 0.95), sc.z, isFenglin ? 0.23 : 0.19, lightPile, R() * 3)
    ctx.blockProp(sc.x, sc.z, 0.55)
  }

  // 2. Поиск чистой воды в бухте для лодок с бирюзовыми тентами и пары сторожевых галер в Фэнлине
  const wantGalleys = isFenglin ? 2 : 0
  const wantJunks = isFenglin ? 3 : isHarbor ? 3 : ctx.mobile ? 1 : 2
  const boatStep = ctx.mobile ? 11 : 8
  const candidates: { x: number; z: number; d: number; a: number }[] = []

  scan: for (let x = -8; x < ctx.W + 8; x += boatStep) {
    for (let z = -8; z < ctx.H + 8; z += boatStep) {
      if (ctx.heightAt(x, z) > -1.0 || ctx.gridAt(x, z) !== -2) continue
      if (Math.hypot(x - ctx.center[0], z - ctx.center[1]) > ctx.radius * 1.45) continue
      let best: { d: number; a: number } | null = null
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        for (let d = 6; d <= 44; d += 4) {
          if (ctx.heightAt(x + Math.cos(a) * d, z + Math.sin(a) * d) > 0.28) {
            if (!best || d < best.d) best = { d, a }
            break
          }
        }
      }
      if (best && best.d >= 10 && best.d <= 42) candidates.push({ x, z, ...best })
      if (candidates.length > 1400) break scan
    }
  }

  const placedBoats: P2[] = []
  const tryPlaceBoats = (pool: typeof candidates, limit: number, asGalley: boolean): void => {
    for (const sp of pool) {
      if (placedBoats.length >= limit) break
      const minSep = asGalley ? 18 : 14
      if (placedBoats.some((p) => Math.hypot(p[0] - sp.x, p[1] - sp.z) < minSep)) continue

      const rot = sp.a + Math.PI / 2 + (R() - 0.5) * 0.28
      const fx = Math.cos(rot)
      const fz = Math.sin(rot)
      const len = asGalley ? 13.5 : 6.4 + R() * 1.6
      const wd = len * 0.3

      let clear = true
      checkBoat: for (const u of [-len * 0.65 - 2.5, 0, len * 0.65 + 2.5]) {
        for (const v of [-wd - 3.0, 0, wd + 3.0]) {
          const px = sp.x + fx * u - fz * v
          const pz = sp.z + fz * u + fx * v
          if (ctx.heightAt(px, pz) > -0.85 || ctx.gridAt(px, pz) === -3 || nearAnyBridge(ctx, px, pz, 4.0)) {
            clear = false
            break checkBoat
          }
        }
      }
      if (!clear) continue
      placedBoats.push([sp.x, sp.z])
      drawGalleyOrBoat(ctx, sp.x, -0.08, sp.z, rot, len, asGalley ? 'galley' : 'junk', placedBoats.length % 2 === 1)
    }
  }

  if (wantGalleys > 0) {
    const galleyPool = wharfFocus
      ? [...candidates].sort((a, b) => Math.hypot(a.x - wharfFocus![0], a.z - wharfFocus![1]) - Math.hypot(b.x - wharfFocus![0], b.z - wharfFocus![1]))
      : [...candidates].sort(() => R() - 0.5)
    tryPlaceBoats(galleyPool, wantGalleys, true)
  }
  const junkPool = [...candidates].sort(() => R() - 0.5)
  tryPlaceBoats(junkPool, wantGalleys + wantJunks, false)
}

/** Низкие глиняные лампы, бумажные/бирюзовые тенты, бордово-грушевые резные доски и сушильные рамы вдоль улиц и площадей */
export function buildCountryFeatures(ctx: CityCustomCtx): void {
  if (ctx.style !== 'dzan') return
  const slug = slugOfSeed(ctx.seedName)
  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 7351)
  const isTsinshan = slug === 'tsinshan'
  const isPaperOrHarbor =
    ctx.hasWater ||
    /syuenin|huatszyan|tsintszyan|linin|chzhouchzhou|chzhounin|lunchzhou|fenlin/.test(slug)

  buildDzanCoastFeatures(ctx, slug, R)

  const placed: P2[] = []
  const tooClose = (x: number, z: number, minDist: number): boolean =>
    placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < minDist)

  // 1. На площадях: низкие глиняные лампы (в Циншане — больше!), стойки бордово-грушевых досок, бирюзовые/бумажные тенты
  const maxSqBoards = ctx.mobile ? 2 : 5
  const maxSqTents = ctx.mobile ? 2 : 5
  let sqBoards = 0
  let sqTents = 0

  for (const sq of ctx.squares) {
    const c = ctx.centerOf(sq)
    for (let i = 0; i < sq.length; i++) {
      const a = sq[i]
      const b = sq[(i + 1) % sq.length]
      const mx = (a[0] + b[0]) * 0.5
      const mz = (a[1] + b[1]) * 0.5
      const rot = Math.atan2(b[1] - a[1], b[0] - a[0])
      const lx = mx + (c[0] - mx) * 0.16
      const lz = mz + (c[1] - mz) * 0.16

      if ((isTsinshan || i % 2 === 0) && !tooClose(lx, lz, isTsinshan ? 7.5 : 11) && isRectClear(ctx, lx, lz, rot, 0.65, 0.65, 0.55)) {
        drawClayLamp(ctx, lx, ctx.heightAt(lx, lz), lz, isTsinshan ? 1.05 : 0.95, { addPt: true })
        ctx.blockProp(lx, lz, 0.45)
        placed.push([lx, lz])
      } else if (sqBoards < maxSqBoards && i % 3 === 1 && !tooClose(lx, lz, 14) && isRectClear(ctx, lx, lz, rot, 1.3, 0.7, 0.75)) {
        const F = makeFrame(ctx, lx, ctx.heightAt(lx, lz), lz, Math.atan2(c[1] - lz, c[0] - lx) - Math.PI / 2)
        drawPearCarvedBoard(F, 0, 0, 0, 1.7, 1.5, { canopy: true })
        ctx.blockProp(lx, lz, 1.1)
        placed.push([lx, lz])
        sqBoards++
      } else if (sqTents < maxSqTents && i % 2 === 1 && !tooClose(lx, lz, 13) && isRectClear(ctx, lx, lz, rot, 1.65, 1.1, 0.8)) {
        const F = makeFrame(ctx, lx, ctx.heightAt(lx, lz), lz, rot)
        drawAwningCanopy(ctx, F, 0, 0, 0, 2.8, 1.9, 2.05, 0.55, sqTents % 2 === 0 ? PAL.teal : PAL.paper, { cols: 2 })
        F.box(0, 0, 0, 1.2, 0.6, 0.75, PAL.timberLight)
        ctx.blockProp(lx, lz, 1.55)
        placed.push([lx, lz])
        sqTents++
      }
    }
  }

  // 2. Вдоль улиц и дорог: низкие глиняные лампы (в Циншане чаще!) и придорожные тенты / сушильные рамы
  const roadStep = ctx.mobile ? 36 : isTsinshan ? 16 : 26
  const maxRoadLamps = ctx.mobile ? 12 : isTsinshan ? 34 : 20
  const maxRoadProps = ctx.mobile ? 4 : 10
  let roadLamps = 0
  let roadProps = 0

  for (const rd of ctx.roads) {
    let acc = 6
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
        const sd = (roadLamps + roadProps) % 2 === 0 ? 1 : -1
        const off = rd.w * 0.5 + 1.55
        const px = mx - uz * off * sd
        const pz = mz + ux * off * sd
        if (tooClose(px, pz, isTsinshan ? 7.5 : 11)) continue

        if (roadLamps < maxRoadLamps && (isTsinshan || (roadLamps + roadProps) % 2 === 0) && isRectClear(ctx, px, pz, rot, 0.65, 0.65, 0.65)) {
          drawClayLamp(ctx, px, ctx.heightAt(px, pz), pz, isTsinshan ? 1.05 : 0.92, { addPt: true })
          ctx.blockProp(px, pz, 0.45)
          placed.push([px, pz])
          roadLamps++
        } else if (roadProps < maxRoadProps && isRectClear(ctx, px, pz, rot, 1.6, 1.05, 0.9)) {
          const F = makeFrame(ctx, px, ctx.heightAt(px, pz), pz, rot)
          if (roadProps % 3 === 0) {
            drawPearCarvedBoard(F, 0, 0, 0, 1.5, 1.35, { canopy: true })
            ctx.blockProp(px, pz, 0.95)
          } else {
            drawAwningCanopy(ctx, F, 0, 0, 0, 2.7, 1.8, 2.0, 0.5, roadProps % 2 === 0 ? PAL.tealBright : PAL.paper, { cols: 2 })
            ctx.blockProp(px, pz, 1.45)
          }
          placed.push([px, pz])
          roadProps++
        }
      }
      acc = (acc + len) % roadStep
    }
  }

  // 3. Дополнительные сушильные рамы для сетей/бумаги и глиняные лампы в кварталах (особенно Циншань и приморские/бумажные сёла)
  const extraWant = isTsinshan ? (ctx.mobile ? 6 : 14) : isPaperOrHarbor ? (ctx.mobile ? 2 : 5) : ctx.mobile ? 1 : 3
  let extras = 0
  for (let t = 0; t < 200 && extras < extraWant; t++) {
    const a = R() * Math.PI * 2
    const r = 8 + R() * Math.max(22, ctx.radius * 0.85)
    const x = ctx.center[0] + Math.cos(a) * r
    const z = ctx.center[1] + Math.sin(a) * r
    const rot = a + Math.PI * 0.5
    if (tooClose(x, z, isTsinshan ? 8 : 14)) continue
    if (!isRectClear(ctx, x, z, rot, 1.35, 0.85, 0.8)) continue
    const y = ctx.heightAt(x, z)
    if (isTsinshan) {
      drawClayLamp(ctx, x, y, z, 1.02, { addPt: true })
      ctx.blockProp(x, z, 0.45)
    } else if (isPaperOrHarbor) {
      const F = makeFrame(ctx, x, y, z, rot)
      if (/syuenin|huatszyan|tsintszyan|linin/.test(slug)) {
        drawPaperFrame(F, 0, 0, 0, 1.8, 1.9, true)
      } else {
        drawNetRack(F, 0, 0, 0, 2.2, 1.7, 'nets')
      }
      ctx.blockProp(x, z, 1.3)
    } else {
      const F = makeFrame(ctx, x, y, z, rot)
      drawAwningCanopy(ctx, F, 0, 0, 0, 2.4, 1.6, 1.95, 0.5, extras % 2 === 0 ? PAL.paper : PAL.teal, { cols: 2 })
      ctx.blockProp(x, z, 1.35)
    }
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
