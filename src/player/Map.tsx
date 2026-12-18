import { useEffect, useRef, useState } from 'react'
import type { Country, PublicWorld } from '../renderer/src/player/updates'

export function Atlas({ world, states, selected, pick }: {
  world: PublicWorld; states: Country[]; selected: string; pick: (id: string) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [error, setError] = useState(false)
  const [zoom, setZoom] = useState(false)
  const hits = useRef<Uint16Array>()
  useEffect(() => {
    let current = true
    const img = new Image()
    const source = world.maps?.[0]?.provinceMap
    if (!source?.startsWith('data:image/png;base64,')) { setError(true); return }
    img.src = source
    img.decode().then(() => {
      if (!current) return
      const el = canvas.current!
      const w = el.width = Math.min(2048, img.width)
      const h = el.height = Math.round(img.height * w / img.width)
      const ctx = el.getContext('2d', { willReadFrequently: true })!
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(img, 0, 0, w, h)
      const pixels = ctx.getImageData(0, 0, w, h)
      const data = pixels.data
      const ids = new Uint16Array(w * h)
      const owners = new Map<number, number>()
      const palette = states.map(s => parseInt(s.color?.slice(1) || '9f9b78', 16))
      for (const p of world.provinces) {
        let owner = p.owners?.length ? null : p.state
        for (const [date, id] of p.owners ?? []) if (date == null || date <= world.date) owner = id
        owners.set(p.id, states.findIndex(s => s.id === owner) + 1)
      }
      const focus = states.findIndex(s => s.id === selected) + 1
      for (let i = 0; i < ids.length; ++i) {
        const j = i * 4
        const province = data[j + 3] && ((data[j] << 8) | data[j + 1])
        const id = ids[i] = owners.get(province) || 0
        if (!province) { data[j + 3] = 0; continue }
        const color = palette[id - 1] ?? 0x918a72
        const edge = ids[i - 1] !== id || ids[i - w] !== id
        for (let k = 0; k < 3; k++) {
          const value = (color >> (16 - k * 8)) & 255
          data[j + k] = edge ? 38 : focus === id ? value + 65 : value * .68 + 32
        }
        data[j + 3] = 255
      }
      ctx.putImageData(pixels, 0, 0)
      hits.current = ids
    }).catch(() => setError(true))
    return () => { current = false }
  }, [world, states, selected])
  if (error) return <p>Карта недоступна. Выберите страну из списка.</p>
  return <div className="map">
    <div><canvas ref={canvas} style={{ width: zoom ? '200%' : '100%' }} aria-label="Политическая карта" onClick={e => {
      const el = e.currentTarget, r = el.getBoundingClientRect()
      const i = Math.floor((e.clientY - r.top) * el.height / r.height) * el.width +
        Math.floor((e.clientX - r.left) * el.width / r.width)
      const state = states[(hits.current?.[i] ?? 0) - 1]
      if (state) pick(state.id)
    }} /></div>
    <button aria-label="Масштаб карты" onClick={() => setZoom(!zoom)}>{zoom ? '−' : '+'}</button>
  </div>
}
