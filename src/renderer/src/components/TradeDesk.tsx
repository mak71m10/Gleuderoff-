import { useMemo, useState } from 'react'
import { GOOD, GOODS, type Good } from '../economy'
import { marketAt, sellable, stateReport } from '../econCalc'
import { marketTips } from '../marketTips'
import { commerceAction, type Action } from '../commerce'
import { broken, expires, outputOf, remaining, route, sites, spoilage, stockOf, tariffs, works } from '../tradeRules'
import { dealSum } from '../market'
import { formatDate } from '../calendar'
import { PLAYER, playerHome } from '../player/full'
import { useStore } from '../store'
import type { WorldState } from '../types'
import { Glyph } from './Glyph'
import './trade-desk.css'

const modes = {limit:'Заявка с ценой', trade:'Сделка сейчас', contract:'Поставка Каяи', supply:'Прямой договор', store:'Отложить излишек', warehouse:'Купить на склад или продать', tariff:'Пошлина', embargo:'Эмбарго', build:'Предприятие'}
type Mode = keyof typeof modes
const n = (v:number) => v.toLocaleString('ru-RU',{maximumFractionDigits:2})
export function TradeDesk({st,selected,select}: {st:WorldState;selected?:Good;select?:(g:Good)=>void}) {
  const w = useStore(s => s.world!), date = useStore(s => s.date), master = useStore(s => s.masterMode)
  const mutate = useStore(s => s.mutate), player = PLAYER && playerHome() === st.id
  const r = stateReport(w,st,date), e = st.base.econ
  const [local,setLocal] = useState<Good>('iron'), g = selected ?? local
  const [mode,setMode] = useState<Mode>('limit')
  const [buy,setBuy] = useState(true), [qty,setQty] = useState(500), [months,setMonths] = useState(3)
  const [limit,setLimit] = useState<number>(), [priced,setPriced] = useState<Good>(), [rate,setRate] = useState(10), [msg,setMsg] = useState('')
  const [building,setBuilding] = useState(0), [province,setProvince] = useState(0)
  const countries = useMemo(() => w.states.filter(x => x.id !== st.id && ((w.provinces ?? []).some(p => p.owners.at(-1)?.[1] === x.id))).sort((a,b) => a.base.name.localeCompare(b.base.name,'ru')),[w,st])
  const [partner,setPartner] = useState('')
  const other = countries.find(x => x.id === partner) ?? countries[0]
  const path = useMemo(() => other && route(w,st.id,other.id,date),[w,st,other,date])
  const b = works[building]
  const options = useMemo(() => mode === 'build' ? sites(w,st.id,date,b) : [],[mode,w,st,date,b])
  const p = options.find(x => x.id === province) ?? options[0]
  const ideas = useMemo(() => r && e ? marketTips(w,st,date,r) : [],[w,st,date,r,e])
  if (!r || !e || (!master && !player)) return null
  const price = marketAt(w,date).price[g], bound = priced === g ? limit ?? price : price
  const choose = (v:Good) => { (select ?? setLocal)(v); setLimit(undefined); setMsg('') }
  const who = (id:string) => w.states.find(x => x.id === id)?.base.name
  const when = (d:number) => formatDate(w.calendar,d)
  const ownBan = w.market?.bans?.some(x => !x.goods && x.a === st.id && x.b === other?.id && x.from <= date && (x.to == null || date < x.to))
  const free = sellable(w,st.id,g,date), stock = stockOf(e,g,date), signed = buy ? qty : -qty
  const direct = mode === 'supply', fixed = mode === 'limit' || direct
  const timed = fixed || mode === 'contract', bilateral = direct || mode === 'embargo'
  const goods = mode !== 'build' && mode !== 'embargo', amount = goods && mode !== 'tariff'
  const sum = direct ? Math.round(qty*bound*(1+(buy ? 1 : -1)*(path?.pct ?? 0)/100)) : dealSum(signed, fixed ? bound : price)
  const policy = tariffs(e,date)
  const action:Action = mode === 'build' ? {type:mode,building:b.name,province:p?.id} :
    mode === 'embargo' ? {type:mode,other:other?.id,closed:!ownBan} :
    mode === 'tariff' ? {type:mode,side:buy?'in':'out',rate,good:g} :
    {type:mode === 'contract' ? 'trade' : mode,good:g,qty:mode === 'store' ? qty : signed,
      ...(mode === 'contract' ? {kind:'contract'} : {}),...(timed ? {months} : {}),...(fixed ? {price:bound} : {}),...(direct ? {other:other?.id} : {})}
  const text = modes[mode] + ' · ' + (mode === 'build' ? b.name + ' · ' + p?.name :
    mode === 'embargo' ? (ownBan ? 'снять' : 'ввести') : GOOD[g].name + ' · ' +
    (mode === 'tariff' ? (buy ? 'ввоз ' : 'вывоз ') + rate + ' %' :
    (mode === 'store' ? '' : buy ? 'купить ' : 'продать ') + qty + (fixed ? (direct ? ' по ' : buy ? ' не дороже ' : ' не дешевле ') + bound : '') + (timed ? ' на ' + months + ' мес.' : ''))) + (bilateral ? ' · ' + other?.base.name : '')
  function submit(a:Action) {
    try {
      let result = ''
      mutate(draft => { result = commerceAction(draft,draft.states.find(x => x.id === st.id)!,date,a) })
      setMsg(result)
    } catch (err) { setMsg((err as Error).message) }
  }
  const error = mode === 'build' ? (!p ? 'Нет подходящего свободного места' : r.treasury < b.cost ? 'Не хватает казны' : '') :
    bilateral && !other ? 'Выберите страну' : direct && path?.closed ? path.name :
    amount && (!Number.isInteger(qty) || qty < 1 || qty > 1e8) ? 'Укажите целое число мер' :
    fixed && (!(bound >= .01 && bound <= 10000) || +bound.toFixed(2) !== bound) ? 'Укажите цену до сотых' :
    mode === 'store' && free < qty || !buy && (mode === 'trade' || mode === 'contract') && free < qty ? 'Не хватает излишка' :
    !buy && mode === 'warehouse' && stock < qty ? 'Недостаточно на складе' :
    buy && ['trade','warehouse'].includes(mode) && sum > r.treasury ? 'Не хватает казны' : ''
  return <section className="trade-desk">
    <header><b>{player ? 'Договоры и склад' : 'Ходы месяца'}</b><span>Казна <strong>{n(r.treasury)}</strong> мар.</span></header>
    {!player && <><div className="td-tips">{ideas.map(t => <button key={t.good+t.kind} onClick={() => {
      choose(t.good); setBuy(t.qty > 0); setQty(Math.abs(t.qty)); setMode(t.kind)
      setPriced(t.good); if (t.kind === 'limit') setLimit(t.qty > 0 ? GOOD[t.good].price : Math.max(GOOD[t.good].price,marketAt(w,date).price[t.good]))
    }}><Glyph name={t.good} size={19}/><span><b>{t.text}</b>{t.why}</span></button>)}</div>
    <div className="td-fields">
      <label>Действие<select value={mode} onChange={ev => {
        const next = ev.target.value as Mode
        // сразу показываем то, для чего в стране есть место
        if (next === 'build' && !sites(w,st.id,date,b).length) setBuilding(Math.max(0,works.findIndex(x => sites(w,st.id,date,x).length)))
        setMode(next); setMsg('')
      }}>{Object.entries(modes).map(([v,label]) => <option key={v} value={v}>{label}</option>)}</select></label>
      {goods && <label>Товар<select value={g} onChange={ev => choose(ev.target.value as Good)}>{GOODS.map(x => <option key={x.key} value={x.key}>{x.name}</option>)}</select></label>}
      {bilateral && <label>Вторая страна<select value={other?.id} onChange={ev => setPartner(ev.target.value)}>{countries.map(x => <option key={x.id} value={x.id}>{x.base.name}</option>)}</select></label>}
      {goods && mode !== 'store' && <label>Направление<select value={buy?'in':'out'} onChange={ev => setBuy(ev.target.value === 'in')}><option value="in">{mode === 'tariff'?'Ввоз':'Купить'}</option><option value="out">{mode === 'tariff'?'Вывоз':'Продать'}</option></select></label>}
      {amount && <label>{direct || mode === 'contract' ? 'Мер в месяц':'Количество мер'}<input type="number" min="1" value={qty || ''} onChange={ev => setQty(+ev.target.value)}/></label>}
      {fixed && <label>{direct?'Цена за меру':buy?'Не дороже':'Не дешевле'}<input type="number" min=".01" step=".01" value={bound || ''} onChange={ev => {setPriced(g);setLimit(+ev.target.value)}}/></label>}
      {timed && <label>Месяцев<select value={months} onChange={ev => setMonths(+ev.target.value)}>{Array.from({length:60},(_,i) => <option key={i}>{i+1}</option>)}</select></label>}
      {mode === 'tariff' && <label>Ставка {rate} %<input type="range" min="0" max="40" value={rate} onChange={ev => setRate(+ev.target.value)}/></label>}
      {mode === 'build' && <>
        <label>Постройка<select value={building} onChange={ev => setBuilding(+ev.target.value)}>{works.map((x,i) => <option key={i} value={i}>{x.name}</option>)}</select></label>
        <label>Провинция<select value={p?.id ?? ''} onChange={ev => setProvince(+ev.target.value)}>{options.map(x => <option key={x.id} value={x.id}>{x.name} · {n(x.pop!)} чел.</option>)}</select></label>
      </>}
    </div>
    {goods && <div className="td-stat">Каяя <b>{n(price)}</b> · норма {n(GOOD[g].price)} · излишек <b>{n(free)}</b> · склад <b>{n(stock)}</b> · порча {spoilage[g] ?? 0} %</div>}
    {bilateral && path && <div>{path.name} · {path.closed ? 'поставки закрыты' : 'доставка каждой стороне ' + path.pct + ' %'}</div>}
    <div className="td-result">
      {mode === 'build' ? <>
        <b>{n(b.cost)} мар. · стройка {b.months} мес.</b> Нужны {b.needs} и от 500 жителей.
        <div>Аренда {b.rent} − содержание {b.upkeep} = +{b.rent-b.upkeep} мар./мес. Окупится за {Math.ceil(b.cost/(b.rent-b.upkeep))} мес. работы.</div>
        {p && Object.entries(outputOf(b,p)).map(([key,v]) => <span key={key}>{GOOD[key as Good].name} +{v} мер до поправок на технику и события. </span>)}
      </> : mode === 'tariff' ? <>
        <b>С каждых 100 мар. оборота — {rate} мар.</b> Поток сократится на {rate} % до ответной пошлины.
        <div>{buy ? 'Цена с пошлиной ' + n(price*(1+rate/100)) + ' · кормильцы −' + Math.ceil(rate/10) + ' · мастера +' : 'Сбыт за границей падает · мастера −'}{Math.ceil(rate/10)}. При 0 % пошлина снята.</div>
      </> : mode === 'embargo' ? ownBan ? 'Снять запрет. Старые договоры не восстановятся.' : 'Закрыть торговлю в обе стороны. Договоры порвутся, пошлины с этих поставок исчезнут. Сосед может ответить тем же.' :
        mode === 'store' ? 'После закрытия останется ' + n(Math.floor((stock+qty)*(100-(spoilage[g] ?? 0))/100)) + ' мер с учётом порчи.' :
        <><b>{buy?'Заплатите':'Получите'} {mode === 'limit'?'при пороге ':''}{n(sum)} мар.{direct || mode === 'contract'?' в месяц':''}</b>
          <div>{n(qty)} × {n(fixed?bound:price)} {buy?'+':'−'} {direct ? (path?.pct ?? 0) + ' % за путь. Без комиссии. Нужно согласие второй стороны. Война или эмбарго расторгают договор.' : '4 % Каяе.'}</div>
          {fixed && 'При закрытии — в пределах излишка и денег. Покупки идут на склад.'}
        </>}
    </div>
    <button className="td-submit" disabled={!!error} onClick={() => submit(action)}>{mode === 'supply'?'Предложить договор':mode === 'embargo'?(ownBan?'Снять эмбарго':'Ввести эмбарго'):'Внести решение'}</button>
    <div role="status">{error || msg}</div></>}
    {(w.market?.direct ?? []).filter(c => (c.a === st.id || c.b === st.id) && c.date <= date && expires(c,date)>date).map(c => {
      const reason = broken(w,c,date), pending = c.accepted == null || c.accepted > date
      return <div key={c.id}>{who(c.a === st.id ? c.b : c.a)} · {GOOD[c.good].name} · {c.qty*(c.a === st.id ? 1 : -1)>0?'ввоз':'вывоз'} {Math.abs(c.qty)} × {c.price} · {reason ? 'разрыв · '+reason : pending ? 'ждём согласия' : 'до '+when(expires(c,date))}
      {!player && !reason && pending && c.b === st.id && <button className="td-submit" onClick={() => submit({type:'acceptSupply',id:c.id})}>Внести согласие</button>}</div>
    })}
    {(e.commerce?.orders ?? []).filter(o => o.date <= date && expires(o,date)>date && remaining(e,o,date)).map(o => <div key={o.id}>{GOOD[o.good].name} · осталось {o.qty>0?'купить':'продать'} {Math.abs(remaining(e,o,date))} по {o.price} до {when(expires(o,date))}</div>)}
    {policy.map(t => <div key={t.side+t.good}>{GOOD[t.good].name} · {t.side==='in'?'ввоз':'вывоз'} {t.rate} %</div>)}
    {(w.market?.bans ?? []).filter(x => (x.a===st.id || x.b===st.id) && x.from<=date && (x.to==null || x.to>date)).map(x => <div key={x.a+x.b}>{x.goods ? `Не отпускают: ${x.goods.map(g => GOOD[g].name.toLowerCase()).join(", ")}` : "Эмбарго"} · {who(x.a)} → {who(x.b)}</div>)}
    {(w.adminRegions ?? []).flatMap(a => Object.entries(a.econ?.construction ?? {}).map(([i,c]) => {
      const site = w.provinces?.find(x => x.id === c.province)
      return site && c.start <= date && site.owners.at(-1)?.[1] === st.id && <div key={a.id+i}>{a.econ!.buildings[+i]} · {site.name} · {date >= c.ready?'работает':'готово '+when(c.ready)}</div>
    }))}
    {!!e.commerce?.moves?.length && <details><summary>Склад и поставки</summary>
      {GOODS.map(x => stockOf(e,x.key,date)>0 && <div key={x.key}>{x.name} · {stockOf(e,x.key,date)} мер</div>)}
      {e.commerce.moves.filter(m => m.date <= date).slice(-12).reverse().map((m,i) => <div key={i}>{when(m.date)} · {GOOD[m.good].name} · {m.note} · {m.qty || -(m.reserved ?? 0)} мер {m.amount && ' · '+n(m.amount)+' мар.'}</div>)}
    </details>}
  </section>
}

