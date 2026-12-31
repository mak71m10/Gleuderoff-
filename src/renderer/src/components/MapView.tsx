import { useHero } from '../player/hero'
import { isPoi, POI_ZOOM, townAbout, townPois } from '../townPois'
import { TownAbout, useTownAbout } from './TownAbout'
import { emblemHtml } from './Herald'
import { useEffect, useMemo, useRef, useState } from 'react'
import { milAt } from '../orders'
import L from 'leaflet'
import { CenterCard, drawCenters, drawTrade, TradeLegend } from './TradeMap'
import { useStore, applyTemporal, uid } from '../store'
import { useBack } from '../back'
import { existsAt, placeVisible, regionOwner, resolve } from '../temporal'
import { PLACE_TYPES } from '../constants'
import { labelPoint, newPlace, ringArea } from '../model'
import { overlayUrl } from '../update/overlay'
import { assetUrl, mediaBase, loadPlan } from './ui'
import { cityLandscape, type LandscapePlan } from '../cityLandscape'
import { City3D, type View3D } from './City3D'
import { CityGrowth } from './CityGrowth'
import { cityOwner } from '../tidings'
import { GlowRenderer, type GlowOptions } from './glowRenderer'
import { FlatProvinces, ProvinceRenderer, SettlementRenderer, type SettlementItem } from './provinceRenderer'
import { NamesLayer, geoName, type MapName } from './mapNames'
import { smoothZoom } from './liveMap'
import { cityExists, foundedOf, growthAt, growthOf, planAt, stageName, typeAt } from '../growth'
import { oldPlanSvg } from '../oldPlan'
import { formatDate } from '../calendar'
import { miniLevel } from '../settlementPlans'
import { SETTLEMENT_SCALE, SPRITE_LOGICAL, type SettlementType } from '../settlements3d'
import { wallImage, willowSprite } from '../landmarks3d'
import { buildLut, LUT_ROWS, computeStateLabels as provinceStateLabels, loadRaster, ownerAt, provinceAt, type ProvinceRaster } from '../provinces'
import type { MapDef, Region, WorldData, WorldDate } from '../types'

type XY = [number, number]
const toLL = ([x, y]: XY): L.LatLng => L.latLng(-y, x)
const fromLL = (ll: L.LatLng): XY => [Math.round(ll.lng * 10) / 10, Math.round(-ll.lat * 10) / 10]
const boundsOf = (m: MapDef): L.LatLngBoundsExpression => [
  [-m.height, 0],
  [0, m.width]
]

const MAX_HANDLES = 1500
/** Дальше этого масштаба тап выбирает страну, а не то, что на ней нарисовано */
const FAR_ZOOM = -1.25
/** Сторона картинки Серебряной Ивы в единицах карты (дерево — около 2/3 высоты кадра) */
const WILLOW_SIZE = 54

/** Какие места автора получают объёмную модель */
const PLACE_MODEL: Partial<Record<string, SettlementType>> = {
  capital: 'capital',
  city: 'city',
  town: 'town',
  village: 'village',
  castle: 'castle',
  port: 'port',
  temple: 'temple',
  tower: 'tower',
  ruins: 'ruins'
}

interface LabelInfo {
  el: HTMLElement
  units: number
}

