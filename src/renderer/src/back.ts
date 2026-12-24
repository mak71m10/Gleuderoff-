// Кнопка «назад» телефона и браузера: закрывает верхнее окно или возвращает прежний раздел, а не уводит с сайта.
// Каждое открытое окно и каждый переход — «слой»; на слой приходится одна запись в истории браузера.
import { useEffect, useRef } from 'react'
import { useStore } from './store'

type Layer = { close: () => void }
const layers: Layer[] = []
let on = false // только в браузере и на телефоне: в программе для ПК кнопки «назад» нет
let depth = 0 // сколько наших записей сейчас в истории
let skip = false // шаг назад сделали мы сами — окна уже закрыты
let timer = 0

function sync(): void {
  if (!on) return
  clearTimeout(timer)
  // после отрисовки: закрытое окно и открытое вместо него уже посчитаны вместе
  timer = window.setTimeout(() => {
    if (skip) return
    while (depth < layers.length) history.pushState({ layer: ++depth }, '')
    if (depth > layers.length) { skip = true; history.go(layers.length - depth) }
  }, 0)
}

function drop(layer: Layer): void {
  const i = layers.indexOf(layer)
  if (i >= 0) layers.splice(i, 1)
}

/** Окно поверх приложения: пока open, «назад» вызывает close. */
export function useBack(open: boolean, close: () => void): void {
  const last = useRef(close)
  last.current = close
  useEffect(() => {
    if (!open) return
    const layer: Layer = { close: () => last.current() }
    layers.push(layer)
    sync()
    return () => { drop(layer); sync() }
  }, [open])
}

/** Включает «назад» и следит за переходами: раздел, карта города, выделение, карточка страны. */
export function startBack(): void {
  on = true
  history.replaceState({ layer: 0 }, '')
  type Place = Pick<ReturnType<typeof useStore.getState>, 'view' | 'mapId' | 'selection' | 'stateCardOpen' | 'mapBack'>
  const place = ({ view, mapId, selection, stateCardOpen, mapBack }: Place): Place => ({ view, mapId, selection, stateCardOpen, mapBack })
  const key = (p: Place): string => JSON.stringify([p.view, p.mapId, p.selection, p.stateCardOpen])
  const trail: { from: Place; layer: Layer }[] = []
  const moved = (was: Place, now: Place): void => {
    if (key(now) === key(was)) return
    // вернулись туда, где уже были (крестик, «к карте»), — лишние шаги не нужны
    const seen = trail.findIndex((t) => key(t.from) === key(now))
    if (seen >= 0) trail.splice(seen).forEach((t) => drop(t.layer))
    // перебор стран и городов на карте — один шаг, а не десяток
    else if (now.view === 'map' && was.selection && now.selection && key({ ...now, selection: null }) === key({ ...was, selection: null })) return
    else {
      const layer: Layer = { close: () => useStore.setState(was) }
      trail.push({ from: was, layer })
      layers.push(layer)
    }
    sync()
  }
  // раздел и запись в нём меняются двумя вызовами подряд — это один переход
  let start: Place | null = null
  useStore.subscribe((now, was) => {
    if (!was.world || start || key(now) === key(was)) return
    const from = start = place(was)
    queueMicrotask(() => { start = null; moved(from, place(useStore.getState())) })
  })
  window.addEventListener('popstate', (e) => {
    depth = (e.state as { layer?: number } | null)?.layer ?? 0
    if (skip) skip = false
    else for (const layer of layers.splice(depth).reverse()) layer.close()
    sync()
  })
}
