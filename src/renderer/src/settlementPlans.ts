import * as THREE from 'three'
import { areaOf, centerOf, ringOf, STYLES, type CityPlan, type PlanLine } from './city3d'
import { SETTLEMENT_SCALE, SPRITE_LOGICAL, type SettlementType, type Sprite } from './settlements3d'
import { planAt } from './growth'

/**
 * Миниатюры поселений на карте мира. У кого есть план — по плану (те же дома и стены, что в 3D-виде); у кого нет —
 * по раскладке, собранной здесь же: дома вдоль дорог, площадь, храм или донжон, стена у городов. Всё в одном стиле:
 * приглушённые цвета, низкие дома, тонкие стены. Под поселением — мягкая поляна в цвет местности (в лесу — прогалина,
 * в горах — камень), края растворяются в подложке: деревня садится в рельеф, а не лежит на нём наклейкой.
 */
const SIZE = 256
const VIEW = 11
let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene
let camera: THREE.OrthographicCamera
let anchor = { x: 0.5, y: 0.62 }
let mat: THREE.MeshLambertMaterial
let rockMat: THREE.MeshLambertMaterial | undefined

function setup(): void {
  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(SIZE, SIZE)
  renderer.setPixelRatio(1)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  scene = new THREE.Scene()
  camera = new THREE.OrthographicCamera(-VIEW, VIEW, VIEW, -VIEW, 0.1, 100)
  camera.position.set(0, 32, 8)
  camera.lookAt(0, 0, 0)
  scene.add(new THREE.HemisphereLight(0xf2ead8, 0x4a4434, 1.3))
  // свет с северо-запада, как тени гор на подложке
  const sun = new THREE.DirectionalLight(0xfff0d8, 1.55)
  sun.position.set(-10, 18, -4)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 })
  sun.shadow.radius = 3
  scene.add(sun)
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.24 }))
  plane.rotation.x = -Math.PI / 2
  plane.receiveShadow = true
  scene.add(plane)
  mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  camera.updateMatrixWorld()
  camera.updateProjectionMatrix()
  const p = new THREE.Vector3(0, 0, 0).project(camera)
  anchor = { x: (p.x + 1) / 2, y: (1 - p.y) / 2 }
}

/** Насколько крупно поселение в своём значке: деревня — горстка домов, столица — во весь круг */
const FILL: Record<SettlementType, number> = { village: 5.4, fishing: 5.2, temple: 5.2, ruins: 4.8, tower: 3.8, castle: 5.4, town: 6.8, port: 7.0, city: 7.4, capital: 8.6, grandport: 8.6 }

// облик по культуре провинции — для поселений без плана
const CULTURE: Record<string, { style: string; plaster?: string[]; roof?: string[] }> = {
  imperial: { style: 'empire' },
  church: { style: 'church' },
  romance: { style: 'south' },
  kaltrans: { style: 'kalt' },
  dark: { style: 'styria' },
  nordic: { style: 'norse' },
  dwarven: { style: 'argus', plaster: ['#8e8a83', '#7d7972', '#96928a'], roof: ['#4b4b52', '#55555c'] },
  elven: { style: 'church', plaster: ['#d8e6c8', '#cfdcc0', '#e2ecd4'], roof: ['#3f7a4a', '#4a8655', '#356a40'] },
  eluin: { style: 'church', plaster: ['#ece8dc', '#e2ddd0'], roof: ['#3f8088', '#4a8a90'] },
  eleon: { style: 'church', plaster: ['#ddd6c4', '#d2cab6'], roof: ['#2f5f7a', '#3a6a84'] },
  yut: { style: 'church', plaster: ['#e8dcc4', '#ddd0b6'], roof: ['#3a3a46', '#44444f'] },
  desert: { style: 'south', plaster: ['#d6b37c', '#cfaa70', '#dcbc88'], roof: ['#c9a36a', '#bf9a60'] },
  zlatay: { style: 'south', plaster: ['#eadaa6', '#e2d098'], roof: ['#c9a12e', '#b8922a'] },
  orcish: { style: 'kalt', plaster: ['#8a6a4a', '#7a5c3e'], roof: ['#5c4a30', '#6a563a'] },
  cin: { style: 'south', plaster: ['#e2d2b2', '#d8c6a4'], roof: ['#8f2f2f', '#7f2a2a'] }
}

