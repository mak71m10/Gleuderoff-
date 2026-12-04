import type { BucketLike, CityCustomCtx, Country3dModule, CustomMonInfo, P2, V3 } from './customCtx'

const slugOfSeed = (seedName: string): string => seedName.replace(/^map-city-/, '').toLowerCase()

const townScaleOf = (N: number): number => (N < 60 ? 0.42 : N < 150 ? 0.62 : N < 500 ? 0.84 : 1)

/** Палитра Орды Красного Клыка: красная глина, саман, песчаник, выжженное дерево, медь и бирюзовая вода */
const PAL = {
  clay: '#b8684c',
  clayRed: '#a4523b',
  clayWarm: '#cf7954',
  clayLight: '#d4906c',
  clayDark: '#784836',
  adobeDeep: '#5c3c2e',
  sandstone: '#94563f',
  sandstoneLight: '#b37458',
  sandstoneDark: '#6e4234',
  earthPacked: '#9e7054',
  earthDark: '#6e4c38',
  timber: '#4a3020',
  timberMid: '#6a462e',
  timberLight: '#8c6240',
  wattle: '#9a744a',
  thatch: '#b8945c',
  copper: '#c87a3c',
  copperBright: '#df9852',
  copperDark: '#8c4e24',
  iron: '#2a2422',
  charcoal: '#1d1816',
  steel: '#8d949a',
  water: '#1b6a72',
  waterDeep: '#124f56',
  waterEdge: '#2d848c',
  scarlet: '#9e2d24',
  hideDark: '#5a3a26',
  hideLight: '#a67e54',
} as const

/** Цвета пяти больших кланов Орды (Красный Клык, Сухой Камень, Белая Соль, Длинный След, Солёное Весло) */
const CLAN_COLORS = ['#cf7954', '#b8a48c', '#e8d9ad', '#c4a06a', '#91b5aa'] as const

type OrdaMonKey = 'assembly' | 'temple' | 'barracks' | 'citadel'

const MON_SPECS: readonly { key: OrdaMonKey; match: RegExp; size: [number, number] }[] = [
  { key: 'assembly', match: /общего сч[её]та|палата.*клык/i, size: [40, 24] },
  { key: 'temple', match: /уктулалан|великий храм/i, size: [52, 28] },
  { key: 'barracks', match: /казарм.*загон|казарм.*клык/i, size: [50, 40] },
  { key: 'citadel', match: /три цистерн|ставка.*цистерн|ставка.*клык/i, size: [50, 40] },
]

function matchMonKey(name: string): { key: OrdaMonKey; size: [number, number] } | null {
  for (const spec of MON_SPECS) {
    if (spec.match.test(name)) return { key: spec.key, size: spec.size }
  }
  return null
}

/** Размеры особых зданий Орды в пределах MON_SIZE (hall [40,24], cathedral [52,28], fort [50,40]) */
export function customMonSize(name: string, _N: number, style: string): [number, number] | null {
  if (style !== 'orda') return null
  const hit = matchMonKey(name)
  return hit ? [hit.size[0], hit.size[1]] : null
}

/** Локальная система координат (+u вдоль оси, +v вперёд к центру/площади) */
function makeFrame(ctx: CityCustomCtx, x: number, y: number, z: number, rot: number) {
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const X = (u: number, v: number): number => x + u * c - v * s
  const Z = (u: number, v: number): number => z + u * s + v * c
  const P = (u: number, v: number, dy: number): V3 => [X(u, v), y + dy, Z(u, v)]
  const gnd = (u: number, v: number): number => ctx.heightAt(X(u, v), Z(u, v))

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

  return { X, Z, P, gnd, box, cyl, glow, glowCyl, x, y, z, rot }
}

type Frame = ReturnType<typeof makeFrame>

/** Диапазон высот рельефа по сетке 5×5 под пятном сооружения (чтобы нигде не висело на склоне) */
function groundRange(ctx: CityCustomCtx, F: Frame, halfL: number, halfW: number): { minG: number; maxG: number } {
  let minG = 1e9
  let maxG = -1e9
  for (let iu = -2; iu <= 2; iu++) {
    for (let iv = -2; iv <= 2; iv++) {
      const h = ctx.heightAt(F.X((iu / 2) * halfL, (iv / 2) * halfW), F.Z((iu / 2) * halfL, (iv / 2) * halfW))
      if (h < minG) minG = h
      if (h > maxG) maxG = h
    }
  }
  return { minG, maxG }
}

/** Глинобитно-песчаниковый стилобат-платформа от minG-2.2 до maxG+rise */
function buildClayPlinth(ctx: CityCustomCtx, m: CustomMonInfo, halfL: number, halfW: number, rise = 0.4): { B: Frame; minG: number; maxG: number; deckY: number } {
  const F = makeFrame(ctx, m.x, 0, m.z, m.rot)
  const { minG, maxG } = groundRange(ctx, F, halfL, halfW)
  const deckY = Math.max(m.y + 0.35, maxG + rise)
  const botY = minG - 2.2
  const B = makeFrame(ctx, m.x, deckY, m.z, m.rot)
  const h = Math.max(2.4, deckY - botY)
  B.box(0, 0, -h, halfL * 2, h, halfW * 2, PAL.sandstoneDark)
  B.box(0, 0, -0.28, halfL * 2 + 0.3, 0.3, halfW * 2 + 0.3, PAL.earthPacked)
  // Подпорные контрфорсы по краям склона
  for (const su of [-halfL * 0.65, 0, halfL * 0.65]) {
    for (const sv of [-halfW * 0.98, halfW * 0.98]) {
      B.box(su, sv, -h, 1.1, h - 0.15, 0.65, PAL.clayDark)
    }
  }
  return { B, minG, maxG, deckY }
}

/** Наклонный цилиндр между мировыми точками A и B (для рогов, желобов и стропил) */
function drawTiltedCyl(bk: BucketLike, a: V3, b: V3, rA: number, rB: number, sides: number, col: string): void {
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

/** Ступенчатый спуск/лестница из красного песчаника вдоль оси v (с добавлением прохода addClimb) */
function drawStoneSteps(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  vStart: number,
  vEnd: number,
  dyStart: number,
  dyEnd: number,
  width: number,
  addClimb = true
): void {
  const len = Math.abs(vEnd - vStart)
  if (len < 0.4) return
  const steps = Math.max(3, Math.round(len / 0.7))
  const stepD = len / steps
  const rise = dyEnd - dyStart
  const baseY = Math.min(dyStart, dyEnd) - 0.15
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps
    const sv = vStart + (vEnd - vStart) * t
    const frac = rise >= 0 ? (i + 1) / steps : (steps - i) / steps
    const stepH = Math.max(0.24, Math.abs(rise) * frac + 0.22)
    F.box(u, sv, baseY, width, stepH, stepD + 0.08, i % 2 === 0 ? PAL.sandstoneLight : PAL.sandstone)
  }
  for (const sd of [-1, 1]) {
    F.box(u + sd * (width * 0.5 + 0.24), (vStart + vEnd) * 0.5, baseY, 0.44, Math.abs(rise) * 0.8 + 0.4, len + 0.3, PAL.clayDark)
  }
  if (addClimb) {
    ctx.addClimb(F.X(u, vStart), F.Z(u, vStart), F.X(u, vEnd), F.Z(u, vEnd), Math.max(1.2, width - 0.4), F.y + dyStart + 0.1, F.y + dyEnd + 0.1)
  }
}

/** Одностороннее алое/терракотовое знамя-вымпел Орды (строго БЕЗ крестов: навершие — медный шар, рейка только в +u) */
function drawOrdaPennant(
  F: Frame,
  u: number,
  v: number,
  dy: number,
  h: number,
  clothCol: string,
  trimCol: string,
  extraRot = 0
): void {
  const c = Math.cos(extraRot)
  const s = Math.sin(extraRot)
  F.cyl(u, v, dy, 0.22, 0.4, 6, PAL.sandstoneDark)
  F.cyl(u, v, dy + 0.4, 0.09, h, 6, PAL.timber)
  F.cyl(u, v, dy + 0.4 + h, 0.16, 0.26, 8, PAL.copperBright)
  // Верхняя односторонняя перекладина (+u от древка) и ступенчатый вымпел
  const bw = 1.15
  const bh = h * 0.52
  const topY = dy + 0.4 + h - 0.18
  F.box(u + c * (bw * 0.5), v + s * (bw * 0.5), topY, bw + 0.08, 0.07, 0.07, PAL.copperDark, extraRot)
  F.box(u + c * (bw * 0.46), v + s * (bw * 0.46), topY - bh * 0.65, bw * 0.9, bh * 0.65, 0.05, clothCol, extraRot)
  F.box(u + c * (bw * 0.34), v + s * (bw * 0.34), topY - bh, bw * 0.64, bh * 0.35, 0.05, trimCol, extraRot)
}

