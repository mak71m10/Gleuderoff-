import type { CityCustomCtx, CustomMonInfo, P2 } from './customCtx'

const slugOfSeed = (seedName: string): string => seedName.replace(/^map-city-/, '').toLowerCase()

const isMoraen = (s: string, n: string): boolean => s === 'moraen' || /ночная курия/i.test(n)
const isSumutaTemple = (s: string, n: string): boolean => (s === 'sumuta' && /храм/i.test(n)) || /новый храм тьмы/i.test(n)
const isWaterBooth = (s: string, n: string): boolean => (s === 'sumuta' && /будка/i.test(n)) || /водяная будка/i.test(n)
const isGluhuta = (s: string, n: string): boolean => (s === 'gluhuta' && /святилищ|храм/i.test(n)) || /святилище глухуты|семи ниш/i.test(n)
const isEmptyPillar = (s: string, n: string): boolean => (s === 'mgloen' && /столб/i.test(n)) || /пустой столб/i.test(n)
const isCaravanserai = (s: string, n: string): boolean => (s === 'mgloen' && /караван/i.test(n)) || /караван-сарай/i.test(n)
const isBarracks = (s: string, n: string): boolean => (s === 'gluhan' && /казарм/i.test(n)) || /имперская казарма/i.test(n)
const isCemetery = (s: string, n: string): boolean => (s === 'gluhan' && /кладбищ/i.test(n)) || /кладбище глухани/i.test(n)
const isLilithHouse = (s: string, n: string): boolean => (s === 'skorbila' && /лилит|танц/i.test(n)) || /дом танцев лилит/i.test(n)
const isChangers = (s: string, n: string): boolean => (s === 'skorbila' && /менял/i.test(n)) || /ряд менял/i.test(n)
const isWellGuild = (s: string, n: string): boolean => (s === 'mglola' && /мастер|колодез/i.test(n)) || /двор колодезных мастеров/i.test(n)
const isRopeYard = (s: string, n: string): boolean => (s === 'mglola' && /склад|канат|ворот/i.test(n)) || /склад канатов/i.test(n)
const isMarbleYard = (s: string, n: string): boolean => (s === 'voiuta' && /мрамор|склад/i.test(n)) || /склад т[её]много мрамора/i.test(n)
const isSaltPans = (s: string, n: string): boolean => ((s === 'moroische' || s === 'moroishche') && /варниц/i.test(n)) || /соляные варницы/i.test(n)
const isBitterWell = (s: string, n: string): boolean => ((s === 'moroische' || s === 'moroishche') && /горьк/i.test(n)) || /горький колодец/i.test(n)
const isSilentDrill = (s: string, n: string): boolean => (s === 'gluhala' && /плац/i.test(n)) || /плац тихой стражи/i.test(n)

export function customMonSize(name: string, _N: number, style: string): [number, number] | null {
  if (style !== 'dctm') return null
  if (/новый храм тьмы/i.test(name)) return [36, 34]
  if (/ночная курия/i.test(name)) return [28, 24]
  if (/святилище глухуты|семи ниш/i.test(name)) return [30, 18]
  if (/пустой столб/i.test(name)) return [16, 16]
  if (/караван-сарай/i.test(name)) return [34, 24]
  if (/имперская казарма/i.test(name)) return [32, 24]
  if (/кладбище глухани/i.test(name)) return [36, 28]
  if (/дом танцев лилит/i.test(name)) return [26, 20]
  if (/ряд менял/i.test(name)) return [26, 16]
  if (/двор колодезных мастеров/i.test(name)) return [28, 22]
  if (/склад канатов/i.test(name)) return [24, 16]
  if (/склад т[её]много мрамора/i.test(name)) return [32, 16]
  if (/соляные варницы/i.test(name)) return [26, 20]
  if (/горький колодец/i.test(name)) return [14, 14]
  if (/водяная будка/i.test(name)) return [14, 12]
  if (/плац тихой стражи/i.test(name)) return [30, 24]
  if (/колодец духов|сол[её]ный колодец/i.test(name)) return [14, 14]
  return null
}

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
  const roof = (u: number, v: number, dy: number, su: number, sy: number, sv: number, col: string, extraRot = 0): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).roof.box(wx, m.y + dy, wz, su, sy, sv, col, m.rot + extraRot)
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
  return { X, Z, box, roof, cyl, glow, blockArea }
}

/** Палитра материалов Церкви Тьмы */
function pal(ctx: CityCustomCtx) {
  return {
    brick: ctx.st.wall,
    brickDark: ctx.mixHex(ctx.st.wall, '#1a1210', 0.28),
    clay: ctx.st.plaster[0],
    clayMid: ctx.st.plaster[2],
    clayDark: ctx.st.plaster[3],
    marble: '#242026',
    marbleMid: '#342e38',
    marbleLight: '#4c4452',
    timber: ctx.st.timber,
    plank: '#6d4e31',
    mat: '#b89a64',
    rope: '#a88c5c',
    salt: '#e8e4da',
    blackWater: '#040406',
    stone: ctx.st.stone,
  }
}

