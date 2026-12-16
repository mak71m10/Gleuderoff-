import type { BucketLike, CityCustomCtx, Country3dModule, CustomMonInfo, P2, V3 } from './customCtx'

const slugOfSeed = (seedName: string): string => seedName.replace(/^map-city-/, '').toLowerCase()

const townScaleOf = (N: number): number => (N < 60 ? 0.42 : N < 150 ? 0.62 : N < 500 ? 0.84 : 1)

/** Ограничивает желаемый размер монумента так, чтобы после умножения на townScale он укладывался в пятно плана */
function fitPlanSize(N: number, wantL: number, wantW: number, maxPlanL = 17, maxPlanW = 12): [number, number] {
  const ts = townScaleOf(N)
  return [
    Math.min(wantL, Math.max(8, Math.floor(maxPlanL / ts))),
    Math.min(wantW, Math.max(6, Math.floor(maxPlanW / ts))),
  ]
}

/** Палитра Джаки: тёплый охристый известняк, тёмный базальт Наллы, медь, кедр, пустынные ткани */
const PAL = {
  ochre: '#e2caa0',
  ochreMid: '#d4b480',
  ochreDark: '#b89662',
  sandLight: '#ead9b8',
  basalt: '#221c22',
  basaltMid: '#302932',
  basaltLight: '#453c48',
  copper: '#c99848',
  copperLight: '#deb05c',
  copperDark: '#946828',
  brass: '#d8aa4a',
  timber: '#4a321e',
  timberLight: '#6b492c',
  timberDark: '#2c1d11',
  terracotta: '#8c5b3a',
  terracottaDark: '#70442a',
  earth: '#8e744e',
  earthDark: '#6e5738',
  divanGold: '#ffd800',
  water: '#2b5d6e',
  waterLight: '#3c7a8e',
  crimson: '#9c2e24',
  indigo: '#284a62',
  salt: '#eae3d2',
  spice: '#c67c2c',
  iron: '#24252a',
  archDark: '#161216',
  palmLeaf: '#5d7a3a',
  palmLeafLight: '#6e8c44',
  palmLeafDark: '#48622c',
} as const

type JakaMonKey =
  | 'mosque'
  | 'divan'
  | 'marsad'
  | 'ghulams'
  | 'caravan'
  | 'dahabidClock'
  | 'powderArsenal'
  | 'saltWarehouse'
  | 'sailsWarehouse'
  | 'shipyard'
  | 'customs'
  | 'lighthouse'
  | 'kasbahFort'
  | 'kasbahSmall'
  | 'merchantHall'
  | 'regionalMosque'
  | 'signalTower'
  | 'aqueductMill'
  | 'astronomerHouse'
  | 'archeryYard'
  | 'oasisPool'
  | 'animalPens'
  | 'fishingPier'
  | 'villageVignette'
  | 'colonialHall'
  | 'souk'
  | 'fishingShelter'

interface MonSpecEntry {
  key: JakaMonKey
  match: RegExp
  size: (N: number) => [number, number]
}

const MON_SPECS: readonly MonSpecEntry[] = [
  // Кростфорд: местная застройка и отдельный каменный корпус при имперском плаце.
  { key: 'colonialHall', match: /^(Горный двор Эшфельда|Имперская (канцелярия Зонерау|усадьба Фернау|таможня (Ротрита|Брукервальда))|Казармы (III легиона|Норельбергской когорты)|Комендатура (Ройендорфа|Касенгарда|Марельрита|Морельбурга|Ланденрита))$/i, size: () => [26, 16] },
  { key: 'souk', match: /^(Крытый сук Зонерау|Сук (рыбных (и пряных )?рядов|медины Эшфельда|у Эринской чаши))$/i, size: (N) => fitPlanSize(N, 24, 15) },
  { key: 'regionalMosque', match: /^Мечеть (Ротрита|у желобов|Брукервальда|караванных ворот|Утонувших|Эринхайма|посада|Марельрита)$/i, size: () => [28, 15] },
  { key: 'fishingShelter', match: /^Рыбачий навес$/i, size: (N) => fitPlanSize(N, 18, 12) },

  // 5 эталонных монументов столицы Каслифан
  { key: 'mosque', match: /девяти ламп|собор.*ламп/i, size: () => [52, 28] },
  { key: 'divan', match: /большого дивана|палата.*дивана/i, size: () => [40, 24] },
  { key: 'marsad', match: /аль-марсад/i, size: () => [38, 30] },
  { key: 'ghulams', match: /гулям|казарм.*гвардии/i, size: () => [50, 40] },
  { key: 'caravan', match: /караванный двор|караван-сарай|караванный привал/i, size: (N) => fitPlanSize(N, 17, 12) },

  // Ключевые объекты Дахабида, портов и городов
  { key: 'dahabidClock', match: /вторых латунных часов|латунных часов джаки/i, size: (N) => fitPlanSize(N, 18, 13) },
  { key: 'powderArsenal', match: /пороховой погреб|дзань цинь/i, size: () => [30, 13] },
  { key: 'saltWarehouse', match: /соляные амбары/i, size: () => [28, 13] },
  { key: 'sailsWarehouse', match: /склады парусов/i, size: () => [28, 13] },
  { key: 'shipyard', match: /верф[ьи].*дау/i, size: () => [32, 16] },
  { key: 'customs', match: /таможенн.*палат/i, size: () => [26, 18] },
  { key: 'lighthouse', match: /маяк береговой стражи/i, size: () => [11, 11] },
  { key: 'kasbahFort', match: /казармы.*полка|галерной стражи/i, size: () => [44, 34] },
  { key: 'merchantHall', match: /палата портовых купцов/i, size: () => [36, 22] },
  { key: 'kasbahSmall', match: /замок-касба|пограничная застава|двор западных лучников/i, size: (N) => fitPlanSize(N, 24, 17) },

  // Региональные мечети, обители, медресе и минбар (строго без крестов!)
  { key: 'regionalMosque', match: /соборная мечеть улемов/i, size: () => [44, 24] },
  {
    key: 'regionalMosque',
    match: /минарет и мечеть|приморская мечеть|обитель колебаний|обитель переписчиков|святилище и кяриз|каменная мечеть тьмы|горный рибат|очаг молчаливой хутбы/i,
    size: () => [28, 15],
  },
  { key: 'regionalMosque', match: /минбар ч[её]рных песков/i, size: (N) => fitPlanSize(N, 24, 17) },

  // Сторожевые и сигнальные вышки (без крестов)
  { key: 'signalTower', match: /сигнальная вышка захана/i, size: () => [9, 9] },
  { key: 'signalTower', match: /дозорная башня-цитадель|сигнальная башня-цитадель/i, size: (N) => fitPlanSize(N, 22, 20) },

  // Городские и деревенские ориентиры
  { key: 'aqueductMill', match: /мельница и акведук|речной мост и мельница/i, size: (N) => fitPlanSize(N, 20, 14) },
  { key: 'astronomerHouse', match: /дом звездоч[её]тов/i, size: (N) => fitPlanSize(N, 20, 14) },
  { key: 'archeryYard', match: /двор наргских лучников/i, size: (N) => fitPlanSize(N, 20, 14) },
  { key: 'oasisPool', match: /оазисный водо[её]м|оазисный источник/i, size: (N) => fitPlanSize(N, 20, 14) },
  {
    key: 'animalPens',
    match: /верховых животных|шорный двор|медноплавильный|медный рудник|караульный двор|соляной караванный/i,
    size: (N) => fitPlanSize(N, 20, 14),
  },
  { key: 'fishingPier', match: /пристань и соляные лари|рыбачья пристань/i, size: (N) => fitPlanSize(N, 20, 14) },
  {
    key: 'villageVignette',
    match: /кяризный колодец|бадгирный двор|медно-соляной двор|финиковый двор/i,
    size: (N) => fitPlanSize(N, 19, 13),
  },
]

function matchMonKey(name: string, N: number): { key: JakaMonKey; size: [number, number] } | null {
  for (const spec of MON_SPECS) {
    if (spec.match.test(name)) return { key: spec.key, size: spec.size(N) }
  }
  return null
}

/** Размеры особых зданий Джаки (синхронизированы с MON_SIZE и city-organic.mjs) */
export function customMonSize(name: string, N: number, style: string): [number, number] | null {
  if (style !== 'jaka') return null
  const hit = matchMonKey(name, N)
  return hit ? hit.size : null
}

/** Локальный строитель в координатах монумента (u вдоль L, v вперёд к центру) */
function makeLocal(ctx: CityCustomCtx, m: CustomMonInfo) {
  const c = Math.cos(m.rot)
  const s = Math.sin(m.rot)
  const X = (u: number, v: number): number => m.x + u * c - v * s
  const Z = (u: number, v: number): number => m.z + u * s + v * c
  const P = (u: number, v: number, dy: number): V3 => [X(u, v), m.y + dy, Z(u, v)]
  const gnd = (u: number, v: number): number => ctx.heightAt(X(u, v), Z(u, v))

  const box = (
    u: number,
    v: number,
    dy: number,
    su: number,
    sy: number,
    sv: number,
    col: string,
    extraRot = 0
  ): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).solid.box(wx, m.y + dy, wz, su, sy, sv, col, m.rot + extraRot)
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
    ctx.chunkAt(wx, wz).solid.cyl(wx, m.y + dy, wz, r, h, n, col, r2, cap, m.rot + extraRot)
  }

  const glow = (
    u: number,
    v: number,
    dy: number,
    su: number,
    sy: number,
    sv: number,
    extraRot = 0,
    addPt = false
  ): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).glow.box(wx, m.y + dy, wz, su, sy, sv, '#ffffff', m.rot + extraRot)
    if (addPt) ctx.glows.push(wx, m.y + dy + sy * 0.5, wz)
  }

  const glowCyl = (
    u: number,
    v: number,
    dy: number,
    r: number,
    h: number,
    n: number,
    addPt = false,
    r2 = r
  ): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).glow.cyl(wx, m.y + dy, wz, r, h, n, '#ffffff', r2)
    if (addPt) ctx.glows.push(wx, m.y + dy + h * 0.5, wz)
  }

  /** Считает диапазон высот склона под пятном, чтобы стилобат надёжно опирался на рельеф */
  const plinth = (halfL: number, halfW: number, rimCol: string, bodyCol: string): number => {
    let minG = m.y
    let maxG = m.y
    for (const fu of [-1, 0, 1]) {
      for (const fv of [-1, 0, 1]) {
        const gh = gnd(fu * halfL, fv * halfW)
        if (gh < minG) minG = gh
        if (gh > maxG) maxG = gh
      }
    }
    const botDy = minG - m.y - 1.5
    const deckDy = Math.max(0.55, maxG - m.y + 0.35)
    box(0, 0, botDy, halfL * 2, deckDy - botDy, halfW * 2, bodyCol)
    box(0, 0, deckDy - 0.25, halfL * 2 + 0.35, 0.25, halfW * 2 + 0.35, rimCol)
    return deckDy
  }

  return { X, Z, P, gnd, box, cyl, glow, glowCyl, plinth }
}

type LocalBuilder = ReturnType<typeof makeLocal>

/** Наклонный цилиндр / ствол / балка между мировыми точками A и B */
function drawTiltedCyl(
  bk: BucketLike,
  a: V3,
  b: V3,
  rA: number,
  rB: number,
  sides: number,
  col: string
): void {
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

  const ptAt = (o: V3, r: number, ang: number): V3 => {
    const ca = Math.cos(ang) * r
    const sa = Math.sin(ang) * r
    return [o[0] + px * ca + qx * sa, o[1] + py * ca + qy * sa, o[2] + pz * ca + qz * sa]
  }

  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2
    const a1 = ((i + 1) / sides) * Math.PI * 2
    const A0 = ptAt(a, rA, a0)
    const A1 = ptAt(a, rA, a1)
    const B0 = ptAt(b, rB, a0)
    const B1 = ptAt(b, rB, a1)
    bk.quad(A0, A1, B1, B0, col, 0.96)
    bk.tri(a, A1, A0, col, 0.88)
    bk.tri(b, B0, B1, col, 1.05)
  }
}

/** Восточный ребристый купол со шпилем из латунных шаров (СТРОГО БЕЗ КРЕСТОВ) */
function drawEasternDome(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  r: number,
  heightScale: number,
  col: string,
  ribCol: string,
  withFinial = true
): number {
  const ch = ctx.chunkAt(x, z)
  const steps = ctx.mobile ? 4 : 6
  const segs = ctx.mobile ? 12 : 16
  const rh = r * heightScale

  for (let i = 0; i < steps; i++) {
    const a0 = (i / steps) * (Math.PI / 2)
    const a1 = ((i + 1) / steps) * (Math.PI / 2)
    const y0 = y + Math.sin(a0) * rh
    const dy = (Math.sin(a1) - Math.sin(a0)) * rh
    const r0 = Math.pow(Math.cos(a0), 0.86) * r
    const r1 = Math.max(0.03, Math.pow(Math.cos(a1), 0.86) * r)
    ch.solid.cyl(x, y0, z, r0, dy, segs, i % 2 === 0 ? col : ribCol, r1, i === steps - 1)
  }

  if (!withFinial) return y + rh

  // Шпиль с тремя латунными шарами и гладким ободом — ни одного креста!
  const fScale = Math.max(0.42, Math.min(1.3, r * 0.22))
  const spireH = 1.65 * fScale
  ch.solid.cyl(x, y + rh - 0.05, z, 0.14 * fScale, spireH, 8, PAL.brass, 0.05 * fScale)
  for (let b = 0; b < 3; b++) {
    const by = y + rh + spireH * (0.28 + b * 0.28)
    const br = (0.3 - b * 0.065) * fScale
    ch.solid.cyl(x, by - br * 0.6, z, br * 0.55, br * 0.7, 8, PAL.copperLight, br)
    ch.solid.cyl(x, by + br * 0.1, z, br, br * 0.7, 8, PAL.brass, br * 0.4)
  }
  return y + rh + spireH + 0.15
}

