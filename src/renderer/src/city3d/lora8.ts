import type { ChunkLike, CityCustomCtx, CustomMonInfo, P2, V3 } from './customCtx'

/** Статус приходов Архиепархии Ошоморида весной 1010 г. */
const OSH_PARISH: Record<string, 'white' | 'gray' | 'black'> = {
  mananana: 'white',
  maniya: 'white',
  sakrerina: 'white',
  vitiya: 'white',
  fidietsiya: 'white',
  koranis: 'white',
  solanora: 'white',
  solina: 'gray',
  albanana: 'gray',
  miseretsiya: 'black',
  santeriya: 'black',
}

/** 6 поселений паломнической дороги Ордена Чаши (Архиепархия Луправена) */
const LUP_ROAD = new Set([
  'viteris',
  'miseroliya',
  'inanea',
  'luksiana',
  'iniana',
  'beatietsiya',
])

/** Поселения Окрупии с историческим пятном старых костров 979 г. на площади */
const OKR_ASH_SLUGS = new Set([
  'beatiya',
  'solanis',
  'miseriora',
  'albanina',
  'vitenetsiya',
  'misereretsiya',
  'albenea',
  'oranoliya',
  'vererum',
  'sankteroliya',
  'santina',
  'korora',
])

const slugOf = (ctx: CityCustomCtx): string => ctx.seedName.replace(/^map-city-/, '')

/** Локальный строитель в системе (u вдоль rot, v поперёк, y вверх от base) */
class LocalBuilder {
  readonly ch: ChunkLike
  readonly x0: number
  readonly z0: number
  readonly base: number
  readonly rot: number
  readonly wallCol: string
  readonly c: number
  readonly s: number
  constructor(
    ch: ChunkLike,
    x0: number,
    z0: number,
    base: number,
    rot: number,
    wallCol: string
  ) {
    this.ch = ch
    this.x0 = x0
    this.z0 = z0
    this.base = base
    this.rot = rot
    this.wallCol = wallCol
    this.c = Math.cos(rot)
    this.s = Math.sin(rot)
  }

  X = (u: number, v: number): number => this.x0 + u * this.c - v * this.s
  Z = (u: number, v: number): number => this.z0 + u * this.s + v * this.c

  box(u: number, v: number, y: number, su: number, sy: number, sv: number, col: string, extraRot = 0): void {
    this.ch.solid.box(this.X(u, v), this.base + y, this.Z(u, v), su, sy, sv, col, this.rot + extraRot)
  }

  roofBox(u: number, v: number, y: number, su: number, sy: number, sv: number, col: string, extraRot = 0): void {
    this.ch.roof.box(this.X(u, v), this.base + y, this.Z(u, v), su, sy, sv, col, this.rot + extraRot)
  }

  glow(u: number, v: number, y: number, su: number, sy: number, sv: number, extraRot = 0): void {
    this.ch.glow.box(this.X(u, v), this.base + y, this.Z(u, v), su, sy, sv, '#ffffff', this.rot + extraRot)
  }

  cyl(
    u: number,
    v: number,
    y: number,
    r: number,
    h: number,
    n: number,
    col: string,
    r2 = r,
    cap = true,
    extraRot = 0
  ): void {
    this.ch.solid.cyl(this.X(u, v), this.base + y, this.Z(u, v), r, h, n, col, r2, cap, this.rot + extraRot)
  }

  roofCyl(
    u: number,
    v: number,
    y: number,
    r: number,
    h: number,
    n: number,
    col: string,
    r2 = r,
    cap = true,
    extraRot = 0
  ): void {
    this.ch.roof.cyl(this.X(u, v), this.base + y, this.Z(u, v), r, h, n, col, r2, cap, this.rot + extraRot)
  }

  glowCyl(u: number, v: number, y: number, r: number, h: number, n: number, r2 = r): void {
    this.ch.glow.cyl(this.X(u, v), this.base + y, this.Z(u, v), r, h, n, '#ffffff', r2)
  }

  quad(a: V3, b: V3, d: V3, e: V3, col: string): void {
    const P = (p: V3): V3 => [this.X(p[0], p[2]), this.base + p[1], this.Z(p[0], p[2])]
    this.ch.solid.quad(P(a), P(b), P(d), P(e), col)
  }

  gable(u: number, v: number, y: number, su: number, sv: number, rise: number, col: string, alongV = false): void {
    const hu = su / 2
    const hv = sv / 2
    const V = (a: number, b: number, h: number): V3 => [this.X(u + a, v + b), this.base + y + h, this.Z(u + a, v + b)]
    const t = (A: V3, B: V3, D: V3, E: V3, len: number, wid: number): void => {
      this.ch.roof.tri(A, B, D, col, 1, [0, 0, len, 0, len, wid])
      this.ch.roof.tri(A, D, E, col, 1, [0, 0, len, wid, 0, wid])
    }
    const lu = su / 2.4
    const lv = Math.hypot(hv, rise) / 2.4
    const lv2 = Math.hypot(hu, rise) / 2.4
    const lu2 = sv / 2.4
    if (!alongV) {
      t(V(-hu, -hv, 0), V(hu, -hv, 0), V(hu, 0, rise), V(-hu, 0, rise), lu, lv)
      t(V(-hu, hv, 0), V(hu, hv, 0), V(hu, 0, rise), V(-hu, 0, rise), lu, lv)
      this.ch.solid.tri(V(-hu, -hv, 0), V(-hu, hv, 0), V(-hu, 0, rise), this.wallCol)
      this.ch.solid.tri(V(hu, -hv, 0), V(hu, hv, 0), V(hu, 0, rise), this.wallCol)
    } else {
      t(V(-hu, -hv, 0), V(-hu, hv, 0), V(0, hv, rise), V(0, -hv, rise), lu2, lv2)
      t(V(hu, -hv, 0), V(hu, hv, 0), V(0, hv, rise), V(0, -hv, rise), lu2, lv2)
      this.ch.solid.tri(V(-hu, -hv, 0), V(hu, -hv, 0), V(0, -hv, rise), this.wallCol)
      this.ch.solid.tri(V(-hu, hv, 0), V(hu, hv, 0), V(0, hv, rise), this.wallCol)
    }
  }

  merlons(u: number, v: number, y: number, su: number, sv: number, col: string): void {
    const nu = Math.max(2, Math.round(su / 2.1))
    const nv = Math.max(2, Math.round(sv / 2.1))
    for (let i = 0; i <= nu; i++) {
      if (i % 2 === 0) {
        for (const sd of [-1, 1]) this.box(u - su / 2 + (su * i) / nu, v + (sd * sv) / 2, y, su / nu, 0.9, 0.45, col)
      }
    }
    for (let i = 0; i <= nv; i++) {
      if (i % 2 === 0) {
        for (const sd of [-1, 1]) this.box(u + (sd * su) / 2, v - sv / 2 + (sv * i) / nv, y, 0.45, 0.9, sv / nv, col)
      }
    }
  }

  banner(u: number, v: number, y: number, h: number, col: string): void {
    this.box(u, v, y, 0.14, h, 0.14, '#241e18')
    this.box(u + 0.9, v, y + h - 1.25, 1.8, 1.2, 0.06, col)
  }

  windows(u: number, v: number, y: number, span: number, h: number, count: number, normalV = true, lit = true): void {
    for (let i = 0; i < count; i++) {
      const t = -span / 2 + (span * (i + 0.5)) / count
      const wu = normalV ? u + t : u
      const wv = normalV ? v : v + t
      if (lit) this.glow(wu, wv, y, normalV ? 0.8 : 0.12, h, normalV ? 0.12 : 0.8)
      else this.box(wu, wv, y, normalV ? 0.8 : 0.12, h, normalV ? 0.12 : 0.8, '#262c34')
    }
  }
}

const makeBuilder = (ctx: CityCustomCtx, x: number, z: number, y: number, rot: number, wallCol?: string): LocalBuilder =>
  new LocalBuilder(ctx.chunkAt(x, z), x, z, y, rot, wallCol ?? ctx.st.plaster[0])

/** Ольховая дощечка со словом над дверью школы Кальтрании */
function drawAlderPlaque(B: LocalBuilder, u: number, v: number, y: number, scale = 1): void {
  const pw = 1.9 * scale
  const ph = 0.62 * scale
  B.box(u, v, y, pw + 0.18, ph + 0.16, 0.08, '#2a2216')
  B.box(u, v + 0.03, y + 0.08, pw, ph, 0.08, '#c27a44')
  // Вырезанное светлое слово (горизонтальная вязь штрихов)
  const chars = 6
  for (let i = 0; i < chars; i++) {
    const cu = u - pw * 0.36 + (i / (chars - 1)) * pw * 0.72
    const h = ph * (0.28 + ((i * 3) % 3) * 0.14)
    B.box(cu, v + 0.075, y + ph * 0.32, 0.12 * scale, h, 0.05, '#2b1b10')
    B.box(cu, v + 0.08, y + ph * 0.36, 0.08 * scale, h * 0.7, 0.04, '#f0e2c0')
  }
}