/** Рисует закрытый или открытый пустынный колодец с 7 черепками на каменном венце */
function drawShardWell(
  ctx: CityCustomCtx,
  wx: number,
  wz: number,
  y: number,
  seed: number,
  opts: { radius?: number; bitter?: boolean; ringOnly?: boolean; fillId?: number } = {}
): void {
  const P = pal(ctx)
  const ch = ctx.chunkAt(wx, wz)
  const R = opts.radius ?? 1.58
  const wallH = 0.96
  const SHARDS = ['#a44c34', '#c28252', '#7a3d2b', '#d4a672', '#5c362a', '#965c3e', '#b27048']

  // Каменная отмостка у подножия
  ch.solid.cyl(wx, y - 0.15, wz, R + 0.65, 0.28, 12, ctx.mixHex(P.stone, '#000', 0.22))

  if (!opts.ringOnly) {
    // Основной каменный колодец
    ch.solid.cyl(wx, y + 0.12, wz, R, wallH, 12, P.stone)
    // Тёмная глубина или горько-зелёная соляная вода внутри
    ch.solid.cyl(wx, y + wallH + 0.08, wz, R * 0.72, 0.04, 12, opts.bitter ? '#2d3a2c' : '#101316')
    if (opts.bitter) {
      ch.solid.cyl(wx, y + wallH + 0.09, wz, R * 0.92, 0.04, 12, P.salt)
    }
  } else {
    // На малой площади: перекрываем стандартную синюю воду тёмным диском и наращиваем каменный венец по краю
    ch.solid.cyl(wx, y + 0.93, wz, 0.98, 0.04, 10, '#101316')
  }

  // Каменный венец из 12 отдельных камней по кругу + 7 вмазанных черепков сверху
  const ringR = opts.ringOnly ? 1.44 : R * 0.86
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.15
    const sx = wx + Math.cos(a) * ringR
    const sz = wz + Math.sin(a) * ringR
    ch.solid.box(sx, y + (opts.ringOnly ? 0.78 : wallH), sz, (2 * Math.PI * ringR) / 12 + 0.06, 0.28, 0.42, i % 2 ? P.stone : P.marbleMid, a + Math.PI / 2)
  }

  // Семь черепков на каменном венце (углы смещены от 0 и PI, чтобы не пересекаться со стойками малого колодца)
  const shardAngles = [0.42, 1.05, 1.62, 2.25, 3.62, 4.48, 5.45]
  const topY = y + (opts.ringOnly ? 1.06 : wallH + 0.26)
  for (let i = 0; i < 7; i++) {
    const a = shardAngles[i] + (seed % 5) * 0.03
    const sx = wx + Math.cos(a) * ringR
    const sz = wz + Math.sin(a) * ringR
    ch.solid.box(sx, topY, sz, 0.34, 0.09, 0.26, SHARDS[i], a + (i % 3) * 0.45)
  }

  if (!opts.ringOnly && !opts.bitter) {
    // Низкая деревянная перекладина с воротом и глиняный кувшин рядом (без яркой навесной крыши)
    for (const sd of [-1, 1]) {
      ch.solid.box(wx + sd * (R + 0.08), y + 0.12, wz, 0.16, 2.05, 0.16, P.timber)
    }
    ch.solid.box(wx, y + 2.1, wz, R * 2 + 0.45, 0.18, 0.18, P.timber)
    ch.solid.cyl(wx, y + 1.85, wz, 0.2, 0.9, 8, P.rope, 0.2, true, Math.PI / 2)
    ch.solid.cyl(wx + R + 0.48, y + 0.12, wz + 0.45, 0.22, 0.52, 8, P.clay, 0.14)
  }

  if (opts.bitter) {
    // Сухой сломанный колышек и перевёрнутая бадья у горького колодца
    ch.solid.cyl(wx + R + 0.45, y + 0.12, wz - 0.35, 0.28, 0.42, 8, P.timber, 0.24)
    ch.solid.box(wx, y + wallH + 0.28, wz, R * 1.4, 0.1, 0.22, P.timber, 0.4)
  }

  if (opts.fillId !== undefined) {
    ctx.fillLine([[wx - 0.1, wz], [wx + 0.1, wz]], R * 2.4, opts.fillId)
  } else {
    ctx.blockProp(wx, wz, R + 0.7)
  }
}

/** Палатка паломников */
function drawTent(ctx: CityCustomCtx, x: number, y: number, z: number, rot: number, w: number, d: number, h: number, col: string): void {
  const ch = ctx.chunkAt(x, z)
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  ch.solid.box(x, y - 0.2, z, w, 0.75, d, col, rot)
  ch.roof.cyl(x, y + 0.55, z, Math.max(w, d) * 0.68, h, 4, ctx.mixHex(col, '#000', 0.14), 0, false, rot + Math.PI / 4)
  // Колышки у входа
  ch.solid.box(x + c * (w * 0.52), y - 0.1, z + s * (w * 0.52), 0.1, 0.9, 0.1, ctx.st.timber)
}

/** Мораен: Ночная курия — глухие внешние стены без уличных окон и закрытый колодец Чёрной воды внутри двора */
function buildMoraenCuria(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(20, m.L)
  const W = Math.max(18, m.W)
  const wingW = 4.6
  const wallH = 8.4

  // Мощный каменный цоколь под весь замкнутый двор
  box(0, 0, -1.2, L + 1.4, 1.9, W + 1.4, P.marble)
  // Вымостка внутреннего двора
  box(0, 0, 0.68, L - wingW * 1.6, 0.14, W - wingW * 1.6, P.stone)

  // Глухие наружные крылья (левое/правое/заднее/фасадное)
  for (const sd of [-1, 1]) {
    box(sd * (L / 2 - wingW / 2), 0, 0.7, wingW, wallH, W, P.brick)
    box(sd * (L / 2 - wingW / 2), 0, 0.7 + wallH, wingW + 0.3, 0.45, W + 0.3, P.brickDark)
    // Плотные глухие контрфорсы снаружи — без единого окна!
    const nBut = ctx.mobile ? 3 : 4
    for (let k = 0; k < nBut; k++) {
      const vv = -W * 0.38 + (k / Math.max(1, nBut - 1)) * W * 0.76
      box(sd * (L / 2 + 0.25), vv, 0.2, 0.75, wallH * 0.88, 0.95, P.brickDark)
    }
  }
  // Задний главный корпус (-v) и высокая глухая башня архива
  box(0, -W / 2 + wingW / 2, 0.7, L - wingW * 2 + 0.2, wallH + 1.4, wingW, P.brick)
  box(0, -W / 2 + wingW / 2, 0.7 + wallH + 1.4, L - wingW * 2 + 0.4, 0.45, wingW + 0.3, P.brickDark)
  const bSize = Math.min(7.5, L * 0.28)
  box(0, -W / 2 + wingW / 2, 0.7 + wallH + 1.4, bSize, 6.2, bSize, P.brickDark)
  box(0, -W / 2 + wingW / 2, 0.7 + wallH + 7.6, bSize + 0.6, 0.5, bSize + 0.6, P.marble)

  // Фасадное крыло (+v): глухие стены и окованные тёмные ворота без факелов и уличных окон
  const gateW = 3.4
  const segL = (L - wingW * 2 - gateW) / 2
  for (const sd of [-1, 1]) {
    box(sd * (gateW / 2 + segL / 2), W / 2 - wingW / 2, 0.7, segL, wallH, wingW, P.brick)
  }
  box(0, W / 2 - wingW / 2, 0.7 + 4.4, gateW + 0.4, wallH - 4.4, wingW, P.brick)
  box(0, W / 2 - wingW / 2, 0.7 + wallH, L - wingW * 2 + 0.4, 0.45, wingW + 0.3, P.brickDark)
  // Глухие закрытые створки ворот со стороны улицы (+v)
  box(0, W / 2 + 0.08, 0.7, gateW, 4.3, 0.32, P.timber)
  box(0, W / 2 + 0.14, 0.7 + 4.3, gateW + 1.2, 0.7, 0.45, P.marbleMid)

  // Окна писцов смотрят ТОЛЬКО ВНУТРЬ ДВОРА!
  const inU = L / 2 - wingW - 0.04
  const inV = W / 2 - wingW - 0.04
  const floors = [2.4, 5.4]
  for (const fy of floors) {
    const wCount = ctx.mobile ? 2 : 3
    for (let k = 0; k < wCount; k++) {
      const vz = -inV * 0.55 + (k / Math.max(1, wCount - 1)) * inV * 1.1
      for (const sd of [-1, 1]) {
        if ((k + Math.round(fy)) % 2 === 0) glow(sd * inU, vz, fy, 0.08, 1.35, 0.8)
        else box(sd * inU, vz, fy, 0.08, 1.35, 0.8, '#1a1a20')
      }
    }
    for (let k = -1; k <= 1; k++) {
      const ux = k * (inU * 0.48)
      if ((k + 2) % 2 === 0) glow(ux, -inV, fy, 0.85, 1.35, 0.08)
      else box(ux, -inV, fy, 0.85, 1.35, 0.08, '#1a1a20')
    }
  }

  // Закрытый колодец Чёрной воды прямо в центре внутреннего двора!
  const wr = Math.min(2.4, Math.min(inU, inV) * 0.36)
  cyl(0, 0.3, 0.78, wr + 0.45, 0.25, 8, P.marbleMid)
  cyl(0, 0.3, 1.03, wr, 1.15, 8, P.marble)
  // Несветоотражающая чёрная гладь (матовый почти абсолютно чёрный слой без блеска)
  cyl(0, 0.3, 2.02, wr * 0.72, 0.04, 8, P.blackWater)
  // Закрытая мраморная решётка/плита-навес над колодцем (показывает, что доступ закрыт)
  for (const a of [0.78, 2.35, 3.92, 5.5]) {
    box(Math.cos(a) * (wr * 0.86), 0.3 + Math.sin(a) * (wr * 0.86), 2.18, 0.34, 2.3, 0.34, P.marbleMid)
  }
  box(0, 0.3, 2.22, wr * 1.45, 0.14, wr * 1.45, '#19161b')
  box(0, 0.3, 4.48, wr * 1.95, 0.42, wr * 1.95, P.marble)
  cyl(0, 0.3, 4.9, wr * 1.3, 1.1, 4, P.marbleMid, 0, false, Math.PI / 4)

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + wallH + 8.5
}