/** Раскладка поселения без плана: дороги-лучи от площади, дома по обе стороны, храм или донжон, стена у городов */
function synthPlan(type: SettlementType, culture: string, seed: number): CityPlan {
  let s = (seed * 2654435761) >>> 0
  const rnd = (): number => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
  const look = CULTURE[culture] ?? CULTURE.imperial
  const count = { village: 9 + rnd() * 8, fishing: 7 + rnd() * 5, temple: 6, ruins: 7, tower: 2, castle: 6, town: 34 + rnd() * 22, port: 44 + rnd() * 22, city: 110 + rnd() * 50, capital: 210, grandport: 230 }[type]
  const spokes = type === 'village' || type === 'fishing' || type === 'ruins' ? 2 + Math.floor(rnd() * 2) : type === 'town' || type === 'port' ? 4 : 6
  const buildings: number[][] = []
  const rect = (cx: number, cz: number, w: number, d: number, a: number, special = 0): void => {
    const c = Math.cos(a), si = Math.sin(a), pts: number[] = []
    for (const [u, v] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]) pts.push(cx + u * c - v * si, cz + u * si + v * c)
    buildings.push([0, special, ...pts])
  }
  // главное здание в середине: храм у храмовых и городов, донжон у замков и башня у башен
  if (type === 'castle' || type === 'tower') rect(0, 0, type === 'tower' ? 9 : 16, type === 'tower' ? 9 : 16, rnd(), 1)
  else if (type !== 'ruins' && type !== 'fishing' && (type !== 'village' || rnd() < 0.5)) rect(0, -14, 12, 22, rnd() * 0.3, 1)
  const a0 = rnd() * Math.PI * 2
  let far = 18
  for (let n = 0, t = 16; n < count; t += 10 + rnd() * 3) {
    for (let k = 0; k < spokes && n < count; k++) {
      const a = a0 + (k / spokes) * Math.PI * 2 + Math.sin(t * 0.04 + k) * 0.25
      for (const side of [-1, 1]) {
        if (n >= count || rnd() < (type === 'village' ? 0.35 : 0.12)) continue
        const off = 8 + rnd() * 3, cx = Math.cos(a) * t - Math.sin(a) * off * side, cz = Math.sin(a) * t + Math.cos(a) * off * side
        rect(cx, cz, 6 + rnd() * 3, 8 + rnd() * 4, a + (rnd() - 0.5) * 0.2)
        far = Math.max(far, t + off)
        n++
      }
    }
    if (t > 600) break
  }
  const walls: PlanLine[] = []
  const ring = (r: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2; const q = r * (0.94 + Math.sin(i * 1.7 + seed) * 0.06); return [Math.cos(a) * q, Math.sin(a) * q] }).flat()
  if (['town', 'port', 'city', 'capital', 'grandport'].includes(type) && (type !== 'town' || rnd() < 0.6)) walls.push({ r: ring(far + 8, 18), w: 3 })
  if (type === 'castle') walls.push({ r: ring(19, 8), w: 3 })
  const style = type === 'ruins' ? 'argus' : look.style
  return {
    w: 0, h: 0, districts: [], buildings,
    scene: { s: 1, style, forest: 0, tower: 7.6, droof: [], citadel: -1, dist: [], water: [], fields: [], greens: [], squares: [], walls, roads: [], rivers: [], planks: [], roof: type === 'ruins' ? ['#77736a', '#6d6a62'] : look.roof, ...(type === 'ruins' ? { plaster: ['#8a857a', '#7d786e'] } : look.plaster ? { plaster: look.plaster } : {}) } as CityPlan['scene']
  }
}

const muted = (hex: string, toward: THREE.Color, k: number): THREE.Color => {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  c.setHSL(hsl.h, hsl.s * 0.62, hsl.l)
  return c.lerp(toward, k)
}

