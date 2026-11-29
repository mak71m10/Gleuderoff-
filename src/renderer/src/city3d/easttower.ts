import type { CityCustomCtx, CustomMonInfo, P2 } from './customCtx'

const slugOfSeed = (seedName: string): string => seedName.replace(/^map-city-/, '').toLowerCase()

/** Палитра Великой Восточной Башни: белый камень, полированная бронза, тропическое дерево, синие паруса */
const PAL = {
  whiteStone: '#efeae0',
  whiteStoneMid: '#ded8c8',
  whiteStoneDark: '#c6bfb0',
  bronze: '#b88438',
  bronzeLight: '#cf9a48',
  bronzeDark: '#8c6024',
  patina: '#4a7060',
  timber: '#5a4228',
  timberLight: '#8a663e',
  timberDark: '#3b2a18',
  thatch: '#6e7c44',
  charcoal: '#1a1614',
  charcoalMid: '#2a2320',
  ash: '#403936',
  sailBlue: '#27538c',
  sailBlueLight: '#366aad',
  sailBlueDark: '#1c3e6b',
  water: '#367c92',
  waterLight: '#56a0b0',
  riceGreen: '#4f9638',
  riceGreenLight: '#68ad46',
  terracotta: '#b85c38',
  terracottaDark: '#8f4428',
  paper: '#f5efe0',
} as const

/** Цвета пяти магических школ Фианндила: Вода, Сон, Свод, Опыт, Число */
const SCHOOL_COLORS = ['#2a669c', '#6a3e8c', '#3c7e6a', '#c07a2e', '#3c7e44'] as const

const isTower = (s: string, n: string): boolean =>
  /великая восточная башня|башня книги/i.test(n) || (s === 'fianndil' && /башн/i.test(n))
const isBakery = (s: string, n: string): boolean =>
  /пекарня ханны/i.test(n) || (s === 'fianndil' && /пекарн|ханн/i.test(n))
const isScribes = (s: string, n: string): boolean =>
  /ярус переписчиков|зал переписчиков/i.test(n) || (s === 'fianndil' && /переписчик/i.test(n))
const isBridgeGate = (s: string, n: string): boolean =>
  /мост пяти дворов/i.test(n) || (s === 'fianndil' && /мост/i.test(n))
const isFiveCourts = (s: string, n: string): boolean =>
  !/мост/i.test(n) && (/двор пяти школ|коллеги|университет/i.test(n) || (s === 'fianndil' && /двор/i.test(n)))
const isBurnedYard = (s: string, n: string): boolean =>
  /сгоревшая верфь/i.test(n) || (s === 'teelondo' && /верф/i.test(n))
const isExchange = (s: string, n: string): boolean =>
  /меняльный дом/i.test(n) || (s === 'teelondo' && /меняльн|карс/i.test(n))
const isWaterTemple = (s: string, n: string): boolean =>
  /обитель школы воды/i.test(n) || (s === 'teelondo' && /школы воды|обител/i.test(n))
const isWatchTower = (s: string, n: string): boolean =>
  /вышк[аи] свода/i.test(n) || (s === 'laelndil' && /вышк|свод/i.test(n))
const isWaveStone = (s: string, n: string): boolean =>
  /камень большой волны/i.test(n) || (s === 'keanalos' && /камень|волн/i.test(n))
const isKilns = (s: string, n: string): boolean =>
  /печи горшечников/i.test(n) || (s === 'aenanor' && /печи|горшеч/i.test(n))
const isPaperYard = (s: string, n: string): boolean =>
  /бумажные дворы/i.test(n) || (s === 'aenanor' && /бумаж/i.test(n))
const isPotMarket = (s: string, n: string): boolean =>
  /торг судьи фенна/i.test(n) || (s === 'aenanor' && /торг|фенн/i.test(n))
const isGranary = (n: string): boolean => /амбар/i.test(n)

export function customMonSize(name: string, _N: number, style: string): [number, number] | null {
  if (style !== 'etow') return null
  if (/великая восточная башня|башня книги/i.test(name)) return [24, 24]
  if (/пекарня ханны/i.test(name)) return [18, 14]
  if (/ярус переписчиков|зал переписчиков/i.test(name)) return [28, 16]
  if (/мост пяти дворов/i.test(name)) return [16, 12]
  if (/двор пяти школ/i.test(name)) return [24, 18]
  if (/сгоревшая верфь/i.test(name)) return [34, 16]
  if (/меняльный дом/i.test(name)) return [24, 16]
  if (/обитель школы воды/i.test(name)) return [26, 16]
  if (/печи горшечников|бумажные дворы|торг судьи фенна/i.test(name)) return [22, 16]
  if (/вышк[аи] свода/i.test(name)) return [11, 11]
  if (/камень большой волны/i.test(name)) return [16, 14]
  if (/амбар/i.test(name)) return [19, 13]
  return null
}

/** Проектор локальной системы координат монумента (u, v, dy) -> (x, y, z) */
function makeLocal(ctx: CityCustomCtx, m: CustomMonInfo) {
  const c = Math.cos(m.rot)
  const s = Math.sin(m.rot)
  const X = (u: number, v: number): number => m.x + u * c - v * s
  const Z = (u: number, v: number): number => m.z + u * s + v * c
  const gnd = (u: number, v: number): number => ctx.heightAt(X(u, v), Z(u, v))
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
  const roofCyl = (u: number, v: number, dy: number, r: number, h: number, n: number, col: string, r2 = r, cap = true, extraRot = 0): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).roof.cyl(wx, m.y + dy, wz, r, h, n, col, r2, cap, m.rot + extraRot)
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
  return { X, Z, gnd, box, roof, cyl, roofCyl, glow, blockArea }
}

/** Сферический бронзовый купол в мировых координатах (без использования roof-UV конфликтов) */
function drawBronzeDome(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  r: number,
  heightScale = 1.0,
  col: string = PAL.bronze
): number {
  const ch = ctx.chunkAt(x, z)
  const steps = ctx.mobile ? 4 : 6
  const rh = r * heightScale
  for (let i = 0; i < steps; i++) {
    const a0 = (i / steps) * (Math.PI / 2)
    const a1 = ((i + 1) / steps) * (Math.PI / 2)
    const y0 = y + Math.sin(a0) * rh
    const dy = (Math.sin(a1) - Math.sin(a0)) * rh
    const r0 = Math.cos(a0) * r
    const r1 = Math.max(0.02, Math.cos(a1) * r)
    const shade = i % 2 === 0 ? col : PAL.bronzeLight
    ch.solid.cyl(x, y0, z, r0, dy, ctx.mobile ? 12 : 16, shade, r1, i === steps - 1)
  }
  return y + rh
}

/** Фианндил: Великая Восточная Башня из белого камня с бронзовым куполом Зала Книги и светящейся верхушкой */
function buildGreatEastTower(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const baseR = Math.min(8.2, Math.min(m.L, m.W) * 0.34)

  // Широкий ступенчатый стилобат из белого камня
  cyl(0, 0, -2.0, baseR + 3.4, 2.7, 12, PAL.whiteStoneDark)
  cyl(0, 0, 0.7, baseR + 2.2, 0.55, 12, PAL.whiteStoneMid)
  cyl(0, 0, 1.25, baseR + 1.0, 0.55, 12, PAL.whiteStone)

  // Пять пилонов Пяти Школ на нижней террасе стилобата
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.35
    const pu = Math.cos(a) * (baseR + 2.5)
    const pv = Math.sin(a) * (baseR + 2.5)
    box(pu, pv, 0.7, 0.75, 4.4, 0.75, PAL.whiteStoneMid, a)
    box(pu, pv, 5.1, 0.95, 0.35, 0.95, PAL.bronze, a)
    box(pu + Math.cos(a) * 0.55, pv + Math.sin(a) * 0.55, 2.6, 0.08, 1.8, 0.9, SCHOOL_COLORS[k], a)
  }

  // Пять ярусов белокаменной иглы
  const tiers = [
    { r: baseR * 0.86, h: 10.5 },
    { r: baseR * 0.72, h: 9.6 },
    { r: baseR * 0.58, h: 9.2 },
    { r: baseR * 0.45, h: 8.6 },
    { r: baseR * 0.35, h: 7.8 },
  ]
  let curY = 1.8
  for (let t = 0; t < tiers.length; t++) {
    const tr = tiers[t]
    const nextR = t + 1 < tiers.length ? tiers[t + 1].r * 1.04 : tr.r * 0.88
    cyl(0, 0, curY, tr.r, tr.h, 12, t % 2 ? PAL.whiteStoneMid : PAL.whiteStone, nextR)
    // Бронзовый и каменный пояса-карнизы
    cyl(0, 0, curY + tr.h - 0.35, nextR + 0.38, 0.38, 12, PAL.whiteStoneDark)
    cyl(0, 0, curY + tr.h - 0.52, nextR + 0.25, 0.16, 12, PAL.bronze)

    // Контрфорсы нижних ярусов
    if (t < 2) {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + 0.35
        box(Math.cos(a) * tr.r, Math.sin(a) * tr.r, curY, 0.85, tr.h * 0.82, 0.85, PAL.whiteStoneDark, a)
      }
    }

    // Светящиеся высокие окна по периметру яруса
    const wn = ctx.mobile ? 4 : 8
    for (let w = 0; w < wn; w++) {
      const a = (w / wn) * Math.PI * 2 + t * 0.28
      const wr = (tr.r + nextR) * 0.5
      if (w % 2 === 0 || !ctx.mobile) {
        glow(Math.cos(a) * wr, Math.sin(a) * wr, curY + tr.h * 0.42, 0.14, Math.min(2.2, tr.h * 0.34), 0.52, a, t === 4 && w === 0)
      }
    }
    curY += tr.h
  }

  // Портал входа у подножия (+v)
  box(0, baseR * 0.92, 1.8, 3.6, 4.6, 1.8, PAL.whiteStone)
  box(0, baseR * 0.92 + 0.92, 1.8, 1.9, 3.2, 0.18, PAL.bronzeDark)
  glow(0, baseR * 0.92 + 0.95, 5.2, 0.65, 0.65, 0.2, 0, true)

  // Верхний открытый Зал Книги на 8 белокаменных колоннах
  const hallR = tiers[4].r * 0.96
  const hallH = 4.6
  cyl(0, 0, curY, hallR + 0.65, 0.45, 12, PAL.whiteStone)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2
    cyl(Math.cos(a) * (hallR - 0.1), Math.sin(a) * (hallR - 0.1), curY + 0.45, 0.26, hallH, 8, PAL.whiteStone)
  }
  // Пюпитр Книги Неба и кресло Первого Зрящего внутри Зала
  cyl(0, 0, curY + 0.45, 0.95, 0.95, 8, PAL.bronze)
  glow(0, 0, curY + 1.4, 0.72, 0.45, 0.55, 0, true)

  // Антаблемент и большой бронзовый купол Зала Книги
  const entY = curY + 0.45 + hallH
  cyl(0, 0, entY, hallR + 0.55, 0.7, 14, PAL.whiteStoneDark)
  const domeTop = drawBronzeDome(ctx, X(0, 0), m.y + entY + 0.7, Z(0, 0), hallR + 0.35, 1.25, PAL.bronze)

  // Шпиль и ярко светящаяся верхушка
  const spireBase = domeTop - m.y
  cyl(0, 0, spireBase, 0.32, 3.8, 8, PAL.bronzeLight, 0.08)
  const orbY = spireBase + 3.8
  ctx.chunkAt(X(0, 0), Z(0, 0)).glow.cyl(X(0, 0), m.y + orbY, Z(0, 0), 0.72, 1.35, 10, '#ffffff', 0.45)
  ctx.glows.push(X(0, 0), m.y + orbY + 0.7, Z(0, 0))
  cyl(0, 0, orbY + 1.3, 0.14, 2.0, 6, PAL.bronzeLight, 0.02)

  blockArea(-baseR - 3.6, 0, baseR + 3.6, 0, (baseR + 3.6) * 2)
  return m.y + orbY + 3.4
}

