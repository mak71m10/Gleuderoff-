import type { BucketLike, CityCustomCtx, CustomMonInfo, P2, V3 } from './customCtx'

const slugOfSeed = (seedName: string): string => seedName.replace(/^map-city-/, '').toLowerCase()

const isThreadHall = (s: string, n: string): boolean => /зал пряжи|трон долгов/i.test(n) || (s === 'isnandil' && /пряж|зал/i.test(n))
const isLiatarStatue = (s: string, n: string): boolean => /лиат.?ар|стату.*корол/i.test(n) || (s === 'isnandil' && /пристан/i.test(n))
const isNallaShrine = (s: string, n: string): boolean => /святилищ.*налл|храм.*ис.?каэр/i.test(n) || (s === 'sanalante' && /святилищ|храм/i.test(n))
const isLavaGlassworks = (s: string, n: string): boolean => /лавов.*печ|стекловар|нир.?ильт/i.test(n) || (s === 'rinaondo' && /печ|стекло/i.test(n))
const isSilenceHouse = (s: string, n: string): boolean => /дом тишин/i.test(n) || (s === 'rinaondo' && /тишин/i.test(n))
const isQuenShipyard = (s: string, n: string): boolean => /верф.*квэн|королевск.*лодк/i.test(n) || (s === 'salaesse' && /верф/i.test(n))
const isDiversPier = (s: string, n: string): boolean => /ныряльщ|шаэл/i.test(n) || (s === 'melesse' && /пристан|гаван|дом/i.test(n))
const isWatchtower = (s: string, n: string): boolean => /дозорн.*вышк|вышк.*костр/i.test(n) || (s === 'meorven' && /вышк/i.test(n))
const isSilkSpinner = (s: string, n: string): boolean => /прядильн|ночн.*ш[её]лк|зильрэ/i.test(n) || (s === 'meorven' && /прядиль/i.test(n))
const isAshNielCourt = (n: string): boolean => /аш.?ниэл/i.test(n)
const isOssarApothecary = (n: string): boolean => /аптек.*оссар|дом ядов/i.test(n)

export function customMonSize(name: string, _N: number, style: string): [number, number] | null {
  if (style !== 'ondr') return null
  if (/зал пряжи|трон долгов/i.test(name)) return [36, 22]
  if (/лиат.?ар|пристань лиат/i.test(name)) return [18, 13]
  if (/аш.?ниэл/i.test(name)) return [20, 14]
  if (/аптек.*оссар|дом ядов/i.test(name)) return [18, 13]
  if (/святилищ.*налл|храм.*ис.?каэр/i.test(name)) return [34, 20]
  if (/лавов.*печ|стекловар/i.test(name)) return [28, 20]
  if (/дом тишин/i.test(name)) return [24, 20]
  if (/верф.*квэн/i.test(name)) return [34, 16]
  if (/ныряльщ|шаэл/i.test(name)) return [24, 16]
  if (/дозорн.*вышк/i.test(name)) return [11, 11]
  if (/прядильн|ночн.*ш[её]лк/i.test(name)) return [28, 18]
  return null
}

function pal(ctx: CityCustomCtx) {
  return {
    obsidian: '#110d18',
    obsidianMid: '#1d1728',
    obsidianEdge: '#2e2440',
    obsidianShine: '#3f3158',
    stone: ctx.st.stone,
    wall: ctx.st.wall,
    roof: ctx.st.roof[0],
    root: '#3a251c',
    rootDark: '#261712',
    plank: '#4f3828',
    plankLight: '#654934',
    timber: ctx.st.timber,
    thread: '#c81e2c',
    threadBright: '#e63442',
    silk: '#14182a',
    silkMid: '#1f2542',
    silkEdge: '#3a4674',
    violetDeep: '#5c1d96',
    violetMain: '#9a3ee6',
    violetBright: '#c978ff',
    lavaCore: '#ff9e28',
    lavaBright: '#ff5c14',
    lavaCrust: '#281512',
    char: '#181518',
    charMid: '#262124',
    bronze: '#9c783c',
    iron: '#24232a',
  }
}

/** Объёмная 3D-балка или корень между произвольными точками A и B */
function beam3D(b: BucketLike, A: V3, B: V3, w: number, h: number, col: string): void {
  const dx = B[0] - A[0]
  const dy = B[1] - A[1]
  const dz = B[2] - A[2]
  const len = Math.hypot(dx, dy, dz)
  if (len < 0.05) return
  const ux = dx / len
  const uy = dy / len
  const uz = dz / len
  const hl = Math.hypot(ux, uz)
  const px = hl > 1e-4 ? (-uz / hl) * (w / 2) : w / 2
  const pz = hl > 1e-4 ? (ux / hl) * (w / 2) : 0
  let nx = -uy * (hl > 1e-4 ? ux / hl : 0)
  let ny = hl
  let nz = -uy * (hl > 1e-4 ? uz / hl : 1)
  const nl = Math.hypot(nx, ny, nz) || 1
  nx = (nx / nl) * (h / 2)
  ny = (ny / nl) * (h / 2)
  nz = (nz / nl) * (h / 2)

  const pt = (o: V3, sx: number, sy: number): V3 => [o[0] + px * sx + nx * sy, o[1] + ny * sy, o[2] + pz * sx + nz * sy]
  const a0 = pt(A, -1, -1), a1 = pt(A, 1, -1), a2 = pt(A, 1, 1), a3 = pt(A, -1, 1)
  const b0 = pt(B, -1, -1), b1 = pt(B, 1, -1), b2 = pt(B, 1, 1), b3 = pt(B, -1, 1)

  b.quad(a0, b0, b1, a1, col, 0.88)
  b.quad(a1, b1, b2, a2, col, 0.96)
  b.quad(a2, b2, b3, a3, col, 1.06)
  b.quad(a3, b3, b0, a0, col, 0.96)
}

function makeLocal(ctx: CityCustomCtx, m: CustomMonInfo) {
  const c = Math.cos(m.rot)
  const s = Math.sin(m.rot)
  const X = (u: number, v: number): number => m.x + u * c - v * s
  const Z = (u: number, v: number): number => m.z + u * s + v * c
  const box = (u: number, v: number, dy: number, su: number, sy: number, sv: number, col: string, extraRot = 0): void => {
    const wx = X(u, v), wz = Z(u, v)
    ctx.chunkAt(wx, wz).solid.box(wx, m.y + dy, wz, su, sy, sv, col, m.rot + extraRot)
  }
  const roof = (u: number, v: number, dy: number, su: number, sy: number, sv: number, col: string, extraRot = 0): void => {
    const wx = X(u, v), wz = Z(u, v)
    ctx.chunkAt(wx, wz).roof.box(wx, m.y + dy, wz, su, sy, sv, col, m.rot + extraRot)
  }
  const cyl = (u: number, v: number, dy: number, r: number, h: number, n: number, col: string, r2 = r, cap = true, extraRot = 0): void => {
    const wx = X(u, v), wz = Z(u, v)
    ctx.chunkAt(wx, wz).solid.cyl(wx, m.y + dy, wz, r, h, n, col, r2, cap, m.rot + extraRot)
  }
  const roofCyl = (u: number, v: number, dy: number, r: number, h: number, n: number, col: string, r2 = r, cap = true, extraRot = 0): void => {
    const wx = X(u, v), wz = Z(u, v)
    ctx.chunkAt(wx, wz).roof.cyl(wx, m.y + dy, wz, r, h, n, col, r2, cap, m.rot + extraRot)
  }
  const glow = (u: number, v: number, dy: number, su: number, sy: number, sv: number, extraRot = 0, addPt = false): void => {
    const wx = X(u, v), wz = Z(u, v)
    ctx.chunkAt(wx, wz).glow.box(wx, m.y + dy, wz, su, sy, sv, '#ffffff', m.rot + extraRot)
    if (addPt) ctx.glows.push(wx, m.y + dy + sy * 0.5, wz)
  }
  const beam = (u0: number, v0: number, y0: number, u1: number, v1: number, y1: number, w: number, h: number, col: string): void => {
    const ax = X(u0, v0), az = Z(u0, v0)
    beam3D(ctx.chunkAt(ax, az).solid, [ax, m.y + y0, az], [X(u1, v1), m.y + y1, Z(u1, v1)], w, h, col)
  }
  const blockArea = (u0: number, v0: number, u1: number, v1: number, w: number): void => {
    ctx.fillLine([[X(u0, v0), Z(u0, v0)], [X(u1, v1), Z(u1, v1)]], w, m.i + 1)
  }
  return { X, Z, box, roof, cyl, roofCyl, glow, beam, blockArea }
}

