import { GOOD, GOODS, journalAdd, type Good, type StateEcon } from './economy'
import { invalidateEconomy, marketAt, provincesOf, sellable, stateReport, treasuryAt, type EconReport } from './econCalc'
import { dealSum, MONTH, type MarketTrade } from './market'
import { banned, broken, expires, remaining, route, sites, spoilage, stockOf, works, type Movement } from './tradeRules'
import { VENTURE_ACTIONS, ventureAction } from './ventureActions'
import { built } from './ventures'
import type { WorldData, WorldState } from './types'

export type Action = Record<string, unknown>
const uid = () => 'm' + crypto.randomUUID()
const check = (v:unknown, message:string) => { if (!v) throw Error(message) }
const whole = (n: unknown, max = 100000000) => typeof n === 'number' && Number.isSafeInteger(n) && n > 0 && n <= max
const move = (e: StateEcon, m: Movement) => { ((e.commerce ??= {}).moves ??= []).push(m) }
const onKaya = (w:WorldData,id:string,date:number) => {
  const kaya = w.states.find(s => s.base.name === 'Семья Каяя')
  return !kaya || !banned(w,id,kaya.id,date)
}

// Одинаковые проверки для редактора и ВПИ. В мир переносим только проверенные поля.
export function commerceAction(w: WorldData, st: WorldState, date: number, a: Action): string {
  const e = st.base.econ, id = st.id
  if (!e || !stateReport(w,st,date)) throw Error('Нет хозяйства на эту дату')
  check(date >= (w.vpi?.lastTurn ?? w.calendar.present - MONTH) + MONTH,'Месяц уже проведён')
  const good = a.good as Good, qty = a.qty as number, price = a.price as number, months = a.months as number
  const other = w.states.find(x => x.id === a.other || x.base.name === a.other)
  const cash = treasuryAt(w,st,date)
  const finish = (text:string) => { invalidateEconomy(); return st.base.name + ' · ' + text }
  if ((VENTURE_ACTIONS as readonly unknown[]).includes(a.type)) return finish(ventureAction(w,st,date,a))
  if (a.type === 'build') {
    const b = works.find(v => v.name === a.building)
    if (!b) throw Error('Неизвестная постройка')
    const p = sites(w,id,date,b).find(x => x.id === a.province)
    if (!p) throw Error('Нужна своя свободная провинция от 500 жителей. Условие — ' + b.needs)
    // ориентир из списка либо своя цена и срок этой страны
    const cost = (a.cost as number) ?? b.cost, span = (a.span as number) ?? b.months
    check(whole(cost) && whole(span,600),'cost и span — целые числа больше нуля')
    check(cash >= cost,'Не хватает казны')
    const area = w.adminRegions!.find(x => x.id === p.areaId)!.econ!
    const index = area.buildings.push(b.name) - 1
    ;(area.construction ??= {})[index] = { province:p.id, start:date, ready:date + span * MONTH }
    journalAdd(e,date,-cost,b.name + ' · ' + p.name,'order')
    return finish(b.name + ' · ' + p.name + ' · ' + cost + ' мар. · ' + span + ' мес.')
  }
  if (a.type === 'acceptSupply') {
    const c = w.market?.direct?.find(x => x.id === a.id && x.b === id)
    if (!c || c.accepted != null || date < c.date || expires(c,date) <= date || broken(w,c,date)) throw Error('Нет действующего предложения этой стране')
    c.accepted = date
    return finish('Принят договор ' + c.id)
  }
  if (a.type === 'embargo' || a.type === 'supply') {
    if (!other?.base.econ || other.id === id || !stateReport(w,other,date)) throw Error('Выберите другую действующую страну')
    if (a.type === 'embargo') {
      const current = w.market?.bans?.find(x => !x.goods && x.a === id && x.b === other.id && x.from <= date && x.to == null)
      check(typeof a.closed === 'boolean' && !!current !== a.closed,'Проверьте состояние границы')
      if (current) current.to = date
      else ((w.market ??= {shocks:[]}).bans ??= []).push({a:id,b:other.id,from:date})
      return finish((current ? 'Снято эмбарго · ' : 'Эмбарго · ') + other.base.name)
    }
  }
  check(GOODS.some(x => x.key === good),'Неизвестный товар')
  if (a.type === 'tariff') {
    const rate = a.rate as number
    if ((a.side !== 'in' && a.side !== 'out') || !Number.isInteger(rate) || rate < 0 || rate > 100) throw Error('Пошлина от 0 до 100 % на ввоз или вывоз')
    ;((e.commerce ??= {}).tariffs ??= []).push({ date,good,side:a.side,rate })
    return finish(GOOD[good].name + (a.side === 'in' ? ' · ввоз ' : ' · вывоз ') + rate + ' %')
  }
  check(typeof qty === 'number' && whole(Math.abs(qty)),'Укажите целое число мер от 1 до 100 000 000')
  const label = GOOD[good].name + ' · ' + Math.abs(qty)
  if (a.type === 'limit' || a.type === 'supply') {
    check(whole(months,600) && typeof price === 'number' && price >= 0.01 && price <= 10000 && +price.toFixed(2) === price,'Срок в целых месяцах, цена 0,01–10 000 с точностью до сотой')
    const order = { id:uid(),date,good,qty,price,months }
    if (a.type === 'supply') {
      check(!route(w,id,other!.id,date).closed,'Война или эмбарго')
      ;((w.market ??= {shocks:[]}).direct ??= []).push({...order,a:id,b:other!.id})
      return finish('Ждём согласия · ' + other!.base.name + ' · ' + order.id)
    }
    check(onKaya(w,id,date),'Эмбарго Каяи')
    ;((e.commerce ??= {}).orders ??= []).push(order)
    return finish('Заявка · ' + label + ' по ' + price + ' · ' + months + ' мес.')
  }
  if (a.type === 'store') {
    check(qty > 0 && qty <= sellable(w,id,good,date),'Недостаточно свободного излишка')
    move(e,{date,good,qty,reserved:qty,note:'С производства'})
    return finish('На склад · ' + label)
  }
  check(a.type === 'trade' || a.type === 'warehouse','Неизвестное действие')
  check(onKaya(w,id,date),'Эмбарго Каяи')
  const warehouse = a.type === 'warehouse'
  const contract = !warehouse && a.kind === 'contract'
  check(a.kind == null || a.kind === 'deal' || contract,'Неверный вид сделки')
  if (contract) check(whole(months ?? 1,600),'Срок в целых месяцах')
  const quote = marketAt(w,date).price[good], sum = dealSum(qty,quote)
  check(sum > 0,'Стоимость меньше марки')
  if (qty < 0) check(-qty <= (warehouse ? stockOf(e,good,date) : sellable(w,id,good,date)),'Недостаточно товара')
  if (!contract && qty > 0) check(cash >= sum,'Не хватает казны')
  const note = (qty > 0 ? 'Покупка · ' : 'Продажа · ') + label + ' по ' + quote
  ;((w.market ??= {shocks:[]}).trades ??= []).push({id:uid(),stateId:id,good,qty,price:quote,date,
    kind:contract ? 'contract' : 'deal', ...(contract ? {months:months ?? 1} : {}), warehouse })
  if (!contract) journalAdd(e,date,qty > 0 ? -sum : sum,note,'deal')
  if (warehouse) move(e,{date,good,qty,note:'Биржа Каяи'})
  return finish(note + ' · ' + sum + ' мар.')
}

