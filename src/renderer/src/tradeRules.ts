import type { Good, StateEcon } from './economy'
import type { Province, WorldData } from './types'
import { relationAt } from './diplomacy'
import { ownerAt } from './provinces'
import { toParts } from './calendar'
import { MONTH } from './market'

export interface Limit {
  id: string; date: number; good: Good; qty: number; price: number; months: number
}
export interface Direct extends Limit { a: string; b: string; accepted?: number }
/** goods: закрыт только вывоз этих товаров из a в b, остальной торг идёт */
export interface Ban { a: string; b: string; from: number; to?: number; goods?: Good[] }
export interface Tariff { good: Good; side: 'in' | 'out'; rate: number; date: number }
export interface Movement {
  date: number; good: Good; qty: number; note: string
  turn?: number; order?: string; amount?: number; reserved?: number
}
export interface Commerce { orders?: Limit[]; tariffs?: Tariff[]; moves?: Movement[] }
export const spoilage: Partial<Record<Good, number>> = { grain: 15, fish: 35, cattle: 5, horses: 2, wine: 1 }
export const stockOf = (e: StateEcon, good: Good, date: number) =>
  (e.commerce?.moves ?? []).reduce((n, m) => m.date <= date && m.good === good ? n + m.qty : n, 0)
export const reserved = (e: StateEcon, good: Good, start: number, date: number) =>
  (e.commerce?.moves ?? []).reduce((n, m) => m.good === good && m.date >= start && m.date <= date ? n + (m.reserved ?? 0) : n, 0)
export const remaining = (e: StateEcon, o: Limit, date: number) => o.qty -
  (e.commerce?.moves ?? []).reduce((n, m) => m.order === o.id && m.date <= date ? n + m.qty - (m.reserved ?? 0) : n, 0)
export function tariffs(e: StateEcon, date: number): Tariff[] {
  const active = new Map<string, Tariff>()
  for (const t of e.commerce?.tariffs ?? []) {
    const key = t.side + t.good
    if (t.date <= date && t.date >= (active.get(key)?.date ?? -Infinity)) active.set(key, t)
  }
  return [...active.values()].filter(t => t.rate)
}

const pair = (a: string, b: string, r: { a: string; b: string }) =>
  (r.a === a && r.b === b) || (r.a === b && r.b === a)
export function banned(w: WorldData, a: string, b: string, date: number) {
  return w.market?.bans?.some(r => !r.goods && pair(a,b,r) && r.from <= date && (r.to == null || date < r.to)) ?? false
}
/** продавец не отпускает этот товар покупателю */
export const withheld = (w: WorldData, seller: string, buyer: string, g: Good, date: number): boolean =>
  w.market?.bans?.some(r => r.goods?.includes(g) && r.a === seller && r.b === buyer && r.from <= date && (r.to == null || date < r.to)) ?? false
// Даже короткая война или снятое впоследствии эмбарго расторгают договор навсегда.
export function broken(w: WorldData, c: Direct, date: number) {
  const during = (r: {a:string; b:string; from:number; to?:number}) =>
    pair(c.a,c.b,r) && r.from <= date && (r.to == null || r.to > c.date)
  return w.market?.bans?.some(r => (!r.goods || (r.goods.includes(c.good) && r.a === c.a)) && during(r)) ? 'эмбарго' :
    w.relations?.some(r => r.kind === 'war' && during(r)) ? 'война' : ''
}
export const expires = (c: Direct | Limit, date: number) =>
  (('accepted' in c && c.accepted != null && c.accepted <= date ? c.accepted : c.date) + c.months * MONTH)