/** Наковальня на чурбане и горячий горн (Окрупия / кузницы) */
function drawForgeAndAnvil(
  B: LocalBuilder,
  ctx: CityCustomCtx,
  u: number,
  v: number,
  y: number,
  rot: number,
  smoke: boolean,
  scale = 1
): void {
  // Чурбан и наковальня
  B.cyl(u, v, y, 0.42 * scale, 0.72 * scale, 8, '#4a3220')
  B.box(u, v, y + 0.72 * scale, 0.56 * scale, 0.25 * scale, 0.36 * scale, '#24262b')
  B.box(u, v, y + 0.97 * scale, 0.96 * scale, 0.28 * scale, 0.4 * scale, '#32363e')
  B.box(u + 0.58 * scale, v, y + 1.03 * scale, 0.34 * scale, 0.16 * scale, 0.22 * scale, '#32363e')
  // Очаг горна с красным свечением и дымом
  const fu = u - 1.6 * scale
  B.box(fu, v, y, 1.5 * scale, 1.4 * scale, 1.3 * scale, '#383840')
  B.box(fu, v + 0.45 * scale, y + 0.55 * scale, 0.9 * scale, 0.55 * scale, 0.45 * scale, '#c82414')
  B.glow(fu, v + 0.6 * scale, y + 0.65 * scale, 0.75 * scale, 0.4 * scale, 0.22 * scale)
  const gx = B.X(fu, v + 0.75 * scale)
  const gz = B.Z(fu, v + 0.75 * scale)
  ctx.glows.push(gx, B.base + y + 1.1 * scale, gz)
  if (smoke) {
    B.cyl(fu, v - 0.1 * scale, y + 1.4 * scale, 0.38 * scale, 2.2 * scale, 7, '#2c2c32', 0.28 * scale)
    ctx.smokeSrc.push([B.X(fu, v - 0.1 * scale), B.base + y + 3.6 * scale, B.Z(fu, v - 0.1 * scale)])
  }
  void rot
}

/** Скульптурная каменная львиная пасть (Бувезеона) */
function drawLionMouth(B: LocalBuilder, u: number, v: number, y: number, wallNormalV = 1, papers = true, scale = 1): void {
  const n = wallNormalV >= 0 ? 1 : -1
  // Каменная плита и грива
  B.box(u, v + n * 0.12, y, 1.25 * scale, 1.4 * scale, 0.24 * scale, '#b8b0a4')
  B.cyl(u, v + n * 0.24, y + 0.3 * scale, 0.48 * scale, 0.24 * scale, 8, '#a69e92', 0.42 * scale, true)
  // Лоб и надбровья
  B.box(u, v + n * 0.32, y + 0.78 * scale, 0.68 * scale, 0.32 * scale, 0.22 * scale, '#c8c0b4')
  // Тёмная разинутая пасть-щель
  B.box(u, v + n * 0.35, y + 0.36 * scale, 0.48 * scale, 0.28 * scale, 0.16 * scale, '#120e10')
  // Подбородок-губа
  B.box(u, v + n * 0.32, y + 0.18 * scale, 0.58 * scale, 0.16 * scale, 0.2 * scale, '#c4bcb0')
  if (papers) {
    // Торчащие белые подписанные листы доносов
    B.box(u - 0.08 * scale, v + n * 0.42, y + 0.34 * scale, 0.24 * scale, 0.18 * scale, 0.16 * scale, '#f0eadb', 0.18)
    B.box(u + 0.1 * scale, v + n * 0.42, y + 0.32 * scale, 0.22 * scale, 0.16 * scale, 0.15 * scale, '#e6dec8', -0.22)
  }
}

/** Зелёная чаша Ордена Чаши (Луправен) */
function drawGreenChalice(B: LocalBuilder, u: number, v: number, y: number, normalV = 1, scale = 1): void {
  const n = normalV >= 0 ? 1 : -1
  // Белый щиток
  B.box(u, v + n * 0.08, y, 1.5 * scale, 1.8 * scale, 0.12 * scale, '#f5f2ea')
  // Подставка, ножка и чаша изумрудно-зелёного цвета
  B.box(u, v + n * 0.16, y + 0.2 * scale, 0.72 * scale, 0.16 * scale, 0.14 * scale, '#286e44')
  B.box(u, v + n * 0.16, y + 0.36 * scale, 0.18 * scale, 0.45 * scale, 0.14 * scale, '#286e44')
  B.cyl(u, v + n * 0.18, y + 0.8 * scale, 0.24 * scale, 0.58 * scale, 10, '#36965a', 0.48 * scale, true)
}

/**
 * Размеры крупных и нестандартных построек 8 старых стран Лоры для city3d.ts:
 * гарантируют попадание landmark в список монументов и вызов buildCustomLandmark.
 */
export function customMonSize(name: string, _N: number, style: string): [number, number] | null {
  const n = name.toLowerCase()
  switch (style) {
    case 'she':
      if (/поле копий/.test(n)) return [44, 30]
      if (/цитадель торараты/.test(n)) return [58, 48]
      if (/колокольня полудня|башня склянок/.test(n)) return [14, 14]
      if (/склады солерико/.test(n)) return [30, 18]
      if (/склады у пристани/.test(n)) return [28, 15]
      return null
    case 'vuf':
      if (/зал сложения/.test(n)) return [32, 32]
      if (/часовня монтальдо/.test(n)) return [26, 18]
      if (/бухта гранино/.test(n)) return [26, 18]
      return null
    case 'tos':
      if (/палаццо синьории/.test(n)) return [54, 34]
      if (/подвал книги|фальконьери/.test(n)) return [28, 20]
      if (/меняльн/.test(n)) return [28, 16]
      if (/замок-хранилище/.test(n)) return [48, 38]
      if (/соборный приют/.test(n)) return [30, 20]
      return null
    case 'kalt':
      if (/дом чтецов/.test(n)) return [28, 20]
      if (/первая школа/.test(n)) return [32, 22]
      if (/очаг клана/.test(n)) return [18, 18]
      if (/школа/.test(n)) return [26, 18]
      return null
    case 'okr':
      if (/горн капитула/.test(n)) return [32, 22]
      if (/кузниц/.test(n)) return [24, 16]
      if (/храм беати|храм соланис|древний храм/.test(n)) return [46, 26]
      return null
    case 'buv':
      if (/крепость ордена пламени/.test(n)) return [48, 38]
      if (/старая ратуша.*тюрьм|ратуша/.test(n)) return [38, 26]
      if (/собор глорец|семь пастей|храм альбор|храм корин/.test(n)) return [42, 24]
      return null
    case 'lup':
      if (/больница|госпиталь/.test(n)) return [28, 18]
      if (/солян/.test(n)) return [28, 18]
      if (/застава/.test(n)) return [22, 14]
      return null
    case 'osh':
      if (/дом святого ордена/.test(n)) return [36, 26]
      if (/собор мананан|храм мананан/.test(n)) return [38, 24]
      if (/гарнизонная башня/.test(n)) return [22, 22]
      return null
    default:
      return null
  }
}

/**
 * 3D-постройка уникальных памятников 8 старых стран Лоры.
 * Возвращает верхнюю Y-координату памятника или null для стандартного buildMonument.
 */