/** Октагональный минарет с балконом-мукарной, ярусом фонарей и латунным шпилем (БЕЗ КРЕСТОВ) */
function drawMinaretAt(
  ctx: CityCustomCtx,
  m: CustomMonInfo,
  loc: LocalBuilder,
  u: number,
  v: number,
  baseDy: number,
  r: number,
  h: number
): number {
  const h1 = h * 0.56
  const h2 = h * 0.27
  const hLan = h * 0.17

  loc.cyl(u, v, baseDy, r * 1.24, Math.min(1.4, h1 * 0.4), 8, PAL.basalt, r * 1.12)
  loc.cyl(u, v, baseDy + Math.min(1.4, h1 * 0.4), r, h1 - Math.min(1.4, h1 * 0.4), 8, PAL.ochre, r * 0.92)
  loc.cyl(u, v, baseDy + h1 * 0.48, r * 0.98, 0.32, 8, PAL.basaltMid)

  const b1 = baseDy + h1
  loc.cyl(u, v, b1 - 0.28, r * 0.94, 0.28, 8, PAL.ochreDark, r * 1.28)
  loc.cyl(u, v, b1, r * 1.32, 0.34, 8, PAL.basaltMid)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2
    loc.box(u + Math.cos(a) * r * 1.22, v + Math.sin(a) * r * 1.22, b1 + 0.34, 0.14, 0.38, 0.28, PAL.ochre, a)
  }

  loc.cyl(u, v, b1 + 0.34, r * 0.84, h2, 8, PAL.sandLight, r * 0.78)
  const b2 = b1 + 0.34 + h2
  loc.cyl(u, v, b2 - 0.24, r * 0.8, 0.24, 8, PAL.basaltMid, r * 1.1)
  loc.cyl(u, v, b2, r * 1.12, 0.28, 8, PAL.copperDark)

  loc.cyl(u, v, b2 + 0.28, r * 0.64, hLan, 8, PAL.basalt)
  loc.glowCyl(u, v, b2 + 0.4, r * 0.68, Math.max(0.45, hLan * 0.58), 8, false)
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI + 0.2
    loc.box(u + Math.cos(a) * r * 0.68, v + Math.sin(a) * r * 0.68, b2 + 0.28, 0.14, hLan, 0.14, PAL.ochre, a)
  }

  const capDy = b2 + 0.28 + hLan
  loc.cyl(u, v, capDy, r * 0.88, 0.22, 8, PAL.basaltMid)
  const topY = drawEasternDome(
    ctx,
    loc.X(u, v),
    m.y + capDy + 0.22,
    loc.Z(u, v),
    r * 0.76,
    1.18,
    PAL.copper,
    PAL.copperLight,
    true
  )
  return topY - m.y
}

/** Медная подвесная или стоечная лампа со светящимся сердечником и точкой света */
function drawCopperLamp(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  scale: number,
  hanging: boolean,
  addPt = true
): void {
  const ch = ctx.chunkAt(x, z)
  if (hanging) {
    ch.solid.box(x, y, z, 0.06 * scale, 0.75 * scale, 0.06 * scale, PAL.iron)
    ch.solid.cyl(x, y - 0.14 * scale, z, 0.34 * scale, 0.22 * scale, 8, PAL.copperDark, 0.12 * scale)
    ch.solid.cyl(x, y - 0.6 * scale, z, 0.22 * scale, 0.14 * scale, 8, PAL.copper, 0.32 * scale)
    ch.glow.cyl(x, y - 0.46 * scale, z, 0.2 * scale, 0.36 * scale, 6, '#ffffff')
    if (addPt) ctx.glows.push(x, y - 0.3 * scale, z)
    return
  }
  ch.solid.cyl(x, y, z, 0.22 * scale, 0.18 * scale, 8, PAL.copperDark, 0.3 * scale)
  ch.glow.cyl(x, y + 0.18 * scale, z, 0.18 * scale, 0.38 * scale, 6, '#ffffff')
  ch.solid.cyl(x, y + 0.56 * scale, z, 0.32 * scale, 0.24 * scale, 8, PAL.copper, 0.06 * scale)
  if (addPt) ctx.glows.push(x, y + 0.38 * scale, z)
}

/** Ветроуловитель-бадгир с прорезными каналами и выступающими кедровыми балками */
function drawBadgirAt(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  rot: number,
  wallCol: string = PAL.ochreMid,
  trimCol: string = PAL.timber
): void {
  const ch = ctx.chunkAt(x, z)
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const X = (u: number, v: number): number => x + u * c - v * s
  const Z = (u: number, v: number): number => z + u * s + v * c

  ch.solid.box(x, y, z, w, h * 0.44, d, wallCol, rot)
  ch.solid.box(x, y + h * 0.44, z, w + 0.2, 0.22, d + 0.2, PAL.basaltMid, rot)
  const topY = y + h * 0.44 + 0.22
  const ventH = h * 0.5
  ch.solid.box(x, topY, z, w * 0.88, ventH, d * 0.88, PAL.archDark, rot)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      ch.solid.box(X(sx * w * 0.4, sz * d * 0.4), topY, Z(sx * w * 0.4, sz * d * 0.4), 0.22, ventH, 0.22, wallCol, rot)
    }
  }
  for (const dir of [-1, 1]) {
    ch.solid.box(X(0, dir * d * 0.42), topY, Z(0, dir * d * 0.42), 0.16, ventH, 0.16, wallCol, rot)
    ch.solid.box(X(dir * w * 0.42, 0), topY, Z(dir * w * 0.42, 0), 0.16, ventH, 0.16, wallCol, rot)
  }
  ch.solid.box(x, topY + ventH * 0.35, z, w + 0.55, 0.1, 0.12, trimCol, rot)
  ch.solid.box(x, topY + ventH * 0.35, z, 0.12, 0.1, d + 0.55, trimCol, rot)
  ch.solid.box(x, topY + ventH, z, w + 0.32, 0.24, d + 0.32, PAL.ochre, rot)
}

/** Тканевый пустынный навес-шатёр в полоску */
function drawCanopy(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  rot: number,
  colA: string,
  colB: string
): void {
  const ch = ctx.chunkAt(x, z)
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const X = (u: number, v: number): number => x + u * c - v * s
  const Z = (u: number, v: number): number => z + u * s + v * c

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = X(sx * (w * 0.46), sz * (d * 0.46))
      const pz = Z(sx * (w * 0.46), sz * (d * 0.46))
      ctx.chunkAt(px, pz).solid.box(px, y - 0.15, pz, 0.14, h + 0.2, 0.14, PAL.timber)
    }
  }
  const stripes = 4
  const sw = w / stripes
  for (let i = 0; i < stripes; i++) {
    const su = -w / 2 + (i + 0.5) * sw
    ch.solid.box(X(su, 0), y + h, Z(su, 0), sw + 0.04, 0.1, d + 0.2, i % 2 === 0 ? colA : colB, rot)
  }
}

/** Штандарт / знамя без креста (наконечник-шар из латуни) */
function drawStandard(loc: LocalBuilder, u: number, v: number, dy: number, h: number, col: string, trim: string): void {
  loc.cyl(u, v, dy, 0.08, h, 6, PAL.timberDark)
  loc.cyl(u, v, dy + h, 0.15, 0.22, 8, PAL.brass)
  loc.box(u + 0.72, v, dy + h - 0.9, 1.35, 0.9, 0.05, col)
  loc.box(u + 0.72, v, dy + h - 0.9, 0.38, 0.92, 0.07, trim)
}

/** Светящийся латунный восьмигранный циферблат астрономических часов (без прямых крестов) */
function drawClockDial(
  loc: LocalBuilder,
  ctx: CityCustomCtx,
  u: number,
  v: number,
  dy: number,
  normalAxis: 'v+' | 'v-' | 'u+' | 'u-',
  r: number,
  handAng1: number,
  handAng2: number,
  addPt: boolean
): void {
  const nu = normalAxis === 'u+' ? 1 : normalAxis === 'u-' ? -1 : 0
  const nv = normalAxis === 'v+' ? 1 : normalAxis === 'v-' ? -1 : 0
  const facePt = (tang: number, up: number, out: number): V3 =>
    normalAxis === 'v+' || normalAxis === 'v-'
      ? loc.P(u + tang, v + nv * out, dy + up)
      : loc.P(u + nu * out, v + tang, dy + up)

  const ch = ctx.chunkAt(loc.X(u, v), loc.Z(u, v))
  const nSeg = 12
  const centerOut = facePt(0, 0, 0.12)
  const centerGlow = facePt(0, 0, 0.09)

  for (let i = 0; i < nSeg; i++) {
    const a0 = (i / nSeg) * Math.PI * 2
    const a1 = ((i + 1) / nSeg) * Math.PI * 2
    const c0 = Math.cos(a0)
    const s0 = Math.sin(a0)
    const c1 = Math.cos(a1)
    const s1 = Math.sin(a1)
    const rimCol = i % 2 === 0 ? PAL.brass : PAL.copperDark
    ch.solid.quad(
      facePt(c0 * r * 0.86, s0 * r * 0.86, 0.07),
      facePt(c1 * r * 0.86, s1 * r * 0.86, 0.07),
      facePt(c1 * r * 1.1, s1 * r * 1.1, 0.07),
      facePt(c0 * r * 1.1, s0 * r * 1.1, 0.07),
      rimCol
    )
    ch.solid.quad(
      facePt(c0 * r * 0.86, s0 * r * 0.86, 0.01),
      facePt(c0 * r * 1.1, s0 * r * 1.1, 0.01),
      facePt(c0 * r * 1.1, s0 * r * 1.1, 0.1),
      facePt(c0 * r * 0.86, s0 * r * 0.86, 0.1),
      PAL.copperDark
    )
    ch.glow.tri(
      centerGlow,
      facePt(c0 * r * 0.84, s0 * r * 0.84, 0.09),
      facePt(c1 * r * 0.84, s1 * r * 0.84, 0.09),
      '#ffffff'
    )
    ch.glow.tri(
      centerGlow,
      facePt(c1 * r * 0.84, s1 * r * 0.84, 0.09),
      facePt(c0 * r * 0.84, s0 * r * 0.84, 0.09),
      '#ffffff'
    )
  }

  drawTiltedCyl(
    ch.solid,
    centerOut,
    facePt(Math.cos(handAng1) * r * 0.72, Math.sin(handAng1) * r * 0.72, 0.15),
    0.06,
    0.03,
    6,
    PAL.basalt
  )
  drawTiltedCyl(
    ch.solid,
    centerOut,
    facePt(Math.cos(handAng2) * r * 0.54, Math.sin(handAng2) * r * 0.54, 0.15),
    0.07,
    0.035,
    6,
    PAL.basalt
  )
  drawTiltedCyl(ch.solid, facePt(0, 0, 0.08), facePt(0, 0, 0.22), 0.14, 0.1, 8, PAL.brass)

  if (addPt) {
    const pt = facePt(0, 0, 0.25)
    ctx.glows.push(pt[0], pt[1], pt[2])
  }
}

/** Оазисная финиковая пальма с изогнутым стволом, гроздьями фиников и раскидистой кроной */
function drawDatePalm(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  h: number,
  leanAng: number,
  mobile: boolean
): void {
  const ch = ctx.chunkAt(x, z)
  const lean = h * 0.14
  const p0: V3 = [x, y - 0.15, z]
  const p1: V3 = [x + Math.cos(leanAng) * lean * 0.35, y + h * 0.48, z + Math.sin(leanAng) * lean * 0.35]
  const p2: V3 = [x + Math.cos(leanAng) * lean, y + h, z + Math.sin(leanAng) * lean]

  drawTiltedCyl(ch.solid, p0, p1, 0.22, 0.16, 6, PAL.timber)
  drawTiltedCyl(ch.solid, p1, p2, 0.16, 0.11, 6, PAL.timberLight)

  // Гроздья фиников под короной листьев
  for (let d = 0; d < 3; d++) {
    const da = leanAng + (d / 3) * Math.PI * 2
    ch.solid.cyl(
      p2[0] + Math.cos(da) * 0.28,
      p2[1] - 0.45,
      p2[2] + Math.sin(da) * 0.28,
      0.16,
      0.38,
      5,
      PAL.spice,
      0.06
    )
  }

  // Веер раскидистых листьев
  const fronds = mobile ? 5 : 7
  const frondLen = Math.max(1.5, h * 0.38)
  for (let i = 0; i < fronds; i++) {
    const a = leanAng + (i / fronds) * Math.PI * 2
    const mid: V3 = [p2[0] + Math.cos(a) * frondLen * 0.55, p2[1] + 0.42, p2[2] + Math.sin(a) * frondLen * 0.55]
    const tip: V3 = [p2[0] + Math.cos(a) * frondLen, p2[1] - 0.36, p2[2] + Math.sin(a) * frondLen]
    const col = i % 2 === 0 ? PAL.palmLeaf : PAL.palmLeafLight
    drawTiltedCyl(ch.solid, p2, mid, 0.11, 0.17, 4, col)
    drawTiltedCyl(ch.solid, mid, tip, 0.17, 0.04, 4, PAL.palmLeafDark)
  }
}

/** Сборка армиллярной сферы на каменном пьедестале */
function drawArmillaryAt(loc: LocalBuilder, ctx: CityCustomCtx, u: number, v: number, deck: number, ts: number): void {
  loc.cyl(u, v, deck, 0.72 * ts, 1.15 * ts, 8, PAL.basaltMid)
  const armC = loc.P(u, v, deck + 2.2 * ts)
  const chArm = ctx.chunkAt(armC[0], armC[2])
  const armR = 0.95 * ts
  for (const [angA, angB] of [
    [0.35, -0.55],
    [1.15, 0.65],
    [-0.9, 1.2],
  ] as const) {
    const p0: V3 = [armC[0] + Math.cos(angA) * armR, armC[1] + Math.sin(angB) * armR, armC[2] + Math.sin(angA) * armR]
    const p1: V3 = [armC[0] - Math.cos(angA) * armR, armC[1] - Math.sin(angB) * armR, armC[2] - Math.sin(angA) * armR]
    drawTiltedCyl(chArm.solid, p0, p1, 0.07 * ts, 0.07 * ts, 6, PAL.brass)
  }
  loc.box(u, v, deck + 2.2 * ts - 0.05, armR * 1.85, 0.1, armR * 1.85, PAL.copperDark, 0.4)
  loc.glowCyl(u, v, deck + 2.0 * ts, 0.26 * ts, 0.42 * ts, 8, true)
}

