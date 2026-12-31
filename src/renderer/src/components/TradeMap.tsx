// Пути торговли на карте: от столицы к столицам тех, с кем идёт торг. По суше сплошная черта, по морю пунктир.
import { useMemo } from 'react'
import L from 'leaflet'
import { useStore } from '../store'
import { marketAt, stateReport, type TradePartner } from '../econCalc'
import { GOOD, fmtMarks } from '../economy'
import { resolve } from '../temporal'
import { PLAYER } from '../player/full'
import { showTrade } from './onMap'
import type { WorldData } from '../types'

const at = (w: WorldData, id: string, date: number): [number, number] | null => {
  const st = w.states.find((s) => s.id === id), cap = st && w.places.find((p) => p.id === resolve(st, date).capitalId)
  if (cap?.mapId === 'world') return [cap.x, cap.y]
  const land = (w.provinces ?? []).filter((p) => p.owners?.at(-1)?.[1] === id), main = land.sort((a, b) => (b.pop ?? 0) - (a.pop ?? 0))[0]
  return main ? [main.x, main.y] : null
}
const list = (l: TradePartner['exports']): string => l.map((x) => `${GOOD[x.good].name.toLowerCase()} ${Math.round(x.amount)}`).join(', ')

export function drawTrade(map: L.Map, w: WorldData, id: string, date: number): () => void {
  const st = w.states.find((s) => s.id === id), from = at(w, id, date), r = st && stateReport(w, st, date)
  if (!map.getPane('armies')) map.createPane('armies').style.zIndex = '640'
  const layer = L.layerGroup([], { pane: 'armies' }).addTo(map), all: L.LatLngExpression[] = []
  if (from && r) {
    const top = Math.max(1, ...r.trade.map((t) => t.value))
    all.push([-from[1], from[0]])
    r.trade.forEach((t, i) => {
      const to = at(w, t.id, date)
      if (!to) return
      // дуга, чтобы соседние пути не ложились друг на друга
      const dx = to[0] - from[0], dy = to[1] - from[1], bend = (i % 2 ? -1 : 1) * 0.16, mid = [(from[0] + to[0]) / 2 - dy * bend, (from[1] + to[1]) / 2 + dx * bend]
      const ll = Array.from({ length: 25 }, (_, k) => { const a = k / 24, b = 1 - a; return [-(b * b * from[1] + 2 * a * b * mid[1] + a * a * to[1]), b * b * from[0] + 2 * a * b * mid[0] + a * a * to[0]] as L.LatLngExpression })
      const weight = 2.5 + 5 * Math.sqrt(t.value / top), dashArray = t.by === 'суша' ? undefined : '10 8'
      L.polyline(ll, { pane: 'armies', color: '#120d08', weight: weight + 3, opacity: 0.5, interactive: false }).addTo(layer)
      L.polyline(ll, { pane: 'armies', color: t.color, weight, opacity: 0.95, dashArray, interactive: false }).addTo(layer)
      L.circleMarker([-to[1], to[0]], { pane: 'armies', radius: 6, color: '#120d08', weight: 2, fillColor: t.color, fillOpacity: 1, interactive: false }).addTo(layer)
      all.push([-to[1], to[0]])
    })
    L.circleMarker([-from[1], from[0]], { pane: 'armies', radius: 8, color: '#120d08', weight: 2, fillColor: '#e3c787', fillOpacity: 1, interactive: false }).addTo(layer)
    if (all.length > 1) map.fitBounds(L.latLngBounds(all), { paddingTopLeft: map.getSize().x > 760 ? [370, 60] : [30, 60], paddingBottomRight: [50, map.getSize().x > 760 ? 50 : map.getSize().y * 0.48], maxZoom: 0 })
  }
  return () => { layer.remove() }
}

export function TradeLegend({ id }: { id: string }) {
  const world = useStore((s) => s.world!), date = useStore((s) => s.date), close = (): void => useStore.setState({ tradeMap: null })
  const st = world.states.find((s) => s.id === id), r = useMemo(() => st && stateReport(world, st, date), [world, st, date])
  if (!st || !r) return null
  return (
    <aside className="trade-legend" aria-label="Пути торговли">
      <h3>Торговля: {st.base.name}</h3>
      <button type="button" className="modal-close" aria-label="Убрать пути с карты" onClick={close}>✕</button>
      {r.trade.map((t) => <div key={t.id} className="trade-leg"><i style={{ background: t.color }} /><b>{t.name}</b><span>{fmtMarks(t.value)}</span>
        <small>{t.by === 'суша' ? 'по суше' : t.by === 'море' ? 'морем' : 'через рынок Каяи'}{t.exports.length > 0 && <>. Везём: {list(t.exports)}</>}{t.imports.length > 0 && <>. Берём: {list(t.imports)}</>}</small></div>)}
      <p>Сумма за месяц. Поднять или снизить пошлину, закрыть путь или открыть новый можно постом: назови страну, товар и что меняешь.</p>
    </aside>
  )
}