/** Яркая фиолетовая лампа Саналанте (цвет в solid, чтобы оставалась фиолетовой и днём, и ночью) */
function drawPurpleLamp(ctx: CityCustomCtx, x: number, y: number, z: number, height = 2.6, hanging = false): void {
  const P = pal(ctx)
  const ch = ctx.chunkAt(x, z)
  if (hanging) {
    ch.solid.box(x, y, z, 0.06, 0.55, 0.06, P.iron)
    ch.solid.cyl(x, y - 0.14, z, 0.24, 0.14, 6, P.iron, 0.12)
    ch.solid.cyl(x, y - 0.52, z, 0.2, 0.38, 6, P.violetMain, 0.26)
    ch.solid.cyl(x, y - 0.44, z, 0.13, 0.22, 6, P.violetBright)
    ch.glow.box(x, y - 0.4, z, 0.09, 0.16, 0.09, '#ffffff')
    return
  }
  ch.solid.box(x, y, z, 0.18, height, 0.18, P.iron)
  ch.solid.box(x, y + height, z, 0.48, 0.12, 0.48, P.obsidianMid)
  ch.solid.cyl(x, y + height - 0.42, z, 0.22, 0.42, 6, P.violetMain, 0.28)
  ch.solid.cyl(x, y + height - 0.36, z, 0.14, 0.24, 6, P.violetBright)
  ch.solid.cyl(x, y + height + 0.12, z, 0.3, 0.22, 6, P.obsidian, 0.04)
  ch.glow.box(x, y + height - 0.3, z, 0.1, 0.18, 0.1, '#ffffff')
}

/** Алые нити на дверях и перекладинах (символ долга Домов Матерей) */
function drawScarletThreads(ctx: CityCustomCtx, mx: number, y: number, mz: number, rot: number, width = 1.3, drop = 0.85): void {
  const P = pal(ctx)
  const ch = ctx.chunkAt(mx, mz)
  const co = Math.cos(rot), si = Math.sin(rot)
  ch.solid.box(mx, y, mz, width, 0.08, 0.06, P.thread, rot)
  ch.solid.box(mx, y + 0.06, mz, width + 0.14, 0.07, 0.09, P.rootDark, rot)
  const n = width > 1.8 ? 5 : 3
  for (let k = 0; k < n; k++) {
    const u = ((k / Math.max(1, n - 1)) - 0.5) * (width * 0.8)
    const h = drop * (k % 2 ? 0.65 : 1)
    ch.solid.box(mx + co * u, y - h, mz + si * u, 0.06, h, 0.06, k % 2 ? P.threadBright : P.thread, rot)
    ch.solid.box(mx + co * u, y - h - 0.04, mz + si * u, 0.1, 0.1, 0.1, P.threadBright, rot)
  }
}

/** Рама с сохнущим чёрным обсидиановым зеркалом (Ринаондо) */
function drawMirrorRack(ctx: CityCustomCtx, x: number, y: number, z: number, rot: number, w = 2.4, h = 2.2): void {
  const P = pal(ctx)
  const ch = ctx.chunkAt(x, z)
  const co = Math.cos(rot), si = Math.sin(rot)
  const nx = -si, nz = co
  for (const sd of [-1, 1]) {
    const px = x + co * sd * (w * 0.44), pz = z + si * sd * (w * 0.44)
    ch.solid.box(px, y, pz, 0.14, h + 0.25, 0.14, P.plank, rot)
    beam3D(ch.solid, [px + nx * 0.75, y, pz + nz * 0.75], [px, y + h, pz], 0.1, 0.1, P.rootDark)
  }
  ch.solid.box(x, y + h + 0.1, z, w + 0.3, 0.14, 0.16, P.plank, rot)
  ch.solid.box(x, y + 0.25, z, w + 0.2, 0.12, 0.14, P.plank, rot)
  ch.solid.box(x, y + 0.36, z, w * 0.78, h * 0.76, 0.08, P.obsidian, rot)
  ch.solid.box(x, y + 0.36, z, w * 0.84, h * 0.82, 0.04, P.obsidianEdge, rot)
}

/** Деревянная прядильная рама с полотном ночного шёлка (Мэорвен) */
function drawSilkFrame(ctx: CityCustomCtx, x: number, y: number, z: number, rot: number, len = 3.6, h = 2.5): void {
  const P = pal(ctx)
  const ch = ctx.chunkAt(x, z)
  const co = Math.cos(rot), si = Math.sin(rot)
  for (const sd of [-1, 1]) {
    const px = x + co * sd * (len * 0.46), pz = z + si * sd * (len * 0.46)
    ch.solid.box(px, y, pz, 0.15, h + 0.2, 0.15, P.plank, rot)
    ch.solid.box(px, y, pz, 0.18, 0.14, 0.85, P.rootDark, rot)
  }
  ch.solid.box(x, y + h, z, len + 0.3, 0.14, 0.16, P.plankLight, rot)
  ch.solid.box(x, y + 0.45, z, len + 0.1, 0.1, 0.12, P.plank, rot)
  // Полотно ночного шёлка с тёмно-лазурным/серебристым блеском
  ch.solid.box(x, y + 0.55, z, len * 0.84, h - 0.6, 0.05, P.silk, rot)
  ch.solid.box(x, y + h - 0.28, z, len * 0.84, 0.16, 0.07, P.silkEdge, rot)
  ch.solid.box(x + co * (len * 0.25), y + 0.6, z + si * (len * 0.25), 0.18, h - 0.7, 0.08, P.silkMid, rot)
  // Красная контрольная нить с краю рамы
  ch.solid.box(x - co * (len * 0.42), y + 0.9, z - si * (len * 0.42), 0.08, h - 1.0, 0.08, P.thread, rot)
}

/** Заколоченная жемчужная бочка ныряльщиц (Мэльэссе) */
function drawSealedBarrel(ctx: CityCustomCtx, x: number, y: number, z: number, rot: number, scale = 1): void {
  const P = pal(ctx)
  const ch = ctx.chunkAt(x, z)
  const r = 0.42 * scale, h = 1.05 * scale
  ch.solid.cyl(x, y, z, r * 0.9, h, 8, P.plank, r * 0.95)
  ch.solid.cyl(x, y + h * 0.22, z, r * 0.98, 0.09 * scale, 8, P.iron)
  ch.solid.cyl(x, y + h * 0.74, z, r * 0.98, 0.09 * scale, 8, P.iron)
  // Заколоченная крест-накрест крышка
  ch.solid.box(x, y + h, z, r * 1.9, 0.08 * scale, 0.18 * scale, P.plankLight, rot + 0.65)
  ch.solid.box(x, y + h + 0.05 * scale, z, r * 1.9, 0.08 * scale, 0.18 * scale, P.plankLight, rot - 0.65)
}

/** Лавовая печь-стекловарня с жаром и чёрным дымом */
function drawLavaFurnace(ctx: CityCustomCtx, x: number, y: number, z: number, rot: number, scale = 1, addSmoke = true): void {
  const P = pal(ctx)
  const ch = ctx.chunkAt(x, z)
  const co = Math.cos(rot), si = Math.sin(rot)
  ch.solid.cyl(x, y - 0.3, z, 2.2 * scale, 2.0 * scale, 8, P.stone, 1.8 * scale)
  ch.solid.cyl(x, y + 1.7 * scale, z, 1.8 * scale, 1.5 * scale, 8, P.obsidianMid, 0.95 * scale)
  ch.solid.cyl(x, y + 3.1 * scale, z, 0.78 * scale, 3.8 * scale, 7, P.obsidian, 0.56 * scale)
  // Оранжевый жар в устье горна
  const fx = x + co * (1.82 * scale), fz = z + si * (1.82 * scale)
  ch.solid.box(fx, y + 0.35 * scale, fz, 0.22 * scale, 1.05 * scale, 1.15 * scale, P.lavaBright, rot)
  ch.solid.box(fx + co * 0.06, y + 0.45 * scale, fz + si * 0.06, 0.16 * scale, 0.7 * scale, 0.78 * scale, P.lavaCore, rot)
  ch.glow.box(fx + co * 0.08, y + 0.5 * scale, fz + si * 0.08, 0.14 * scale, 0.6 * scale, 0.65 * scale, '#ffffff', rot)
  ctx.glows.push(fx + co * 0.4, y + 0.9 * scale, fz + si * 0.4)

  const topY = y + 6.9 * scale
  if (addSmoke) {
    ctx.smokeSrc.push([x, topY + 0.2, z], [x + 0.2, topY + 0.4, z - 0.1])
    // Чёрный дым стекловарни, видимый даже на ярком небе
    for (let k = 0; k < 3; k++) {
      const sy = topY + 0.6 + k * (1.15 * scale)
      const sr = (0.45 + k * 0.24) * scale
      ch.solid.cyl(x + k * 0.45, sy, z + k * 0.22, sr, 0.85 * scale, 6, k % 2 ? P.char : P.charMid, sr * 0.75)
    }
  }
}