// ==================== ЭТАЛОННЫЕ МОНУМЕНТЫ КАСЛИФАНА (1..5) ====================

/** 1. Собор Девяти Ламп — мечеть Наллы с аркадным двором, 2 минаретами, золотым куполом и 9 лампами */
function buildNineLampsMosque(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const deck = loc.plinth(L * 0.5, W * 0.5, PAL.ochreDark, PAL.basalt)

  for (let st = 0; st < 3; st++) {
    loc.box(0, W * 0.5 + 0.45 + st * 0.42, deck - 0.55 - st * 0.24, L * 0.34, 0.3, 0.85, PAL.ochreMid)
  }

  const hallW = L * 0.84
  const hallD = W * 0.46
  const hallV = -W * 0.23
  const hallH = 8.4 * ts
  loc.box(0, hallV, deck, hallW, hallH, hallD, PAL.ochre)
  loc.box(0, hallV, deck, hallW + 0.3, 1.5 * ts, hallD + 0.3, PAL.basaltMid)
  loc.box(0, hallV, deck + hallH * 0.62, hallW + 0.2, 0.42, hallD + 0.2, PAL.basalt)
  loc.box(0, hallV, deck + hallH, hallW + 0.4, 0.55, hallD + 0.4, PAL.ochreDark)

  const winN = ctx.mobile ? 4 : 6
  for (let i = 0; i < winN; i++) {
    const wu = -hallW * 0.38 + (i / Math.max(1, winN - 1)) * hallW * 0.76
    loc.glow(wu, hallV - hallD * 0.5 - 0.05, deck + hallH * 0.36, 0.75 * ts, 2.3 * ts, 0.12)
  }
  for (const sd of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      loc.glow(sd * (hallW * 0.5 + 0.05), hallV + i * hallD * 0.26, deck + hallH * 0.36, 0.12, 2.1 * ts, 0.72 * ts)
    }
  }

  const drumR = Math.min(hallW * 0.22, hallD * 0.42)
  const drumH = 2.6 * ts
  loc.cyl(0, hallV, deck + hallH + 0.55, drumR * 1.12, 0.45, 12, PAL.basaltMid)
  loc.cyl(0, hallV, deck + hallH + 1.0, drumR, drumH, 12, PAL.ochreMid)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2
    loc.glow(Math.cos(a) * (drumR * 0.98), hallV + Math.sin(a) * (drumR * 0.98), deck + hallH + 1.4, 0.12, 1.3 * ts, 0.42 * ts, a)
  }
  const mainDomeTop = drawEasternDome(
    ctx,
    loc.X(0, hallV),
    m.y + deck + hallH + 1.0 + drumH,
    loc.Z(0, hallV),
    drumR * 1.04,
    1.16,
    PAL.copper,
    PAL.copperLight,
    true
  )

  for (const sd of [-1, 1]) {
    const su = sd * hallW * 0.31
    loc.cyl(su, hallV, deck + hallH + 0.55, drumR * 0.54, 1.0 * ts, 10, PAL.basaltMid)
    drawEasternDome(ctx, loc.X(su, hallV), m.y + deck + hallH + 0.55 + 1.0 * ts, loc.Z(su, hallV), drumR * 0.52, 1.05, PAL.copperDark, PAL.copper, true)
  }

  const iwanV = hallV + hallD * 0.5 + 0.75
  const iwanW = L * 0.24
  const iwanH = hallH + 1.9 * ts
  const pierW = iwanW * 0.18
  for (const sd of [-1, 1]) {
    loc.box(sd * (iwanW * 0.5 - pierW * 0.5), iwanV, deck, pierW, iwanH, 1.9, PAL.ochre)
  }
  loc.box(0, iwanV, deck + iwanH * 0.74, iwanW, iwanH * 0.26, 1.9, PAL.ochreMid)
  loc.box(0, iwanV, deck + iwanH, iwanW + 0.45, 0.45, 2.1, PAL.basalt)
  loc.box(0, hallV + hallD * 0.5 + 0.08, deck, iwanW * 0.54, iwanH * 0.58, 0.16, PAL.archDark)
  loc.glow(0, hallV + hallD * 0.5 + 0.18, deck + 1.1, iwanW * 0.24, iwanH * 0.36, 0.08)

  const courtD = W * 0.46
  const courtV = W * 0.24
  const galW = 2.6 * ts
  const galH = 5.2 * ts
  loc.box(0, courtV, deck + 0.02, L * 0.72, 0.1, courtD * 0.82, PAL.sandLight)
  const poolR = Math.min(L, W) * 0.11
  loc.cyl(0, courtV, deck + 0.08, poolR + 0.4, 0.58, 8, PAL.basaltMid)
  loc.cyl(0, courtV, deck + 0.64, poolR, 0.06, 8, PAL.water)
  loc.cyl(0, courtV, deck + 0.12, 0.24 * ts, 1.05 * ts, 8, PAL.copper)

  const nSideCols = ctx.mobile ? 4 : 5
  for (const sd of [-1, 1]) {
    const au = sd * (hallW * 0.5 - galW * 0.5)
    loc.box(au, courtV, deck, 0.65, galH, courtD, PAL.ochreMid)
    loc.box(au - sd * (galW * 0.42), courtV, deck + galH, galW, 0.42, courtD, PAL.ochreDark)
    loc.box(au - sd * (galW * 0.42), courtV, deck + galH + 0.42, galW + 0.2, 0.28, courtD + 0.2, PAL.basaltMid)
    for (let k = 0; k < nSideCols; k++) {
      const cv = courtV - courtD * 0.42 + (k / (nSideCols - 1)) * courtD * 0.84
      loc.cyl(au - sd * (galW * 0.78), cv, deck, 0.26 * ts, galH, 8, PAL.ochre)
    }
  }

  const frontV = W * 0.5 - 1.1
  const gateW = L * 0.18
  const sideWingL = (hallW - gateW) * 0.5 - 0.4
  for (const sd of [-1, 1]) {
    loc.box(sd * (gateW * 0.5 + sideWingL * 0.5), frontV, deck, sideWingL, galH, 1.8, PAL.ochre)
    loc.box(sd * (gateW * 0.5 + sideWingL * 0.5), frontV, deck + galH, sideWingL + 0.2, 0.35, 2.0, PAL.basaltMid)
    loc.box(sd * (gateW * 0.46), frontV + 0.25, deck, 1.15, galH * 1.25, 2.2, PAL.basaltMid)
  }
  loc.box(0, frontV + 0.25, deck + galH * 0.78, gateW + 1.2, galH * 0.48, 2.2, PAL.ochre)
  loc.box(0, frontV + 0.25, deck + galH * 1.28, gateW + 1.8, 0.45, 2.5, PAL.copperDark)

  const minH = 22 * ts
  const minR = 1.45 * ts
  let maxTop = mainDomeTop
  for (const sd of [-1, 1]) {
    const topDy = drawMinaretAt(ctx, m, loc, sd * (hallW * 0.41), hallV + hallD * 0.44, deck, minR, minH)
    if (m.y + topDy > maxTop) maxTop = m.y + topDy
  }

  const lampPts: readonly [number, number, number][] = [
    [-iwanW * 0.26, iwanV + 0.45, deck + iwanH * 0.72],
    [0, iwanV + 0.45, deck + iwanH * 0.72],
    [iwanW * 0.26, iwanV + 0.45, deck + iwanH * 0.72],
    [-gateW * 0.24, frontV + 0.3, deck + galH * 0.76],
    [gateW * 0.24, frontV + 0.3, deck + galH * 0.76],
    [-(hallW * 0.5 - galW * 0.75), courtV - courtD * 0.2, deck + galH * 0.92],
    [-(hallW * 0.5 - galW * 0.75), courtV + courtD * 0.2, deck + galH * 0.92],
    [hallW * 0.5 - galW * 0.75, courtV - courtD * 0.2, deck + galH * 0.92],
    [hallW * 0.5 - galW * 0.75, courtV + courtD * 0.2, deck + galH * 0.92],
  ]
  for (const [lu, lv, ldy] of lampPts) {
    drawCopperLamp(ctx, loc.X(lu, lv), m.y + ldy, loc.Z(lu, lv), Math.max(0.85, ts * 1.15), true, true)
  }

  return Math.max(maxTop, m.y + deck + galH + 2) + 1.0
}

/** 2. Палата Большого Дивана — двухъярусный дворец шейха с айваном, машрабией, бадгирами и шатрами */
function buildGreatDivanPalace(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const deck = loc.plinth(L * 0.5, W * 0.5, PAL.basaltLight, PAL.basalt)

  const h1 = 4.6 * ts
  const h2 = 4.2 * ts
  const mainW = L * 0.9
  const mainD = W * 0.68
  const bodyV = -W * 0.08

  loc.box(0, bodyV - 0.6, deck, mainW, h1, mainD * 0.78, PAL.basaltMid)
  loc.box(0, bodyV + mainD * 0.14, deck, mainW * 0.96, h1 * 0.82, mainD * 0.44, PAL.archDark)
  const colN = ctx.mobile ? 7 : 9
  const colV = bodyV + mainD * 0.46
  for (let i = 0; i < colN; i++) {
    const cu = -mainW * 0.44 + (i / (colN - 1)) * mainW * 0.88
    loc.cyl(cu, colV, deck, 0.3 * ts, h1, 8, PAL.ochre)
    loc.box(cu, colV, deck + h1 - 0.35, 0.75 * ts, 0.35, 0.75 * ts, PAL.ochreDark)
  }
  loc.box(0, colV + 1.4, deck - 0.35, L * 0.28, 0.45, 2.2, PAL.ochreMid)
  loc.box(0, colV + 0.4, deck + h1, mainW, 0.45, mainD * 0.98, PAL.ochreDark)

  const upY = deck + h1 + 0.45
  const upW = mainW * 0.76
  const upD = mainD * 0.68
  const upV = bodyV - 0.7
  loc.box(0, upV, upY, upW, h2, upD, PAL.ochre)
  loc.box(0, upV, upY + h2, upW + 0.4, 0.45, upD + 0.4, PAL.terracottaDark)
  loc.box(0, colV + 0.15, upY, mainW * 0.94, 0.95, 0.22, PAL.timber)

  const mashN = ctx.mobile ? 5 : 7
  for (let i = 0; i < mashN; i++) {
    const mu = -upW * 0.38 + (i / (mashN - 1)) * upW * 0.76
    loc.glow(mu, upV + upD * 0.5 + 0.05, upY + 1.1, 1.15 * ts, 1.9 * ts, 0.1, 0, i === 0 || i === mashN - 1)
    for (const dx of [-0.32, 0, 0.32]) {
      loc.box(mu + dx * ts, upV + upD * 0.5 + 0.12, upY + 1.05, 0.09, 2.0 * ts, 0.08, PAL.timber)
    }
    loc.glow(mu, upV - upD * 0.5 - 0.05, upY + 1.1, 0.95 * ts, 1.65 * ts, 0.1)
  }
  for (let i = -2; i <= 2; i++) {
    loc.glow(i * mainW * 0.16, bodyV + mainD * 0.35, deck + 1.4, 0.95 * ts, 1.9 * ts, 0.12, 0, i === 0)
  }

  const roofTop = upY + h2 + 0.45
  const cupR = Math.min(upW, upD) * 0.2
  loc.cyl(0, upV, roofTop, cupR * 1.1, 1.1 * ts, 8, PAL.basaltMid)
  const domeTop = drawEasternDome(ctx, loc.X(0, upV), m.y + roofTop + 1.1 * ts, loc.Z(0, upV), cupR, 1.0, PAL.copper, PAL.copperLight, true)

  const badH = 3.6 * ts
  for (const sd of [-1, 1]) {
    drawBadgirAt(ctx, loc.X(sd * upW * 0.34, upV - upD * 0.22), m.y + roofTop, loc.Z(sd * upW * 0.34, upV - upD * 0.22), 2.1 * ts, 1.8 * ts, badH, m.rot)
  }

  for (const sd of [-1, 1]) {
    drawCanopy(
      ctx,
      loc.X(sd * L * 0.3, W * 0.34),
      m.y + deck,
      loc.Z(sd * L * 0.3, W * 0.34),
      L * 0.22,
      W * 0.18,
      2.8 * ts,
      m.rot,
      PAL.divanGold,
      PAL.terracotta
    )
    drawCanopy(
      ctx,
      loc.X(sd * upW * 0.26, upV + upD * 0.5 + 1.5 * ts),
      m.y + upY,
      loc.Z(sd * upW * 0.26, upV + upD * 0.5 + 1.5 * ts),
      4.4 * ts,
      2.2 * ts,
      2.5 * ts,
      m.rot,
      PAL.terracotta,
      PAL.divanGold
    )
    drawStandard(loc, sd * mainW * 0.47, colV + 0.4, upY, 4.2 * ts, PAL.divanGold, PAL.terracotta)
  }

  return Math.max(domeTop, m.y + roofTop + badH + 1.0)
}

