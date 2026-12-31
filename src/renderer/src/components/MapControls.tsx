import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useStore } from '../store'
import { PLACE_TYPES } from '../constants'
import { existsAt, resolve } from '../temporal'
import { Icon } from './Icon'
import type { PlaceType } from '../types'
import type { Layers } from '../store'
import { MAP_MODES } from '../provinces'

export function MapToolbar() {
  const tool = useStore((s) => s.tool)
  const setTool = useStore((s) => s.setTool)
  const world = useStore((s) => s.world!)
  const date = useStore((s) => s.date)
  const [menu, setMenu] = useState<'place' | 'paint' | null>(null)
  const toolbar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const outside = (event: PointerEvent): void => {
      if (!toolbar.current?.contains(event.target as Node)) setMenu(null)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [menu])

  const states = world.states
    .filter((s) => existsAt(s, date))
    .map((s) => ({ id: s.id, ...resolve(s, date) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
  const paintState = tool.kind === 'paint' ? states.find((s) => s.id === tool.stateId) : undefined

  return (
    <div ref={toolbar} className="map-toolbar" role="group" aria-label="Инструменты редактирования карты" onKeyDown={(event) => {
      if (event.key === 'Escape' && menu) {
        event.stopPropagation()
        toolbar.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus()
        setMenu(null)
      }
    }}>
      <button className={`tool ${tool.kind === 'select' ? 'active' : ''}`} onClick={() => { setMenu(null); setTool({ kind: 'select' }) }} title="Выбор и правка (Esc)" aria-label="Выбор и правка" aria-pressed={tool.kind === 'select'}>
        <Icon name="cursor" />
      </button>
      <div className="tool-group">
        <button className={`tool ${tool.kind === 'place' ? 'active' : ''}`} onClick={() => setMenu(menu === 'place' ? null : 'place')} title="Поставить метку" aria-label="Поставить метку" aria-expanded={menu === 'place'} aria-controls={menu === 'place' ? 'map-place-types' : undefined}>
          <Icon name="pin" />
        </button>
        {menu === 'place' && (
          <div id="map-place-types" className="tool-menu">
            {(Object.keys(PLACE_TYPES) as PlaceType[]).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTool({ kind: 'place', placeType: t })
                  setMenu(null)
                }}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" className="menu-glyph">
                  <path d={PLACE_TYPES[t].glyph} />
                </svg>
                {PLACE_TYPES[t].label}
              </button>
            ))}
          </div>
        )}
      </div>
      <button className={`tool ${tool.kind === 'label' ? 'active' : ''}`} onClick={() => { setMenu(null); setTool({ kind: 'label' }) }} title="Подпись географии: море, горы, река, лес, земля" aria-label="Подпись географии" aria-pressed={tool.kind === 'label'}>
        <Icon name="scroll" />
      </button>
      <button className={`tool ${tool.kind === 'draw' ? 'active' : ''}`} onClick={() => { setMenu(null); setTool({ kind: 'draw' }) }} title="Нарисовать участок территории" aria-label="Нарисовать участок территории" aria-pressed={tool.kind === 'draw'}>
        <Icon name="pen" />
      </button>
      <div className="tool-group">
        <button
          className={`tool ${tool.kind === 'paint' ? 'active' : ''}`}
          onClick={() => setMenu(menu === 'paint' ? null : 'paint')}
          title="Кисть владения: передать участки государству"
          aria-label="Кисть владения"
          aria-expanded={menu === 'paint'}
          aria-controls={menu === 'paint' ? 'map-paint-states' : undefined}
          style={paintState ? { boxShadow: `inset 0 -3px 0 ${paintState.color}` } : undefined}
        >
          <Icon name="brush" />
        </button>
        {menu === 'paint' && (
          <div id="map-paint-states" className="tool-menu tool-menu-scroll">
            <button
              onClick={() => {
                setTool({ kind: 'paint', stateId: null })
                setMenu(null)
              }}
            >
              <span className="swatch" style={{ background: '#555' }} /> Ничья земля
            </button>
            {states.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setTool({ kind: 'paint', stateId: s.id })
                  setMenu(null)
                }}
              >
                <span className="swatch" style={{ background: s.color }} /> {s.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function MapModeBar() {
  const mode = useStore((s) => s.mapMode)
  const setMode = useStore((s) => s.setMapMode)
  const has = useStore((s) => Boolean(s.world?.provinces?.length) && s.world?.maps.find((m) => m.id === s.mapId)?.provinceMap)
  if (!has) return null
  return (
    <label className="map-modes">
      <Icon name="map" size={17} />
      <select aria-label="Режим карты" value={mode} onChange={(event) => {
        const selected = MAP_MODES.find((item) => item.value === event.target.value)
        if (selected) setMode(selected.value)
      }}>
        {MAP_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
      </select>
    </label>
  )
}

const LAYER_ROWS: { key: keyof Layers; label: string }[] = [
  { key: 'base', label: 'Подложка карты' },
  { key: 'models', label: 'Объёмные поселения' },
  { key: 'armies', label: 'Армии и походы' },
  { key: 'political', label: 'Политическая заливка' },
  { key: 'borders', label: 'Границы' },
  { key: 'stateLabels', label: 'Названия государств' },
  { key: 'geoLabels', label: 'География: моря, горы, реки' },
  { key: 'cities', label: 'Города и крепости' },
  { key: 'settlements', label: 'Посёлки, деревни, порты' },
  { key: 'poi', label: 'Точки интереса' },
  { key: 'trade', label: 'Торговые центры' }
]

const PANEL_POS_KEY = 'gleuderoff.layersPanel'

function loadPanelState(): { x: number | null; y: number | null; open: boolean } {
  const phone = window.matchMedia('(max-width: 760px), (max-height: 520px) and (orientation: landscape)').matches
  if (phone) return { x: null, y: null, open: false }
  try {
    const saved = JSON.parse(localStorage.getItem(PANEL_POS_KEY) || '{}')
    return {
      x: Number.isFinite(saved?.x) ? saved.x : null,
      y: Number.isFinite(saved?.y) ? saved.y : null,
      open: saved?.open === true
    }
  } catch {
    return { x: null, y: null, open: false }
  }
}

/** Панель слоёв запоминает положение. Двойной клик по ручке возвращает её на место. */
export function LayersPanel() {
  const layers = useStore((s) => s.layers)
  const setLayer = useStore((s) => s.setLayer)
  const [state, setState] = useState(loadPanelState)
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const [bounds, setBounds] = useState({ width: 0, height: 0 })
  const ref = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const offset = useRef<{ x: number; y: number } | null>(null)
  const save = (next: typeof state): void => {
    setState(next)
    try {
      localStorage.setItem(PANEL_POS_KEY, JSON.stringify(next))
    } catch {
      /* без сохранения позиции */
    }
  }

  useEffect(() => {
    const parent = ref.current?.parentElement
    if (!parent) return
    const update = (): void => setBounds({ width: parent.clientWidth, height: parent.clientHeight })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(parent)
    return () => observer.disconnect()
  }, [])

  const pointerPosition = (event: React.PointerEvent) => {
    const panel = ref.current
    const parent = panel?.parentElement
    if (!panel || !parent || !offset.current) return null
    const bounds = parent.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(bounds.width - panel.offsetWidth, event.clientX - bounds.left - offset.current.x)),
      y: Math.max(0, Math.min(bounds.height - panel.offsetHeight, event.clientY - bounds.top - offset.current.y))
    }
  }

  const { x, y } = drag ?? state
  const moved = x !== null && y !== null
  const above = moved && y > bounds.height / 2
  const alignEnd = moved && x > bounds.width - 246
  const style = moved ? {
    '--layers-left': `clamp(0px, ${x}px, 100% - var(--layers-trigger-width))`,
    '--layers-top': `clamp(0px, ${y}px, 100% - var(--workspace-control-height))`
  } as CSSProperties : undefined
  return (
    <div
      ref={ref}
      className={`layers-panel ${moved ? 'moved' : ''} ${drag ? 'dragging' : ''} ${above ? 'layers-above' : ''} ${alignEnd ? 'layers-align-end' : ''}`}
      style={style}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !state.open) return
        event.stopPropagation()
        save({ ...state, open: false })
        toggle.current?.focus()
      }}
    >
      <div className="layers-head">
        <span className="layers-grip" aria-hidden="true" title="Перетащить слои" onDoubleClick={() => save({ ...state, x: null, y: null })}
          onPointerDown={(event) => {
            if (event.button !== 0 || !ref.current) return
            const rect = ref.current.getBoundingClientRect()
            offset.current = { x: event.clientX - rect.left, y: event.clientY - rect.top }
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={(event) => { if (offset.current) setDrag(pointerPosition(event)) }}
          onPointerUp={(event) => {
            const next = pointerPosition(event)
            offset.current = null
            setDrag(null)
            if (drag && next) save({ ...state, ...next })
          }}
          onPointerCancel={() => { offset.current = null; setDrag(null) }}
        >⋮⋮</span>
        <button ref={toggle} type="button" className="layers-toggle" onClick={() => save({ ...state, open: !state.open })} aria-label="Слои карты" aria-expanded={state.open} aria-controls={state.open ? 'map-layer-options' : undefined}>
          <Icon name="layers" size={17} />
          <span>Слои</span>
          <Icon name="next" size={13} className="layers-chevron" />
        </button>
      </div>
      {state.open && (
        <div className="layers-body" id="map-layer-options" role="group" aria-label="Отображение на карте">
          {LAYER_ROWS.map((r) => (
            <label key={r.key} className="layer-row">
              <input type="checkbox" checked={layers[r.key] as boolean} onChange={(e) => setLayer(r.key, e.target.checked as never)} />
              <span>{r.label}</span>
            </label>
          ))}
          <label className="layer-slider">
            <span>Насыщенность стран</span>
            <input
              type="range"
              min={0.05}
              max={0.9}
              step={0.05}
              value={layers.politicalOpacity}
              onChange={(e) => setLayer('politicalOpacity', Number(e.target.value))}
            />
          </label>
          {moved && (
            <button type="button" className="layers-reset" onClick={() => { save({ ...state, x: null, y: null }); toggle.current?.focus() }}>
              <Icon name="undo" size={14} />
              Вернуть на место
            </button>
          )}
        </div>
      )}
    </div>
  )
}