/** Иснандил: Зал пряжи — зал на столбах с доской из 11 крючков и алыми нитями */
function buildThreadHall(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { X, Z, box, roof, cyl, roofCyl, glow, beam, blockArea } = makeLocal(ctx, m)
  const L = Math.max(22, m.L)
  const W = Math.max(14, m.W)
  const hCol = 6.2
  const roofH = 5.4

  // Мощный ступенчатый подиум на склоне и корневые контрфорсы
  box(0, 0, -2.5, L + 1.8, 3.7, W + 1.8, P.stone)
  box(0, 0, 1.0, L + 0.6, 0.45, W + 0.6, P.obsidianMid)
  for (let s = 0; s < 3; s++) {
    box(0, W / 2 + 0.9 + s * 0.85, 0.9 - s * 0.35, L * 0.56 - s * 1.2, 0.35, 0.95, P.stone)
  }
  for (const su of [-L * 0.46, 0, L * 0.46]) {
    for (const sv of [-W * 0.46, W * 0.46]) {
      beam(su, sv, 2.2, su * 1.14, sv * 1.18, -1.8, 0.55, 0.7, P.root)
    }
  }

  // Зал на столбах: открытый по периметру на резных колоннах с перекладинами
  const nu = 5
  for (let i = 0; i <= nu; i++) {
    const u = -L * 0.45 + (L * 0.9 * i) / nu
    for (const sv of [-W * 0.42, W * 0.42]) {
      box(u, sv, 1.3, 0.65, hCol, 0.65, P.root)
      box(u, sv, 1.3, 0.85, 0.7, 0.85, P.obsidian)
      beam(u, sv, 1.3 + hCol - 1.4, u, sv * 0.78, 1.3 + hCol, 0.28, 0.28, P.rootDark)
    }
  }
  // Задняя глухая обсидиановая стена за троном
  box(0, -W * 0.34, 1.3, L * 0.78, hCol, 1.1, P.obsidianMid)
  for (let k = -3; k <= 3; k++) {
    box(k * (L * 0.1), -W * 0.34 + 0.58, 1.3, 0.24, hCol, 0.16, P.obsidianEdge)
  }

  // Перекрытие и высокая обсидианово-сланцевая крыша с пиками
  box(0, 0, 1.3 + hCol, L + 1.0, 0.55, W + 1.0, P.obsidian)
  roof(0, 0, 1.85 + hCol, L * 0.94, 0.45, W * 0.94, P.roof)
  roofCyl(0, 0, 2.2 + hCol, Math.max(L, W) * 0.52, roofH, 4, P.roof, 0.6, true, Math.PI / 4)
  for (const su of [-L * 0.38, 0, L * 0.38]) {
    cyl(su, 0, 1.85 + hCol + (su === 0 ? roofH : 1.4), 0.35, 3.8, 4, P.obsidian, 0.04, false, Math.PI / 4)
  }

  // Трон королевы Сиарэт Ваэр в центре зала
  box(0, -W * 0.16, 1.3, 4.4, 0.6, 3.4, P.obsidian)
  box(0, -W * 0.19, 1.9, 1.9, 1.0, 1.5, P.obsidianMid)
  box(0, -W * 0.22, 2.9, 1.9, 2.4, 0.35, P.obsidian)
  for (const sd of [-0.95, 0.95]) box(sd, -W * 0.19, 2.4, 0.25, 0.75, 1.4, P.thread)

  // Доска одиннадцати крючков (с 6 алыми нитями долга и 5 пустыми крючками) на видном месте перед троном
  const bu = 0, bv = W * 0.12
  box(bu, bv, 1.3, 0.4, 0.3, 0.4, P.rootDark)
  for (const sd of [-1, 1]) box(sd * 3.8, bv, 1.3, 0.32, 3.8, 0.32, P.root)
  box(bu, bv, 2.1, 8.2, 2.8, 0.26, P.obsidian)
  box(bu, bv, 2.0, 8.5, 0.18, 0.36, P.bronze)
  box(bu, bv, 4.85, 8.5, 0.22, 0.38, P.bronze)
  // 11 крючков — 6 с яркими алыми нитями долгов, 5 пустые
  for (let k = 0; k < 11; k++) {
    const hu = -3.4 + (k * 6.8) / 10
    box(hu, bv + 0.16, 4.42, 0.1, 0.16, 0.22, P.bronze)
    if (k < 6) {
      const len = 1.65 + (k % 2) * 0.28
      box(hu, bv + 0.2, 4.42 - len, 0.1, len, 0.08, k % 2 ? P.threadBright : P.thread)
      box(hu, bv + 0.2, 4.35 - len, 0.16, 0.16, 0.14, P.threadBright)
    }
  }

  // Алые нити на фасаде и фонари зала
  drawScarletThreads(ctx, X(0, W * 0.42 + 0.1), m.y + 5.8, Z(0, W * 0.42 + 0.1), m.rot, L * 0.5, 1.45)
  for (const su of [-L * 0.28, L * 0.28]) {
    glow(su, W * 0.44, 4.5, 0.35, 0.6, 0.35, 0, true)
    glow(su, -W * 0.44, 4.5, 0.35, 0.6, 0.35, 0, false)
  }

  blockArea(-L / 2, 0, L / 2, 0, W + 1.2)
  return m.y + hCol + roofH + 5.5
}

/** Иснандил: Статуя первой королевы Лиат’Ар с оборванной нитью на пристани */
function buildLiatarStatue(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { X, Z, box, cyl, glow, beam, blockArea } = makeLocal(ctx, m)
  const L = Math.max(10, m.L)
  const W = Math.max(9, m.W)
  const deckDy = Math.max(0.45, ctx.DECK - m.y)

  // Пристань/пирс на сваях до дна
  box(0, 0, -3.0, L, deckDy + 3.0, W, P.plank)
  box(0, 0, deckDy, L + 0.4, 0.22, W + 0.4, P.plankLight)
  for (const su of [-L * 0.44, L * 0.44]) {
    for (const sv of [-W * 0.44, W * 0.44]) {
      box(su, sv, -3.2, 0.45, deckDy + 3.9, 0.45, P.rootDark)
    }
  }
  // Восьмигранный обсидиановый постамент и сухая чаша первой воды
  cyl(0, 0, deckDy + 0.22, 2.7, 0.55, 8, P.stone)
  cyl(0, 0, deckDy + 0.77, 1.9, 1.7, 8, P.obsidianMid)
  cyl(0, 0, deckDy + 2.47, 2.1, 0.28, 8, P.obsidianEdge)
  cyl(0, 1.9, deckDy + 0.22, 0.55, 0.6, 8, P.obsidian, 0.72) // пустая чаша-фляга у ног

  // Статуя женщины Лиат’Ар (тёмный полированный базальт с серебристой гранью)
  const sy = deckDy + 2.75
  const statCol = '#3b3446'
  const dressCol = '#2a2434'
  cyl(0, 0, sy, 0.95, 2.4, 10, dressCol, 0.56) // подол одеяния
  cyl(0, 0, sy + 2.3, 0.52, 1.35, 10, statCol, 0.46) // стан и плечи
  box(0, -0.18, sy + 2.0, 1.15, 1.7, 0.3, P.obsidianMid) // ниспадающий плащ
  cyl(0, 0, sy + 3.7, 0.34, 0.62, 10, statCol, 0.28) // голова
  cyl(0, 0, sy + 4.3, 0.36, 0.25, 6, P.bronze, 0.44) // корона изгнанницы

  // Вытянутая вперёд рука с оборванной алой нитью
  beam(0.45, 0.1, sy + 3.45, 0.9, 1.45, sy + 3.65, 0.24, 0.24, statCol)
  beam(-0.45, 0.05, sy + 3.4, -0.6, 0.65, sy + 2.5, 0.22, 0.22, statCol)
  // Оборванная алая нить: свисает из ладони и резко обрывается, не доходя до постамента
  const hx = 0.9, hv = 1.45
  box(hx, hv, sy + 1.85, 0.12, 1.8, 0.12, P.threadBright)
  box(hx, hv, sy + 1.7, 0.2, 0.2, 0.2, P.thread) // узел обрыва в воздухе!

  // Две тёмные жаровни по бокам постамента
  for (const sd of [-2.8, 2.8]) {
    cyl(sd, 1.5, deckDy + 0.22, 0.38, 1.15, 6, P.obsidian)
    glow(sd, 1.5, deckDy + 1.4, 0.38, 0.42, 0.38, 0, true)
  }
  drawScarletThreads(ctx, X(0, W * 0.45), m.y + deckDy + 0.9, Z(0, W * 0.45), m.rot, 2.0, 0.6)

  blockArea(-L / 2, 0, L / 2, 0, W)
  return m.y + sy + 4.8
}

