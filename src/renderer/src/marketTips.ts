import { GOOD, GOODS, type Good } from './economy'
import { marketAt, sellable, type EconReport } from './econCalc'
import { stockOf } from './tradeRules'
import type { WorldData, WorldState } from './types'

const n = (v:number) => v.toLocaleString('ru-RU',{maximumFractionDigits:2})
export function marketTips(w:WorldData, st:WorldState, date:number, r:EconReport) {
  const tips: {good:Good; score:number; qty:number; kind:'warehouse'|'limit'|'store'; text:string; why:string}[] = []
  const prices = marketAt(w,date).price
  for (const {key:g,price:base} of GOODS) {
    const price = prices[g], name = GOOD[g].name
    const excess = sellable(w,st.id,g,date), stock = stockOf(st.base.econ!,g,date)
    const need = Math.floor(Math.max(0,(g === 'grain' ? r.food.need-r.food.produced-r.food.stock : (r.consumption[g] ?? 0)-(r.production[g] ?? 0))-stock))
    const pct = Math.round(100*(price/base-1))
    const gap = pct === 0 ? 'по обычной цене' : 'на ' + Math.abs(pct) + ' % ' + (pct > 0 ? 'дороже' : 'дешевле') + ' обычного'
    const qty = Math.min(need,Math.floor(Math.max(0,r.treasury + Math.min(0,r.net))/(price*1.04)))
    if (qty && price*1.04 < base) tips.push({good:g,qty,kind:'warehouse',score:qty*(base-price*1.04),text:name + ' · купить ' + n(qty),why:gap + ', не хватает ' + n(need) + ' мер'})
    if (stock && price*.96 > base) tips.push({good:g,qty:-stock,kind:'warehouse',score:stock*(price*.96-base),text:name + ' · со склада ' + n(stock),why:gap + ', после комиссии ' + n(Math.round(stock*price*.96)) + ' мар.'})
    if (excess) {
      const hold = price < base && !['grain','fish','cattle','horses','wine'].includes(g)
      tips.push({good:g,qty:hold ? excess : -excess,kind:hold ? 'store':'limit',score:excess*Math.max(.01,Math.abs(price-base)),
        text:name + (hold ? ' · отложить ' : ' · продать до ') + n(excess),why:gap + (hold ? ', хранится без потерь' : ', свободный излишек. Порог ' + n(Math.max(price,base)))})
    } else if (need && qty && price*1.04 >= base) tips.push({good:g,qty,kind:'limit',score:0,text:name + ' · дождаться ' + n(base),why:'Не хватает ' + n(need) + ' мер. Сейчас по ' + n(price)})
  }
  return tips.sort((a,b) => b.score-a.score).slice(0,3)
}