/** 3. Обсерватория и академия Аль-Марсад — башня с 3 ярусами часов, куполом, трубой и двором лекарей */
function buildAlMarsadObservatory(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const deck = loc.plinth(L * 0.5, W * 0.5, PAL.copperDark, PAL.basalt)

  const wingH = 4.8 * ts
  const schU = -L * 0.18
  const schL = L * 0.54
  const schW = W * 0.84
  loc.box(schU - schL * 0.34, 0, deck, schL * 0.32, wingH, schW, PAL.ochre)
  loc.box(schU, -schW * 0.34, deck, schL, wingH, schW * 0.32, PAL.ochreMid)
  loc.box(schU, schW * 0.34, deck, schL * 0.72, wingH * 0.82, schW * 0.24, PAL.basaltMid)
  loc.box(schU - schL * 0.34, 0, deck + wingH, schL * 0.34, 0.38, schW + 0.3, PAL.terracottaDark)
  loc.box(schU, -schW * 0.34, deck + wingH, schL + 0.3, 0.38, schW * 0.34, PAL.terracottaDark)

  const poolU = schU + 0.04 * L
  const poolV = -0.02 * W
  loc.cyl(poolU, poolV, deck + 0.04, 1.65 * ts, 0.52, 8, PAL.basaltLight)
  loc.cyl(poolU, poolV, deck + 0.54, 1.3 * ts, 0.06, 8, PAL.waterLight)
  for (let k = -1; k <= 1; k++) {
    loc.glow(schU + k * schL * 0.24, -schW * 0.18 + 0.04, deck + 1.8 * ts, 0.8 * ts, 1.5 * ts, 0.1, 0, k === 0)
    loc.glow(schU - schL * 0.18 + 0.04, k * schW * 0.22, deck + 1.8 * ts, 0.1, 1.5 * ts, 0.8 * ts)
  }

  const twU = L * 0.26
  const twV = -W * 0.06
  const t1S = Math.min(L * 0.38, W * 0.52)
  const t1H = 6.2 * ts
  const t2S = t1S * 0.8
  const t2H = 5.4 * ts
  const t3S = t1S * 0.62
  const t3H = 4.8 * ts

  const tiers: readonly { s: number; h: number; col: string; y0: number }[] = [
    { s: t1S, h: t1H, col: PAL.basaltMid, y0: deck },
    { s: t2S, h: t2H, col: PAL.ochreMid, y0: deck + t1H + 0.38 },
    { s: t3S, h: t3H, col: PAL.basalt, y0: deck + t1H + t2H + 0.76 },
  ]

  for (let i = 0; i < tiers.length; i++) {
    const tr = tiers[i]
    loc.box(twU, twV, tr.y0, tr.s, tr.h, tr.s, tr.col)
    loc.box(twU, twV, tr.y0 + tr.h, tr.s + 0.45, 0.38, tr.s + 0.45, PAL.copperDark)
    if (i === 0) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          loc.box(twU + sx * tr.s * 0.48, twV + sz * tr.s * 0.48, tr.y0, 0.9 * ts, tr.h * 0.92, 0.9 * ts, PAL.ochreDark)
        }
      }
    }
    const dialR = tr.s * 0.27
    const dialY = tr.y0 + tr.h * 0.52
    const phase = i * 0.75
    drawClockDial(loc, ctx, twU, twV + tr.s * 0.5 + 0.02, dialY, 'v+', dialR, 0.55 + phase, 2.35 - phase * 0.5, true)
    drawClockDial(loc, ctx, twU + tr.s * 0.5 + 0.02, twV, dialY, 'u+', dialR * 0.92, 0.8 + phase, 2.7, i === 2)
    drawClockDial(loc, ctx, twU - tr.s * 0.5 - 0.02, twV, dialY, 'u-', dialR * 0.92, 0.4 + phase, 2.1, false)
  }

  const roofY = deck + t1H + t2H + t3H + 1.14
  const domeR = t3S * 0.44
  loc.cyl(twU, twV, roofY, domeR * 1.15, 0.7 * ts, 10, PAL.ochreDark)
  const domeTop = drawEasternDome(ctx, loc.X(twU, twV), m.y + roofY + 0.7 * ts, loc.Z(twU, twV), domeR, 1.05, PAL.copper, PAL.brass, true)

  const scopeA = loc.P(twU, twV + domeR * 0.15, roofY + 1.3 * ts)
  const scopeB = loc.P(twU, twV + domeR + 3.1 * ts, roofY + 3.9 * ts)
  const chScope = ctx.chunkAt(scopeA[0], scopeA[2])
  loc.box(twU, twV + domeR * 0.65, roofY + 0.7 * ts, 0.9 * ts, domeR * 0.85, 0.9 * ts, PAL.archDark)
  drawTiltedCyl(chScope.solid, scopeA, scopeB, 0.18 * ts, 0.34 * ts, 8, PAL.brass)
  drawTiltedCyl(chScope.solid, scopeB, loc.P(twU, twV + domeR + 3.4 * ts, roofY + 4.12 * ts), 0.38 * ts, 0.38 * ts, 8, PAL.copperLight)

  drawArmillaryAt(loc, ctx, twU, W * 0.34, deck, ts * 1.15)
  return Math.max(domeTop + 1.2, m.y + roofY + 4.2 * ts)
}

/** 4. Казармы гулямской гвардии — базальтовые бастионы, погреб циньского пороха, жаровни и плац */
function buildGhulamBarracks(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const deck = loc.plinth(L * 0.5, W * 0.5, PAL.basaltLight, PAL.basalt)

  const wallH = 5.4 * ts
  for (const sd of [-1, 1]) {
    loc.box(sd * (L * 0.48), 0, deck, 1.6, wallH, W * 0.96, PAL.basaltMid)
  }
  loc.box(0, -W * 0.48, deck, L * 0.96, wallH, 1.6, PAL.basaltMid)
  const gateGap = L * 0.18
  const fSeg = (L * 0.96 - gateGap) * 0.5
  for (const sd of [-1, 1]) {
    loc.box(sd * (gateGap * 0.5 + fSeg * 0.5), W * 0.48, deck, fSeg, wallH, 1.6, PAL.basaltMid)
    loc.cyl(sd * (gateGap * 0.5 + 1.1), W * 0.48, deck, 1.45 * ts, wallH + 1.4 * ts, 8, PAL.basalt)
  }
  loc.box(0, W * 0.48, deck + wallH * 0.68, gateGap + 1.8, wallH * 0.45, 2.0, PAL.basalt)

  // В плотном квартале участок бывает всего 16×11 м: башня не выходит за отступ 1,5 м вокруг монумента
  const corner = 0.46
  const inset = (0.5 - corner) * Math.min(L, W)
  const bRad = Math.min(3.1 * ts, inset + 1.5)
  const bH = wallH + 2.2 * ts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bu = sx * (L * corner)
      const bv = sz * (W * corner)
      loc.cyl(bu, bv, deck, bRad, bH, 8, PAL.basalt)
      loc.cyl(bu, bv, deck + bH, bRad * 1.08, 0.45, 8, PAL.ochreDark)
      if (sz > 0) drawStandard(loc, bu, bv, deck + bH + 0.45, 3.8 * ts, PAL.divanGold, PAL.basalt)
    }
  }

  const barU = -L * 0.22
  const barL = L * 0.38
  const barW = W * 0.68
  const barH = 6.0 * ts
  loc.box(barU, -W * 0.04, deck, barL, barH, barW, PAL.ochreDark)
  loc.box(barU, -W * 0.04, deck + barH, barL + 0.4, 0.42, barW + 0.4, PAL.basalt)
  for (let k = -2; k <= 2; k++) {
    loc.glow(barU + barL * 0.5 + 0.05, -W * 0.04 + k * barW * 0.18, deck + 2.1 * ts, 0.1, 1.3 * ts, 0.65 * ts)
  }

  const magU = L * 0.24
  const magV = -W * 0.2
  const magL = L * 0.28
  const magW = W * 0.34
  const magH = 3.1 * ts
  loc.box(magU, magV, deck, magL, magH, magW, PAL.basalt)
  loc.box(magU, magV, deck + magH, magL + 0.4, 0.5, magW + 0.4, PAL.terracottaDark)
  loc.box(magU + magL * 0.58, magV, deck, 2.2 * ts, magH * 0.72, magW * 1.05, PAL.earth)
  loc.box(magU, magV - magW * 0.58, deck, magL * 1.05, magH * 0.72, 2.2 * ts, PAL.earthDark)
  for (let b = 0; b < 5; b++) {
    const bu = magU - magL * 0.28 + (b % 3) * 1.15 * ts
    const bv = magV + magW * 0.5 + 0.9 * ts + Math.floor(b / 3) * 0.95 * ts
    loc.cyl(bu, bv, deck, 0.38 * ts, 0.9 * ts, 8, PAL.timberLight)
    loc.cyl(bu, bv, deck + 0.38 * ts, 0.4 * ts, 0.16 * ts, 8, PAL.crimson)
  }

  const brazU = L * 0.24
  const brazV = W * 0.18
  drawCanopy(ctx, loc.X(brazU, brazV), m.y + deck, loc.Z(brazU, brazV), 6.0 * ts, 4.2 * ts, 3.0 * ts, m.rot, PAL.terracottaDark, PAL.earth)
  for (const sd of [-1.4, 1.4]) {
    const fx = loc.X(brazU + sd * ts, brazV)
    const fz = loc.Z(brazU + sd * ts, brazV)
    const ch = ctx.chunkAt(fx, fz)
    ch.solid.cyl(fx, m.y + deck, fz, 0.45 * ts, 0.75 * ts, 8, PAL.iron)
    ch.glow.cyl(fx, m.y + deck + 0.75 * ts, fz, 0.32 * ts, 0.35 * ts, 6, '#ffffff')
    ctx.glows.push(fx, m.y + deck + 0.95 * ts, fz)
    ctx.smokeSrc.push([fx, m.y + deck + 1.2 * ts, fz])
  }

  for (let t = -1; t <= 1; t++) {
    const tu = L * 0.04 + t * 2.1 * ts
    const tv = W * 0.22
    loc.cyl(tu, tv, deck, 0.12, 1.55 * ts, 6, PAL.timber)
    loc.box(tu, tv + 0.1, deck + 0.95 * ts, 0.92 * ts, 0.92 * ts, 0.14, PAL.sandLight)
    loc.box(tu, tv + 0.16, deck + 1.16 * ts, 0.44 * ts, 0.44 * ts, 0.08, PAL.crimson)
  }

  return m.y + deck + bH + 4.0 * ts
}

/** 5. Караванный двор ущелья — П-образный караван-сарай с перголами, коврами, бассейном и бочками */
function buildCaravanseraiYard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const deck = loc.plinth(L * 0.5, W * 0.5, PAL.ochreDark, PAL.earthDark)

  const wingW = L * 0.22
  const rearD = W * 0.3
  const wallH = Math.max(2.4, 3.8 * ts)
  for (const sd of [-1, 1]) {
    const wu = sd * (L * 0.5 - wingW * 0.5)
    loc.box(wu, 0, deck, wingW, wallH, W * 0.96, PAL.ochreMid)
    loc.box(wu, 0, deck + wallH, wingW + 0.2, 0.28, W * 0.98, PAL.terracotta)
    const pergU = wu - sd * (wingW * 0.5 + 1.0 * ts)
    for (let r = -2; r <= 2; r++) {
      loc.box(pergU, r * (W * 0.17), deck + wallH * 0.68, 2.0 * ts, 0.12, 0.15, PAL.timber)
    }
    loc.cyl(pergU - sd * 0.7 * ts, -W * 0.3, deck, 0.12, wallH * 0.68, 6, PAL.timberDark)
    loc.cyl(pergU - sd * 0.7 * ts, W * 0.3, deck, 0.12, wallH * 0.68, 6, PAL.timberDark)
  }
  loc.box(0, -W * 0.5 + rearD * 0.5, deck, L - wingW * 1.9, wallH + 0.4, rearD, PAL.ochre)
  loc.box(0, -W * 0.5 + rearD * 0.5, deck + wallH + 0.4, L - wingW * 1.9 + 0.2, 0.28, rearD + 0.2, PAL.terracottaDark)

  loc.box(0, 0.2, deck, L * 0.28, 0.55, W * 0.28, PAL.basaltMid)
  loc.box(0, 0.2, deck + 0.52, L * 0.23, 0.08, W * 0.22, PAL.water)

  for (const sd of [-1, 1]) {
    loc.cyl(sd * (L * 0.26), W * 0.42, deck, 0.3 * ts, 0.76 * ts, 8, PAL.copper)
    loc.cyl(sd * (L * 0.32), W * 0.36, deck, 0.3 * ts, 0.76 * ts, 8, PAL.copperDark)
  }
  const rugCols = [PAL.crimson, PAL.indigo, PAL.copper] as const
  for (let i = 0; i < 3; i++) {
    const rv = -W * 0.18 + i * W * 0.22
    loc.box(-L * 0.22, rv, deck + 0.04, 1.4 * ts, 0.08, 1.0 * ts, rugCols[i])
    loc.box(L * 0.22, rv, deck + 0.04, 0.85 * ts, 0.55 * ts, 0.75 * ts, i === 1 ? PAL.salt : PAL.spice, i * 0.25)
  }

  const fx = loc.X(0, W * 0.28)
  const fz = loc.Z(0, W * 0.28)
  ctx.chunkAt(fx, fz).solid.cyl(fx, m.y + deck, fz, 0.5 * ts, 0.26, 8, PAL.basalt)
  ctx.chunkAt(fx, fz).glow.cyl(fx, m.y + deck + 0.26, fz, 0.3 * ts, 0.3, 6, '#ffffff')
  ctx.glows.push(fx, m.y + deck + 0.5, fz)
  ctx.smokeSrc.push([fx, m.y + deck + 0.75, fz])
  for (const sd of [-1, 1]) {
    drawCopperLamp(ctx, loc.X(sd * (L * 0.48), W * 0.52), m.y + deck + wallH * 0.68, loc.Z(sd * (L * 0.48), W * 0.52), 0.85, false, true)
  }

  return m.y + deck + wallH + 1.2
}