/** Саналанте: Святилище Наллы в расселине с каменными ступенями и фиолетовыми лампами */
function buildNallaShrine(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { X, Z, box, cyl, beam, blockArea } = makeLocal(ctx, m)
  const L = Math.max(12, m.L)
  const W = Math.max(7.5, m.W)

  // Каменная основа
  box(0, 0, -2.0, L + 0.4, 2.2, W + 0.4, P.stone)

  // Расселина: две крутые тёмные скальные стены по бокам, сходящиеся к алтарю в глубине (-v)
  for (const sd of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const f = k / 3
      const sv = W * 0.34 - f * (W * 0.72)
      const su = sd * (L * 0.42 - f * (L * 0.12))
      const rh = 4.6 + k * 1.45
      box(su, sv, 0, L * 0.22, rh, W * 0.28, k % 2 ? P.stone : P.obsidianMid, sd * 0.14)
      cyl(su, sv, rh, L * 0.1, 2.2 + k * 0.5, 5, P.obsidian, 0.12)
    }
    // Узловатые корни, спускающиеся по стенам расселины
    beam(sd * L * 0.38, 0, 6.8, sd * L * 0.24, W * 0.18, 0.4, 0.35, 0.35, P.root)
  }
  // Задняя скальная арка расселины и лунный символ Наллы
  box(0, -W * 0.42, 0, L * 0.72, 8.2, 1.6, P.obsidian)
  box(0, -W * 0.22, 6.2, L * 0.58, 0.85, W * 0.32, P.obsidianMid)

  // Каменные ступени, ведущие вглубь расселины (+v -> -v)
  const steps = 6
  for (let s = 0; s < steps; s++) {
    const sv = W * 0.38 - s * ((W * 0.54) / steps)
    const sh = 0.25 + s * 0.34
    box(0, sv, 0, L * 0.46 - s * 0.25, sh, (W * 0.56) / steps + 0.1, s % 2 ? P.stone : '#393242')
  }
  // Алтарный помост и обсидиановая чаша Наллы
  const ay = 0.25 + steps * 0.34
  box(0, -W * 0.22, 0, L * 0.36, ay, W * 0.24, P.obsidianMid)
  cyl(0, -W * 0.22, ay, 0.75, 0.75, 8, P.obsidian, 0.95)
  cyl(0, -W * 0.22, ay + 0.75, 0.65, 0.22, 8, P.violetMain)

  // Яркие фиолетовые лампы вдоль ступеней и под аркой расселины
  for (const sd of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const sv = W * 0.36 - k * (W * 0.22)
      const su = sd * (L * 0.24 - k * 0.35)
      const ly = m.y + 0.3 + k * 0.55
      drawPurpleLamp(ctx, X(su, sv), ly, Z(su, sv), 2.1 + k * 0.2, false)
    }
    drawPurpleLamp(ctx, X(sd * 1.4, -W * 0.14), m.y + 5.7, Z(sd * 1.4, -W * 0.14), 0, true)
  }
  drawScarletThreads(ctx, X(0, W * 0.26), m.y + 5.2, Z(0, W * 0.26), m.rot, L * 0.42, 1.0)

  blockArea(-L / 2, 0, L / 2, 0, W)
  return m.y + 9.2
}

/** Ринаондо: Лавовые стекловарни (печи, жар лавы, чёрный дым, рамы с чёрными зеркалами) */
function buildLavaGlassworks(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { X, Z, box, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(12, m.L)
  const W = Math.max(8, m.W)

  // Базальтовая платформа и лавовая канава с оранжевым жаром
  box(0, 0, -1.5, L + 0.6, 1.7, W + 0.6, P.lavaCrust)
  box(-L * 0.08, -W * 0.08, 0.12, L * 0.68, 0.22, 1.45, P.lavaBright)
  box(-L * 0.08, -W * 0.08, 0.28, L * 0.62, 0.12, 0.9, P.lavaCore)
  glow(-L * 0.08, -W * 0.08, 0.35, L * 0.55, 0.14, 0.7, 0, true)

  // Две тёмные печи с оранжевыми топками и чёрным дымом в ctx.smokeSrc
  drawLavaFurnace(ctx, X(-L * 0.24, -W * 0.14), m.y + 0.2, Z(-L * 0.24, -W * 0.14), m.rot, 0.95, true)
  drawLavaFurnace(ctx, X(L * 0.08, -W * 0.2), m.y + 0.2, Z(L * 0.08, -W * 0.2), m.rot + 0.3, 0.78, true)

  // Рамы сохнущих чёрных обсидиановых зеркал на передней стороне двора
  drawMirrorRack(ctx, X(L * 0.3, W * 0.18), m.y + 0.2, Z(L * 0.3, W * 0.18), m.rot - 0.35, 2.3, 2.0)
  drawMirrorRack(ctx, X(-L * 0.05, W * 0.26), m.y + 0.2, Z(-L * 0.05, W * 0.26), m.rot + 0.2, 2.5, 2.2)

  // Навес стеклодувов на краю
  box(L * 0.33, -W * 0.16, 0.2, 0.24, 3.2, 0.24, P.root)
  box(L * 0.33, W * 0.04, 0.2, 0.24, 3.2, 0.24, P.root)
  box(L * 0.33, -W * 0.06, 3.4, 2.8, 0.2, 2.8, P.roof)
  drawScarletThreads(ctx, X(L * 0.33, W * 0.04), m.y + 2.8, Z(L * 0.33, W * 0.04), m.rot, 1.4, 0.7)

  blockArea(-L / 2, 0, L / 2, 0, W)
  return m.y + 7.2
}

/** Ринаондо: глухой чёрный Дом тишины (без окон) */
function buildSilenceHouse(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { X, Z, box, roofCyl, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(9.5, m.L)
  const W = Math.max(8, m.W)
  const h = 6.2

  // Чёрная ограда вокруг молчаливой обители
  for (const sd of [-1, 1]) {
    box(0, sd * (W * 0.48), -0.8, L + 0.6, 2.3, 0.45, P.obsidianMid)
    box(sd * (L * 0.48), 0, -0.8, 0.45, 2.3, W, P.obsidianMid)
  }
  // Глухой чёрный монолит без единого светящегося окна
  box(0, 0, -1.5, L * 0.72, h + 1.5, W * 0.68, P.obsidian)
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      box(a * L * 0.35, b * W * 0.33, -1, 0.9, h * 0.92, 0.9, P.obsidianMid)
    }
  }
  box(0, 0, h, L * 0.76, 0.45, W * 0.72, P.obsidianEdge)
  roofCyl(0, 0, h + 0.45, Math.max(L, W) * 0.42, 4.2, 4, P.obsidianMid, 0.05, false, Math.PI / 4)
  cyl(0, 0, h + 4.5, 0.18, 2.1, 4, P.obsidianShine, 0.02)

  // Глухая узкая дверь с решёткой (без света!)
  box(0, W * 0.34 + 0.14, 0, 2.1, 3.0, 0.35, P.stone)
  box(0, W * 0.34 + 0.25, 0, 1.25, 2.35, 0.18, '#09070c')
  drawScarletThreads(ctx, X(0, W * 0.34 + 0.32), m.y + 2.65, Z(0, W * 0.34 + 0.32), m.rot, 1.3, 0.65)

  blockArea(-L / 2, 0, L / 2, 0, W)
  return m.y + h + 6.6
}