/** Фианндил: Пекарня Ханны и Хлебный стол семерых судей-немагов */
function buildHannasBakery(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, cyl, roofCyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(14, m.L)
  const W = Math.max(10, m.W)
  const h = 4.6

  // Каменная площадка
  box(0, 0, -1.6, L + 1.2, 2.0, W + 1.2, PAL.whiteStoneDark)
  // Основной корпус пекарни (сдвинут к -v, чтобы на +v разместить открытую веранду с Хлебным столом)
  box(-L * 0.06, -W * 0.16, 0.4, L * 0.72, h, W * 0.54, PAL.whiteStone)
  box(-L * 0.06, -W * 0.16, 0.4 + h, L * 0.76, 0.32, W * 0.58, PAL.whiteStoneDark)
  roofCyl(-L * 0.06, -W * 0.16, 0.72 + h, Math.max(L * 0.72, W * 0.54) * 0.64, 2.4, 4, PAL.patina, 0, false, Math.PI / 4)

  // Большая кирпично-белокаменная печь сбоку (-u) с трубой, жаром и дымом
  const ovenU = L * 0.36
  const ovenV = -W * 0.16
  cyl(ovenU, ovenV, 0.4, 2.1, 2.2, 10, PAL.terracottaDark)
  cyl(ovenU, ovenV, 2.6, 2.0, 1.4, 10, PAL.terracotta, 0.7)
  cyl(ovenU, ovenV, 3.8, 0.52, 4.6, 8, PAL.whiteStoneDark, 0.38)
  glow(ovenU, ovenV + 1.95, 1.1, 0.9, 0.85, 0.2, 0, true)
  ctx.smokeSrc.push([X(ovenU, ovenV), m.y + 8.6, Z(ovenU, ovenV)])

  // Светящиеся окна и дверь пекарни
  for (let k = -1; k <= 1; k++) {
    glow(-L * 0.06 + k * 2.6, -W * 0.16 + W * 0.27 + 0.04, 2.0, 0.85, 1.25, 0.1)
  }

  // Навес веранды и ХЛЕБНЫЙ СТОЛ КОЛЛЕГИИ ИСХОДА с 7 стульями судей на фасаде (+v)
  const tblV = W * 0.26
  const tblL = Math.min(7.6, L * 0.56)
  box(0, tblV, 3.45, tblL + 2.2, 0.18, 3.8, PAL.timber)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(sx * (tblL * 0.5 + 0.85), tblV + sz * 1.6, 0.4, 0.2, 3.05, 0.2, PAL.timberDark)
  }
  // Длинный стол из тёмного дерева
  box(0, tblV, 0.4, tblL, 0.85, 1.35, PAL.timber)
  // Караваи хлеба, миски с белыми и чёрными бобами, светильник
  for (let k = -2; k <= 2; k++) {
    cyl(k * (tblL * 0.18), tblV + (k % 2 ? 0.2 : -0.2), 1.25, 0.3, 0.22, 8, k % 2 ? '#d6a456' : PAL.bronze, 0.22)
  }
  glow(0, tblV, 1.25, 0.36, 0.42, 0.36, 0, true)

  // Ровно семь стульев судей-немагов вокруг стола (3 сверху, 3 снизу, 1 во главе)
  for (let k = -1; k <= 1; k++) {
    const cu = k * (tblL * 0.32)
    box(cu, tblV - 1.05, 0.4, 0.55, 0.48, 0.55, PAL.timberDark)
    box(cu, tblV - 1.28, 0.88, 0.55, 0.55, 0.12, PAL.timberDark)
    box(cu, tblV + 1.05, 0.4, 0.55, 0.48, 0.55, PAL.timberDark)
    box(cu, tblV + 1.28, 0.88, 0.55, 0.55, 0.12, PAL.timberDark)
  }
  box(-tblL * 0.5 - 0.55, tblV, 0.4, 0.58, 0.52, 0.62, PAL.bronzeDark)
  box(-tblL * 0.5 - 0.8, tblV, 0.92, 0.14, 0.65, 0.62, PAL.bronzeDark)

  // Мешки муки у входа
  for (let k = 0; k < 3; k++) {
    cyl(-L * 0.38 + k * 0.72, W * 0.24, 0.4, 0.32, 0.68, 7, '#e8dfc8', 0.26)
  }

  blockArea(-L / 2, 0, L / 2, 0, W + 1.4)
  return m.y + 8.8
}

/** Фианндил: Ярус переписчиков со следами пожара 994 года и книжными галереями */
function buildScribesHall(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(18, m.L)
  const W = Math.max(12, m.W)
  const h1 = 4.8
  const h2 = 3.8

  box(0, 0, -1.6, L + 1.4, 2.0, W + 1.4, PAL.whiteStoneDark)
  // Нижний белокаменный ярус архивов с колоннадой по фасаду
  box(0, 0, 0.4, L, h1, W * 0.78, PAL.whiteStone)
  box(0, 0, 0.4 + h1, L + 0.6, 0.45, W * 0.84, PAL.whiteStoneDark)
  const cols = ctx.mobile ? 5 : 7
  for (let k = 0; k < cols; k++) {
    const u = -L * 0.42 + (k / (cols - 1)) * L * 0.84
    cyl(u, W * 0.44, 0.4, 0.3, h1, 8, PAL.whiteStoneMid)
  }
  for (let k = -2; k <= 2; k++) {
    glow(k * (L * 0.17), W * 0.39 + 0.05, 2.0, 0.9, 1.8, 0.12)
  }

  // Левая половина верхнего Яруса переписчиков уцелела под бронзовым/зелёным покрытием
  box(-L * 0.24, -W * 0.04, 0.85 + h1, L * 0.46, h2, W * 0.66, PAL.whiteStoneMid)
  drawBronzeDome(ctx, X(-L * 0.24, -W * 0.04), m.y + 0.85 + h1 + h2, Z(-L * 0.24, -W * 0.04), Math.min(L * 0.18, W * 0.3), 0.9, PAL.patina)

  // Правая половина верхнего яруса — обгоревшие стены и чёрные стропила пожара 994 года
  box(L * 0.24, -W * 0.04, 0.85 + h1, L * 0.44, 1.4, W * 0.66, PAL.ash)
  for (let k = 0; k < 4; k++) {
    const bu = L * 0.06 + k * (L * 0.11)
    box(bu, -W * 0.28, 0.85 + h1, 0.55, h2 * (0.85 - (k % 2) * 0.25), 0.55, PAL.charcoalMid)
    box(bu, W * 0.2, 0.85 + h1, 0.45, h2 * 0.6, 0.45, PAL.charcoal)
    // Поваленные/обугленные балки кровли
    box(bu, -W * 0.04, 0.85 + h1 + 2.1, 0.24, 0.24, W * 0.64, PAL.charcoal, 0.12 * (k - 1.5))
  }

  blockArea(-L / 2, 0, L / 2, 0, W + 1.4)
  return m.y + 0.85 + h1 + h2 + 3.5
}

/** Фианндил: Двор Пяти Школ (каре с арками, внутренним двором и павильоном) */
function buildFiveCourtsHall(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(18, m.L)
  const W = Math.max(14, m.W)
  const wing = 3.8
  const h = 5.4

  box(0, 0, -1.6, L + 1.2, 2.0, W + 1.2, PAL.whiteStoneDark)
  for (const sd of [-1, 1]) {
    box(sd * (L / 2 - wing / 2), 0, 0.4, wing, h, W, PAL.whiteStone)
    box(sd * (L / 2 - wing / 2), 0, 0.4 + h, wing + 0.4, 0.4, W + 0.4, PAL.patina)
  }
  box(0, -W / 2 + wing / 2, 0.4, L - wing * 2 + 0.2, h + 1.2, wing, PAL.whiteStoneMid)
  box(0, -W / 2 + wing / 2, 1.6 + h, L - wing * 2 + 0.4, 0.4, wing + 0.4, PAL.patina)
  for (const sd of [-1, 1]) {
    box(sd * (L * 0.28), W / 2 - wing / 2, 0.4, L * 0.34, h, wing, PAL.whiteStone)
  }
  // Ворота каре и малый бронзовый купол над аркой
  box(0, W / 2 - wing / 2, 3.6, L * 0.34, h - 3.2, wing, PAL.whiteStoneMid)
  drawBronzeDome(ctx, X(0, -W / 2 + wing / 2), m.y + 2.0 + h, Z(0, -W / 2 + wing / 2), 2.3, 1.1, PAL.bronze)

  // Внутренний двор: фонтан-чаша и знамёна 5 школ
  cyl(0, 0, 0.4, 1.8, 0.65, 10, PAL.whiteStoneMid)
  cyl(0, 0, 1.05, 1.45, 0.08, 10, PAL.water)
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2
    box(Math.cos(a) * 3.2, Math.sin(a) * 3.2, 0.4, 0.14, 3.6, 0.14, PAL.timber)
    box(Math.cos(a) * 3.2 + 0.45, Math.sin(a) * 3.2, 3.0, 0.9, 0.85, 0.06, SCHOOL_COLORS[k], a)
  }
  glow(0, -W / 2 + wing + 0.05, 2.8, 1.2, 1.6, 0.12, 0, true)

  blockArea(-L / 2, 0, L / 2, 0, W + 1.4)
  return m.y + h + 4.8
}