/** Выразительный деревянный решётчатый навес-пергола (плотные параллельные рейки поверх продольных балок, БЕЗ крестов) */
function drawLatticePergola(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  su: number,
  sv: number,
  h: number,
  opts: { postRows?: number; postCols?: number; slatSpacing?: number; reedAccent?: boolean; sinkToGround?: boolean } = {}
): void {
  const rows = Math.max(2, opts.postRows ?? 2)
  const cols = Math.max(2, opts.postCols ?? Math.max(2, Math.round(su / 4.2) + 1))
  const topY = dy + h

  // Опорные столбы по краям
  for (let i = 0; i < cols; i++) {
    const pu = u - su * 0.46 + (su * 0.92 * i) / (cols - 1)
    for (let j = 0; j < rows; j++) {
      const pv = v - sv * 0.44 + (sv * 0.88 * j) / (rows - 1)
      let pBot = dy
      if (opts.sinkToGround) {
        const gy = ctx.heightAt(F.X(pu, pv), F.Z(pu, pv)) - F.y
        pBot = Math.min(dy, gy - 0.5)
      }
      const ph = F.y + topY - (F.y + pBot)
      F.box(pu, pv, pBot, 0.34, 0.28, 0.34, PAL.sandstoneDark)
      F.cyl(pu, pv, pBot + 0.1, 0.14, Math.max(0.5, ph - 0.1), 6, PAL.timber)
    }
  }

  // Продольные несущие балки по оси u (уровень topY)
  for (let j = 0; j < rows; j++) {
    const bv = v - sv * 0.44 + (sv * 0.88 * j) / (rows - 1)
    F.box(u, bv, topY - 0.12, su + 0.5, 0.2, 0.22, PAL.timberMid)
  }

  // Плотная обрешётка из поперечных реек поверх продольных балок (на уровне topY + 0.08 — даёт ажурную тень)
  const spacing = opts.slatSpacing ?? (ctx.mobile ? 0.95 : 0.65)
  const nSlats = Math.max(4, Math.round(su / spacing))
  for (let k = 0; k < nSlats; k++) {
    const lu = u - su * 0.49 + (su * 0.98 * k) / Math.max(1, nSlats - 1)
    const isMajor = k % 4 === 0
    F.box(lu, v, topY + 0.08, isMajor ? 0.14 : 0.08, isMajor ? 0.14 : 0.09, sv + 0.7, isMajor ? PAL.timber : PAL.timberLight)
    if (opts.reedAccent && k % 3 === 1 && k + 1 < nSlats) {
      F.box(lu + spacing * 0.35, v, topY + 0.17, spacing * 0.55, 0.04, sv * 0.86, PAL.thatch)
    }
  }
}

/** Степная жаровня с огнём на каменной подставке (использует glow + ctx.glows + опционально smokeSrc) */
function drawBrazier(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  scale = 1.0,
  opts: { clanCol?: string; copper?: boolean; smoke?: boolean; addPt?: boolean; baseSink?: number } = {}
): void {
  const ch = ctx.chunkAt(x, z)
  const s = scale
  const sink = opts.baseSink ?? 0.2
  const bowlCol = opts.copper ? PAL.copper : PAL.iron
  const rimCol = opts.copper ? PAL.copperBright : PAL.copperDark

  ch.solid.cyl(x, y - sink, z, 0.56 * s, 0.42 * s + sink, 8, PAL.sandstoneDark)
  ch.solid.cyl(x, y + 0.42 * s, z, 0.38 * s, 0.34 * s, 8, opts.clanCol ?? PAL.clayRed)
  ch.solid.cyl(x, y + 0.76 * s, z, 0.32 * s, 0.32 * s, 8, bowlCol, 0.58 * s)
  ch.solid.cyl(x, y + 1.08 * s, z, 0.61 * s, 0.09 * s, 8, rimCol, 0.58 * s)
  // Угли и пламя
  ch.solid.cyl(x, y + 1.05 * s, z, 0.44 * s, 0.08 * s, 8, PAL.charcoal)
  ch.glow.cyl(x, y + 1.12 * s, z, 0.36 * s, 0.58 * s, 7, '#ffffff', 0.08 * s)
  if (opts.addPt !== false) ctx.glows.push(x, y + 1.45 * s, z)
  if (opts.smoke) ctx.smokeSrc.push([x, y + 1.75 * s, z])
}

/** Костровище с кругом камней и конусом брёвен (БЕЗ крестов) */
function drawSteppeBonfire(
  ctx: CityCustomCtx,
  x: number,
  y: number,
  z: number,
  radius = 1.35,
  withSmoke = true
): void {
  const ch = ctx.chunkAt(x, z)
  ch.solid.cyl(x, y - 0.2, z, radius + 0.3, 0.42, 10, PAL.sandstoneDark)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2
    const sx = x + Math.cos(a) * radius
    const sz = z + Math.sin(a) * radius
    ctx.chunkAt(sx, sz).solid.box(sx, y + 0.15, sz, 0.52, 0.36, 0.42, i % 2 ? PAL.sandstone : PAL.clayDark, a)
  }
  ch.solid.cyl(x, y + 0.22, z, radius * 0.72, 0.12, 8, PAL.charcoal)
  // Шесть наклонных брёвен шатром (под углом по 60°, никогда не образуют крест)
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.15
    const aPt: V3 = [x + Math.cos(a) * (radius * 0.65), y + 0.25, z + Math.sin(a) * (radius * 0.65)]
    const bPt: V3 = [x + Math.cos(a) * 0.16, y + 1.45, z + Math.sin(a) * 0.16]
    drawTiltedCyl(ch.solid, aPt, bPt, 0.14, 0.09, 6, k % 2 ? PAL.timber : PAL.timberMid)
  }
  ch.glow.cyl(x, y + 0.35, z, radius * 0.45, 1.35, 7, '#ffffff', 0.1)
  ctx.glows.push(x, y + 1.15, z)
  if (withSmoke) ctx.smokeSrc.push([x, y + 1.85, z])
}

/** Водосборный круглый/восьмигранный бассейн-цистерна с кирпично-глиняным парапетом и тёмно-бирюзовой водой */
function drawCisternBasin(
  ctx: CityCustomCtx,
  F: Frame,
  u: number,
  v: number,
  dy: number,
  radius: number,
  wallH: number,
  sides = 8
): void {
  const wallT = Math.max(0.45, radius * 0.15)
  const innerR = Math.max(0.4, radius - wallT)
  const wx = F.X(u, v)
  const wz = F.Z(u, v)
  const ch = ctx.chunkAt(wx, wz)

  // Каменная отмостка под цистерной
  F.cyl(u, v, dy - 0.15, radius + 0.55, 0.3, sides, PAL.sandstoneDark)

  // Внешние и внутренние грани восьмигранного/круглого глинобитного парапета
  for (let i = 0; i < sides; i++) {
    const a0 = F.rot + (i / sides) * Math.PI * 2
    const a1 = F.rot + ((i + 1) / sides) * Math.PI * 2
    const c0 = Math.cos(a0)
    const s0 = Math.sin(a0)
    const c1 = Math.cos(a1)
    const s1 = Math.sin(a1)

    const o0: V3 = [wx + c0 * radius, F.y + dy, wz + s0 * radius]
    const o1: V3 = [wx + c1 * radius, F.y + dy, wz + s1 * radius]
    const ot0: V3 = [wx + c0 * radius, F.y + dy + wallH, wz + s0 * radius]
    const ot1: V3 = [wx + c1 * radius, F.y + dy + wallH, wz + s1 * radius]

    const in0: V3 = [wx + c0 * innerR, F.y + dy, wz + s0 * innerR]
    const in1: V3 = [wx + c1 * innerR, F.y + dy, wz + s1 * innerR]
    const it0: V3 = [wx + c0 * innerR, F.y + dy + wallH, wz + s0 * innerR]
    const it1: V3 = [wx + c1 * innerR, F.y + dy + wallH, wz + s1 * innerR]

    const wallCol = i % 2 === 0 ? PAL.clayRed : PAL.clay
    ch.solid.quad(o0, o1, ot1, ot0, wallCol, 1.0)
    ch.solid.quad(in1, in0, it0, it1, PAL.clayDark, 0.78)
    ch.solid.quad(ot0, ot1, it1, it0, PAL.clayWarm, 1.06)

    // Кирпичные контрфорсы на углах парапета
    ch.solid.box(wx + c0 * (radius + 0.1), F.y + dy, wz + s0 * (radius + 0.1), 0.36, wallH + 0.12, 0.36, PAL.sandstone, a0)
  }

  // Глубокая тёмно-бирюзовая вода внутри цистерны (ниже кромки парапета)
  const waterY = dy + wallH * 0.72
  F.cyl(u, v, waterY - 0.15, innerR * 0.98, 0.12, sides, PAL.waterDeep)
  F.cyl(u, v, waterY, innerR * 0.96, 0.06, sides, PAL.water)
  F.cyl(u, v, waterY + 0.04, innerR * 0.84, 0.02, sides, PAL.waterEdge)
}