// ==================== НОВЫЕ РЕГИОНАЛЬНЫЕ АРХЕТИПЫ ДЖАКИ ====================

/** 6. Башня вторых латунных часов Джаки (Дахабид) — часовая башня-обсерватория в красно-охристом камне */
function buildDahabidClockTower(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const deck = loc.plinth(L * 0.5, W * 0.5, PAL.terracotta, PAL.basalt)

  // Низкие боковые крылья звездочётов и хронометристов (-u и +u)
  const wingH = 3.8 * ts
  for (const sd of [-1, 1]) {
    loc.box(sd * L * 0.34, -W * 0.08, deck, L * 0.26, wingH, W * 0.74, PAL.ochre)
    loc.box(sd * L * 0.34, -W * 0.08, deck + wingH, L * 0.27, 0.32, W * 0.76, PAL.terracottaDark)
    loc.glow(sd * L * 0.34, W * 0.29 + 0.04, deck + 1.6 * ts, 1.1 * ts, 1.5 * ts, 0.1)
  }

  // Центральная двухъярусная башня вторых латунных часов
  const coreS = Math.min(L * 0.38, W * 0.66)
  const h1 = 6.8 * ts
  const h2 = 5.6 * ts
  loc.box(0, -W * 0.04, deck, coreS, h1, coreS, PAL.terracotta)
  loc.box(0, -W * 0.04, deck + h1, coreS + 0.4, 0.35, coreS + 0.4, PAL.basaltMid)

  const s2 = coreS * 0.8
  const y2 = deck + h1 + 0.35
  loc.box(0, -W * 0.04, y2, s2, h2, s2, PAL.ochreMid)
  loc.box(0, -W * 0.04, y2 + h2, s2 + 0.36, 0.34, s2 + 0.36, PAL.copperDark)

  // Латунные циферблаты на двух ярусах (косые стрелки, без крестов)
  drawClockDial(loc, ctx, 0, -W * 0.04 + coreS * 0.5 + 0.02, deck + h1 * 0.56, 'v+', coreS * 0.28, 0.55, 2.25, true)
  drawClockDial(loc, ctx, 0, -W * 0.04 + s2 * 0.5 + 0.02, y2 + h2 * 0.52, 'v+', s2 * 0.3, 0.9, 2.7, true)
  drawClockDial(loc, ctx, s2 * 0.5 + 0.02, -W * 0.04, y2 + h2 * 0.52, 'u+', s2 * 0.27, 0.4, 2.1, false)
  drawClockDial(loc, ctx, -s2 * 0.5 - 0.02, -W * 0.04, y2 + h2 * 0.52, 'u-', s2 * 0.27, 1.1, 2.9, false)

  // Медный купол и латунная визирная труба наверху
  const topBase = y2 + h2 + 0.34
  const domeR = s2 * 0.44
  loc.cyl(0, -W * 0.04, topBase, domeR * 1.12, 0.55 * ts, 10, PAL.basaltMid)
  const domeTop = drawEasternDome(
    ctx,
    loc.X(0, -W * 0.04),
    m.y + topBase + 0.55 * ts,
    loc.Z(0, -W * 0.04),
    domeR,
    1.1,
    PAL.brass,
    PAL.copper,
    true
  )
  drawArmillaryAt(loc, ctx, 0, W * 0.36, deck, ts * 0.95)
  return domeTop
}

/** 7. Пороховой погреб Дзань Цинь (Харсарум) и соляные/парусные склады */
function buildWarehouseOrArsenal(ctx: CityCustomCtx, m: CustomMonInfo, mode: 'powder' | 'salt' | 'sails'): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const deck = loc.plinth(L * 0.5, W * 0.5, PAL.basaltLight, PAL.basalt)

  if (mode === 'powder') {
    // Заглублённый базальтовый погреб Дзань Цинь с земляными отвалами и маячной башенкой на мысу
    const vaultL = L * 0.62
    const vaultW = W * 0.68
    const vaultH = 3.2 * ts
    loc.box(L * 0.1, -W * 0.08, deck, vaultL, vaultH, vaultW, PAL.basalt)
    loc.box(L * 0.1, -W * 0.08, deck + vaultH, vaultL + 0.4, 0.45, vaultW + 0.4, PAL.terracottaDark)
    // Земляные защитные насыпи с тыла и сбоку
    loc.box(L * 0.1, -W * 0.08 - vaultW * 0.58, deck, vaultL * 1.04, vaultH * 0.72, 1.3 * ts, PAL.earthDark)
    loc.box(L * 0.1 + vaultL * 0.56, -W * 0.08, deck, 1.4 * ts, vaultH * 0.72, vaultW * 1.02, PAL.earth)
    // Бронзовая дверь входа и алые бочки циньского пороха с селитрой
    loc.box(L * 0.1, -W * 0.08 + vaultW * 0.5 + 0.08, deck, 1.9 * ts, 2.2 * ts, 0.18, PAL.iron)
    for (let b = 0; b < 5; b++) {
      const bu = L * 0.1 - vaultL * 0.34 + b * 1.15 * ts
      const bv = W * 0.34
      loc.cyl(bu, bv, deck, 0.34 * ts, 0.82 * ts, 8, PAL.timberLight)
      loc.cyl(bu, bv, deck + 0.32 * ts, 0.36 * ts, 0.14 * ts, 8, PAL.crimson)
    }
    // Башенка сигнального огня на западном краю (-u)
    const tu = -L * 0.35
    const th = 7.4 * ts
    loc.cyl(tu, 0, deck, 1.8 * ts, th, 8, PAL.basaltMid, 1.45 * ts)
    loc.cyl(tu, 0, deck + th, 1.7 * ts, 0.35, 8, PAL.copperDark)
    const fx = loc.X(tu, 0)
    const fz = loc.Z(tu, 0)
    const ch = ctx.chunkAt(fx, fz)
    ch.glow.cyl(fx, m.y + deck + th + 0.35, fz, 0.65 * ts, 0.55 * ts, 8, '#ffffff')
    ctx.glows.push(fx, m.y + deck + th + 0.65 * ts, fz)
    ctx.smokeSrc.push([fx, m.y + deck + th + 1.0 * ts, fz])
    return m.y + deck + th + 1.6
  }

  // Соляные амбары (Дахабид) и склады парусов/смолы (Мазджараш)
  const bodyL = L * 0.86
  const bodyW = W * 0.64
  const bodyH = 4.6 * ts
  const wallCol = mode === 'salt' ? PAL.terracotta : PAL.ochreMid
  const trimCol = mode === 'salt' ? PAL.ochre : PAL.basaltMid
  loc.box(0, -W * 0.1, deck, bodyL, bodyH, bodyW, wallCol)
  loc.box(0, -W * 0.1, deck + bodyH, bodyL + 0.4, 0.42, bodyW + 0.4, trimCol)
  // Невысокие купола-своды над секциями склада
  for (const su of [-bodyL * 0.28, 0, bodyL * 0.28]) {
    drawEasternDome(ctx, loc.X(su, -W * 0.1), m.y + deck + bodyH + 0.42, loc.Z(su, -W * 0.1), bodyW * 0.36, 0.58, PAL.ochreDark, PAL.earth, false)
  }
  const nDoors = 3
  for (let i = 0; i < nDoors; i++) {
    const du = -bodyL * 0.32 + (i / (nDoors - 1)) * bodyL * 0.64
    loc.box(du, -W * 0.1 + bodyW * 0.5 + 0.05, deck, 2.0 * ts, 2.8 * ts, 0.14, PAL.archDark)
    if (mode === 'salt') {
      // Пирамидки и плиты белой соли у дверей
      loc.box(du + 0.6 * ts, W * 0.32, deck, 1.3 * ts, 0.68 * ts, 1.1 * ts, PAL.salt)
      loc.box(du + 0.6 * ts, W * 0.32, deck + 0.68 * ts, 0.85 * ts, 0.42 * ts, 0.72 * ts, PAL.salt)
    } else {
      // Рулоны парусины и бочки корабельной смолы
      loc.cyl(du - 0.5 * ts, W * 0.32, deck, 0.35 * ts, 0.85 * ts, 8, PAL.basalt)
      loc.box(du + 0.7 * ts, W * 0.32, deck, 1.5 * ts, 0.55 * ts, 0.65 * ts, PAL.sandLight, 0.2)
    }
  }
  drawCopperLamp(ctx, loc.X(-bodyL * 0.42, W * 0.35), m.y + deck + 1.8 * ts, loc.Z(-bodyL * 0.42, W * 0.35), 0.9, false, true)
  return m.y + deck + bodyH + bodyW * 0.36 * 0.58 + 1.0
}

/** 8. Верфь восточных парусников дау (Эль-Бира) */
function buildDhowShipyard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const deck = loc.plinth(L * 0.5, W * 0.5, PAL.timber, PAL.basalt)

  // Стапельные балки и кедровый навес
  const shedH = 5.4 * ts
  for (let i = -2; i <= 2; i++) {
    const su = i * (L * 0.2)
    for (const sd of [-1, 1]) {
      loc.box(su, sd * W * 0.38, deck, 0.28, shedH, 0.28, PAL.timberDark)
    }
    loc.box(su, 0, deck + shedH, 0.24, 0.24, W * 0.84, PAL.timber)
  }
  loc.box(0, 0, deck + shedH + 0.22, L * 0.92, 0.14, W * 0.86, PAL.sandLight)

  // Корпус восточного дау на стапеле (изогнутый нос и приподнятая корма)
  const hullL = L * 0.62
  const hullW = W * 0.34
  loc.box(0, 0, deck + 0.4, hullL, 1.45 * ts, hullW, PAL.timberLight)
  loc.box(-hullL * 0.36, 0, deck + 1.65 * ts, hullL * 0.28, 1.15 * ts, hullW * 0.92, PAL.timber)
  const ch = ctx.chunkAt(m.x, m.z)
  // Длинный острый бушприт-нос дау и косая латинская рея
  drawTiltedCyl(ch.solid, loc.P(hullL * 0.42, 0, deck + 1.4 * ts), loc.P(L * 0.46, 0, deck + 2.6 * ts), 0.28 * ts, 0.08 * ts, 6, PAL.timber)
  loc.cyl(0, 0, deck + 1.5 * ts, 0.2 * ts, 5.8 * ts, 6, PAL.timberDark)
  drawTiltedCyl(
    ch.solid,
    loc.P(-L * 0.26, 0, deck + 3.6 * ts),
    loc.P(L * 0.32, 0, deck + 6.4 * ts),
    0.11 * ts,
    0.09 * ts,
    6,
    PAL.timberLight
  )

  // Смоляной котёл и штабеля кедровых досок
  loc.box(-L * 0.34, W * 0.34, deck, 2.2 * ts, 0.55 * ts, 1.2 * ts, PAL.timberLight)
  const tx = loc.X(L * 0.34, W * 0.34)
  const tz = loc.Z(L * 0.34, W * 0.34)
  ctx.chunkAt(tx, tz).solid.cyl(tx, m.y + deck, tz, 0.48 * ts, 0.62 * ts, 8, PAL.iron)
  ctx.chunkAt(tx, tz).glow.cyl(tx, m.y + deck + 0.55 * ts, tz, 0.32 * ts, 0.2, 6, '#ffffff')
  ctx.smokeSrc.push([tx, m.y + deck + 0.8 * ts, tz])

  return m.y + deck + 7.2 * ts
}

/** 9. Таможенная палата соли и ладана (Эль-Бира) и Палата купцов (Харсарум) */
function buildEasternHall(ctx: CityCustomCtx, m: CustomMonInfo, isCustoms: boolean): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const deck = loc.plinth(L * 0.5, W * 0.5, PAL.ochreDark, PAL.basaltMid)

  const h1 = 4.8 * ts
  const bodyL = L * 0.86
  const bodyW = W * 0.62
  const bodyV = -W * 0.1
  loc.box(0, bodyV, deck, bodyL, h1, bodyW, PAL.ochre)
  loc.box(0, bodyV, deck + h1, bodyL + 0.35, 0.38, bodyW + 0.35, PAL.terracottaDark)

  // Аркада-портик на переднем фасаде (+v)
  const colV = bodyV + bodyW * 0.5 + 1.0 * ts
  const colN = 5
  for (let i = 0; i < colN; i++) {
    const cu = -bodyL * 0.38 + (i / (colN - 1)) * bodyL * 0.76
    loc.cyl(cu, colV, deck, 0.22 * ts, h1 * 0.84, 8, PAL.sandLight)
  }
  loc.box(0, colV - 0.4 * ts, deck + h1 * 0.84, bodyL * 0.88, 0.26, 1.6 * ts, PAL.ochreDark)

  for (let i = -2; i <= 2; i++) {
    loc.glow(i * bodyL * 0.17, bodyV + bodyW * 0.5 + 0.04, deck + h1 * 0.44, 0.7 * ts, 1.5 * ts, 0.1, 0, i === 0)
  }

  // Купол над счётным залом
  const domeR = Math.min(bodyL, bodyW) * 0.24
  loc.cyl(0, bodyV, deck + h1 + 0.38, domeR * 1.1, 0.75 * ts, 10, PAL.basaltMid)
  const domeTop = drawEasternDome(
    ctx,
    loc.X(0, bodyV),
    m.y + deck + h1 + 0.38 + 0.75 * ts,
    loc.Z(0, bodyV),
    domeR,
    1.0,
    isCustoms ? PAL.copper : PAL.copperDark,
    PAL.copperLight,
    true
  )

  // Полосатый навес с солью и ладаном перед портиком
  drawCanopy(
    ctx,
    loc.X(0, W * 0.36),
    m.y + deck,
    loc.Z(0, W * 0.36),
    L * 0.38,
    W * 0.18,
    2.4 * ts,
    m.rot,
    isCustoms ? PAL.indigo : PAL.terracotta,
    PAL.divanGold
  )
  for (const sd of [-1, 1]) {
    loc.box(sd * L * 0.12, W * 0.36, deck, 0.9 * ts, 0.65 * ts, 0.75 * ts, sd < 0 ? PAL.salt : PAL.spice)
  }

  return domeTop
}