/** Фианндил: предмостная руина и сторожка у Моста Пяти Дворов */
function buildBridgeGatehouse(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(10, m.L)
  const W = Math.max(8, m.W)

  box(0, 0, -1.5, L + 0.8, 1.9, W + 0.8, PAL.whiteStoneDark)
  // Небольшая будка смотрителя моста + полуобрушенная арка-пилон
  box(-L * 0.24, 0, 0.4, L * 0.4, 3.6, W * 0.62, PAL.whiteStone)
  box(-L * 0.24, 0, 4.0, L * 0.46, 0.35, W * 0.68, PAL.patina)
  glow(-L * 0.04 + 0.05, 0, 1.8, 0.1, 1.0, 0.8, 0, true)

  // Подпиленный/треснувший пилон старого моста и ремонтные доски рядом
  box(L * 0.24, -W * 0.22, 0.4, 1.5, 4.4, 1.5, PAL.whiteStoneMid)
  box(L * 0.24, W * 0.22, 0.4, 1.5, 2.1, 1.5, PAL.whiteStoneDark, 0.22)
  for (let k = 0; k < 4; k++) {
    box(L * 0.18, 0, 0.4 + k * 0.16, 4.2, 0.14, 0.45, PAL.timberLight, 0.12 * (k - 1.5))
  }
  cyl(L * 0.38, -W * 0.32, 0.4, 0.25, 2.6, 6, PAL.timber)
  glow(L * 0.38, -W * 0.32, 3.0, 0.35, 0.45, 0.35, 0, true)

  blockArea(-L / 2, 0, L / 2, 0, W + 1)
  return m.y + 5.2
}

/** Рисует обугленный чёрный остов сгоревшей верфи (рёбра шпангоутов, стапели, угли и дым) */
function drawBurnedShipyardAt(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  rot: number,
  L: number,
  W: number,
  markIdx?: number
): void {
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const X = (u: number, v: number): number => x + u * c - v * s
  const Z = (u: number, v: number): number => z + u * s + v * c
  const b = (u: number, v: number, dy: number, su: number, sy: number, sv: number, col: string, er = 0): void => {
    const wx = X(u, v)
    const wz = Z(u, v)
    ctx.chunkAt(wx, wz).solid.box(wx, y + dy, wz, su, sy, sv, col, rot + er)
  }

  // Закопчённый дощатый стапель и обугленные балки эллинга
  b(0, 0, -1.4, L, 1.65, W * 0.85, PAL.ash)
  b(0, 0, 0.25, L * 0.94, 0.2, W * 0.78, PAL.charcoalMid)

  // Обгорелые стойки навеса стапеля (часть сломана на разной высоте)
  const posts = ctx.mobile ? 4 : 6
  for (let i = 0; i < posts; i++) {
    const u = -L * 0.42 + (i / (posts - 1)) * L * 0.84
    for (const sd of [-1, 1]) {
      const ph = 3.2 + ((i * 3 + (sd > 0 ? 1 : 2)) % 4) * 0.9
      b(u, sd * W * 0.36, 0.35, 0.36, ph, 0.36, PAL.charcoal, (i % 3 - 1) * 0.08)
    }
    if (i % 2 === 0) {
      b(u, 0, 3.8 + (i % 3) * 0.5, 0.26, 0.26, W * 0.72, PAL.charcoalMid, (i % 2 ? 0.14 : -0.18))
    }
  }

  // Главный обугленный киль остова сгоревшего корабля
  const hullL = L * 0.78
  const hullW = Math.min(7.5, W * 0.46)
  b(0, 0, 0.45, hullL, 0.95, 0.95, PAL.charcoal)
  // Обугленные форштевень и ахтерштевень
  b(hullL * 0.5, 0, 0.7, 0.8, 3.8, 0.75, PAL.charcoal, -0.32)
  b(-hullL * 0.48, 0, 0.7, 0.9, 3.2, 1.8, PAL.charcoalMid, 0.15)

  // Рёбра шпангоутов, торчащие вверх с обоих бортов
  const nRibs = ctx.mobile ? 7 : 11
  for (let k = 0; k < nRibs; k++) {
    const t = k / (nRibs - 1)
    const u = -hullL * 0.42 + t * hullL * 0.84
    const taper = Math.sin(t * Math.PI) * 0.55 + 0.45
    const rw = hullW * taper
    const ribH = (3.4 + (k % 3) * 0.45) * (0.65 + taper * 0.35)
    // Днищевые ветви шпангоута
    b(u, 0, 0.95, 0.32, 0.34, rw, PAL.charcoalMid)
    // Вертикально-изогнутые рёбра бортов (некоторые отломаны короче)
    for (const sd of [-1, 1]) {
      const broken = (k + (sd > 0 ? 1 : 0)) % 4 === 0
      const rh = broken ? ribH * 0.45 : ribH
      b(u, sd * (rw * 0.5), 0.95, 0.32, rh, 0.38, PAL.charcoal, sd * 0.14)
      // Остаток обгоревшей обшивки у основания
      if (k < nRibs - 1 && !broken) {
        b(u + hullL * 0.04, sd * (rw * 0.48), 1.35, hullL / nRibs, 0.55, 0.16, PAL.charcoalMid)
      }
    }
  }

  // Тлеющие угли на стапеле + дым
  for (let k = -2; k <= 2; k++) {
    const eu = k * (hullL * 0.16)
    const ev = (k % 2 ? 0.6 : -0.7)
    const wx = X(eu, ev)
    const wz = Z(eu, ev)
    ctx.chunkAt(wx, wz).glow.box(wx, y + 0.48, wz, 1.1, 0.18, 0.9, '#ffffff', rot + k * 0.4)
    if (k % 2 === 0) {
      ctx.glows.push(wx, y + 0.65, wz)
      ctx.smokeSrc.push([wx, y + 1.8, wz])
    }
  }

  if (markIdx !== undefined) {
    ctx.fillLine([[X(-L / 2, 0), Z(-L / 2, 0)], [X(L / 2, 0), Z(L / 2, 0)]], W + 1.5, markIdx + 1)
  } else {
    ctx.fillLine([[X(-L / 2, 0), Z(-L / 2, 0)], [X(L / 2, 0), Z(L / 2, 0)]], W + 1.0, -1)
  }
}

/** Теэльондо: Меняльный дом Карсы */
function buildExchangeHouse(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(14, m.L)
  const W = Math.max(10, m.W)
  const h = 5.4

  box(0, 0, -1.5, L + 1, 1.9, W + 1, PAL.whiteStoneDark)
  box(0, 0, 0.4, L, h, W * 0.82, PAL.whiteStone)
  box(0, 0, 0.4 + h, L + 0.5, 0.45, W * 0.88, PAL.bronzeDark)
  for (let k = -2; k <= 2; k++) {
    cyl(k * (L * 0.18), W * 0.45, 0.4, 0.3, h, 8, PAL.whiteStoneMid)
    glow(k * (L * 0.18), W * 0.41 + 0.05, 2.2, 0.8, 1.6, 0.12)
  }
  const topY = drawBronzeDome(ctx, X(0, 0), m.y + 0.85 + h, Z(0, 0), Math.min(L, W) * 0.24, 1.05, PAL.bronze)
  blockArea(-L / 2, 0, L / 2, 0, W + 1.2)
  return topY + 1.0
}

/** Теэльондо: Обитель Школы Воды */
function buildWaterTemple(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(15, m.L)
  const W = Math.max(11, m.W)
  const h = 6.0

  box(0, 0, -1.5, L + 1.2, 2.0, W + 1.2, PAL.whiteStoneDark)
  box(0, -W * 0.08, 0.5, L * 0.86, h, W * 0.66, PAL.whiteStone)
  for (let k = -2; k <= 2; k++) {
    cyl(k * (L * 0.18), W * 0.28, 0.5, 0.32, h, 8, PAL.whiteStoneMid)
  }
  // Большая каменная чаша Школы Воды перед входом (+v)
  cyl(0, W * 0.42, 0.5, 1.6, 0.75, 12, PAL.whiteStoneMid)
  cyl(0, W * 0.42, 1.22, 1.35, 0.08, 12, PAL.water)
  glow(0, W * 0.42, 1.3, 0.6, 0.2, 0.6, 0, true)

  const domeTop = drawBronzeDome(ctx, X(0, -W * 0.08), m.y + 0.5 + h, Z(0, -W * 0.08), Math.min(L, W) * 0.26, 1.15, PAL.patina)
  blockArea(-L / 2, 0, L / 2, 0, W + 1.4)
  return domeTop + 1.5
}

/** Рисует горную вышку Школы Свода с бронзовой подзорной трубой под деревянным куполом */
function drawWatchTowerAt(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  rot: number,
  scale = 1.0,
  markIdx?: number
): number {
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const X = (u: number, v: number): number => x + u * c - v * s
  const Z = (u: number, v: number): number => z + u * s + v * c
  const ch = ctx.chunkAt(x, z)

  const R = 2.5 * scale
  const baseH = 3.8 * scale
  const deckY = y + baseH
  const deckH = 2.6 * scale

  // Каменный цоколь-опора (уходит на -2 м в склон)
  ch.solid.cyl(x, y - 2.0, z, R + 0.6, baseH + 2.0, 8, PAL.whiteStoneDark, R * 0.94, true, rot)
  ch.solid.cyl(x, deckY - 0.2, z, R + 0.8, 0.35, 8, PAL.whiteStone, R + 0.8, true, rot)

  // Восемь деревянных стоек верхней смотровой площадки + перила
  for (let k = 0; k < 8; k++) {
    const a = rot + (k / 8) * Math.PI * 2
    ch.solid.box(x + Math.cos(a) * R, deckY, z + Math.sin(a) * R, 0.22, deckH, 0.22, PAL.timberDark, a)
  }

  // Деревянный купол (сегментная полусфера из тёплого дерева с широкой смотровой прорезью на +v!)
  const domeBase = deckY + deckH
  const steps = ctx.mobile ? 4 : 5
  const dr = (R + 0.45) * 1.0
  for (let i = 0; i < steps; i++) {
    const a0 = (i / steps) * (Math.PI / 2)
    const a1 = ((i + 1) / steps) * (Math.PI / 2)
    const y0 = domeBase + Math.sin(a0) * dr * 0.95
    const dy = (Math.sin(a1) - Math.sin(a0)) * dr * 0.95
    const r0 = Math.cos(a0) * dr
    const r1 = Math.max(0.05, Math.cos(a1) * dr)
    ch.solid.cyl(x, y0, z, r0, dy, 10, i % 2 ? PAL.timber : PAL.timberDark, r1, i === steps - 1, rot)
  }
  // Смотровая прорезь в куполе (+v)
  ch.solid.box(X(0, dr * 0.65), domeBase + dr * 0.35, Z(0, dr * 0.65), 1.35 * scale, dr * 0.72, 1.35 * scale, '#1c1816', rot)

  // Бронзовая подзорная труба на лафете, выступающая из купола вверх и вперёд (+v)
  const scopeBaseY = deckY + deckH * 0.65
  ch.solid.box(x, deckY, z, 0.65 * scale, deckH * 0.62, 0.65 * scale, PAL.timberDark, rot)
  const lenSegs = 6
  const scopeLen = 4.2 * scale
  for (let k = 0; k < lenSegs; k++) {
    const f = k / (lenSegs - 1)
    const sv = -0.5 * scale + f * scopeLen
    const sy = scopeBaseY + f * 1.85 * scale
    const sr = (0.16 + f * 0.16) * scale
    const sx = X(0, sv)
    const sz = Z(0, sv)
    ctx.chunkAt(sx, sz).solid.cyl(sx, sy, sz, sr, 0.65 * scale, 8, k === lenSegs - 1 ? PAL.bronzeLight : PAL.bronze, sr, true, rot)
  }
  // Тёплый фонарь наблюдателей на смотровой площадке
  ch.glow.box(X(R * 0.7, 0), deckY + 1.1, Z(R * 0.7, 0), 0.3, 0.42, 0.3, '#ffffff', rot)
  ctx.glows.push(X(R * 0.7, 0), deckY + 1.3, Z(R * 0.7, 0))

  if (markIdx !== undefined) {
    ctx.fillLine([[x - 0.1, z], [x + 0.1, z]], (R + 1.2) * 2, markIdx + 1)
  } else {
    ctx.fillLine([[x - 0.1, z], [x + 0.1, z]], (R + 1.0) * 2, -1)
  }
  return domeBase + dr
}

