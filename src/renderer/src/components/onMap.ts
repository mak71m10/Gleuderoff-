import { useStore } from '../store'
import type { Province } from '../types'

/** Закрыть карточку и показать эти земли на общей карте. «Назад» вернёт в карточку. */
export function showOnMap(land: Province[]): void {
  if (!land.length) return
  const s = useStore.getState(), main = [...land].sort((a, b) => (b.pop ?? 0) - (a.pop ?? 0))[0]
  if (s.mapId !== 'world') s.openMap('world')
  useStore.setState({ view: 'map', stateCardOpen: null, selection: { type: 'province', id: main.id }, tradeMap: null, mapFocus: land.map((p) => [p.x, p.y]) })
}
/** Торговые центры мира на карте */
export function showCenters(): void {
  const s = useStore.getState()
  if (s.mapId !== 'world') s.openMap('world')
  s.setLayer('trade', true)
  useStore.setState({ view: 'map', stateCardOpen: null, selection: null, tradeMap: null, tradeCenter: null, mapFocus: null })
}
export function showTrade(stateId: string): void {
  const s = useStore.getState()
  if (s.mapId !== 'world') s.openMap('world')
  useStore.setState({ view: 'map', stateCardOpen: null, selection: null, tradeMap: stateId, mapFocus: null })
}