/** 10. Приморский сигнальный маяк (Мазджараш) — строго в габаритах L x W, без крестов */
function buildCoastalBeaconTower(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const core = Math.min(m.L, m.W)
  const deck = loc.plinth(m.L * 0.48, m.W * 0.48, PAL.ochreDark, PAL.basalt)

  const baseR = core * 0.34
  const h = Math.max(11, 20 * ts)
  loc.cyl(0, 0, deck, baseR * 1.08, 2.2 * ts, 8, PAL.basaltMid, baseR * 0.95)
  loc.cyl(0, 0, deck + 2.2 * ts, baseR * 0.92, h, 10, PAL.ochre, baseR * 0.62)
  for (let b = 0; b < 2; b++) {
    const bandY = deck + 2.2 * ts + h * (0.35 + b * 0.35)
    loc.cyl(0, 0, bandY, baseR * (0.85 - b * 0.12), 0.5, 10, PAL.basalt)
  }

  const topY = deck + 2.2 * ts + h
  loc.cyl(0, 0, topY, baseR * 0.82, 0.42, 10, PAL.copperDark)
  loc.glowCyl(0, 0, topY + 0.42, baseR * 0.52, 1.9 * ts, 8, true)
  const fx = loc.X(0, 0)
  const fz = loc.Z(0, 0)
  ctx.smokeSrc.push([fx, m.y + topY + 2.5 * ts, fz])

  return drawEasternDome(ctx, fx, m.y + topY + 0.42 + 1.9 * ts, fz, baseR * 0.72, 1.15, PAL.copper, PAL.brass, true)
}

/** 11. Укреплённая касба-цитадель или горный форт (адаптивно масштабируется под L x W) */
function buildKasbahCitadel(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const deck = loc.plinth(L * 0.5, W * 0.5, PAL.ochreDark, PAL.basalt)

  const wallH = Math.max(2.6, 5.2 * ts)
  const wallT = Math.max(0.65, 1.3 * ts)
  for (const sd of [-1, 1]) {
    loc.box(sd * (L * 0.46), 0, deck, wallT, wallH, W * 0.92, PAL.basaltMid)
  }
  loc.box(0, -W * 0.46, deck, L * 0.92, wallH, wallT, PAL.basaltMid)
  const gateGap = L * 0.22
  const segL = (L * 0.92 - gateGap) * 0.5
  for (const sd of [-1, 1]) {
    loc.box(sd * (gateGap * 0.5 + segL * 0.5), W * 0.46, deck, segL, wallH, wallT, PAL.basaltMid)
  }
  loc.box(0, W * 0.46, deck + wallH * 0.65, gateGap + 0.8, wallH * 0.4, wallT * 1.2, PAL.ochreDark)

  // Четыре угловые зубчатые башни касбы
  const tRad = Math.max(0.95, Math.min(L, W) * 0.11)
  const tH = wallH + Math.max(1.2, 2.2 * ts)
  let top = m.y + deck + tH
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const tu = sx * (L * 0.44)
      const tv = sz * (W * 0.44)
      loc.cyl(tu, tv, deck, tRad, tH, 8, PAL.basalt)
      loc.cyl(tu, tv, deck + tH, tRad * 1.1, 0.32, 8, PAL.ochreDark)
      if (sz > 0 && L >= 14) {
        drawStandard(loc, tu, tv, deck + tH + 0.32, 2.8 * ts, PAL.divanGold, PAL.crimson)
        top = Math.max(top, m.y + deck + tH + 0.32 + 2.8 * ts)
      }
    }
  }

  // Внутренний донжон-редут (-v) с медным куполком и сигнальной жаровней
  const keepL = L * 0.44
  const keepW = W * 0.38
  const keepH = wallH + Math.max(1.4, 2.6 * ts)
  loc.box(0, -W * 0.14, deck, keepL, keepH, keepW, PAL.ochreMid)
  loc.box(0, -W * 0.14, deck + keepH, keepL + 0.3, 0.35, keepW + 0.3, PAL.basalt)
  loc.glow(0, -W * 0.14 + keepW * 0.5 + 0.04, deck + keepH * 0.45, keepL * 0.35, keepH * 0.28, 0.1, 0, true)

  const domeTop = drawEasternDome(
    ctx,
    loc.X(0, -W * 0.14),
    m.y + deck + keepH + 0.35,
    loc.Z(0, -W * 0.14),
    Math.min(keepL, keepW) * 0.28,
    0.85,
    PAL.copperDark,
    PAL.copper,
    true
  )

  return Math.max(top, domeTop)
}

/** 12. Региональные мечети, медресе, рибаты и минбары Джаки (СТРОГО БЕЗ КРЕСТОВ) */
function buildRegionalMosqueOrShrine(
  ctx: CityCustomCtx,
  m: CustomMonInfo,
  variant: 'ulama' | 'qanat' | 'dark' | 'khutba' | 'standard'
): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const deck = loc.plinth(L * 0.5, W * 0.5, variant === 'dark' ? PAL.basaltLight : PAL.ochreDark, PAL.basalt)

  const wallCol = variant === 'dark' ? PAL.basaltMid : PAL.ochre
  const trimCol = variant === 'dark' ? PAL.ochreDark : PAL.basaltMid
  const hallW = L * 0.82
  const hallD = W * 0.46
  const hallV = -W * 0.22
  const hallH = Math.min(7.2 * ts, Math.max(3.0, W * 0.42))

  if (variant === 'khutba' && /минбар/i.test(m.name)) {
    // Открытый каменный минбар на ступенях и двор проповеди (Сидмирид)
    loc.box(0, hallV, deck, hallW * 0.72, 1.1 * ts, hallD * 0.8, PAL.basaltMid)
    for (let st = 0; st < 3; st++) {
      loc.box(0, hallV + st * 0.55, deck + 0.4 * st, hallW * 0.28, 0.42, 0.6, PAL.ochreDark)
    }
    loc.box(0, hallV - hallD * 0.18, deck + 1.1 * ts, hallW * 0.34, 2.2 * ts, hallD * 0.34, PAL.basalt)
    drawEasternDome(ctx, loc.X(0, hallV - hallD * 0.18), m.y + deck + 3.3 * ts, loc.Z(0, hallV - hallD * 0.18), Math.min(hallW, hallD) * 0.2, 1.0, PAL.copperDark, PAL.copper, true)
    drawCopperLamp(ctx, loc.X(-hallW * 0.28, W * 0.26), m.y + deck + 1.6 * ts, loc.Z(-hallW * 0.28, W * 0.26), 0.85, false, true)
    drawCopperLamp(ctx, loc.X(hallW * 0.28, W * 0.26), m.y + deck + 1.6 * ts, loc.Z(hallW * 0.28, W * 0.26), 0.85, false, true)
    return m.y + deck + 4.8 * ts
  }

  // Молитвенный зал (-v)
  loc.box(0, hallV, deck, hallW, hallH, hallD, wallCol)
  loc.box(0, hallV, deck + hallH, hallW + 0.3, 0.35, hallD + 0.3, trimCol)
  loc.glow(0, hallV + hallD * 0.5 + 0.05, deck + hallH * 0.42, hallW * 0.22, hallH * 0.46, 0.1, 0, true)

  const drumR = Math.min(hallW * 0.2, hallD * 0.38)
  const drumH = Math.max(0.8, 1.6 * ts)
  loc.cyl(0, hallV, deck + hallH + 0.35, drumR * 1.08, drumH, 10, trimCol)
  let maxTop = drawEasternDome(
    ctx,
    loc.X(0, hallV),
    m.y + deck + hallH + 0.35 + drumH,
    loc.Z(0, hallV),
    drumR,
    1.12,
    variant === 'dark' ? PAL.copperDark : PAL.copper,
    PAL.copperLight,
    true
  )

  // Вторая книжная купольная палата для собора улемов (Мазия)
  if (variant === 'ulama') {
    const libU = -hallW * 0.3
    loc.cyl(libU, hallV, deck + hallH + 0.35, drumR * 0.65, drumH * 0.7, 10, trimCol)
    const libTop = drawEasternDome(ctx, loc.X(libU, hallV), m.y + deck + hallH + 0.35 + drumH * 0.7, loc.Z(libU, hallV), drumR * 0.62, 1.05, PAL.copperDark, PAL.brass, true)
    if (libTop > maxTop) maxTop = libTop
  }

  // Стройный минарет с правого угла зала (без креста!)
  const minR = Math.max(0.52, Math.min(1.15, Math.min(L, W) * 0.082))
  const minH = Math.max(7.2, Math.min(16.5 * ts, hallH * 2.15))
  const minTop = drawMinaretAt(ctx, m, loc, hallW * 0.39, hallV + hallD * 0.36, deck, minR, minH)
  if (m.y + minTop > maxTop) maxTop = m.y + minTop

  // Передний двор (+v): у Ас-Зирира — целительный кяризный резервуар, у остальных — бассейн омовения и аркады
  const courtV = W * 0.24
  const poolR = Math.min(L, W) * (variant === 'qanat' ? 0.16 : 0.11)
  loc.cyl(0, courtV, deck + 0.04, poolR + 0.35, variant === 'qanat' ? 0.68 : 0.45, 8, PAL.basaltMid)
  loc.cyl(0, courtV, deck + (variant === 'qanat' ? 0.7 : 0.47), poolR, 0.06, 8, variant === 'qanat' ? PAL.waterLight : PAL.water)
  for (const sd of [-1, 1]) {
    loc.box(sd * hallW * 0.45, courtV, deck, 0.48, hallH * 0.65, W * 0.38, wallCol)
    drawCopperLamp(ctx, loc.X(sd * hallW * 0.32, W * 0.42), m.y + deck + hallH * 0.48, loc.Z(sd * hallW * 0.32, W * 0.42), Math.max(0.65, ts), false, true)
  }

  return maxTop
}

/** 13. Сигнальная или дозорная башня (Захан, Хазаш, Мазум) — с маячной жаровней, без крестов */
function buildSignalWatchtower(ctx: CityCustomCtx, m: CustomMonInfo, withScope: boolean): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const core = Math.min(m.L, m.W)
  const deck = loc.plinth(m.L * 0.48, m.W * 0.48, PAL.ochreDark, PAL.basalt)

  const w1 = core * 0.72
  const h1 = Math.max(6.2, 12.5 * ts)
  const w2 = w1 * 0.78
  const h2 = Math.max(3.6, 6.2 * ts)

  loc.box(0, 0, deck, w1, h1, w1, PAL.basaltMid)
  loc.box(0, 0, deck + h1, w1 + 0.35, 0.32, w1 + 0.35, PAL.ochreDark)
  loc.box(0, 0, deck + h1 + 0.32, w2, h2, w2, PAL.ochre)
  loc.box(0, 0, deck + h1 + 0.32 + h2, w2 + 0.4, 0.34, w2 + 0.4, PAL.basalt)

  loc.glow(0, w1 * 0.5 + 0.04, deck + h1 * 0.52, w1 * 0.24, 1.3 * ts, 0.1, 0, true)
  loc.glow(0, w2 * 0.5 + 0.04, deck + h1 + 0.32 + h2 * 0.48, w2 * 0.28, 1.1 * ts, 0.1)

  const roofY = deck + h1 + 0.32 + h2 + 0.34
  const fx = loc.X(0, 0)
  const fz = loc.Z(0, 0)
  if (withScope) {
    const domeTop = drawEasternDome(ctx, fx, m.y + roofY, fz, w2 * 0.42, 1.0, PAL.copper, PAL.brass, true)
    const ch = ctx.chunkAt(fx, fz)
    drawTiltedCyl(ch.solid, loc.P(0, 0, roofY + 0.6), loc.P(0, w2 * 0.75, roofY + 2.2), 0.14, 0.22, 6, PAL.brass)
    ctx.glows.push(fx, m.y + roofY + 0.8, fz)
    return domeTop
  }

  // Открытая маячная жаровня на крыше сторожевой башни
  const ch = ctx.chunkAt(fx, fz)
  ch.solid.cyl(fx, m.y + roofY, fz, w2 * 0.24, 0.65, 8, PAL.iron, w2 * 0.32)
  ch.glow.cyl(fx, m.y + roofY + 0.65, fz, w2 * 0.22, 0.48, 8, '#ffffff')
  ctx.glows.push(fx, m.y + roofY + 0.9, fz)
  ctx.smokeSrc.push([fx, m.y + roofY + 1.15, fz])
  return m.y + roofY + 1.5
}

/** 14. Речной акведук и водяная мельница (Хазмирум, Касманаш) */
function buildAqueductMill(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const deck = loc.plinth(L * 0.5, W * 0.5, PAL.ochreDark, PAL.basaltMid)

  const millH = 4.4 * ts
  loc.box(-L * 0.18, 0, deck, L * 0.44, millH, W * 0.66, PAL.ochre)
  loc.box(-L * 0.18, 0, deck + millH, L * 0.46, 0.32, W * 0.68, PAL.terracottaDark)
  loc.glow(-L * 0.18, W * 0.33 + 0.04, deck + 1.4 * ts, 0.8 * ts, 1.3 * ts, 0.1, 0, true)

  // Акведук с арками (+u) и водяное колесо
  const aqH = millH * 0.88
  for (let i = 0; i < 3; i++) {
    const pu = L * 0.12 + i * (L * 0.16)
    loc.box(pu, -W * 0.1, deck, 0.75 * ts, aqH, W * 0.28, PAL.ochreDark)
  }
  loc.box(L * 0.26, -W * 0.1, deck + aqH, L * 0.44, 0.55 * ts, W * 0.32, PAL.ochreMid)
  loc.box(L * 0.26, -W * 0.1, deck + aqH + 0.55 * ts, L * 0.42, 0.08, W * 0.16, PAL.waterLight)
  loc.cyl(L * 0.14, W * 0.22, deck + 1.2 * ts, 1.45 * ts, 0.48 * ts, 10, PAL.timber, 1.45 * ts, true, Math.PI / 2)

  return m.y + deck + millH + 1.0
}