/** Рисует Камень большой волны (Кэаналос) с бронзовой отметкой уровня потопа 986 г. */
function drawWaveStoneAt(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  rot: number,
  scale = 1.0,
  markIdx?: number
): number {
  const ch = ctx.chunkAt(x, z)
  const r = 2.8 * scale
  // Каменный постамент
  ch.solid.cyl(x, y - 1.6, z, r + 0.8, 2.0, 10, PAL.whiteStoneDark)
  ch.solid.cyl(x, y + 0.4, z, r, 0.35, 10, PAL.whiteStoneMid)

  // Высокий природный монолит (нижняя часть темнее — след воды, верх светлый)
  const hWet = 2.9 * scale
  const hDry = 2.2 * scale
  ch.solid.cyl(x, y + 0.75, z, 1.55 * scale, hWet, 7, '#6b706c', 1.32 * scale, true, rot)
  // Бронзовая отметка уровня потопа 986 года!
  const markY = y + 0.75 + hWet
  ch.solid.cyl(x, markY, z, 1.46 * scale, 0.24 * scale, 7, PAL.bronzeLight, 1.46 * scale, true, rot)
  ch.solid.cyl(x, markY + 0.24 * scale, z, 1.3 * scale, hDry, 7, PAL.whiteStone, 0.75 * scale, true, rot)

  // Памятная табличка и фонарь Нивии у подножия
  const fx = x + Math.cos(rot) * (r * 0.85)
  const fz = z + Math.sin(rot) * (r * 0.85)
  ch.solid.box(fx, y + 0.4, fz, 0.9, 1.2, 0.45, PAL.whiteStoneDark, rot)
  ch.glow.box(fx, y + 1.6, fz, 0.3, 0.4, 0.3, '#ffffff', rot)
  ctx.glows.push(fx, y + 1.8, fz)

  if (markIdx !== undefined) {
    ctx.fillLine([[x - 0.1, z], [x + 0.1, z]], (r + 1.2) * 2, markIdx + 1)
  } else {
    ctx.blockProp(x, z, r + 0.8)
  }
  return markY + hDry + 0.6
}

/** Аэнанор: печи горшечников с глиняными амфорами и дымом */
function buildPottersKilns(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(14, m.L)
  const W = Math.max(10, m.W)

  box(0, 0, -1.4, L + 1, 1.8, W + 1, PAL.whiteStoneDark)
  // Три купольные кирпично-глиняные печи в ряд
  const nKilns = 3
  for (let k = 0; k < nKilns; k++) {
    const ku = -L * 0.28 + k * (L * 0.28)
    const kv = -W * 0.14
    cyl(ku, kv, 0.4, 1.85, 1.8, 10, PAL.terracottaDark)
    cyl(ku, kv, 2.2, 1.75, 1.6, 10, PAL.terracotta, 0.55)
    cyl(ku, kv, 3.6, 0.42, 2.4, 8, PAL.terracottaDark, 0.32)
    glow(ku, kv + 1.78, 0.95, 0.65, 0.75, 0.16, 0, k === 1)
    ctx.smokeSrc.push([X(ku, kv), m.y + 6.2, Z(ku, kv)])
  }
  // Глиняные горшки и амфоры на поддоне перед печами
  for (let k = -3; k <= 3; k++) {
    const pu = k * (L * 0.11)
    cyl(pu, W * 0.26, 0.4, 0.32, 0.72, 8, k % 2 ? PAL.terracotta : PAL.terracottaDark, 0.22)
    cyl(pu, W * 0.26, 1.12, 0.16, 0.22, 8, PAL.terracotta)
  }

  blockArea(-L / 2, 0, L / 2, 0, W + 1.2)
  return m.y + 6.4
}

/** Аэнанор: Бумажные дворы (рамы сушки бумаги и чаны каракатицы) */
function buildPaperYards(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(14, m.L)
  const W = Math.max(10, m.W)

  box(0, 0, -1.4, L + 1, 1.8, W + 1, PAL.whiteStoneDark)
  box(-L * 0.26, -W * 0.14, 0.4, L * 0.38, 3.6, W * 0.56, PAL.whiteStone)
  box(-L * 0.26, -W * 0.14, 4.0, L * 0.42, 0.35, W * 0.62, PAL.patina)

  // Чаны для чернил каракатицы и глиняные кувшины
  for (let k = 0; k < 3; k++) {
    const cv = -W * 0.22 + k * (W * 0.22)
    cyl(0, cv, 0.4, 0.65, 0.75, 10, PAL.timber)
    cyl(0, cv, 1.12, 0.54, 0.06, 10, '#161b2e')
    cyl(0.95, cv, 0.4, 0.28, 0.68, 8, PAL.terracotta, 0.18)
  }

  // Деревянные рамы для сушки листов бумаги
  for (let r = 0; r < 3; r++) {
    const rv = -W * 0.24 + r * (W * 0.24)
    const ru = L * 0.24
    box(ru - 1.8, rv, 0.4, 0.16, 2.5, 0.16, PAL.timberDark)
    box(ru + 1.8, rv, 0.4, 0.16, 2.5, 0.16, PAL.timberDark)
    box(ru, rv, 2.75, 3.8, 0.14, 0.14, PAL.timber)
    box(ru, rv, 1.05, 3.3, 1.55, 0.08, PAL.paper)
  }

  blockArea(-L / 2, 0, L / 2, 0, W + 1.2)
  return m.y + 4.8
}