export function route(w: WorldData, a: string, b: string, date: number) {
  const rel = relationAt(w,a,b,date)
  if (rel?.kind === 'war' || banned(w,a,b,date)) return { name: rel?.kind === 'war' ? 'Война' : 'Эмбарго', pct: 0, closed: true }
  const treaty = rel?.kind === 'alliance' || rel?.treaties.includes('passage')
  const ids = new Set<number>(), other: Province[] = [], ports: Province[][] = [[],[]]
  for (const p of w.provinces ?? []) {
    const id = ownerAt(p,date)
    if (id !== a && id !== b) continue
    if (id === a) ids.add(p.id)
    else other.push(p)
    if (p.coastal) ports[id === a ? 0 : 1].push(p)
  }
  const land = other.some(p => p.neighbors.some(n => ids.has(n)))
  const sea = !land && ports.every(list => list.length)
  const ice = sea && toParts(w.calendar,date).month === 0 && ports.some(list => list.every(p => p.y < 950))
  const name = land ? 'Сухопутная граница' : ice ? 'Море во льду, обход по суше' : sea ? 'Морской путь' : 'Караван через третьи земли'
  const pct = land ? 0 : ice ? 12 : sea ? 2 : 7
  return { name: name + (treaty ? ' · свободный проход' : ''), pct: treaty ? Math.floor(pct / 2) : pct, closed: false }
}

interface Works {
  name: string; cost: number; months: number; upkeep: number; rent: number
  output?: Partial<Record<Good,number>>; needs: string; fits: (p: Province, raw: Set<Good>) => boolean
}
export const works: Works[] = [
  { name:'рудник', cost:900, months:3, upkeep:24, rent:114, needs:'жила металла, угля, соли или селитры',
    fits:p => !!p.res && ['iron','copper','silver','coal','salt','saltpetre'].includes(p.res.good) },
  { name:'ткацкая мануфактура', cost:1200, months:3, upkeep:30, rent:130, output:{cloth:160}, needs:'шерсть в области и город, порт или столица',
    fits:(p,r) => r.has('cattle') && ['town','city','port','capital'].includes(p.settlement?.type ?? '') },
  { name:'верфь', cost:1800, months:4, upkeep:50, rent:200, needs:'побережье и лес в области',
    fits:(p,r) => !!p.coastal && r.has('wood') },
  { name:'винокурня', cost:600, months:2, upkeep:16, rent:76, output:{wine:40}, needs:'хлеб или виноград в области и равнина или холмы',
    fits:(p,r) => [1,3].includes(p.terrain) && (r.has('grain') || r.has('wine')) },
  { name:'конный завод', cost:850, months:3, upkeep:20, rent:105, output:{horses:24}, needs:'равнина, скот или кони в области',
    fits:(p,r) => p.terrain === 1 && (r.has('horses') || r.has('cattle')) },
  { name:'торговый двор', cost:500, months:1, upkeep:12, rent:52, needs:'город, порт или столица с дорогой или берегом',
    fits:p => ['town','city','port','capital'].includes(p.settlement?.type ?? '') && (!!p.coastal || Object.keys(p.links ?? {}).length > 0) }
]
export const outputOf = (b: Works, p: Province): Partial<Record<Good,number>> =>
  b.name === 'рудник' && p.res ? { [p.res.good]: 20 * p.res.rich } : b.output ?? {}

export function sites(w: WorldData, id: string, date: number, b: Works) {
  const ps = (w.provinces ?? []).filter(p => ownerAt(p,date) === id)
  const areas = new Map((w.adminRegions ?? []).map(a => [a.id,a.econ]))
  const raw = new Map<string, Set<Good>>()
  for (const p of ps) if (p.res) {
    if (!raw.has(p.areaId)) raw.set(p.areaId,new Set())
    raw.get(p.areaId)!.add(p.res.good)
  }
  return ps.filter(p => {
    const e = areas.get(p.areaId)
    if (!e || (p.pop ?? 0) < 500 || !b.fits(p, raw.get(p.areaId) ?? new Set())) return false
    return !e.buildings.some((v,i) => v === b.name && (!e.construction?.[i] || e.construction[i].province === p.id))
  })
}