/** 15. Дом звездочётов (Захан), двор лучников (Ибн-Ид), оазисный водоём, загоны скота (Касмирир), пристань и сельские дворы */
function buildSmallSpecialtyVignette(
  ctx: CityCustomCtx,
  m: CustomMonInfo,
  kind: 'astronomer' | 'archery' | 'oasis' | 'pens' | 'pier' | 'village'
): number {
  const loc = makeLocal(ctx, m)
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const deck = loc.plinth(L * 0.5, W * 0.5, PAL.ochreDark, PAL.earthDark)

  if (kind === 'astronomer') {
    const h = 4.2 * ts
    loc.box(-L * 0.15, -W * 0.08, deck, L * 0.56, h, W * 0.66, PAL.ochre)
    loc.box(-L * 0.15, -W * 0.08, deck + h, L * 0.58, 0.3, W * 0.68, PAL.terracottaDark)
    loc.glow(-L * 0.15, -W * 0.08 + W * 0.33 + 0.04, deck + 1.5 * ts, 1.0 * ts, 1.4 * ts, 0.1, 0, true)
    const domeTop = drawEasternDome(ctx, loc.X(-L * 0.15, -W * 0.08), m.y + deck + h + 0.3, loc.Z(-L * 0.15, -W * 0.08), Math.min(L, W) * 0.18, 1.0, PAL.copper, PAL.brass, true)
    drawArmillaryAt(loc, ctx, L * 0.28, W * 0.14, deck, ts * 0.9)
    return domeTop
  }

  if (kind === 'archery') {
    const h = 3.2 * ts
    loc.box(-L * 0.32, 0, deck, L * 0.24, h, W * 0.78, PAL.ochreMid)
    drawCanopy(ctx, loc.X(-L * 0.08, 0), m.y + deck, loc.Z(-L * 0.08, 0), L * 0.28, W * 0.68, h * 0.85, m.rot, PAL.terracotta, PAL.sandLight)
    for (let t = -1; t <= 1; t++) {
      loc.cyl(L * 0.32, t * W * 0.22, deck, 0.1, 1.4 * ts, 6, PAL.timber)
      loc.box(L * 0.32, t * W * 0.22, deck + 0.9 * ts, 0.14, 0.85 * ts, 0.85 * ts, PAL.sandLight)
      loc.box(L * 0.3, t * W * 0.22, deck + 1.08 * ts, 0.06, 0.42 * ts, 0.42 * ts, PAL.crimson)
    }
    drawDatePalm(ctx, loc.X(-L * 0.36, W * 0.34), m.y + deck, loc.Z(-L * 0.36, W * 0.34), 4.8 * ts, 0.4, ctx.mobile)
    return m.y + deck + 5.2 * ts
  }

  if (kind === 'oasis') {
    const pL = L * 0.56
    const pW = W * 0.54
    loc.box(0, 0, deck, pL + 0.8, 0.55, pW + 0.8, PAL.basaltMid)
    loc.box(0, 0, deck + 0.52, pL, 0.08, pW, PAL.waterLight)
    for (const sd of [-1, 1]) {
      drawDatePalm(ctx, loc.X(sd * L * 0.38, -W * 0.28), m.y + deck, loc.Z(sd * L * 0.38, -W * 0.28), 5.2 * ts, sd * 0.7, ctx.mobile)
    }
    drawCopperLamp(ctx, loc.X(0, pW * 0.5 + 0.6), m.y + deck + 0.4, loc.Z(0, pW * 0.5 + 0.6), Math.max(0.7, ts), false, true)
    return m.y + deck + 5.6 * ts
  }

  if (kind === 'pens') {
    // Загоны для верблюдов и коней / рудный и соляной двор
    for (const sx of [-1, 1]) {
      loc.box(sx * L * 0.42, 0, deck, 0.24, 1.15 * ts, W * 0.8, PAL.timber)
    }
    loc.box(0, -W * 0.4, deck, L * 0.84, 1.15 * ts, 0.24, PAL.timber)
    drawCanopy(ctx, loc.X(-L * 0.16, -W * 0.1), m.y + deck, loc.Z(-L * 0.16, -W * 0.1), L * 0.42, W * 0.42, 2.4 * ts, m.rot, PAL.earth, PAL.ochre)
    loc.box(L * 0.2, W * 0.18, deck, 1.8 * ts, 0.48 * ts, 0.75 * ts, PAL.basaltMid)
    loc.box(L * 0.2, W * 0.18, deck + 0.46 * ts, 1.5 * ts, 0.06, 0.5 * ts, PAL.water)
    return m.y + deck + 3.0 * ts
  }

  if (kind === 'pier') {
    // Пристань с соляными ларями, сушильней рыбы и медным фонарём
    loc.box(0, 0, deck, L * 0.86, 0.28, W * 0.48, PAL.timberLight)
    loc.box(-L * 0.22, -W * 0.08, deck + 0.28, 1.4 * ts, 0.85 * ts, 1.0 * ts, PAL.salt)
    loc.box(0, -W * 0.08, deck + 0.28, 1.2 * ts, 0.72 * ts, 0.9 * ts, PAL.salt)
    // Рама сушильни рыбы
    for (const sx of [-1, 1]) {
      loc.box(L * 0.26 + sx * 0.8 * ts, W * 0.06, deck + 0.28, 0.12, 1.9 * ts, 0.12, PAL.timber)
    }
    loc.box(L * 0.26, W * 0.06, deck + 2.1 * ts, 1.8 * ts, 0.1, 0.12, PAL.timber)
    drawCopperLamp(ctx, loc.X(-L * 0.36, W * 0.2), m.y + deck + 0.28, loc.Z(-L * 0.36, W * 0.2), 0.72, false, true)
    return m.y + deck + 2.5 * ts
  }

  // Сельский кяризный колодец / бадгирный двор / медно-соляной двор (компактный, под масштаб деревни)
  if (/бадгир/i.test(m.name)) {
    drawBadgirAt(ctx, loc.X(-L * 0.18, -W * 0.06), m.y + deck, loc.Z(-L * 0.18, -W * 0.06), L * 0.34, W * 0.42, 4.4 * ts, m.rot)
  } else {
    const r = Math.min(L, W) * 0.24
    loc.cyl(-L * 0.16, 0, deck, r * 1.15, 0.55, 8, PAL.basaltMid)
    loc.cyl(-L * 0.16, 0, deck + 0.52, r * 0.88, 0.06, 8, PAL.water)
    drawEasternDome(ctx, loc.X(-L * 0.16, 0), m.y + deck + 0.58, loc.Z(-L * 0.16, 0), r * 0.92, 0.95, PAL.ochreMid, PAL.ochreDark, false)
  }
  drawCanopy(ctx, loc.X(L * 0.22, W * 0.08), m.y + deck, loc.Z(L * 0.22, W * 0.08), L * 0.38, W * 0.5, 2.5 * ts, m.rot, PAL.terracotta, PAL.divanGold)
  drawCopperLamp(ctx, loc.X(L * 0.22, W * 0.36), m.y + deck + 0.2, loc.Z(L * 0.22, W * 0.36), 0.72, false, true)
  return m.y + deck + 4.8 * ts
}

function buildColonialHall(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const loc = makeLocal(ctx, m)
  const deck = loc.plinth(m.L * 0.5, m.W * 0.5, '#a69d91', '#726b63')
  const height = Math.min(7.7, m.W * 0.65)
  const front = m.W * 0.25
  const back = -m.W * 0.46
  loc.box(0, (front + back) / 2, deck, m.L * 0.92, height, front - back, '#c6beb1')
  loc.box(0, m.W * 0.34, deck + height * 0.69, m.L * 0.92, 0.36, m.W * 0.24, '#eee1c8')
  for (const step of [-0.38, -0.19, 0, 0.19, 0.38]) {
    loc.box(m.L * step, m.W * 0.42, deck, 0.48, height * 0.69, 0.48, '#eee1c8')
    loc.glow(m.L * step, front + 0.02, deck + height * 0.73, 0.6, height * 0.18, 0.08)
  }
  const roof = ctx.chunkAt(m.x, m.z).solid
  const half = m.L * 0.48
  const base = deck + height
  const ridge = base + m.W * 0.34
  const middle = (front + back) / 2
  const peakL = loc.P(-half, middle, ridge), peakR = loc.P(half, middle, ridge)
  const a = loc.P(-half, back, base), b = loc.P(half, back, base)
  const c = loc.P(half, front, base), d = loc.P(-half, front, base)
  roof.tri(a, peakL, peakR, '#5b4847')
  roof.tri(a, peakR, b, '#5b4847')
  roof.tri(d, c, peakR, '#725657')
  roof.tri(d, peakR, peakL, '#725657')
  roof.tri(a, d, peakL, '#c6beb1')
  roof.tri(b, peakR, c, '#c6beb1')
  return m.y + ridge
}

function buildCoveredRows(ctx: CityCustomCtx, m: CustomMonInfo, market: boolean): number {
  const loc = makeLocal(ctx, m)
  const deck = loc.plinth(m.L * 0.48, m.W * 0.47, PAL.ochreDark, PAL.earth)
  const height = Math.min(3.2, m.W * 0.43)
  const bays = market ? 4 : 2
  const bay = m.L * 0.88 / bays
  const colors = [PAL.crimson, PAL.indigo, PAL.salt, PAL.ochreMid]
  for (let i = 0; i < bays; i++) {
    const u = (i - (bays - 1) / 2) * bay
    for (const side of [-1, 1]) {
      loc.box(u, m.W * 0.33 * side, deck, 0.21, height, 0.21, PAL.timber)
      loc.box(u, m.W * 0.3 * side, deck + height, bay + 0.16, 0.15, m.W * 0.34, market ? colors[i] : PAL.timberLight)
      loc.box(u, m.W * 0.29 * side, deck, bay * 0.63, 0.74, m.W * 0.17, PAL.timberLight)
    }
  }
  return m.y + deck + height + 0.15
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  const hit = matchMonKey(m.name || '', ctx.N)
  if (!hit && ctx.style !== 'jaka') return null
  const nm = m.name || ''
  switch (hit?.key) {
    case 'colonialHall':
      return buildColonialHall(ctx, m)
    case 'souk':
    case 'fishingShelter':
      return buildCoveredRows(ctx, m, hit.key === 'souk')
    case 'mosque':
      return buildNineLampsMosque(ctx, m)
    case 'divan':
      return buildGreatDivanPalace(ctx, m)
    case 'marsad':
      return buildAlMarsadObservatory(ctx, m)
    case 'ghulams':
      return buildGhulamBarracks(ctx, m)
    case 'caravan':
      return buildCaravanseraiYard(ctx, m)
    case 'dahabidClock':
      return buildDahabidClockTower(ctx, m)
    case 'powderArsenal':
      return buildWarehouseOrArsenal(ctx, m, 'powder')
    case 'saltWarehouse':
      return buildWarehouseOrArsenal(ctx, m, 'salt')
    case 'sailsWarehouse':
      return buildWarehouseOrArsenal(ctx, m, 'sails')
    case 'shipyard':
      return buildDhowShipyard(ctx, m)
    case 'customs':
      return buildEasternHall(ctx, m, true)
    case 'merchantHall':
      return buildEasternHall(ctx, m, false)
    case 'lighthouse':
      return buildCoastalBeaconTower(ctx, m)
    case 'kasbahFort':
    case 'kasbahSmall':
      return buildKasbahCitadel(ctx, m)
    case 'regionalMosque': {
      const variant = /улемов/i.test(nm)
        ? 'ulama'
        : /кяриз/i.test(nm)
          ? 'qanat'
          : /шакараур|рибат|мечеть утонувших/i.test(nm)
            ? 'dark'
            : /хутб|минбар/i.test(nm)
              ? 'khutba'
              : 'standard'
      return buildRegionalMosqueOrShrine(ctx, m, variant)
    }
    case 'signalTower':
      return buildSignalWatchtower(ctx, m, /захана/i.test(nm))
    case 'aqueductMill':
      return buildAqueductMill(ctx, m)
    case 'astronomerHouse':
      return buildSmallSpecialtyVignette(ctx, m, 'astronomer')
    case 'archeryYard':
      return buildSmallSpecialtyVignette(ctx, m, 'archery')
    case 'oasisPool':
      return buildSmallSpecialtyVignette(ctx, m, 'oasis')
    case 'animalPens':
      return buildSmallSpecialtyVignette(ctx, m, 'pens')
    case 'fishingPier':
      return buildSmallSpecialtyVignette(ctx, m, 'pier')
    case 'villageVignette':
      return buildSmallSpecialtyVignette(ctx, m, 'village')
    default:
      return null
  }
}

// ==================== УЛИЧНЫЕ И ПРИРОДНЫЕ ОСОБЕННОСТИ ДЖАКИ ====================

/** Минимальная дистанция от точки до проезжей части всех дорог */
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

/** Проверяет, что площадка свободна от домов, стен, воды и проезжих дорог */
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
      if (wx < 10 || wz < 10 || wx > ctx.W - 10 || wz > ctx.H - 10) return false
      if (ctx.gridAt(wx, wz) !== 0) return false
      if (ctx.heightAt(wx, wz) < 0.25) return false
      if (nearAnyRoad(ctx, wx, wz, roadPad)) return false
    }
  }
  return true
}