/** Аэнанор: Торг судьи Фенна с весами и рядами гончарных изделий */
function buildPotMarket(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const { X, Z, box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(14, m.L)
  const W = Math.max(10, m.W)

  box(0, 0, -1.4, L + 1, 1.8, W + 1, PAL.whiteStoneDark)
  box(0, -W * 0.12, 0.4, L * 0.64, 4.4, W * 0.52, PAL.whiteStone)
  const domeTop = drawBronzeDome(ctx, X(0, -W * 0.12), m.y + 4.8, Z(0, -W * 0.12), Math.min(L, W) * 0.2, 1.05, PAL.bronze)
  // Открытые прилавки горшечников
  for (const sd of [-1, 1]) {
    box(sd * L * 0.24, W * 0.28, 0.4, 3.6, 0.85, 1.2, PAL.timber)
    for (let j = -1; j <= 1; j++) {
      cyl(sd * L * 0.24 + j * 1.0, W * 0.28, 1.25, 0.26, 0.55, 7, PAL.terracotta, 0.16)
    }
  }
  glow(0, W * 0.14 + 0.05, 2.2, 1.1, 1.5, 0.12, 0, true)
  blockArea(-L / 2, 0, L / 2, 0, W + 1.2)
  return domeTop + 0.8
}

/** Рисует тропический амбар на сваях (с учётом локальных высот для каждой сваи!) */
function drawStiltGranaryAt(
  ctx: CityCustomCtx,
  x: number,
  z: number,
  rot: number,
  L: number,
  W: number,
  paintedErrors: boolean,
  markIdx?: number
): number {
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const X = (u: number, v: number): number => x + u * c - v * s
  const Z = (u: number, v: number): number => z + u * s + v * c

  // Платформа держится на максимальной высоте земли под углом + запас 1.65 м на сваях
  let maxG = -100
  for (const su of [-L * 0.42, 0, L * 0.42]) {
    for (const sv of [-W * 0.42, W * 0.42]) {
      maxG = Math.max(maxG, ctx.heightAt(X(su, sv), Z(su, sv)))
    }
  }
  const deckY = maxG + 1.75
  const wallH = 2.65
  const roofH = 1.85

  // 6 деревянных свай с противокрысиными дисками
  for (const su of [-L * 0.4, 0, L * 0.4]) {
    for (const sv of [-W * 0.4, W * 0.4]) {
      const px = X(su, sv)
      const pz = Z(su, sv)
      const gy = ctx.heightAt(px, pz)
      const pileBot = gy - 1.2
      const pileH = Math.max(1.5, deckY - pileBot)
      const ch = ctx.chunkAt(px, pz)
      ch.solid.cyl(px, pileBot, pz, 0.2, pileH, 6, PAL.timberDark)
      // Противокрысиный диск перед настилом
      ch.solid.cyl(px, deckY - 0.35, pz, 0.42, 0.1, 8, PAL.timber)
    }
  }

  const chC = ctx.chunkAt(x, z)
  // Дощатый помост с выступающим передним крылечком
  chC.solid.box(x, deckY, z, L + 0.9, 0.24, W + 1.4, PAL.timber, rot)
  // Приставная лесенка к помосту (+v)
  const lx = X(0, W * 0.5 + 0.9)
  const lz = Z(0, W * 0.5 + 0.9)
  const lgy = ctx.heightAt(lx, lz)
  const steps = 4
  for (let i = 0; i < steps; i++) {
    const f = (i + 0.5) / steps
    const sx = X(0, W * 0.5 + 1.4 - f * 0.9)
    const sz = Z(0, W * 0.5 + 1.4 - f * 0.9)
    ctx.chunkAt(sx, sz).solid.box(sx, lgy + f * (deckY - lgy), sz, 1.25, 0.12, 0.28, PAL.timberLight, rot)
  }

  // Стены амбара и двускатная тростниковая/деревянная крыша
  chC.solid.box(x, deckY + 0.24, z, L * 0.88, wallH, W * 0.84, PAL.timberLight, rot)
  // Карниз и крыша
  const roofY = deckY + 0.24 + wallH
  chC.roof.cyl(x, roofY, z, Math.max(L, W) * 0.68, roofH, 4, PAL.thatch, 0, false, rot + Math.PI / 4)

  // Доска с долгом Башне на фасаде (+v)
  const bx = X(L * 0.2, W * 0.43 + 0.04)
  const bz = Z(L * 0.2, W * 0.43 + 0.04)
  ctx.chunkAt(bx, bz).solid.box(bx, deckY + 1.0, bz, 1.3, 0.95, 0.08, PAL.whiteStone, rot)
  if (paintedErrors) {
    // Кэландил: красные строчки проваленных предсказаний на стене амбара
    const rx = X(-L * 0.18, W * 0.43 + 0.04)
    const rz = Z(-L * 0.18, W * 0.43 + 0.04)
    ctx.chunkAt(rx, rz).solid.box(rx, deckY + 1.3, rz, 1.6, 0.65, 0.08, '#9e2622', rot)
  }

  if (markIdx !== undefined) {
    ctx.fillLine([[X(-L / 2, 0), Z(-L / 2, 0)], [X(L / 2, 0), Z(L / 2, 0)]], W + 1.5, markIdx + 1)
  } else {
    ctx.fillLine([[X(-L / 2, 0), Z(-L / 2, 0)], [X(L / 2, 0), Z(L / 2, 0)]], W + 1.0, -1)
  }
  return roofY + roofH + 0.3
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  const slug = slugOfSeed(ctx.seedName)
  const name = m.name || ''

  if (isTower(slug, name)) return buildGreatEastTower(ctx, m)
  if (isBakery(slug, name)) return buildHannasBakery(ctx, m)
  if (isScribes(slug, name)) return buildScribesHall(ctx, m)
  if (isBridgeGate(slug, name)) return buildBridgeGatehouse(ctx, m)
  if (isFiveCourts(slug, name)) return buildFiveCourtsHall(ctx, m)
  if (isBurnedYard(slug, name)) {
    drawBurnedShipyardAt(ctx, m.x, m.y, m.z, m.rot, Math.max(18, m.L), Math.max(10, m.W), m.i)
    return m.y + 5.5
  }
  if (isExchange(slug, name)) return buildExchangeHouse(ctx, m)
  if (isWaterTemple(slug, name)) return buildWaterTemple(ctx, m)
  if (isWatchTower(slug, name)) return drawWatchTowerAt(ctx, m.x, m.y, m.z, m.rot, 1.0, m.i)
  if (isWaveStone(slug, name)) return drawWaveStoneAt(ctx, m.x, m.y, m.z, m.rot, 1.0, m.i)
  if (isKilns(slug, name)) return buildPottersKilns(ctx, m)
  if (isPaperYard(slug, name)) return buildPaperYards(ctx, m)
  if (isPotMarket(slug, name)) return buildPotMarket(ctx, m)
  if (isGranary(name)) {
    return drawStiltGranaryAt(ctx, m.x, m.z, m.rot, Math.max(6.8, m.L), Math.max(4.8, m.W), slug === 'kelandil', m.i)
  }

  return null
}

/** Проверяет, свободен ли прямоугольник (u, v) от зданий, дорог, воды и стен */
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

/** Расстояние от точки до ближайшего отрезка моста */
function nearAnyBridge(ctx: CityCustomCtx, x: number, z: number, pad: number): boolean {
  for (const B of ctx.bridges) {
    const px = x - B.a[0]
    const pz = z - B.a[1]
    const d = px * B.ux + pz * B.uz
    if (d < -pad || d > B.L + pad) continue
    const lat = Math.abs(-px * B.uz + pz * B.ux)
    if (lat < B.w / 2 + pad) return true
  }
  return false
}

/** Фианндил: 5 университетских Дворов, украшения мостов и Разрушенный мост Пяти Дворов поперёк ручья */
function buildFianndilFeatures(ctx: CityCustomCtx, R: () => number): void {
  // 1. Украшаем существующие мосты Фианндила белокаменными обелисками с фонарями на устоях
  for (const B of ctx.bridges) {
    const px = -B.uz
    const pz = B.ux
    for (const d of [0.8, B.L - 0.8]) {
      for (const sd of [-1, 1]) {
        const ox = B.a[0] + B.ux * d + px * sd * (B.w / 2 - 0.2)
        const oz = B.a[1] + B.uz * d + pz * sd * (B.w / 2 - 0.2)
        const oy = d < B.L / 2 ? B.ya : B.yb
        const ch = ctx.chunkAt(ox, oz)
        ch.solid.box(ox, oy, oz, 0.65, 2.2, 0.65, PAL.whiteStone)
        ch.solid.cyl(ox, oy + 2.2, oz, 0.35, 0.5, 4, PAL.bronze, 0)
        ch.glow.box(ox, oy + 1.6, oz, 0.32, 0.4, 0.32, '#ffffff')
      }
    }
  }

  // 2. Разрушенный мост Пяти Дворов прямо поперёк ручья (подпиленные опоры + перекинутые доски)
  if (ctx.rivers.length) {
    let targetBridgePt: P2 | null = null
    for (const [bi, nm] of ctx.marks) {
      if (/мост/i.test(nm) && ctx.blds[bi]) {
        targetBridgePt = ctx.centerOf(ctx.blds[bi].r)
        break
      }
    }

    let bestSeg: { mid: P2; ux: number; uz: number; w: number; score: number } | null = null
    for (const rv of ctx.rivers) {
      for (let i = 1; i < rv.r.length; i++) {
        const a = rv.r[i - 1]
        const b = rv.r[i]
        const len = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (len < 3) continue
        const mid: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
        if (mid[0] < 20 || mid[1] < 20 || mid[0] > ctx.W - 20 || mid[1] > ctx.H - 20) continue
        if (nearAnyBridge(ctx, mid[0], mid[1], 14)) continue
        const distCenter = Math.hypot(mid[0] - ctx.center[0], mid[1] - ctx.center[1])
        if (distCenter > ctx.radius * 0.95) continue
        const distTarget = targetBridgePt ? Math.hypot(mid[0] - targetBridgePt[0], mid[1] - targetBridgePt[1]) : distCenter
        if (!bestSeg || distTarget < bestSeg.score) {
          bestSeg = { mid, ux: (b[0] - a[0]) / len, uz: (b[1] - a[1]) / len, w: rv.w, score: distTarget }
        }
      }
    }

    if (bestSeg) {
      // Направление поперёк ручья
      const cx = -bestSeg.uz
      const cz = bestSeg.ux
      const rot = Math.atan2(cz, cx)
      const halfSpan = Math.max(11, bestSeg.w * 0.65 + 4.5)
      const ax = bestSeg.mid[0] - cx * halfSpan
      const az = bestSeg.mid[1] - cz * halfSpan
      const bx = bestSeg.mid[0] + cx * halfSpan
      const bz = bestSeg.mid[1] + cz * halfSpan
      const ya = Math.max(0.35, ctx.heightAt(ax, az))
      const yb = Math.max(0.35, ctx.heightAt(bx, bz))
      const deckH = Math.max(ya, yb) + 1.35

      // Береговые белокаменные устои
      for (const [ux, uz, uy] of [[ax, az, ya], [bx, bz, yb]] as const) {
        ctx.chunkAt(ux, uz).solid.box(ux, uy - 2.0, uz, 4.4, deckH - uy + 2.1, 4.8, PAL.whiteStoneMid, rot)
      }

      // Два полуразрушенных каменных быка в воде с ПОДПИЛЕННЫМИ опорами и упавшими обломками арки
      for (const f of [-0.36, 0.36]) {
        const px = bestSeg.mid[0] + cx * halfSpan * f
        const pz = bestSeg.mid[1] + cz * halfSpan * f
        const ch = ctx.chunkAt(px, pz)
        // Нижняя часть быка в воде
        ch.solid.box(px, -2.5, pz, 2.2, 2.8, 4.4, PAL.whiteStoneDark, rot)
        // Подпиленный тёмный пропил над водой и наклонённая верхняя часть опоры
        ch.solid.box(px, 0.3, pz, 1.5, 0.42, 3.8, PAL.charcoalMid, rot)
        ch.solid.box(px + cx * 0.15, 0.72, pz + cz * 0.15, 2.0, deckH - 0.8, 4.1, PAL.whiteStone, rot + f * 0.18)
        // Упавшие обломки каменной арки в ручье рядом с опорой
        ch.solid.box(px - cz * 2.8, -0.7, pz + cx * 2.8, 1.7, 1.1, 1.4, PAL.whiteStoneMid, rot + 0.5)
      }

      // Перекинутые доски поперёк воды поверх разрушенных опор (две параллельные неровные колеи настила + перильца)
      const segs = 5
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs
        const t1 = (i + 1) / segs
        const p0: P2 = [ax + (bx - ax) * t0, az + (bz - az) * t0]
        const p1: P2 = [ax + (bx - ax) * t1, az + (bz - az) * t1]
        const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1])
        const mx = (p0[0] + p1[0]) / 2
        const mz = (p0[1] + p1[1]) / 2
        const sag = Math.sin(((t0 + t1) * 0.5) * Math.PI) * -0.25
        const rseg = rot + (i % 2 ? 0.035 : -0.035)
        ctx.chunkAt(mx, mz).solid.box(mx, deckH + sag, mz, len + 0.35, 0.2, 2.7, i % 2 ? PAL.timberLight : PAL.timber, rseg)
        // Поручни из тонких жердей и столбиков
        for (const sd of [-1.25, 1.25]) {
          const sx = mx - cz * sd
          const sz = mz + cx * sd
          ctx.chunkAt(sx, sz).solid.box(sx, deckH + sag + 0.2, sz, 0.12, 0.95, 0.12, PAL.timberDark)
          ctx.chunkAt(sx, sz).solid.box(sx, deckH + sag + 1.05, sz, len + 0.2, 0.1, 0.1, PAL.timber, rseg)
        }
        ctx.addClimb(p0[0], p0[1], p1[0], p1[1], 2.5, deckH + sag + 0.2, deckH + sag + 0.2)
      }
      ctx.fillLine([[ax, az], [bx, bz]], 3.2, -3)

      // 2b. Два дополнительных белокаменных университетских мостика Дворов над ручьём
      const brokenMid: P2 = [bestSeg.mid[0], bestSeg.mid[1]]
      const courtBridges: P2[] = [brokenMid]
      for (const rv of ctx.rivers) {
        for (let i = 1; i < rv.r.length && courtBridges.length < 3; i++) {
          const a = rv.r[i - 1]
          const b = rv.r[i]
          const len = Math.hypot(b[0] - a[0], b[1] - a[1])
          if (len < 3) continue
          const mid: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
          if (mid[0] < 24 || mid[1] < 24 || mid[0] > ctx.W - 24 || mid[1] > ctx.H - 24) continue
          if (Math.hypot(mid[0] - ctx.center[0], mid[1] - ctx.center[1]) > ctx.radius * 0.92) continue
          if (nearAnyBridge(ctx, mid[0], mid[1], 18)) continue
          if (courtBridges.some((q) => Math.hypot(q[0] - mid[0], q[1] - mid[1]) < 34)) continue
          const rux = (b[0] - a[0]) / len
          const ruz = (b[1] - a[1]) / len
          const cx2 = -ruz
          const cz2 = rux
          const hs = Math.max(10.5, rv.w * 0.62 + 4.0)
          const pA: P2 = [mid[0] - cx2 * hs, mid[1] - cz2 * hs]
          const pB: P2 = [mid[0] + cx2 * hs, mid[1] + cz2 * hs]
          // Береговые концы должны лежать на свободной земле
          if (ctx.gridAt(pA[0], pA[1]) > 0 || ctx.gridAt(pB[0], pB[1]) > 0) continue
          courtBridges.push(mid)

          const rot2 = Math.atan2(cz2, cx2)
          const yA = Math.max(0.35, ctx.heightAt(pA[0], pA[1]))
          const yB = Math.max(0.35, ctx.heightAt(pB[0], pB[1]))
          const brSteps = 6
          for (let k = 0; k < brSteps; k++) {
            const t0 = k / brSteps
            const t1 = (k + 1) / brSteps
            const q0: P2 = [pA[0] + (pB[0] - pA[0]) * t0, pA[1] + (pB[1] - pA[1]) * t0]
            const q1: P2 = [pA[0] + (pB[0] - pA[0]) * t1, pA[1] + (pB[1] - pA[1]) * t1]
            const y0 = yA + (yB - yA) * t0 + 1.8 * Math.sin(t0 * Math.PI)
            const y1 = yA + (yB - yA) * t1 + 1.8 * Math.sin(t1 * Math.PI)
            const sl = Math.hypot(q1[0] - q0[0], q1[1] - q0[1])
            const mx2 = (q0[0] + q1[0]) / 2
            const mz2 = (q0[1] + q1[1]) / 2
            const ym = (y0 + y1) / 2
            const ch2 = ctx.chunkAt(mx2, mz2)
            ch2.solid.box(mx2, ym - 0.3, mz2, sl + 0.25, 0.38, 3.6, PAL.whiteStone, rot2)
            for (const sd of [-1.65, 1.65]) {
              ch2.solid.box(mx2 - cz2 * sd, ym + 0.08, mz2 + cx2 * sd, sl + 0.2, 0.72, 0.28, PAL.whiteStoneMid, rot2)
            }
            ctx.addClimb(q0[0], q0[1], q1[0], q1[1], 3.0, y0 + 0.08, y1 + 0.08)
          }
          // Каменные опоры в ручье и бронзовые фонари на концах моста Дворов
          ctx.chunkAt(mid[0], mid[1]).solid.box(mid[0], -2.2, mid[1], 1.8, 3.2, 4.0, PAL.whiteStoneDark, rot2)
          for (const [ux2, uz2, uy2] of [[pA[0], pA[1], yA], [pB[0], pB[1], yB]] as const) {
            const chE = ctx.chunkAt(ux2, uz2)
            chE.solid.box(ux2, uy2 - 1.5, uz2, 3.2, 1.8, 4.2, PAL.whiteStoneDark, rot2)
            chE.solid.box(ux2 - cz2 * 1.7, uy2 + 0.3, uz2 + cx2 * 1.7, 0.55, 1.8, 0.55, PAL.whiteStone)
            chE.glow.box(ux2 - cz2 * 1.7, uy2 + 2.1, uz2 + cx2 * 1.7, 0.28, 0.34, 0.28, '#ffffff')
          }
          ctx.fillLine([pA, pB], 3.8, -3)
        }
      }
    }
  }

  // 3. Пять университетских Дворов (белокаменные павильоны-аркады со знаменем каждой из 5 школ)
  const placedCourts: P2[] = []
  for (let school = 0; school < 5; school++) {
    const baseAng = (school / 5) * Math.PI * 2 + 0.42
    let spot: P2 | null = null
    for (let rad = 32; rad <= Math.min(ctx.radius * 0.78, 220) && !spot; rad += 14) {
      for (let da = 0; da < 6 && !spot; da++) {
        const a = baseAng + (da % 2 ? 1 : -1) * Math.ceil(da / 2) * 0.25
        const px = ctx.center[0] + Math.cos(a) * rad
        const pz = ctx.center[1] + Math.sin(a) * rad
        if (!isRectClear(ctx, px, pz, a, 5.2, 5.2, 0.35)) continue
        if (placedCourts.some((q) => Math.hypot(q[0] - px, q[1] - pz) < 28)) continue
        spot = [px, pz]
      }
    }
    if (!spot) continue
    placedCourts.push(spot)
    const [cx, cz] = spot
    const cy = ctx.heightAt(cx, cz)
    const rot = R() * 0.6
    const ch = ctx.chunkAt(cx, cz)

    // Открытый белокаменный университетский двор-павильон
    ch.solid.box(cx, cy - 1.0, cz, 8.6, 1.35, 8.6, PAL.whiteStoneDark, rot)
    ch.solid.box(cx, cy + 0.35, cz, 7.6, 0.15, 7.6, PAL.whiteStone, rot)
    for (const ox of [-3.2, 3.2]) {
      for (const oz of [-3.2, 3.2]) {
        const kx = cx + Math.cos(rot) * ox - Math.sin(rot) * oz
        const kz = cz + Math.sin(rot) * ox + Math.cos(rot) * oz
        ctx.chunkAt(kx, kz).solid.cyl(kx, cy + 0.4, kz, 0.28, 3.6, 8, PAL.whiteStone)
      }
    }
    ch.solid.box(cx, cy + 4.0, cz, 8.0, 0.4, 8.0, PAL.whiteStoneMid, rot)
    drawBronzeDome(ctx, cx, cy + 4.4, cz, 2.7, 0.9, school === 1 ? PAL.patina : PAL.bronze)
    // Книжный пюпитр и флаг соответствующей Школы
    ch.solid.box(cx, cy + 0.45, cz, 1.4, 1.0, 0.9, PAL.timber, rot)
    ch.solid.box(cx + 3.8, cy + 0.35, cz, 0.12, 4.6, 0.12, PAL.timberDark)
    ch.solid.box(cx + 4.4, cy + 3.8, cz, 1.2, 0.9, 0.06, SCHOOL_COLORS[school])
    ch.glow.box(cx, cy + 1.5, cz, 0.35, 0.35, 0.35, '#ffffff')
    ctx.fillLine([[cx - 4.4, cz], [cx + 4.4, cz]], 8.8, -1)
  }
}

