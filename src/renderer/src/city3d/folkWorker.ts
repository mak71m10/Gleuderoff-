import { shapeFolk } from './folkShape'
import type { Look } from './wardrobe'

let buf: ArrayBuffer | null = null
const me = self as unknown as { onmessage: (e: MessageEvent) => void; postMessage: (m: unknown, t?: Transferable[]) => void }
me.onmessage = (e: MessageEvent<{ buf?: ArrayBuffer; id?: number; look?: Look; fine?: boolean }>) => {
  const { data: d } = e
  if (d.buf) { buf = d.buf; return }
  try {
    const s = shapeFolk(d.look!, d.fine!, buf!)
    me.postMessage({ id: d.id, shape: s }, [s.pos, s.nor, s.uv, s.col, s.si, s.sw, s.idx].map((a) => a.buffer as ArrayBuffer))
  } catch (err) { console.error(err); me.postMessage({ id: d.id, shape: null }) }
}