/** Сумута: Новый храм Тьмы — 6 ярусов из 7, леса, вороты-лебёдки, блоки под рогожей, палатки */
function buildNewTempleSumuta(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { X, Z, box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(16, m.L)
  const W = Math.max(16, m.W)
  const baseSide = Math.min(L, W) * 0.64
  const hTier = 2.45
  const shiftV = -W * 0.08 // Сдвиг к -v, чтобы перед +v осталось место под блоки 7-го яруса под рогожей

  // Утрамбованная каменная площадка стройки
  box(0, 0, -1.4, L + 1.5, 1.85, W + 1.5, P.stone)

  // Ровно 6 ярусов тёмного мрамора (седьмого яруса нет!)
  let topY = 0.45
  let topSide = baseSide
  for (let t = 0; t < 6; t++) {
    const side = Math.max(4.5, baseSide - t * (baseSide * 0.115))
    const col = t % 2 ? P.marble : P.marbleMid
    box(0, shiftV, topY, side, hTier, side, col)
    // Мраморный карниз и пилястры
    box(0, shiftV, topY + hTier - 0.25, side + 0.35, 0.25, side + 0.35, P.marbleLight)
    // Угловые контрфорсы на нижних ярусах
    if (t < 4) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        box(sx * (side / 2), shiftV + sz * (side / 2), topY, 0.7, hTier, 0.7, P.marbleLight)
      }
    }
    topY += hTier
    topSide = side
  }

  // Парадная недостроенная лестница на фасаде (+v)
  const stairW = Math.min(4.2, baseSide * 0.24)
  for (let t = 0; t < 5; t++) {
    const s = Math.max(4.5, baseSide - t * (baseSide * 0.115))
    box(0, shiftV + s / 2 + 0.75, 0.45 + t * hTier, stairW, hTier * 0.92, 1.5, P.marbleMid)
  }

  // Наверху 6-го яруса: открытая плоская площадка под незаложенный 7-й ярус, дощатые настилы и камни
  box(0, shiftV, topY, topSide * 0.85, 0.12, topSide * 0.85, P.plank)
  box(-topSide * 0.2, shiftV - topSide * 0.15, topY + 0.12, 1.5, 1.1, 1.2, P.marbleLight)
  box(topSide * 0.18, shiftV + topSide * 0.12, topY + 0.12, 1.3, 0.9, 1.1, P.marble)

  // Деревянные леса по периметру вокруг ярусов 1–5
  const scafH = hTier * 5.2
  const scafR = baseSide / 2 + 1.25
  const nPosts = ctx.mobile ? 4 : 6
  for (const side of [
    { u0: -scafR, v0: -scafR, u1: scafR, v1: -scafR },
    { u0: -scafR, v0: -scafR, u1: -scafR, v1: scafR },
    { u0: scafR, v0: -scafR, u1: scafR, v1: scafR },
  ]) {
    for (let k = 0; k <= nPosts; k++) {
      const f = k / nPosts
      const pu = side.u0 + (side.u1 - side.u0) * f
      const pv = side.v0 + (side.v1 - side.v0) * f
      box(pu, shiftV + pv, 0.45, 0.2, scafH, 0.2, P.timber)
    }
    const cx = (side.u0 + side.u1) / 2
    const cz = (side.v0 + side.v1) / 2
    const isU = Math.abs(side.u1 - side.u0) > 0.1
    const len = scafR * 2
    for (let lv = 1; lv <= 5; lv++) {
      const ly = 0.45 + lv * hTier - 0.15
      box(cx, shiftV + cz, ly, isU ? len : 1.35, 0.14, isU ? 1.35 : len, P.plank)
    }
  }

  // Вороты-лебёдки на вершине 6-го яруса со свисающими мраморными блоками на канатах
  const cranes = [
    { u: topSide * 0.42, v: topSide * 0.35, ang: 0.55, hangY: 0.45 + hTier * 2.5 },
    { u: -topSide * 0.42, v: -topSide * 0.15, ang: -2.4, hangY: 0.45 + hTier * 3.1 },
  ]
  for (const cr of cranes) {
    const dx = Math.cos(cr.ang)
    const dz = Math.sin(cr.ang)
    // Опорная рама лебёдки и барабан ворота наверху 6-го яруса
    box(cr.u, shiftV + cr.v, topY + 0.12, 0.3, 2.2, 0.3, P.timber)
    cyl(cr.u - dx * 0.5, shiftV + cr.v - dz * 0.5, topY + 0.9, 0.26, 1.0, 8, P.plank, 0.26, true, cr.ang + Math.PI / 2)
    // Выступающая стрела крана
    box(cr.u + dx * 1.9, shiftV + cr.v + dz * 1.9, topY + 2.2, 4.4, 0.24, 0.24, P.timber, cr.ang)
    // Канат вниз и свисающий тёмно-мраморный блок
    const bx = cr.u + dx * 3.8
    const bz = cr.v + dz * 3.8
    const ropeLen = topY + 2.2 - cr.hangY
    box(bx, shiftV + bz, cr.hangY, 0.08, ropeLen, 0.08, P.rope)
    box(bx, shiftV + bz, cr.hangY - 1.15, 1.4, 1.15, 1.1, P.marble)
  }

  // Блоки 7-го яруса под рогожей на земле перед стройкой (+v)
  const yardV = shiftV + baseSide / 2 + 2.8
  for (let row = 0; row < 2; row++) {
    for (let k = -2; k <= 2; k++) {
      if (row === 0 && k === 0) continue // проход к лестнице
      const bu = k * 2.35
      const bv = yardV + row * 2.2
      if (Math.abs(bu) > L / 2 - 1.2 || bv > W / 2 - 0.8) continue
      box(bu, bv, 0.45, 1.65, 1.05, 1.25, k % 2 ? P.marble : P.marbleMid)
      // Рогожа поверх мраморных блоков
      box(bu, bv, 1.48, 1.75, 0.18, 1.35, P.mat, (k + row) * 0.08)
    }
  }

  // По 2 палатки паломников на углах стройплощадки и бочки воды водоносов у лесов
  for (const sx of [-1, 1]) {
    const tx = sx * (L / 2 - 2.3)
    const tz = W / 2 - 2.4
    drawTent(ctx, X(tx, tz), m.y + 0.45, Z(tx, tz), m.rot + sx * 0.4, 2.4, 2.2, 1.2, '#7d6b52')
    cyl(sx * (baseSide / 2 + 2.1), shiftV + baseSide * 0.25, 0.45, 0.36, 0.9, 8, P.plank)
  }
  glow(0, shiftV + baseSide / 2 + 0.1, 1.4, 0.5, 0.7, 0.12, 0, true)

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + topY + 3.2
}