/** Плетеный или жердевой сегмент ограды загона */
function drawWattleFenceRun(
  ctx: CityCustomCtx,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  h = 1.25
): void {
  const dx = bx - ax
  const dz = bz - az
  const len = Math.hypot(dx, dz)
  if (len < 0.4) return
  const rot = Math.atan2(dz, dx)
  const nPosts = Math.max(2, Math.round(len / 2.2) + 1)

  for (let i = 0; i < nPosts; i++) {
    const t = i / (nPosts - 1)
    const px = ax + dx * t
    const pz = az + dz * t
    const gy = ctx.heightAt(px, pz)
    ctx.chunkAt(px, pz).solid.cyl(px, gy - 0.4, pz, 0.11, h + 0.45, 6, PAL.timber)
  }
  const mx = (ax + bx) * 0.5
  const mz = (az + bz) * 0.5
  const my = (ctx.heightAt(ax, az) + ctx.heightAt(bx, bz)) * 0.5
  const ch = ctx.chunkAt(mx, mz)
  for (const ry of [0.28, 0.62, 0.96]) {
    ch.solid.box(mx, my + ry, mz, len, 0.09, 0.11, ry === 0.62 ? PAL.wattle : PAL.timberLight, rot)
  }
}

/** Поильное корыто с тёмно-бирюзовой водой */
function drawWaterTrough(F: Frame, u: number, v: number, dy: number, len = 2.6, wid = 0.95, extraRot = 0): void {
  F.box(u, v, dy, len, 0.56, wid, PAL.timber, extraRot)
  F.box(u, v, dy + 0.54, len - 0.24, 0.08, wid - 0.24, PAL.water, extraRot)
}

/** Стойка с копьями и боевыми секирами караула (БЕЗ крестов) */
function drawWeaponRack(ctx: CityCustomCtx, F: Frame, u: number, v: number, dy: number): void {
  F.box(u - 1.15, v, dy, 0.14, 1.75, 0.42, PAL.timber)
  F.box(u + 1.15, v, dy, 0.14, 1.75, 0.42, PAL.timber)
  F.box(u, v, dy + 0.45, 2.4, 0.1, 0.12, PAL.timberMid)
  F.box(u, v, dy + 1.35, 2.4, 0.1, 0.12, PAL.timberMid)
  const ch = ctx.chunkAt(F.X(u, v), F.Z(u, v))
  for (let k = -2; k <= 2; k++) {
    const wu = u + k * 0.44
    const bot = F.P(wu, v + 0.18, dy + 0.05)
    const top = F.P(wu, v - 0.14, dy + 2.35)
    drawTiltedCyl(ch.solid, bot, top, 0.04, 0.035, 5, PAL.timberLight)
    if (k % 2 === 0) {
      // Копьё со стальным листовидным наконечником
      drawTiltedCyl(ch.solid, top, F.P(wu, v - 0.19, dy + 2.75), 0.06, 0.01, 4, PAL.steel)
    } else {
      // Боевая секира с полумесяцем лезвия
      F.box(wu + 0.15, v - 0.07, dy + 1.82, 0.32, 0.42, 0.06, PAL.steel)
    }
  }
}

/** Силуэт степного коня / вьючного зверя в загоне */
function drawPackBeast(F: Frame, u: number, v: number, dy: number, col: string, extraRot = 0): void {
  const c = Math.cos(extraRot)
  const s = Math.sin(extraRot)
  const P = (lu: number, lv: number): [number, number] => [u + lu * c - lv * s, v + lu * s + lv * c]
  const [bx, bz] = P(0, 0)
  F.box(bx, bz, dy + 0.68, 1.45, 0.68, 0.62, col, extraRot)
  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-0.2, 0.2]) {
      const [lx, lz] = P(sx, sz)
      F.box(lx, lz, dy, 0.14, 0.72, 0.14, PAL.timber, extraRot)
    }
  }
  const [nx, nz] = P(0.74, 0)
  F.box(nx, nz, dy + 1.05, 0.38, 0.56, 0.3, col, extraRot)
  const [hx, hz] = P(0.96, 0)
  F.box(hx, hz, dy + 1.38, 0.44, 0.26, 0.26, col, extraRot)
  // Вьючный тюк на спине
  F.box(bx, bz, dy + 1.34, 0.76, 0.34, 0.78, PAL.thatch, extraRot)
}