/** Находит и оформляет пристани (-3 вне мостов): ставит на каждой чашу Школы Воды (и амфоры в Аэнаноре) */
function buildPierBowls(ctx: CityCustomCtx, slug: string): void {
  if (!ctx.hasWater) return
  const step = ctx.mobile ? 3.2 : 2.2
  const x0 = Math.max(0, Math.floor(ctx.center[0] - ctx.radius * 1.45))
  const x1 = Math.min(ctx.W, Math.ceil(ctx.center[0] + ctx.radius * 1.45))
  const z0 = Math.max(0, Math.floor(ctx.center[1] - ctx.radius * 1.45))
  const z1 = Math.min(ctx.H, Math.ceil(ctx.center[1] + ctx.radius * 1.45))

  const pts: { x: number; z: number; h: number }[] = []
  for (let x = x0; x <= x1; x += step) {
    for (let z = z0; z <= z1; z += step) {
      if (ctx.gridAt(x, z) !== -3) continue
      if (nearAnyBridge(ctx, x, z, 2.4)) continue
      const h = ctx.heightAt(x, z)
      if (h < 0.25) pts.push({ x, z, h })
    }
  }

  // Кластеризуем точки настилов в отдельные пристани
  const clusters: { x: number; z: number; h: number }[][] = []
  for (const p of pts) {
    let target: typeof pts | null = null
    for (const cl of clusters) {
      if (cl.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 9.5)) {
        target = cl
        break
      }
    }
    if (target) target.push(p)
    else clusters.push([p])
  }

  const bowlsPlaced: P2[] = []
  for (const cl of clusters) {
    if (cl.length < 2) continue
    // Берём точку на дальнем водном конце пристани (минимальный heightAt — глубже всего над водой)
    cl.sort((a, b) => a.h - b.h)
    const tip = cl[0]
    if (bowlsPlaced.some((q) => Math.hypot(q[0] - tip.x, q[1] - tip.z) < 8)) continue
    bowlsPlaced.push([tip.x, tip.z])

    const ch = ctx.chunkAt(tip.x, tip.z)
    const deckY = ctx.DECK
    // Белокаменный пьедестал + бронзовая чаша Школы Воды с гадательной водой
    ch.solid.cyl(tip.x, deckY, tip.z, 0.56, 0.72, 8, PAL.whiteStone)
    ch.solid.cyl(tip.x, deckY + 0.72, tip.z, 0.34, 0.34, 8, PAL.bronzeDark, 0.78)
    ch.solid.cyl(tip.x, deckY + 1.04, tip.z, 0.72, 0.06, 10, slug === 'teelondo' ? '#2c89ab' : PAL.water)
    if (slug === 'teelondo') {
      ch.glow.cyl(tip.x, deckY + 1.1, tip.z, 0.38, 0.08, 8, '#ffffff')
      ctx.glows.push(tip.x, deckY + 1.25, tip.z)
    }
    ctx.blockProp(tip.x, tip.z, 0.75)

    // В Аэнаноре у пристаней также стоят глиняные сосуды с чернилами каракатицы
    if (slug === 'aenanor') {
      for (let k = 0; k < 3; k++) {
        const pt = cl[Math.min(cl.length - 1, 2 + k * 2)]
        const jx = pt.x + (k - 1) * 0.7
        const jz = pt.z + (k % 2 ? 0.5 : -0.5)
        ctx.chunkAt(jx, jz).solid.cyl(jx, deckY, jz, 0.24, 0.62, 7, k % 2 ? PAL.terracotta : PAL.terracottaDark, 0.14)
      }
    }
  }

  // Страховка на случай если у гавани мало/нет точек -3 в воде: ставим 1–2 чаши на набережной
  if (bowlsPlaced.length === 0) {
    for (let x = x0; x <= x1 && bowlsPlaced.length < 2; x += step * 2) {
      for (let z = z0; z <= z1 && bowlsPlaced.length < 2; z += step * 2) {
        if (ctx.gridAt(x, z) !== 0) continue
        const h = ctx.heightAt(x, z)
        if (h < 0.2 || h > 2.0) continue
        if (![0, 1.5, 3.1, 4.7].some((a) => ctx.heightAt(x + Math.cos(a) * 6, z + Math.sin(a) * 6) < -0.5)) continue
        if (bowlsPlaced.some((q) => Math.hypot(q[0] - x, q[1] - z) < 16)) continue
        bowlsPlaced.push([x, z])
        const ch = ctx.chunkAt(x, z)
        ch.solid.cyl(x, h - 0.1, z, 0.62, 0.8, 8, PAL.whiteStone)
        ch.solid.cyl(x, h + 0.7, z, 0.38, 0.35, 8, PAL.bronze, 0.82)
        ch.solid.cyl(x, h + 1.03, z, 0.74, 0.06, 10, PAL.water)
        ctx.blockProp(x, z, 0.8)
      }
    }
  }
}