/** Водяная будка в Сумуте: будка водоносов стройки с кадками и ящиком свечей */
function buildWaterBooth(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(6, m.L)
  const W = Math.max(5.5, m.W)
  box(0, 0, -1, L + 1.2, 1.35, W + 1.2, P.stone)
  box(-L * 0.12, 0, 0.35, L * 0.65, 3.2, W * 0.76, P.clay)
  box(-L * 0.12, 0, 3.55, L * 0.72, 0.3, W * 0.84, P.timber)
  // Открытый навес с кадками воды и коромыслами
  box(L * 0.28, 0, 2.75, L * 0.34, 0.18, W * 0.76, P.plank)
  for (const sz of [-1, 1]) box(L * 0.42, sz * W * 0.3, 0.35, 0.22, 2.4, 0.22, P.timber)
  for (let k = 0; k < 3; k++) cyl(L * 0.28, -W * 0.22 + k * (W * 0.22), 0.35, 0.42, 0.85, 8, P.plank)
  // Ящик свечей с тёплым огоньком в углу будки
  box(L * 0.14, W * 0.24, 0.35, 0.75, 0.55, 0.55, P.timber)
  glow(L * 0.14, W * 0.24, 0.9, 0.28, 0.35, 0.28, 0, true)
  blockArea(-L / 2, 0, L / 2, 0, W + 1)
  return m.y + 4.5
}

/** Глухута: старое святилище с семью нишами под одной крышей и лампадами в нишах */
function buildGluhutaShrine(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(15, m.L)
  const W = Math.max(9, m.W)
  const h = 5.2

  // Ступенчатый каменный стилобат
  box(0, 0, -1.2, L + 1.8, 1.75, W + 2.4, P.stone)
  box(0, W * 0.48, -0.8, L + 0.6, 1.15, 1.6, P.marbleMid)
  // Глухая задняя стена и боковые торцы
  box(0, -W * 0.18, 0.55, L, h, W * 0.54, P.brickDark)
  for (const sd of [-1, 1]) {
    box(sd * (L / 2 - 0.65), W * 0.25, 0.55, 1.3, h, W * 0.42, P.brickDark)
  }
  // Единая тяжеловесная плоская/пологая крыша над всеми 7 нишами
  box(0, W * 0.04, 0.55 + h, L + 1.0, 0.65, W + 0.8, P.marble)
  box(0, W * 0.04, 1.2 + h, L - 0.6, 0.5, W - 0.8, P.marbleMid)

  // Ровно 7 ниш вдоль фасада (+v), разделённых 8 каменными пилонами, и лампады в каждой нише
  const innerL = L - 2.6
  for (let p = 0; p <= 7; p++) {
    const pu = -innerL / 2 + (p / 7) * innerL
    box(pu, W * 0.41, 0.55, 0.65, h, 0.85, P.marbleLight)
  }
  const nicheSpan = innerL / 7
  for (let k = 0; k < 7; k++) {
    const nu = -innerL / 2 + (k + 0.5) * nicheSpan
    // Тёмная задняя стенка ниши, каменный алтарик-камень и горящая лампада
    box(nu, W * 0.12, 0.55, nicheSpan * 0.72, 1.15, 0.9, P.marble)
    cyl(nu, W * 0.26, 1.7, 0.24, 0.7, 6, P.marbleMid)
    glow(nu, W * 0.28, 2.4, 0.28, 0.42, 0.28, 0, k % 2 === 0)
  }

  blockArea(-L / 2, 0, L / 2, 0, W + 2)
  return m.y + h + 2.2
}

/** Мглоен: Пустой столб на базаре, возле которого не говорят громко */
function buildEmptyPillar(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { cyl, box, blockArea } = makeLocal(ctx, m)
  const R = Math.min(4.6, Math.min(m.L, m.W) * 0.36)

  // Помост из двух широких каменных ступеней
  cyl(0, 0, -1, R + 1.2, 1.35, 8, P.stone)
  cyl(0, 0, 0.35, R, 0.4, 8, P.marbleMid)
  // Кольцо тишины из 8 низких тумб по краю помоста
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2
    box(Math.cos(a) * (R + 0.7), Math.sin(a) * (R + 0.7), 0.35, 0.45, 0.85, 0.45, P.stone, a)
  }
  // Высокий пустой столб без статуи или венца наверху
  cyl(0, 0, 0.75, 1.05, 0.85, 8, P.marble)
  cyl(0, 0, 1.6, 0.68, 6.2, 12, P.marbleLight, 0.56)
  cyl(0, 0, 7.8, 0.78, 0.28, 12, P.marble)
  // Сбитая плита у подножия
  box(0, 1.35, 0.75, 1.1, 0.45, 0.35, P.clayDark)

  blockArea(-R - 1.5, 0, R + 1.5, 0, (R + 1.5) * 2)
  return m.y + 8.6
}