/** Деревья вокруг поселения по цвету поляны: сколько, доля хвойных, цвета крон */
const TREES: Record<string, { n: number; pine: number; leaf: string[] }> = {
  '#8c9a6a': { n: 1, pine: 0.15, leaf: ['#5f7a3c', '#6b8444', '#56703a'] },
  '#a3a06a': { n: 0.9, pine: 0.1, leaf: ['#667f40', '#728848', '#5c753c'] },
  '#77824a': { n: 2.3, pine: 0.45, leaf: ['#4f6c36', '#5a763c', '#486432'] },
  '#8e8a62': { n: 1.1, pine: 0.3, leaf: ['#5d753c', '#687e42'] },
  '#8a857a': { n: 0.7, pine: 0.85, leaf: ['#5a6e40'] },
  '#d6dadb': { n: 0.4, pine: 1, leaf: ['#55684c'] },
  '#cdb27c': { n: 0.25, pine: 0, leaf: ['#7f8448', '#8a8a4e'] }
}
const SNOW = new THREE.Color('#f2f4f5')
const PINE = ['#3f5a3a', '#47623f', '#38523a']

/** Собрать миниатюру: дома — призмы с шатровой крышей, стены — тонкий гребень, площади — мощёные пятна */
function build(plan: CityPlan, seed: number, fill: number, ground: THREE.Color, ruins: boolean, terrain = 1, wet?: (x: number, z: number) => boolean): THREE.Group {
  const S = plan.scene as (CityPlan['scene'] & { plaster?: string[] }) | undefined
  const st = STYLES[S?.style ?? 'empire'] ?? STYLES.empire
  const plasters = S?.plaster ?? st.plaster
  let s = seed >>> 0
  const rnd = (): number => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
  const rings = plan.buildings.map((b) => ({ r: ringOf(b, 1, 2), special: b[1] === 1, d: b[0] }))
  const pts = rings.flatMap((b) => b.r)
  const c = pts.length ? centerOf(pts) : [0, 0]
  const rad = Math.sqrt(pts.reduce((m, p) => Math.max(m, (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2), 1))
  const areas = rings.map((b) => Math.abs(areaOf(b.r))).sort((a, b) => a - b)
  const metre = Math.sqrt((areas[areas.length >> 1] || 300) / 62)
  // поселение — в круг своего типа; метры плана → единицы модели
  // одинокий дом не раздуваем на весь круг
  const u = Math.min(fill / rad, 0.075 / metre)
  // высоты чуть преувеличены, но без «картонных коробок»: в мелком городе дома не выше двух этажей
  const lift = Math.min(0.6, Math.max(0.14, u * metre * 1.6))
  const P: number[] = [], C: number[] = []
  const push = (x: number, y: number, z: number, col: THREE.Color, k = 1): void => {
    P.push(x, y, z)
    C.push(col.r * k, col.g * k, col.b * k)
  }
  const tri = (a: number[], b: number[], d: number[], col: THREE.Color, k = 1): void => { push(a[0], a[1], a[2], col, k); push(b[0], b[1], b[2], col, k); push(d[0], d[1], d[2], col, k) }
  const X = (x: number): number => (x - c[0]) * u
  const Z = (y: number): number => (y - c[1]) * u
  // высота рельефа на миниатюре (для ярусных городов вроде Химмельскранца и горных склонов)
  const pip2 = (px: number, py: number, poly: [number, number][]): boolean => {
    let inside = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j]
      if (a[1] > py !== b[1] > py && px < ((b[0] - a[0]) * (py - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside
    }
    return inside
  }
  const kz = S?.kranz
  const kzTerr = kz ? kz.terraces.map((t) => ({ h: t.h, r: ringOf(t.r, 1) as [number, number][] })) : []
  const kzPeak = kz ? (ringOf(kz.peak.poly, 1) as [number, number][]) : null
  const yScale = u * metre * 0.65
  // Горный город сидит на уступе: позади и с боков встают скалы, склон спускается к зрителю; на холмах мягкий бугор
  const rocky = terrain === 4 || terrain === 5
  const crags: [number, number, number, number][] = []
  if (rocky || terrain === 3) {
    const n = rocky ? 9 : 3
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1.04 + (0.92 * (i + 0.5)) / n) + (rnd() - 0.5) * 0.25, d = fill * (rocky ? 0.86 + (i % 2) * 0.3 + rnd() * 0.18 : 0.7)
      crags.push([Math.cos(a) * d, Math.sin(a) * d * 0.8, (rocky ? 2 + rnd() * 2 : 0.8) * (0.55 + fill / 14), fill * (rocky ? 0.17 + rnd() * 0.12 : 0.6)])
    }
  }
  const rise = (x: number, z: number): number => {
    if (!crags.length) return 0
    const r = Math.hypot(x, z) / (fill * 1.45), edge = Math.max(0, 1 - r * r)
    let crest = 0
    let h = (rocky ? 0.75 : 0.3) * edge * (1 - z / (fill * 2.6))
    for (const [cx, cz, ch, cr] of crags) { const q = Math.hypot(x - cx, z - cz) / cr; if (q < 1.6) { const k = 1 - q / 1.6; if (rocky) crest = Math.max(crest, ch * k * (0.86 + 0.14 * Math.cos(Math.atan2(z - cz, x - cx) * 5 + ch * 9))); else h += ch * k * Math.sqrt(k) } }
    h += crest
    const jag = rocky ? Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 - seed) * 0.09 * edge : 0
    return Math.max(0, h * Math.min(1, edge * 3) + jag)
  }
  const baseY = (px: number, py: number): number => planY(px, py) + (crags.length ? rise((px - c[0]) * u, (py - c[1]) * u) : 0)
  const planY = (px: number, py: number): number => {
    if (kz && kzTerr.length) {
      if (kzPeak && pip2(px, py, kzPeak)) return (kz.peak.h * 0.45) * yScale
      for (const t of kzTerr) if (pip2(px, py, t.r)) return (t.h * 0.45 + 6) * yScale
      return 0
    }
    if (S?.terrain?.h?.length) {
      const T = S.terrain
      const dxW = ((px - c[0]) * metre) / T.mPerWorld
      const dyW = ((py - c[1]) * metre) / T.mPerWorld
      const iu = dxW / T.stepW + (T.gridN - 1) / 2
      const iv = dyW / T.stepW + (T.gridN - 1) / 2
      const i = Math.max(0, Math.min(T.gridN - 2, Math.floor(iu)))
      const j = Math.max(0, Math.min(T.gridN - 2, Math.floor(iv)))
      const fu = Math.max(0, Math.min(1, iu - i)), fv = Math.max(0, Math.min(1, iv - j))
      const val = (T.h[j * T.gridN + i] * (1 - fu) + T.h[j * T.gridN + i + 1] * fu) * (1 - fv) + (T.h[(j + 1) * T.gridN + i] * (1 - fu) + T.h[(j + 1) * T.gridN + i + 1] * fu) * fv
      return Math.max(0, (val - T.h0 + 18) * 0.35 * yScale)
    }
    return 0
  }
  // каменные стенки ярусов на миниатюре Химмельскранца (без сплошной серой заливки — сквозь город виден рельеф карты!)
  if (kz && kzTerr.length) {
    const rockCol = muted(st.stone, ground, 0.22)
    for (let ti = kzTerr.length - 1; ti >= 0; ti--) {
      const tr = kzTerr[ti]
      const hTop = (tr.h * 0.45 + 6) * yScale
      const hBot = ti === kzTerr.length - 1 ? 0 : (kzTerr[ti + 1].h * 0.45 + 6) * yScale
      for (let i = 0; i < tr.r.length; i++) {
        const p = tr.r[i], q = tr.r[(i + 1) % tr.r.length]
        const ax = X(p[0]), az = Z(p[1]), bx = X(q[0]), bz = Z(q[1])
        tri([ax, hBot, az], [bx, hBot, bz], [bx, hTop, bz], rockCol, 0.88)
        tri([ax, hBot, az], [bx, hTop, bz], [ax, hTop, az], rockCol, 0.88)
      }
    }
  }
  // скала рисуется отдельной сеткой с прозрачным краем: врастает в горы подложки, а не лежит на них кругом
  const RP: number[] = [], RC: number[] = []
  if (crags.length) {
    const G = 44, E = Math.min(VIEW, fill * 1.5), at = (i: number): number => -E + (2 * E * i) / G
    const rockA = new THREE.Color(terrain === 5 ? '#a9adb0' : terrain === 4 ? '#81796b' : '#8b8a5e'), rockB = new THREE.Color(terrain === 5 ? '#e6eaec' : terrain === 4 ? '#aaa08c' : '#a3a06c'), col = new THREE.Color()
    const wob = (x: number, z: number): number => 0.5 + 0.28 * Math.sin(x * 1.3 + seed) * Math.cos(z * 1.7 + seed * 0.7) + 0.22 * Math.sin(x * 3.7 - z * 2.9)
    const put = (p: number[]): void => {
      const top = Math.min(1, p[1] / 2.4), e = Math.hypot(p[0], p[2] * 1.12) / E
      col.copy(rockA).lerp(rockB, Math.min(1, top + 0.35 * wob(p[0] * 2, p[2] * 2)))
      if (rocky && p[1] > (terrain === 5 ? 1.1 : 2.5)) col.lerp(SNOW, 0.7)
      RP.push(p[0], p[1], p[2])
      // виден сам камень скал; уступ под домами только намечен
      RC.push(col.r, col.g, col.b, Math.max(0, Math.min(1, (p[1] - 0.95 + wob(p[0], p[2]) * 0.4) * 1.5)) * Math.max(0, Math.min(1, (1 - e) * 4)))
    }
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const [q0, q1, q2, q3] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([m, n]) => [at(m), rise(at(m), at(n)), at(n)])
      for (const p of [q0, q3, q2, q0, q2, q1]) put(p)
    }
  }
  const pave = muted(st.pave, ground, 0.45)
  for (const f of S?.squares ?? []) {
    const r = ringOf(f, 1) as [number, number][]
    if (r.length < 3) continue
    const tris = THREE.ShapeUtils.triangulateShape(r.map(([x, z]) => new THREE.Vector2(X(x), Z(z))), [])
    for (const [i, j, k] of tris) tri([X(r[i][0]), baseY(r[i][0], r[i][1]) + 0.015, Z(r[i][1])], [X(r[k][0]), baseY(r[k][0], r[k][1]) + 0.015, Z(r[k][1])], [X(r[j][0]), baseY(r[j][0], r[j][1]) + 0.015, Z(r[j][1])], pave)
  }
  for (const b of rings) {
    const r = b.r
    if (r.length < 3) continue
    const a = Math.abs(areaOf(r)) / (metre * metre)
    const floors = b.special ? 2.6 : a > 110 ? 1.8 : a > 55 ? 1.4 : 1
    const h = (b.special ? 5 : 2.6) * floors * 0.5 * lift * (ruins ? 0.5 : 1) + 0.02
    const roofs = S?.droof?.[b.d] ?? S?.roof ?? st.roof
    const wall = muted(b.special ? st.wall : plasters[Math.floor(rnd() * plasters.length)], ground, 0.24)
    const roof = muted(b.special ? st.tower : roofs[Math.floor(rnd() * roofs.length)], ground, 0.2)
    const ctr = centerOf(r)
    const y0 = baseY(ctr[0], ctr[1])
    const top = y0 + h + (ruins ? 0 : Math.min(1.0, Math.sqrt(a) * 0.1) * lift * (st.pitch + 0.2))
    const cx = X(ctr[0]), cz = Z(ctr[1])
    for (let i = 0; i < r.length; i++) {
      const p = r[i], q = r[(i + 1) % r.length]
      const ax = X(p[0]), az = Z(p[1]), bx = X(q[0]), bz = Z(q[1])
      const shade = 0.8 + 0.2 * Math.abs(Math.sin(Math.atan2(bz - az, bx - ax)))
      tri([ax, y0, az], [bx, y0, bz], [bx, y0 + h, bz], wall, shade)
      tri([ax, y0, az], [bx, y0 + h, bz], [ax, y0 + h, az], wall, shade)
      tri([ax, y0 + h, az], [bx, y0 + h, bz], [cx, top, cz], ruins ? wall : roof, 0.95 + 0.1 * shade)
    }
  }
  // городские стены — тонкий гребень с редкими башнями
  const wallCol = muted(st.wall, ground, 0.3)
  const towers: [number, number, number][] = []
  for (const w of (S?.walls ?? []) as PlanLine[]) {
    const r = ringOf(w.r, 1)
    const wh = 1.1 * lift + 0.12, th = Math.max(0.035, Math.min(0.09, (w.w || 4) * u * 0.3))
    for (let i = 1; i < r.length; i++) {
      const p = r[i - 1], q = r[i]
      const ya = baseY(p[0], p[1]), yb = baseY(q[0], q[1])
      const ax = X(p[0]), az = Z(p[1]), bx = X(q[0]), bz = Z(q[1])
      const l = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / l) * th, nz = ((bx - ax) / l) * th
      for (const [o, k] of [[1, 0.85], [-1, 1]] as const) {
        tri([ax + nx * o, ya, az + nz * o], [bx + nx * o, yb, bz + nz * o], [bx + nx * o, yb + wh, bz + nz * o], wallCol, k)
        tri([ax + nx * o, ya, az + nz * o], [bx + nx * o, yb + wh, bz + nz * o], [ax + nx * o, ya + wh, az + nz * o], wallCol, k)
      }
      tri([ax + nx, ya + wh, az + nz], [bx - nx, yb + wh, bz - nz], [bx + nx, yb + wh, bz + nz], wallCol, 1.06)
      tri([ax + nx, ya + wh, az + nz], [ax - nx, ya + wh, az - nz], [bx - nx, yb + wh, bz - nz], wallCol, 1.06)
      if (i % 3 === 0) towers.push([ax, az, ya])
    }
  }
  // башни — восьмигранные призмы прямо в общей сетке
  for (const [x, z, y0] of towers) {
    const tr = 0.13, th = 1.7 * lift + 0.2
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2
      const A = [x + Math.cos(a0) * tr, y0, z + Math.sin(a0) * tr], B = [x + Math.cos(a1) * tr, y0, z + Math.sin(a1) * tr]
      const A2 = [A[0], y0 + th, A[2]], B2 = [B[0], y0 + th, B[2]]
      tri(A, B, B2, wallCol, 0.9)
      tri(A, B2, A2, wallCol, 0.9)
      tri(A2, B2, [x, y0 + th + 0.12, z], wallCol, 1.05)
    }
  }
  // деревья: рощицами вокруг поселения и в просветах между домами — значок врастает в лес подложки
  {
    const T = TREES['#' + ground.getHexString()] ?? TREES['#a3a06a']
    const foot = rings.filter((b) => b.r.length >= 3).map((b) => { const q = centerOf(b.r); return [X(q[0]), Z(q[1]), Math.sqrt(Math.abs(areaOf(b.r))) * u * 0.75] })
    const cr0 = Math.min(0.24, Math.max(terrain === 2 ? 0.17 : 0.12, u * 4.5))
    const n = Math.round(T.n * (terrain === 2 ? 2.2 : 1) * (6 + fill * fill * 0.9) * (ruins ? 1.6 : 1))
    const rMin = fill * (ruins ? 0.15 : fill < 5 ? 0.4 : 0.75), rMax = Math.min(fill * 1.4, 12.5)
    let px = 0, pz = 0, have = false
    for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) {
      let x: number, z: number
      if (have && rnd() < 0.62) {
        const a = rnd() * Math.PI * 2, d = cr0 * (1.6 + rnd() * 2.2)
        x = px + Math.cos(a) * d
        z = pz + Math.sin(a) * d
      } else {
        const a = rnd() * Math.PI * 2, d = rMin + (rMax - rMin) * Math.pow(rnd(), 0.8)
        x = Math.cos(a) * d
        z = Math.sin(a) * d
      }
      if (Math.abs(x) > VIEW - 0.6 || Math.abs(z) > 13.5) continue
      if (wet?.(x, z)) continue // в море деревья не растут
      const cr = cr0 * (0.75 + rnd() * 0.5)
      if (foot.some((f) => Math.hypot(f[0] - x, f[1] - z) < f[2] + cr)) continue
      px = x; pz = z; have = true; i++
      const pine = rnd() < T.pine
      const col = muted(pine ? PINE[Math.floor(rnd() * PINE.length)] : T.leaf[Math.floor(rnd() * T.leaf.length)], ground, 0.12)
      const rr = pine ? cr * 0.72 : cr, ty = baseY(x / u + c[0], z / u + c[1])
      const y0 = ty + cr * 0.25, y1 = ty + (pine ? cr * 0.5 : cr * 1.05), y2 = ty + (pine ? cr * 3.3 : cr * 2.2)
      const rot = rnd() * Math.PI
      for (let k = 0; k < 6; k++) {
        const a0 = rot + (k / 6) * Math.PI * 2, a1 = rot + ((k + 1) / 6) * Math.PI * 2
        const A = [x + Math.cos(a0) * rr, y1, z + Math.sin(a0) * rr], B = [x + Math.cos(a1) * rr, y1, z + Math.sin(a1) * rr]
        tri(A, B, [x, y2, z], col, 0.92 + 0.16 * (k % 2))
        tri(B, A, [x, y0, z], col, 0.7)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3))
  geo.computeVertexNormals()
  const mesh = new THREE.Mesh(geo, mat)
  mesh.castShadow = true
  mesh.receiveShadow = true
  const group = new THREE.Group()
  group.add(mesh)
  if (RP.length) {
    const rock = new THREE.BufferGeometry()
    rock.setAttribute('position', new THREE.Float32BufferAttribute(RP, 3))
    rock.setAttribute('color', new THREE.Float32BufferAttribute(RC, 4))
    rock.computeVertexNormals()
    const m = new THREE.Mesh(rock, (rockMat ??= new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false })))
    m.receiveShadow = true
    m.renderOrder = -1
    group.add(m)
  }
  return group
}

