import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { pages } from '../renderer/src/player/local'

export interface Media {
  cities: Record<string, number>
  portraits: Record<string, string>
}
export const Library = createContext<Media>({ cities: {}, portraits: {} })

function useAsset<T>(id: string, index: Record<string, T>) {
  const [hash, setHash] = useState('')
  useEffect(() => {
    let current = true
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(id)).then(bytes => {
      if (current) setHash(Array.from(new Uint8Array(bytes, 0, 16), n => n.toString(16).padStart(2, '0')).join(''))
    })
    return () => { current = false }
  }, [id])
  return index[hash]
}

export function Popup({ close, children }: { close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current!.showModal() }, [])
  return <dialog ref={ref} onCancel={close}>
    <button className="close" aria-label="Закрыть" onClick={close}>×</button>{children}
  </dialog>
}

async function download(name: string) {
  const url = pages + 'portraits/' + name
  const cache = await caches.open('portraits-v1')
  let image = await cache.match(url)
  if (!image) {
    image = await fetch(url, { credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(15000) })
    if (!image.ok || !image.headers.get('Content-Type')?.startsWith('image/')) throw Error()
    await cache.put(url, image.clone())
  }
  return URL.createObjectURL(await image.blob())
}

function Large({ name, src, close }: { name: string; src: string; close: () => void }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState(false)
  useEffect(() => {
    let current = true, object = ''
    download(name).then(u => {
      if (current) setUrl(object = u)
      else URL.revokeObjectURL(u)
    }).catch(() => setError(true))
    return () => { current = false; if (object) URL.revokeObjectURL(object) }
  }, [name])
  return <Popup close={close}><h2>Портрет</h2>
    <img className="large" src={url && !error ? url : src} alt="" onError={() => setError(true)} />
    {error ? <p>Оригинал недоступен. Показана миниатюра.</p> : !url && <p>Загружаем оригинал…</p>}
  </Popup>
}

export function Portrait({ id, small }: { id: string; small?: string }) {
  const name = useAsset(id, useContext(Library).portraits)
  const [open, setOpen] = useState(false)
  const src = small || 'thumb/' + name
  if (!name && !small) return null
  return <>
    <button className="portrait" disabled={!name} aria-label="Открыть портрет" onClick={() => setOpen(true)}>
      <img src={src} alt="" loading="lazy" />
    </button>
    {open && <Large name={name} src={src} close={() => setOpen(false)} />}
  </>
}

type Plan = Record<'houses' | 'water' | 'greens' | 'squares' | 'roads' | 'rivers' | 'walls', number[][]>

function draw(canvas: HTMLCanvasElement, plan: Plan) {
  const ctx = canvas.getContext('2d')!
  const xs: number[] = [], ys: number[] = []
  for (const ring of plan.houses) ring.forEach((v, i) => (i % 2 ? ys : xs).push(v))
  if (!xs.length) throw Error()
  const bounds = (a: number[]) => [a.reduce((x, y) => Math.min(x, y)), a.reduce((x, y) => Math.max(x, y))]
  const [left, right] = bounds(xs), [top, bottom] = bounds(ys)
  const scale = 1060 / Math.max(right - left, bottom - top, 1)
  ctx.translate(600, 600)
  ctx.scale(scale, scale)
  ctx.translate(-(left + right) / 2, -(top + bottom) / 2)
  function layer(paths: number[][], color: string, line = false) {
    ctx.fillStyle = color
    ctx.strokeStyle = line ? color : '#533925'
    for (const points of paths) {
      ctx.lineWidth = line ? points[0] : 0.65 / scale
      ctx.beginPath()
      for (let i = line ? 1 : 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
      if (!line) { ctx.closePath(); ctx.fill() }
      ctx.stroke()
    }
  }
  layer(plan.greens, '#909965')
  layer(plan.water, '#6995a3')
  layer(plan.rivers, '#6995a3', true)
  layer(plan.squares, '#f4deb2')
  layer(plan.roads, '#fae5b7', true)
  layer(plan.houses, '#a15838')
  layer(plan.walls, '#51483e', true)
}

function CityPlan({ index, title, close }: { index: number; title: string; close: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    fetch('plans/' + index + '.bin').then(async response => {
      const stream = response.body!.pipeThrough(new DecompressionStream('gzip'))
      const plan = await new Response(stream).json()
      if (ref.current) draw(ref.current, plan)
    }).catch(() => setError(true))
  }, [index])
  return <Popup close={close}><h2>{title}</h2>
    {error ? <p>План недоступен</p> : <canvas className="plan" ref={ref} width={1200} height={1200} />}
  </Popup>
}

export function City({ id, name }: { id: string; name: string }) {
  const index = useAsset(id, useContext(Library).cities)
  const [open, setOpen] = useState(false)
  return index == null ? <span>{name}</span> : <>
    <button className="link" onClick={() => setOpen(true)}>{name}</button>
    {open && <CityPlan title={name} index={index} close={() => setOpen(false)} />}
  </>
}