/** Мглоен: Караван-сарай Эзры Кальма — замкнутый двор с воротами, арками и сапогами/кладью у дверей */
function buildCaravanserai(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(18, m.L)
  const W = Math.max(14, m.W)
  const wThick = 3.6
  const h = 5.4

  box(0, 0, -1.2, L + 1, 1.55, W + 1, P.stone)
  // Боковые и заднее крылья глинобитно-кирпичного каре с плоской крышей
  for (const sd of [-1, 1]) {
    box(sd * (L / 2 - wThick / 2), 0, 0.35, wThick, h, W, P.clay)
    box(sd * (L / 2 - wThick / 2), 0, 0.35 + h, wThick + 0.3, 0.35, W + 0.3, P.brickDark)
  }
  box(0, -W / 2 + wThick / 2, 0.35, L - wThick * 2 + 0.2, h + 1.2, wThick, P.clayMid)
  // Крытые галереи-навесы внутри двора
  for (const sd of [-1, 1]) {
    box(sd * (L / 2 - wThick - 1.0), 0, 3.2, 2.0, 0.22, W - wThick * 2, P.plank)
  }
  // Фасадная стена с широкими открытыми воротами (+v)
  const gW = 4.2
  const segL = (L - wThick * 2 - gW) / 2
  for (const sd of [-1, 1]) {
    box(sd * (gW / 2 + segL / 2), W / 2 - wThick / 2, 0.35, segL, h, wThick, P.brick)
  }
  box(0, W / 2 - wThick / 2, 0.35 + 3.8, gW + 0.6, h - 3.8 + 0.8, wThick + 0.2, P.brickDark)
  // Тюки, поклажа и поилка для вьючных во дворе
  box(0, -1.5, 0.35, 3.8, 0.75, 1.4, P.stone)
  for (let k = 0; k < 5; k++) {
    box(-L * 0.24 + k * 1.8, W * 0.08, 0.35, 1.1, 0.75, 0.9, k % 2 ? P.mat : P.plank, k * 0.3)
  }
  // Ряд пар сапог/сундучков у порога ворот и тусклый фонарь во дворе
  for (let k = -2; k <= 2; k++) {
    box(k * 0.6, W / 2 + 0.55, 0.35, 0.35, 0.25, 0.45, P.timber)
  }
  cyl(-L * 0.2, -W * 0.1, 0.35, 0.2, 2.6, 6, P.timber)
  glow(-L * 0.2, -W * 0.1, 2.75, 0.32, 0.4, 0.32, 0, true)

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + h + 2.2
}

/** Глухань: старая имперская казарма с замазанным глиной орлом над воротами */
function buildGluhanBarracks(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(18, m.L)
  const W = Math.max(14, m.W)
  const h = 6.2

  box(0, 0, -1.2, L + 1.2, 1.65, W + 1.2, P.stone)
  // Основной каменный корпус старой имперской казармы
  box(0, -W * 0.16, 0.45, L * 0.88, h, W * 0.56, P.stone)
  box(0, -W * 0.16, 0.45 + h, L * 0.9, 0.45, W * 0.58, P.marbleMid)
  // Угловые квадратные бастионы
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(sx * (L * 0.44), sz * (W * 0.38), 0.45, 3.4, h + 1.8, 3.4, P.stone)
  }
  // Передний портал/стена двора (+v)
  box(0, W * 0.4, 0.45, L * 0.84, 4.4, 1.4, P.stone)
  // Проём ворот и высокий аттик-щит с ЗАМАЗАННЫМ ГЛИНОЙ ИМПЕРСКИМ ОРЛОМ
  box(0, W * 0.4, 4.85, 5.2, 2.8, 1.6, P.stone)
  box(0, W * 0.4 + 0.82, 0.45, 3.2, 3.6, 0.25, P.timber)
  // Медальон сбитого орла и неровная буро-глиняная обмазка поверх
  cyl(0, W * 0.4 + 0.82, 6.2, 1.15, 0.25, 10, '#a68c48', 1.15, true, Math.PI / 2) // остаток позолоты края
  box(0, W * 0.4 + 0.88, 5.75, 2.4, 1.4, 0.22, P.clay, 0.06) // слой глины поверх орла
  box(0.25, W * 0.4 + 0.92, 5.95, 1.5, 0.9, 0.2, P.clayDark, -0.1)
  // Плац с тренировочными стойками перед казармой
  for (let k = -2; k <= 2; k++) {
    if (k === 0) continue
    box(k * 2.1, W * 0.18, 0.45, 0.18, 1.6, 0.18, P.timber)
    box(k * 2.1, W * 0.18, 1.55, 0.8, 0.2, 0.2, P.timber)
  }
  glow(-L * 0.25, W * 0.12 + 0.05, 2.2, 0.5, 0.9, 0.1)

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + h + 2.8
}

/** Глухань: большое пустынное кладбище из плоских плит и насыпей */
function buildGluhanCemetery(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { X, Z, box, blockArea } = makeLocal(ctx, m)
  const L = Math.max(16, m.L)
  const W = Math.max(12, m.W)
  const R = ctx.rng(ctx.hashOf(ctx.seedName) + m.i * 37 + 91)

  // Низкая полуразрушенная глинобитная ограда вокруг кладбища (проход со стороны +v)
  for (const sd of [-1, 1]) {
    box(sd * (L / 2 - 0.3), 0, -0.3, 0.6, 1.25, W, P.clayDark)
    box(sd * (L * 0.28), W / 2 - 0.3, -0.3, L * 0.42, 1.25, 0.6, P.clayDark)
  }
  box(0, -W / 2 + 0.3, -0.3, L, 1.25, 0.6, P.clayDark)

  // Домик плакальщицы Сихры у входа с мешком соли
  box(-L * 0.34, W / 2 - 2.2, -0.2, 3.4, 2.6, 2.8, P.clay)
  box(-L * 0.34, W / 2 - 2.2, 2.4, 3.7, 0.25, 3.1, P.plank)
  box(-L * 0.24, W / 2 - 1.1, 0.0, 0.7, 0.6, 0.6, P.salt)

  // Плоские каменные плиты и низкие песчано-глиняные насыпи рядами
  const stepU = ctx.mobile ? 3.8 : 2.7
  const stepV = ctx.mobile ? 4.4 : 3.2
  for (let u = -L / 2 + 2.5; u <= L / 2 - 2.5; u += stepU) {
    for (let v = -W / 2 + 2.5; v <= W / 2 - 3.6; v += stepV) {
      if (u < -L * 0.2 && v > W / 2 - 4.8) continue // обход домика Сихры
      const jU = u + (R() - 0.5) * 0.5
      const jV = v + (R() - 0.5) * 0.5
      const wx = X(jU, jV)
      const wz = Z(jU, jV)
      const gy = ctx.heightAt(wx, wz)
      const ch = ctx.chunkAt(wx, wz)
      const ang = m.rot + (R() - 0.5) * 0.14
      if (R() < 0.55) {
        // Плоская каменная плита на земле
        ch.solid.box(wx, gy - 0.05, wz, 1.05, 0.22, 1.85, R() < 0.5 ? P.stone : P.marbleMid, ang)
      } else {
        // Низкая песчано-глиняная насыпь
        ch.solid.cyl(wx, gy - 0.05, wz, 0.85, 0.38, 4, ctx.mixHex(ctx.st.dirt, P.clayDark, 0.4), 0.32, true, ang + Math.PI / 4)
      }
    }
  }

  blockArea(-L / 2, 0, L / 2, 0, W + 1)
  return m.y + 3.2
}