/** Медный мангал / фонарь на каменном столбе */
function placePillarBrazier(ctx: CityCustomCtx, x: number, z: number): void {
  const y = ctx.heightAt(x, z)
  const ch = ctx.chunkAt(x, z)
  ch.solid.box(x, y - 0.1, z, 0.72, 0.55, 0.72, PAL.basaltMid)
  ch.solid.cyl(x, y + 0.45, z, 0.22, 1.75, 8, PAL.ochreDark, 0.18)
  ch.solid.cyl(x, y + 2.2, z, 0.16, 0.24, 8, PAL.copperDark, 0.36)
  ch.glow.cyl(x, y + 2.44, z, 0.24, 0.32, 6, '#ffffff')
  ch.solid.cyl(x, y + 2.76, z, 0.32, 0.2, 8, PAL.copper, 0.05)
  ctx.glows.push(x, y + 2.6, z)
  ctx.blockProp(x, z, 0.65)
}

/** Прибрежные лодки-дау/баркасы, соляные лари и сушилки рыбы для портов и рыбацких сёл */
function addCoastalDetails(ctx: CityCustomCtx, slug: string, placedProps: P2[], R: () => number, glowCap: number): void {
  const isKharsarum = slug === 'harsarum'
  const isPort = ctx.N >= 110

  // 1. Соляные лари и сушильни рыбы на пологом берегу
  const maxShore = ctx.mobile ? 3 : isPort ? 7 : 4
  let shoreMade = 0
  const step = ctx.mobile ? 12 : 8
  for (let x = 16; x < ctx.W - 16 && shoreMade < maxShore; x += step) {
    for (let z = 16; z < ctx.H - 16 && shoreMade < maxShore; z += step) {
      const h = ctx.heightAt(x, z)
      if (h < 0.25 || h > 2.2) continue
      let seaAng = -1
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        if (ctx.heightAt(x + Math.cos(a) * 10, z + Math.sin(a) * 10) < -0.3) {
          seaAng = a
          break
        }
      }
      if (seaAng < 0) continue
      const rot = seaAng + Math.PI * 0.5
      if (!isRectClear(ctx, x, z, rot, 1.8, 1.4, 1.2)) continue
      if (placedProps.some((q) => Math.hypot(q[0] - x, q[1] - z) < 12)) continue
      placedProps.push([x, z])
      const ch = ctx.chunkAt(x, z)
      if (shoreMade % 2 === 0) {
        // Соляные лари (и бочки пороха в Харсаруме)
        ch.solid.box(x, h - 0.05, z, 2.2, 0.72, 1.25, PAL.timber)
        ch.solid.box(x, h + 0.67, z, 1.9, 0.14, 1.0, isKharsarum ? PAL.crimson : PAL.salt, rot)
      } else {
        // Деревянная сушилка для рыбы
        for (const sd of [-0.9, 0.9]) {
          ch.solid.box(x + Math.cos(rot) * sd, h, z + Math.sin(rot) * sd, 0.1, 1.8, 0.1, PAL.timber)
        }
        ch.solid.box(x, h + 1.65, z, 2.1, 0.08, 0.1, PAL.timber, rot)
      }
      if (shoreMade === 0 && ctx.glows.length < glowCap) {
        drawCopperLamp(ctx, x + Math.cos(seaAng) * 1.4, h, z + Math.sin(seaAng) * 1.4, 0.78, false, true)
      }
      ctx.blockProp(x, z, 1.6)
      shoreMade++
    }
  }

  // 2. Деревянные лодки и парусники-дау на мелководье
  const maxBoats = ctx.mobile ? 4 : isPort ? 10 : 5
  const boats: P2[] = []
  for (let i = 0; i < 360 && boats.length < maxBoats; i++) {
    const x = 14 + R() * (ctx.W - 28)
    const z = 14 + R() * (ctx.H - 28)
    const h = ctx.heightAt(x, z)
    if (h >= -0.45 || h < -3.2) continue
    let nearLand = false
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      if (ctx.heightAt(x + Math.cos(a) * 14, z + Math.sin(a) * 14) > 0.25) {
        nearLand = true
        break
      }
    }
    if (!nearLand || boats.some((b) => Math.hypot(b[0] - x, b[1] - z) < 11)) continue
    boats.push([x, z])
    const rot = R() * Math.PI * 2
    const ch = ctx.chunkAt(x, z)
    const len = isPort && boats.length % 2 === 0 ? 6.4 : 4.4
    ch.solid.box(x, -0.05, z, len, 0.56, 1.45, PAL.timber, rot)
    ch.solid.box(x, 0.48, z, len * 0.78, 0.08, 1.0, PAL.timberLight, rot)
    if (isPort && boats.length % 2 === 0) {
      ch.solid.cyl(x, 0.55, z, 0.1, 3.8, 5, PAL.timberDark)
      drawTiltedCyl(ch.solid, [x - Math.cos(rot) * 1.6, 2.2, z - Math.sin(rot) * 1.6], [x + Math.cos(rot) * 1.8, 4.1, z + Math.sin(rot) * 1.8], 0.06, 0.05, 5, PAL.sandLight)
    }
  }
}

/** Уличные особенности Джаки: медные мангалы, караванные навесы, бадгиры-ветроловки, пальмы и береговой быт */
export function buildCountryFeatures(ctx: CityCustomCtx): void {
  const slug = slugOfSeed(ctx.seedName)
  if (slug !== 'kaslifan' && ctx.style !== 'jaka') return

  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 6131)
  const placedProps: P2[] = []
  const glowCap = ctx.mobile ? 760 : 1080
  const isOasis = new Set(['ibnid', 'ellifum', 'aszirir', 'maziya', 'hazmanan', 'harlifir', 'beniab', 'allifiya', 'sidmana', 'razirid']).has(slug)

  // 1. Медные мангалы/фонари на каменных столбах по краям площадей и вдоль обочин дорог
  for (const sq of ctx.squares) {
    const [cx, cz] = ctx.centerOf(sq)
    const rad = Math.sqrt(Math.abs(ctx.areaOf(sq))) * 0.42
    for (let i = 0; i < sq.length && ctx.glows.length < glowCap; i += 2) {
      const p = sq[i]
      const px = p[0] + (cx - p[0]) * 0.16
      const pz = p[1] + (cz - p[1]) * 0.16
      if (rad < 4 || !isRectClear(ctx, px, pz, 0, 0.6, 0.6, 0.5)) continue
      if (placedProps.some((q) => Math.hypot(q[0] - px, q[1] - pz) < 6.5)) continue
      placedProps.push([px, pz])
      placePillarBrazier(ctx, px, pz)
    }
  }

  for (const road of ctx.roads) {
    for (let s = 1; s < road.r.length && ctx.glows.length < glowCap; s += 2) {
      const a = road.r[s - 1]
      const b = road.r[s]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (len < 4) continue
      const mx = (a[0] + b[0]) * 0.5
      const mz = (a[1] + b[1]) * 0.5
      if (Math.hypot(mx - ctx.center[0], mz - ctx.center[1]) > ctx.radius * 1.35) continue
      const nx = -(b[1] - a[1]) / len
      const nz = (b[0] - a[0]) / len
      const sd = s % 4 === 1 ? 1 : -1
      const off = road.w * 0.5 + 1.45
      const lx = mx + nx * sd * off
      const lz = mz + nz * sd * off
      if (!isRectClear(ctx, lx, lz, 0, 0.6, 0.6, 0.4)) continue
      if (placedProps.some((q) => Math.hypot(q[0] - lx, q[1] - lz) < 18)) continue
      placedProps.push([lx, lz])
      placePillarBrazier(ctx, lx, lz)
    }
  }

  // 2. Свободностоящие бадгиры-ветроловки над кяризными шахтами на открытых уступах
  const badgirs: P2[] = []
  const maxBadgirs = ctx.mobile ? Math.min(4, Math.max(1, Math.round(ctx.N / 45))) : Math.min(8, Math.max(2, Math.round(ctx.N / 30)))
  const stepB = ctx.mobile ? 18 : 13
  for (let x = 22; x < ctx.W - 22 && badgirs.length < maxBadgirs; x += stepB) {
    for (let z = 22; z < ctx.H - 22 && badgirs.length < maxBadgirs; z += stepB) {
      const dist = Math.hypot(x - ctx.center[0], z - ctx.center[1])
      if (dist < 14 || dist > ctx.radius * 1.15) continue
      const rot = R() * Math.PI * 0.5
      if (!isRectClear(ctx, x, z, rot, 2.2, 2.2, 1.6)) continue
      if (badgirs.some((q) => Math.hypot(q[0] - x, q[1] - z) < 34)) continue
      if (placedProps.some((q) => Math.hypot(q[0] - x, q[1] - z) < 6)) continue
      badgirs.push([x, z])
      placedProps.push([x, z])
      const y = ctx.heightAt(x, z)
      ctx.chunkAt(x, z).solid.box(x, y - 0.8, z, 3.0, 1.35, 3.0, PAL.basaltMid, rot)
      drawBadgirAt(ctx, x, y + 0.55, z, 2.1, 1.9, 4.2 + R() * 1.1, rot)
      ctx.blockProp(x, z, 2.1)
    }
  }

  // 3. Караванные навесы с тюками пряностей, соли и медными бочками воды
  const canopies: P2[] = []
  const maxCanopies = ctx.mobile ? Math.min(5, Math.max(1, Math.round(ctx.N / 40))) : Math.min(10, Math.max(2, Math.round(ctx.N / 28)))
  const canopyCols: readonly [string, string][] = [
    [PAL.terracotta, PAL.divanGold],
    [PAL.indigo, PAL.sandLight],
    [PAL.copperDark, PAL.ochre],
  ]
  for (let attempt = 0; attempt < 420 && canopies.length < maxCanopies; attempt++) {
    const ang = R() * Math.PI * 2
    const rad = ctx.radius * (0.42 + R() * 0.92)
    const x = ctx.center[0] + Math.cos(ang) * rad
    const z = ctx.center[1] + Math.sin(ang) * rad
    const rot = R() * Math.PI
    if (!isRectClear(ctx, x, z, rot, 3.0, 2.4, 1.4)) continue
    if (canopies.some((q) => Math.hypot(q[0] - x, q[1] - z) < 24)) continue
    if (placedProps.some((q) => Math.hypot(q[0] - x, q[1] - z) < 6)) continue
    canopies.push([x, z])
    placedProps.push([x, z])

    const y = ctx.heightAt(x, z)
    const [colA, colB] = canopyCols[canopies.length % canopyCols.length]
    drawCanopy(ctx, x, y, z, 4.0, 2.8, 2.5, rot, colA, colB)
    const ch = ctx.chunkAt(x, z)
    const c = Math.cos(rot)
    const s = Math.sin(rot)
    ch.solid.box(x - c * 0.8, y, z - s * 0.8, 1.4, 0.08, 1.1, PAL.crimson, rot)
    ch.solid.box(
      x + c * 0.9,
      y,
      z + s * 0.9,
      0.9,
      0.62,
      0.75,
      slug === 'dahabid' || canopies.length % 2 ? PAL.salt : PAL.spice,
      rot
    )
    ch.solid.cyl(x - s * 1.1, y, z + c * 1.1, 0.3, 0.78, 8, PAL.copper)
    if (ctx.glows.length < glowCap) {
      drawCopperLamp(ctx, x + s * 1.1, y + 0.1, z - c * 1.1, 0.78, false, true)
    }
    ctx.blockProp(x, z, 2.4)
  }

  // 4. Финиковые пальмы у оазисов, каналов, площадей и побережья
  const maxPalms = ctx.mobile ? (isOasis ? 7 : 3) : isOasis ? 14 : Math.min(8, Math.max(2, Math.round(ctx.N / 25)))
  let palms = 0
  for (let attempt = 0; attempt < 260 && palms < maxPalms; attempt++) {
    const ang = R() * Math.PI * 2
    const rad = ctx.radius * (0.28 + R() * 0.95)
    const x = ctx.center[0] + Math.cos(ang) * rad
    const z = ctx.center[1] + Math.sin(ang) * rad
    if (!isRectClear(ctx, x, z, 0, 1.2, 1.2, 1.2)) continue
    if (placedProps.some((q) => Math.hypot(q[0] - x, q[1] - z) < 9)) continue
    placedProps.push([x, z])
    drawDatePalm(ctx, x, ctx.heightAt(x, z), z, 4.6 + R() * 2.2, R() * Math.PI * 2, ctx.mobile)
    ctx.blockProp(x, z, 1.0)
    palms++
  }

  // 5. Особый колорит Касмирира (коновязи и поилки) и прибрежных поселений (соляные лари, сушилки, лодки)
  if (slug === 'kasmirir') {
    let rails = 0
    for (let attempt = 0; attempt < 180 && rails < (ctx.mobile ? 3 : 6); attempt++) {
      const ang = R() * Math.PI * 2
      const rad = ctx.radius * (0.35 + R() * 0.7)
      const x = ctx.center[0] + Math.cos(ang) * rad
      const z = ctx.center[1] + Math.sin(ang) * rad
      const rot = R() * Math.PI
      if (!isRectClear(ctx, x, z, rot, 2.2, 1.1, 1.2)) continue
      if (placedProps.some((q) => Math.hypot(q[0] - x, q[1] - z) < 14)) continue
      placedProps.push([x, z])
      const y = ctx.heightAt(x, z)
      const ch = ctx.chunkAt(x, z)
      for (const sd of [-1.2, 1.2]) {
        ch.solid.box(x + Math.cos(rot) * sd, y, z + Math.sin(rot) * sd, 0.14, 1.15, 0.14, PAL.timber)
      }
      ch.solid.box(x, y + 1.0, z, 2.7, 0.12, 0.12, PAL.timberLight, rot)
      ch.solid.box(x, y, z + 0.65, 1.6, 0.44, 0.68, PAL.basaltMid, rot)
      ch.solid.box(x, y + 0.42, z + 0.65, 1.35, 0.05, 0.48, PAL.water, rot)
      ctx.blockProp(x, z, 1.8)
      rails++
    }
  }

  if (ctx.hasWater) {
    addCoastalDetails(ctx, slug, placedProps, R, glowCap)
  }
}

const _moduleCheck: Country3dModule = {
  customMonSize,
  buildCustomLandmark,
  buildCountryFeatures,
}
void _moduleCheck