export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  const n = m.name.toLowerCase()
  const { L, W, y: base } = m
  const L2 = L / 2
  const W2 = W / 2
  const st = ctx.st
  const B = makeBuilder(ctx, m.x, m.z, base, m.rot, st.plaster[0])
  const slug = slugOf(ctx)

  // ================= 1. РЕСПУБЛИКА ШЕША =================
  if (ctx.style === 'she') {
    if (/поле копий/.test(n)) {
      // Утрамбованное глиняное поле с каменной окантовкой
      const fL = L * 0.74
      const fW = W * 0.86
      B.box(-L * 0.1, 0, -0.2, fL + 1.4, 0.36, fW + 1.4, st.stone)
      B.box(-L * 0.1, 0, 0.16, fL, 0.12, fW, '#b88c56')
      B.cyl(-L * 0.1, 0, 0.28, Math.min(fL, fW) * 0.24, 0.08, 18, '#a37542')
      // Каменные подставки для щитов и ряды копий вдоль поля
      const nStands = ctx.mobile ? 4 : 7
      for (let i = 0; i < nStands; i++) {
        const u = -L * 0.1 - fL * 0.4 + (i / Math.max(1, nStands - 1)) * fL * 0.8
        for (const sd of [-1, 1]) {
          const v = sd * (fW * 0.44)
          B.box(u, v, 0.25, 1.4, 0.75, 0.7, st.stone)
          // Наклонённый щит Республики Шеши и копьё рядом
          B.box(u, v - sd * 0.2, 0.95, 1.0, 1.25, 0.14, '#5a1a1a', 0)
          B.box(u, v - sd * 0.28, 1.42, 0.4, 0.4, 0.08, '#c9a45c')
          B.cyl(u + 0.7, v, 0.25, 0.06, 3.8, 5, st.timber)
          B.box(u + 0.7, v, 4.05, 0.1, 0.42, 0.05, '#b8c0c8')
        }
      }
      // Напротив поля — высокая башня с песочными стёклами
      const tu = L * 0.36
      const th = 22
      B.box(tu, 0, -0.4, 6.4, 1.2, 6.4, ctx.mixHex(st.stone, '#000', 0.12))
      B.box(tu, 0, 0.8, 5.2, th, 5.2, st.plaster[0])
      // Песочные стёкла на верхних окнах и ярусе часов
      for (let lvl = 0; lvl < 3; lvl++) {
        const wy = 4 + lvl * 5.2
        B.glow(tu - 2.64, 0, wy, 0.1, 2.2, 1.4)
        B.glow(tu + 2.64, 0, wy, 0.1, 2.2, 1.4)
      }
      // Открытый верхний ярус: две колбы песочных стёкол и купол
      B.box(tu, 0, 0.8 + th, 5.8, 0.45, 5.8, st.stone)
      for (const a of [-1, 1]) for (const b of [-1, 1]) B.box(tu + a * 2.2, b * 2.2, 1.25 + th, 0.45, 3.6, 0.45, st.stone)
      for (const sv of [-1.0, 1.0]) {
        B.cyl(tu, sv, 1.3 + th, 0.65, 1.2, 10, '#e6b84a', 0.18)
        B.cyl(tu, sv, 2.5 + th, 0.18, 1.2, 10, '#e6b84a', 0.65)
        B.glow(tu, sv, 2.1 + th, 0.65, 1.2, 0.65)
      }
      B.roofCyl(tu, 0, 4.85 + th, 4.3, 3.8, 4, st.tower, 0, false, Math.PI / 4)
      B.banner(tu, 0, 8.6 + th, 3.8, '#5a1a1a')
      ctx.glows.push(B.X(tu, 0), base + th + 2.5, B.Z(tu, 0))
      return base + th + 12.5
    }

    if (/цитадель торараты/.test(n)) {
      const h = 11
      for (const sd of [-1, 1]) {
        B.box(0, sd * W2 * 0.9, -1, L * 0.96, h + 1, 2.2, st.stone)
        B.box(sd * L2 * 0.9, 0, -1, 2.2, h + 1, W * 0.96, st.stone)
        B.merlons(0, sd * W2 * 0.9, h, L * 0.92, 0.5, st.stone)
        B.merlons(sd * L2 * 0.9, 0, h, 0.5, W * 0.92, st.stone)
      }
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        B.cyl(a * L2 * 0.88, b * W2 * 0.88, -1, 3.6, h + 5, 10, st.wall)
        B.roofCyl(a * L2 * 0.88, b * W2 * 0.88, h + 4, 4.0, 3.4, 10, st.tower, 0, false)
      }
      // Зал знамён Сената Меча внутри цитадели
      B.box(0, -W * 0.08, 0, L * 0.44, h + 6, W * 0.42, st.plaster[0])
      B.gable(0, -W * 0.08, h + 6, L * 0.44, W * 0.42, 4.2, st.roof[0])
      B.windows(0, W * 0.13 + 0.06, 4.5, L * 0.34, 2.6, 5)
      B.banner(-L * 0.12, -W * 0.08, h + 10.2, 5.5, '#5a1a1a')
      B.banner(L * 0.12, -W * 0.08, h + 10.2, 5.5, '#1a1a1a')
      return base + h + 15.8
    }

    if (/колокольня полудня|башня склянок/.test(n)) {
      const w = Math.min(L, W) * 0.72
      const h = 19
      B.box(0, 0, -1, w + 1.6, 1.4, w + 1.6, st.stone)
      B.box(0, 0, 0.4, w, h, w, st.plaster[0])
      // Склянная палата у подножия: окна с песочными стёклами
      B.glow(0, w / 2 + 0.06, 2.2, w * 0.48, 2.4, 0.12)
      B.glow(0, w / 2 + 0.06, h * 0.55, w * 0.32, 2.8, 0.12)
      // Арка звонницы и бронзовый Колокол Полудня
      for (const a of [-1, 1]) for (const b of [-1, 1]) B.box(a * (w * 0.36), b * (w * 0.36), 0.4 + h, 0.65, 4.2, 0.65, st.stone)
      B.cyl(0, 0, h + 1.0, 1.05, 2.1, 10, '#c29238', 0.45)
      B.box(0, 0, h + 4.6, w + 0.8, 0.45, w + 0.8, st.stone)
      B.roofCyl(0, 0, h + 5.05, w * 0.74, w * 1.15, 4, st.tower, 0, false, Math.PI / 4)
      return base + h + 5.1 + w * 1.15
    }

    if (/склады солерико|склады у пристани/.test(n)) {
      const blind = /солерико/.test(n) || slug === 'soleriko'
      const h = 5.4
      // Глухие складские сараи (в Солерико — строго без окон!)
      B.box(0, 0, -0.5, L * 0.94, h + 0.5, W * 0.76, st.plaster[1])
      B.gable(0, 0, h, L * 0.94, W * 0.76, 2.6, st.roof[1])
      if (!blind) {
        B.windows(0, W * 0.38 + 0.04, 3.2, L * 0.6, 0.9, 3, true, false)
      }
      // Глухие окованные двери трюмных складов
      for (const u of [-L * 0.24, L * 0.24]) {
        B.box(u, W * 0.38 + 0.06, 0, 2.4, 3.1, 0.16, '#382418')
        B.box(u, W * 0.38 + 0.14, 1.4, 2.4, 0.18, 0.06, '#26262a')
      }
      // Деревянный причал и бочки/ящики перед складами
      B.box(0, W * 0.55, 0.15, L * 1.05, 0.25, 3.2, '#6b4f33')
      for (let i = 0; i < 3; i++) B.cyl(-L * 0.32 + i * 2.2, W * 0.55, 0.4, 0.38, 0.85, 7, '#5c3c24')
      // В Солерико при отсутствии воды в плане дорисовываем кромку тёмной бухты у причала
      if (blind && !ctx.hasWater) {
        B.box(0, W * 0.85, 0.04, L * 1.35, 0.06, 6.2, '#1f495e')
        B.box(-L * 0.25, W * 0.85, 0.12, 3.8, 0.55, 1.25, '#4c3220', 0.15)
      }
      return base + h + 2.8
    }
  }

  // ================= 2. ВУФИНСКАЯ РЕСПУБЛИКА =================
  if (ctx.style === 'vuf') {
    if (/зал сложения/.test(n)) {
      const R = Math.min(L, W) * 0.46
      const h = 8.4
      // Набережная и мостки гавани, пристроенные к ротонде
      B.box(0, R + 3.2, -0.5, R * 2.3, 0.8, 6.0, st.stone)
      if (!ctx.hasWater) {
        B.box(0, R + 8.5, 0.04, R * 2.8, 0.06, 9.0, '#235670')
        B.box(0, R + 6.8, 0.35, 2.8, 0.22, 6.2, '#6b4f33')
      }
      // Круглый стилобат ротонды
      B.cyl(0, 0, -0.6, R + 1.4, 1.2, 24, st.stone)
      B.cyl(0, 0, 0.6, R, 0.4, 24, '#e6e4dc')
      // Кольцевая светлая колоннада
      const cols = ctx.mobile ? 12 : 18
      for (let i = 0; i < cols; i++) {
        const a = (i / cols) * Math.PI * 2
        B.cyl(Math.cos(a) * (R - 0.9), Math.sin(a) * (R - 0.9), 1.0, 0.42, h - 1.2, 8, '#f0eee8')
      }
      // Верхняя светлая галерея-антаблемент с балюстрадой (открытый центр, чтобы виден был стол!)
      B.cyl(0, 0, h - 0.2, R + 0.5, 1.2, 24, '#e8e6de', R + 0.5, false)
      B.roofCyl(0, 0, h + 1.0, R + 0.9, 2.8, 24, st.roof[0], R * 0.52, false)
      // В центре — круглый стол-диск с 7 ячейками
      const tr = R * 0.44
      B.cyl(0, 0, 1.0, tr, 1.15, 21, '#584c40')
      B.cyl(0, 0, 2.15, tr * 0.95, 0.16, 21, '#2f2b26')
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2
        const filled = k < 5
        const sx = Math.cos(a) * tr * 0.56
        const sz = Math.sin(a) * tr * 0.56
        B.box(sx, sz, 2.31, tr * 0.42, filled ? 0.22 : 0.06, tr * 0.36, filled ? '#c99844' : '#181614', a)
        if (!filled) B.glow(sx, sz, 2.34, 0.45, 0.08, 0.45)
      }
      // Светильники на галерее
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2
        B.glow(Math.cos(a) * (R - 0.6), Math.sin(a) * (R - 0.6), h - 0.8, 0.45, 0.6, 0.45)
      }
      return base + h + 3.8
    }

    if (/часовня монтальдо/.test(n)) {
      const h = 6.2
      B.box(0, 0, -0.4, L * 0.88, h + 0.4, W * 0.72, st.plaster[0])
      B.gable(0, 0, h, L * 0.88, W * 0.72, 2.6, st.roof[0])
      // Арка звонницы на щипце
      B.box(-L * 0.36, 0, h + 1.2, 0.6, 2.6, 1.8, st.stone)
      B.cyl(-L * 0.36, 0, h + 2.1, 0.32, 0.7, 8, '#b89440', 0.18)
      // Стальная шкатулка в передней стене часовни
      B.box(0, W * 0.36 + 0.06, 1.4, 1.35, 1.05, 0.22, '#4e5864')
      B.box(0, W * 0.36 + 0.18, 1.45, 1.1, 0.8, 0.12, '#7b8794')
      B.box(0, W * 0.36 + 0.24, 1.75, 0.24, 0.32, 0.08, '#1a1e24')
      // Зелёно-золотой щит Монтальдо над входом
      B.box(L * 0.24, W * 0.36 + 0.08, 2.4, 0.9, 1.1, 0.12, '#2f5a2a')
      B.glow(L * 0.24, W * 0.36 + 0.08, 1.2, 0.85, 1.1, 0.1)
      return base + h + 3.8
    }

    if (/бухта гранино/.test(n)) {
      // Тёмная скала, причал БЕЗ фонарей, тихая тёмная бухта БЕЗ маяка
      B.cyl(-L * 0.22, -W * 0.15, -0.5, L * 0.24, 6.2, 7, '#464a50', L * 0.08, true, 0.4)
      B.cyl(-L * 0.06, -W * 0.18, -0.5, L * 0.14, 3.8, 6, '#3b3e44', L * 0.04)
      // Навес лодочника и причал без огней
      B.box(L * 0.18, 0, 0, L * 0.34, 3.2, W * 0.44, '#4c463a')
      B.gable(L * 0.18, 0, 3.2, L * 0.34, W * 0.44, 1.4, '#363c44')
      B.box(L * 0.1, W * 0.46, 0.12, 2.4, 0.22, 6.4, '#5a422b')
      for (const dv of [0.22, 0.46, 0.72]) {
        for (const sd of [-0.95, 0.95]) B.box(L * 0.1 + sd, W * dv, -1.5, 0.24, 1.95, 0.24, '#3c2b1b')
      }
      if (!ctx.hasWater) {
        B.box(0, W * 0.78, 0.03, L * 1.4, 0.05, 8.0, '#132836')
        B.box(L * 0.26, W * 0.76, 0.08, 3.8, 0.5, 1.2, '#3a281a', 0.2)
      }
      return base + 6.2
    }
  }

  // ================= 3. ТОСКАНА =================
  if (ctx.style === 'tos') {
    if (/палаццо синьории/.test(n)) {
      const h = 11.5
      B.box(0, -W * 0.06, -1, L * 0.92, h + 1, W * 0.7, st.plaster[0])
      B.merlons(0, -W * 0.06, h, L * 0.94, W * 0.72, st.wall)
      B.gable(0, -W * 0.06, h, L * 0.88, W * 0.64, 3.6, st.roof[0])
      // Богатая открытая лоджия спереди (+v)
      const logV = W * 0.36
      B.box(0, logV, -0.4, L * 0.78, 0.9, 5.2, st.stone)
      const cols = 6
      for (let i = 0; i < cols; i++) {
        const cu = -L * 0.34 + (i / (cols - 1)) * L * 0.68
        B.cyl(cu, logV + 2.2, 0.5, 0.44, 5.2, 8, '#f6f0e4')
      }
      B.box(0, logV + 1.1, 5.7, L * 0.8, 0.9, 3.0, '#ebe0c8')
      B.roofBox(0, logV + 1.1, 6.6, L * 0.82, 1.2, 3.3, st.roof[0])
      // Зал жребия внутри лоджии: стол с 4 кожаными сумками, 3 стойки с замками, скамья для мальчика
      B.box(0, logV + 0.5, 0.5, 4.6, 0.9, 1.6, '#5a3820')
      for (let i = 0; i < 4; i++) B.cyl(-1.4 + i * 0.92, logV + 0.5, 1.4, 0.28, 0.52, 7, '#7a4828', 0.16)
      for (let i = 0; i < 3; i++) B.box(-0.9 + i * 0.9, logV + 1.3, 1.4, 0.16, 0.36, 0.12, '#d4aa48')
      B.box(0, logV + 1.9, 0.5, 2.4, 0.48, 0.6, '#7a4e2c')
      // Высокая кампанила Синьории
      const th = 26
      B.box(-L * 0.3, -W * 0.14, h, 4.8, th - h, 4.8, st.wall)
      B.glow(-L * 0.3, -W * 0.14 + 2.44, th - 3.0, 1.3, 2.1, 0.14)
      B.roofCyl(-L * 0.3, -W * 0.14, th, 3.5, 3.2, 4, st.tower, 0, false, Math.PI / 4)
      B.windows(0, -W * 0.06 + W * 0.35 + 0.04, 7.6, L * 0.72, 2.1, 6)
      return base + th + 3.2
    }

    if (/подвал книги|фальконьери/.test(n)) {
      const h = 8.2
      B.box(0, -W * 0.08, -0.6, L * 0.84, h + 0.6, W * 0.68, st.stone)
      B.box(0, -W * 0.08, h, L * 0.88, 0.6, W * 0.72, st.wall)
      B.gable(0, -W * 0.08, h + 0.6, L * 0.84, W * 0.68, 2.5, st.roof[0])
      // Золотой ключ Фальконьери над порталом
      B.box(0, W * 0.26 + 0.1, h - 1.2, 2.4, 0.28, 0.16, '#d4aa48')
      B.cyl(-1.0, W * 0.26 + 0.1, h - 1.5, 0.46, 0.16, 10, '#d4aa48', 0.46, true)
      // Тяжёлый сводчатый спуск в Подвал Книги спереди
      B.box(0, W * 0.38, -0.3, 6.2, 2.6, 4.6, ctx.mixHex(st.stone, '#000', 0.18))
      B.cyl(0, W * 0.38, 2.3, 2.6, 4.6, 10, st.stone, 2.6, true, Math.PI / 2)
      // Массивная окованная дверь подвала с тройным замком
      B.box(0, W * 0.38 + 2.34, 0.1, 3.0, 2.8, 0.22, '#2c1c14')
      for (const zy of [0.8, 1.5, 2.2]) B.box(0, W * 0.38 + 2.46, zy, 2.8, 0.14, 0.08, '#4e525c')
      B.glow(-2.4, W * 0.38 + 2.5, 1.2, 0.35, 0.55, 0.35)
      B.glow(2.4, W * 0.38 + 2.5, 1.2, 0.35, 0.55, 0.35)
      return base + h + 3.2
    }

    if (/меняльн/.test(n)) {
      const h = 6.8
      for (const sd of [-1, 1]) {
        const u = sd * L * 0.25
        B.box(u, 0, -0.5, L * 0.44, h + 0.5, W * 0.72, st.plaster[sd > 0 ? 0 : 1])
        B.gable(u, 0, h, L * 0.44, W * 0.72, 2.2, st.roof[sd > 0 ? 0 : 1])
        // Уличный столик менял с весами под полосатым навесом
        B.box(u, W * 0.44, 2.8, L * 0.38, 0.14, 2.0, sd > 0 ? '#7a1a2a' : '#1f3f5a')
        B.box(u, W * 0.44, 0, 2.2, 0.85, 0.9, st.timber)
        B.box(u, W * 0.44, 0.85, 0.1, 0.7, 0.1, '#d4aa48')
        B.box(u, W * 0.44, 1.45, 0.9, 0.08, 0.08, '#d4aa48')
      }
      B.windows(0, W * 0.36 + 0.05, 4.2, L * 0.8, 1.4, 6)
      return base + h + 2.4
    }

    if (/замок-хранилище/.test(n)) {
      const h = 8.5
      for (const sd of [-1, 1]) {
        B.box(0, sd * W2 * 0.9, -0.8, L * 0.94, h + 0.8, 1.8, st.stone)
        B.box(sd * L2 * 0.9, 0, -0.8, 1.8, h + 0.8, W * 0.94, st.stone)
      }
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        B.cyl(a * L2 * 0.88, b * W2 * 0.88, -0.8, 2.8, h + 4, 10, st.wall)
        B.roofCyl(a * L2 * 0.88, b * W2 * 0.88, h + 3.2, 3.1, 2.8, 10, st.roof[0], 0, false)
      }
      // Глухой донжон-казначейство без нижних окон, тяжёлая решётчатая дверь
      B.box(0, 0, -0.5, L * 0.46, h + 7, W * 0.46, st.stone)
      B.merlons(0, 0, h + 6.5, L * 0.48, W * 0.48, st.stone)
      B.box(0, W * 0.23 + 0.1, 0, 2.6, 3.6, 0.22, '#241c18')
      B.banner(0, 0, h + 6.8, 4.6, '#d4aa48')
      return base + h + 11.4
    }

    if (/соборный приют/.test(n)) {
      const h = 6.2
      B.box(0, -W * 0.16, -0.4, L * 0.9, h + 0.4, W * 0.56, st.plaster[0])
      B.gable(0, -W * 0.16, h, L * 0.9, W * 0.56, 2.6, st.roof[0])
      // Передняя аркада приюта и звонница
      for (let i = -2; i <= 2; i++) B.cyl(i * (L * 0.18), W * 0.28, 0, 0.3, 3.8, 8, st.stone)
      B.box(0, W * 0.22, 3.8, L * 0.84, 0.4, 2.6, st.wall)
      B.box(-L * 0.34, -W * 0.16, h + 1.8, 1.8, 2.8, 1.8, st.stone)
      B.cyl(-L * 0.34, -W * 0.16, h + 2.8, 0.36, 0.8, 8, '#c99844', 0.2)
      B.windows(0, W * 0.12 + 0.05, 4.2, L * 0.72, 1.4, 5)
      return base + h + 4.8
    }
  }

  // ================= 4. КАЛЬТРАНСКАЯ РЕСПУБЛИКА =================
  if (ctx.style === 'kalt') {
    if (/дом чтецов/.test(n)) {
      const h = 6.4
      B.box(0, -W * 0.1, -0.5, L * 0.88, h + 0.5, W * 0.64, st.stone)
      B.gable(0, -W * 0.1, h, L * 0.88, W * 0.64, 2.8, st.roof[0])
      // Ольховая дощечка и открытая трибуна-веранда спереди
      B.box(0, W * 0.34, 0, L * 0.76, 0.5, 4.4, st.timber)
      for (const sd of [-1, 1]) B.box(sd * L * 0.34, W * 0.48, 0.5, 0.35, 3.8, 0.35, st.timber)
      B.box(0, W * 0.34, 4.3, L * 0.78, 0.3, 4.6, st.roof[1])
      // Дубовая скамья ровно на семерых выпускников
      B.box(0, W * 0.34, 0.5, 6.4, 0.55, 0.85, '#4a321e')
      B.box(0, W * 0.29, 1.05, 6.4, 0.75, 0.16, '#3b2616')
      for (let i = 0; i < 7; i++) B.box(-2.7 + i * 0.9, W * 0.34, 1.08, 0.12, 0.35, 0.65, '#3b2616')
      // Медный колокольчик судьи чтения на стойке
      B.box(0, W * 0.52, 0.5, 0.2, 3.2, 0.2, st.timber)
      B.cyl(0, W * 0.52, 2.7, 0.34, 0.65, 10, '#c87d32', 0.16)
      drawAlderPlaque(B, 0, W * 0.22 + 0.04, 3.1, 1.1)
      return base + h + 2.9
    }

    if (/первая школа/.test(n)) {
      const h = 5.4
      // Длинный дом воинов + пристройка Первой школы
      B.box(-L * 0.16, 0, -0.4, L * 0.58, h + 0.4, W * 0.72, st.stone)
      B.gable(-L * 0.16, 0, h, L * 0.58, W * 0.72, 2.4, st.roof[0])
      B.box(L * 0.26, 0.06 * W, -0.4, L * 0.34, h * 0.85 + 0.4, W * 0.6, st.plaster[0])
      B.gable(L * 0.26, 0.06 * W, h * 0.85, L * 0.34, W * 0.6, 2.0, st.roof[1])
      // Копья и щиты у дома воинов
      for (let i = 0; i < 4; i++) {
        B.cyl(-L * 0.34 + i * 1.1, W * 0.38, 0, 0.06, 3.2, 5, st.timber)
        B.cyl(-L * 0.34 + i * 1.1, W * 0.38, 1.2, 0.45, 0.12, 8, '#5a6042', 0.45, true, Math.PI / 2)
      }
      // Главная дверь школы и ольховая дощечка с первыми словами Букваря
      B.box(L * 0.26, W * 0.36 + 0.06, 0, 1.6, 2.3, 0.14, st.timber)
      drawAlderPlaque(B, L * 0.26, W * 0.36 + 0.08, 2.45, 1.15)
      B.glow(L * 0.26, W * 0.36 + 0.06, 2.9, 0.4, 0.35, 0.2)
      return base + h + 2.6
    }

    if (/очаг клана/.test(n)) {
      B.cyl(0, 0, -0.4, L * 0.46, 1.8, 8, st.stone, L * 0.38)
      B.cyl(0, 0, 1.4, L * 0.24, 0.65, 10, '#4a463a', L * 0.28)
      B.box(0, 0, 2.0, L * 0.22, 0.18, L * 0.22, '#c83416')
      B.glow(0, 0, 2.08, L * 0.18, 0.3, L * 0.18)
      ctx.glows.push(m.x, base + 2.3, m.z)
      ctx.smokeSrc.push([m.x, base + 2.8, m.z])
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.5
        B.box(Math.cos(a) * L * 0.38, Math.sin(a) * W * 0.38, 1.0, 0.85, 2.6, 0.85, st.stone, a)
      }
      return base + 3.8
    }

    if (/школа/.test(n)) {
      const h = 4.8
      B.box(0, 0, -0.4, L * 0.88, h + 0.4, W * 0.72, st.plaster[0])
      B.gable(0, 0, h, L * 0.88, W * 0.72, 2.1, st.roof[0])
      // Дверь школы и ольховая дощечка со словом над дверью (во всех поселениях 'kalt'!)
      const fv = W * 0.36 + 0.06
      B.box(0, fv, 0, 1.5, 2.15, 0.14, st.timber)
      drawAlderPlaque(B, 0, fv + 0.04, 2.25, Math.max(0.85, Math.min(1.15, L / 14)))
      B.windows(0, fv, 2.1, L * 0.68, 1.1, 2)
      B.box(-L * 0.24, fv + 1.1, 0, 1.6, 0.42, 0.55, st.timber)
      B.box(L * 0.24, fv + 1.1, 0, 1.6, 0.42, 0.55, st.timber)
      return base + h + 2.2
    }
  }

  // ================= 5. АРХИЕПИСКОПИЯ ОКРУПИЯ =================
  if (ctx.style === 'okr') {
    if (/горн капитула/.test(n)) {
      const h = 8.4
      B.box(0, -W * 0.1, -0.5, L * 0.88, h + 0.5, W * 0.64, st.stone)
      B.gable(0, -W * 0.1, h, L * 0.88, W * 0.64, 3.4, '#24242a')
      // Мощная дымовая труба-горн
      B.cyl(-L * 0.24, -W * 0.16, h, 2.1, 11.5, 10, '#36363e', 1.35)
      B.cyl(-L * 0.24, -W * 0.16, h + 11.5, 1.55, 0.5, 10, '#1e1e24')
      ctx.smokeSrc.push([B.X(-L * 0.24, -W * 0.16), base + h + 12.1, B.Z(-L * 0.24, -W * 0.16)])
      // Открытый горн на переднем фасаде: красные угли + свечение
      B.box(L * 0.14, W * 0.22, 0, 5.4, 4.6, 2.8, '#303038')
      B.box(L * 0.14, W * 0.36 + 0.05, 0.5, 3.2, 2.4, 0.6, '#b82012')
      B.glow(L * 0.14, W * 0.36 + 0.15, 0.7, 2.6, 1.9, 0.3)
      ctx.glows.push(B.X(L * 0.14, W * 0.42), base + 1.8, B.Z(L * 0.14, W * 0.42))
      // Большая наковальня капитула перед горном
      drawForgeAndAnvil(B, ctx, -L * 0.14, W * 0.38, 0, m.rot, true, 1.35)
      return base + h + 12.0
    }

    if (/кузниц/.test(n)) {
      const h = 5.2
      B.box(0, -W * 0.08, -0.4, L * 0.86, h + 0.4, W * 0.62, st.plaster[0])
      B.gable(0, -W * 0.08, h, L * 0.86, W * 0.62, 2.4, '#24242a')
      drawForgeAndAnvil(B, ctx, 0.8, W * 0.32, 0, m.rot, true, 1.0)
      B.cyl(-L * 0.26, -W * 0.1, h, 0.9, 5.4, 8, '#323238', 0.6)
      ctx.smokeSrc.push([B.X(-L * 0.26, -W * 0.1), base + h + 5.6, B.Z(-L * 0.26, -W * 0.1)])
      return base + h + 5.5
    }

    if (/храм беати|храм соланис|древний храм/.test(n)) {
      const h = 7.4
      // Ступенчатый античный стилобат древнего храма
      B.box(0, 0, -0.6, L * 0.96, 1.1, W * 0.92, st.stone)
      B.box(0, 0, 0.5, L * 0.88, 0.5, W * 0.82, '#a6a29a')
      // Целла храма внутри и массивная колоннада по периметру
      B.box(0, 0, 1.0, L * 0.62, h, W * 0.54, st.plaster[0])
      const nCols = Math.max(4, Math.round(L / 3.4))
      for (let i = 0; i < nCols; i++) {
        const cu = -L * 0.4 + (i / (nCols - 1)) * L * 0.8
        for (const sd of [-1, 1]) B.cyl(cu, sd * W * 0.36, 1.0, 0.46, h, 10, '#b8b4ac')
      }
      for (const sd of [-1, 1]) B.cyl(sd * L * 0.4, 0, 1.0, 0.46, h, 10, '#b8b4ac')
      B.box(0, 0, 1.0 + h, L * 0.86, 0.7, W * 0.78, st.stone)
      B.gable(0, 0, 1.7 + h, L * 0.86, W * 0.78, 3.0, '#24242a')
      B.glow(L * 0.31 + 0.06, 0, 2.2, 0.14, 3.0, 1.8)
      return base + h + 4.8
    }
  }

  // ================= 6. АРХИЕПАРХИЯ БУВЕЗЕОНА =================
  if (ctx.style === 'buv') {
    if (/крепость ордена пламени/.test(n)) {
      const h = 9.5
      for (const sd of [-1, 1]) {
        B.box(0, sd * W2 * 0.88, -0.8, L * 0.92, h + 0.8, 1.9, st.stone)
        B.box(sd * L2 * 0.88, 0, -0.8, 1.9, h + 0.8, W * 0.92, st.stone)
        B.merlons(0, sd * W2 * 0.88, h, L * 0.88, 0.45, st.stone)
      }
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        B.cyl(a * L2 * 0.86, b * W2 * 0.86, -0.8, 2.7, h + 4.5, 10, st.wall)
        B.roofCyl(a * L2 * 0.86, b * W2 * 0.86, h + 3.7, 3.0, 3.2, 10, st.tower, 0, false)
      }
      B.box(0, 0, -0.4, L * 0.42, h + 6, W * 0.42, st.stone)
      B.merlons(0, 0, h + 5.6, L * 0.44, W * 0.44, st.stone)
      B.banner(0, 0, h + 6.0, 5.2, '#7a2220')
      // Огненная жаровня Пламени перед воротами
      B.cyl(0, W2 * 0.96, 0, 0.7, 1.1, 8, '#383030', 0.9)
      B.glow(0, W2 * 0.96, 1.1, 0.85, 0.55, 0.85)
      ctx.glows.push(B.X(0, W2 * 0.96), base + 1.4, B.Z(0, W2 * 0.96))
      return base + h + 11.2
    }

    if (/старая ратуша.*тюрьм|ратуша/.test(n)) {
      const h = 8.4
      B.box(0, -W * 0.14, -0.5, L * 0.88, h + 0.5, W * 0.56, st.stone)
      B.gable(0, -W * 0.14, h, L * 0.88, W * 0.56, 2.8, st.roof[0])
      B.box(0, -W * 0.14, h + 2.0, 3.6, 5.5, 3.6, st.wall)
      B.roofCyl(0, -W * 0.14, h + 7.5, 2.6, 3.4, 4, st.tower, 0, false, Math.PI / 4)
      B.windows(0, W * 0.14 + 0.05, 4.6, L * 0.72, 1.8, 5)
      // Тюрьма под старой ратушей: решётчатая яма/подвал перед фасадом
      const jv = W * 0.34
      B.box(0, jv, -0.2, 6.2, 0.55, 4.4, st.stone)
      B.box(0, jv, 0.32, 4.8, 0.12, 3.2, '#0a090c')
      // Железная решётка ямы
      for (let i = -3; i <= 3; i++) B.box(i * 0.65, jv, 0.42, 0.1, 0.12, 3.2, '#24262c')
      for (let j = -1; j <= 1; j++) B.box(0, jv + j * 0.9, 0.42, 4.8, 0.12, 0.1, '#24262c')
      // Сводчатый спуск в камеру под ратушей
      B.box(-L * 0.24, W * 0.24, 0, 2.6, 2.2, 2.6, ctx.mixHex(st.stone, '#000', 0.2))
      B.box(-L * 0.24, W * 0.24 + 1.32, 0.1, 1.7, 1.9, 0.12, '#161418')
      return base + h + 10.9
    }

    if (/собор глорец|семь пастей|храм альбор|храм корин/.test(n)) {
      const h = 9.4
      B.box(0, 0, -0.5, L * 0.88, h + 0.5, W * 0.58, st.plaster[0])
      B.gable(0, 0, h, L * 0.88, W * 0.58, 3.6, st.roof[0])
      // Трансепт и башня со шпилем
      B.box(-L * 0.34, 0, h, 3.8, 8.2, 3.8, st.wall)
      B.roofCyl(-L * 0.34, 0, h + 8.2, 2.8, 4.6, 4, st.tower, 0, false, Math.PI / 4)
      B.glow(-L * 0.34 - 1.92, 0, h * 0.65, 0.12, 3.2, 2.0)
      // Ровно Семь каменных львиных пастей в стене собора
      const fv = W * 0.29
      for (let k = 0; k < 7; k++) {
        const u = -L * 0.34 + (k / 6) * L * 0.68
        drawLionMouth(B, u, fv, 2.1, 1, k < 5, 0.95)
      }
      return base + h + 12.8
    }
  }

  // ================= 7. АРХИЕПАРХИЯ ЛУПРАВЕНА =================
  if (ctx.style === 'lup') {
    if (/больница|госпиталь/.test(n)) {
      const h = 5.4
      // Белые стены больницы-странноприимного дома Ордена Чаши
      B.box(0, 0, -0.4, L * 0.9, h + 0.4, W * 0.72, '#f4f2eb')
      B.gable(0, 0, h, L * 0.9, W * 0.72, 2.4, st.roof[0])
      const fv = W * 0.36
      // Крыльцо для паломников и скамьи
      B.box(0, fv + 1.0, 0, 3.6, 0.35, 2.2, st.stone)
      B.box(0, fv + 0.08, 0.35, 1.8, 2.4, 0.12, '#4a3a2c')
      // Знак зелёной чаши над входом на белом фасаде!
      drawGreenChalice(B, 0, fv, 3.05, 1, Math.max(0.85, Math.min(1.25, L / 14)))
      B.windows(0, fv + 0.06, 2.2, L * 0.7, 1.3, 4)
      return base + h + 2.5
    }

    if (/солян/.test(n)) {
      const h = 6.0
      // Укреплённая соляная казна и вход в копи
      B.box(-L * 0.16, 0, -0.4, L * 0.56, h + 0.4, W * 0.68, st.stone)
      B.gable(-L * 0.16, 0, h, L * 0.56, W * 0.68, 2.2, st.roof[0])
      B.box(-L * 0.16, W * 0.34 + 0.08, 0, 1.8, 2.8, 0.18, '#28201a')
      // Деревянная крепь соляной штольни и соляные насыпи
      B.box(L * 0.28, 0, 0, L * 0.3, 3.6, W * 0.44, '#5a442e')
      B.box(L * 0.28, W * 0.22 + 0.06, 0, 2.2, 2.6, 0.2, '#121014')
      B.cyl(L * 0.28, W * 0.46, 0, 1.5, 1.1, 8, '#f4f4ee', 0.35)
      B.cyl(L * 0.08, W * 0.46, 0, 1.1, 0.8, 7, '#ecece4', 0.25)
      return base + h + 2.3
    }

    if (/застава/.test(n)) {
      // Первая застава дороги Витериса: караульная будка, колодец и чёрный флаг мора
      B.box(-L * 0.16, 0, -0.3, L * 0.46, 4.2, W * 0.52, '#f2efe6')
      B.gable(-L * 0.16, 0, 3.9, L * 0.46, W * 0.52, 1.7, st.roof[0])
      drawGreenChalice(B, -L * 0.16, W * 0.26, 2.2, 1, 0.72)
      B.cyl(L * 0.24, 0, 0, 1.0, 0.85, 8, st.stone)
      B.cyl(L * 0.24, 0, 0.85, 0.75, 0.05, 8, '#243a48')
      B.banner(L * 0.34, -W * 0.18, 0, 6.2, '#18181c')
      return base + 6.3
    }
  }

  // ================= 8. АРХИЕПАРХИЯ ОШОМОРИДА =================
  if (ctx.style === 'osh') {
    if (/дом святого ордена/.test(n)) {
      const h = 9.0
      B.box(0, 0, -0.5, L * 0.88, h + 0.5, W * 0.68, '#545862')
      B.merlons(0, 0, h, L * 0.9, W * 0.7, '#4a4e58')
      B.gable(0, 0, h, L * 0.84, W * 0.62, 3.0, st.roof[0])
      // Знак Святого ордена на главном фасаде — три белых столпа под общей перекладиной
      const fv = W * 0.34 + 0.1
      for (const u of [-1.5, 0, 1.5]) B.box(u, fv, 3.2, 0.75, u ? 3.4 : 4.4, 0.22, '#f4f2ec')
      B.box(0, fv, 2.9, 4.4, 0.45, 0.22, '#f4f2ec')
      B.box(0, fv - 0.02, 0, 2.4, 2.9, 0.16, '#1a181c')
      B.windows(0, fv - 0.04, 5.8, L * 0.68, 1.6, 4)
      return base + h + 3.1
    }

    if (/собор мананан|храм мананан/.test(n)) {
      const h = 8.6
      B.box(0, 0, -0.5, L * 0.88, h + 0.5, W * 0.6, '#eae8e0')
      B.gable(0, 0, h, L * 0.88, W * 0.6, 3.4, st.roof[0])
      B.box(-L * 0.34, 0, h, 3.6, 7.6, 3.6, st.stone)
      B.roofCyl(-L * 0.34, 0, h + 7.6, 2.6, 4.2, 4, st.tower, 0, false, Math.PI / 4)
      // Тёмная соборная дверь с нарисованной углём картой 11 приходов Ошомориды
      const fv = W * 0.3 + 0.08
      B.box(0, fv, 0, 3.4, 4.4, 0.24, '#241e1a')
      B.box(0, fv + 0.14, 0.5, 2.8, 3.6, 0.1, '#1a1614')
      // На двери — светлая/серая угольная схема приходов и линии дорог
      B.box(0, fv + 0.2, 2.4, 1.9, 2.2, 0.04, '#888890')
      for (let k = 0; k < 11; k++) {
        const px = -0.68 + (k % 4) * 0.44
        const py = 1.6 + Math.floor(k / 4) * 0.72
        const col = k < 7 ? '#f2f0ea' : k < 9 ? '#747880' : '#121216'
        B.box(px, fv + 0.23, py, 0.22, 0.22, 0.04, col)
      }
      B.glow(-2.2, fv + 0.25, 1.4, 0.32, 0.45, 0.32)
      B.glow(2.2, fv + 0.25, 1.4, 0.32, 0.45, 0.32)
      ctx.glows.push(B.X(0, fv + 1.2), base + 2.0, B.Z(0, fv + 1.2))
      return base + h + 11.8
    }

    if (/гарнизонная башня/.test(n)) {
      const w = Math.min(L, W) * 0.68
      const h = 13.5
      B.box(0, 0, -0.5, w + 1.2, 1.5, w + 1.2, '#444852')
      B.box(0, 0, 1.0, w, h, w, '#5e626c')
      B.merlons(0, 0, 1.0 + h, w + 0.7, w + 0.7, '#444852')
      B.roofCyl(0, 0, 1.0 + h, w * 0.56, 3.4, 4, '#22262e', 0, false, Math.PI / 4)
      B.banner(0, 0, 4.4 + h, 3.6, '#f0eee8')
      // Три столпа ордена на гарнизонной башне и узкие бойницы
      const fv = w / 2 + 0.08
      for (const u of [-0.65, 0, 0.65]) B.box(u, fv, h * 0.56, 0.34, u ? 1.6 : 2.1, 0.14, '#f0eee8')
      B.box(0, fv, h * 0.54, 1.9, 0.24, 0.14, '#f0eee8')
      B.glow(0, fv, h * 0.28, 0.45, 1.1, 0.12)
      return base + h + 8.0
    }
  }

  return null
}

