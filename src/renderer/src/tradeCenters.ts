// Торговые центры мира: страны тянут товар к ближайшему большому рынку, рынки торгуют между собой.
import type { Good } from './economy'
import type { WorldData, WorldDate } from './types'
import type { EconReport } from './econCalc'
import { resolve } from './temporal'

export interface TradeCenter {
  id: string; name: string; state: string; x: number; y: number
  /** вес среди всех центров, 0–100 */
  size: number
  /** оборот за месяц в марках: только у мастера */
  value?: number
  shares: { id: string; name: string; color: string; pct: number }[]
  goods: Good[]
  /** куда уходит товар: номер центра и толщина 1–3 */
  out: { to: number; w: number }[]
}
const GAP = 620, MAX = 13

export function tradeCenters(world: WorldData, date: WorldDate, reports: Map<string, EconReport>, price: Record<Good, number>): TradeCenter[] {
  const S = world.states.flatMap((s) => {
    const r = reports.get(s.id), cap = r && world.places.find((p) => p.id === resolve(s, date).capitalId)
    return r && cap?.mapId === 'world' ? [{ s, cap, r, turn: r.trade.reduce((a, t) => a + t.value, 0) }] : []
  }).filter((q) => q.turn > 0).sort((a, b) => b.turn - a.turn)
  const hubs: typeof S = []
  for (const q of S) if (hubs.length < MAX && hubs.every((h) => Math.hypot(h.cap.x - q.cap.x, h.cap.y - q.cap.y) > GAP)) hubs.push(q)
  // дальние земли тоже торгуют: своему краю свой рынок
  for (const q of S) if (hubs.length < MAX + 5 && hubs.every((h) => Math.hypot(h.cap.x - q.cap.x, h.cap.y - q.cap.y) > 1000)) hubs.push(q)
  if (!hubs.length) return []
  const near = new Map(S.map((q) => [q.s.id, hubs.reduce((b, h, i) => (Math.hypot(h.cap.x - q.cap.x, h.cap.y - q.cap.y) < Math.hypot(hubs[b].cap.x - q.cap.x, hubs[b].cap.y - q.cap.y) ? i : b), 0)]))
  const flow = hubs.map(() => hubs.map(() => 0)), goods = hubs.map(() => new Map<Good, number>())
  for (const q of S) for (const t of q.r.trade) for (const x of t.exports) {
    const a = near.get(q.s.id)!, b = near.get(t.id), v = x.amount * price[x.good]
    goods[a].set(x.good, (goods[a].get(x.good) ?? 0) + v)
    if (b != null && a !== b) flow[a][b] += v
  }
  const total = hubs.map((_, i) => S.filter((q) => near.get(q.s.id) === i).reduce((a, q) => a + q.turn, 0)), top = Math.max(...total), wide = Math.max(1, ...flow.flat())
  // половина сделки за хозяином, половина за тем, с кем он торгует
  const share = (i: number): TradeCenter['shares'] => {
    const m = new Map<string, number>(), add = (id: string, v: number): void => void m.set(id, (m.get(id) ?? 0) + v)
    for (const q of S) if (near.get(q.s.id) === i) for (const t of q.r.trade) { add(q.s.id, t.value / 2); add(t.id, t.value / 2) }
    const all = [...m.values()].reduce((a, b) => a + b, 0)
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, v]) => { const s = world.states.find((x) => x.id === id)!; return { id, name: s.base.name, color: s.base.color, pct: Math.round((100 * v) / all) } }).filter((x) => x.pct > 0)
  }
  return hubs.map((h, i) => ({
    id: h.cap.id, name: h.cap.base.name, state: h.s.id, x: h.cap.x, y: h.cap.y, size: Math.round((100 * total[i]) / top), value: Math.round(total[i]),
    shares: share(i),
    goods: [...goods[i]].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([g]) => g),
    // показываем только перевес: товар идёт в одну сторону
    out: flow[i].map((v, j) => ({ to: j, v: v - flow[j][i] })).filter((o) => o.v > wide * 0.03).sort((a, b) => b.v - a.v).slice(0, 2).map((o) => ({ to: o.to, w: o.v > wide * 0.4 ? 3 : o.v > wide * 0.14 ? 2 : 1 }))
  }))
}