/** Парусные суда под синими парусами (корабли в портах и парусные лодки в рыбацких гаванях) */
function buildBlueSailFleet(ctx: CityCustomCtx, slug: string, R: () => number): void {
  if (!ctx.hasWater || slug === 'fianndil' || ctx.waters.length === 0) return

  const isPort = ctx.N >= 140 || slug === 'teelondo' || slug === 'aenanor'
  const maxShips = isPort ? (ctx.mobile ? 6 : 11) : ctx.mobile ? 3 : 5
  const minLandDist = isPort ? 15 : 9
  const maxLandDist = isPort ? 62 : 34
  const step = ctx.mobile ? 11 : 7

  const spots: { x: number; z: number; d: number; a: number }[] = []
  scan: for (let x = -20; x < ctx.W + 20; x += step) {
    for (let z = -20; z < ctx.H + 20; z += step) {
      if (ctx.heightAt(x, z) > -1.05) continue
      let best: { d: number; a: number } | null = null
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        for (let d = 5; d <= maxLandDist; d += 5) {
          if (ctx.heightAt(x + Math.cos(a) * d, z + Math.sin(a) * d) > 0.3) {
            if (!best || d < best.d) best = { d, a }
            break
          }
        }
      }
      if (best && best.d >= minLandDist && best.d <= maxLandDist) {
        spots.push({ x, z, ...best })
      }
      if (spots.length > 2500) break scan
    }
  }

  spots.sort(() => R() - 0.5)
  const placed: P2[] = []
  const minSep = isPort ? 26 : 14

  for (const sp of spots) {
    if (placed.length >= maxShips) break
    if (placed.some((q) => Math.hypot(q[0] - sp.x, q[1] - sp.z) < minSep)) continue
    placed.push([sp.x, sp.z])

    const rot = sp.a + Math.PI / 2 + (R() - 0.5) * 0.45
    const fx = Math.cos(rot)
    const fz = Math.sin(rot)
    const len = isPort ? 16 + R() * 12 : 8.5 + R() * 3.5
    const wd = len * (isPort ? 0.25 : 0.28)
    const hullCol = isPort ? PAL.whiteStoneMid : PAL.timber
    const ch = ctx.chunkAt(sp.x, sp.z)

    // Корпус судна
    ch.solid.box(sp.x, -0.55, sp.z, len * 0.76, isPort ? 2.1 : 1.15, wd, hullCol, rot)
    // Носовое заострение и кормовой ют
    ch.solid.box(sp.x + fx * len * 0.38, -0.35, sp.z + fz * len * 0.38, len * 0.24, isPort ? 1.8 : 1.0, wd * 0.52, PAL.timberDark, rot)
    ch.solid.box(sp.x - fx * len * 0.34, isPort ? 1.35 : 0.6, sp.z - fz * len * 0.34, len * 0.24, isPort ? 1.4 : 0.65, wd * 0.9, PAL.timber, rot)
    // Бронзовый планширь у больших судов
    if (isPort) ch.solid.box(sp.x, 1.55, sp.z, len * 0.76, 0.16, wd * 1.02, PAL.bronze, rot)

    // Мачты и яркие СИНИЕ паруса
    const masts = isPort ? (len > 22 ? 3 : 2) : 1
    for (let m = 0; m < masts; m++) {
      const mu = masts === 1 ? 0.5 : (m - (masts - 1) / 2) * len * 0.28
      const mx = sp.x + fx * mu
      const mz = sp.z + fz * mu
      const mh = len * (masts === 1 ? 0.82 : m === 1 && masts === 3 ? 0.66 : 0.54)
      ch.solid.box(mx, isPort ? 1.5 : 0.7, mz, 0.36, mh, 0.36, PAL.timberDark)
      const tiers = isPort ? 2 : 1
      for (let t = 0; t < tiers; t++) {
        const sy = (isPort ? 3.1 : 2.1) + t * mh * 0.4
        const sailCol = t % 2 === 0 ? PAL.sailBlue : PAL.sailBlueLight
        ch.solid.box(mx + fx * 0.25, sy, mz + fz * 0.25, 0.18, mh * (isPort ? 0.36 : 0.56), wd * 1.55 - t * 0.9, sailCol, rot)
      }
      if (m === 0) {
        ch.solid.box(mx + fx * 0.22, (isPort ? 1.5 : 0.7) + mh, mz + fz * 0.22, 0.08, 0.85, 1.6, PAL.sailBlueDark, rot)
      }
    }
  }
}

/** Теэльондо: дополнительный обугленный остов сгоревшей верфи у самой кромки воды (если метка стояла далеко) */
function buildTeelondoShoreWreck(ctx: CityCustomCtx): void {
  // Проверяем, есть ли уже метка Сгоревшей верфи ближе 25 м от воды
  for (const [bi, nm] of ctx.marks) {
    if (/верф/i.test(nm) && ctx.blds[bi]) {
      const [bx, bz] = ctx.centerOf(ctx.blds[bi].r)
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        if (ctx.heightAt(bx + Math.cos(a) * 18, bz + Math.sin(a) * 18) < -0.4) return
      }
    }
  }
  // Ищем свободный пологий берег у воды для обгоревшего стапельного спуска
  const step = ctx.mobile ? 8 : 5
  for (let x = 18; x < ctx.W - 18; x += step) {
    for (let z = 18; z < ctx.H - 18; z += step) {
      if (ctx.gridAt(x, z) !== 0) continue
      const h = ctx.heightAt(x, z)
      if (h < 0.2 || h > 2.4) continue
      let waterAng: number | null = null
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        if (ctx.heightAt(x + Math.cos(a) * 10, z + Math.sin(a) * 10) < -0.6) {
          waterAng = a
          break
        }
      }
      if (waterAng === null) continue
      if (!isRectClear(ctx, x, z, waterAng, 10, 5.5, -0.2)) continue
      drawBurnedShipyardAt(ctx, x, h, z, waterAng, 20, 10.5)
      return
    }
  }
}

/** Лаэльндил: дополнительные горные вышки с трубами + тропа в тысячу ступеней вверх по склону */
function buildLaelndilStepsAndTowers(ctx: CityCustomCtx): void {
  // 1. Дополнительные вышки Свода на высоких точках вокруг деревни
  const towers: P2[] = []
  for (const [bi, nm] of ctx.marks) {
    if (/вышк/i.test(nm) && ctx.blds[bi]) towers.push(ctx.centerOf(ctx.blds[bi].r))
  }
  const cands: { x: number; z: number; h: number }[] = []
  const step = ctx.mobile ? 10 : 7
  for (let x = 16; x < ctx.W - 16; x += step) {
    for (let z = 16; z < ctx.H - 16; z += step) {
      const d = Math.hypot(x - ctx.center[0], z - ctx.center[1])
      if (d < 16 || d > Math.max(95, ctx.radius * 1.15)) continue
      if (!isRectClear(ctx, x, z, 0, 3.8, 3.8, 0.5)) continue
      cands.push({ x, z, h: ctx.heightAt(x, z) })
    }
  }
  cands.sort((a, b) => b.h - a.h)

  let added = 0
  const maxExtra = ctx.mobile ? 2 : 3
  for (const p of cands) {
    if (added >= maxExtra) break
    if (towers.some((t) => Math.hypot(t[0] - p.x, t[1] - p.z) < 22)) continue
    towers.push([p.x, p.z])
    const aim = Math.atan2(ctx.center[1] - p.z, ctx.center[0] - p.x)
    drawWatchTowerAt(ctx, p.x, p.h, p.z, aim, 0.92)
    added++
  }

  // 2. Тропа в тысячу ступеней вверх по самому высокому свободному склону
  const peak = cands[0]
  if (!peak) return

  // Ищем нижнюю точку подъёма ближе к деревне/подножию, от которой идём наверх к вершине
  let start: P2 = [ctx.center[0], ctx.center[1]]
  let loH = ctx.heightAt(start[0], start[1])
  for (const p of cands) {
    const d = Math.hypot(p.x - peak.x, p.z - peak.z)
    if (d >= 36 && d <= 86 && p.h < loH + 2) {
      loH = p.h
      start = [p.x, p.z]
    }
  }

  const totalDist = Math.hypot(peak.x - start[0], peak.z - start[1])
  if (totalDist < 16) return

  const dirX = (peak.x - start[0]) / totalDist
  const dirZ = (peak.z - start[1]) / totalDist
  const perpX = -dirZ
  const perpZ = dirX
  const pathPts: P2[] = []
  const nCtrl = 14
  for (let i = 0; i <= nCtrl; i++) {
    const t = i / nCtrl
    const zig = Math.sin(t * Math.PI * 3) * 5.5 * Math.sin(t * Math.PI)
    const wx = start[0] + dirX * totalDist * t + perpX * zig
    const wz = start[1] + dirZ * totalDist * t + perpZ * zig
    if (wx > 8 && wz > 8 && wx < ctx.W - 8 && wz < ctx.H - 8 && ctx.gridAt(wx, wz) <= 0) {
      pathPts.push([wx, wz])
    }
  }
  if (pathPts.length < 3) return

  // Прокладываем частые каменные ступени, бортики-поручни, фонарики и проходы addClimb
  const stepSpacing = ctx.mobile ? 0.8 : 0.48
  const stepW = 2.6
  let postAcc = 0
  for (let s = 1; s < pathPts.length; s++) {
    const a = pathPts[s - 1]
    const b = pathPts[s]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len < 1.2) continue
    const ux = (b[0] - a[0]) / len
    const uz = (b[1] - a[1]) / len
    const px = -uz
    const pz = ux
    const rot = Math.atan2(uz, ux)
    const nSteps = Math.max(2, Math.floor(len / stepSpacing))
    const ya = ctx.heightAt(a[0], a[1])
    const yb = ctx.heightAt(b[0], b[1])

    for (let i = 0; i < nSteps; i++) {
      const f = (i + 0.5) / nSteps
      const sx = a[0] + ux * len * f
      const sz = a[1] + uz * len * f
      if (ctx.gridAt(sx, sz) > 0) continue
      const sy = ctx.heightAt(sx, sz)
      const ch = ctx.chunkAt(sx, sz)
      ch.solid.box(sx, sy - 0.15, sz, stepSpacing * 1.15, 0.34, stepW, i % 2 ? PAL.whiteStone : PAL.whiteStoneMid, rot)
      postAcc += stepSpacing
      if (postAcc >= 3.6) {
        postAcc = 0
        for (const sd of [-1, 1]) {
          const lx = sx + px * sd * (stepW * 0.52)
          const lz = sz + pz * sd * (stepW * 0.52)
          ctx.chunkAt(lx, lz).solid.box(lx, sy, lz, 0.16, 1.05, 0.16, PAL.timberDark)
        }
        if (s % 2 === 0) {
          const fx = sx + px * (stepW * 0.52)
          const fz = sz + pz * (stepW * 0.52)
          ctx.chunkAt(fx, fz).glow.box(fx, sy + 1.05, fz, 0.24, 0.3, 0.24, '#ffffff')
        }
      }
    }
    ctx.addClimb(a[0], a[1], b[0], b[1], stepW - 0.3, ya + 0.2, yb + 0.2)
  }
  ctx.fillLine(pathPts, stepW, -3)
}