/** 1. Палата общего счёта Красного Клыка: 3 ступенчатые террасы, решётчатые перголы, камень счёта, 5 чаш кланов, вымпелы */
function buildAssemblyCourt(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const { B, deckY } = buildClayPlinth(ctx, m, L * 0.48, W * 0.48, 0.38)

  // Нижняя вытоптанная глиняно-каменная площадка (+v) и парадный спуск к площади
  B.box(0, W * 0.18, 0, L * 0.92, 0.14, W * 0.54, PAL.earthPacked)
  const frontGndDy = Math.min(-0.45, B.gnd(0, W * 0.49) - deckY - 0.1)
  drawStoneSteps(ctx, B, 0, W * 0.49, W * 0.41, frontGndDy, 0.14, Math.min(8.5, L * 0.28), true)

  // Вторая (средняя) терраса общего счёта
  const t2Y = 0.85 * ts
  const t2V = -W * 0.04
  B.box(0, t2V, 0, L * 0.88, t2Y, W * 0.46, PAL.clay)
  B.box(0, t2V, t2Y, L * 0.9, 0.14, W * 0.48, PAL.sandstoneLight)
  drawStoneSteps(ctx, B, 0, W * 0.2, W * 0.13, 0.14, t2Y + 0.14, Math.min(7.5, L * 0.24), true)

  // Третья (верхняя) ступенчатая трибуна пяти кланов (-v)
  const t3Y = t2Y + 0.95 * ts
  const tribV = -W * 0.3
  B.box(0, tribV, t2Y, L * 0.82, t3Y - t2Y, W * 0.34, PAL.clayRed)
  B.box(0, tribV - W * 0.06, t3Y, L * 0.76, 0.72 * ts, W * 0.22, PAL.sandstone)
  B.box(0, tribV - W * 0.11, t3Y + 0.72 * ts, L * 0.7, 0.65 * ts, W * 0.12, PAL.clayDark)
  drawStoneSteps(ctx, B, 0, -W * 0.12, -W * 0.18, t2Y + 0.14, t3Y, Math.min(6.4, L * 0.2), true)

  // Задняя стена трибуны с глинобитными контрфорсами и цветными вставками пяти кланов (без крестов!)
  const backWallV = -W * 0.45
  const backWallH = 3.1 * ts
  B.box(0, backWallV, t3Y, L * 0.84, backWallH, 0.95, PAL.clayRed)
  B.box(0, backWallV, t3Y + backWallH, L * 0.86, 0.32, 1.15, PAL.clayDark)
  for (let k = 0; k < 5; k++) {
    const cu = -L * 0.32 + k * (L * 0.16)
    B.box(cu, backWallV + 0.5, t3Y + 0.9, L * 0.1, 1.75 * ts, 0.12, CLAN_COLORS[k])
    B.box(cu + L * 0.08, backWallV + 0.25, t3Y, 0.65, backWallH + 0.45, 1.2, PAL.sandstoneDark)
  }

  // Выразительные деревянные решётчатые навесы-перголы над трибуной и обоими крыльями площадки!
  const pergH = 4.1 * ts
  drawLatticePergola(ctx, B, 0, tribV + 0.4, t3Y, L * 0.8, W * 0.36, pergH, {
    postRows: 2,
    postCols: ctx.mobile ? 4 : 6,
    slatSpacing: ctx.mobile ? 0.95 : 0.62,
    reedAccent: true,
  })
  for (const sd of [-1, 1]) {
    drawLatticePergola(ctx, B, sd * L * 0.35, W * 0.15, 0.14, L * 0.24, W * 0.46, 3.6 * ts, {
      postRows: 2,
      postCols: 3,
      slatSpacing: ctx.mobile ? 0.95 : 0.68,
      reedAccent: false,
    })
  }

  // Камень счёта в центре нижней/средней площадки с мерной чашей
  const stoneU = 0
  const stoneV = W * 0.24
  B.cyl(stoneU, stoneV, 0.14, 1.75 * ts, 0.42, 8, PAL.sandstoneDark)
  B.cyl(stoneU, stoneV, 0.56, 1.18 * ts, 0.85, 8, PAL.sandstone)
  B.cyl(stoneU, stoneV, 1.41, 1.28 * ts, 0.16, 8, PAL.copperDark)
  B.cyl(stoneU, stoneV, 1.57, 0.38 * ts, 0.42, 10, PAL.copper, 0.58 * ts)
  // Мешки корма и глиняные кувшины воды сбоку (символы трёх запасов Меры сухого года)
  for (const sd of [-1, 1]) {
    B.cyl(sd * L * 0.22, W * 0.3, 0.14, 0.38, 0.72, 7, PAL.clayWarm, 0.28)
    B.box(sd * L * 0.26, W * 0.25, 0.14, 0.95, 0.55, 0.75, PAL.thatch, sd * 0.2)
  }

  // Пять клановых чаш/жаровен по полукругу вокруг Камня счёта
  const semiR = Math.min(L * 0.26, W * 0.22)
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI * 0.82 + (k / 4) * (Math.PI * 0.64)
    const bu = stoneU + Math.cos(a) * semiR
    const bv = stoneV + Math.sin(a) * semiR * 0.85
    const bY = bv < W * 0.12 ? t2Y + 0.14 : 0.14
    drawBrazier(ctx, B.X(bu, bv), deckY + bY, B.Z(bu, bv), 0.95 * ts, {
      clanCol: CLAN_COLORS[k],
      copper: true,
      smoke: k % 2 === 0,
      addPt: true,
    })
  }

  // Алые и терракотовые односторонние вымпелы-знамёна (строго БЕЗ крестов!)
  for (const [fu, fv, fdy, c1, c2] of [
    [-L * 0.42, W * 0.4, 0.14, PAL.scarlet, PAL.clayWarm],
    [L * 0.42, W * 0.4, 0.14, PAL.clayRed, PAL.copperBright],
    [-L * 0.36, tribV + 0.8, t3Y, PAL.clayWarm, PAL.scarlet],
    [L * 0.36, tribV + 0.8, t3Y, PAL.scarlet, PAL.clayRed],
  ] as const) {
    drawOrdaPennant(B, fu, fv, fdy, 5.2 * ts, c1, c2)
  }

  return deckY + t3Y + pergH + 1.4
}

/** Арка-рога и медный солнечный обод (БЕЗ крестов — плавные кривые рогов + полое сегментное кольцо с лучами) */
function drawHornAndSolarArch(ctx: CityCustomCtx, B: Frame, u: number, v: number, dy: number, span: number, height: number): number {
  const ch = ctx.chunkAt(B.X(u, v), B.Z(u, v))
  const segs = 7
  const ringR = Math.max(1.35, span * 0.19)
  const ringCy = dy + height + 0.55 + ringR * 0.78

  // Две массивные дуги-рога слева и справа (сходятся к краям медного солнечного обода)
  for (const sd of [-1, 1]) {
    B.cyl(u + sd * span * 0.44, v, dy, 0.72, 0.85, 8, PAL.sandstoneDark)
    let prev: V3 = B.P(u + sd * span * 0.44, v, dy + 0.75)
    for (let i = 1; i <= segs; i++) {
      const t = i / segs
      const curU = u + sd * (span * 0.44 * (1 - t) + ringR * 0.94 * t + Math.sin(t * Math.PI) * span * 0.15)
      const curY = dy + 0.75 + Math.pow(t, 0.88) * (ringCy - ringR * 0.2 - dy - 0.75)
      const next: V3 = B.P(curU, v, curY)
      const r0 = 0.56 * (1 - (i - 1) / (segs * 1.35))
      const r1 = 0.56 * (1 - i / (segs * 1.35))
      drawTiltedCyl(ch.solid, prev, next, Math.max(0.18, r0), Math.max(0.14, r1), 8, i > segs - 2 ? PAL.copper : PAL.sandstone)
      prev = next
    }
  }

  // Солнечный обод (полое медное кольцо на вершине арки + 10 неортогональных солнечных лучей, БЕЗ крестов!)
  const rSegs = 14
  const rThick = 0.24
  for (let i = 0; i < rSegs; i++) {
    const a0 = (i / rSegs) * Math.PI * 2
    const a1 = ((i + 1) / rSegs) * Math.PI * 2
    const pA = B.P(u + Math.cos(a0) * ringR, v, ringCy + Math.sin(a0) * ringR)
    const pB = B.P(u + Math.cos(a1) * ringR, v, ringCy + Math.sin(a1) * ringR)
    drawTiltedCyl(ch.solid, pA, pB, rThick, rThick, 6, i % 2 === 0 ? PAL.copperBright : PAL.copper)
  }

  // 10 коротких лучей со сдвинутой фазой (не кратно 4 — никогда не дают крест)
  const rays = 10
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + 0.19
    const p0 = B.P(u + Math.cos(a) * (ringR + 0.15), v, ringCy + Math.sin(a) * (ringR + 0.15))
    const p1 = B.P(u + Math.cos(a) * (ringR + 0.82), v, ringCy + Math.sin(a) * (ringR + 0.82))
    drawTiltedCyl(ch.solid, p0, p1, 0.14, 0.03, 5, PAL.copperBright)
  }

  return ringCy + ringR + 0.95
}

