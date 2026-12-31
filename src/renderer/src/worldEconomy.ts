// Мировая экономика: память рынка между ходами, ответ людей на цены и обзор «что подорожало, чего не хватает, куда течёт товар, что купить и что строить».
import { GOOD, GOODS, type Good } from './economy'
import type { EconReport } from './econCalc'
import { MONTH, type MarketReport } from './market'
import { of, projectOf, readyAt } from './ventures'
import { ownerAt } from './provinces'
import { route, works } from './tradeRules'
import type { WorldData, WorldDate, WorldState } from './types'

export interface MarketPast { date: WorldDate; price: Record<Good, number>; supply: Record<Good, number>; demand: Record<Good, number>; index: number; turnover: number }
/** привычный мир на начало игры: от него считается, куда ушли цены */
export interface MarketNorm { price: Partial<Record<Good, number>>; level: Partial<Record<Good, number>>; ratio: Partial<Record<Good, number>> }

const FOODS = new Set<Good>(['grain', 'fish', 'cattle'])
/** камень, медь и серебро на 1000 жителей в месяц; оружие и селитра на 1000 солдат */
export const LAND_NEEDS: Partial<Record<Good, number>> = { stone: 0.42, copper: 0.12, silver: 0.028 }
export const ARMY_NEEDS: Partial<Record<Good, number>> = { arms: 6, saltpetre: 0.02 }
/** доля месячной траты стройки, что уходит на товар */
const BUILD: Partial<Record<Good, number>> = { wood: 0.25, stone: 0.2, tools: 0.1 }

/** сколько товара забирают сейчас стройки страны */
export function buildNeeds(world: WorldData, st: WorldState, date: WorldDate): Partial<Record<Good, number>> {
  let money = 0
  for (const v of of(st.base.econ, date, 'project')) { const p = projectOf(v); if (p?.cost && date < readyAt(v)) money += p.cost / Math.max(1, p.months) }
  for (const a of world.adminRegions ?? []) for (const [i, c] of Object.entries(a.econ?.construction ?? {})) {
    if (c.start > date || date >= c.ready || !world.provinces?.some((p) => p.id === c.province && ownerAt(p, date) === st.id)) continue
    const w = works.find((x) => x.name === a.econ!.buildings[+i]); if (w) money += w.cost / Math.max(1, w.months)
  }
  return money ? Object.fromEntries(Object.entries(BUILD).map(([g, k]) => [g, (k * money) / GOOD[g as Good].price])) : {}
}

/** три прошлых месяца учат людей: к дорогому товару ищут замену, а мастера берутся за то, что хорошо стоит. Еды это не касается */
export function adapt(world: WorldData, date: WorldDate, reports: Iterable<EconReport>): void {
  const past = (world.market?.past ?? []).filter((p) => p.date + MONTH <= date && p.date + 3 * MONTH >= date), norm = world.market?.norm
  if (!past.length || !norm) return
  const list = [...reports]
  for (const { key: g } of GOODS) {
    if (FOODS.has(g) || !norm.price[g]) continue
    const habit = past.reduce((s, p) => s + Math.log((p.price[g] || norm.price[g]!) / norm.price[g]!), 0) / 3
    if (Math.abs(habit) < 0.003) continue
    const need = Math.exp(-0.3 * habit), make = Math.exp(0.2 * habit)
    for (const r of list) { if (r.consumption[g]) r.consumption[g] = r.consumption[g]! * need; if (r.production[g]) r.production[g] = r.production[g]! * make }
  }
}

export const turnoverOf = (reports: Map<string, EconReport>): number => { let v = 0; for (const r of reports.values()) for (const t of r.trade) v += t.value; return Math.round(v / 2) }
export function snapshot(date: WorldDate, m: MarketReport, reports: Map<string, EconReport>): MarketPast {
  const pick = (k: 'price' | 'supply' | 'demand') => Object.fromEntries(m.goods.map((g) => [g.good, g[k]])) as Record<Good, number>
  return { date, price: pick('price'), supply: pick('supply'), demand: pick('demand'), index: m.index, turnover: turnoverOf(reports) }
}

