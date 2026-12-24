import L from 'leaflet'

/**
 * Живая карта: слои перерисовываются в каждом кадре движения, а не после того, как карту отпустили.
 * Холст всегда ровно по окну, поэтому пустых краёв не бывает и всё стоит на своём месте.
 */

/** Во время движения холст можно рисовать грубее; коэффициент сам подстраивается под видеокарту */
export const pace = {
  moving: false,
  quality: 1,
  slow: 0,
  frame(ms: number): void {
    if (ms > 250) return // вкладку прятали
    this.slow += ((ms > 24 ? 1 : 0) - this.slow) * 0.12
    if (this.slow > 0.55 && this.quality > 0.4) { this.quality = Math.max(0.4, this.quality - 0.2); this.slow = 0.2 }
    else if (this.slow < 0.02 && this.quality < 1) { this.quality = Math.min(1, this.quality + 0.1); this.slow = 0.15 }
  }
}

export interface LiveView { left: number; top: number; scale: number; w: number; h: number; dpr: number }

/** Основа слоя: canvas по размеру окна, один вызов paint на кадр */
export const LiveLayer = L.Layer.extend({
  options: { pane: 'overlayPane', maxDpr: 2, className: '' },

  onAdd(this: any, map: L.Map) {
    const c = (this._canvas = document.createElement('canvas'))
    c.className = `live-canvas ${this.options.className}`
    c.style.position = 'absolute'
    c.style.pointerEvents = 'none'
    this.getPane().appendChild(c)
    // телефон может отобрать у страницы видеопамять: просим вернуть и собираем слой заново
    c.addEventListener('webglcontextlost', (e) => {
      if (this._canvas !== c) return
      e.preventDefault()
      this._gl = null
      this._lost = window.setTimeout(() => this._canvas === c && !this._gl && this.options.onFail?.(), 2500)
    })
    c.addEventListener('webglcontextrestored', () => {
      if (this._canvas !== c) return
      window.clearTimeout(this._lost)
      try { this._start?.(c); this._again?.(); this.redraw() } catch { this.options.onFail?.() }
    })
    this._start?.(c)
    // «move» приходит уже внутри кадра: рисуем тут же, иначе слой отстаёт от карты на кадр и дрожит
    map.on('move', this.paintNow, this)
    map.on('viewreset resize moveend rest', this.redraw, this)
    this.redraw()
  },
  onRemove(this: any, map: L.Map) {
    map.off('move', this.paintNow, this)
    map.off('viewreset resize moveend rest', this.redraw, this)
    cancelAnimationFrame(this._frame ?? 0)
    this._frame = 0
    this._stop?.()
    this._canvas.remove()
    this._canvas = null
  },
  redraw(this: any) {
    if (this._frame || !this._map) return this
    this._frame = requestAnimationFrame(() => { this._frame = 0; this.paintNow() })
    return this
  },
  paintNow(this: any) {
    const map = this._map as L.Map | undefined, c = this._canvas as HTMLCanvasElement | null
    if (!map || !c) return
    const size = map.getSize()
    const full = Math.min(window.devicePixelRatio || 1, this.options.maxDpr)
    const dpr = this.options.adaptive && pace.moving ? full * pace.quality : full
    const w = Math.max(1, Math.round(size.x * dpr)), h = Math.max(1, Math.round(size.y * dpr))
    if (c.width !== w) c.width = w
    if (c.height !== h) c.height = h
    c.style.width = `${size.x}px`
    c.style.height = `${size.y}px`
    L.DomUtil.setPosition(c, map.containerPointToLayerPoint([0, 0]))
    const tl = map.containerPointToLatLng([0, 0])
    this._paint(c, { left: tl.lng, top: -tl.lat, scale: Math.pow(2, map.getZoom()), w: size.x, h: size.y, dpr } as LiveView)
  }
})

/** Плавный масштаб колесом и кнопками: карта едет за курсором каждый кадр, без растягивания картинки и скачка в конце */
export function smoothZoom(map: L.Map): () => void {
  const m = map as any
  const box = map.getContainer()
  // карта ещё может быть без вида: точку и масштаб берём в начале каждого движения
  let goal = 0, at = L.point(0, 0), anchor = L.latLng(0, 0), raf = 0, last = 0
  const clamp = (z: number): number => Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), z))

  const finish = (): void => {
    cancelAnimationFrame(raf)
    if (!raf) return
    raf = 0
    m._moveEnd(true)
  }
  const step = (now: number): void => {
    const dt = Math.min(60, now - last)
    last = now
    const z0 = map.getZoom()
    let z = z0 + (goal - z0) * (1 - Math.exp(-dt / 75))
    const done = Math.abs(goal - z) < 0.004
    if (done) z = goal
    // точка под курсором остаётся под курсором
    const half = map.getSize().divideBy(2)
    const c = map.unproject(map.project(anchor, z).subtract(at.subtract(half)), z)
    const limit = map.options.maxBounds as L.LatLngBounds | undefined
    m._move(limit ? m._limitCenter(c, z, limit) : c, z, { flyTo: true })
    if (done) finish()
    else raf = requestAnimationFrame(step)
  }
  const go = (z: number, p: L.Point): void => {
    if (!m._loaded) return
    const next = clamp(z)
    if (!raf && Math.abs(next - map.getZoom()) < 0.001) return
    goal = next
    at = p
    anchor = map.containerPointToLatLng(p)
    if (raf) return
    m._stop()
    m._moveStart(true, false)
    last = performance.now()
    raf = requestAnimationFrame(step)
  }
  const onWheel = (e: WheelEvent): void => {
    e.preventDefault()
    const px = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY
    go((raf ? goal : map.getZoom()) - Math.max(-240, Math.min(240, px)) / 220, map.mouseEventToContainerPoint(e))
  }
  // кнопки «+» и «−», а также setZoom из кода идут той же дорогой
  const plain = map.setZoom
  map.setZoom = function (z: number, o?: L.ZoomPanOptions) {
    if (o?.animate === false || !m._loaded) return plain.call(map, z, o)
    go(z, map.getSize().divideBy(2))
    return map
  }
  const drag = (): void => { if (raf) finish() }
  box.addEventListener('wheel', onWheel, { passive: false })
  box.addEventListener('pointerdown', drag)

  // темп кадров: по нему слои решают, рисовать ли движение в полную силу
  let tick = 0, prev = 0, rest = 0
  const beat = (now: number): void => {
    if (prev) pace.frame(now - prev)
    prev = now
    tick = requestAnimationFrame(beat)
  }
  const start = (): void => {
    window.clearTimeout(rest)
    if (pace.moving) return
    pace.moving = true
    prev = 0
    tick = requestAnimationFrame(beat)
  }
  const stop = (): void => {
    window.clearTimeout(rest)
    rest = window.setTimeout(() => {
      pace.moving = false
      cancelAnimationFrame(tick)
      map.fire('rest')
    }, 110)
  }
  map.on('movestart zoomstart', start)
  map.on('moveend', stop)
  return () => {
    cancelAnimationFrame(raf)
    cancelAnimationFrame(tick)
    window.clearTimeout(rest)
    pace.moving = false
    box.removeEventListener('wheel', onWheel)
    box.removeEventListener('pointerdown', drag)
    map.off('movestart zoomstart', start)
    map.off('moveend', stop)
  }
}