/** 2. Великий храм Уктулалана: круг красного песчаника, кольцо резных менгиров/стел, медная небесная чаша, арка-рога (БЕЗ крестов!) */
function buildUktulalanSanctuary(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const { B, deckY } = buildClayPlinth(ctx, m, L * 0.48, W * 0.48, 0.4)

  // Открытый каменный круг красного песчаника
  const ringR = Math.min(L * 0.34, W * 0.42)
  const ringV = -W * 0.02
  B.cyl(0, ringV, 0, ringR + 1.3, 0.24, 16, PAL.sandstoneDark)
  B.cyl(0, ringV, 0.24, ringR + 0.4, 0.2, 16, PAL.sandstone)
  B.cyl(0, ringV, 0.44, ringR - 0.8, 0.1, 16, PAL.earthPacked)
  const frontGndDy = Math.min(-0.45, B.gnd(0, W * 0.49) - deckY - 0.1)
  drawStoneSteps(ctx, B, 0, W * 0.49, ringV + ringR - 0.6, frontGndDy, 0.44, Math.min(7.2, L * 0.16), true)

  // Две невысокие сырцовые привратные стены-полудуги на входе (+v)
  for (const sd of [-1, 1]) {
    B.box(sd * (ringR * 0.56), W * 0.36, 0.24, ringR * 0.48, 2.2 * ts, 0.9, PAL.clayRed, -sd * 0.24)
    B.box(sd * (ringR * 0.56), W * 0.36, 0.24 + 2.2 * ts, ringR * 0.52, 0.24, 1.05, PAL.sandstoneDark, -sd * 0.24)
  }

  // Кольцо резных вертикальных менгиров / стел красного песчаника (11 стел, вход со стороны +v открыт!)
  const nStelae = 11
  let maxSteleTop = 6.0 * ts
  for (let i = 0; i < nStelae; i++) {
    // Проём +v соответствует углу +PI/2; распределяем стелы от +0.72*PI до +2.28*PI
    const a = Math.PI * 0.72 + (i / (nStelae - 1)) * Math.PI * 1.56
    const su = Math.cos(a) * (ringR - 0.35)
    const sv = ringV + Math.sin(a) * (ringR - 0.35)
    const rearFactor = Math.max(0, -Math.sin(a))
    const stH = (4.5 + rearFactor * 2.4 + (i % 2) * 0.6) * ts
    const stW = 1.25 * ts
    const stD = 0.78 * ts
    const col = i % 3 === 0 ? PAL.clayWarm : i % 2 === 0 ? PAL.sandstone : PAL.sandstoneLight

    B.box(su, sv, 0.44, stW + 0.38, 0.55, stD + 0.38, PAL.sandstoneDark, a)
    B.box(su, sv, 0.99, stW, stH * 0.62, stD, col, a)
    B.box(su, sv, 0.99 + stH * 0.62, stW * 0.84, stH * 0.38, stD * 0.84, PAL.clayRed, a)
    // Резные медные/глиняные пояса-ободы на стеле (никаких крестов!)
    B.box(su, sv, 0.99 + stH * 0.45, stW + 0.14, 0.18, stD + 0.14, PAL.copperDark, a)
    B.cyl(su, sv, 0.99 + stH, stW * 0.35, 0.65 * ts, 6, PAL.sandstoneLight, 0.08)

    if (0.99 + stH + 0.7 > maxSteleTop) maxSteleTop = 0.99 + stH + 0.7

    // Факелы на стелах через одну
    if (i % 2 === 0) {
      const inU = su - Math.cos(a) * (stD * 0.65 + 0.25)
      const inV = sv - Math.sin(a) * (stD * 0.65 + 0.25)
      B.box(inU, inV, 2.3 * ts, 0.16, 0.45, 0.16, PAL.iron, a)
      B.glow(inU, inV, 2.75 * ts, 0.34, 0.48, 0.34, a, true)
    }
  }

  // Ступенчатый центральный алтарь в центре каменного круга
  const altV = ringV - 0.5
  const s1 = Math.min(4.6, ringR * 0.42)
  B.cyl(0, altV, 0.54, s1, 0.52, 12, PAL.sandstoneDark)
  B.cyl(0, altV, 1.06, s1 * 0.74, 0.52, 12, PAL.sandstone)
  B.cyl(0, altV, 1.58, s1 * 0.5, 0.58, 12, PAL.clayRed)
  drawStoneSteps(ctx, B, 0, altV + s1 + 0.2, altV + s1 * 0.5, 0.54, 2.16, 2.5, true)

  // БОЛЬШАЯ МЕДНАЯ НЕБЕСНАЯ ЧАША НЕУГАСИМОГО ОГНЯ на вершине алтаря
  const bowlBaseY = 2.16
  B.cyl(0, altV, bowlBaseY, 1.05 * ts, 0.65 * ts, 10, PAL.copperDark, 0.65 * ts)
  B.cyl(0, altV, bowlBaseY + 0.65 * ts, 0.75 * ts, 0.95 * ts, 12, PAL.copper, 2.05 * ts)
  B.cyl(0, altV, bowlBaseY + 1.6 * ts, 2.18 * ts, 0.22 * ts, 12, PAL.copperBright, 2.1 * ts)
  B.cyl(0, altV, bowlBaseY + 1.56 * ts, 1.75 * ts, 0.14 * ts, 12, PAL.charcoal)
  // Неугасимое небесное пламя (двойной конус + свечение + дым)
  B.glowCyl(0, altV, bowlBaseY + 1.68 * ts, 1.15 * ts, 2.2 * ts, 10, true, 0.18 * ts)
  ctx.glows.push(B.X(0, altV), deckY + bowlBaseY + 3.2 * ts, B.Z(0, altV))
  ctx.smokeSrc.push([B.X(0, altV), deckY + bowlBaseY + 3.9 * ts, B.Z(0, altV)])

  // Арка-рога и медный солнечный обод за алтарём (-v), БЕЗ крестов!
  const archSpan = Math.min(9.5, ringR * 0.92)
  const archTop = drawHornAndSolarArch(ctx, B, 0, altV - s1 * 0.72, 1.06, archSpan, 7.6 * ts)

  // Четыре ритуальные жаровни-факелы по квадрату вокруг алтаря
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const fu = su * (s1 + 1.8)
      const fv = altV + sv * (s1 + 1.4)
      drawBrazier(ctx, B.X(fu, fv), deckY + 0.54, B.Z(fu, fv), 1.05 * ts, {
        copper: true,
        smoke: sv < 0,
        addPt: true,
      })
    }
  }

  return deckY + Math.max(maxSteleTop, archTop) + 0.8
}