/** Скорбила: Дом танцев Лилит (глухие стены и горящий вход) */
function buildLilithHouse(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(14, m.L)
  const W = Math.max(11, m.W)
  const h = 6.0

  box(0, 0, -1.2, L + 1.2, 1.65, W + 1.2, P.marble)
  // Глухое прямоугольное здание из тёмного кирпича и мраморного цоколя (без окон снаружи!)
  box(0, 0, 0.45, L, h, W, P.brickDark)
  box(0, 0, 0.45 + h, L + 0.5, 0.5, W + 0.5, P.marble)
  // Утопленный световой колодец-дворик наверху (закрыт от улицы)
  box(0, 0, 0.45 + h + 0.5, L * 0.48, 0.8, W * 0.46, P.marbleMid)
  glow(0, 0, 0.45 + h + 0.9, L * 0.36, 0.12, W * 0.34)
  // Глухие пилястры по глухим стенам
  for (let k = -2; k <= 2; k++) {
    if (k === 0) continue
    box(k * (L * 0.2), W / 2 + 0.15, 0.45, 0.65, h, 0.4, P.marbleMid)
    box(k * (L * 0.2), -W / 2 - 0.15, 0.45, 0.65, h, 0.4, P.marbleMid)
  }

  // Контрастный ГОРЯЩИЙ ВХОД на фасаде (+v)
  box(0, W / 2 + 0.3, 0.45, 4.6, 4.6, 0.9, P.marbleLight)
  box(0, W / 2 + 0.78, 4.4, 5.2, 0.65, 1.2, P.marble)
  glow(0, W / 2 + 0.8, 0.45, 2.8, 3.6, 0.18, 0, true) // Свет и жар, бьющий из открытого входа
  // Две горящие жаровни-очага по обе стороны портала
  for (const sd of [-1, 1]) {
    const ju = sd * 2.85
    const jv = W / 2 + 1.15
    cyl(ju, jv, 0.2, 0.45, 1.25, 8, P.marble, 0.6)
    glow(ju, jv, 1.45, 0.55, 0.65, 0.55, 0, true)
  }

  blockArea(-L / 2, 0, L / 2, 0, W + 2)
  return m.y + h + 2.0
}

/** Скорбила: лавки менял */
function buildChangersRow(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { box, blockArea } = makeLocal(ctx, m)
  const L = Math.max(14, m.L)
  const W = Math.max(9, m.W)
  const n = Math.max(3, Math.floor(L / 4.2))
  const cellW = (L - 1.2) / n

  box(0, 0, -1, L + 0.8, 1.35, W + 0.8, P.stone)
  for (let i = 0; i < n; i++) {
    const u = -L / 2 + 0.6 + (i + 0.5) * cellW
    box(u, -W * 0.15, 0.35, cellW - 0.35, 3.8, W * 0.58, i % 2 ? P.clay : P.brick)
    box(u, -W * 0.15, 4.15, cellW - 0.2, 0.3, W * 0.62, P.brickDark)
    // Передний навес, меняльный прилавок и сундук
    box(u, W * 0.28, 2.75, cellW - 0.25, 0.14, W * 0.36, P.plank)
    box(u, W * 0.26, 0.35, cellW * 0.72, 0.88, 0.75, P.timber)
    box(u + cellW * 0.18, W * 0.26, 1.25, 0.26, 0.26, 0.26, '#c69a4a')
  }
  blockArea(-L / 2, 0, L / 2, 0, W + 1)
  return m.y + 4.8
}

/** Мглола: дворы колодезных мастеров с воротами и бухтами канатов */
function buildWellMastersYard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(14, m.L)
  const W = Math.max(12, m.W)
  const h = 4.6

  box(0, 0, -1, L + 1, 1.35, W + 1, P.stone)
  // П-образный глинобитный двор мастерских
  box(0, -W * 0.28, 0.35, L, h, W * 0.36, P.clay)
  for (const sd of [-1, 1]) {
    box(sd * (L / 2 - 2.0), W * 0.08, 0.35, 4.0, h - 0.4, W * 0.68, P.clayMid)
    // Передние стены ворот на +v
    box(sd * (L * 0.28), W / 2 - 0.5, 0.35, L * 0.36, 3.4, 0.9, P.brick)
    // Широкие открытые створки ворот внутрь
    box(sd * 2.1, W / 2 - 1.1, 0.35, 0.24, 3.0, 1.7, P.timber, sd * 0.25)
  }
  box(0, W / 2 - 0.5, 3.65, 5.2, 0.85, 1.1, P.brickDark)

  // Собранные колодезные вороты с барабанами во дворе
  for (const sd of [-1, 1]) {
    const wu = sd * (L * 0.18)
    box(wu - 0.9, 0.5, 0.35, 0.22, 2.3, 0.22, P.timber)
    box(wu + 0.9, 0.5, 0.35, 0.22, 2.3, 0.22, P.timber)
    box(wu, 0.5, 2.55, 2.1, 0.22, 0.22, P.timber)
    cyl(wu, 0.5, 1.9, 0.28, 1.6, 8, P.rope, 0.28, true, Math.PI / 2)
  }

  // Бухты канатов стопками по двору и заготовки каменных колец
  const coils: [number, number, number][] = [
    [-L * 0.22, W * 0.24, 0.72], [-L * 0.22, W * 0.24, 0.55],
    [L * 0.22, W * 0.22, 0.75], [0, -W * 0.05, 0.65],
    [L * 0.14, W * 0.3, 0.62],
  ]
  coils.forEach(([cu, cv, r], idx) => {
    const baseZ = idx === 1 ? 0.72 : 0.35
    cyl(cu, cv, baseZ, r, 0.36, 12, idx % 2 ? P.rope : '#8c7246')
    cyl(cu, cv, baseZ + 0.36, r * 0.42, 0.04, 10, '#2a2218')
  })

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + h + 1.2
}

/** Мглола: склад канатов и воротов у реки */
function buildRopeYard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(12, m.L)
  const W = Math.max(8, m.W)
  box(0, 0, -1, L + 0.8, 1.3, W + 0.8, P.stone)
  // Открытый длинный навес
  for (let k = -2; k <= 2; k++) for (const sd of [-1, 1]) {
    box(k * (L * 0.21), sd * (W * 0.34), 0.3, 0.24, 3.2, 0.24, P.timber)
  }
  box(0, 0, 3.45, L * 0.92, 0.22, W * 0.76, P.plank)
  for (let k = -2; k <= 2; k++) {
    cyl(k * (L * 0.19), 0, 0.3, 0.78, 0.45, 12, P.rope)
    cyl(k * (L * 0.19), 0, 0.75, 0.66, 0.38, 12, '#8c7246')
  }
  blockArea(-L / 2, 0, L / 2, 0, W + 1)
  return m.y + 4.2
}