/** Ступени роста на карте мира: один дом → хутор → … → город целиком */
const STEPS = [0, 0.05, 0.13, 0.27, 0.46, 0.7, 0.9]
export const miniLevel = (g: number): number => { let k = -1; while (k + 1 < STEPS.length && g >= STEPS[k + 1]) k++; return k }
const SHARE = [0, 0.09, 0.2, 0.36, 0.58, 0.8, 1]

interface Job { terrain?: number; key: string; plan: CityPlan; seed: number; fill: number; ground: string; ruins: boolean; wet?: (x: number, z: number) => boolean }
export interface MiniSource {
  /** вода ли в стольких единицах карты от поселения */
  wet?: (dx: number, dy: number) => boolean
  g?: number; id?: string; plan?: string; type: SettlementType; culture: string; variant: number; terrain?: number }

// Очередь миниатюр: каждый кадр карта говорит, что ей нужно сейчас, ближнее к центру первым.
// Кто уехал с экрана, из очереди выпадает, поэтому быстрый пролёт не оставляет хвоста работы.
let wanted: { key: string; o: MiniSource }[] = []
let loader: (rel: string) => Promise<CityPlan>
let deliver: (key: string, c: HTMLCanvasElement) => void
const ready = new Map<string, Job>()
const loading = new Set<string>()
let pumping = false