/** Салаэссе: Верфь Квэн с королевской лодкой на стапеле */
function buildQuenShipyard(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { X, Z, box, cyl, glow, beam, blockArea } = makeLocal(ctx, m)
  const L = Math.max(13, m.L)
  const W = Math.max(6.5, m.W)
  const h = 5.4

  // Деревянный настил и стапель
  box(0, 0, -1.5, L, 1.7, W, P.plank)
  for (let i = 0; i <= 4; i++) {
    const u = -L * 0.42 + (L * 0.84 * i) / 4
    for (const sv of [-W * 0.42, W * 0.42]) {
      box(u, sv, 0.2, 0.32, h, 0.32, P.root)
    }
    box(u, 0, 0.2, 0.45, 0.55, W * 0.44, P.plankLight) // кильблок стапеля
  }
  // Крыша навеса верфи
  box(0, 0, h + 0.2, L + 0.6, 0.24, W + 0.6, P.rootDark)
  box(0, 0, h + 1.1, L * 0.96, 1.5, W * 0.68, P.roof)

  // Королевская лодка на стапеле: чёрно-смолёный корпус, резной нос, заплатка на борту и мачта
  const shipL = L * 0.72, shipW = W * 0.36
  box(0, 0, 0.75, shipL, 1.35, shipW, '#1e1612')
  box(0, 0, 2.1, shipL * 0.88, 0.22, shipW * 1.04, P.plankLight)
  cyl(shipL * 0.5, 0, 0.85, shipW * 0.48, 2.2, 3, '#1e1612', 0.05) // острый нос
  box(-shipL * 0.42, 0, 1.9, 1.4, 1.15, shipW * 0.88, '#281d17') // корма
  box(0, 0, 2.15, 0.25, 6.4, 0.25, P.plank) // мачта
  // Та самая дыра, заделанная смолой по лору 1010 г.!
  box(shipL * 0.14, shipW * 0.52, 0.95, 1.25, 0.65, 0.12, '#0d090a')

  // Котёл со смолой и бочки сбоку
  cyl(-L * 0.38, W * 0.3, 0.2, 0.58, 0.72, 8, P.iron, 0.68)
  glow(-L * 0.38, W * 0.3, 0.18, 0.65, 0.15, 0.65, 0, true)
  ctx.smokeSrc.push([X(-L * 0.38, W * 0.3), m.y + 1.1, Z(-L * 0.38, W * 0.3)])
  beam(-L * 0.42, -W * 0.35, 0.2, -L * 0.25, -W * 0.2, 1.8, 0.2, 0.2, P.plankLight)
  drawScarletThreads(ctx, X(0, W * 0.42), m.y + h - 0.1, Z(0, W * 0.42), m.rot, L * 0.45, 0.85)

  blockArea(-L / 2, 0, L / 2, 0, W)
  return m.y + h + 3.2
}

/** Мэорвен: высокая дозорная вышка с костром */
function buildWatchtower(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { X, Z, box, cyl, glow, beam, blockArea } = makeLocal(ctx, m)
  const s = Math.max(4.4, Math.min(m.L, m.W))
  const h = 15.5

  // Каменный цоколь с корневыми/обсидиановыми подкосами
  box(0, 0, -1.5, s + 1.0, 3.0, s + 1.0, P.stone)
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      box(a * s * 0.36, b * s * 0.36, 1.2, 0.55, h, 0.55, P.root)
      beam(a * s * 0.64, b * s * 0.64, 0.2, a * s * 0.36, b * s * 0.36, 5.2, 0.45, 0.5, P.obsidianMid)
    }
  }
  box(0, 0, 1.5, s * 0.66, h * 0.58, s * 0.66, P.obsidianMid)
  // Смотровая площадка и парапет
  const py = 1.2 + h
  box(0, 0, py, s + 1.2, 0.4, s + 1.2, P.plank)
  for (const sd of [-1, 1]) {
    box(0, sd * (s * 0.5 + 0.45), py + 0.4, s + 1.2, 0.95, 0.2, P.obsidian)
    box(sd * (s * 0.5 + 0.45), 0, py + 0.4, 0.2, 0.95, s + 1.2, P.obsidian)
  }
  // Сигнальная жаровня с ярким костром (ctx.smokeSrc + glow)
  cyl(0, 0, py + 0.4, 1.15, 0.85, 8, P.iron, 1.45)
  cyl(0, 0, py + 1.2, 1.1, 0.45, 8, P.lavaBright, 0.35)
  glow(0, 0, py + 1.25, 1.15, 1.35, 1.15, 0, true)
  const fx = X(0, 0), fz = Z(0, 0)
  ctx.smokeSrc.push([fx, m.y + py + 2.4, fz], [fx + 0.2, m.y + py + 2.8, fz])
  drawScarletThreads(ctx, X(0, s * 0.5 + 0.6), m.y + py, Z(0, s * 0.5 + 0.6), m.rot, s * 0.85, 0.9)

  blockArea(-s / 2, 0, s / 2, 0, s)
  return m.y + py + 3.2
}

/** Мэорвен: прядильни ночного шёлка на деревянных рамах */
function buildSilkSpinners(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { X, Z, box, cyl, blockArea } = makeLocal(ctx, m)
  const L = Math.max(10, m.L)
  const W = Math.max(7, m.W)

  box(0, 0, -1.2, L, 1.4, W, P.plank)
  // Открытый прядильный навес и три длинные рамы с ночным шёлком
  for (const su of [-L * 0.34, L * 0.34]) {
    box(su, -W * 0.32, 0.2, 0.32, 3.6, 0.32, P.root)
  }
  box(0, -W * 0.32, 3.8, L * 0.8, 0.25, 2.4, P.roof)
  for (let k = -1; k <= 1; k++) {
    drawSilkFrame(ctx, X(k * (L * 0.28), W * 0.14), m.y + 0.2, Z(k * (L * 0.28), W * 0.14), m.rot + k * 0.12, 2.9, 2.45)
  }
  // Чан с краской и катушки нитей
  cyl(-L * 0.35, W * 0.32, 0.2, 0.65, 0.7, 8, P.stone)
  cyl(-L * 0.35, W * 0.32, 0.85, 0.52, 0.08, 8, P.silkMid)
  drawScarletThreads(ctx, X(0, -W * 0.18), m.y + 3.5, Z(0, -W * 0.18), m.rot, L * 0.55, 0.8)

  blockArea(-L / 2, 0, L / 2, 0, W)
  return m.y + 4.4
}

/** Мэльэссе: пристань ныряльщиц Шаэль с заколоченными бочками */
function buildDiversPier(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { X, Z, box, blockArea } = makeLocal(ctx, m)
  const L = Math.max(10, m.L)
  const W = Math.max(6.5, m.W)

  box(0, 0, -1.5, L, 1.85, W, P.plank)
  box(-L * 0.16, -W * 0.12, 0.35, L * 0.54, 3.3, W * 0.56, P.obsidianMid)
  box(-L * 0.16, -W * 0.12, 3.65, L * 0.58, 1.3, W * 0.6, P.roof)
  // Заколоченные бочки с жемчугом перед складом
  for (let k = 0; k < 4; k++) {
    drawSealedBarrel(ctx, X(L * 0.22 + (k % 2) * 1.1, -W * 0.1 + Math.floor(k / 2) * 1.2), m.y + 0.35, Z(L * 0.22 + (k % 2) * 1.1, -W * 0.1 + Math.floor(k / 2) * 1.2), m.rot + k, 1.05)
  }
  drawScarletThreads(ctx, X(-L * 0.16, W * 0.18), m.y + 2.8, Z(-L * 0.16, W * 0.18), m.rot, 2.2, 0.8)

  blockArea(-L / 2, 0, L / 2, 0, W)
  return m.y + 5.2
}