/** Войута: склад резных тёмно-мраморных блоков вдоль дороги */
function buildMarbleYard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(16, m.L)
  const W = Math.max(10, m.W)

  box(0, 0, -1, L + 1, 1.3, W + 1, P.stone)
  // Низкая ограда со стороны поля (-v)
  box(0, -W / 2 + 0.35, 0.3, L, 1.1, 0.6, P.clayDark)
  // Конторка подрядчика Тарика на одном конце
  box(-L / 2 + 2.4, -W * 0.12, 0.3, 4.2, 3.2, W * 0.56, P.clay)
  box(-L / 2 + 2.4, -W * 0.12, 3.5, 4.6, 0.25, W * 0.62, P.plank)

  // Штабеля резных тёмно-мраморных блоков вдоль всей площадки
  const cols = Math.max(4, Math.floor((L - 6.5) / 2.8))
  for (let i = 0; i < cols; i++) {
    const u = -L / 2 + 6.2 + i * ((L - 7.5) / Math.max(1, cols - 1))
    // Нижний ряд блоков на деревянных подкладках
    box(u, -W * 0.18, 0.3, 1.9, 0.18, 1.3, P.plank)
    box(u, -W * 0.18, 0.48, 1.75, 1.15, 1.15, i % 2 ? P.marble : P.marbleMid)
    // Второй ярус резного блока / капители / фрагмента колонны
    if (i % 3 === 0) {
      cyl(u, -W * 0.18, 1.63, 0.48, 1.5, 10, P.marbleLight, 0.48, true, Math.PI / 2)
    } else if (i % 2 === 0) {
      box(u, -W * 0.18, 1.63, 1.45, 0.85, 0.95, P.marbleLight, 0.08)
    }
    // Передний ряд вдоль дороги (+v)
    box(u, W * 0.22, 0.3, 1.6, 0.95, 1.1, P.marble)
    box(u, W * 0.22, 1.25, 1.8, 0.24, 1.25, P.marbleLight) // ступенчатый резной карниз
  }
  // Погрузочная тренога-кран
  box(L * 0.18, W * 0.04, 0.3, 0.2, 3.6, 0.2, P.timber, 0.2)
  box(L * 0.22, -W * 0.06, 0.3, 0.2, 3.6, 0.2, P.timber, -0.2)

  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + 4.4
}

/** Мороище: соляные варницы (квадратные чрены с солью + печной сарай) */
function buildSaltPansMonument(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(10, m.L)
  const W = Math.max(8, m.W)

  box(0, 0, -1, L + 0.8, 1.25, W + 0.8, ctx.st.dirt)
  // Квадратные соляные варницы
  const s = Math.min(3.4, L * 0.26)
  for (const su of [-L * 0.24, L * 0.04]) for (const sv of [-W * 0.2, W * 0.2]) {
    box(su, sv, 0.25, s, 0.42, s, P.timber)
    box(su, sv, 0.58, s - 0.35, 0.14, s - 0.35, P.salt)
  }
  // Сарай соляной печи и горки соли
  box(L * 0.32, 0, 0.25, L * 0.26, 2.8, W * 0.65, P.clay)
  box(L * 0.32, 0, 3.05, L * 0.3, 0.25, W * 0.72, P.plank)
  cyl(L * 0.26, -W * 0.34, 0.25, 0.9, 1.1, 8, P.salt, 0.05)

  blockArea(-L / 2, 0, L / 2, 0, W + 1)
  return m.y + 3.6
}

/** Глухала: учебный плац Тихой Стражи */
function buildSilentDrillYard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { box, blockArea } = makeLocal(ctx, m)
  const L = Math.max(16, m.L)
  const W = Math.max(13, m.W)

  box(0, 0, -1, L + 1, 1.3, W + 1, P.stone)
  box(0, 0, 0.3, L - 1.2, 0.1, W - 1.2, ctx.st.dirt)
  // Помост командира и глухие казарменные крылья по бокам
  box(0, -W * 0.34, 0.35, L * 0.72, 3.8, W * 0.24, P.brick)
  for (const sd of [-1, 1]) {
    box(sd * (L / 2 - 1.2), W * 0.05, 0.35, 2.0, 2.8, W * 0.72, P.clayDark)
  }
  // Учебные манекены по плацу
  for (let k = -2; k <= 2; k++) {
    box(k * (L * 0.14), W * 0.12, 0.35, 0.2, 1.65, 0.2, P.timber)
    box(k * (L * 0.14), W * 0.12, 1.5, 0.85, 0.22, 0.22, P.timber)
  }
  blockArea(-L / 2, 0, L / 2, 0, W + 1.5)
  return m.y + 4.8
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  const slug = slugOfSeed(ctx.seedName)
  const name = m.name || ''

  if (isMoraen(slug, name)) return buildMoraenCuria(ctx, m)
  if (isSumutaTemple(slug, name)) return buildNewTempleSumuta(ctx, m)
  if (isWaterBooth(slug, name)) return buildWaterBooth(ctx, m)
  if (isGluhuta(slug, name)) return buildGluhutaShrine(ctx, m)
  if (isEmptyPillar(slug, name)) return buildEmptyPillar(ctx, m)
  if (isCaravanserai(slug, name)) return buildCaravanserai(ctx, m)
  if (isBarracks(slug, name)) return buildGluhanBarracks(ctx, m)
  if (isCemetery(slug, name)) return buildGluhanCemetery(ctx, m)
  if (isLilithHouse(slug, name)) return buildLilithHouse(ctx, m)
  if (isChangers(slug, name)) return buildChangersRow(ctx, m)
  if (isWellGuild(slug, name)) return buildWellMastersYard(ctx, m)
  if (isRopeYard(slug, name)) return buildRopeYard(ctx, m)
  if (isMarbleYard(slug, name)) return buildMarbleYard(ctx, m)
  if (isSaltPans(slug, name)) return buildSaltPansMonument(ctx, m)
  if (isBitterWell(slug, name)) {
    drawShardWell(ctx, m.x, m.z, m.y, m.i + 19, { radius: 1.8, bitter: true, fillId: m.i + 1 })
    return m.y + 2.4
  }
  if (isSilentDrill(slug, name)) return buildSilentDrillYard(ctx, m)
  if (/колодец духов|сол[её]ный колодец/i.test(name)) {
    drawShardWell(ctx, m.x, m.z, m.y, m.i + 7, { radius: 1.7, bitter: /сол[её]ный/i.test(name), fillId: m.i + 1 })
    return m.y + 2.5
  }

  return null
}

/** Прячет в свободной области большой площади точку под колодец с семью черепками */
function findSquareWellSpot(ctx: CityCustomCtx, r: P2[], cx: number, cz: number): P2 | null {
  let best: P2 | null = null
  let bestD = Infinity
  for (let rad = 6.2; rad <= 12.5; rad += 1.6) {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + 0.3
      const wx = cx + Math.cos(a) * rad
      const wz = cz + Math.sin(a) * rad
      if (!ctx.pointIn([wx, wz], r)) continue
      if (ctx.gridAt(wx, wz) !== 0 || ctx.gridAt(wx + 1.8, wz) !== 0 || ctx.gridAt(wx - 1.8, wz) !== 0 || ctx.gridAt(wx, wz + 1.8) !== 0 || ctx.gridAt(wx, wz - 1.8) !== 0) continue
      const y = ctx.heightAt(wx, wz)
      if (y < -0.1) continue
      if (rad < bestD) { bestD = rad; best = [wx, wz] }
    }
  }
  return best
}

