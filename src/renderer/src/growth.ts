import type { CityPlan, PlanLine } from './city3d'
import type { SettlementType } from './settlements3d'
import type { WorldData, WorldDate } from './types'

/**
 * Рост города по годам. Город заложен тремя домами и расходится от своей первой улицы; план настоящего времени
 * это конец пути, всё раннее получается из него: какие дома уже стоят, есть ли стены, площадь, пашни.
 * Счёт общий для карты мира, плана и 3D, поэтому город везде одного возраста.
 */
export const FIRST_HOUSES = 3
/** С этого начался сам древний город: ива и чертог старше первых домов */
const HEART = /^(Серебряная Ива|Мать Нэнадор|Железный чертог|Собор Скрижали Лето)$/
/** Какой частью себя древний город был в год смерти последнего дракона */
const AT_DRAGON = 0.3

const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }
const noise = (h: number, i: number): number => { let x = Math.imul(h ^ (i + 1), 2654435761); x ^= x >>> 15; x = Math.imul(x, 2246822519); return ((x ^ (x >>> 13)) >>> 0) / 4294967296 }

/** Доля домов на дату: −1 — города ещё нет, 0 — только что заложен, 1 — как в настоящем лора */
export function growthAt(founded: WorldDate | null | undefined, present: WorldDate, date: WorldDate, id: string): number {
  if (founded == null || date >= present) return founded != null && date < founded ? -1 : 1
  if (date < founded) return -1
  // древний город успел вырасти ещё при драконе и встретил первый год посёлком, а не хутором
  if (founded < 0) return date < 0 ? AT_DRAGON * Math.pow((date - founded) / -founded, 0.8) : AT_DRAGON + (1 - AT_DRAGON) * growthAt(0, present, date, id)
  const t = (date - founded) / Math.max(1, present - founded), h = hash(id)
  // одни растут ровно, другие долго остаются хутором, а потом рывком становятся городом
  const p = 1.05 + noise(h, 1) * 0.9, mid = 0.35 + noise(h, 2) * 0.35
  const s = 1 / (1 + Math.exp(-9 * (t - mid))), s0 = 1 / (1 + Math.exp(9 * mid)), s1 = 1 / (1 + Math.exp(-9 * (1 - mid)))
  return Math.min(1, 0.55 * Math.pow(t, p) + 0.45 * ((s - s0) / (s1 - s0)))
}

const cache = new WeakMap<object, Map<string, WorldDate>>()
/** Когда заложен город с этой картой; null — дата неизвестна, значит, стоит всегда */
export function foundedOf(world: WorldData, mapId: string | undefined | null): WorldDate | null {
  if (!mapId) return null
  let m = cache.get(world.maps)
  if (!m) cache.set(world.maps, (m = new Map(world.maps.filter((q) => q.founded != null).map((q) => [q.id, q.founded!]))))
  return m.get(mapId) ?? null
}
export const cityExists = (world: WorldData, mapId: string | undefined | null, date: WorldDate): boolean => {
  const f = foundedOf(world, mapId)
  return f == null || date >= f
}
export const growthOf = (world: WorldData, mapId: string, date: WorldDate): number => growthAt(foundedOf(world, mapId), world.calendar.present, date, mapId)

/** Чем было поселение, пока не выросло: замок и порт начинались с деревни */
export function typeAt(type: SettlementType, g: number): SettlementType {
  if (g >= 0.72 || type === 'ruins' || type === 'village' || type === 'fishing') return type
  if (type === 'castle' || type === 'temple' || type === 'tower') return g < 0.22 ? 'village' : type
  if (type === 'port' || type === 'grandport') return g < 0.3 ? 'fishing' : g < 0.72 && type === 'grandport' ? 'port' : type
  return g < 0.16 ? 'village' : g < 0.5 ? 'town' : type === 'capital' ? 'city' : type
}
export function stageName(g: number, houses: number): string {
  if (houses <= 6) return 'Первые дома'
  if (g < 0.2) return 'Молодое поселение'
  if (g < 0.5) return 'Растёт'
  if (g < 0.85) return 'В силе'
  return 'Почти как ныне'
}

export interface GrownPlan extends CityPlan { /** номер дома здесь → номер на плане настоящего времени */ index?: number[]; g?: number }