/** Иснандил: Палата счётчиц Дома Аш’Ниэль */
function buildAshNielCourt(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { X, Z, box, roofCyl, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(14, m.L)
  const W = Math.max(10, m.W)
  const h = 5.6

  box(0, 0, -1.5, L + 0.8, 2.1, W + 0.8, P.stone)
  box(0, 0, 0.6, L * 0.88, h, W * 0.78, P.obsidianMid)
  roofCyl(0, 0, 0.6 + h, Math.max(L, W) * 0.5, 4.2, 4, P.roof, 0.2, true, Math.PI / 4)
  // Символ белых весов и алые ленты у крыльца
  box(0, W * 0.42, 0.6, 4.6, 0.3, 2.4, P.stone)
  cyl(0, W * 0.42, 3.8, 0.14, 1.4, 6, '#e8e4d8')
  box(0, W * 0.42, 4.9, 1.8, 0.12, 0.12, '#e8e4d8')
  glow(0, W * 0.39 + 0.08, 1.2, 1.5, 2.2, 0.1, 0, true)
  drawScarletThreads(ctx, X(0, W * 0.41), m.y + 4.4, Z(0, W * 0.41), m.rot, 3.4, 1.1)

  blockArea(-L / 2, 0, L / 2, 0, W)
  return m.y + h + 4.8
}

/** Иснандил: Аптека ядов Дома Оссар */
function buildOssarApothecary(ctx: CityCustomCtx, m: CustomMonInfo): number {
  const P = pal(ctx)
  const { X, Z, box, cyl, glow, blockArea } = makeLocal(ctx, m)
  const L = Math.max(13, m.L)
  const W = Math.max(9.5, m.W)
  const h = 4.8

  box(0, 0, -1.5, L + 0.6, 1.9, W + 0.6, P.stone)
  box(-L * 0.12, 0, 0.4, L * 0.64, h, W * 0.74, P.obsidianMid)
  box(-L * 0.12, 0, 0.4 + h, L * 0.68, 2.2, W * 0.78, P.roof)
  // Перегонные котлы и склянки под навесом справа
  for (let k = 0; k < 3; k++) {
    cyl(L * 0.32, -W * 0.2 + k * 1.6, 0.4, 0.52, 0.85, 8, '#3d5824', 0.32)
  }
  glow(-L * 0.12, W * 0.37 + 0.06, 1.2, 1.3, 1.8, 0.1, 0, true)
  drawScarletThreads(ctx, X(-L * 0.12, W * 0.38), m.y + 3.6, Z(-L * 0.12, W * 0.38), m.rot, 2.2, 0.9)

  blockArea(-L / 2, 0, L / 2, 0, W)
  return m.y + h + 3.0
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  const slug = slugOfSeed(ctx.seedName)
  const name = m.name || ''

  if (isThreadHall(slug, name)) return buildThreadHall(ctx, m)
  if (isLiatarStatue(slug, name)) return buildLiatarStatue(ctx, m)
  if (isNallaShrine(slug, name)) return buildNallaShrine(ctx, m)
  if (isLavaGlassworks(slug, name)) return buildLavaGlassworks(ctx, m)
  if (isSilenceHouse(slug, name)) return buildSilenceHouse(ctx, m)
  if (isQuenShipyard(slug, name)) return buildQuenShipyard(ctx, m)
  if (isDiversPier(slug, name)) return buildDiversPier(ctx, m)
  if (isWatchtower(slug, name)) return buildWatchtower(ctx, m)
  if (isSilkSpinner(slug, name)) return buildSilkSpinners(ctx, m)
  if (isAshNielCourt(name)) return buildAshNielCourt(ctx, m)
  if (isOssarApothecary(name)) return buildOssarApothecary(ctx, m)

  return null
}

/** Живые здания с обсидиановыми гранями/пиками, корнями и алыми нитями на дверях */
function decorHousesAndCollectLive(ctx: CityCustomCtx): { idx: number; ctr: P2; base: number; radius: number }[] {
  const P = pal(ctx)
  const live: { idx: number; ctr: P2; base: number; radius: number }[] = []
  const isDetailed = ctx.detail >= 1
  const capAll = ctx.detail === 0 ? 120 : 1200

  for (let i = 0; i < ctx.blds.length; i++) {
    const b = ctx.blds[i]
    if (b.r.length < 3) continue
    const ctr = ctx.centerOf(b.r)
    const gVal = ctx.gridAt(ctr[0], ctr[1])
    if (gVal !== i + 1 && !ctx.marks.has(i)) continue

    const base = ctx.heightAt(ctr[0], ctr[1])
    const area = Math.abs(ctx.areaOf(b.r))
    const rad = Math.max(2.4, Math.sqrt(area) * 0.55)
    live.push({ idx: i, ctr, base, radius: rad })

    if (ctx.marks.has(i) || i > capAll) continue
    const rv = ctx.rng(ctx.hashOf(ctx.seedName) + i * 3571 + 19)
    const ch = ctx.chunkAt(ctr[0], ctr[1])
    const orient = ctx.areaOf(b.r) > 0 ? 1 : -1

    // Находим внешние рёбра (по логике city3d.ts)
    let bestDoor: { a: P2; b: P2; nx: number; nz: number; len: number } | null = null
    for (let e = 0; e < b.r.length; e++) {
      const a = b.r[e], c = b.r[(e + 1) % b.r.length]
      const len = Math.hypot(c[0] - a[0], c[1] - a[1])
      if (len < 1.6) continue
      const nx = ((c[1] - a[1]) / len) * orient
      const nz = (-(c[0] - a[0]) / len) * orient
      const mx = (a[0] + c[0]) / 2 + nx * 1.1
      const mz = (a[1] + c[1]) / 2 + nz * 1.1
      const other = ctx.gridAt(mx, mz)
      if (other > 0 && other !== i + 1) continue
      if (!bestDoor || len > bestDoor.len) bestDoor = { a, b: c, nx, nz, len }
    }

    // 1. Алые нити на дверях домов (перетянутая красная нить и свисающие концы над порогом)
    if (bestDoor && (isDetailed || i % 2 === 0)) {
      const dx = (bestDoor.a[0] + bestDoor.b[0]) / 2 + bestDoor.nx * 0.14
      const dz = (bestDoor.a[1] + bestDoor.b[1]) / 2 + bestDoor.nz * 0.14
      const rot = Math.atan2(bestDoor.b[1] - bestDoor.a[1], bestDoor.b[0] - bestDoor.a[0])
      drawScarletThreads(ctx, dx, base + 2.2, dz, rot, Math.min(1.5, bestDoor.len * 0.45), 0.85)
    }

    // 2. Корневые контрфорсы на склоне (корни держат дома на уступах)
    if (isDetailed || rv() < 0.55) {
      const stepC = b.r.length > 4 ? 2 : isDetailed ? 1 : 2
      for (let k = 0; k < b.r.length; k += stepC) {
        const p = b.r[k]
        const dx = p[0] - ctr[0], dz = p[1] - ctr[1]
        const dl = Math.hypot(dx, dz) || 1
        const ox = p[0] + (dx / dl) * (1.1 + rv() * 0.8)
        const oz = p[1] + (dz / dl) * (1.1 + rv() * 0.8)
        const gh = ctx.heightAt(ox, oz)
        const topY = base + 2.2 + rv() * 1.4
        beam3D(ch.solid, [p[0], topY, p[1]], [ox, Math.min(gh, base) - 0.8, oz], 0.38, 0.42, k % 2 ? P.root : P.rootDark)
      }
    }

    // 3. Чёрное обсидиановое стекло и пики на углах / крыше (высота точно по логике buildHouse)
    const rf = ctx.rng(ctx.hashOf(ctx.seedName) + i * 7919 + 13)
    let floors = 1 + (area > 55 ? 1 : 0) + (area > 110 && rf() < 0.55 ? 1 : 0)
    if (rf() < 0.25) floors = Math.max(1, floors - 1)
    if (ctx.N > 200 && ctx.dists.length) floors += ctx.st.floors
    const eave = 0.5 + floors * 3
    const obb = ctx.obbOf(b.r)
    const hw = Math.max(0.8, obb.W / 2)
    const rise = Math.min(hw * ctx.st.pitch, hw > 8 ? 7 : 99)

    if (isDetailed || area > 65) {
      const rot = Math.atan2(obb.uz, obb.ux)
      // Тёмно-стеклянные гранёные рёбра по длинным стенам
      if (isDetailed && obb.L > 5.2 && rv() < 0.72) {
        for (const sd of [-1, 1]) {
          const wx = obb.cx - obb.uz * sd * (obb.W * 0.49)
          const wz = obb.cz + obb.ux * sd * (obb.W * 0.49)
          ch.solid.box(wx, base + 0.4, wz, obb.L * 0.12, Math.max(2.4, eave - 0.6), 0.16, P.obsidianEdge, rot)
        }
      }
      // Острые обсидиановые пики на торцах конька крыши (основание в крыше, вершина над коньком)
      const peakBase = base + Math.max(2.2, eave + rise * 0.4)
      const peakTop = base + eave + rise + 1.4 + rv() * 1.2
      for (const sd of [-1, 1]) {
        const px = obb.cx + obb.ux * sd * (obb.L * 0.4)
        const pz = obb.cz + obb.uz * sd * (obb.L * 0.4)
        ch.solid.cyl(px, peakBase, pz, 0.34, Math.max(1.8, peakTop - peakBase), 4, P.obsidian, 0.02, false, rot + Math.PI / 4)
      }
    }
  }
  return live
}

/** Висячие мостки между соседними домами над улицами и склонами */
function buildHangingBridges(ctx: CityCustomCtx, live: { idx: number; ctr: P2; base: number; radius: number }[], slug: string): void {
  const P = pal(ctx)
  const maxBridges = ctx.mobile ? (slug === 'isnandil' ? 18 : 5) : slug === 'isnandil' ? 42 : slug === 'sanalante' ? 10 : 6
  const used = new Set<number>()
  let made = 0

  for (let i = 0; i < live.length && made < maxBridges; i++) {
    if (used.has(i)) continue
    const A = live[i]
    let bestJ = -1
    let bestD = 26

    for (let j = i + 1; j < live.length; j++) {
      if (used.has(j)) continue
      const B = live[j]
      const d = Math.hypot(B.ctr[0] - A.ctr[0], B.ctr[1] - A.ctr[1])
      const gap = d - A.radius - B.radius
      if (d > 11 && d < bestD && gap > 3.5 && gap < 16 && Math.abs(B.base - A.base) < 4.5) {
        // Пролёт не должен протыкать третий дом
        const mx = (A.ctr[0] + B.ctr[0]) / 2, mz = (A.ctr[1] + B.ctr[1]) / 2
        const gMid = ctx.gridAt(mx, mz)
        if (gMid > 0 && gMid !== A.idx + 1 && gMid !== B.idx + 1) continue
        bestD = d
        bestJ = j
      }
    }

    if (bestJ < 0) continue
    const B = live[bestJ]
    used.add(i)
    used.add(bestJ)
    made++

    const dx = B.ctr[0] - A.ctr[0], dz = B.ctr[1] - A.ctr[1]
    const dist = Math.hypot(dx, dz) || 1
    const ux = dx / dist, uz = dz / dist
    const px = -uz, pz = ux
    const rot = Math.atan2(uz, ux)
    const startD = Math.max(2.0, A.radius * 0.78)
    const endD = Math.min(dist - 2.0, dist - B.radius * 0.78)
    const span = endD - startD
    if (span < 3.5) continue

    const ax = A.ctr[0] + ux * startD, az = A.ctr[1] + uz * startD
    const bx = A.ctr[0] + ux * endD, bz = A.ctr[1] + uz * endD
    const ya = A.base + 3.6, yb = B.base + 3.6
    const sag = Math.min(0.85, span * 0.06)
    const steps = Math.max(5, Math.round(span / 0.85))
    const ch = ctx.chunkAt((ax + bx) / 2, (az + bz) / 2)

    const atY = (t: number): number => ya + (yb - ya) * t - sag * 4 * t * (1 - t)
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = atY(t)
      ch.solid.box(x, y, z, 0.52, 0.1, 1.05, k % 2 ? P.plank : P.plankLight, rot)
    }
    // Несущие канаты и подвешенные алые нити-ленты
    const segs = 4
    for (const sd of [-0.52, 0.52]) {
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs, t1 = (s + 1) / segs
        const p0: V3 = [ax + (bx - ax) * t0 + px * sd, atY(t0) + 0.85, az + (bz - az) * t0 + pz * sd]
        const p1: V3 = [ax + (bx - ax) * t1 + px * sd, atY(t1) + 0.85, az + (bz - az) * t1 + pz * sd]
        beam3D(ch.solid, p0, p1, 0.06, 0.06, P.rootDark)
        const d0: V3 = [ax + (bx - ax) * t0 + px * sd, atY(t0) + 0.06, az + (bz - az) * t0 + pz * sd]
        const d1: V3 = [ax + (bx - ax) * t1 + px * sd, atY(t1) + 0.06, az + (bz - az) * t1 + pz * sd]
        beam3D(ch.solid, d0, d1, 0.07, 0.07, P.root)
        if (s === 1 || s === 2) {
          ch.solid.box((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 - 0.45, (p0[2] + p1[2]) / 2, 0.05, 0.45, 0.05, P.threadBright)
        }
      }
    }
  }
}

