import { create } from 'zustand'
import { PLAYER } from './player/full'
import { produce, type Draft } from 'immer'
import { nanoid } from 'nanoid'
import { cityExists } from './growth'
import { toParts, yearStart } from './calendar'
import type { EntryKind, PlaceType, Temporal, WorldData, WorldDate } from './types'

export type View = 'map' | 'states' | 'battle' | 'market' | 'world' | 'hero' | 'domain' | EntryKind | 'timeline' | 'settings'

export type Selection =
  | { type: 'state'; id: string }
  | { type: 'place'; id: string }
  | { type: 'region'; id: string }
  | { type: 'entry'; id: string }
  | { type: 'label'; id: string }
  | { type: 'province'; id: number }
  | { type: 'building'; id: string }
  | null

export type Tool =
  | { kind: 'select' }
  | { kind: 'place'; placeType: PlaceType }
  | { kind: 'draw' }
  | { kind: 'paint'; stateId: string | null }
  | { kind: 'label' }

export interface Layers {
  base: boolean
  political: boolean
  borders: boolean
  stateLabels: boolean
  geoLabels: boolean
  armies: boolean
  models: boolean
  cities: boolean
  settlements: boolean
  poi: boolean
  trade: boolean
  politicalOpacity: number
}

export type MapMode = 'political' | 'provinces' | 'areas' | 'regions' | 'continents' | 'cultures' | 'terrain' | 'religions'

/** 'base' — правка «всегда», 'dated' — изменение с текущей даты */
export type EditMode = 'base' | 'dated'

interface Store {
  world: WorldData | null
  worldDir: string
  date: WorldDate
  view: View
  mapId: string
  selection: Selection
  stateCardOpen: string | null
  /** открытая вкладка карточки страны: «назад» и другое окно возвращают на неё же */
  cardTab: string
  tool: Tool
  layers: Layers
  editMode: EditMode
  /** Режим правки вершин выбранного участка */
  vertexEdit: boolean
  /** когда мир последний раз перечитан после правок снаружи (вердикты) */
  externalAt: number
  /** путь похода на карте (калькулятор похода) */
  routePreview: { points: [number, number][]; color: string; label: string } | null
  setRoutePreview: (r: { points: [number, number][]; color: string; label: string } | null) => void
  /** Режим мастера: показывать тайное знание */
  masterMode: boolean
  mapMode: MapMode
  /** чьи пути торговли показаны на карте */
  tradeMap: string | null
  tradeCenter: string | null
  /** куда подвинуть карту: точки земель из «Показать на карте» */
  mapFocus: [number, number][] | null
  saveState: 'saved' | 'dirty' | 'saving' | 'error'
  past: WorldData[]
  future: WorldData[]
  /** откуда открывали карты — для кнопки «назад» из плана города */
  mapBack: { mapId: string; view: View; selection: Selection; stateCardOpen: string | null }[]

  load: () => Promise<void>
  mutate: (fn: (w: Draft<WorldData>) => void, opts?: { skipHistory?: boolean }) => void
  undo: () => void
  redo: () => void
  setDate: (d: WorldDate) => void
  setView: (v: View) => void
  openMap: (id: string) => void
  mapGoBack: () => void
  select: (s: Selection) => void
  openStateCard: (id: string | null) => void
  setTool: (t: Tool) => void
  setLayer: <K extends keyof Layers>(k: K, v: Layers[K]) => void
  setEditMode: (m: EditMode) => void
  setVertexEdit: (v: boolean) => void
  setMasterMode: (v: boolean) => void
  setMapMode: (m: MapMode) => void
}

export const uid = (): string => nanoid(10)

const LAYERS_KEY = 'gleuderoff.layers'
const defaultLayers: Layers = {
  base: true,
  political: true,
  borders: true,
  stateLabels: true,
  geoLabels: true,
  armies: true,
  models: true,
  cities: true,
  settlements: true,
  poi: true,
  trade: false,
  politicalOpacity: 0.32
}

function loadLayers(): Layers {
  try {
    return { ...defaultLayers, ...JSON.parse(localStorage.getItem(LAYERS_KEY) || '{}') }
  } catch {
    return defaultLayers
  }
}

let saveTimer: ReturnType<typeof setTimeout> | undefined
let externalHooked = false

/** Последний день, до которого листается время у игрока: конец текущего года мира */
export const lastDay = (w: WorldData): WorldDate => {
  const now = Math.max(w.calendar.present, w.vpi?.date ?? 0)
  return yearStart(w.calendar, toParts(w.calendar, now).year + 1) - 1
}

