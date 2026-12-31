// Кнопка «назад» телефона и браузера: закрывает верхнее окно или возвращает прежний раздел, а не уводит с сайта.
// Каждое открытое окно и каждый переход — «слой»; на слой приходится одна запись в истории браузера.
import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { useStore } from './store'

type Layer = { close: () => void }
const layers: Layer[] = []
let on = false // история браузера: на сайте и на телефоне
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
    tell()
    sync()
    return () => { drop(layer); tell(); sync() }
  }, [open])
}

type State = ReturnType<typeof useStore.getState>
/** Место в приложении: раздел, карта, выделение, карточка страны и её вкладка */
type Place = Pick<State, 'view' | 'mapId' | 'selection' | 'stateCardOpen' | 'cardTab' | 'mapBack' | 'tradeMap'> & { scroll?: number }
type Step = { from: Place; layer: Layer }
type Win = { id: number; place: Place; trail: Step[] }

const place = ({ view, mapId, selection, stateCardOpen, cardTab, mapBack, tradeMap }: State): Place => ({ view, mapId, selection, stateCardOpen, cardTab, mapBack, tradeMap })
const key = (p: Place): string => JSON.stringify([p.view, p.mapId, p.selection, p.stateCardOpen, p.tradeMap])
const HOME: Place = { view: 'map', mapId: 'world', selection: null, stateCardOpen: null, cardTab: 'overview', mapBack: [], tradeMap: null }
const MAX = 8

/** Окна приложения (вкладки сверху) и можно ли шагнуть назад */
export const useWindows = create<{ wins: Win[]; now: number; canBack: boolean }>(() => ({ wins: [{ id: 1, place: HOME, trail: [] }], now: 1, canBack: false }))
let ids = 1
let trail: Step[] = [] // шаги открытого окна
let moving = false // переключаем окна: это не шаг

const tell = (): void => { if (useWindows.getState().canBack !== layers.length > 0) useWindows.setState({ canBack: layers.length > 0 }) }
const scrollBox = (): Element | null => document.querySelector('.modal:has(> .state-card)')
const go = ({ scroll, ...to }: Place): void => {
  useStore.setState(to)
  // карточка рисуется не сразу, поэтому место на странице возвращаем в два захода
  if (scroll) for (const ms of [60, 400]) setTimeout(() => { const box = scrollBox(); if (box && box.scrollTop < scroll) box.scrollTop = scroll }, ms)
}

/** Шаг назад: закрыть верхнее окно или вернуться туда, где были */
export function goBack(): void { layers.at(-1)?.close() }

function leave(): Win[] {
  const { wins, now } = useWindows.getState()
  return wins.map((w) => (w.id === now ? { ...w, place: { ...place(useStore.getState()), scroll: scrollBox()?.scrollTop }, trail } : w))
}

function enter(wins: Win[], id: number): void {
  const win = wins.find((w) => w.id === id)!
  moving = true
  trail.forEach((t) => drop(t.layer))
  trail = win.trail
  layers.unshift(...trail.map((t) => t.layer))
  useWindows.setState({ wins, now: id })
  go(win.place)
  queueMicrotask(() => { moving = false; tell(); sync() })
}

export function openWindow(): void {
  const wins = leave()
  if (wins.length >= MAX) return
  const id = ++ids
  enter([...wins, { id, place: HOME, trail: [] }], id)
}

export function switchWindow(id: number): void { if (id !== useWindows.getState().now) enter(leave(), id) }

export function closeWindow(id: number): void {
  const { now } = useWindows.getState(), wins = leave(), i = wins.findIndex((w) => w.id === id)
  if (wins.length < 2 || i < 0) return
  const rest = wins.filter((w) => w.id !== id)
  if (id === now) enter(rest, rest[Math.max(0, i - 1)].id)
  else useWindows.setState({ wins: rest })
}

/** Следит за переходами: раздел, карта города, выделение, карточка страны. */
export function startTrail(): void {
  let scroll = 0
  const moved = (was: Place, now: Place): void => {
    if (key(now) === key(was)) return
    // вернулись туда, где уже были (крестик, «к карте»), — лишние шаги не нужны
    const seen = trail.findIndex((t) => key(t.from) === key(now))
    if (seen >= 0) trail.splice(seen).forEach((t) => drop(t.layer))
    // перебор стран и городов на карте — один шаг, а не десяток
    else if (now.view === 'map' && was.selection && now.selection && key({ ...now, selection: null }) === key({ ...was, selection: null })) return
    else {
      const layer: Layer = { close: () => go(was) }
      trail.push({ from: was, layer })
      layers.push(layer)
    }
    tell()
    sync()
  }
  // раздел и запись в нём меняются двумя вызовами подряд — это один переход
  let start: Place | null = null
  useStore.subscribe((now, was) => {
    if (!was.world || start || moving || key(now) === key(was)) return
    scroll = scrollBox()?.scrollTop ?? 0
    const from = start = { ...place(was), scroll }
    queueMicrotask(() => { start = null; moved(from, place(useStore.getState())) })
  })
  // боковая кнопка мыши и Alt+← работают как в браузере; на сайте это делает сам браузер
  window.addEventListener('mouseup', (e) => { if (!on && e.button === 3) { e.preventDefault(); goBack() } })
  window.addEventListener('keydown', (e) => { if (!on && e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); goBack() } })
}

/** Сайт и телефон: «назад» самого браузера ходит по тем же шагам. */
export function startBack(): void {
  on = true
  history.replaceState({ layer: 0 }, '')
  window.addEventListener('popstate', (e) => {
    depth = (e.state as { layer?: number } | null)?.layer ?? 0
    if (skip) skip = false
    else for (const layer of layers.splice(depth).reverse()) layer.close()
    tell()
    sync()
  })
}
