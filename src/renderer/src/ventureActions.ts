// Внесение больших дел казны в мир: одинаково для редактора и вердиктов ВПИ (commerceAction передаёт сюда свои проверенные дату и страну).
import { GOOD, GOODS, journalAdd, type Good, type Role, type StateEcon } from './economy'
import { marketAt, provincesOf, stateReport, treasuryAt } from './econCalc'
import { banned, route, stockOf } from './tradeRules'
import { KAYA_FEE } from './market'
import type { Knowledge } from './techTree'
import type { WorldData, WorldState } from './types'
import { CRAFTS, DEFAULT, FAME, HIRE, MONOPOLY, OFFICE, PROJECTS, guardCost, live, of, owes, projectOf, readyAt, studyGoods, type Venture, type VentureKind } from './ventures'

export const VENTURE_ACTIONS = ['fame', 'monopoly', 'customs', 'masters', 'project', 'office', 'mood', 'repay', 'seal', 'default'] as const
type Action = Record<string, unknown>
const check: (v: unknown, message: string) => asserts v = (v, message) => { if (!v) throw Error(message) }
/** доля, за которую уступают чужую долговую печать */
export const SEAL_PRICE = 0.9

/** провинции, где можно начать стройку или прославить край */
export function ventureSites(w: WorldData, st: WorldState, date: number, kind: 'project' | 'fame', what: string) {
  const own = provincesOf(w, st.id, date)
  if (kind === 'fame') return own.filter((p) => p.res?.good === what && (p.pop ?? 0) >= 500)
  const p = PROJECTS.find((x) => x.name === what), tech = (st.base.tech?.levels ?? {}) as Record<string, number>
  return p ? own.filter((x) => p.fits(x, tech)) : []
}