/** Ринаондо: выжженный лес вокруг города — обугленные чёрные стволы-пни */
function buildBurnedForest(ctx: CityCustomCtx, R: () => number): void {
  const P = pal(ctx)
  const count = ctx.mobile ? 40 : 90
  const placed: P2[] = []
  for (let i = 0; i < 900 && placed.length < count; i++) {
    const a = R() * Math.PI * 2
    const d = ctx.radius * (0.45 + R() * 1.45)
    const x = ctx.center[0] + Math.cos(a) * d
    const z = ctx.center[1] + Math.sin(a) * d
    if (x < 6 || z < 6 || x > ctx.W - 6 || z > ctx.H - 6) continue
    if (ctx.gridAt(x, z) !== 0) continue
    const y = ctx.heightAt(x, z)
    if (y < 0.45) continue
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 5.5)) continue
    placed.push([x, z])

    const ch = ctx.chunkAt(x, z)
    const h = 1.4 + R() * 4.6
    const r = 0.24 + R() * 0.28
    ch.solid.cyl(x, y - 0.3, z, r * 1.3, 0.5, 6, P.char, r)
    ch.solid.cyl(x, y + 0.2, z, r, h, 6, i % 3 ? P.char : P.charMid, r * 0.52)
    // Обгорелые сучья у части стволов
    if (h > 2.8) {
      const ba = R() * Math.PI * 2
      beam3D(ch.solid, [x, y + h * 0.68, z], [x + Math.cos(ba) * 1.1, y + h * 0.88, z + Math.sin(ba) * 1.1], 0.14, 0.14, P.char)
    }
    ctx.blockProp(x, z, r + 0.2)
  }
}

/** Саналанте: каменные ступени и яркие фиолетовые лампы вдоль уступов расселины */
function buildSanalanteTerraces(ctx: CityCustomCtx, R: () => number): void {
  const P = pal(ctx)
  const placed: P2[] = []
  const maxLamps = ctx.mobile ? 10 : 18
  for (let i = 0; i < 420 && placed.length < maxLamps; i++) {
    const a = R() * Math.PI * 2
    const d = 6 + R() * Math.min(85, ctx.radius * 0.95)
    const x = ctx.center[0] + Math.cos(a) * d
    const z = ctx.center[1] + Math.sin(a) * d
    if (x < 8 || z < 8 || x > ctx.W - 8 || z > ctx.H - 8) continue
    if (ctx.gridAt(x, z) !== 0) continue
    const y = ctx.heightAt(x, z)
    if (y < 0.4) continue
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 10)) continue
    placed.push([x, z])

    drawPurpleLamp(ctx, x, y, z, 2.3 + R() * 0.5, false)
    ctx.blockProp(x, z, 0.45)

    // У части ламп — несколько широких тёмных каменных ступеней по склону
    if (placed.length % 3 === 0) {
      const ch = ctx.chunkAt(x, z)
      const hx = ctx.heightAt(x + 2, z) - y
      const hz = ctx.heightAt(x, z + 2) - y
      const rot = Math.atan2(hz, hx)
      for (let st = 0; st < 3; st++) {
        const sx = x + Math.cos(rot) * (1.2 + st * 0.7), sz = z + Math.sin(rot) * (1.2 + st * 0.7)
        if (ctx.gridAt(sx, sz) === 0) ch.solid.box(sx, ctx.heightAt(sx, sz) - 0.1, sz, 0.72, 0.24, 1.8, P.stone, rot)
      }
    }
  }
}