const mid = (r: number[], from = 0): [number, number] => { let x = 0, y = 0, n = 0; for (let i = from; i + 1 < r.length; i += 2) { x += r[i]; y += r[i + 1]; n++ } return n ? [x / n, y / n] : [0, 0] }
const area = (r: number[]): number => { let s = 0; for (let i = 2; i + 1 < r.length; i += 2) { const j = i + 3 < r.length ? i + 2 : 2; s += r[i] * r[j + 1] - r[j] * r[i + 1] } return Math.abs(s / 2) }

const orders = new WeakMap<object, { order: number[]; reach: Float32Array; core: [number, number]; ppm: number; mid: [number, number] }>()
/** В каком порядке строились дома: от первой площади вдоль улиц; храм и замок раньше соседей */
function buildOrder(plan: CityPlan, id: string) {
  const had = orders.get(plan)
  if (had) return had
  const S = plan.scene!, h = hash(id), n = plan.buildings.length
  const c = plan.buildings.map((b) => mid(b, 2))
  const xs = c.map((p) => p[0]).sort((a, b) => a - b), ys = c.map((p) => p[1]).sort((a, b) => a - b)
  const near = S.squares?.length ? mid(S.squares[0]) : ([xs[n >> 1] ?? 0, ys[n >> 1] ?? 0] as [number, number])
  // первая улица: ближняя к площади точка дороги
  let core = near, best = Infinity
  const pts: number[] = []
  for (const q of S.roads ?? []) for (let i = 0; i + 3 < q.r.length; i += 2) {
    const dx = q.r[i + 2] - q.r[i], dy = q.r[i + 3] - q.r[i + 1], m = Math.min(60, Math.ceil(Math.hypot(dx, dy) / 25))
    for (let t = 0; t <= m; t++) {
      const x = q.r[i] + (dx * t) / (m || 1), y = q.r[i + 1] + (dy * t) / (m || 1), d = Math.hypot(x - near[0], y - near[1])
      pts.push(x, y)
      if (d < best) { best = d; core = [x, y] }
    }
  }
  const sizes = plan.buildings.map(area).sort((a, b) => a - b), house = Math.sqrt(sizes[n >> 1] || 300)
  const cell = house * 6, grid = new Map<string, number[]>()
  for (let i = 0; i < pts.length; i += 2) { const k = `${Math.floor(pts[i] / cell)}:${Math.floor(pts[i + 1] / cell)}`; (grid.get(k) ?? grid.set(k, []).get(k)!).push(pts[i], pts[i + 1]) }
  const toRoad = (x: number, y: number): number => {
    let d = cell
    const gx = Math.floor(x / cell), gy = Math.floor(y / cell)
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = grid.get(`${gx + a}:${gy + b}`); if (l) for (let i = 0; i < l.length; i += 2) d = Math.min(d, Math.hypot(l[i] - x, l[i + 1] - y)) }
    return d
  }
  const key = c.map(([x, y], i) => {
    const b = plan.buildings[i], d = Math.hypot(x - core[0], y - core[1]) + toRoad(x, y) * 1.6
    // большое здание не бывает первым в деревне: сперва дома, потом храм
    return b[1] === 1 ? Math.max(d * 0.55, house * 9) : d * (0.72 + 0.56 * noise(h, i)) + (area(b) > sizes[n >> 1] * 3 ? house * 8 : area(b) > sizes[n >> 1] * 1.25 ? house * 3 : 0)
  })
  for (const l of plan.landmarks ?? []) if (HEART.test(l.name) && key[l.b] != null) key[l.b] = -1
  const order = key.map((_, i) => i).sort((a, b) => key[a] - key[b])
  const reach = new Float32Array(n)
  let far = 0
  order.forEach((i, k) => { far = Math.max(far, Math.hypot(c[i][0] - core[0], c[i][1] - core[1])); reach[k] = far })
  const all = plan.buildings.flatMap((b) => { const o: [number, number][] = []; for (let i = 2; i + 1 < b.length; i += 2) o.push([b[i], b[i + 1]]); return o })
  const ppm = S.metric && S.s > 0 ? S.s : Math.max(0.6, Math.min(Math.sqrt((sizes[n >> 1] || 300) / 62), 12))
  const middle: [number, number] = all.length ? [all.reduce((s, p) => s + p[0], 0) / all.length, all.reduce((s, p) => s + p[1], 0) / all.length] : [plan.w / 2, plan.h / 2]
  const out = { order, reach, core, ppm, mid: middle }
  orders.set(plan, out)
  return out
}