/** Проверяет, занята ли площадь крупным спецобъектом */
function isSquareBusyByMonument(ctx: CityCustomCtx, r: P2[], cx: number, cz: number, slug: string): boolean {
  if (slug === 'moroische' || slug === 'moroishche') return true // на площади уже стоит особый Горький колодец
  for (const [bi, nm] of ctx.marks) {
    const b = ctx.blds[bi]
    if (!b) continue
    const [bx, bz] = ctx.centerOf(b.r)
    if (ctx.pointIn([bx, bz], r)) return true
    // Столб или крупное спецздание вплотную к площади (кроме выемки площади > 12 м)
    if (/храм|курия|лилит|казарм|плац/i.test(nm) && Math.hypot(bx - cx, bz - cz) < 12) return true
  }
  return false
}

/** Добавляет соляные варницы на пологих берегах и тёмные лодки без огней в Мороище */
function buildMoroischeCoast(ctx: CityCustomCtx, R: () => number): void {
  const P = pal(ctx)
  const panSpots: { x: number; z: number; rot: number }[] = []
  const maxPans = ctx.mobile ? 5 : 9
  const step = ctx.mobile ? 8 : 5

  // Ищем пологий берег у самой воды (-0.15 < height < 0.85), свободный в grid
  for (let x = 20; x < ctx.W - 20 && panSpots.length < maxPans * 3; x += step) {
    for (let z = 20; z < ctx.H - 20; z += step) {
      if (ctx.gridAt(x, z) !== 0) continue
      const h = ctx.heightAt(x, z)
      if (h < 0.05 || h > 0.85) continue
      let nearWater = false
      let waterAng = 0
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        if (ctx.heightAt(x + Math.cos(a) * 6, z + Math.sin(a) * 6) < -0.5) {
          nearWater = true
          waterAng = a
          break
        }
      }
      if (!nearWater) continue
      if (panSpots.some((p) => Math.hypot(p.x - x, p.z - z) < 9.5)) continue
      panSpots.push({ x, z, rot: waterAng + Math.PI / 2 })
    }
  }

  panSpots.slice(0, maxPans).forEach((p, idx) => {
    const y = ctx.heightAt(p.x, p.z)
    const ch = ctx.chunkAt(p.x, p.z)
    const sz = 3.8 + (idx % 2) * 0.7
    ch.solid.box(p.x, y - 0.1, p.z, sz, 0.42, sz, P.timber, p.rot)
    ch.solid.box(p.x, y + 0.22, p.z, sz - 0.34, 0.12, sz - 0.34, P.salt, p.rot)
    if (idx % 2 === 0) ch.solid.cyl(p.x + Math.cos(p.rot) * (sz * 0.75), y, p.z + Math.sin(p.rot) * (sz * 0.75), 0.7, 0.85, 7, P.salt, 0.08)
    ctx.blockProp(p.x, p.z, sz * 0.65)
  })

  // Тёмные лодки без огней на воде у берега
  const boats: { x: number; z: number }[] = []
  const maxBoats = ctx.mobile ? 5 : 10
  for (let i = 0; i < 420 && boats.length < maxBoats; i++) {
    const x = 15 + R() * (ctx.W - 30)
    const z = 15 + R() * (ctx.H - 30)
    const h = ctx.heightAt(x, z)
    if (h >= -0.5 || h < -3.2) continue
    let nearLand = false
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      if (ctx.heightAt(x + Math.cos(a) * 14, z + Math.sin(a) * 14) > 0.1) { nearLand = true; break }
    }
    if (!nearLand || boats.some((b) => Math.hypot(b.x - x, b.z - z) < 10)) continue
    boats.push({ x, z })
    const rot = R() * Math.PI * 2
    const ch = ctx.chunkAt(x, z)
    // Тёмный узкий корпус, скамьи, сложенная мачта — строго без фонарей и glow!
    ch.solid.box(x, -0.05, z, 5.2, 0.58, 1.38, '#201914', rot)
    ch.solid.box(x, 0.52, z, 4.1, 0.08, 0.96, '#2d231c', rot)
    ch.solid.box(x + Math.cos(rot) * 1.4, 0.58, z + Math.sin(rot) * 1.4, 0.14, 0.28, 0.9, '#19130f', rot)
  }
}

/** Палатки паломников вокруг стройки Нового храма в Сумуте */
function buildSumutaPilgrims(ctx: CityCustomCtx, R: () => number): void {
  const maxTents = ctx.mobile ? 10 : 22
  const placed: P2[] = []
  const TCOLS = ['#7b6850', '#6a5844', '#5b4b3a', '#867258']
  for (let i = 0; i < 360 && placed.length < maxTents; i++) {
    const a = R() * Math.PI * 2
    const dist = 28 + R() * Math.min(95, ctx.radius * 0.72)
    const x = ctx.center[0] + Math.cos(a) * dist
    const z = ctx.center[1] + Math.sin(a) * dist
    if (x < 10 || z < 10 || x > ctx.W - 10 || z > ctx.H - 10) continue
    if (ctx.gridAt(x, z) !== 0 || ctx.gridAt(x + 2, z) !== 0 || ctx.gridAt(x - 2, z) !== 0) continue
    const y = ctx.heightAt(x, z)
    if (y < 0.1) continue
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 5.5)) continue
    placed.push([x, z])
    drawTent(ctx, x, y, z, R() * Math.PI * 2, 2.3 + R() * 0.8, 2.0 + R() * 0.7, 1.15 + R() * 0.35, TCOLS[placed.length % TCOLS.length])
    ctx.blockProp(x, z, 1.8)
  }
}

export function buildCountryFeatures(ctx: CityCustomCtx): void {
  const slug = slugOfSeed(ctx.seedName)
  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 7771)

  // 1. На каждой площади поселений 'dctm' ставим пустынный колодец с семью черепками на каменном венце
  ctx.squares.forEach((r, si) => {
    const [cx, cz] = ctx.centerOf(r)
    const area = Math.abs(ctx.areaOf(r))
    if (isSquareBusyByMonument(ctx, r, cx, cz, slug)) return

    if (area <= 500) {
      // Малая площадь: дополняем центральный колодец каменным венцом, тёмной гладью и 7 черепками (не плодим второй колодец!)
      drawShardWell(ctx, cx, cz, ctx.heightAt(cx, cz), si + ctx.hashOf(ctx.seedName), { ringOnly: true })
    } else {
      // Большая площадь: ставим полноценный пустынный колодец с 7 черепками на свободном месте площади
      const spot = findSquareWellSpot(ctx, r, cx, cz)
      if (spot) {
        drawShardWell(ctx, spot[0], spot[1], ctx.heightAt(spot[0], spot[1]), si + ctx.hashOf(ctx.seedName), {
          radius: 1.62,
          fillId: ctx.N + 200 + si,
        })
      }
    }
  })

  // 2. Мороище: соляные варницы на берегу и тёмные лодки без огней
  if ((slug === 'moroische' || slug === 'moroishche') && ctx.hasWater) {
    buildMoroischeCoast(ctx, R)
  }

  // 3. Сумута: палатки паломников вокруг грандиозной стройки
  if (slug === 'sumuta') {
    buildSumutaPilgrims(ctx, R)
  }
}