export interface Clearing { moves: Record<string,Movement[]>; trades: MarketTrade[] }
// Единая котировка на закрытие месяца. Сначала договоры, затем заявки по времени подачи.
export function clearMarket(w:WorldData, start:number, end:number, reps:Map<string,EconReport>): Clearing {
  const moves: Clearing['moves'] = {}, trades: MarketTrade[] = []
  const states = w.states.filter(s => s.base.econ && reps.has(s.id))
  const accounts = new Map(states.map(s => [s.id,s.base.econ!]))
  const cash = new Map(states.map(s => [s.id,treasuryAt(w,s,end) + Math.min(0,reps.get(s.id)!.net)]))
  const available = new Map<string,number>()
  function free(id:string,g:Good) {
    if (!available.has(id+g)) available.set(id+g,sellable(w,id,g,end))
    return available.get(id+g)!
  }
  function record(id:string,m:Omit<Movement,'date'|'turn'>) {
    ;(moves[id] ??= []).push({...m,date:end,turn:start})
    cash.set(id,cash.get(id)! + (m.amount ?? 0))
    if (m.reserved) available.set(id+m.good,free(id,m.good) - m.reserved)
  }
  // Портится только то, что уже лежало на складе до закрытия.
  for (const [id,e] of accounts) if (e.commerce?.moves?.length) {
   const own = new Set(e.ventures?.length ? provincesOf(w,id,end).map(p => p.id) : [])
   const slow = built(e,end,p => own.has(p)).some(p => p.keep)
   for (const {key:g} of GOODS) {
    const loss = Math.ceil(stockOf(e,g,end) * (spoilage[g] ?? 0) * (slow && g !== 'horses' && g !== 'wine' ? .5 : 1) / 100)
    if (loss) record(id,{good:g,qty:-loss,note:'Порча'})
   }
  }
  for (const c of w.market?.direct ?? []) {
    if (c.accepted == null || c.accepted > end || expires(c,end) <= end || broken(w,c,end) || !accounts.has(c.a) || !accounts.has(c.b)) continue
    const [buyer,seller] = c.qty > 0 ? [c.a,c.b] : [c.b,c.a]
    const path = route(w,buyer,seller,end), k = path.pct / 100
    const n = Math.min(Math.abs(c.qty),free(seller,c.good),Math.floor(cash.get(buyer)! / (c.price * (1+k))))
    if (n <= 0 || Math.round(n*c.price) < 1) continue
    const note = 'Договор · ' + n + ' × ' + c.price + ' · ' + path.name + ' · доставка ' + path.pct + ' %'
    record(buyer,{good:c.good,qty:n,amount:-Math.round(n*c.price*(1+k)),note})
    record(seller,{good:c.good,qty:0,reserved:n,amount:Math.round(n*c.price*(1-k)),note})
  }
  const queue = states.flatMap(s => (s.base.econ!.commerce?.orders ?? []).map(o => ({o,id:s.id}))).sort((a,b) => a.o.date-b.o.date)
  const bought = new Map<Good,number>()
  for (const {o,id} of queue) {
    if (o.date > end || expires(o,end) <= end || !onKaya(w,id,end)) continue
    const g = o.good, price = marketAt(w,end).price[g], left = remaining(accounts.get(id)!,o,end)
    if (!left || (left > 0 ? price > o.price : price < o.price)) continue
    let qty: number
    if (left > 0) {
      const pool = states.reduce((n,s) => n + (s.id !== id && onKaya(w,s.id,end) ? free(s.id,g) : 0),0)
      qty = Math.min(left,pool - (bought.get(g) ?? 0),Math.floor(cash.get(id)! / (price * 1.04)))
      if (qty <= 0) continue
    } else qty = -Math.min(-left,free(id,g))
    const sum = dealSum(qty,price)
    if (!sum) continue
    if (qty > 0) bought.set(g,(bought.get(g) ?? 0) + qty)
    record(id,{good:g,qty:qty > 0 ? qty : 0,reserved:qty < 0 ? -qty : 0,order:o.id,amount:qty > 0 ? -sum : sum,
      note:'Заявка · ' + Math.abs(qty) + ' × ' + price + ' · комиссия 4 %'})
    trades.push({id:o.id+'-'+start,date:end,turn:start,stateId:id,good:g,qty,price,kind:'deal',warehouse:true})
  }
  return {moves,trades}
}