const moved = (a: number, b: number): number => (b ? Math.round((100 * (a - b)) / b) : 0)
const low = (g: Good): string => GOOD[g].name.toLowerCase().replace('даки', 'Даки')
/** коротко о рынке для всех: только то, что видно по ценам */
export function marketNews(now: MarketReport, was: Partial<Record<Good, number>>): string[] {
  const ch = now.goods.map((g) => ({ g, d: moved(g.price, was[g.good] ?? g.price) })), list = (x: typeof ch): string => x.slice(0, 4).map((c) => `${low(c.g.good)} ${c.d > 0 ? '+' : ''}${c.d} %`).join(', ')
  const up = ch.filter((c) => c.d >= 3).sort((a, b) => b.d - a.d), down = ch.filter((c) => c.d <= -3).sort((a, b) => a.d - b.d), out: string[] = []
  if (up.length) out.push(`Подорожали: ${list(up)}.`)
  if (down.length) out.push(`Подешевели: ${list(down)}.`)
  if (!out.length) out.push('Цены за месяц почти не сдвинулись.')
  const tight = now.goods.filter((g) => !FOODS.has(g.good) && g.supply > 0 && g.demand > g.supply * 1.5).sort((a, b) => b.demand / b.supply - a.demand / a.supply).slice(0, 5), loose = now.goods.filter((g) => !FOODS.has(g.good) && g.demand < g.supply * 0.7).sort((a, b) => a.demand / a.supply - b.demand / b.supply).slice(0, 4)
  if (tight.length) out.push(`Не хватает всем: ${tight.map((g) => low(g.good)).join(', ')}.`)
  if (loose.length) out.push(`Лежит на складах: ${loose.map((g) => low(g.good)).join(', ')}.`)
  const c = now.centers?.slice(0, 3).map((x) => x.name); if (c?.length) out.push(`Главные торги: ${c.join(', ')}.`)
  return out
}

/** излишек (+) или нехватка (−) товара у страны за месяц */
export const netOf = (r: EconReport, g: Good): number => {
  const y = r.food.yearPct
  if (FOODS.has(g)) return y > 105 ? ((r.production[g] ?? 0) * (y - 100)) / y : g === 'grain' && y < 95 ? -(r.food.need * (100 - y)) / 100 : 0
  return (r.production[g] ?? 0) - (r.consumption[g] ?? 0)
}
const n0 = (x: number): string => Math.round(x).toLocaleString('ru-RU'), n2 = (x: number): string => String(Math.round(x * 100) / 100).replace('.', ',')

/** обзор мира для мастера и судей; next — рынок через месяц, если ничего не случится */
export function worldReview(world: WorldData, date: WorldDate, R: Map<string, EconReport>, m: MarketReport, next?: MarketReport): string {
  const past = [...(world.market?.past ?? [])].sort((a, b) => a.date - b.date).filter((p) => p.date + MONTH <= date), was = past.at(-1), name = (id: string): string => world.states.find((s) => s.id === id)?.base.name ?? id
  const turn = turnoverOf(R), out = [`## Как живёт мир`, ...marketNews(m, was?.price ?? {})]
  out.push(`Индекс цен ${m.index}${was ? ` (месяц назад ${was.index})` : ''}. Оборот торговли ${n0(turn)} мар.${was ? `, за месяц ${moved(turn, was.turnover) > 0 ? '+' : ''}${moved(turn, was.turnover)} %` : ''}. Воюют ${m.wars} стран.`)
  const rows = [...R].map(([id, r]) => ({ id, r })), poor = rows.filter((x) => x.r.net < 0).sort((a, b) => a.r.net - b.r.net), hungry = rows.filter((x) => x.r.food.yearPct < 60 && x.r.pop > 100000).sort((a, b) => a.r.food.yearPct - b.r.food.yearPct)
  out.push(`В минусе ${poor.length} из ${rows.length} казён: ${poor.slice(0, 6).map((x) => `${name(x.id)} ${n0(x.r.net)}`).join(', ') || 'никто'}.`, `Живут на чужом хлебе: ${hungry.slice(0, 7).map((x) => `${name(x.id)} (своего ${x.r.food.yearPct} %)`).join(', ') || 'никто'}.`)
  out.push('', '## Цены и нужда', '| Товар | Цена | Месяц назад | Через месяц | Нужно | Есть | Нужда за месяц | Почему |', '|---|---|---|---|---|---|---|---|')
  for (const g of m.goods) { const f = next?.price[g.good], d = was ? moved(g.demand, was.demand[g.good]) : 0; out.push(`| ${GOOD[g.good].name} | ${n2(g.price)} | ${was ? n2(was.price[g.good]) : '—'} | ${f ? n2(f) : '—'} | ${n0(g.demand)} | ${n0(g.supply)} | ${FOODS.has(g.good) ? 'по сезону' : `${d > 0 ? '+' : ''}${d} %`} | ${g.why.join(', ')} |`) }
  const flows = rows.flatMap(({ id, r }) => r.trade.flatMap((t) => t.exports.map((e) => ({ a: id, b: t.id, g: e.good as Good, v: e.amount * m.price[e.good as Good], n: e.amount })))).sort((a, b) => b.v - a.v).slice(0, 14)
  out.push('', '## Главные потоки за месяц', ...flows.map((f) => `- ${name(f.a)} → ${name(f.b)}: ${low(f.g)}, ${n0(f.n)} мер на ${n0(f.v)} мар.`))
  return out.join('\n')
}