export function ventureAction(w: WorldData, st: WorldState, date: number, a: Action): string {
  const e = st.base.econ!, cash = treasuryAt(w, st, date), list = (e.ventures ??= [])
  const good = a.good as Good, other = w.states.find((x) => x.id === a.other || x.base.name === a.other)
  const add = (kind: VentureKind, v: Partial<Venture>, cost = 0, note = ''): void => {
    check(cash >= cost, `Не хватает казны: нужно ${cost} мар.`)
    list.push({ id: 'v' + crypto.randomUUID(), kind, date, ...v })
    if (cost) journalAdd(e, date, -cost, note, 'order')
  }
  const stop = (kind: VentureKind, hit: (v: Venture) => boolean): boolean => { const v = of(e, date, kind).find(hit); if (v) v.end = date; return !!v }
  // своя цена, платёж, польза и срок этой страны; нет их — действует ориентир
  const own = (min: number, max: number, key: string): number | undefined => { const v = a[key]; if (v == null) return undefined; check(typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max, `${key}: число от ${min} до ${max}`); return v }
  const cost = own(0, 1e7, 'cost'), monthly = own(0, 1e6, 'monthly'), gain = own(0, 5, 'gain'), span = own(0, 600, 'span')
  const mine = Object.fromEntries(Object.entries({ cost, monthly, gain, span }).filter(([, v]) => v != null)) as Partial<Venture>
  const isGood = (): void => check(GOODS.some((x) => x.key === good), 'Неизвестный товар')
  switch (a.type) {
    case 'fame': {
      isGood()
      const p = ventureSites(w, st, date, 'fame', good).find((x) => x.id === a.province)
      check(p, `Нужна своя провинция от 500 жителей, где добывают: ${GOOD[good].name.toLowerCase()}`)
      const now = of(e, date, 'fame')
      check(!now.some((v) => v.good === good), 'Этот товар уже прославлен: каждый один раз')
      add('fame', { good, province: p.id, ...mine }, cost ?? FAME.cost, `клеймо и мастера: ${GOOD[good].name}, ${p.name}`)
      return `Слава края · ${GOOD[good].name} · ${p.name} · прибавка через ${span ?? FAME.months} мес.`
    }
    case 'monopoly': {
      isGood(); check(typeof a.closed === 'boolean', 'Укажите closed: true (ввести) или false (снять)')
      if (!a.closed) { check(stop('monopoly', (v) => v.good === good), 'Такой монополии нет'); return `Монополия снята · ${GOOD[good].name}` }
      const now = of(e, date, 'monopoly')
      check(!now.some((v) => v.good === good), 'На этот товар монополия уже есть')
      add('monopoly', { good, ...mine }); return `Монополия казны · ${GOOD[good].name}`
    }
    case 'customs': {
      check(typeof a.closed === 'boolean', 'Укажите closed: true (поставить стражу) или false (распустить)')
      if (!a.closed) { check(stop('customs', () => true), 'Таможенной стражи нет'); return 'Таможенная стража распущена' }
      check(!of(e, date, 'customs').length, 'Таможенная стража уже стоит')
      add('customs', { ...mine }); return `Таможенная стража · ${monthly ?? guardCost(stateReport(w, st, date)!.areas)} мар. в месяц`
    }
    case 'masters': {
      const c = CRAFTS.find((x) => x.name === a.what), months = a.months as number
      check(c, 'Мастера: ' + CRAFTS.map((x) => x.name).join(', '))
      check(Number.isInteger(months) && months >= 1 && months <= 600, 'Укажите срок найма в месяцах')
      check(other?.base.econ && other.id !== st.id && stateReport(w, other, date), 'Укажите страну, откуда зовут мастеров')
      check(!route(w, st.id, other.id, date).closed, 'Война или эмбарго: мастера не приедут')
      const lv = (s: WorldState): number => ((s.base.tech?.levels ?? {}) as Record<string, number>)[c.line] ?? 0
      check(lv(other) > lv(st), `В стране ${other.base.name} мастера не лучше ваших`)
      check(!of(e, date, 'masters').some((v) => v.what === c.name), 'Такие мастера уже наняты')
      const pact = a.pact === true
      add('masters', { what: c.name, other: other.id, months, pact, end: date + months * 100, ...mine }, cost ?? HIRE.fee, `подъёмные: ${c.name}, ${other.base.name}`)
      if (pact) journalAdd(other.base.econ!, date, Math.round((cost ?? HIRE.fee) / 2), `отпустили мастеров: ${c.name}, ${st.base.name}`, 'other')
      return `${c.name} из страны ${other.base.name} на ${months} мес. · ${pact ? 'по договору' : 'переманены, хозяева будут недовольны'}`
    }
    case 'project': {
      // образец из списка или своя стройка: любое имя, does словами, cost, span и, если нужно, income и content
      const what = String(a.what ?? '').trim(), sample = PROJECTS.find((x) => x.name === what), does = typeof a.does === 'string' && a.does.trim() ? a.does.trim() : undefined
      check(what, 'Как называется стройка?')
      if (a.closed === true) { check(stop('project', (v) => v.what === what && date < readyAt(v)), 'Такой стройки нет'); return `Стройка брошена · ${what}` }
      check(sample || (does && cost != null && span != null), `Своя стройка «${what}»: укажите does (что даёт), cost и span. Образцы: ` + PROJECTS.map((x) => x.name).join(', '))
      const at = provincesOf(w, st.id, date).find((x) => x.id === a.province)
      check(at, 'Стройке нужна своя провинция'); check(!sample || does || ventureSites(w, st, date, 'project', what).some((x) => x.id === at.id), 'Не подходит место. Нужно: ' + sample?.needs)
      check(!of(e, date, 'project').some((v) => v.what === what && v.province === at.id), 'Такая стройка здесь уже есть')
      const income = own(-1e6, 1e6, 'income'), content = a.content as Venture['content']
      if (content != null) check(typeof content === 'object' && Object.entries(content).every(([k, v]) => k in e.estates && typeof v === 'number' && Math.abs(v) <= 50), 'content: сословие страны и число до 50')
      const v: Partial<Venture> = { what, province: at.id, ...mine, ...(does && { does }), ...(income && { income }), ...(content && { content }) }
      const p = projectOf(v as Venture)!, first = p.months ? Math.round(p.cost / p.months) : p.cost
      check(cash >= first, `Не хватает казны на первый взнос: ${first} мар.`)
      add('project', v, p.months ? 0 : p.cost, `стройка: ${what}, ${at.name}`); return `Великая стройка · ${what} · ${at.name} · ${p.cost} мар. за ${p.months} мес.`
    }
    case 'office': {
      check(other && other.id !== st.id, 'Укажите страну, где открыть контору')
      if (a.closed === true) { check(stop('office', (v) => v.other === other.id), 'Конторы там нет'); return `Контора закрыта · ${other.base.name}` }
      check(!route(w, st.id, other.id, date).closed, 'Война или эмбарго')
      const now = of(e, date, 'office')
      check(!now.some((v) => v.other === other.id), 'Контора в этой стране уже есть')
      check(stateReport(w, st, date)!.trade.some((x) => x.id === other.id), 'С этой страной почти нет торговли: контора разорится')
      add('office', { other: other.id, ...mine }, cost ?? OFFICE.cost, `контора: ${other.base.name}`); return `Торговая контора · ${other.base.name}`
    }
    case 'mood': { // отклик сословия на событие или поступок правителя; без role — всех сразу
      const role = a.role as Role | undefined, delta = own(-50, 50, 'delta'), text = String(a.text ?? '').trim()
      check(role == null || role in e.estates, 'role: ' + Object.keys(e.estates).join(', ')); check(delta, 'delta: насколько изменилось довольство, от -50 до 50'); check(span, 'span: на сколько месяцев'); check(text, 'text: из-за чего')
      add('mood', { role, delta, what: text, end: date + span * 100 }); return `${role ? e.estates[role] : 'Все сословия'}: довольство ${delta > 0 ? '+' : ''}${delta} на ${span} мес. · ${text}`
    }
    case 'repay': {
      const d = e.debts.find((x) => x.to === a.to && owes(x, date)), sum = (a.sum as number) ?? d?.sum
      check(d, 'Нет такого долга'); check(Number.isInteger(sum) && sum > 0 && sum <= d.sum, `Сумма от 1 до ${d.sum}`); check(cash >= sum, 'Не хватает казны')
      if (sum === d.sum) d.void = date; else d.sum -= sum
      journalAdd(e, date, -sum, `вернули долг: ${d.to}`, 'debt')
      const to = w.states.find((x) => x.base.name === d.to); if (to?.base.econ) journalAdd(to.base.econ, date, sum, `вернули долг: ${st.base.name}`, 'debt')
      return `Долг ${d.to} · возвращено ${sum}, ${d.void ? 'печать погашена' : 'осталось ' + d.sum}`
    }
    case 'seal': { // выкуп чужой долговой печати: должник теперь платит нам
      const debtor = other, d = debtor?.base.econ?.debts.find((x) => x.to === a.to && owes(x, date))
      check(debtor && debtor.id !== st.id && d, 'Нет такого долга'); check(d.to !== st.base.name, 'Печать и так ваша')
      const price = Math.round(d.sum * SEAL_PRICE); check(cash >= price, `Не хватает казны: печать стоит ${price} мар.`)
      journalAdd(e, date, -price, `выкуплена печать: ${debtor.base.name}`, 'debt')
      const from = w.states.find((x) => x.base.name === d.to); if (from?.base.econ) journalAdd(from.base.econ, date, price, `продана печать: ${debtor.base.name}`, 'debt')
      const was = d.to; d.void = date
      debtor.base.econ!.debts.push({ to: st.base.name, sum: d.sum, rate: d.rate, due: d.due, from: date, seal: true })
      return `Печать · ${debtor.base.name} должна вам ${d.sum} (была у: ${was}), заплачено ${price}`
    }
    default: { // отказ платить
      const hit = e.debts.filter((x) => owes(x, date) && (a.to == null || x.to === a.to))
      check(hit.length, 'Нечего списывать: долгов нет')
      for (const d of hit) d.void = date
      add('default', { end: date + DEFAULT.months * 100 })
      return `Отказ от долгов: ${hit.map((d) => `${d.to} ${d.sum}`).join(', ')} · ${DEFAULT.months} мес. никто не даёт взаймы. Кредиторы обижены: внесите relation`
    }
  }
}