export const useStore = create<Store>((set, get) => {
  const scheduleSave = (): void => {
    clearTimeout(saveTimer)
    set({ saveState: 'dirty' })
    saveTimer = setTimeout(async () => {
      const w = get().world
      if (!w) return
      set({ saveState: 'saving' })
      try {
        await window.api.saveWorld(w)
        if (get().world === w) set({ saveState: 'saved' })
      } catch (e) {
        console.error(e)
        set({ saveState: 'error' })
      }
    }, 700)
  }

  return {
    world: null,
    worldDir: '',
    date: 0,
    view: 'map',
    mapId: '',
    selection: null,
    stateCardOpen: null,
    cardTab: 'overview',
    tool: { kind: 'select' },
    layers: loadLayers(),
    editMode: 'base',
    vertexEdit: false,
    externalAt: 0,
    routePreview: null,
    tradeMap: null,
    tradeCenter: null,
    mapFocus: null,
    setRoutePreview: (routePreview) => set({ routePreview }),
    mapMode: 'political',
    // приложение — для мастера (с 23.11.2026): режим игрока убран, версия игрока будет отдельной
    masterMode: !PLAYER,
    saveState: 'saved',
    past: [],
    future: [],
    mapBack: [],

    load: async () => {
      const { dir, data } = await window.api.loadWorld()
      const world = data as WorldData
      const worldMap = world.maps.find((m) => m.kind === 'world') ?? world.maps[0]
      set({ world, worldDir: dir, date: world.vpi?.date || world.calendar.present, mapId: worldMap?.id ?? '' })
      // вердикты ВПИ правят файл мира снаружи: перечитываем, сохраняя дату и вид; несохранённое своё не теряем — правки снаружи главнее
      if (!externalHooked) {
        externalHooked = true
        window.api.onWorldExternal?.(async () => {
          clearTimeout(saveTimer)
          const res = await window.api.loadWorld()
          set({ world: res.data as WorldData, past: [], future: [], saveState: 'saved', externalAt: Date.now() })
        })
      }
    },

    mutate: (fn, opts) => {
      const prev = get().world
      if (!prev || !get().masterMode) return
      const next = produce(prev, fn)
      if (next === prev) return
      set({
        world: next,
        past: opts?.skipHistory ? get().past : [...get().past.slice(-99), prev],
        future: opts?.skipHistory ? get().future : []
      })
      scheduleSave()
    },

    undo: () => {
      const { past, world, future } = get()
      if (!past.length || !world || !get().masterMode) return
      set({ world: past[past.length - 1], past: past.slice(0, -1), future: [world, ...future] })
      scheduleSave()
    },

    redo: () => {
      const { past, world, future } = get()
      if (!future.length || !world || !get().masterMode) return
      set({ world: future[0], future: future.slice(1), past: [...past, world] })
      scheduleSave()
    },

    // на сайте и у игрока будущего нет: иначе ползунок уводит в 1100 год, и возраст героев считается на ту дату
    setDate: (date) => { const w = get().world; set({ date: PLAYER && w ? Math.min(date, lastDay(w)) : date }) },
    setView: (view) => set({ view }),
    openMap: (mapId) => {
      // запоминаем, откуда пришли: «назад» из плана вернёт туда же (карта, выделение, открытая карточка)
      const s = get()
      if (s.world && !cityExists(s.world, mapId, s.date)) return // город ещё не основан
      if (mapId === s.mapId) return set({ view: 'map', selection: null })
      let back = s.mapBack
      if (back.length && back[back.length - 1].mapId === mapId) back = back.slice(0, -1)
      else back = [...back, { mapId: s.mapId, view: s.view, selection: s.selection, stateCardOpen: s.stateCardOpen }].slice(-20)
      set({ mapId, view: 'map', selection: null, mapBack: back })
    },
    mapGoBack: () => {
      const back = get().mapBack
      const top = back[back.length - 1]
      if (!top) return
      set({ mapId: top.mapId, view: top.view, selection: top.selection, stateCardOpen: top.stateCardOpen, mapBack: back.slice(0, -1) })
    },
    select: (selection) => set({ selection, vertexEdit: false }),
    openStateCard: (stateCardOpen) => set(stateCardOpen && stateCardOpen !== get().stateCardOpen ? { stateCardOpen, cardTab: 'overview' } : { stateCardOpen }),
    setTool: (tool) => set({ tool }),
    setLayer: (k, v) => {
      const layers = { ...get().layers, [k]: v }
      localStorage.setItem(LAYERS_KEY, JSON.stringify(layers))
      set({ layers })
    },
    setEditMode: (editMode) => set({ editMode }),
    setVertexEdit: (vertexEdit) => set({ vertexEdit }),
    setMapMode: (mapMode) => set({ mapMode }),
    setMasterMode: () => {
      if (!PLAYER) set({ masterMode: true })
    }
  }
})

/** Применяет правку к сущности с историей: к базе или как изменение с даты. */
export function applyTemporal<T>(t: Draft<Temporal<T>>, patch: Partial<T>, date: WorldDate, mode: EditMode): void {
  if (mode === 'base') {
    Object.assign(t.base as object, patch)
    return
  }
  const existing = t.history.find((c) => c.date === date)
  if (existing) Object.assign(existing.patch as object, patch)
  else t.history.push({ id: uid(), date, patch } as Draft<Temporal<T>>['history'][number])
}

/** Удобный хук: id → сущность из мира */
export const findById = <T extends { id: string }>(list: T[] | undefined, id: string | null | undefined): T | undefined =>
  id ? list?.find((x) => x.id === id) : undefined