/** что стране купить, у кого и во что это встанет; что строить, чтобы продавать */
export function buyPlan(world: WorldData, date: WorldDate, st: WorldState, R: Map<string, EconReport>, m: MarketReport): string {
  const r = R.get(st.id); if (!r) return ''
  const taken = new Map<string, number>(), got = new Map<string, number>()
  for (const [id, x] of R) for (const t of x.trade) for (const e of t.exports) { taken.set(id + e.good, (taken.get(id + e.good) ?? 0) + e.amount); got.set(t.id + e.good, (got.get(t.id + e.good) ?? 0) + e.amount) }
  const name = (id: string): string => world.states.find((s) => s.id === id)?.base.name ?? id, buy: string[] = []
  for (const { key: g } of GOODS) {
    const lack = -netOf(r, g) - (got.get(st.id + g) ?? 0); if (lack < 3) continue
    const from = [...R].filter(([id]) => id !== st.id).map(([id, x]) => ({ id, left: netOf(x, g) - (taken.get(id + g) ?? 0) })).filter((x) => x.left > 5).sort((a, b) => b.left - a.left).slice(0, 12).map((x) => ({ ...x, way: route(world, st.id, x.id, date) })).filter((x) => !x.way.closed).sort((a, b) => a.way.pct - b.way.pct || b.left - a.left).slice(0, 3)
    const sum = lack * m.price[g]
    buy.push(`- ${GOOD[g].name}: не хватает ${n0(lack)} мер в месяц, это ${n0(sum)} мар. по ${n2(m.price[g])}, ${n0((100 * sum) / Math.max(1, r.treasury))} % казны. ${from.length ? 'Есть у: ' + from.map((x) => `${name(x.id)} ${n0(x.left)} (${x.way.name.toLowerCase()})`).join(', ') : 'Свободного товара ни у кого нет: искать замену, добывать самим или отбирать'}.`)
  }
  const own = (world.provinces ?? []).filter((p) => ownerAt(p, date) === st.id), raw = new Set(own.map((p) => p.res?.good).filter(Boolean) as Good[])
  const build = works.map((w) => ({ w, n: own.filter((p) => w.fits(p, raw)).length, v: Object.entries(w.output ?? {}).reduce((s, [g, q]) => { const x = m.goods.find((z) => z.good === g)!; return s + q! * x.price * Math.min(1.5, x.supply ? x.demand / x.supply : 1.5) }, 0) })).filter((x) => x.n && x.v > 0).sort((a, b) => b.v / b.w.cost - a.v / a.w.cost).slice(0, 4)
  return [`## ${st.base.name}: что покупать`, ...(buy.length ? buy : ['Всего хватает.']), '', '## Что строить ради продажи', ...(build.length ? build.map((x) => `- ${x.w.name}: ${n0(x.w.cost)} мар., ${x.w.months} мес., подходит провинций ${x.n}. Даёт ${Object.entries(x.w.output!).map(([g, q]) => `${low(g as Good)} ${q}`).join(', ')} в месяц.`) : ['Готовых мест нет, решает замысел игрока.'])].join('\n')
}