const RANK = (n: number): string => (n > 66 ? 'Великий рынок' : n > 33 ? 'Крупный рынок' : 'Местный рынок')
/** Торговые центры: монета тем больше, чем богаче рынок; стрелки показывают, куда уходит товар */
export function drawCenters(map: L.Map, w: WorldData, date: number): () => void {
  const list = marketAt(w, date)?.centers ?? []
  if (!map.getPane('armies')) map.createPane('armies').style.zIndex = '640'
  const layer = L.layerGroup([], { pane: 'armies' }).addTo(map)
  list.forEach((c, i) => c.out.forEach((o) => {
    const t = list[o.to], dx = t.x - c.x, dy = t.y - c.y, bend = i < o.to ? 0.13 : -0.13, mx = (c.x + t.x) / 2 - dy * bend, my = (c.y + t.y) / 2 + dx * bend
    const pt = (a: number): [number, number] => { const b = 1 - a; return [-(b * b * c.y + 2 * a * b * my + a * a * t.y), b * b * c.x + 2 * a * b * mx + a * a * t.x] }
    const ll = Array.from({ length: 25 }, (_, k) => pt(k / 24)), weight = 1.5 + o.w * 1.6
    L.polyline(ll, { pane: 'armies', color: '#120d08', weight: weight + 3, opacity: 0.45, interactive: false }).addTo(layer)
    L.polyline(ll, { pane: 'armies', color: '#e3b95c', weight, opacity: 0.95, className: 'trade-flow', interactive: false }).addTo(layer)
    for (const a of [0.36, 0.64]) {
      const [y0, x0] = pt(a - 0.02), [y1, x1] = pt(a + 0.02), turn = (Math.atan2(-(y1 - y0), x1 - x0) * 180) / Math.PI
      L.marker(pt(a), { pane: 'armies', interactive: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<svg class="trade-arrow" viewBox="-8 -8 16 16" style="transform:rotate(${turn}deg) scale(${0.8 + o.w * 0.2})"><path d="M-5 -6L6 0L-5 6L-2 0Z"/></svg>` }) }).addTo(layer)
    }
  }))
  for (const c of list) {
    const d = 26 + Math.round(c.size * 0.22), name = document.createElement('span'), el = document.createElement('button'), coin = document.createElement('i')
    name.textContent = c.name; coin.style.cssText = `width:${d}px;height:${d}px`; el.type = 'button'; el.className = 'trade-hub'; el.title = `${RANK(c.size)}: ${c.name}`
    coin.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 4V20M6 8H18M6 8L3 14H9ZM18 8L15 14H21ZM8 20H16"/></svg>'; el.append(coin, name)
    L.marker([-c.y, c.x], { pane: 'armies', keyboard: false, zIndexOffset: c.size, icon: L.divIcon({ className: '', iconSize: [0, 0], html: el }) }).on('click', () => useStore.setState({ tradeCenter: c.id })).addTo(layer)
  }
  return () => { layer.remove() }
}
export function CenterCard() {
  const world = useStore((s) => s.world!), date = useStore((s) => s.date), id = useStore((s) => s.tradeCenter)
  const list = useMemo(() => marketAt(world, date)?.centers ?? [], [world, date]), c = list.find((x) => x.id === id), home = world.states.find((s) => s.id === c?.state)
  if (!c) return null
  const to = c.out.map((o) => list[o.to]), from = list.filter((x) => x.out.some((o) => list[o.to].id === c.id))
  return (
    <aside className="trade-legend" aria-label="Торговый центр">
      <h3>{c.name}</h3>
      <button type="button" className="modal-close" aria-label="Закрыть" onClick={() => useStore.setState({ tradeCenter: null })}>✕</button>
      <p className="trade-rank">{RANK(c.size)}{home && <>, {home.base.name}</>}{!PLAYER && c.value != null && <>. Оборот {fmtMarks(c.value)} за месяц</>}</p>
      <p>Больше всего везут: {c.goods.map((g) => GOOD[g].name.toLowerCase()).join(', ')}.</p>
      <h4>Чей здесь торг</h4>
      {c.shares.map((s) => <div key={s.id} className="trade-share"><span>{s.name}</span><i><b style={{ width: `${s.pct}%`, background: s.color }} /></i>{!PLAYER && <em>{s.pct} %</em>}</div>)}
      {to.length > 0 && <p>Отсюда товар уходит: {to.map((t) => t.name).join(', ')}.</p>}
      {from.length > 0 && <p>Сюда везут из: {from.map((t) => t.name).join(', ')}.</p>}
      {!PLAYER && <button type="button" className="btn" onClick={() => showTrade(c.state)}>Пути этой страны</button>}
    </aside>
  )
}