/** Салаэссе: эскадра чёрных парусов на воде и смоляные припасы у берега */
function buildSalaesseHarbor(ctx: CityCustomCtx, R: () => number): void {
  if (!ctx.hasWater) return
  const P = pal(ctx)
  const ships: { x: number; z: number }[] = []
  const maxShips = ctx.mobile ? 4 : 7

  for (let i = 0; i < 600 && ships.length < maxShips; i++) {
    const x = 15 + R() * (ctx.W - 30)
    const z = 15 + R() * (ctx.H - 30)
    if (ctx.heightAt(x, z) >= -0.95) continue
    let landAngle = -1
    let nearLand = false
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2
      if (ctx.heightAt(x + Math.cos(a) * 18, z + Math.sin(a) * 18) > 0.3) {
        nearLand = true
        landAngle = a
        break
      }
    }
    if (!nearLand || ships.some((q) => Math.hypot(q.x - x, q.z - z) < 22)) continue
    ships.push({ x, z })

    const rot = landAngle + Math.PI / 2 + (R() - 0.5) * 0.5
    const len = 13 + R() * 7
    const wd = len * 0.24
    const co = Math.cos(rot), si = Math.sin(rot)
    const ch = ctx.chunkAt(x, z)

    // Узкий тёмный корпус тёмно-эльфийской ладьи с приподнятым носом и кормой
    ch.solid.box(x, -0.45, z, len * 0.74, 1.5, wd, '#1b1518', rot)
    ch.solid.box(x + co * (len * 0.42), -0.1, z + si * (len * 0.42), len * 0.24, 1.4, wd * 0.5, '#1b1518', rot)
    ch.solid.box(x - co * (len * 0.36), 1.0, z - si * (len * 0.36), len * 0.22, 1.0, wd * 0.88, '#282026', rot)
    ch.solid.box(x, 1.05, z, len * 0.74, 0.14, wd * 1.04, P.thread, rot)

    const masts = len > 16 ? 2 : 1
    for (let m = 0; m < masts; m++) {
      const mu = masts === 2 ? (m ? 0.22 : -0.18) * len : 0.04 * len
      const mx = x + co * mu, mz = z + si * mu
      const mh = len * (m === 0 ? 0.58 : 0.46)
      ch.solid.box(mx, 1.0, mz, 0.26, mh, 0.26, P.plank)
      // Чёрные паруса ночного шёлка и алый вымпел Квэн
      ch.solid.box(mx, 2.5, mz, 0.12, mh * 0.56, wd * 1.55, P.silk, rot)
      ch.solid.box(mx, 2.5 + mh * 0.56, mz, 0.14, 0.14, wd * 1.62, P.plankLight, rot)
      ch.solid.box(mx + co * 0.5, 1.0 + mh - 0.3, mz + si * 0.5, 1.1, 0.45, 0.05, P.threadBright, rot)
    }
    ch.glow.box(x - co * (len * 0.44), 2.15, z - si * (len * 0.44), 0.28, 0.35, 0.28, '#ffffff', rot)
  }
}

/** Мэльэссе: заколоченные бочки на причалах и полузатопленные остовы лодок у берега */
function buildMelesseWrecksAndBarrels(ctx: CityCustomCtx, R: () => number): void {
  const P = pal(ctx)
  // 1. Заколоченные бочки на причалах (gridAt === -3) и у самой воды
  const barrelClusters: P2[] = []
  const step = ctx.mobile ? 7 : 4
  for (let x = 12; x < ctx.W - 12 && barrelClusters.length < 14; x += step) {
    for (let z = 12; z < ctx.H - 12 && barrelClusters.length < 14; z += step) {
      const g = ctx.gridAt(x, z)
      const h = ctx.heightAt(x, z)
      const onPier = g === -3 && h < 0.2
      const onShore = g === 0 && h > 0.05 && h < 0.9 && ctx.hasWater && [4, 7].some((d) => ctx.heightAt(x + d, z) < -0.4 || ctx.heightAt(x, z + d) < -0.4)
      if (!onPier && !onShore) continue
      if (barrelClusters.some((p) => Math.hypot(p[0] - x, p[1] - z) < 9)) continue
      barrelClusters.push([x, z])
      const y = onPier ? ctx.DECK : h
      const count = 2 + (barrelClusters.length % 3)
      for (let b = 0; b < count; b++) {
        const bx = x + (b - 0.5) * 0.95, bz = z + ((b % 2) - 0.5) * 0.85
        drawSealedBarrel(ctx, bx, y, bz, R() * 3.14, 0.95 + R() * 0.2)
      }
      if (onShore) ctx.blockProp(x, z, 1.3)
    }
  }

  // 2. Полузатопленные остовы лодок диких эльфов (978 г.) на мелководье у берега
  if (!ctx.hasWater) return
  const wrecks: P2[] = []
  const maxWrecks = ctx.mobile ? 4 : 7
  for (let i = 0; i < 650 && wrecks.length < maxWrecks; i++) {
    const x = 15 + R() * (ctx.W - 30)
    const z = 15 + R() * (ctx.H - 30)
    const h = ctx.heightAt(x, z)
    if (h > -0.18 || h < -1.45) continue
    let nearLand = false
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      if (ctx.heightAt(x + Math.cos(a) * 14, z + Math.sin(a) * 14) > 0.25) {
        nearLand = true
        break
      }
    }
    if (!nearLand || wrecks.some((p) => Math.hypot(p[0] - x, p[1] - z) < 12)) continue
    wrecks.push([x, z])

    const rot = R() * Math.PI * 2
    const co = Math.cos(rot), si = Math.sin(rot)
    const px = -si, pz = co
    const ch = ctx.chunkAt(x, z)
    const wLen = 5.4 + R() * 1.8
    // Перекошенный полузатопленный киль и обломанная обшивка
    beam3D(ch.solid, [x - co * (wLen * 0.5), -0.45, z - si * (wLen * 0.5)], [x + co * (wLen * 0.5), 0.18, z + si * (wLen * 0.5)], 0.35, 0.28, '#2d2722')
    // Торчащие изогнутые шпангоуты-рёбра и обломок мачты
    for (let r = -2; r <= 2; r++) {
      const ru = r * (wLen * 0.17)
      const ry = -0.18 + (r + 2) * 0.11
      const rx = x + co * ru, rz = z + si * ru
      for (const sd of [-1, 1]) {
        const ribH = sd > 0 ? 0.55 + (r % 2) * 0.22 : 0.32
        beam3D(ch.solid, [rx, ry, rz], [rx + px * sd * 0.95, ry + ribH, rz + pz * sd * 0.95], 0.12, 0.12, '#3d352d')
      }
    }
    beam3D(ch.solid, [x, -0.05, z], [x + co * 0.6 + px * 0.4, 1.35, z + si * 0.6 + pz * 0.4], 0.16, 0.16, P.charMid)
  }
}

/** Мэорвен: прядильни ночного шёлка на деревянных рамах по дворам и у берега */
function buildMeorvenSilkFrames(ctx: CityCustomCtx, R: () => number): void {
  const placed: P2[] = []
  const maxFrames = ctx.mobile ? 5 : 10
  for (let i = 0; i < 420 && placed.length < maxFrames; i++) {
    const a = R() * Math.PI * 2
    const d = 10 + R() * Math.min(90, ctx.radius * 0.92)
    const x = ctx.center[0] + Math.cos(a) * d
    const z = ctx.center[1] + Math.sin(a) * d
    if (x < 10 || z < 10 || x > ctx.W - 10 || z > ctx.H - 10) continue
    if (ctx.gridAt(x, z) !== 0) continue
    const y = ctx.heightAt(x, z)
    if (y < 0.25) continue
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 9.5)) continue
    placed.push([x, z])

    drawSilkFrame(ctx, x, y, z, R() * Math.PI, 3.2 + R() * 1.1, 2.35)
    ctx.blockProp(x, z, 1.7)
  }
}

export function buildCountryFeatures(ctx: CityCustomCtx): void {
  const slug = slugOfSeed(ctx.seedName)
  const R = ctx.rng(ctx.hashOf(ctx.seedName) + 9137)

  // 1. Общестрановой облик: алые нити у дверей, корневые контрфорсы, обсидиановое стекло и пики
  const live = decorHousesAndCollectLive(ctx)

  // 2. Висячие мостки между домами над переулками и склонами
  buildHangingBridges(ctx, live, slug)

  // 3. Уникальные особенности 6 поселений О'Ндар Хаэль
  if (slug === 'sanalante') {
    buildSanalanteTerraces(ctx, R)
  } else if (slug === 'rinaondo') {
    buildBurnedForest(ctx, R)
    // Страховка: если в плане отсутствовали метки печей/зеркал, ставим одну стекловарню с зеркалом у края
    const hasGlass = [...ctx.marks.values()].some((nm) => /печ|стекловар|лавов/i.test(nm))
    if (!hasGlass) {
      const gx = ctx.center[0] + 14, gz = ctx.center[1] - 10
      if (ctx.gridAt(gx, gz) === 0) {
        const gy = ctx.heightAt(gx, gz)
        drawLavaFurnace(ctx, gx, gy, gz, 0.4, 0.9, true)
        drawMirrorRack(ctx, gx + 4.5, gy, gz + 2.5, 0.7)
        ctx.blockProp(gx, gz, 3.0)
      }
    }
  } else if (slug === 'salaesse') {
    buildSalaesseHarbor(ctx, R)
  } else if (slug === 'melesse') {
    buildMelesseWrecksAndBarrels(ctx, R)
  } else if (slug === 'meorven') {
    buildMeorvenSilkFrames(ctx, R)
  }
}