/** товар для изучения знания: сперва со склада, остальное с биржи по цене дня. Возвращает доплату в марках; pay — списать */
export function studySupplies(w: WorldData, st: WorldState, date: number, n: Pick<Knowledge, 'line' | 'tier'>, pay = false): { good: Good; qty: number; stock: number; cost: number } | null {
  const need = studyGoods(n), e = st.base.econ
  if (!need || !e) return null
  const stock = Math.min(need.qty, stockOf(e, need.good, date)), buy = need.qty - stock
  const cost = Math.round(buy * marketAt(w, date).price[need.good] * (1 + KAYA_FEE))
  if (pay) {
    const kaya = w.states.find((s) => s.base.name === 'Семья Каяя')
    if (buy > 0 && kaya && kaya.id !== st.id && banned(w, st.id, kaya.id, date)) throw Error(`На складе нет ${buy} мер: ${GOOD[need.good].name.toLowerCase()}, а биржа Каяи закрыта`)
    if (stock) ((e.commerce ??= {}).moves ??= []).push({ date, good: need.good, qty: -stock, note: 'На изучение' })
  }
  return { ...need, stock, cost }
}
/** скидка на изучение знаний от университета */
export const studyDiscount = (w: WorldData, st: WorldState, date: number): number => {
  const own = new Set(provincesOf(w, st.id, date).map((p) => p.id))
  return of(st.base.econ, date, 'project').some((v) => date >= readyAt(v) && own.has(v.province!) && projectOf(v)?.study) ? 0.15 : 0
}
export type { StateEcon }
