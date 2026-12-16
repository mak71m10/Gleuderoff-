import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Flag } from '../components/Heraldry'
import type { Heraldry } from '../types'

export async function flagImage(heraldry: Heraldry): Promise<HTMLImageElement | null> {
  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    flushSync(() => root.render(<Flag heraldry={heraldry} width={384} />))
    const svg = new XMLSerializer().serializeToString(host.firstElementChild!)
    const image = new Image()
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    await image.decode()
    return image
  } catch {
    return null
  } finally { root.unmount() }
}