/** 3. Казармы и загоны Красного Клыка: сырцовая стена с бойницами, башня караула, внешние загоны скота и вьючных зверей */
function buildBarracksAndPens(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const { B, deckY } = buildClayPlinth(ctx, m, L * 0.48, W * 0.48, 0.35)

  // Вытоптанный двор
  B.box(0, 0, 0, L * 0.94, 0.1, W * 0.92, PAL.earthPacked)
  const frontGndDy = Math.min(-0.45, B.gnd(-L * 0.22, W * 0.5) - deckY - 0.1)
  drawStoneSteps(ctx, B, -L * 0.22, W * 0.5, W * 0.44, frontGndDy, 0.1, 5.2, true)

  // ----- ЛЕВАЯ ПОЛОВИНА (-u): УКРЕПЛЁННЫЙ СТАН КАРАУЛА -----
  const fMinU = -L * 0.46
  const fMaxU = L * 0.04
  const fMidU = (fMinU + fMaxU) * 0.5
  const fLen = fMaxU - fMinU
  const wallH = 3.2 * ts
  const gateU = fMidU

  // Приземистая сырцовая стена с бойницами вокруг стана караула
  B.box(fMidU, -W * 0.44, 0.1, fLen, wallH, 1.15, PAL.clayRed)
  B.box(fMinU, 0, 0.1, 1.15, wallH, W * 0.88, PAL.clayRed)
  B.box(fMaxU, 0, 0.1, 1.15, wallH, W * 0.88, PAL.clay)
  // Ворота со стороны +v
  const gateW = 4.2
  const segW = (fLen - gateW) * 0.5
  for (const sd of [-1, 1]) {
    B.box(gateU + sd * (gateW * 0.5 + segW * 0.5), W * 0.44, 0.1, segW, wallH, 1.15, PAL.clayRed)
    B.box(gateU + sd * (gateW * 0.5 + 0.65), W * 0.44, 0.1, 1.5, wallH + 1.1, 1.55, PAL.sandstoneDark)
  }
  // Зубцы и бойницы по гребню сырцовой стены
  const nMerlU = Math.max(4, Math.floor(fLen / 2.6))
  for (let i = 0; i < nMerlU; i++) {
    const mu = fMinU + ((i + 0.5) / nMerlU) * fLen
    B.box(mu, -W * 0.44, 0.1 + wallH, 1.25, 0.85, 0.72, PAL.clayDark)
    if (Math.abs(mu - gateU) > gateW * 0.5 + 0.8) {
      B.box(mu, W * 0.44, 0.1 + wallH, 1.25, 0.85, 0.72, PAL.clayDark)
    }
  }
  const nMerlV = Math.max(4, Math.floor((W * 0.86) / 2.6))
  for (let i = 0; i < nMerlV; i++) {
    const mv = -W * 0.41 + (i / Math.max(1, nMerlV - 1)) * W * 0.82
    B.box(fMinU, mv, 0.1 + wallH, 0.72, 0.85, 1.25, PAL.clayDark)
    B.box(fMaxU, mv, 0.1 + wallH, 0.72, 0.85, 1.25, PAL.clayDark)
  }

  // Длинный сырцовый корпус казармы (-v внутри укреплённого двора)
  const barU = fMidU - L * 0.05
  const barV = -W * 0.24
  const barL = fLen * 0.72
  const barW = W * 0.28
  const barH = 3.8 * ts
  B.box(barU, barV, 0.1, barL, barH, barW, PAL.clay)
  B.box(barU, barV, 0.1 + barH, barL + 0.35, 0.4, barW + 0.35, PAL.clayDark)
  // Выступающие деревянные балки перекрытия (vigas) и узкие окна казармы
  const nVigas = Math.max(4, Math.floor(barL / 2.4))
  for (let i = 0; i < nVigas; i++) {
    const vu = barU - barL * 0.42 + (i / Math.max(1, nVigas - 1)) * barL * 0.84
    B.box(vu, barV + barW * 0.5 + 0.2, 0.1 + barH - 0.35, 0.18, 0.18, 0.65, PAL.timber)
    if (i % 2 === 0) B.glow(vu, barV + barW * 0.5 + 0.04, 1.5, 0.55, 1.05, 0.1)
  }

  // Башня караула с сигнальной жаровней на стыке двора и загонов
  const twU = fMaxU - 1.6
  const twV = -W * 0.26
  const twS = 5.4 * ts
  const twH = 8.4 * ts
  B.box(twU, twV, 0.1, twS, twH * 0.55, twS, PAL.sandstoneDark)
  B.box(twU, twV, 0.1 + twH * 0.55, twS * 0.88, twH * 0.45, twS * 0.88, PAL.clayRed)
  B.box(twU, twV, 0.1 + twH, twS * 0.96, 0.35, twS * 0.96, PAL.clayDark)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      B.box(twU + sx * twS * 0.4, twV + sz * twS * 0.4, 0.45 + twH, 0.85, 0.9, 0.85, PAL.clayDark)
    }
  }
  B.glow(twU, twV + twS * 0.44 + 0.04, 0.1 + twH * 0.72, 0.6, 1.2, 0.1, 0, true)
  // Сигнальная жаровня на башне + знамя-вымпел
  drawBrazier(ctx, B.X(twU, twV), deckY + 0.45 + twH, B.Z(twU, twV), 1.15 * ts, {
    copper: true,
    smoke: true,
    addPt: true,
    baseSink: 0.05,
  })
  drawOrdaPennant(B, twU - twS * 0.36, twV + twS * 0.36, 0.45 + twH, 4.2 * ts, PAL.scarlet, PAL.clayWarm)

  // Стойки с копьями и боевыми секирами + бочки и ящики на плацу караула
  drawWeaponRack(ctx, B, fMidU - L * 0.08, W * 0.14, 0.1)
  drawWeaponRack(ctx, B, fMidU + L * 0.08, W * 0.14, 0.1)
  for (let b = 0; b < 4; b++) {
    B.cyl(fMinU + 2.2 + b * 0.95, W * 0.28, 0.1, 0.36, 0.85, 8, b % 2 ? PAL.timberLight : PAL.timberMid)
  }

  // Факельные жаровни у ворот стана караула
  for (const sd of [-1, 1]) {
    drawBrazier(ctx, B.X(gateU + sd * 2.6, W * 0.48), deckY + 0.1, B.Z(gateU + sd * 2.6, W * 0.48), 0.9 * ts, {
      copper: false,
      smoke: false,
      addPt: true,
    })
  }

  // ----- ПРАВАЯ ПОЛОВИНА (+u): ВНЕШНИЙ ДВОР — ЗАГОНЫ ДЛЯ СКОТА И ВЬЮЧНЫХ ЗВЕРЕЙ -----
  const pMinU = fMaxU + 1.4
  const pMaxU = L * 0.47
  const pMidU = (pMinU + pMaxU) * 0.5
  const pLen = pMaxU - pMinU
  const pTopV = -W * 0.44
  const pMidV = -W * 0.02
  const pBotV = W * 0.43

  // Плетёные / деревянные ограды двух загонов (верхний — вьючных зверей, нижний — скота)
  const fencePts: [number, number, number, number][] = [
    [pMinU, pTopV, pMaxU, pTopV],
    [pMaxU, pTopV, pMaxU, pBotV],
    [pMinU, pTopV, pMinU, pBotV],
    [pMinU, pMidV, pMaxU, pMidV],
    // Передняя ограда с двумя проходами-воротами в загон
    [pMinU, pBotV, pMidU - 2.2, pBotV],
    [pMidU + 2.2, pBotV, pMaxU, pBotV],
  ]
  for (const [u0, v0, u1, v1] of fencePts) {
    drawWattleFenceRun(ctx, B.X(u0, v0), B.Z(u0, v0), B.X(u1, v1), B.Z(u1, v1), 1.35)
  }

  // Деревянные навесы от солнца в обоих загонах
  drawLatticePergola(ctx, B, pMidU, pTopV + W * 0.14, 0.1, pLen * 0.82, W * 0.2, 2.75 * ts, {
    postRows: 2,
    postCols: 3,
    slatSpacing: 0.72,
    reedAccent: true,
  })
  drawLatticePergola(ctx, B, pMaxU - pLen * 0.28, pMidV + W * 0.18, 0.1, pLen * 0.46, W * 0.24, 2.65 * ts, {
    postRows: 2,
    postCols: 2,
    slatSpacing: 0.72,
    reedAccent: true,
  })

  // Поильные корыта, бочки и стоги корма в загонах
  drawWaterTrough(B, pMinU + pLen * 0.34, pMidV - 2.1, 0.1, 3.0, 0.95)
  drawWaterTrough(B, pMinU + pLen * 0.32, pBotV - 2.6, 0.1, 2.8, 0.95)
  for (let k = 0; k < 4; k++) {
    B.cyl(pMinU + 1.4 + k * 0.88, pMidV + 1.4, 0.1, 0.36, 0.84, 8, k % 2 ? PAL.timber : PAL.timberLight)
  }
  B.box(pMaxU - 2.2, pTopV + 2.0, 0.1, 2.2, 1.1, 1.5, PAL.thatch)
  B.box(pMaxU - 2.0, pBotV - 2.0, 0.1, 2.0, 1.0, 1.4, PAL.thatch)

  // Вьючные звери и степной скот в загонах
  drawPackBeast(B, pMidU - 1.8, pTopV + W * 0.24, 0.1, PAL.hideDark, 0.35)
  drawPackBeast(B, pMidU + 2.5, pTopV + W * 0.22, 0.1, PAL.hideLight, -0.4)
  drawPackBeast(B, pMidU - 1.4, pMidV + W * 0.22, 0.1, PAL.clayDark, 1.1)

  return deckY + 0.45 + twH + 4.4 * ts
}

