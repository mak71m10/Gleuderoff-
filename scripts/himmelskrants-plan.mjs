// Эталонный генератор Химмельскранца (столица Высокогорного Княжества).
// Реалистичный горный город на вершине и южном склоне Химмельсхорна (НЕ круглые кольца):
// - на скальном утёсе сверху — Дворец Адлерхорнов и Солнечная галерея над обрывом;
// - по южному и западному склону каскадом спускаются изогнутые уступы-террасы (Венец, Карниз, Террасы);
// - улицы следуют изгибам склона, соединяются короткими лестничными переулками;
// - 3 подъёмника (Великий, Белый, Рудный Ворот) и вырубленные в открытом ущелье Ступени (7 ворот) ведут в Подошву.

export default function himmelskrants(c, _sea, _terrain) {
  let seed = 9761015
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const between = (a, b) => a + (b - a) * rnd()

  const ringPts = (pts) => (pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1] ? pts : [...pts, pts[0]])
  const rotRect = (cx, cy, ux, uy, L, W) => {
    const px = -uy, py = ux
    return [
      [cx - (L / 2) * ux - (W / 2) * px, cy - (L / 2) * uy - (W / 2) * py],
      [cx + (L / 2) * ux - (W / 2) * px, cy + (L / 2) * uy - (W / 2) * py],
      [cx + (L / 2) * ux + (W / 2) * px, cy + (L / 2) * uy + (W / 2) * py],
      [cx - (L / 2) * ux + (W / 2) * px, cy - (L / 2) * uy + (W / 2) * py]
    ]
  }

  // Органическая форма горного массива: вытянут с ЗСЗ на ВЮВ, смещён к южному склону,
  // с естественными выступами-отрогами и впадинами (без цирковой симметрии)
  const organicShape = (a, rx, ry, seedOff = 0) => {
    const warp =
      1 +
      0.11 * Math.sin(2 * a + 0.7 + seedOff) +
      0.08 * Math.cos(3 * a - 0.4 + seedOff * 1.3) +
      0.05 * Math.sin(5 * a + 1.9 - seedOff)
    const x = Math.cos(a) * rx * warp
    // Южная сторона (sin(a) > 0) вытянута каскадом вниз по склону, северная — прижата к скале
    const yScale = Math.sin(a) > 0 ? ry * 1.15 : ry * 0.78
    const y = Math.sin(a) * yScale * warp
    return [x, y]
  }

  const makeContour = (rx, ry, cyOff, segs, seedOff) => {
    const pts = []
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2
      const [x, y] = organicShape(a, rx, ry, seedOff)
      pts.push([x, y + cyOff])
    }
    return pts
  }

  // Ярусы смещены каскадом на юг по склону (север прижат к скале, на юге широкие террасы):
  // Пик: центр (0, -75), h = +62 м
  // Венец: центр (0, -45), h = +36 м
  // Карниз: центр (0, -10), h = +18 м
  // Террасы (внешняя стена): центр (0, +25), h = 0 м
  const peakPoly = makeContour(58, 44, -78, 24, 0.2)
  const venetsPoly = makeContour(142, 108, -44, 32, 0.5)
  const karnizPoly = makeContour(228, 174, -8, 36, 0.8)
  const WALL_SEGS = 40
  const wallPoly = makeContour(320, 244, 28, WALL_SEGS, 1.1)

  const roads = []
  const squares = []
  const houses = []
  const landmarks = []

  const segDist = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy
    const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
  }
  const polyDist = (p, poly, closed = true) => {
    let m = 1e9
    const n = closed ? poly.length : poly.length - 1
    for (let i = 0; i < n; i++) m = Math.min(m, segDist(p, poly[i], poly[(i + 1) % poly.length]))
    return m
  }
  const pip = (p, r) => {
    let c = false
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[i], b = r[j]
      if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c
    }
    return c
  }
  const sat = (a, b, pad = 1.2) => {
    for (const P of [a, b]) {
      for (let i = 0; i < P.length; i++) {
        const p = P[i], q = P[(i + 1) % P.length], nx = -(q[1] - p[1]), ny = q[0] - p[0]
        const l = Math.hypot(nx, ny) || 1, ux = nx / l, uy = ny / l
        let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9
        for (const t of a) { const v = t[0] * ux + t[1] * uy; a0 = Math.min(a0, v); a1 = Math.max(a1, v) }
        for (const t of b) { const v = t[0] * ux + t[1] * uy; b0 = Math.min(b0, v); b1 = Math.max(b1, v) }
        if (a1 + pad <= b0 || b1 + pad <= a0) return false
      }
    }
    return true
  }

  // ---- Изогнутые улицы-террасы по склону (полукольца и серпантины, а не ровные круги!) ----
  const arcRoad = (rx, ry, cyOff, a0, a1, w, segs = 28, seedOff = 0) => {
    const pts = []
    for (let i = 0; i <= segs; i++) {
      const a = a0 + ((a1 - a0) * i) / segs
      const [x, y] = organicShape(a, rx, ry, seedOff)
      // лёгкое естественное виляние улицы
      const wob = Math.sin(a * 7 + seedOff) * 3.5
      pts.push([x + Math.cos(a) * wob, y + cyOff + Math.sin(a) * wob])
    }
    roads.push({ r: pts, w })
    return pts
  }

  // Улица Венца (огибает скалу с запада, юга и востока — на севере у скалы обрыв к хребту)
  const rVenets = arcRoad(102, 78, -44, -0.35, Math.PI + 0.35, 6.0, 28, 0.5)
  // Улицы Карниза (три каскадные улицы на склоне для плотной застройки)
  const rKarniz1 = arcRoad(194, 146, -10, -0.35, Math.PI + 0.35, 5.8, 34, 0.8)
  const rKarnizIn = arcRoad(162, 122, -22, 0.05, Math.PI - 0.05, 5.0, 26, 0.7)
  const rKarnizN = arcRoad(184, 136, -18, Math.PI + 0.35, Math.PI * 2 - 0.35, 5.4, 20, 0.8)
  // Улицы Террас (широкий каскад на южном склоне + северный обход)
  const rTerr1 = arcRoad(284, 214, 26, -0.22, Math.PI + 0.22, 6.2, 40, 1.1)
  const rTerrMid = arcRoad(252, 190, 16, 0.05, Math.PI - 0.05, 5.2, 32, 1.0)
  const rTerrN = arcRoad(274, 202, 18, Math.PI + 0.22, Math.PI * 2 - 0.22, 5.4, 24, 1.1)

  // Связующие переулки-серпантины между ярусами
  const linkAngles = [0.22, 0.95, 1.65, 2.35, 2.95]
  for (const a of linkAngles) {
    const p1 = organicShape(a, 102, 78, 0.5); p1[1] -= 44
    const p2 = organicShape(a + 0.08, 186, 140, 0.8); p2[1] -= 10
    const p3 = organicShape(a - 0.06, 275, 208, 1.1); p3[1] += 26
    roads.push({ r: [p1, p2, p3], w: 5.2 })
  }
  // Северные переулки
  for (const a of [3.75, 4.7, 5.65]) {
    const p2 = organicShape(a, 182, 134, 0.8); p2[1] -= 18
    const p3 = organicShape(a, 272, 200, 1.1); p3[1] += 18
    roads.push({ r: [p2, p3], w: 4.8 })
  }

  // ---- Ступени (вырубленная в скале дорога-серпантин от ворот Террас в Подошву) ----
  // Выбираем середину южного сегмента wallPoly (индекс 10 из 40 -> угол ~1.65 рад, юг-юго-запад)
  const gateIdx = 10
  const wpA = wallPoly[gateIdx], wpB = wallPoly[(gateIdx + 1) % WALL_SEGS]
  const gatePt = [(wpA[0] + wpB[0]) / 2, (wpA[1] + wpB[1]) / 2]
  const wdx = wpB[0] - wpA[0], wdy = wpB[1] - wpA[1], wL = Math.hypot(wdx, wdy)
  const outNx = wdy / wL, outNy = -wdx / wL
  const innerGateJoin = [gatePt[0] - outNx * 36, gatePt[1] - outNy * 36]
  const outerGateClear = [gatePt[0] + outNx * 26, gatePt[1] + outNy * 26]

  // Подключаем внутренний край ворот к улице Террас
  let bestT = rTerr1[0], bestD = 1e9
  for (const p of rTerr1) { const d = Math.hypot(p[0] - innerGateJoin[0], p[1] - innerGateJoin[1]); if (d < bestD) { bestD = d; bestT = p } }
  const stairPts = [
    bestT,
    innerGateJoin,
    outerGateClear,
    [outerGateClear[0] + 24, outerGateClear[1] + 26],
    [outerGateClear[0] - 44, outerGateClear[1] + 58],
    [outerGateClear[0] + 28, outerGateClear[1] + 92],
    [outerGateClear[0] - 48, outerGateClear[1] + 126],
    [outerGateClear[0] + 22, outerGateClear[1] + 160],
    [outerGateClear[0] - 52, outerGateClear[1] + 194],
    [-40, 520]
  ]
  roads.push({ r: stairPts, w: 6.5 })

  const stairGates = []
  for (let i = 2; i <= 8; i++) {
    const p = stairPts[i]
    const prev = stairPts[i - 1], next = stairPts[Math.min(stairPts.length - 1, i + 1)]
    const a = Math.atan2(next[1] - prev[1], next[0] - prev[0])
    stairGates.push([+p[0].toFixed(1), +p[1].toFixed(1), +a.toFixed(3)])
  }

  // ---- Подошва в долине (у подножия южного склона) ----
  const podMain = [
    [110, 550],
    [-40, 520],
    [-165, 505],
    [-290, 495],
    [-410, 490]
  ]
  const podSide1 = [[-165, 505], [-185, 445]]
  const podSide2 = [[-290, 495], [-310, 555]]
  roads.push({ r: podMain, w: 6.2 }, { r: podSide1, w: 4.8 }, { r: podSide2, w: 4.8 })

  // ---- Канатные подъёмники (Вороты) ----
  const liftPos = (a) => {
    const [x, y] = organicShape(a, 304, 230, 1.1)
    return [+x.toFixed(1), +(y + 28).toFixed(1)]
  }
  const lifts = [
    { name: 'Великий Ворот', top: liftPos(2.22), bot: [-220, 445], main: true },
    { name: 'Белый Ворот', top: liftPos(3.35), bot: [-480, -60], main: false },
    { name: 'Рудный Ворот', top: liftPos(0.32), bot: [470, 170], main: false }
  ]

  // Площади
  squares.push(rotRect(-45, 22, 0.95, 0.3, 30, 22))
  squares.push(rotRect(-165, 505, 0.98, -0.15, 28, 22))

  // ---- Особые здания (разнесены >= 175 м для П8) ----
  const palacePoly = rotRect(0, -86, 1, 0, 30, 24)        // На вершине скалы
  const galleryPoly = rotRect(-115, 76, 0.88, 0.47, 28, 12) // На юго-западном уступе Карниза над пропастью
  const templePoly = rotRect(148, -22, 0.94, 0.34, 24, 15) // На восточном уступе Венца/Карниза
  const topSt = lifts[0].top
  const stAng = Math.atan2(lifts[0].bot[1] - topSt[1], lifts[0].bot[0] - topSt[0])
  const stationPoly = rotRect(topSt[0], topSt[1], Math.cos(stAng), Math.sin(stAng), 16, 12)
  const stepGatePoly = rotRect(gatePt[0] - outNx * 22 - outNy * 18, gatePt[1] - outNy * 22 + outNx * 18, outNx, outNy, 12, 10)

  const specialList = [
    { name: 'Дворец Адлерхорнов', q: palacePoly },
    { name: 'Храм на Вершине', q: templePoly },
    { name: 'Солнечная галерея', q: galleryPoly },
    { name: 'Верхняя станция Ворота', q: stationPoly },
    { name: 'Ступени', q: stepGatePoly }
  ]

  const blockList = []
  const specialZones = specialList.map((s, idx) => {
    const cx = s.q.reduce((a, p) => a + p[0], 0) / 4
    const cy = s.q.reduce((a, p) => a + p[1], 0) / 4
    const sz = idx === 0 ? 68 : idx === 1 ? 54 : 44
    return rotRect(cx, cy, 1, 0, sz, sz)
  })

  const padClear = (q, minRoad = 2.4) => {
    const cx = q.reduce((s, p) => s + p[0], 0) / q.length
    const cy = q.reduce((s, p) => s + p[1], 0) / q.length
    const pts = [[cx, cy], ...q]
    for (const p of pts) {
      for (const rd of roads) if (polyDist(p, rd.r, false) < rd.w / 2 + minRoad) return false
      if (polyDist(p, wallPoly, true) < 4.5) return false
      if (polyDist(p, venetsPoly, true) < 2.0) return false
      if (polyDist(p, karnizPoly, true) < 2.0) return false
      if (pip(p, peakPoly)) return false
      for (const sq of squares) if (pip(p, sq) || polyDist(p, sq, true) < 2.5) return false
      for (const lf of lifts) {
        if (Math.hypot(p[0] - lf.top[0], p[1] - lf.top[1]) < 14) return false
        if (Math.hypot(p[0] - lf.bot[0], p[1] - lf.bot[1]) < 14) return false
      }
    }
    for (const sz of specialZones) if (sat(q, sz, 1.2)) return false
    for (const b of blockList) if (sat(q, b, 1.0)) return false
    return true
  }

  const placeHouse = (cx, cy, ux, uy, L, W) => {
    const q = rotRect(cx, cy, ux, uy, L, W)
    if (!padClear(q)) return false
    houses.push(q)
    blockList.push(q)
    return true
  }

  // Застройка вдоль всех органических улиц плотными средневековыми рядами (плечом к плечу)
  const fillStreet = (pts, wRange, dRange, step = 10, gapChance = 0.05, secondRow = false) => {
    for (let s = 1; s < pts.length; s++) {
      const [ax, ay] = pts[s - 1], [bx, by] = pts[s]
      const L = Math.hypot(bx - ax, by - ay)
      if (L < 4) continue
      const ux = (bx - ax) / L, uy = (by - ay) / L
      for (let t = 3; t < L - 2; t += step) {
        for (const sd of [-1, 1]) {
          if (rnd() < gapChance) continue
          const w = between(wRange[0], wRange[1]), d = between(dRange[0], dRange[1])
          const off = sd * (2.9 + d / 2 + between(0.2, 1.2))
          placeHouse(ax + ux * t - uy * off, ay + uy * t + ux * off, ux, uy, w, d)
          if (secondRow && rnd() < 0.88) {
            const w2 = between(wRange[0] * 0.88, wRange[1] * 0.95), d2 = between(dRange[0] * 0.88, dRange[1] * 0.95)
            const off2 = sd * (2.9 + d + d2 / 2 + between(1.3, 3.0))
            placeHouse(ax + ux * t - uy * off2, ay + uy * t + ux * off2, ux, uy, w2, d2)
          }
        }
      }
    }
  }

  // Венец: крупные богатые усадьбы со дворами
  fillStreet(rVenets, [10.5, 15.5], [8, 11], 11.2, 0.06, true)
  // Карниз: плотные городские кварталы
  fillStreet(rKarniz1, [8, 12.2], [6.5, 9.2], 8.6, 0.03, true)
  fillStreet(rKarnizIn, [7.5, 11.2], [6, 8.5], 8.6, 0.04, true)
  fillStreet(rKarnizN, [8, 11.8], [6.2, 9], 8.8, 0.04, true)
  // Террасы: густые ремесленные ряды
  fillStreet(rTerr1, [7, 10.2], [5.8, 8.0], 7.8, 0.02, true)
  fillStreet(rTerrMid, [7, 10.0], [5.6, 7.8], 8.0, 0.02, true)
  fillStreet(rTerrN, [7, 10.0], [5.6, 7.8], 8.2, 0.03, true)
  // Переулки
  for (const r of roads.slice(7, 15)) fillStreet(r.r, [7.2, 10], [5.8, 7.8], 8.6, 0.05, true)
  // Ориентация строго по ближайшему сегменту дороги (чтобы П7 = 0)
  const nearestRoadDir = (px, py) => {
    let bestD = 1e9, bux = 1, buy = 0
    for (const rd of roads) {
      for (let i = 1; i < rd.r.length; i++) {
        const a = rd.r[i - 1], b = rd.r[i]
        const d = segDist([px, py], a, b)
        if (d < bestD) {
          bestD = d
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
          bux = (b[0] - a[0]) / L; buy = (b[1] - a[1]) / L
        }
      }
    }
    return [bux, buy]
  }
  // Плотное заполнение свободных двориков внутри террас
  for (let i = 0; i < 1400; i++) {
    const a = between(0, Math.PI * 2), r = between(62, 302)
    const [x, y] = organicShape(a, r, r * 0.76, 0.8)
    const [ux, uy] = nearestRoadDir(x, y)
    placeHouse(x, y, ux, uy, between(6.8, 10.2), between(5.5, 7.8))
  }
  // Подошва
  fillStreet(podMain, [8, 12], [6.5, 9], 8.4, 0.02, true)
  fillStreet(podSide1, [7.5, 11], [6, 8.5], 8.6, 0.03, true)
  fillStreet(podSide2, [7.5, 11], [6, 8.5], 8.6, 0.03, true)
  for (let i = 0; i < 320; i++) {
    const cx = between(-420, 105), cy = between(435, 590)
    const [ux, uy] = nearestRoadDir(cx, cy)
    placeHouse(cx, cy, ux, uy, between(7.2, 10.8), between(5.8, 8))
  }

  const buildings = [...houses, ...specialList.map((s) => s.q)]
  const nh = houses.length
  specialList.forEach((s, i) => landmarks.push({ name: s.name, b: nh + i }))

  // Кварталы
  const makeArcSector = (rx0, ry0, cy0, rx1, ry1, cy1, a0, a1) => {
    const pts = []
    for (let k = 0; k <= 6; k++) { const a = a0 + ((a1 - a0) * k) / 6; const [x, y] = organicShape(a, rx0, ry0, 0.6); pts.push([x, y + cy0]) }
    for (let k = 6; k >= 0; k--) { const a = a0 + ((a1 - a0) * k) / 6; const [x, y] = organicShape(a, rx1, ry1, 0.9); pts.push([x, y + cy1]) }
    return pts
  }
  const districts = [
    { name: 'Венец', poly: makeArcSector(58, 44, -78, 142, 108, -44, Math.PI * 0.65, Math.PI * 1.45) },
    { name: 'Храмовый подъём', poly: makeArcSector(58, 44, -78, 142, 108, -44, -0.25, Math.PI * 0.65) },
    { name: 'Солнечная галерея', poly: makeArcSector(142, 108, -44, 228, 174, -8, Math.PI * 0.42, Math.PI * 0.85) },
    { name: 'Карниз', poly: makeArcSector(142, 108, -44, 228, 174, -8, Math.PI * 0.85, Math.PI * 1.45) },
    { name: 'Рыцарский ряд', poly: makeArcSector(142, 108, -44, 228, 174, -8, Math.PI * 1.45, Math.PI * 2.25) },
    { name: 'Верхняя станция', poly: makeArcSector(228, 174, -8, 320, 244, 28, Math.PI * 0.56, Math.PI * 0.95) },
    { name: 'Двор Ключников', poly: makeArcSector(228, 174, -8, 320, 244, 28, -0.1, Math.PI * 0.42) },
    { name: 'Белый ряд', poly: makeArcSector(228, 174, -8, 320, 244, 28, Math.PI * 0.95, Math.PI * 1.38) },
    { name: 'Снежный край', poly: makeArcSector(228, 174, -8, 320, 244, 28, Math.PI * 1.38, Math.PI * 1.85) },
    { name: 'Террасы', poly: makeArcSector(228, 174, -8, 320, 244, 28, Math.PI * 1.85, Math.PI * 1.98) },
    { name: 'Подошва', fill: 'none', poly: [[-430, 440], [120, 440], [120, 590], [-430, 590]] }
  ]

  const flip = (pts) => pts.map(([x, y]) => [+x.toFixed(2), +(-y).toFixed(2)])
  const flipLine = (pts) => pts.map(([x, y]) => [+x.toFixed(2), +(-y).toFixed(2)])
  const E = 1100

  console.log(`  ${c.slug}: органический горный Химмельскранц, домов ${buildings.length}, станций Ворота ${lifts.length}, Ступени (7 ворот)`)

  return {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', id: 'values', roadWidth: 6.0, towerRadius: 7.5, wallThickness: 9, riverWidth: 0, generator: 'gleuderoff-himmelskrants' },
      { type: 'Polygon', id: 'earth', coordinates: [ringPts(flip([[-E, -E], [E, -E], [E, E], [-E, E]]))] },
      { type: 'GeometryCollection', id: 'roads', geometries: roads.map((m) => ({ type: 'LineString', width: m.w, coordinates: flipLine(m.r) })) },
      { type: 'GeometryCollection', id: 'walls', geometries: [{ type: 'Polygon', width: 9, coordinates: [ringPts(flip(wallPoly))] }] },
      { type: 'GeometryCollection', id: 'rivers', geometries: [] },
      { type: 'GeometryCollection', id: 'planks', geometries: [] },
      { type: 'GeometryCollection', id: 'bridges', geometries: [] },
      { type: 'MultiPolygon', id: 'buildings', coordinates: buildings.map((r) => [ringPts(flip(r))]) },
      { type: 'MultiPolygon', id: 'prisms', coordinates: [] },
      { type: 'MultiPolygon', id: 'squares', coordinates: squares.map((r) => [ringPts(flip(r))]) },
      { type: 'MultiPolygon', id: 'greens', coordinates: [] },
      { type: 'MultiPolygon', id: 'fields', coordinates: [] },
      { type: 'MultiPoint', id: 'trees', coordinates: [] },
      { type: 'GeometryCollection', id: 'districts', geometries: districts.map((d) => ({ type: 'Polygon', name: d.name, ru: d.name, ...(d.fill ? { fill: d.fill } : {}), coordinates: [ringPts(flip(d.poly))] })) },
      { type: 'MultiPolygon', id: 'water', coordinates: [] },
      { type: 'Feature', id: 'landmarks', items: landmarks },
      {
        type: 'Feature',
        id: 'kranz',
        peak: { cx: 0, cy: 78, r: 58, h: 62, poly: flip(peakPoly) },
        terraces: [
          { name: 'Венец', h: 36, poly: flip(venetsPoly) },
          { name: 'Карниз', h: 18, poly: flip(karnizPoly) },
          { name: 'Террасы', h: 0, poly: flip(wallPoly) }
        ],
        lifts: lifts.map((l) => ({
          name: l.name,
          main: l.main,
          top: [l.top[0], -l.top[1]],
          bot: [l.bot[0], -l.bot[1]]
        })),
        stairs: {
          pts: flipLine(stairPts),
          gates: stairGates.map(([x, y, a]) => [x, -y, -a])
        }
      }
    ]
  }
}