/** Найти ближайшее к площади/центру свободное ребро фасада здания; +v смотрит строго наружу */
function pickFrontEdge(ctx: CityCustomCtx, poly: P2[]): { a: P2; b: P2; nx: number; nz: number; len: number } | null {
  if (poly.length < 3) return null
  const orient = ctx.areaOf(poly) > 0 ? 1 : -1
  const aim = ctx.squares[0] ? ctx.centerOf(ctx.squares[0]) : ctx.center
  let best: { a: P2; b: P2; nx: number; nz: number; len: number; score: number } | null = null
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len < 1.6) continue
    const nx = ((b[1] - a[1]) / len) * orient
    const nz = (-(b[0] - a[0]) / len) * orient
    const mx = (a[0] + b[0]) / 2
    const mz = (a[1] + b[1]) / 2
    if (ctx.gridAt(mx + nx * 1.1, mz + nz * 1.1) > 0) continue
    const dot = (aim[0] - mx) * nx + (aim[1] - mz) * nz
    const score = len + (dot > 0 ? 3 : 0)
    if (!best || score > best.score) best = { a, b, nx, nz, len, score }
  }
  return best
}

/** Проверить точку для установки придорожной заставы */
function findRoadGateSpot(ctx: CityCustomCtx): { x: number; z: number; dx: number; dz: number; w: number } | null {
  const rd = ctx.roads[0]
  if (!rd || rd.r.length < 2) return null
  const pts = rd.r
  let best: { x: number; z: number; dx: number; dz: number; w: number; dC: number } | null = null
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    const segL = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (segL < 4) continue
    const dx = (b[0] - a[0]) / segL
    const dz = (b[1] - a[1]) / segL
    const mx = (a[0] + b[0]) / 2
    const mz = (a[1] + b[1]) / 2
    if (mx < 10 || mz < 10 || mx > ctx.W - 10 || mz > ctx.H - 10) continue
    if (ctx.gridAt(mx, mz) !== 0 || ctx.heightAt(mx, mz) < 0.2) continue
    const nx = -dz
    const nz = dx
    const sideOff = rd.w / 2 + 2.4
    if (ctx.gridAt(mx + nx * sideOff, mz + nz * sideOff) !== 0) continue
    if (ctx.gridAt(mx - nx * sideOff, mz - nz * sideOff) !== 0) continue
    const dC = Math.hypot(mx - ctx.center[0], mz - ctx.center[1])
    if (dC < ctx.radius * 0.45 || dC > ctx.radius * 1.25) continue
    if (!best || dC > best.dC) best = { x: mx, z: mz, dx, dz, w: rd.w, dC }
  }
  if (!best) return null
  return { x: best.x, z: best.z, dx: best.dx, dz: best.dz, w: best.w }
}