/** Ваордор: многоуровневые зелёные рисовые террасы по склонам (каскады с водой!) */
function buildVaordorRiceTerraces(ctx: CityCustomCtx, R: () => number): void {
  const maxPatches = ctx.mobile ? 7 : 13
  const patches: { x: number; z: number; rot: number; slopeDrop: number }[] = []
  const step = ctx.mobile ? 13 : 9

  for (let x = 18; x < ctx.W - 18; x += step) {
    for (let z = 18; z < ctx.H - 18; z += step) {
      const dist = Math.hypot(x - ctx.center[0], z - ctx.center[1])
      if (dist < 14 || dist > Math.max(115, ctx.radius * 1.3)) continue
      // Локальный градиент склона
      const hL = ctx.heightAt(x - 6, z)
      const hR = ctx.heightAt(x + 6, z)
      const hU = ctx.heightAt(x, z - 6)
      const hD = ctx.heightAt(x, z + 6)
      const gx = hR - hL
      const gz = hD - hU
      const slopeDrop = Math.hypot(gx, gz)
      const downAng = slopeDrop > 0.08 ? Math.atan2(-gz, -gx) : R() * Math.PI * 2
      if (!isRectClear(ctx, x, z, downAng, 7.2, 6.2, 0.45)) continue
      if (patches.some((p) => Math.hypot(p.x - x, p.z - z) < 15.5)) continue
      patches.push({ x, z, rot: downAng, slopeDrop })
    }
  }

  // Приоритет склонам с выраженным перепадом высот
  patches.sort((a, b) => b.slopeDrop - a.slopeDrop)

  for (const pt of patches.slice(0, maxPatches)) {
    const c = Math.cos(pt.rot)
    const s = Math.sin(pt.rot)
    const tiers = 5
    const tierLen = 2.7
    const tierW = 11.2
    const totalLen = tiers * tierLen

    // Строим каскад из 5 уступов сверху вниз вдоль локального направления спуска
    let prevTopY: number | null = null
    for (let t = 0; t < tiers; t++) {
      const u = -totalLen / 2 + (t + 0.5) * tierLen
      const tx = pt.x + u * c
      const tz = pt.z + u * s
      const gH = ctx.heightAt(tx, tz)
      // Каскадный шаг ступени, гарантирующий выраженную лесенку даже на пологом склоне
      const padTop: number = prevTopY !== null ? Math.min(gH + 0.85, prevTopY - 0.55) : gH + 0.85
      prevTopY = padTop
      const ch = ctx.chunkAt(tx, tz)

      // Земляная/каменная подпорная стена уступа
      ch.solid.box(tx, gH - 1.2, tz, tierLen, padTop - (gH - 1.2), tierW, t % 2 ? '#786b52' : '#85775b', pt.rot)
      // Внешняя каменная бровка спуска (+u)
      const edgeX = tx + (tierLen * 0.45) * c
      const edgeZ = tz + (tierLen * 0.45) * s
      ctx.chunkAt(edgeX, edgeZ).solid.box(edgeX, padTop - 0.1, edgeZ, 0.35, 0.28, tierW, PAL.whiteStoneDark, pt.rot)

      // Зеркало воды заливного рисового чека
      ch.solid.box(tx - 0.08 * c, padTop - 0.02, tz - 0.08 * s, tierLen - 0.36, 0.14, tierW - 0.45, PAL.waterLight, pt.rot)

      // Несколько рядов сочного зелёного риса над водой
      const rows = ctx.mobile ? 2 : 3
      for (let r = 0; r < rows; r++) {
        const ru = (r - (rows - 1) / 2) * (tierLen * 0.24)
        const rx = tx + ru * c
        const rz = tz + ru * s
        ctx.chunkAt(rx, rz).solid.box(rx, padTop + 0.1, rz, 0.28, 0.34, tierW - 0.8, (r + t) % 2 ? PAL.riceGreen : PAL.riceGreenLight, pt.rot)
      }

      // Струя перелива воды на нижний уступ
      if (t < tiers - 1) {
        const spillX = tx + (tierLen * 0.52) * c + ((t % 2 ? 1 : -1) * tierW * 0.2) * -s
        const spillZ = tz + (tierLen * 0.52) * s + ((t % 2 ? 1 : -1) * tierW * 0.2) * c
        ctx.chunkAt(spillX, spillZ).solid.box(spillX, padTop - 0.55, spillZ, 0.22, 0.65, 0.75, '#7cc6d0', pt.rot)
      }
    }
    ctx.blockProp(pt.x, pt.z, 5.2)
  }
}

/** Аэнанор и Финндил: рамы для сушки листов бумаги (и гончарные сосуды в Аэнаноре) */
function buildPaperFramesAround(ctx: CityCustomCtx, slug: string, R: () => number): void {
  const maxFrames = ctx.mobile ? 4 : 7
  const placed: P2[] = []
  const step = ctx.mobile ? 12 : 8
  for (let x = 18; x < ctx.W - 18 && placed.length < maxFrames; x += step) {
    for (let z = 18; z < ctx.H - 18 && placed.length < maxFrames; z += step) {
      if (Math.hypot(x - ctx.center[0], z - ctx.center[1]) > ctx.radius * 0.95) continue
      const rot = R() * Math.PI
      if (!isRectClear(ctx, x, z, rot, 2.4, 1.4, 0.3)) continue
      if (placed.some((q) => Math.hypot(q[0] - x, q[1] - z) < 14)) continue
      placed.push([x, z])
      const y = ctx.heightAt(x, z)
      const c = Math.cos(rot)
      const s = Math.sin(rot)
      const ch = ctx.chunkAt(x, z)
      ch.solid.box(x - c * 1.4, y - 0.1, z - s * 1.4, 0.14, 2.2, 0.14, PAL.timberDark)
      ch.solid.box(x + c * 1.4, y - 0.1, z + s * 1.4, 0.14, 2.2, 0.14, PAL.timberDark)
      ch.solid.box(x, y + 2.0, z, 3.0, 0.12, 0.12, PAL.timber, rot)
      ch.solid.box(x, y + 0.65, z, 2.5, 1.32, 0.06, PAL.paper, rot)
      if (slug === 'aenanor') {
        ch.solid.cyl(x - s * 0.9, y, z + c * 0.9, 0.25, 0.58, 7, PAL.terracotta, 0.14)
      }
      ctx.blockProp(x, z, 1.6)
    }
  }
}

/** Деревни страны: 3D амбары на сваях на свободных площадках */
function buildVillageStiltGranaries(ctx: CityCustomCtx, slug: string, R: () => number): void {
  const isVillage = ctx.N < 95 && slug !== 'teelondo' && slug !== 'aenanor' && slug !== 'fianndil'
  if (!isVillage) return

  const existing: P2[] = []
  for (const [bi, nm] of ctx.marks) {
    if (/амбар/i.test(nm) && ctx.blds[bi]) existing.push(ctx.centerOf(ctx.blds[bi].r))
  }
  const targetExtra = existing.length ? 2 : 3
  const step = ctx.mobile ? 10 : 7
  const painted = slug === 'kelandil'

  let added = 0
  for (let x = 16; x < ctx.W - 16 && added < targetExtra; x += step) {
    for (let z = 16; z < ctx.H - 16 && added < targetExtra; z += step) {
      const dist = Math.hypot(x - ctx.center[0], z - ctx.center[1])
      if (dist < 10 || dist > Math.max(70, ctx.radius * 0.95)) continue
      const rot = Math.atan2(ctx.center[1] - z, ctx.center[0] - x) + (R() - 0.5) * 0.5
      if (!isRectClear(ctx, x, z, rot, 3.8, 2.8, 0.35)) continue
      if (existing.some((q) => Math.hypot(q[0] - x, q[1] - z) < 16)) continue
      existing.push([x, z])
      drawStiltGranaryAt(ctx, x, z, rot, 6.4, 4.4, painted)
      added++
    }
  }
}

export function buildCountryFeatures(ctx: CityCustomCtx): void {
  const slug = slugOfSeed(ctx.seedName)
  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 8821)

  // 1. Фианндил: 5 Дворов с мостами, украшения мостов и Разрушенный мост Пяти Дворов
  if (slug === 'fianndil') {
    buildFianndilFeatures(ctx, R)
  }

  // 2. Теэльондо: обугленный остов сгоревшей верфи у самой воды (страховка), чаши на пристанях, синий флот
  if (slug === 'teelondo') {
    buildTeelondoShoreWreck(ctx)
  }

  // 3. Лаэльндил: дополнительные горные вышки с трубами и тропа в тысячу ступеней
  if (slug === 'laelndil') {
    buildLaelndilStepsAndTowers(ctx)
  }

  // 4. Ваордор: многоуровневые зелёные рисовые террасы по склонам (каскады с водой)
  if (slug === 'vaordor') {
    buildVaordorRiceTerraces(ctx, R)
  }

  // 5. Аэнанор и Финндил: рамы для сушки бумаги и глиняные сосуды
  if (slug === 'aenanor' || slug === 'finndil') {
    buildPaperFramesAround(ctx, slug, R)
  }

  // 6. Кэаналос: страховка на случай отсутствия метки — ставим Камень большой волны на самой высокой точке
  if (slug === 'keanalos') {
    const hasMark = [...ctx.marks.values()].some((nm) => /камень|волн/i.test(nm))
    if (!hasMark) {
      let best: { x: number; z: number; h: number } | null = null
      for (let x = 18; x < ctx.W - 18; x += 8) {
        for (let z = 18; z < ctx.H - 18; z += 8) {
          if (!isRectClear(ctx, x, z, 0, 3.2, 3.2, 0.6)) continue
          const h = ctx.heightAt(x, z)
          if (!best || h > best.h) best = { x, z, h }
        }
      }
      if (best) drawWaveStoneAt(ctx, best.x, best.h, best.z, 0.3, 1.0)
    }
  }

  // 7. Рыбацкие гавани и порты: чаши Школы Воды на пристанях + флот под синими парусами
  buildPierBowls(ctx, slug)
  buildBlueSailFleet(ctx, slug, R)

  // 8. Деревни страны: 3D амбары на сваях
  buildVillageStiltGranaries(ctx, slug, R)
}