/** 4. Ставка и три цистерны Клыка: верхний глинобитный бастион, 3 круглые/восьмигранные цистерны с водой, крышные желоба и дозорный костёр */
function buildCitadelCisterns(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const ts = townScaleOf(ctx.N)
  const L = m.L
  const W = m.W
  const { B, deckY } = buildClayPlinth(ctx, m, L * 0.48, W * 0.48, 0.48)

  // Укреплённый бастионный парапет цитадели по периметру с воротами на +v
  const parH = 2.1 * ts
  const gateHalf = 3.8
  B.box(0, -W * 0.45, 0, L * 0.94, parH, 1.25, PAL.clayRed)
  for (const sd of [-1, 1]) {
    B.box(sd * L * 0.46, 0, 0, 1.25, parH, W * 0.9, PAL.clayRed)
    const segL = L * 0.46 - gateHalf
    B.box(sd * (gateHalf + segL * 0.5), W * 0.45, 0, segL, parH, 1.25, PAL.clayRed)
    B.box(sd * (gateHalf + 0.7), W * 0.45, 0, 1.75, parH + 1.0, 1.75, PAL.sandstoneDark)
  }
  const frontGndDy = Math.min(-0.5, B.gnd(0, W * 0.5) - deckY - 0.1)
  drawStoneSteps(ctx, B, 0, W * 0.5, W * 0.42, frontGndDy, 0.1, 6.2, true)

  // Верхний глинобитный бастион Ставки на заднем уступе (-v) с тремя водосборными крышами
  const keepU = 0
  const keepV = -W * 0.27
  const keepL = L * 0.42
  const keepW = W * 0.34
  const keepH = 5.6 * ts
  B.box(keepU, keepV, 0, keepL, keepH, keepW, PAL.clay)
  // Верхний дозорный ярус ставки
  const upL = keepL * 0.56
  const upW = keepW * 0.62
  const upH = 3.2 * ts
  B.box(keepU, keepV - 0.6, keepH, upL, upH, upW, PAL.clayRed)
  // Зубчатый парапет и выступающие балки-виги
  B.box(keepU, keepV - 0.6, keepH + upH, upL + 0.45, 0.35, upW + 0.45, PAL.sandstoneDark)
  for (const sx of [-1, 0, 1]) {
    B.box(keepU + sx * upL * 0.4, keepV - 0.6 + upW * 0.52, keepH + upH + 0.35, 0.95, 0.75, 0.45, PAL.clayDark)
    B.glow(keepU + sx * keepL * 0.28, keepV + keepW * 0.5 + 0.04, 2.2 * ts, 0.68, 1.25, 0.1, 0, sx === 0)
  }

  // Два боковых водосборных павильона-крыши по флангам ставки (три крыши питают три цистерны!)
  const wingU = L * 0.31
  const wingV = -W * 0.23
  const wingL = L * 0.22
  const wingW = W * 0.3
  const wingH = 4.2 * ts
  for (const sd of [-1, 1]) {
    B.box(sd * wingU, wingV, 0, wingL, wingH, wingW, PAL.clayWarm)
    // Водосборная кромка крыши со сливом в сторону передних цистерн
    B.box(sd * wingU, wingV, wingH, wingL + 0.3, 0.32, wingW + 0.3, PAL.sandstoneDark)
    B.box(sd * wingU, wingV - wingW * 0.42, wingH + 0.32, wingL, 0.35, 0.3, PAL.clayDark)
    B.glow(sd * wingU, wingV + wingW * 0.5 + 0.04, 1.8 * ts, 0.55, 1.0, 0.1)
  }

  // ТРИ МАССИВНЫХ ВОДОСБОРНЫХ БАССЕЙНА-ЦИСТЕРНЫ С ТЁМНО-БИРЮЗОВОЙ ВОДОЙ
  const c1U = 0
  const c1V = W * 0.08
  const c1R = Math.min(L * 0.11, W * 0.135)
  const c2U = -L * 0.28
  const c2V = W * 0.17
  const c3U = L * 0.28
  const c3V = W * 0.17
  const cSideR = Math.min(L * 0.095, W * 0.115)

  drawCisternBasin(ctx, B, c1U, c1V, 0.06, c1R, 1.55 * ts, 10)
  drawCisternBasin(ctx, B, c2U, c2V, 0.06, cSideR, 1.4 * ts, 8)
  drawCisternBasin(ctx, B, c3U, c3V, 0.06, cSideR, 1.4 * ts, 8)

  // Деревянные водосточные желоба от трёх крышных водосборов к трём цистернам
  const addWoodenChute = (u0: number, v0: number, y0: number, u1: number, v1: number, y1: number): void => {
    const pA = B.P(u0, v0, y0)
    const pB = B.P(u1, v1, y1)
    const midU = (u0 + u1) * 0.5
    const midV = (v0 + v1) * 0.5
    const midY = (y0 + y1) * 0.5
    const ch = ctx.chunkAt(B.X(midU, midV), B.Z(midU, midV))
    // Два борта и дно желоба + опорные козлы под серединой пролёта
    drawTiltedCyl(ch.solid, pA, pB, 0.28, 0.24, 6, PAL.timber)
    drawTiltedCyl(ch.solid, [pA[0], pA[1] + 0.14, pA[2]], [pB[0], pB[1] + 0.14, pB[2]], 0.14, 0.12, 6, PAL.waterEdge)
    B.cyl(midU, midV, 0.06, 0.14, Math.max(0.4, midY - 0.2), 6, PAL.timber)
    // Струйка/приёмный слив у края цистерны
    B.box(u1, v1, y1 - 0.15, 0.42, 0.28, 0.42, PAL.water)
  }

  // Центральный желоб от главной кровли Ставки -> в центральную большую цистерну
  addWoodenChute(keepU, keepV + keepW * 0.5, keepH - 0.3, c1U, c1V - c1R * 0.65, 1.85 * ts)
  // Левый и правый желоба от боковых водосборных крыш -> в боковые цистерны
  addWoodenChute(-wingU, wingV + wingW * 0.5, wingH - 0.2, c2U, c2V - cSideR * 0.65, 1.7 * ts)
  addWoodenChute(wingU, wingV + wingW * 0.5, wingH - 0.2, c3U, c3V - cSideR * 0.65, 1.7 * ts)

  // Дозорный костёр на каменном выступе-бастионе перед цистернами (+v, слева/справа у ворот)
  const fireU = -L * 0.14
  const fireV = W * 0.29
  B.cyl(fireU, fireV, 0, 2.0, 0.55, 8, PAL.sandstoneDark)
  drawSteppeBonfire(ctx, B.X(fireU, fireV), deckY + 0.55, B.Z(fireU, fireV), 1.35 * ts, true)

  // Дозорная жаровня на верхней площадке Ставки + знамёна Красного Клыка (без крестов!)
  drawBrazier(ctx, B.X(keepU, keepV - 0.6), deckY + keepH + upH + 0.35, B.Z(keepU, keepV - 0.6), 1.15 * ts, {
    copper: true,
    smoke: true,
    addPt: true,
    baseSink: 0.05,
  })
  for (const sd of [-1, 1]) {
    drawOrdaPennant(B, keepU + sd * upL * 0.44, keepV - 0.6 + upW * 0.44, keepH + upH + 0.35, 4.4 * ts, PAL.scarlet, PAL.clayWarm)
  }

  return deckY + keepH + upH + 5.2 * ts
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  if (ctx.style !== 'orda' && slugOfSeed(ctx.seedName) !== 'rughulzok') return null
  const hit = matchMonKey(m.name || '')
  if (!hit) return null
  switch (hit.key) {
    case 'assembly':
      return buildAssemblyCourt(ctx, m)
    case 'temple':
      return buildUktulalanSanctuary(ctx, m)
    case 'barracks':
      return buildBarracksAndPens(ctx, m)
    case 'citadel':
      return buildCitadelCisterns(ctx, m)
  }
}

/** Проверяет удалённость от проезжих дорог */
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

/** Проверяет, что прямоугольник лежит в свободной зоне (gridAt === 0), на суше и вдали от дорог */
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
      if (roadPad >= 0 && nearAnyRoad(ctx, wx, wz, roadPad)) return false
    }
  }
  return true
}

/** 1. Степные жаровни и костровища на каменных подставках на площадях, подходах и склонах */
function buildSteppeFires(ctx: CityCustomCtx, placed: P2[], glowCap: number, R: () => number): void {
  const tryFire = (x: number, z: number, kind: 'brazier' | 'bonfire', clanIdx: number, smoke: boolean): boolean => {
    if (ctx.glows.length >= glowCap) return false
    if (!isRectClear(ctx, x, z, 0, kind === 'bonfire' ? 1.4 : 0.7, kind === 'bonfire' ? 1.4 : 0.7, 0.35)) return false
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 9.5)) return false
    placed.push([x, z])
    const y = ctx.heightAt(x, z)
    if (kind === 'bonfire') {
      drawSteppeBonfire(ctx, x, y, z, 1.05, smoke)
      ctx.blockProp(x, z, 1.45)
    } else {
      drawBrazier(ctx, x, y, z, 0.92, {
        clanCol: CLAN_COLORS[clanIdx % CLAN_COLORS.length],
        copper: clanIdx % 2 === 0,
        smoke,
        addPt: true,
      })
      ctx.blockProp(x, z, 0.75)
    }
    return true
  }

  // Края площадей (внутренний отступ к центру площади)
  ctx.squares.forEach((sq, si) => {
    const [cx, cz] = ctx.centerOf(sq)
    const rad = Math.sqrt(Math.abs(ctx.areaOf(sq))) * 0.4
    if (rad < 4) return
    for (let i = 0; i < sq.length && ctx.glows.length < glowCap; i += 2) {
      const p = sq[i]
      const px = p[0] + (cx - p[0]) * 0.14
      const pz = p[1] + (cz - p[1]) * 0.14
      tryFire(px, pz, i % 4 === 0 ? 'bonfire' : 'brazier', si + i, i % 4 === 0)
    }
  })

  // Подходы к особым памятникам
  const hub = ctx.squares[0] ? ctx.centerOf(ctx.squares[0]) : ctx.center
  const ts = townScaleOf(ctx.N)
  for (const [bi, nm] of ctx.marks) {
    const b = ctx.blds[bi]
    if (!b) continue
    const o = ctx.obbOf(b.r)
    const wantSz = customMonSize(nm, ctx.N, ctx.style)
    const effW = wantSz ? Math.max(o.W, wantSz[1] * ts) : o.W
    let rot = Math.atan2(o.uz, o.ux)
    if (-Math.sin(rot) * (hub[0] - o.cx) + Math.cos(rot) * (hub[1] - o.cz) < 0) rot += Math.PI
    const fx = -Math.sin(rot)
    const fz = Math.cos(rot)
    const ux = Math.cos(rot)
    const uz = Math.sin(rot)
    for (const sd of [-1, 1]) {
      tryFire(o.cx + fx * (effW * 0.5 + 2.6) + ux * sd * 4.2, o.cz + fz * (effW * 0.5 + 2.6) + uz * sd * 4.2, 'brazier', bi + (sd > 0 ? 1 : 0), false)
    }
  }

  // Вдоль дорог и по террасам склонов для ночного мерцания огней Красного Клыка
  const roadStep = ctx.mobile ? 38 : 26
  let count = 0
  for (const rd of ctx.roads) {
    let acc = 12
    for (let i = 1; i < rd.r.length && ctx.glows.length < glowCap; i++) {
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
        const sd = count % 2 === 0 ? 1 : -1
        const off = rd.w * 0.5 + 1.4
        tryFire(mx - uz * off * sd, mz + ux * off * sd, 'brazier', count++, false)
      }
      acc = (acc + len) % roadStep
    }
  }

  // Дополнительные дозорные костровища на открытых уступах склонов вокруг города
  const maxSlopeFires = ctx.mobile ? 6 : 12
  let slopeCount = 0
  for (let attempt = 0; attempt < 260 && slopeCount < maxSlopeFires && ctx.glows.length < glowCap; attempt++) {
    const a = R() * Math.PI * 2
    const rad = ctx.radius * (0.35 + R() * 0.85)
    const fx = ctx.center[0] + Math.cos(a) * rad
    const fz = ctx.center[1] + Math.sin(a) * rad
    if (tryFire(fx, fz, slopeCount % 3 === 0 ? 'bonfire' : 'brazier', slopeCount, slopeCount % 3 === 0)) {
      slopeCount++
    }
  }
}