/**
 * Дополнительные детали городов 8 старых стран Лоры, не привязанные к одному landmark-слоту.
 */
export function buildCountryFeatures(ctx: CityCustomCtx): void {
  const slug = slugOf(ctx)

  // --- 1. Шеша: копейные стойки у комендатур полков ---
  if (ctx.style === 'she') {
    for (const [idx, nm] of ctx.marks) {
      if (!/комендатура/i.test(nm)) continue
      const b = ctx.blds[idx]
      if (!b) continue
      const e = pickFrontEdge(ctx, b.r)
      if (!e) continue
      const mx = (e.a[0] + e.b[0]) / 2 + e.nx * 1.3
      const mz = (e.a[1] + e.b[1]) / 2 + e.nz * 1.3
      if (ctx.gridAt(mx, mz) !== 0) continue
      const rot = Math.atan2(-e.nx, e.nz)
      const B = makeBuilder(ctx, mx, mz, ctx.heightAt(mx, mz), rot)
      B.box(0, 0, 0, 2.2, 0.35, 0.55, ctx.st.stone)
      for (const u of [-0.7, 0, 0.7]) B.cyl(u, 0, 0.35, 0.05, 2.8, 5, ctx.st.timber)
      B.banner(1.2, 0, 0, 3.6, '#5a1a1a')
      ctx.blockProp(mx, mz, 1.4)
    }
  }

  // --- 2. Вуфинская Республика: тихая тёмная бухта Гранино без маяка и без фонарей у воды ---
  if (ctx.style === 'vuf' && slug === 'granino') {
    // Гасим точечные свечения фонарей вокруг бухты и на краю селения
    const keep: number[] = []
    for (let i = 0; i + 2 < ctx.glows.length; i += 3) {
      const gx = ctx.glows[i]
      const gz = ctx.glows[i + 2]
      if (Math.hypot(gx - ctx.center[0], gz - ctx.center[1]) < ctx.radius * 0.55) {
        keep.push(gx, ctx.glows[i + 1], gz)
      }
    }
    ctx.glows.length = 0
    ctx.glows.push(...keep)
  }

  // --- 3. Окрупия: чёрные пятна старых костров 979 г. на площади и кузни у храмов ---
  if (ctx.style === 'okr') {
    if (OKR_ASH_SLUGS.has(slug) && ctx.squares.length) {
      const sq = ctx.squares[0]
      const [sx, sz] = ctx.centerOf(sq)
      const ax = sx + 4.4
      const az = sz - 3.6
      if (ctx.gridAt(ax, az) === 0) {
        const y = ctx.heightAt(ax, az)
        const B = makeBuilder(ctx, ax, az, y, 0.4)
        B.cyl(0, 0, 0.02, 2.8, 0.06, 14, '#161418')
        B.cyl(0.2, 0.1, 0.07, 1.9, 0.04, 10, '#2a262c')
        B.box(-0.5, 0.2, 0.06, 0.22, 1.5, 0.22, '#1c181a', 0.15)
        B.box(0.6, -0.4, 0.06, 1.4, 0.14, 0.18, '#221e20', 0.7)
        ctx.blockProp(ax, az, 2.2)
      }
    }
    if (slug !== 'miseriora') {
      for (const [idx, nm] of ctx.marks) {
        if (!/храм/i.test(nm)) continue
        const b = ctx.blds[idx]
        if (!b) continue
        const e = pickFrontEdge(ctx, b.r)
        if (!e) continue
        const fx = (e.a[0] + e.b[0]) / 2 + e.nx * 2.2
        const fz = (e.a[1] + e.b[1]) / 2 + e.nz * 2.2
        if (ctx.gridAt(fx, fz) !== 0) continue
        const rot = Math.atan2(-e.nx, e.nz)
        const B = makeBuilder(ctx, fx, fz, ctx.heightAt(fx, fz), rot)
        drawForgeAndAnvil(B, ctx, 0, 0, 0, rot, false, 0.75)
        ctx.blockProp(fx, fz, 1.6)
        break
      }
    }
  }

  // --- 4. Бувезеона: каменные львиные пасти на стенах всех соборов/храмов ---
  if (ctx.style === 'buv' && slug !== 'gloretsiya' && slug !== 'albora' && slug !== 'korina') {
    for (const [idx, nm] of ctx.marks) {
      if (!/храм|собор/i.test(nm)) continue
      const b = ctx.blds[idx]
      if (!b) continue
      const e = pickFrontEdge(ctx, b.r)
      if (!e) continue
      const mx = (e.a[0] + e.b[0]) / 2
      const mz = (e.a[1] + e.b[1]) / 2
      const rot = Math.atan2(-e.nx, e.nz)
      const B = makeBuilder(ctx, mx, mz, ctx.heightAt(mx, mz), rot)
      drawLionMouth(B, -0.9, 0, 1.7, 1, true, 0.72)
      drawLionMouth(B, 0.9, 0, 1.7, 1, false, 0.72)
    }
  }

  // --- 5. Луправен: шлагбаум-застава через дорогу на 6 поселениях паломнической дороги ---
  if (ctx.style === 'lup' && LUP_ROAD.has(slug)) {
    const spot = findRoadGateSpot(ctx)
    if (spot) {
      const rot = Math.atan2(spot.dz, spot.dx)
      const y = ctx.heightAt(spot.x, spot.z)
      const B = makeBuilder(ctx, spot.x, spot.z, y, rot)
      const roadW = Math.max(4.4, Math.min(8.5, spot.w))
      const half = roadW / 2 + 0.55

      // Опорный столб шлагбаума (слева) и стойка-рогатина (справа)
      B.box(0, -half, 0, 0.45, 2.2, 0.45, ctx.st.stone)
      B.box(0, half, 0, 0.36, 1.5, 0.36, ctx.st.stone)
      // Полосатый брус-шлагбаум поперёк дороги
      const segs = 7
      const segLen = (half * 2 + 0.6) / segs
      for (let i = 0; i < segs; i++) {
        const sv = -half + (i + 0.5) * segLen
        B.box(0, sv, 1.12, 0.24, 0.22, segLen * 0.98, i % 2 === 0 ? '#f4f0e4' : '#202a24')
      }
      // Противовес на левом конце бруса
      B.box(0, -half - 0.75, 1.05, 0.48, 0.44, 0.6, '#3b3228')

      // Караульная будка у обочины дороги
      const bv = half + 1.75
      B.box(0.6, bv, 0, 2.4, 2.5, 2.2, '#f2efe6')
      B.gable(0.6, bv, 2.5, 2.4, 2.2, 1.1, ctx.st.roof[0])
      B.box(0.6, bv - 1.14, 1.1, 0.75, 0.8, 0.08, '#242a2e')
      drawGreenChalice(B, 0.6, bv - 1.12, 1.95, -1, 0.52)

      // У Витериса (первая застава дороги) — колодец и чёрный флаг мора
      if (slug === 'viteris') {
        B.cyl(-1.4, -half - 1.5, 0, 0.68, 0.72, 8, ctx.st.stone)
        B.banner(1.8, bv + 0.8, 0, 4.8, '#16161a')
      }
      ctx.blockProp(B.X(0.6, bv), B.Z(0.6, bv), 1.8)
      ctx.blockProp(B.X(0, -half), B.Z(0, -half), 1.0)
    }
  }

  // --- 6. Ошоморид: меченые углём/известью двери приходов во всех 11 поселениях ---
  if (ctx.style === 'osh') {
    const parish = OSH_PARISH[slug] ?? 'white'
    const markCol = parish === 'white' ? '#f2f0e8' : parish === 'gray' ? '#7a7e86' : '#141418'
    for (const [idx, nm] of ctx.marks) {
      if (!/храм|собор|часовн/i.test(nm) || slug === 'mananana') continue
      const b = ctx.blds[idx]
      if (!b) continue
      const e = pickFrontEdge(ctx, b.r)
      if (!e) continue
      const mx = (e.a[0] + e.b[0]) / 2
      const mz = (e.a[1] + e.b[1]) / 2
      const rot = Math.atan2(-e.nx, e.nz)
      const B = makeBuilder(ctx, mx, mz, ctx.heightAt(mx, mz), rot)
      // Тёмная дверь церкви на стене и яркая известковая/угольная/серая метка прихода на ней
      B.box(0, 0.06, 0, 1.55, 2.4, 0.14, '#2a221c')
      B.box(0, 0.15, 0.85, 0.9, 0.34, 0.06, markCol)
      B.box(0, 0.15, 1.25, 0.3, 1.0, 0.06, markCol)
      // В чёрных приходах — также метки на наличнике и стяг гарнизона
      if (parish === 'black') {
        B.box(-0.92, 0.12, 0.1, 0.16, 2.3, 0.1, '#141418')
        B.box(0.92, 0.12, 0.1, 0.16, 2.3, 0.1, '#141418')
      }
    }
  }
}