/** План на долю роста g. least — сколько домов у только что заложенного города (на карте мира один) */
export function planAt(plan: CityPlan, g: number, id: string, least = FIRST_HOUSES): GrownPlan {
  const S = plan.scene, N = plan.buildings.length
  if (!S || g >= 0.995 || N <= least) return plan
  const { order, reach, core, ppm, mid: middle } = buildOrder(plan, id)
  const n = Math.max(least, Math.min(N, Math.round(N * g)))
  if (n >= N) return plan
  const index = order.slice(0, n).sort((a, b) => a - b), now = new Map(index.map((old, i) => [old, i]))
  const R = reach[n - 1] + 12 * ppm
  const inside = (p: [number, number], k = 1): boolean => Math.hypot(p[0] - core[0], p[1] - core[1]) <= R * k
  const buildings = index.map((i) => plan.buildings[i])
  const lived = new Set(buildings.map((b) => b[0]))
  const walled = g >= 0.55, X = S as typeof S & { sites?: { b?: number }[]; gates?: unknown[]; outline?: number[] }
  // дороги: сквозной тракт есть всегда, улицы — где уже живут
  const roads: PlanLine[] = (S.roads ?? []).filter((q) => {
    let d = Infinity
    for (let i = 0; i + 1 < q.r.length; i += 2) d = Math.min(d, Math.hypot(q.r[i] - core[0], q.r[i + 1] - core[1]))
    const l = q.r.length, out = [0, l - 2].some((i) => q.r[i] < 0 || q.r[i + 1] < 0 || q.r[i] > plan.w || q.r[i + 1] > plan.h)
    return d <= R || out
  })
  const citadel = S.citadel >= 0 && g >= 0.3 ? S.walls[S.citadel] : null
  const walls = walled ? S.walls : citadel ? [citadel] : []
  const pick = (l: number[][] | undefined, share: number, k: number): number[][] => (l ?? []).filter((r, i) => inside(mid(r), k) && noise(hash(id), i + 900) < share)
  return {
    ...plan,
    buildings,
    index,
    g,
    landmarks: (plan.landmarks ?? []).filter((l) => now.has(l.b)).map((l) => ({ ...l, b: now.get(l.b)! })),
    districts: g < 0.35 ? plan.districts.map((d) => ({ ...d, name: '' })) : plan.districts,
    scene: {
      ...S,
      ...({ sites: X.sites?.filter((q) => q.b == null ? g > 0.4 : now.has(q.b)).map((q) => (q.b == null ? q : { ...q, b: now.get(q.b)! })), gates: walled ? X.gates : [], outline: walled ? X.outline : undefined } as object),
      ppm,
      middle,
      // мостовая квартала появляется вместе с жителями; пустой квартал ещё луг
      dist: S.dist.map((r, i) => (lived.has(i) && g > 0.3 ? r : [])),
      squares: g < 0.12 ? [] : pick(S.squares, 1, 1.1),
      fields: pick(S.fields, 0.25 + g * 0.75, 2.4),
      greens: pick(S.greens, 1, 1.3),
      walls,
      citadel: citadel ? walls.indexOf(citadel) : -1,
      grand: walled ? Math.round((S.grand ?? 0) * g) || undefined : 0,
      roads,
      planks: g < 0.15 ? (S.planks ?? []).slice(0, 1) : (S.planks ?? []).slice(0, Math.ceil((S.planks ?? []).length * Math.min(1, g * 1.3))),
      bridges: g < 0.25 ? (S.bridges ?? []).slice(0, 1) : S.bridges,
      // лес подступает к молодому посёлку, город его вырубает
      forest: Math.min(0.75, S.forest + (1 - g) * (S.forest > 0.05 ? 0.3 : 0.06)),
      scale: n < 60 ? 'village' : n < 220 ? 'town' : S.scale,
      ...(g < 0.28 && !S.kranz ? { roof: THATCH, droof: S.droof.map(() => null) } : {})
    }
  } as GrownPlan
}
/** Первые дома крыты соломой и дранкой, черепица приходит с достатком */
const THATCH = ['#8f7a4c', '#7f6c44', '#9b8656', '#73613d', '#86714a']
