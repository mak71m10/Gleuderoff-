// Установленное обновление на устройстве: хранится файлом в IndexedDB, картинки берутся из него по мере надобности.
import { openUpdate, type Meta } from './file'

export type Opened = Awaited<ReturnType<typeof openUpdate>>
const urls = new Map<string, string>()
let texts: Record<string, string> = {}

/** картинка из обновления вместо встроенной */
export const overlayUrl = (path: string): string | undefined => urls.get(path)
export const overlayArticle = (id: string): string | undefined => texts[id]
const TYPE: Record<string, string> = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', json: 'application/json' }
export const addImage = (path: string, data: BlobPart): void => { urls.set(path, URL.createObjectURL(new Blob([data], { type: TYPE[path.split('.').pop()!.toLowerCase()] }))) }
export async function useOverlay(u: Opened): Promise<void> {
  for (const p of u.meta.parts) if (p.name.startsWith('f/')) addImage(p.name.slice(2), u.slice(p.name))
  if (u.has('articles')) texts = JSON.parse(new TextDecoder().decode(await u.part('articles')))
}

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('gleuderoff-update', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('kv')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
  })
}
export async function kvGet<T>(key: string): Promise<T | undefined> {
  const db = await database()
  return new Promise((resolve, reject) => { const q = db.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => resolve(q.result); q.onerror = () => reject(q.error); db.close() })
}
export async function kvSet(pairs: Record<string, unknown>): Promise<void> {
  const db = await database()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readwrite'), s = tx.objectStore('kv')
    for (const [k, v] of Object.entries(pairs)) if (v === undefined) s.delete(k); else s.put(v, k)
    tx.oncomplete = () => resolve(); tx.onabort = () => reject(Error('Не хватило места на устройстве.')); db.close()
  })
}
/** последнее установленное обновление; appBuild — метка сборки приложения: если приложение новее, обновление больше не нужно */
export async function installed(appBuild = 0): Promise<Opened | undefined> {
  const file = await kvGet<Blob>('file').catch(() => undefined)
  if (!file) return undefined
  try { const u = await openUpdate(file); return u.meta.built > appBuild ? u : undefined } catch { return undefined }
}
export const installedMeta = async (): Promise<Meta | undefined> => (await installed())?.meta

/** Веб-сборка хранит картинки сжатыми листами: старые пути мира переводим на них */
export interface Aliases { paths: Record<string, string>; maxZoom?: number }
let aliasFile: Promise<Aliases | null> | undefined
export const aliases = (base: string): Promise<Aliases | null> => (aliasFile ??= fetch(base + 'aliases.json').then((r) => (r.ok ? r.json() : null)).catch(() => null))
export function useAliases<T>(world: T, a: Aliases | null): T {
  if (!a) return world
  const at = new Map(Object.entries(a.paths))
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return urls.has(v) ? v : at.get(v) ?? v
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = walk(v[i]); return v }
    if (v && typeof v === 'object') { const o = v as Record<string, unknown>; for (const k of Object.keys(o)) o[k] = walk(o[k]) }
    return v
  }
  walk(world)
  const m = (world as { maps?: { kind: string; tiles?: { maxZoom: number }; terrainMap?: string }[] }).maps?.find((x) => x.kind === 'world')
  if (m) { if (m.tiles && a.maxZoom != null) m.tiles.maxZoom = Math.min(m.tiles.maxZoom, a.maxZoom); delete m.terrainMap }
  return world
}