interface PlaceMarker {
  marker: L.Marker
  minZoom: number
  group: string
  key: string
  /** что уже выставлено на значке: лишний раз стили не трогаем */
  show?: boolean
  compact?: boolean
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

/** Подписи государств: самая крупная часть территории, размер шрифта — от площади. */
function computeStateLabels(world: WorldData, mapId: string, date: WorldDate) {
  const perState = new Map<string, { ring: XY[]; area: number; total: number }>()
  for (const r of world.regions) {
    if (r.mapId !== mapId || !existsAt(r, date)) continue
    const owner = regionOwner(r, date)
    if (!owner) continue
    for (const ring of r.rings) {
      if (ring.length < 3) continue
      const a = ringArea(ring)
      const cur = perState.get(owner)
      if (!cur) perState.set(owner, { ring, area: a, total: a })
      else {
        cur.total += a
        if (a > cur.area) {
          cur.ring = ring
          cur.area = a
        }
      }
    }
  }
  return perState
}

function pointInRing([x, y]: XY, ring: XY[]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function insideOwned(world: WorldData, mapId: string, date: WorldDate, stateId: string, pt: XY): boolean {
  return world.regions.some(
    (r) => r.mapId === mapId && existsAt(r, date) && regionOwner(r, date) === stateId && r.rings.some((ring) => pointInRing(pt, ring))
  )
}

/** последний вид камеры для каждой карты — чтобы «назад» возвращал туда же, а не к общему виду */
const savedViews = new Map<string, { c: L.LatLng; z: number }>()

export function MapView() {
  const divRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const curMapId = useRef<string | null>(null)
  const g = useRef<{
    base?: L.ImageOverlay
    tiles?: L.TileLayer
    regions: L.LayerGroup
    labels: L.LayerGroup
    geo: L.LayerGroup
    places: L.LayerGroup
    edit: L.LayerGroup
    draw: L.LayerGroup
  } | null>(null)
  const polys = useRef(new Map<string, { poly: L.Polygon; rings: Region['rings']; sk?: string }>())
  const nameLayer = useRef<InstanceType<typeof NamesLayer> | null>(null)
  const liveView = useRef<(() => void) | null>(null)
  const labelEls = useRef<LabelInfo[]>([])
  const geoEls = useRef<LabelInfo[]>([])
  const placeMarkers = useRef(new Map<string, PlaceMarker>())
  const drawPts = useRef<XY[]>([])
  const [drawCount, setDrawCount] = useState(0)
  const [zoom, setZoom] = useState(0)
  const [about, toggleAbout] = useTownAbout()
  const rasterRef = useRef<ProvinceRaster | null>(null)
  const [rasterTick, setRasterTick] = useState(0)
  const [hoverTick, setHoverTick] = useState(0)

  const world = useStore((s) => s.world!)
  const date = useStore((s) => s.date)
  const mapId = useStore((s) => s.mapId)
  const layers = useStore((s) => s.layers)
  const selection = useStore((s) => s.selection)
  const tool = useStore((s) => s.tool)
  const openMap = useStore((s) => s.openMap)
  const mapDef = world.maps.find((m) => m.id === mapId) ?? world.maps[0]

  // Видимость подписей и меток в зависимости от приближения
  const refreshZoomStyles = (): void => {
    const map = mapRef.current
    if (!map) return
    const z = map.getZoom()
    const scale = Math.pow(2, z)
    const { layers } = useStore.getState()
    for (const l of labelEls.current) {
      // подпись «нарисована» на карте: растёт вместе с ней, мелкие прячем, огромные растворяем
      const px = l.units * scale
      l.el.style.fontSize = `${px}px`
      l.el.style.letterSpacing = `${px * 0.14}px`
      // вблизи названия стран уходят, как у Paradox, — остаются провинции и поселения
      l.el.style.display = px < 7 || px > 130 || !layers.stateLabels ? 'none' : ''
      l.el.style.opacity = String(px < 10 ? 0.6 : px > 70 ? Math.max(0, 0.92 * (1 - (px - 70) / 60)) : 0.92)
    }
    for (const l of geoEls.current) {
      const px = l.units * scale
      l.el.style.fontSize = `${px}px`
      l.el.style.display = px < 6 || px > 140 || !layers.geoLabels ? 'none' : ''
      l.el.style.opacity = String(px > 80 ? Math.max(0, 0.9 * (1 - (px - 80) / 60)) : 0.9)
    }
    showPlaces()
    setZoom(z)
  }
  /** значки мест: видимость и размер меняются прямо в движении, вместе с картой */
  const showPlaces = (): void => {
    const map = mapRef.current
    if (!map) return
    const z = map.getZoom(), { layers } = useStore.getState()
    if (nameLayer.current) {
      divRef.current?.setAttribute('data-names', '1')
      divRef.current?.style.setProperty('--pk', String(Math.max(0.45, Math.min(2.2, Math.pow(2, z - POI_ZOOM - 0.4)))))
    } else {
      divRef.current?.removeAttribute('data-names')
      divRef.current?.style.removeProperty('--pk')
    }
    for (const pm of placeMarkers.current.values()) {
      const el = pm.marker.getElement()
      if (!el) continue
      const show = layers[pm.group as 'cities' | 'settlements' | 'poi'] && z >= pm.minZoom, compact = z < pm.minZoom + 0.75
      if (pm.show !== show) { pm.show = show; el.style.display = show ? '' : 'none' }
      if (pm.compact !== compact) { pm.compact = compact; el.classList.toggle('pm-compact', compact) }
    }
  }

  // --- создание карты ---
  useEffect(() => {
    const map = L.map(divRef.current!, {
      crs: L.CRS.Simple,
      minZoom: -4,
      maxZoom: 3,
      zoomSnap: 0,
      zoomDelta: 0.5,
      // зум свой, плавный (liveMap.ts): слои перерисовываются каждый кадр, а не растягиваются картинкой
      scrollWheelZoom: false,
      zoomAnimation: false,
      markerZoomAnimation: false,
      attributionControl: false,
      zoomControl: false,
      doubleClickZoom: false,
      renderer: new GlowRenderer({ padding: 0.6, tolerance: 2 })
    })
    mapRef.current = map
    if ((import.meta as unknown as { env: { DEV: boolean } }).env.DEV) Object.assign(window, { __map: map, __store: useStore }) // для отладки в браузере
    g.current = {
      regions: L.layerGroup().addTo(map),
      labels: L.layerGroup().addTo(map),
      geo: L.layerGroup().addTo(map),
      places: L.layerGroup().addTo(map),
      edit: L.layerGroup().addTo(map),
      draw: L.layerGroup().addTo(map)
    }
    map.createPane('labels').style.zIndex = '450'
    map.createPane('geo').style.zIndex = '440'
    map.getPane('labels')!.style.pointerEvents = 'none'
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    map.on('zoomend', refreshZoomStyles)
    const stopZoom = smoothZoom(map)
    // подписи и значки растут вместе с картой прямо на ходу: одна переменная вместо сотни стилей
    let base = NaN
    map.on('zoom', () => { showPlaces(); liveView.current?.() })
    map.on('zoomend', () => { base = map.getZoom(); divRef.current?.style.setProperty('--zk', '1') })
    map.on('zoom', () => base === base && divRef.current?.style.setProperty('--zk', String(Math.pow(2, map.getZoom() - base))))
    // помним вид каждой карты: вернулись из плана — мир там же, где был
    map.on('moveend', () => {
      if (curMapId.current) savedViews.set(curMapId.current, { c: map.getCenter(), z: map.getZoom() })
    })
    return () => {
      stopZoom()
      map.remove()
      mapRef.current = null
      polys.current.clear()
      placeMarkers.current.clear()
    }
  }, [])

  // --- подложка ---
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapDef || !g.current) return
    g.current.base?.remove()
    g.current.tiles?.remove()
    g.current.tiles = undefined
    const b = boundsOf(mapDef)
    // превью всей карты — мгновенно, ПОД плитками высокого разрешения (своя панель ниже tilePane);
    // если оно лежит сверху, растянутые 4096 px размывают всю карту в кашу
    if (!map.getPane('basePreview')) map.createPane('basePreview').style.zIndex = '150'
    g.current.base = L.imageOverlay(assetUrl(mapDef.image), b, { className: 'map-base', pane: 'basePreview' }).addTo(map)
    if (mapDef.tiles) {
      const t = mapDef.tiles
      const layer = L.tileLayer(`${mediaBase(t.path + '/')}${t.path}/{z}/{x}_{y}.webp`, {
        tileSize: t.size,
        minNativeZoom: t.minZoom,
        maxNativeZoom: t.maxZoom,
        minZoom: -10,
        maxZoom: 10,
        bounds: L.latLngBounds(b as L.LatLngBoundsLiteral),
        noWrap: true,
        keepBuffer: 3,
        className: 'map-base map-tiles'
      })
      // перерисованный кусок карты приходит файлом обновления
      const own = layer.getTileUrl
      layer.getTileUrl = function (c) { const z = Math.max(t.minZoom, Math.min(t.maxZoom, c.z)); return overlayUrl(`${t.path}/${z}/${c.x}_${c.y}.webp`) ?? own.call(this, c) }
      g.current.tiles = layer.addTo(map)
    }
    const lb = L.latLngBounds(b as L.LatLngBoundsLiteral)
    const saved = savedViews.get(mapDef.id)
    curMapId.current = null
    map.setMaxBounds(lb.pad(0.25))
    map.fitBounds(lb, { animate: false })
    map.setMinZoom(map.getBoundsZoom(lb) - 1)
    if (saved) map.setView(saved.c, saved.z, { animate: false })
    else if (mapDef.kind === 'world') {
      // телефон держат стоя: весь мир по ширине слишком мелок, открываем по высоте — страны сразу читаются и нажимаются
      const box = map.getSize()
      if (box.y > box.x * 1.2) map.setView([-mapDef.height * 0.5, mapDef.width * 0.48], Math.log2((box.y * 0.95) / mapDef.height), { animate: false })
    }
    curMapId.current = mapDef.id
    polys.current.forEach((p) => p.poly.remove())
    polys.current.clear()
    refreshZoomStyles()
  }, [mapDef?.id, mapDef?.image, mapDef?.width, mapDef?.height, mapDef?.tiles?.path])

  useEffect(() => {
    g.current?.base?.setOpacity(layers.base ? 1 : 0.15)
    g.current?.tiles?.setOpacity(layers.base ? 1 : 0)
  }, [layers.base])

  // 3D-вид поселения поверх карты; при переходе на другую карту — снова план
  const [view3d, setView3d] = useState<View3D | null>(null)
  useBack(!!view3d, () => setView3d(null))
  useEffect(() => setView3d(null), [mapDef?.id])
  // вернулись из 3D: карта под оверлеем «зависала» (клики проходили только по подписям) —
  // пересчитываем размер, возвращаем перетаскивание и сбрасываем «залипшее» наведение холста
  useEffect(() => {
    if (view3d) return
    const map = mapRef.current
    if (!map) return
    const id = requestAnimationFrame(() => {
      map.invalidateSize(false)
      if (!(useStore.getState().tool.kind === 'paint' && provinces)) map.dragging.enable()
      const r = (map as unknown as { _renderer?: { _hoveredLayer?: unknown; _mouseHoverThrottled?: boolean; _draggableMoved?: unknown } })._renderer
      if (r) { r._hoveredLayer = null; r._mouseHoverThrottled = false }
      ;(map as unknown as { _container: HTMLElement })._container.style.pointerEvents = ''
    })
    return () => cancelAnimationFrame(id)
  }, [view3d])

  // --- план города: здания можно выбрать и сделать локацией ---
  const planRef = useRef<{ layer: L.LayerGroup; polys: L.Polygon[] } | null>(null)
  const [plan, setPlan] = useState<{ id: string; buildings: number[][]; index?: number[] } | null>(null)
  // возраст города на выбранную дату: шаг в сотую долю, чтобы проигрывание истории не перерисовывало план каждый день
  const founded = mapDef?.kind === 'city' ? foundedOf(world, mapDef.id) : null
  const unborn = founded != null && date < founded
  // шкала роста города: своя, дату мира не трогает
  const [growing, setGrowing] = useState(false), [growAt, setGrowAt] = useState<number | null>(null)
  // под полосой роста город не прячется: вид сдвигается вверх на её высоту
  useEffect(() => {
    const map = mapRef.current
    if (!map || !growing || view3d) return
    const t = setTimeout(() => map.fitBounds(L.latLngBounds([toLL([0, 0]), toLL([mapDef.width, mapDef.height])]).pad(-0.12), { paddingBottomRight: [0, 200], animate: false }), 60)
    return () => clearTimeout(t)
  }, [growing, view3d, mapDef.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setGrowing(false); setGrowAt(null) }, [mapDef?.id])
  const age = mapDef?.plan ? Math.round((growAt ?? growthOf(world, mapDef.id, date)) * 100) / 100 : 1
  const [grown, setGrown] = useState(age)
  useEffect(() => { const t = window.setTimeout(() => setGrown(age), 160); return () => clearTimeout(t) }, [age, mapDef?.id])
  useEffect(() => {
    setPlan(null)
    if (!mapDef?.plan) return
    let alive = true
    let land: L.ImageOverlay | undefined
    loadPlan<LandscapePlan>(mapDef.plan)
      .then((p) => {
        if (!alive) return
        if (grown < 0) return
        const past = planAt(p as never, grown, mapDef.id)
        setPlan({ id: mapDef.id, buildings: past.buildings, index: past.index })
        if (past.index && mapRef.current) {
          const prov = world.provinces?.find((q) => q.cityMapId === mapDef.id)
          const svg = oldPlanSvg(past, mapDef.name.replace(/ — план города$/, ''), prov?.terrain)
          land = L.imageOverlay(URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), boundsOf(mapDef), { pane: 'basePreview', interactive: false, zIndex: 5 }).addTo(mapRef.current)
          return
        }
        // горы, а также река и берег, подогнанные под карту мира, — поверх картинки плана, под подписями
        const svg = cityLandscape(p, mapDef.name.replace(/ — план города$/, ''))
        if (svg && mapRef.current) land = L.imageOverlay(URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), boundsOf(mapDef), { pane: 'basePreview', interactive: false, zIndex: 2 }).addTo(mapRef.current)
      })
      .catch(() => {})
    return () => {
      alive = false
      if (land) { URL.revokeObjectURL((land as unknown as { _url: string })._url); land.remove() }
    }
  }, [mapDef?.id, mapDef?.plan, grown])
  const buildingPlaces = world.places.filter((p) => p.mapId === mapDef?.id && p.building != null)
  const selBuilding = selection?.type === 'building' ? selection.id : selection?.type === 'place' ? (() => { const p = world.places.find((x) => x.id === selection.id); return p?.building != null ? `${p.mapId}#${p.building}` : '' })() : ''
  useEffect(() => {
    const map = mapRef.current
    planRef.current?.layer.remove()
    planRef.current = null
    if (!map || !plan || plan.id !== mapDef.id) return
    const renderer = L.canvas({ padding: 0.5, tolerance: 1 })
    const layer = L.layerGroup().addTo(map)
    const byBuilding = new Map(buildingPlaces.map((p) => [p.building!, p.id]))
    const old = (i: number): number => plan.index?.[i] ?? i
    const base = (n: number): L.PathOptions => {
      const i = old(n)
      const key = `${plan.id}#${i}`
      const isSel = key === selBuilding
      const isPlace = byBuilding.has(i)
      return { renderer, weight: isSel ? 3 : isPlace ? 1.6 : 0, color: isSel ? '#fff3c4' : '#e8cd8e', fillColor: '#e8cd8e', fillOpacity: isSel ? 0.35 : isPlace ? 0.12 : 0, opacity: 1 }
    }
    const list = plan.buildings.map((b, i) => {
      const pts: L.LatLngExpression[] = []
      for (let k = 2; k < b.length; k += 2) pts.push(toLL([b[k], b[k + 1]]))
      const poly = L.polygon(pts, base(i)).addTo(layer)
      poly.on('mouseover', () => poly.setStyle({ weight: 2, color: '#fff3c4', fillOpacity: 0.25 }))
      poly.on('mouseout', () => poly.setStyle(base(i)))
      poly.on('click', (e) => {
        if (useStore.getState().tool.kind !== 'select') return
        L.DomEvent.stopPropagation(e)
        const pid = byBuilding.get(old(i))
        useStore.getState().select(pid ? { type: 'place', id: pid } : { type: 'building', id: `${plan.id}#${old(i)}` })
      })
      return poly
    })
    planRef.current = { layer, polys: list }
  }, [plan, mapDef?.id, selBuilding, buildingPlaces.map((p) => `${p.id}:${p.building}`).join(',')])

  // --- клики по карте ---
  const handleMapClick = (ll: L.LatLng, regionId?: string): void => {
    const s = useStore.getState()
    const t = s.tool
    const md = s.world!.maps.find((m) => m.id === s.mapId)!
    const [x, y] = fromLL(ll)
    if (x < 0 || y < 0 || x > md.width || y > md.height) return
    if (t.kind === 'place') {
      const p = newPlace(md.id, x, y, t.placeType)
      if (s.editMode === 'dated') p.from = s.date
      s.mutate((w) => {
        w.places.push(p)
      })
      s.select({ type: 'place', id: p.id })
      s.setTool({ kind: 'select' })
    } else if (t.kind === 'draw') {
      drawPts.current.push([x, y])
      setDrawCount(drawPts.current.length)
    } else if (t.kind === 'paint' && md.provinceMap) {
      // кисть по провинциям обрабатывается при нажатии мыши
    } else if (t.kind === 'paint' && regionId) {
      s.mutate((w) => {
        const r = w.regions.find((r) => r.id === regionId)
        if (!r) return
        const at = s.editMode === 'dated' ? s.date : null
        const existing = r.owners.find((o) => o.date === at)
        if (existing) existing.stateId = t.stateId
        else r.owners.push({ date: at, stateId: t.stateId })
      })
    } else if (t.kind === 'label') {
      const id = uid()
      s.mutate((w) => {
        w.mapLabels = [...(w.mapLabels ?? []), { id, mapId: md.id, text: 'Новая подпись', kind: 'region', x, y, angle: 0, size: 60 }]
      })
      s.select({ type: 'label', id })
      s.setTool({ kind: 'select' })
    } else if (t.kind === 'select') {
      // клик по объёмному поселению: место автора или поселение провинции
      const zoomNow = mapRef.current?.getZoom() ?? 0
      const under = settleLayer.current?.hit(x, y)
      const hit = zoomNow < FAR_ZOOM ? null : under
      const sel = s.selection
      // повторный тап по уже выбранному: место или провинция с планом — открыть план
      const pickPlace = (id: string): void => {
        const pl = s.world!.places.find((q) => q.id === id)
        if (sel?.type === 'place' && sel.id === id && pl?.innerMapId) s.openMap(pl.innerMapId)
        else s.select({ type: 'place', id })
      }
      const pickProv = (id: number): void => {
        const pv = s.world!.provinces?.find((q) => q.id === id)
        if (sel?.type === 'province' && sel.id === id && pv?.cityMapId) s.openMap(pv.cityMapId)
        else s.select({ type: 'province', id })
      }
      // на телефоне нижняя панель закрывает низ экрана: поднять выбранное поселение выше неё,
      // чтобы второй тап по нему открыл план
      const keepVisible = (): void => {
        const map = mapRef.current
        if (!map || useStore.getState().mapId !== md.id) return // план уже открыт
        const size = map.getSize()
        if (size.x >= 700) return
        const pt = map.latLngToContainerPoint(L.latLng(-y, x))
        const want = size.y * 0.24
        if (pt.y > want + 20) map.panBy([0, pt.y - want], { animate: true, duration: 0.3 })
      }
      // поселение под пальцем важнее страны: город или деревня выбирается сразу
      if (hit?.key?.startsWith('place:')) { pickPlace(hit.key.slice(6)); keepVisible(); return }
      if (hit?.key?.startsWith('prov:')) { pickProv(Number(hit.key.slice(5))); keepVisible(); return }
      const raster = rasterRef.current
      const pid = raster && md.provinceMap ? provinceAt(raster, md.width, md.height, x, y) : 0
      // издалека на политической карте первый тап выбирает страну, второй по ней же — область
      const far = s.mapMode === 'political' && zoomNow < FAR_ZOOM
      if (far && pid) {
        const prov = s.world!.provinces?.find((p) => p.id === pid)
        const owner = prov ? ownerAt(prov, s.date) : null
        const sameState = sel?.type === 'state' && sel.id === owner
        const inSameState = sel?.type === 'province' && (() => {
          const sp = s.world!.provinces?.find((p) => p.id === sel.id)
          return sp ? ownerAt(sp, s.date) === owner : false
        })()
        if (owner && !sameState && !inSameState) {
          s.select({ type: 'state', id: owner })
          return
        }
      }
      if (pid && !regionId) pickProv(pid)
      else s.select(regionId ? { type: 'region', id: regionId } : null)
    }
  }

  useEffect(() => {
    const map = mapRef.current!
    const onClick = (e: L.LeafletMouseEvent): void => handleMapClick(e.latlng)
    const onDbl = (): void => {
      if (useStore.getState().tool.kind === 'draw') finishDraw()
    }
    map.on('click', onClick)
    map.on('dblclick', onDbl)
    return () => {
      map.off('click', onClick)
      map.off('dblclick', onDbl)
    }
  }, [])

  // --- рисование нового участка ---
  const finishDraw = (): void => {
    const pts = drawPts.current
    const s = useStore.getState()
    // двойной клик добавляет лишнюю точку-дубликат
    const clean = pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1)
    if (clean.length >= 3) {
      const at = s.editMode === 'dated' ? s.date : null
      const stateId = s.selection?.type === 'state' ? s.selection.id : null
      const region: Region = { id: uid(), mapId: s.mapId, rings: [clean], owners: [{ date: at, stateId }], from: at }
      s.mutate((w) => {
        w.regions.push(region)
      })
      s.select({ type: 'region', id: region.id })
    }
    drawPts.current = []
    setDrawCount(0)
  }

  useEffect(() => {
    const layer = g.current!.draw
    layer.clearLayers()
    if (tool.kind !== 'draw' || !drawPts.current.length) return
    const lls = drawPts.current.map(toLL)
    L.polyline(lls, { color: '#e3c787', weight: 2, dashArray: '6 4', interactive: false }).addTo(layer)
    lls.forEach((ll, i) =>
      L.circleMarker(ll, { radius: i === 0 ? 6 : 4, color: '#e3c787', fillColor: '#16120a', fillOpacity: 1, weight: 2, interactive: i === 0 })
        .on('click', (e) => {
          L.DomEvent.stop(e)
          if (i === 0) finishDraw()
        })
        .addTo(layer)
    )
  }, [drawCount, tool.kind])

  useEffect(() => {
    if (tool.kind !== 'draw') {
      drawPts.current = []
      setDrawCount(0)
    }
    divRef.current?.classList.toggle('tool-crosshair', tool.kind === 'draw' || tool.kind === 'place')
    divRef.current?.classList.toggle('tool-paint', tool.kind === 'paint')
  }, [tool.kind])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.target as HTMLElement).closest?.('input, textarea, select')) return
      const s = useStore.getState()
      if (s.tool.kind === 'draw') {
        if (e.key === 'Enter') finishDraw()
        if (e.key === 'Backspace') {
          drawPts.current.pop()
          setDrawCount(drawPts.current.length)
        }
      }
      if (e.key === 'Escape') {
        drawPts.current = []
        setDrawCount(0)
        s.setTool({ kind: 'select' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // --- участки (политический слой) ---
  const hovered = useRef<string | null>(null)
  const styleFor = (r: Region, owner: string | null, color: string, selected: boolean, z: number): GlowOptions => {
    const scale = Math.pow(2, z)
    const hover = hovered.current === owner && owner !== null
    const glow = layers.political && owner ? 3 + 11 * Math.sqrt(Math.min(scale, 1.5)) : 0
    return {
      color: selected ? '#f6dc8f' : shade(color, 0.35),
      casingColor: '#0b0906',
      weight: !layers.borders && !selected ? 0 : selected ? 2.4 : Math.max(0.8, Math.min(1.8, 1.6 * Math.sqrt(scale) + 0.6)),
      opacity: layers.borders || selected ? 0.85 : 0,
      fillColor: color,
      fillOpacity: layers.political ? (owner ? layers.politicalOpacity : 0.08) + (selected ? 0.14 : hover ? 0.08 : 0) : 0,
      glowWidth: glow * (selected ? 1.4 : 1),
      glowColor: selected ? '#f6dc8f' : shade(color, 0.15),
      glowOpacity: selected ? 0.85 : hover ? 0.7 : 0.45,
      dashArray: owner ? undefined : '4 4'
    }
  }

  useEffect(() => {
    const group = g.current!.regions
    const seen = new Set<string>()
    const stateColor = new Map<string, string>()
    const stateById = new Map<string, (typeof world.states)[number]>()
    for (const st of world.states) {
      stateById.set(st.id, st)
      if (existsAt(st, date)) stateColor.set(st.id, resolve(st, date).color)
    }
    const selRegion = selection?.type === 'region' ? selection.id : null
    const selState = selection?.type === 'state' ? selection.id : null

    for (const r of world.regions) {
      if (r.mapId !== mapDef.id || !existsAt(r, date)) continue
      seen.add(r.id)
      const owner = regionOwner(r, date)
      const color = (owner && stateColor.get(owner)) || '#6b6b6b'
      const selected = r.id === selRegion || (owner !== null && owner === selState)
      const style = styleFor(r, owner, color, selected, zoom)
      let entry = polys.current.get(r.id)
      if (!entry) {
        const poly = L.polygon(r.rings.map((ring) => [ring.map(toLL)]), { ...style, bubblingMouseEvents: false, smoothFactor: 0.5 })
        poly.on('click', (e) => handleMapClick(e.latlng, r.id))
        poly.on('dblclick', () => {
          const s = useStore.getState()
          const o = regionOwner(s.world!.regions.find((x) => x.id === r.id)!, s.date)
          if (o && s.tool.kind === 'select') s.openStateCard(o)
        })
        poly.on('mouseover', () => {
          const s = useStore.getState()
          hovered.current = regionOwner(s.world!.regions.find((x) => x.id === r.id)!, s.date)
          setHoverTick((t) => t + 1)
        })
        poly.on('mouseout', () => {
          hovered.current = null
          setHoverTick((t) => t + 1)
        })
        poly.addTo(group)
        entry = { poly, rings: r.rings, sk: JSON.stringify(style) }
        polys.current.set(r.id, entry)
      } else {
        if (entry.rings !== r.rings) {
          entry.poly.setLatLngs(r.rings.map((ring) => [ring.map(toLL)]))
          entry.rings = r.rings
        }
        // setStyle заставляет холст перерисоваться — не трогаем участок, если стиль тот же (зум, наведение)
        const sk = JSON.stringify(style)
        if (entry.sk !== sk) {
          entry.poly.setStyle(style)
          entry.sk = sk
        }
      }
      const tipName = owner ? stateById.get(owner) : undefined
      const name = tipName ? resolve(tipName, date).name : 'Ничья земля'
      if (entry.poly.getTooltip()?.getContent() !== name) entry.poly.unbindTooltip().bindTooltip(name, { sticky: true, className: 'region-tip', direction: 'top', offset: [0, -8] })
    }
    for (const [id, e] of polys.current) {
      if (!seen.has(id)) {
        e.poly.remove()
        polys.current.delete(id)
      }
    }
  }, [world.regions, world.states, date, layers.political, layers.borders, layers.politicalOpacity, mapDef.id, selection, zoom, hoverTick])

  // --- провинции: владельцы на дату ---
  const provinces = mapDef.provinceMap ? world.provinces : undefined
  const owners = useMemo(() => {
    const arr: (string | null)[] = []
    for (const p of provinces ?? []) arr[p.id] = ownerAt(p, date)
    return arr
  }, [provinces, date])
  const ownersKey = useMemo(() => owners.join('|'), [owners])

  // от даты подписям на провинциальной карте нужны только владельцы (ownersKey) и названия стран:
  // пока они те же, при «время идёт» подписи не пересоздаём
  const labelDateKey = useMemo(
    () => (provinces ? world.states.map((s) => (existsAt(s, date) ? resolve(s, date).name : '')).join('|') : String(date)),
    [provinces, world.states, date]
  )

  // --- подписи государств ---
  useEffect(() => {
    const lg = g.current!.labels
    lg.clearLayers()
    labelEls.current = []
    const drawn: MapName[] = []
    const add = (stateId: string, x: number, y: number, size: number, angle: number): void => {
      const st = world.states.find((s) => s.id === stateId)
      if (!st || !existsAt(st, date)) return
      const name = resolve(st, date).name
      if (nameLayer.current) {
        drawn.push({ id: 'st:' + stateId, x, y, text: name, size, angle, font: 'sc', caps: true, spacing: 0.14, color: '#f7ecd0', opacity: 0.94, from: 7.5, to: 110, rank: 1 })
        return
      }
      const icon = L.divIcon({
        className: 'state-label-wrap',
        html: `<div class="state-label" style="--angle:${angle}deg">${escapeHtml(name)}</div>`,
        iconSize: [0, 0]
      })
      const m = L.marker(toLL([x, y]), { icon, interactive: false, pane: 'labels', keyboard: false }).addTo(lg)
      const el = m.getElement()?.querySelector('.state-label') as HTMLElement | null
      if (el) labelEls.current.push({ el, units: size })
    }
    if (provinces) {
      const raster = rasterRef.current
      for (const spot of provinceStateLabels(provinces, owners)) {
        const st = world.states.find((s) => s.id === spot.stateId)
        if (!st) continue
        const name = resolve(st, date).name
        // подпись с исходной карты — пока её точка на земле этой страны
        const lb = st.label
        const own = lb && raster && owners[provinceAt(raster, mapDef.width, mapDef.height, lb.x, lb.y)] === st.id ? lb : null
        // размер — по нынешней территории: подпись с исходной карты рассчитана на страну в полной силе
        // (в ранние годы Империя — маленькое Княжество Дагерфорд, и её надпись была бы на полкарты)
        const auto = Math.min(spot.size / (name.length * 0.95 + 2), spot.size * 0.12, 120)
        if (own && own.size <= auto * 1.5) add(st.id, own.x, own.y, own.size, own.angle)
        else add(st.id, spot.x, spot.y, auto, spot.angle)
      }
    } else {
      for (const [stateId, info] of computeStateLabels(world, mapDef.id, date)) {
        const st = world.states.find((s) => s.id === stateId)
        if (!st) continue
        const name = resolve(st, date).name
        const own = st.label && mapDef.kind === 'world' && insideOwned(world, mapDef.id, date, stateId, [st.label.x, st.label.y]) ? st.label : null
        const [lx, ly] = own ? [own.x, own.y] : labelPoint(info.ring)
        add(stateId, lx, ly, own ? own.size : Math.min((Math.sqrt(info.area) / Math.max(name.length, 4)) * 1.5, Math.sqrt(info.area) * 0.3), own ? own.angle : 0)
      }
    }
    nameLayer.current?.setNames('states', layers.stateLabels ? drawn : [])
    refreshZoomStyles()
  }, [world.regions, world.states, labelDateKey, layers.stateLabels, mapDef.id, ownersKey, rasterTick])

  // --- провинции: WebGL-слой, режимы карты, наведение, кисть ---
  const mapMode = useStore((s) => s.mapMode)
  const provLayer = useRef<InstanceType<typeof ProvinceRenderer> | null>(null)
    const lutKeys = useRef<(string | null)[]>([])
  // наведение — без состояния React: иначе каждое движение мыши пересобирало таблицу и перерисовывало MapView
  const hoverKeyRef = useRef<string | null>(null)
  const keyNums = useRef<Map<string, number>>(new Map())
  const setHoverKey = (key: string | null): void => {
    if (hoverKeyRef.current === key) return
    hoverKeyRef.current = key
    provLayer.current?.setHover(key ? keyNums.current.get(key) ?? -1 : -1)
  }
  const tipRef = useRef<HTMLDivElement>(null)
  // карта границ: пока её нет, страну не выбрать, поэтому говорим об этом прямо
  const [borders, setBorders] = useState<'wait' | 'ok' | 'fail'>('wait')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapDef.provinceMap) return
    let cancelled = false
    setBorders('wait')
    loadRaster(assetUrl(mapDef.provinceMap)).then((raster) => {
      if (cancelled || !mapRef.current) return
      setBorders('ok')
      rasterRef.current = raster
      if (!map.getPane('provinces')) {
        map.createPane('provinces').style.zIndex = '405'
        map.createPane('provtext').style.zIndex = '445'
        map.getPane('provtext')!.style.pointerEvents = 'none'
      }
      // видеокарта отказала сразу или по дороге — страны рисует запасной слой: выбрать страну можно на любом телефоне
      const flat = (): void => {
        if (cancelled || !mapRef.current) return
        if (provLayer.current) try { map.removeLayer(provLayer.current) } catch { /* слой не успел встать */ }
        provLayer.current = new FlatProvinces(mapDef.width, mapDef.height, raster, { pane: 'provinces' })
        map.addLayer(provLayer.current)
        setRasterTick((t) => t + 1)
      }
      try {
        provLayer.current = new ProvinceRenderer(mapDef.width, mapDef.height, raster.image, { pane: 'provinces', onFail: flat } as L.LayerOptions)
        map.addLayer(provLayer.current)
      } catch (e) {
        console.warn('Слой провинций идёт без видеокарты:', e)
        flat()
      }
      try {
        const names = new NamesLayer({ pane: 'provtext' })
        map.addLayer(names)
        nameLayer.current = names
      } catch (e) {
        console.warn('Названия идут обычными надписями:', e)
      }
      setRasterTick((t) => t + 1)
    }).catch(() => !cancelled && setBorders('fail'))
    return () => {
      cancelled = true
      if (provLayer.current) map.removeLayer(provLayer.current)
      if (nameLayer.current) map.removeLayer(nameLayer.current)
      provLayer.current = null
      nameLayer.current = null
      rasterRef.current = null
    }
  }, [mapDef.id, mapDef.provinceMap, attempt])

  // --- походы армий: маршрут, пройденный путь и знамя армии на нужную дату ---
  const selStateId = selection?.type === 'state' ? selection.id : null
  const armyLayer = useRef<L.LayerGroup | null>(null)
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!map.getPane('armies')) map.createPane('armies').style.zIndex = '640'
    armyLayer.current = L.layerGroup([], { pane: 'armies' }).addTo(map)
    return () => {
      armyLayer.current?.remove()
      armyLayer.current = null
    }
  }, [mapDef.id])
  // армии не пересоздаются на каждом шаге даты, а сдвигаются: при проигрывании истории знамя едет плавно
  const armyShapes = useRef(new Map<string, { route: L.Polyline; shadow: L.Polyline; done: L.Polyline; marker: L.Marker; html: string }>())
  useEffect(() => {
    armyShapes.current.clear()
  }, [mapDef.id, layers.armies, world.armies])
  useEffect(() => {
    const layer = armyLayer.current
    if (!layer) return
    const shapes = armyShapes.current
    if (!layers.armies) {
      layer.clearLayers()
      shapes.clear()
      return
    }
    const box = mapRef.current?.getContainer()
    box?.classList.add('army-glide')
    const glide = setTimeout(() => box?.classList.remove('army-glide'), 400)
    const ll = (p: { x: number; y: number }): L.LatLngExpression => [-p.y, p.x]
    const seen = new Set<string>()
    for (const a of world.armies ?? []) {
      // войско видно, только когда выбрана его страна
      if (a.stateId !== selStateId || a.mapId !== mapDef.id || a.waypoints.length < 2) continue
      const wp = a.waypoints
      const first = wp[0].date, last = wp[wp.length - 1].date
      // знамя видно от выступления до месяца после прихода
      if (date < first || date > last + 60) continue
      seen.add(a.id)
      let i = 0
      while (i < wp.length - 2 && date >= wp[i + 1].date) i++
      const t = Math.max(0, Math.min(1, (date - wp[i].date) / Math.max(1, wp[i + 1].date - wp[i].date)))
      // отрезок похода: проложенный путь по дорогам и местности, если он есть, иначе прямая
      const leg = (k: number): { x: number; y: number }[] =>
        wp[k].path?.length ? wp[k].path!.map(([x, y]) => ({ x, y })) : [wp[k - 1], wp[k]]
      const route = [wp[0], ...wp.slice(1).flatMap((_, k) => leg(k + 1).slice(1))]
      // позиция — на доле t длины текущего отрезка
      const cur = leg(i + 1)
      const lens = cur.slice(1).map((p, k) => Math.hypot(p.x - cur[k].x, p.y - cur[k].y))
      let left = lens.reduce((s, l) => s + l, 0) * t
      let j = 0
      while (j < lens.length - 1 && left > lens[j]) left -= lens[j++]
      const f = lens[j] ? Math.min(1, left / lens[j]) : 0
      const pos = { x: cur[j].x + (cur[j + 1].x - cur[j].x) * f, y: cur[j].y + (cur[j + 1].y - cur[j].y) * f }
      const done = [wp[0], ...wp.slice(1, i + 1).flatMap((_, k) => leg(k + 1).slice(1)), ...cur.slice(1, j + 1), pos]
      // направление движения — по ходу пути
      const nx = date > last ? route[route.length - 1] : cur[j + 1]
      const prev = date > last ? route[route.length - 2] : cur[j]
      const ang = (Math.atan2(nx.y - prev.y, nx.x - prev.x) * 180) / Math.PI
      const marching = date <= last
      const html = `<div class="army ${marching ? 'army-marching' : ''}" style="--c:${a.color}"><div class="army-arrow" style="transform:rotate(${Math.round(ang)}deg)"></div><div class="army-banner"></div><div class="army-name">${escapeHtml(a.name)}</div></div>`
      let s = shapes.get(a.id)
      if (!s) {
        s = {
          route: L.polyline(route.map(ll), { pane: 'armies', color: a.color, weight: 2, opacity: 0.55, dashArray: '6 7', interactive: false }).addTo(layer),
          shadow: L.polyline(done.map(ll), { pane: 'armies', color: '#120d08', weight: 7, opacity: 0.45, interactive: false }).addTo(layer),
          done: L.polyline(done.map(ll), { pane: 'armies', color: a.color, weight: 4, opacity: 0.95, interactive: false }).addTo(layer),
          marker: L.marker(ll(pos), { pane: 'armies', interactive: false, icon: L.divIcon({ className: 'army-wrap', iconSize: [0, 0], html }) }).addTo(layer),
          html
        }
        shapes.set(a.id, s)
        continue
      }
      s.shadow.setLatLngs(done.map(ll))
      s.done.setLatLngs(done.map(ll))
      s.marker.setLatLng(ll(pos))
      if (s.html !== html) {
        // стрелку поворачиваем, не пересоздавая значок, — иначе пропадёт плавный сдвиг
        const el = s.marker.getElement()
        const arrow = el?.querySelector<HTMLElement>('.army-arrow')
        if (arrow) arrow.style.transform = `rotate(${Math.round(ang)}deg)`
        el?.querySelector('.army')?.classList.toggle('army-marching', marching)
        s.html = html
      }
    }
    for (const [id, s] of shapes)
      if (!seen.has(id)) {
        for (const l of [s.route, s.shadow, s.done, s.marker]) l.remove()
        shapes.delete(id)
      }
    return () => clearTimeout(glide)
  }, [world.armies, date, layers.armies, mapDef.id, selStateId])

  // --- путь похода из калькулятора (store.routePreview): линия по областям, начало и конец ---
  const routePreview = useStore((s) => s.routePreview)
  const setRoutePreview = useStore((s) => s.setRoutePreview)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !routePreview || !mapDef.provinceMap) return
    if (!map.getPane('armies')) map.createPane('armies').style.zIndex = '640'
    const ll = routePreview.points.map(([x, y]) => [-y, x] as L.LatLngExpression)
    const layer = L.layerGroup([], { pane: 'armies' }).addTo(map)
    L.polyline(ll, { pane: 'armies', color: '#120d08', weight: 8, opacity: 0.5, interactive: false }).addTo(layer)
    L.polyline(ll, { pane: 'armies', color: routePreview.color, weight: 4, opacity: 0.95, dashArray: '10 6', interactive: false }).addTo(layer)
    const end = routePreview.points.at(-1)!
    L.marker([-end[1], end[0]], { pane: 'armies', interactive: false, icon: L.divIcon({ className: 'army-wrap', iconSize: [0, 0], html: `<div class="army army-base" style="--c:${routePreview.color}"><div class="army-banner"></div><div class="army-name">${escapeHtml(routePreview.label)}</div></div>` }) }).addTo(layer)
    map.fitBounds(L.latLngBounds(ll), { padding: [60, 60] })
    return () => { layer.remove() }
  }, [routePreview, mapDef.id, mapDef.provinceMap])
  useEffect(() => () => setRoutePreview(null), [setRoutePreview])

  // --- пути торговли страны и земли из «Показать на карте» ---
  const tradeMap = useStore((s) => s.tradeMap), mapFocus = useStore((s) => s.mapFocus)
  useEffect(() => {
    const map = mapRef.current
    if (map && tradeMap && mapDef.provinceMap) return drawTrade(map, useStore.getState().world!, tradeMap, date)
  }, [tradeMap, date, mapDef.id, mapDef.provinceMap])
  const centersOn = layers.trade && !tradeMap && !!mapDef.provinceMap
  useEffect(() => {
    const map = mapRef.current
    if (map && centersOn) return drawCenters(map, useStore.getState().world!, date)
  }, [centersOn, date, mapDef.id])
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapFocus?.length || !mapDef.provinceMap) return
    map.fitBounds(L.latLngBounds(mapFocus.map(([x, y]) => [-y, x] as L.LatLngExpression)), { padding: [90, 90], maxZoom: 1 })
    useStore.setState({ mapFocus: null })
  }, [mapFocus, mapDef.id, mapDef.provinceMap])

  // --- герой игрока без страны (сайт, личная ссылка): портрет там, где он сейчас ---
  const hero = useHero((s) => s.hero), heroNear = useHero((s) => s.near)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !hero?.карта || mapDef.kind !== 'world') return
    if (!map.getPane('armies')) map.createPane('armies').style.zIndex = '640'
    const at = toLL([hero.карта.x, hero.карта.y])
    const m = L.marker(at, { pane: 'armies', title: hero.имя, icon: L.divIcon({ className: 'army-wrap', iconSize: [0, 0], html: `<div class="hero-pin">${hero.портрет ? `<img src="${hero.портрет}" alt="">` : ''}<span>${escapeHtml(hero.имя)}</span></div>` }) }).addTo(map)
    m.on('click', () => useStore.getState().setView('hero'))
    if (heroNear) { map.setView(at, 0.6, { animate: false }); useHero.setState({ near: 0 }) }
    return () => { m.remove() }
  }, [hero, mapDef.id, mapDef.kind])

  // --- места базирования войск выбранной страны (военная система, base.military): знамя на области базы ---
  const baseLayer = useRef<L.LayerGroup | null>(null)

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!map.getPane('armies')) map.createPane('armies').style.zIndex = '640'
    baseLayer.current?.remove()
    baseLayer.current = null
    const st = selStateId ? world.states.find((s) => s.id === selStateId) : undefined
    const mil = st && existsAt(st, date) ? milAt(st.base.military, date) : undefined
    if (!mil || !mapDef.provinceMap || !layers.armies) return
    const layer = L.layerGroup([], { pane: 'armies' }).addTo(map)
    baseLayer.current = layer
    const fById = new Map(mil.formations.map((f) => [f.id, f]))
    const menOf = new Map(mil.companies.map((c) => [c.id, c.men]))
    const men = (id: string): number => { const f = fById.get(id); if (!f) return 0; return (f.companies ?? []).reduce((s, c) => s + (menOf.get(c) ?? 0), 0) + f.children.reduce((s, c) => s + men(c), 0) }
    const byProv = new Map<number, { id: string; name: string; men: number; level: string }[]>()
    const parentOf = new Map<string, string>()
    for (const f of mil.formations) for (const ch of f.children) parentOf.set(ch, f.id)
    for (const f of mil.formations) if (f.base != null && f.level !== 'battalion') (byProv.get(f.base) ?? byProv.set(f.base, []).get(f.base)!).push({ id: f.id, name: f.name, men: men(f.id), level: f.level })
    const provById = new Map((world.provinces ?? []).map((p) => [p.id, p]))
    const color = st!.base.color || '#b08840'
    // гарнизоны батальонов — малые точки без подписи
    for (const f of mil.formations) {
      if (f.level !== 'battalion' || f.base == null || byProv.has(f.base)) continue
      const p = provById.get(f.base)
      if (!p) continue
      const parent = mil.formations.find((x) => x.children.includes(f.id))
      L.marker([-p.y, p.x], { pane: 'armies', title: `${p.name}: гарнизон — ${f.name}${parent ? `, ${parent.name}` : ''} (${men(f.id).toLocaleString('ru-RU')})`, icon: L.divIcon({ className: 'army-wrap army-base-wrap', iconSize: [0, 0], html: `<div class="army-post" style="--c:${color}"></div>` }) }).addTo(layer)
    }
    // флот: якорь в каждом порту, где стоят эскадры
    const ports = new Map<number, { name: string; count: number; merchant?: boolean }[]>()
    for (const s of mil.navy?.squadrons ?? []) if (s.base != null && s.count > 0) (ports.get(s.base) ?? ports.set(s.base, []).get(s.base)!).push(s)
    for (const [pid, list] of ports) {
      const p = provById.get(pid)
      if (!p) continue
      const warships = list.reduce((n, s) => n + (s.merchant ? 0 : s.count), 0)
      const merchants = list.reduce((n, s) => n + (s.merchant ? s.count : 0), 0)
      const counts = [warships && `${warships} воен.`, merchants && `${merchants} торг.`].filter(Boolean).join(' · ')
      const title = `${p.name}: ${list.map((s) => `${s.name} (${s.count}, ${s.merchant ? 'торговая' : 'военная'})`).join(', ')}`
      L.marker([-p.y, p.x], { pane: 'armies', title, icon: L.divIcon({ className: 'army-wrap army-base-wrap', iconSize: [0, 0], html: `<div class="navy-anchor" style="--c:${color}">${warships ? emblemHtml('anchor') : '▣'}<b>${counts}</b></div>` }) }).addTo(layer)
    }
    for (const [pid, list] of byProv) {
      const p = provById.get(pid)
      if (!p) continue
      list.sort((a, b) => b.men - a.men)
      // численность места — без двойного счёта: полк внутри армии, стоящей там же, не прибавляется
      const here = new Set(list.map((x) => x.id))
      const inside = (id: string): boolean => { let p = parentOf.get(id); while (p) { if (here.has(p)) return true; p = parentOf.get(p) } return false }
      const total = list.filter((x) => !inside(x.id)).reduce((s, x) => s + x.men, 0)
      const main = list.find((x) => x.level === 'army') ?? list[0]
      // подписи — только у армий и корпусов; полки — малые знамёна с подсказкой, чтобы не налезали
      const big = list.some((x) => x.level === 'army' || x.level === 'corps')
      const label = big ? `<div class="army-name">${escapeHtml(main.name)}${list.length > 1 ? ` +${list.length - 1}` : ''}<small>${total.toLocaleString('ru-RU')} чел.</small></div>` : ''
      const html = `<div class="army army-base${big ? '' : ' army-base-small'}" style="--c:${color}"><div class="army-banner"></div>${label}</div>`
      const title = `${p.name}: ${list.map((x) => `${x.name} (${x.men.toLocaleString('ru-RU')})`).join(', ')}`
      L.marker([-p.y, p.x], { pane: 'armies', title, icon: L.divIcon({ className: 'army-wrap army-base-wrap', iconSize: [0, 0], html }) }).addTo(layer)
    }
    return () => { layer.remove(); if (baseLayer.current === layer) baseLayer.current = null }
  }, [selStateId, world.states, world.provinces, mapDef.id, mapDef.provinceMap, layers.armies, date])

  // --- объёмные поселения ---
  const settleLayer = useRef<InstanceType<typeof SettlementRenderer> | null>(null)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapDef.provinceMap) return
    if (!map.getPane('settlements')) {
      map.createPane('settlements').style.zIndex = '444'
      map.getPane('settlements')!.style.pointerEvents = 'none'
    }
    settleLayer.current = new SettlementRenderer({ pane: 'settlements' })
    map.addLayer(settleLayer.current)
    return () => {
      if (settleLayer.current) map.removeLayer(settleLayer.current)
      settleLayer.current = null
    }
  }, [mapDef.id, mapDef.provinceMap])
  // от даты значкам нужно только «какие места видны и какого они типа» — пока это не меняется, не пересобираем
  const placesDateKey = useMemo(
    () =>
      world.places
        .filter((pl) => pl.mapId === mapDef.id && placeVisible(pl, date))
        .map((pl) => `${pl.id}:${pl.model ?? resolve(pl, date).type}`)
        .join('|'),
    [world.places, mapDef.id, date]
  )
  // ступень роста каждого города: пока ни один не изменился, карту не трогаем
  const growthKey = useMemo(() => {
    if (!provinces || date >= world.calendar.present) return ''
    let k = ''
    for (const p of provinces) if (p.settlement) k += String.fromCharCode(66 + miniLevel(growthAt(p.settlement.founded, world.calendar.present, date, p.cityMapId ?? `p${p.id}`)))
    return k
  }, [provinces, date, world.calendar.present])
  useEffect(() => {
    const layer = settleLayer.current
    if (!layer) return
    if (!layers.models) {
      layer.setItems([])
      return
    }
    const items: SettlementItem[] = []
    const sea = rasterRef.current
    const wetAt = (x: number, y: number) => (sea ? (dx: number, dy: number): boolean => !provinceAt(sea, mapDef.width, mapDef.height, x + dx, y + dy) : undefined)
    const present = world.calendar.present
    const planOf = new Map(world.maps.filter((m) => m.plan).map((m) => [m.id, m.plan!]))
    for (const p of provinces ?? [])
      if (p.settlement) {
        const g = growthAt(p.settlement.founded ?? foundedOf(world, p.cityMapId), present, date, p.cityMapId ?? `p${p.id}`)
        if (g < 0) continue // города ещё нет
        items.push({
          x: p.settlement.x,
          y: p.settlement.y,
          type: typeAt(p.settlement.type, g),
          g,
          id: p.cityMapId,
          culture: p.culture,
          variant: p.id,
          key: `prov:${p.id}`,
          wet: wetAt(p.settlement.x, p.settlement.y),
          plan: p.cityMapId ? planOf.get(p.cityMapId) : undefined,
          terrain: p.terrain,
          // в горах и снегах — маленькие хутора
          scale: p.terrain === 4 || p.terrain === 5 ? 0.8 : 1
        })
      }
    const raster = rasterRef.current
    const byId = new Map((provinces ?? []).map((p) => [p.id, p]))
    const { townOf } = townPois(world)
    for (const pl of world.places) {
      if (pl.mapId !== mapDef.id || !placeVisible(pl, date)) continue
      const type = (pl.model as SettlementType | undefined) ?? PLACE_MODEL[resolve(pl, date).type]
      if (!type) continue
      // точка интереса внутри города: описание у самого города, второй модели рядом не ставим
      if (townOf.has(pl.id)) continue
      const pid = raster ? provinceAt(raster, mapDef.width, mapDef.height, pl.x, pl.y) : 0
      // столица или город на месте поселения провинции — та же миниатюра по плану
      const pv = byId.get(pid)
      const near = pv?.settlement && pv.cityMapId && Math.hypot(pv.settlement.x - pl.x, pv.settlement.y - pl.y) < 40 ? pv.cityMapId : undefined
      const mapOf = pl.innerMapId ?? near
      const g = mapOf ? growthOf(world, mapOf, date) : 1
      if (g < 0) continue
      const plan = planOf.get(pl.innerMapId ?? '') ?? (near ? planOf.get(near) : undefined)
      items.push({ x: pl.x, y: pl.y, type: typeAt(type, g), g, id: mapOf, culture: pv?.culture ?? 'imperial', variant: pl.id.length * 7 + pl.id.charCodeAt(0), key: `place:${pl.id}`, wet: wetAt(pl.x, pl.y), plan, terrain: pv?.terrain, minZoom: isPoi(resolve(pl, date).type) ? POI_ZOOM : undefined })
    }
    layer.setItems(items)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rasterTick, provinces, world.places, placesDateKey, growthKey, layers.models, mapDef.id, world.maps])

  // названия городов и мест: размер в единицах карты, у столиц — по размеру страны
  const townNames = useMemo(() => {
    if (!provinces) return []
    const { townOf } = townPois(world)
    const big = new Map(world.states.filter((st) => st.label && existsAt(st, date)).map((st) => [resolve(st, date).capitalId, st.label!.size]))
    const out: MapName[] = []
    for (const p of world.places) {
      if (p.mapId !== mapDef.id || !placeVisible(p, date) || !cityExists(world, p.innerMapId, date) || townOf.has(p.id)) continue
      const f = resolve(p, date), meta = PLACE_TYPES[f.type] ?? PLACE_TYPES.landmark
      if (!layers[meta.group as 'cities' | 'settlements' | 'poi']) continue
      const model = (p.model as SettlementType | undefined) ?? PLACE_MODEL[f.type], body = model && layers.models ? SPRITE_LOGICAL * SETTLEMENT_SCALE[model] : 14
      const size = f.type === 'capital' ? Math.max(16, Math.min(30, 10 + (big.get(p.id) ?? 30) * 0.13)) : meta.group === 'cities' ? 14 : meta.group === 'settlements' ? 12 : 8
      const under = p.y + body * 0.2 + size * 0.5, over = p.y - body * 0.42 - size * 0.4
      out.push({ id: 'pl:' + p.id, x: p.x, y: under, alt: [under, over], text: f.name, size, color: f.type === 'capital' ? '#f3d692' : f.type === 'battle' ? '#ffd2b0' : '#fbf3df', italic: f.type === 'battle', from: meta.group === 'cities' ? 10 : 12, to: 150, rank: f.type === 'capital' ? 2 : meta.group === 'poi' ? 4 : 3 })
    }
    return out
  }, [world, provinces, date, mapDef.id, layers.cities, layers.settlements, layers.poi, layers.models])
  const townKey = useMemo(() => townNames.map((t) => `${t.id}${t.text}${t.x},${t.y},${t.size}`).join('|'), [townNames])
  useEffect(() => {
    nameLayer.current?.setNames('towns', townNames)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [townKey, rasterTick])

  // таблица цветов: дата, режим, выделение (наведение — отдельно, uniform в шейдере).
  // От даты зависят только политический режим, религии и выделенная страна (её провинции на дату);
  // в остальных режимах при «время идёт» таблицу не пересобираем
  const lutDate =
    mapMode === 'political' || mapMode === 'religions' || selection?.type === 'state' ? date : null
  useEffect(() => {
    if (!provLayer.current || !provinces) return
    const { data, width, keys, keyNums: nums } = buildLut(
      {
        world,
        date,
        mode: mapMode,
        selectedProvince: selection?.type === 'province' ? selection.id : null,
        selectedState: selection?.type === 'state' ? selection.id : null
      },
      owners
    )
    lutKeys.current = keys
    keyNums.current = nums
    provLayer.current.setLut(data, width, LUT_ROWS, date)
    provLayer.current.setHover(hoverKeyRef.current ? nums.get(hoverKeyRef.current) ?? -1 : -1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rasterTick, lutDate, world.states, mapMode, selection, provinces])

  // вид слоя: заливка, границы, линии провинций при приближении
  useEffect(() => {
    // считается от живого масштаба в каждом кадре: заливка не меняется скачком, когда карта остановилась
    const apply = (): void => {
    const zoom = mapRef.current?.getZoom() ?? 0
    provLayer.current?.setView({
      // вблизи политические цвета тают, чтобы были видны горы, леса и реки
      // вблизи заливка почти исчезает (как у Paradox): остаются границы и лёгкое свечение, видна сама земля
      opacity: (mapMode === 'political' ? (layers.political ? layers.politicalOpacity : 0) : 0.62) * (zoom <= -1 ? 1 : zoom >= 0.8 ? 0.12 : 1 - 0.88 * ((zoom + 1) / 1.8)),
      borders: layers.borders || mapMode !== 'political',
      provLines: mapMode === 'provinces' ? 0.8 : zoom >= 0.5 ? Math.min(0.7, zoom - 0.5) : 0,
      glowPx: mapMode === 'political' ? 8 + 10 * Math.min(1, Math.max(0, zoom + 2) / 3) : 4
    })
    }
    liveView.current = apply
    apply()
  }, [rasterTick, layers.political, layers.politicalOpacity, layers.borders, mapMode])

  // подписи провинций, областей, регионов
  useEffect(() => {
    if (!nameLayer.current || !provinces) return
    const admin = world.adminRegions ?? []
    const labels: MapName[] = []
    const centers = new Map<string, { x: number; y: number; w: number }>()
    const areaToRegion = new Map(admin.filter((a) => a.level === 'area').map((a) => [a.id, a.parentId ?? '']))
    const regionToCont = new Map(admin.filter((a) => a.level === 'region').map((a) => [a.id, a.parentId ?? '']))
    const acc = (id: string, p: { x: number; y: number; px: number }): void => {
      const c = centers.get(id) ?? { x: 0, y: 0, w: 0 }
      c.x += p.x * p.px; c.y += p.y * p.px; c.w += p.px
      centers.set(id, c)
    }
    for (const p of provinces) {
      acc(p.areaId, p)
      const r = areaToRegion.get(p.areaId) ?? ''
      acc(r, p)
      acc(regionToCont.get(r) ?? '', p)
    }
    const at = (id: string): { x: number; y: number } => { const c = centers.get(id)!; return { x: c.x / c.w, y: c.y / c.w } }
    if (mapMode === 'regions' || mapMode === 'continents') {
      for (const a of admin) {
        if (a.level !== (mapMode === 'regions' ? 'region' : 'continent') || !centers.get(a.id)) continue
        labels.push({ ...at(a.id), id: 'ad:' + a.id, text: a.name, size: a.level === 'region' ? 70 : 200, color: '#fff4dc', caps: true, from: 8, to: 110, rank: 0 })
      }
    }
    if (mapMode === 'areas' || mapMode === 'provinces') {
      for (const a of admin) {
        if (a.level !== 'area' || !centers.get(a.id)) continue
        labels.push({ ...at(a.id), id: 'ad:' + a.id, text: a.name, size: 30, color: '#fff4dc', italic: true, from: 9, to: 80, rank: 0 })
      }
    }
    // места автора (города, крепости) подписаны сами — название провинции рядом с ними не дублируем
    const own = world.places.filter((pl) => pl.mapId === mapDef.id)
    for (const p of provinces) {
      const st = p.settlement
      const x = st?.x ?? p.x
      const y = st ? st.y + SPRITE_LOGICAL * SETTLEMENT_SCALE[st.type] * 0.22 : p.y
      if (own.some((pl) => Math.abs(pl.x - x) < 40 && Math.abs(pl.y - y) < 30)) continue
      if (p.settlement?.founded != null && date < p.settlement.founded) continue
      labels.push({ id: 'pr:' + p.id, x, y, text: p.name, size: 11, color: '#f3ead2', from: 9.5, to: 130, rank: 5 })
    }
    nameLayer.current.setNames('provinces', labels)
  }, [rasterTick, provinces, world.adminRegions, world.places, mapMode])

  // наведение, выбор и кисть по провинциям
  useEffect(() => {
    const map = mapRef.current
    if (!map || !provinces) return
    const byId = new Map(provinces.map((p) => [p.id, p]))
    let painting = false
    let first = true
    const painted = new Set<number>()
    const pick = (ll: L.LatLng): number => {
      const r = rasterRef.current
      if (!r) return 0
      const [x, y] = fromLL(ll)
      return provinceAt(r, mapDef.width, mapDef.height, x, y)
    }
    const paint = (id: number, e: L.LeafletMouseEvent): void => {
      const s = useStore.getState()
      if (s.tool.kind !== 'paint' || !id) return
      const target = s.tool.stateId
      const ev = e.originalEvent as MouseEvent
      const src = byId.get(id)!
      const admin = s.world!.adminRegions ?? []
      const regionOf = (areaId: string): string => admin.find((a) => a.id === areaId)?.parentId ?? ''
      const group = ev.shiftKey
        ? provinces.filter((p) => p.areaId === src.areaId)
        : ev.ctrlKey
          ? provinces.filter((p) => regionOf(p.areaId) === regionOf(src.areaId))
          : [src]
      const ids = group.map((p) => p.id).filter((pid) => !painted.has(pid))
      if (!ids.length) return
      ids.forEach((pid) => painted.add(pid))
      const at = s.editMode === 'dated' ? s.date : null
      s.mutate(
        (w) => {
          for (const pid of ids) {
            const pr = w.provinces!.find((q) => q.id === pid)!
            if (at === null) pr.owners = [[null, target], ...pr.owners.filter((o) => o[0] !== null)]
            else {
              const i = pr.owners.findIndex((o) => o[0] === at)
              if (i >= 0) pr.owners[i][1] = target
              else {
                pr.owners.push([at, target])
                pr.owners.sort((a, b) => (a[0] ?? -Infinity) - (b[0] ?? -Infinity))
              }
            }
          }
        },
        { skipHistory: !first }
      )
      first = false
    }
    let raf = 0
    const onMove = (e: L.LeafletMouseEvent): void => {
      if (painting) paint(pick(e.latlng), e)
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const id = pick(e.latlng)
        const key = id ? lutKeys.current[id] ?? null : null
        setHoverKey(key)
        const tip = tipRef.current
        if (!tip) return
        // на телефоне подсказки под пальцем нет: касание не уводит «мышь», и подсказка зависала бы на экране
        if (!id || coarse) {
          tip.style.display = 'none'
          return
        }
        const s = useStore.getState()
        const p = byId.get(id)!
        const o = ownerAt(p, s.date)
        const st = s.world!.states.find((x) => x.id === o)
        const area = s.world!.adminRegions?.find((a) => a.id === p.areaId)
        tip.innerHTML = `<b>${escapeHtml(p.name)}</b><span>${escapeHtml(area?.name ?? '')}</span><span class="tip-owner">${escapeHtml(st ? resolve(st, s.date).name : 'Ничья земля')}</span>`
        tip.style.display = 'flex'
        tip.style.left = `${e.containerPoint.x + 16}px`
        tip.style.top = `${e.containerPoint.y + 14}px`
      })
    }
    const onOut = (): void => {
      setHoverKey(null)
      if (tipRef.current) tipRef.current.style.display = 'none'
    }
    const onDown = (e: L.LeafletMouseEvent): void => {
      const s = useStore.getState()
      if (s.tool.kind !== 'paint' || (e.originalEvent as MouseEvent).button !== 0) return
      painting = true
      first = true
      painted.clear()
      paint(pick(e.latlng), e)
    }
    const onUp = (): void => {
      painting = false
    }
    const coarse = window.matchMedia('(pointer: coarse)').matches
    map.on('mousemove', onMove)
    map.on('mouseout', onOut)
    map.on('mousedown', onDown)
    window.addEventListener('mouseup', onUp)
    return () => {
      map.off('mousemove', onMove)
      map.off('mouseout', onOut)
      map.off('mousedown', onDown)
      window.removeEventListener('mouseup', onUp)
      cancelAnimationFrame(raf)
      // ушли с карты мира (например, открыли план города) — подсказка с названием провинции не должна остаться висеть
      if (tipRef.current) tipRef.current.style.display = 'none'
      setHoverKey(null)
    }
  }, [provinces, mapDef.id])

  // кисть: карту не таскаем, пока рисуем
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (tool.kind === 'paint' && provinces) map.dragging.disable()
    else map.dragging.enable()
  }, [tool.kind, provinces])

  // --- подписи географии ---
  useEffect(() => {
    const layer = g.current!.geo
    layer.clearLayers()
    geoEls.current = []
    const selLabel = selection?.type === 'label' ? selection.id : null
    for (const lb of world.mapLabels ?? []) {
      if (lb.mapId !== mapDef.id) continue
      const sel = lb.id === selLabel
      const icon = L.divIcon({
        className: 'geo-label-wrap',
        html: `<div class="geo-label geo-${lb.kind} ${sel ? 'geo-selected' : ''}" style="--angle:${lb.angle}deg">${escapeHtml(lb.text)}</div>`,
        iconSize: [0, 0]
      })
      const m = L.marker(toLL([lb.x, lb.y]), { icon, pane: 'geo', keyboard: false, draggable: sel && tool.kind === 'select' && useStore.getState().masterMode })
      m.on('click', (e) => {
        L.DomEvent.stop(e)
        const s = useStore.getState()
        if (s.tool.kind === 'select') s.select({ type: 'label', id: lb.id })
        else handleMapClick(e.latlng)
      })
      m.on('dragend', () => {
        const [x, y] = fromLL(m.getLatLng())
        useStore.getState().mutate((w) => {
          const l = w.mapLabels?.find((q) => q.id === lb.id)
          if (l) Object.assign(l, { x, y })
        })
      })
      m.addTo(layer)
      const el = m.getElement()?.querySelector('.geo-label') as HTMLElement | null
      if (el) geoEls.current.push({ el, units: lb.size })
    }
    nameLayer.current?.setNames('geo', layers.geoLabels ? (world.mapLabels ?? []).filter((l) => l.mapId === mapDef.id && l.id !== selLabel).map(geoName) : [])
    refreshZoomStyles()
  }, [world.mapLabels, mapDef.id, selection, tool.kind, layers.geoLabels, rasterTick])

  // --- места ---
  useEffect(() => {
    const group = g.current!.places
    const seen = new Set<string>()
    const selPlace = selection?.type === 'place' ? selection.id : null
    const { townOf } = townPois(world)
    for (const p of world.places) {
      if (p.mapId !== mapDef.id || !placeVisible(p, date) || !cityExists(world, p.innerMapId, date)) continue
      // места внутри города открываются из его карточки и плана; выбранное показываем, чтобы его можно было найти и передвинуть
      if (townOf.has(p.id) && p.id !== selPlace) continue
      seen.add(p.id)
      const f = resolve(p, date)
      const meta = PLACE_TYPES[f.type] ?? PLACE_TYPES.landmark
      const selected = p.id === selPlace
      const key = `${f.name}|${f.type}|${selected}|${p.innerMapId ?? ''}|${p.x},${p.y}|${tool.kind}|${layers.models}`
      const existing = placeMarkers.current.get(p.id)
      if (existing && existing.key === key) continue
      existing?.marker.remove()
      const modelled = layers.models && Boolean(PLACE_MODEL[f.type]) && Boolean(mapDef.provinceMap)
      const html = `<div class="pm pm-${f.type} ${selected ? 'pm-selected' : ''} ${p.innerMapId ? 'pm-hasmap' : ''} ${modelled ? 'pm-model' : ''}" style="--s:${meta.size}px">
        <span class="pm-icon"><svg viewBox="0 0 24 24" width="${meta.size * 0.62}" height="${meta.size * 0.62}"><path d="${meta.glyph}"/></svg></span>
        <span class="pm-name">${escapeHtml(f.name)}</span></div>`
      const marker = L.marker(toLL([p.x, p.y]), {
        icon: L.divIcon({ className: 'pm-wrap', html, iconSize: [meta.size, meta.size], iconAnchor: [meta.size / 2, meta.size / 2] }),
        draggable: selected && tool.kind === 'select' && useStore.getState().masterMode,
        riseOnHover: true,
        zIndexOffset: meta.group === 'cities' ? 1000 : 0
      })
      marker.on('click', (e) => {
        L.DomEvent.stop(e)
        const s = useStore.getState()
        if (s.tool.kind !== 'select') return handleMapClick(e.latlng)
        // второй тап по уже выбранному месту — сразу открыть его план (двойной тап на телефоне ненадёжен)
        const sel = s.selection
        if (sel?.type === 'place' && sel.id === p.id && p.innerMapId) s.openMap(p.innerMapId)
        else s.select({ type: 'place', id: p.id })
      })
      marker.on('dblclick', (e) => {
        L.DomEvent.stop(e)
        if (p.innerMapId) useStore.getState().openMap(p.innerMapId)
      })
      marker.on('dragend', () => {
        const [x, y] = fromLL(marker.getLatLng())
        useStore.getState().mutate((w) => {
          const pl = w.places.find((q) => q.id === p.id)
          if (pl) Object.assign(pl, { x, y })
        })
      })
      marker.addTo(group)
      placeMarkers.current.set(p.id, { marker, show: undefined, compact: undefined, minZoom: selected ? -99 : mapDef.kind === 'world' && meta.group === 'poi' ? POI_ZOOM : meta.minZoom, group: meta.group, key })
    }
    for (const [id, pm] of placeMarkers.current) {
      if (!seen.has(id)) {
        pm.marker.remove()
        placeMarkers.current.delete(id)
      }
    }
    refreshZoomStyles()
  }, [world.places, date, mapDef.id, selection, tool.kind, layers.cities, layers.settlements, layers.poi, layers.models])

  // --- Стена Отчаяния: сплошная линия через Поющие Камни, разрыв у Пролома ---
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const pts = world.places
      .filter((p) => p.mapId === mapDef.id && /^lore-el-(stone-|breach)/.test(p.id) && placeVisible(p, date))
      .sort((a, b) => a.x - b.x)
    if (pts.length < 2) return
    let ov: L.ImageOverlay | null = null
    // 3D-модель стены рендерится один раз в картинку и лежит на карте, масштабируясь вместе с ней
    const t = window.setTimeout(() => {
      try {
        const img = wallImage(
          pts.map((p) => [p.x, p.y] as [number, number]),
          pts.slice(0, -1).map((a, i) => a.id.includes('breach') || pts[i + 1].id.includes('breach'))
        )
        ov = L.imageOverlay(img.url, L.latLngBounds(toLL([img.x0, img.y0]), toLL([img.x1, img.y1])), { pane: 'geo', interactive: false }).addTo(map)
      } catch (e) {
        console.warn('Стена: 3D не получилось', e)
      }
    }, 300)
    return () => { clearTimeout(t); ov?.remove() }
  }, [world.places, date, mapDef.id])

  // --- Серебряная Ива: огромное дерево над Анорланте, видно издалека ---
  useEffect(() => {
    const map = mapRef.current
    const w = world.places.find((p) => p.id === 'lore-el-willow' && p.mapId === mapDef.id && placeVisible(p, date))
    if (!map || !w) return
    let spr: { url: string; ax: number; ay: number }
    try {
      spr = willowSprite()
    } catch (e) {
      console.warn('Ива: 3D не получилось', e)
      return
    }
    // Ива — 3D-модель, лежащая на карте: постоянный размер в единицах карты (как Стена),
    // растёт и уменьшается вместе с картой, без скачков при зуме. Корень — в точке (ax, ay) картинки.
    const S = WILLOW_SIZE
    const ov = L.imageOverlay(
      spr.url,
      L.latLngBounds(toLL([w.x - S * spr.ax, w.y - S * spr.ay]), toLL([w.x + S * (1 - spr.ax), w.y + S * (1 - spr.ay)])),
      { pane: 'geo', interactive: false, className: 'willow-model' }
    ).addTo(map)
    return () => { ov.remove() }
  }, [world.places, date, mapDef.id])

  // --- правка вершин выбранного участка ---
  const region =selection?.type === 'region' ? world.regions.find((r) => r.id === selection.id && r.mapId === mapDef.id) : undefined
  const vertexCount = region ? region.rings.reduce((s, r) => s + r.length, 0) : 0
  const vertexEdit = useStore((s) => s.vertexEdit)
  useEffect(() => {
    const layer = g.current!.edit
    layer.clearLayers()
    if (!region || !vertexEdit || tool.kind !== 'select' || vertexCount > MAX_HANDLES) return
    const rings = region.rings.map((r) => r.map((p) => [...p] as XY))
    const redraw = (): void => {
      polys.current.get(region.id)?.poly.setLatLngs(rings.map((ring) => [ring.map(toLL)]))
    }
    const commit = (): void =>
      useStore.getState().mutate((w) => {
        const r = w.regions.find((x) => x.id === region.id)
        if (r) r.rings = rings
      })
    const handleIcon = L.divIcon({ className: 'vertex-handle', iconSize: [10, 10] })
    const midIcon = L.divIcon({ className: 'vertex-mid', iconSize: [8, 8] })
    rings.forEach((ring, ri) => {
      ring.forEach((pt, vi) => {
        const m = L.marker(toLL(pt), { icon: handleIcon, draggable: true, keyboard: false, zIndexOffset: 2000 })
        m.on('drag', () => {
          rings[ri][vi] = fromLL(m.getLatLng())
          redraw()
        })
        m.on('dragend', commit)
        m.on('click', (e) => {
          L.DomEvent.stop(e)
          if ((e.originalEvent as MouseEvent).altKey && ring.length > 3) {
            ring.splice(vi, 1)
            commit()
          }
        })
        m.addTo(layer)
        const next = ring[(vi + 1) % ring.length]
        const mid: XY = [(pt[0] + next[0]) / 2, (pt[1] + next[1]) / 2]
        L.marker(toLL(mid), { icon: midIcon, keyboard: false, zIndexOffset: 1900 })
          .on('click', (e) => {
            L.DomEvent.stop(e)
            ring.splice(vi + 1, 0, mid)
            commit()
          })
          .addTo(layer)
      })
    })
  }, [region?.id, region?.rings, tool.kind, vertexEdit])

  // приблизиться к выбранному
  useEffect(() => {
    const map = mapRef.current
    if (!map || selection?.type !== 'place') return
    const p = world.places.find((x) => x.id === selection.id)
    if (p && p.mapId === mapDef.id && !map.getBounds().pad(-0.15).contains(toLL([p.x, p.y]))) map.panTo(toLL([p.x, p.y]))
  }, [selection])

  return (
    <div className="map-shell">
      <div ref={divRef} className="map-canvas" />
      <div ref={tipRef} className="prov-tip" />
      {tradeMap && mapDef.provinceMap && <TradeLegend id={tradeMap} />}
      {centersOn && <CenterCard />}
      {view3d && mapDef.plan && !unborn && grown >= 0 && <City3D key={`${mapDef.id}:${grown}:${cityOwner(world, mapDef.id, date) ?? ''}`} mapDef={mapDef} grown={grown} mode={view3d} setMode={setView3d} />}
      {unborn && (
        <div className="city-unborn">
          <b>{mapDef.name.replace(/ — план города$/, '')}</b>
          <p>Города ещё нет. Первые дома поставят {formatDate(world.calendar, founded)}</p>
          <div>
            <button type="button" onClick={() => useStore.getState().setDate(founded!)}>К основанию</button>
            <button type="button" onClick={() => (useStore.getState().mapBack.length ? useStore.getState().mapGoBack() : openMap('world'))}>На карту мира</button>
          </div>
        </div>
      )}
      {mapDef.kind !== 'world' && (() => {
        // назад — на карту, где стоит место с этой картой (здание → город → мир)
        const owner = world.places.find((p) => p.innerMapId === mapDef.id)
        // если пришли откуда-то (карта, карточка страны) — туда и возвращаемся
        const from = useStore.getState().mapBack.at(-1)
        const parent = world.maps.find((m) => m.id === (from?.mapId ?? owner?.mapId)) ?? world.maps.find((m) => m.kind === 'world')!
        const label = from?.stateCardOpen
          ? (world.states.find((s) => s.id === from.stateCardOpen)?.base.name ?? 'Назад')
          : parent.kind === 'world' ? 'Карта мира' : parent.name.replace(/ — план города$/, '')
        return (
          <div className="map-breadcrumb">
            <button onClick={() => (from ? useStore.getState().mapGoBack() : openMap(parent.id))}>← {label}</button>
            <span>{mapDef.name}</span>
            {founded != null && !unborn && grown < 0.995 && plan?.id === mapDef.id && <span className="city-age">{stageName(grown, plan.buildings.length)}, домов: {plan.buildings.length}</span>}
            {mapDef.kind === 'city' && townAbout(world, mapDef.id) && (
              <button className={about ? 'on' : ''} aria-pressed={about} onClick={toggleAbout}>О городе</button>
            )}
            {mapDef.kind === 'city' && mapDef.plan && !unborn && <button className={growing ? 'on' : ''} aria-pressed={growing} onClick={() => { setGrowing(!growing); setGrowAt(null) }}>Как рос</button>}
            {mapDef.plan && (
              <span className="map-view-switch">
                <button className={!view3d ? 'on' : ''} onClick={() => setView3d(null)}>Карта</button>
                <button className={view3d === 'orbit' ? 'on' : ''} onClick={() => setView3d('orbit')}>3D</button>
                <button className={view3d === 'walk' ? 'on' : ''} onClick={() => setView3d('walk')}>Прогулка</button>
              </span>
            )}
          </div>
        )
      })()}
      {growing && !unborn && view3d !== 'walk' && mapDef.plan && <CityGrowth map={mapDef} heavy={!!view3d} at={growAt} onChange={setGrowAt} onClose={() => setGrowing(false)} />}
      {mapDef.kind === 'city' && !view3d && !growing && <TownAbout mapId={mapDef.id} open={about} />}
      {tool.kind === 'draw' && (
        <div className="map-hint">
          Кликайте по карте, чтобы ставить точки границы ({drawCount}). Двойной клик, Enter или клик по первой точке завершают
          участок. Backspace убирает последнюю точку, Esc отменяет.
        </div>
      )}
      {tool.kind === 'paint' && <div className="map-hint">Кликайте по участкам, чтобы передать их выбранному государству.</div>}
      {tool.kind === 'label' && <div className="map-hint">Кликните по карте, чтобы поставить подпись: море, хребет, реку, лес или землю.</div>}
      {tool.kind === 'place' && <div className="map-hint">Кликните по карте, чтобы поставить метку: «{PLACE_TYPES[tool.placeType].label}».</div>}
      {region && vertexEdit && tool.kind === 'select' && vertexCount <= MAX_HANDLES && (
        <div className="map-hint subtle">Тяните вершины. Клик по полупрозрачной точке добавляет вершину, Alt+клик удаляет.</div>
      )}
      {mapDef.provinceMap && borders === 'wait' && <div className="map-hint map-hint-wait">Загружаю границы стран…</div>}
      {mapDef.provinceMap && borders === 'fail' && <button className="map-hint map-hint-fail" onClick={() => setAttempt((n) => n + 1)}>Границы стран не загрузились. Нажмите, чтобы повторить</button>}
      <div className="zoom-indicator">×{Math.pow(2, zoom).toFixed(2)}</div>
    </div>
  )
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16)
  const f = (v: number): number => Math.max(0, Math.min(255, Math.round(v + (amt < 0 ? v * amt : (255 - v) * amt))))
  const r = f((n >> 16) & 255)
  const g = f((n >> 8) & 255)
  const b = f(n & 255)
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}