export function wantMinis(list: { key: string; o: MiniSource }[], load: typeof loader, done: typeof deliver): void {
  wanted = list
  loader = load
  deliver = done
  if (!pumping && wanted.length) { pumping = true; setTimeout(pump, 0) }
}
export function dropMinis(): void {
  wanted = []
  ready.clear()
}
function jobOf(key: string, o: MiniSource, plan: CityPlan | null): Job {
  const own = !!plan?.buildings?.length
  const level = miniLevel(o.g ?? 1), share = SHARE[Math.max(0, level)]
  const full = own ? plan! : synthPlan(o.type, o.culture, o.variant % 8)
  const k = (SPRITE_LOGICAL * SETTLEMENT_SCALE[o.type]) / (2 * VIEW)
  // круг застройки растёт вместе с городом: дом на карте всегда одного размера
  return { key, terrain: o.terrain, plan: planAt(full, share, o.id ?? key, 1), seed: o.variant, fill: (FILL[o.type] ?? 4) * (level >= 6 ? 1 : 0.42 + 0.58 * Math.sqrt(share)), ground: groundOf(o.terrain), ruins: !own && o.type === 'ruins', wet: o.wet && o.plan ? (x, z) => o.wet!(x * k, z * k) : undefined }
}
function pump(): void {
  pumping = false
  const t0 = performance.now()
  // не больше 6 мс за раз: кадр карты важнее
  while (wanted.length && performance.now() - t0 < 6) {
    const i = wanted.findIndex((w) => !w.o.plan || ready.has(w.key))
    if (i < 0) break
    const [{ key, o }] = wanted.splice(i, 1)
    const job = ready.get(key) ?? jobOf(key, o, null)
    ready.delete(key)
    deliver(key, render(job).canvas)
  }
  for (const { key, o } of wanted) {
    if (loading.size >= 8) break
    if (!o.plan || ready.has(key) || loading.has(key)) continue
    loading.add(key)
    loader(o.plan).catch(() => null).then((plan) => {
      loading.delete(key)
      if (ready.size > 60) ready.delete(ready.keys().next().value!)
      ready.set(key, jobOf(key, o, plan))
      if (!pumping) { pumping = true; setTimeout(pump, 0) }
    })
  }
  if (wanted.some((w) => !w.o.plan || ready.has(w.key))) { pumping = true; setTimeout(pump, 10) }
}
function render(job: Job): Sprite {
  if (!renderer) setup()
  const gc = new THREE.Color(job.ground)
  const group = build(job.plan, job.seed, job.fill, gc, job.ruins, job.terrain, job.wet)
  scene.add(group)
  renderer!.render(scene, camera)
  scene.remove(group)
  group.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
  const cv = document.createElement('canvas')
  cv.width = SIZE
  cv.height = SIZE
  const g = cv.getContext('2d')!
  // поляна под поселением в цвет местности: в лесу и горах расчищает подложку под самими домами,
  // чтобы дома не лежали поверх верхушек деревьев, а сидели в рельефе
  const ex = anchor.x * SIZE, ey = anchor.y * SIZE, rx = SIZE * 0.5 * (job.fill / VIEW) * 0.96, ry = rx * 0.72
  g.save()
  g.translate(ex, ey)
  g.scale(1, ry / rx)
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, rx)
  const rgb = (k: number): string => `${Math.round(gc.r * 255 * k)}, ${Math.round(gc.g * 255 * k)}, ${Math.round(gc.b * 255 * k)}`
  grad.addColorStop(0, `rgba(${rgb(0.86)}, 0.56)`)
  grad.addColorStop(0.55, `rgba(${rgb(0.94)}, 0.26)`)
  grad.addColorStop(1, `rgba(${rgb(1)}, 0)`)
  g.fillStyle = grad
  g.beginPath()
  g.arc(0, 0, rx, 0, Math.PI * 2)
  g.fill()
  g.restore()
  g.save()
  g.shadowColor = 'rgba(18, 22, 16, 0.28)'
  g.shadowBlur = 4
  g.shadowOffsetX = 1
  g.shadowOffsetY = 2
  g.drawImage(renderer!.domElement, 0, 0)
  g.restore()
  return { canvas: cv, ax: anchor.x, ay: anchor.y }
}

/** Цвет поляны под поселением по местности провинции (номера — как в scripts/provinces.mjs) */
const GROUND = ['#8c9a6a', '#a3a06a', '#77824a', '#8e8a62', '#8a857a', '#d6dadb', '#cdb27c']
export const groundOf = (terrain: number | undefined): string => GROUND[terrain ?? 1] ?? GROUND[1]

export const miniKey = (o: MiniSource): string =>
  (o.plan ? `${o.plan}|${o.type}|${groundOf(o.terrain)}` : `${o.type}|${o.culture}|${o.variant % 8}|${groundOf(o.terrain)}`) + `|${miniLevel(o.g ?? 1)}`

/** Точка земли в долях картинки */
export function miniAnchor(): { x: number; y: number } {
  if (!renderer) setup()
  return anchor
}