/** 2. Малые глиняные водосборные чаны и решётчатые навесы на свободных дворах и уступах (gridAt === 0) */
function buildYardVatsAndPergolas(ctx: CityCustomCtx, placed: P2[], glowCap: number, R: () => number): void {
  const maxPergolas = ctx.mobile ? 6 : 12
  let pergCount = 0
  for (let attempt = 0; attempt < 360 && pergCount < maxPergolas; attempt++) {
    const a = R() * Math.PI * 2
    const rad = ctx.radius * (0.18 + R() * 0.92)
    const x = ctx.center[0] + Math.cos(a) * rad
    const z = ctx.center[1] + Math.sin(a) * rad
    const rot = R() * Math.PI
    if (!isRectClear(ctx, x, z, rot, 2.5, 2.0, 1.2)) continue
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 16)) continue
    placed.push([x, z])
    pergCount++

    const y = ctx.heightAt(x, z)
    const F = makeFrame(ctx, x, y, z, rot)
    drawLatticePergola(ctx, F, 0, 0, 0, 4.2, 3.0, 2.6, {
      postRows: 2,
      postCols: 3,
      slatSpacing: 0.65,
      reedAccent: pergCount % 2 === 0,
      sinkToGround: true,
    })
    // Глиняный водосборный чан с тёмно-бирюзовой водой под навесом + глиняный кувшин
    drawCisternBasin(ctx, F, -0.75, 0, 0, 0.95, 0.95, 8)
    F.cyl(0.95, 0.3, 0, 0.32, 0.72, 8, PAL.clayWarm, 0.2)
    F.cyl(0.95, -0.4, 0, 0.26, 0.56, 8, PAL.clayRed, 0.16)
    if (pergCount % 2 === 1 && ctx.glows.length < glowCap) {
      drawBrazier(ctx, F.X(1.7, 1.1), ctx.heightAt(F.X(1.7, 1.1), F.Z(1.7, 1.1)), F.Z(1.7, 1.1), 0.72, {
        copper: true,
        smoke: false,
        addPt: true,
      })
    }
    ctx.blockProp(x, z, 2.2)
  }

  // Малые одиночные глиняные водосборные чаны в нишах улиц и на склонах
  const maxSoloVats = ctx.mobile ? 7 : 15
  let vatCount = 0
  for (let attempt = 0; attempt < 320 && vatCount < maxSoloVats; attempt++) {
    const a = R() * Math.PI * 2
    const rad = ctx.radius * (0.15 + R() * 1.0)
    const x = ctx.center[0] + Math.cos(a) * rad
    const z = ctx.center[1] + Math.sin(a) * rad
    if (!isRectClear(ctx, x, z, 0, 1.2, 1.2, 0.6)) continue
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 11)) continue
    placed.push([x, z])
    vatCount++

    const y = ctx.heightAt(x, z)
    const F = makeFrame(ctx, x, y, z, R() * Math.PI)
    drawCisternBasin(ctx, F, 0, 0, 0, 0.85, 0.88, 8)
    ctx.blockProp(x, z, 1.05)
  }
}

/** 3. Небольшие загоны-плетни и вьючные стойла в посадной части и на внешних склонах (gridAt === 0) */
function buildSuburbPens(ctx: CityCustomCtx, placed: P2[], R: () => number): void {
  const maxPens = ctx.mobile ? 5 : 10
  let penCount = 0

  for (let attempt = 0; attempt < 420 && penCount < maxPens; attempt++) {
    const a = R() * Math.PI * 2
    const rad = ctx.radius * (0.58 + R() * 0.72)
    const x = ctx.center[0] + Math.cos(a) * rad
    const z = ctx.center[1] + Math.sin(a) * rad
    const rot = R() * Math.PI
    const halfL = 2.8
    const halfW = 2.1
    if (!isRectClear(ctx, x, z, rot, halfL, halfW, 1.3)) continue
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 22)) continue
    placed.push([x, z])
    penCount++

    const y = ctx.heightAt(x, z)
    const F = makeFrame(ctx, x, y, z, rot)
    const uL = halfL - 0.3
    const vW = halfW - 0.3

    // Плетеная ограда с открытым входом со стороны +v
    const segs: [number, number, number, number][] = [
      [-uL, -vW, uL, -vW],
      [-uL, -vW, -uL, vW],
      [uL, -vW, uL, vW],
      [-uL, vW, -0.75, vW],
      [0.75, vW, uL, vW],
    ]
    for (const [u0, v0, u1, v1] of segs) {
      drawWattleFenceRun(ctx, F.X(u0, v0), F.Z(u0, v0), F.X(u1, v1), F.Z(u1, v1), 1.15)
    }

    // Небольшое решётчатое вьючное стойло-навес у задней стены загона
    drawLatticePergola(ctx, F, -uL * 0.32, -vW * 0.35, 0, 2.7, 1.8, 2.25, {
      postRows: 2,
      postCols: 2,
      slatSpacing: 0.65,
      reedAccent: true,
      sinkToGround: true,
    })

    // Поильное корыто, мешок корма и вьючный зверь (или тюки)
    drawWaterTrough(F, uL * 0.42, 0.2, 0, 1.7, 0.72, Math.PI / 2)
    F.box(-uL * 0.42, vW * 0.3, 0, 0.95, 0.55, 0.75, PAL.thatch, 0.2)
    if (penCount % 2 === 0) {
      drawPackBeast(F, -0.1, -0.15, 0, penCount % 4 === 0 ? PAL.hideDark : PAL.hideLight, 0.3)
    }
    ctx.blockProp(x, z, 2.5)
  }
}

export function buildCountryFeatures(ctx: CityCustomCtx): void {
  if (ctx.style !== 'orda' && slugOfSeed(ctx.seedName) !== 'rughulzok') return
  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 7411)
  const placed: P2[] = []
  const glowCap = ctx.mobile ? 780 : 1080

  buildSteppeFires(ctx, placed, glowCap, R)
  buildYardVatsAndPergolas(ctx, placed, glowCap, R)
  buildSuburbPens(ctx, placed, R)
}

const _moduleCheck: Country3dModule = {
  customMonSize,
  buildCustomLandmark,
  buildCountryFeatures,
}
void _moduleCheck
