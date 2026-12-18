// Общий формат для Node (экспорт) и WebView. В сводке только add, remove, replace из RFC 6902.
export interface Country {
  color?: string
  heraldry?: import('../types').Heraldry
  rulerTitle?: string
  id: string
  name: string
  ruler?: string
  rulerId?: string
  religion?: string
  government?: string
  capitalId?: string
  from?: number
  to?: number
  history: { date: number; patch: Partial<Country> }[]
}
export interface PublicWorld {
  format: 1
  name: string
  date: number
  calendar: { months: { name: string; days: number }[] }
  states: Country[]
  portraits: Record<string, string>
  capitals: Record<string, { name: string }>
  events: { id: string; date: number; title: string }[]
  provinces: { id: number; state?: string; owners: [number | null, string | null][] }[]
  maps?: { provinceMap?: string }[]
  relations?: { a: string; b: string; kind: 'war' | 'alliance' | 'vassal'; from?: number; to?: number }[]
}
export interface Snapshot {
  public: PublicWorld
  blocks: Record<string, string>
  revision: string
}
type Operation = { op: 'add' | 'remove' | 'replace'; path: string; value?: unknown }
interface Update {
  format: 'GUP1'
  base: string | null
  target: string
  revision: string
  initial?: PublicWorld
  patch: Operation[]
  blocks: Record<string, string | null>
}

export const maxFile = 48 * 1024 * 1024
export const validId = (id: string) => /^[\w-]{1,128}$/.test(id) && !['__proto__', 'constructor', 'prototype'].includes(id)

function check(ok: unknown): asserts ok {
  if (!ok) throw Error('Файл сводки повреждён или имеет неизвестный формат.')
}

export async function readBytes(stream: ReadableStream<Uint8Array>, limit: number) {
  const reader = stream.getReader()
  const parts: BlobPart[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) {
      await reader.cancel()
      throw Error('Превышен допустимый размер сводки.')
    }
    parts.push(value as BlobPart)
  }
  return new Blob(parts)
}

// Ключи сортируем и на записи, и на чтении. Вставка поля через add может поменять порядок.
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v)
}

export async function stamp(data: Pick<Snapshot, 'public' | 'revision'>) {
  const bytes = new TextEncoder().encode(canonical([data.public, data.revision]))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
}

function apply(root: PublicWorld, change: Operation) {
  const { op, path, value } = change
  check(['add', 'remove', 'replace'].includes(op) && (op === 'remove' || value !== undefined))
  check(typeof path === 'string' && path.startsWith('/') && path.length <= 1024)
  const keys = path.slice(1).split('/').map(k => k.replaceAll('~1', '/').replaceAll('~0', '~'))
  let node: any = root
  for (const [i, key] of keys.entries()) {
    check(node && typeof node === 'object' && !['__proto__', 'constructor', 'prototype'].includes(key))
    const last = i === keys.length - 1
    if (!last || op !== 'add') check(Object.hasOwn(node, key))
    if (Array.isArray(node)) check(/^(0|[1-9]\d*)$/.test(key) && Number(key) <= node.length)
    if (!last) node = node[key]
    else if (Array.isArray(node) && op !== 'replace') {
      if (op === 'add') node.splice(Number(key), 0, value)
      else node.splice(Number(key), 1)
    } else if (op === 'remove') delete node[key]
    else node[key] = value
  }
}

export async function install(current: Snapshot | undefined, file: Blob, replace?: () => boolean): Promise<Snapshot> {
  check(file.size <= maxFile)
  let data: Update
  try {
    const unpacked = await readBytes(file.stream().pipeThrough(new DecompressionStream('gzip')), 3 * maxFile)
    data = JSON.parse(await unpacked.text())
  } catch {
    throw Error('Не удалось прочитать сводку. Проверьте файл .gup.')
  }
  check(data?.format === 'GUP1' && Array.isArray(data.patch) && data.patch.length <= 100000)
  check(data.blocks && typeof data.blocks === 'object' && typeof data.revision === 'string')
  const previous = current && await stamp(current)
  if (previous && data.target === previous) return current!
  if (current && data.base === null && !replace?.()) throw Error('Замена местной сводки отменена.')
  if (data.base !== null && (!current || data.base !== previous)) {
    throw Error('Нужна предыдущая сводка. Откройте начальный файл и пропущенные обновления по порядку.')
  }
  check(data.base === null ? data.initial && !data.patch.length : !data.initial)
  const world = data.initial ?? structuredClone(current!.public)
  for (const change of data.patch) apply(world, change)
  const blocks: Snapshot['blocks'] = data.initial ? {} : { ...current!.blocks }
  for (const [id, value] of Object.entries(data.blocks)) {
    check(validId(id))
    if (value === null) delete blocks[id]
    else {
      check(typeof value === 'string' && value.startsWith('R0NCM') && value.length >= 68 && /^[a-zA-Z0-9+/]+={0,2}$/.test(value))
      blocks[id] = value
    }
  }
  check(world.format === 1 && Number.isSafeInteger(world.date) && Array.isArray(world.states) &&
    Array.isArray(world.events) && Array.isArray(world.provinces) && world.capitals && world.portraits)
  check(world.states.length === Object.keys(blocks).length && new Set(world.states.map(s => s.id)).size === world.states.length)
  check(world.calendar.months.length && world.calendar.months.every(m => typeof m.name === 'string' && m.days > 0 && Number.isSafeInteger(m.days)))
  check(world.events.every(e => typeof e.title === 'string' && Number.isSafeInteger(e.date)))
  check(Object.values(world.capitals).every(c => typeof c.name === 'string'))
  check(Object.values(world.portraits).every(p => typeof p === 'string' && p.startsWith('data:image/webp;base64,')))
  const validFields = (s: Partial<Country>) =>
    [s.name, s.ruler, s.rulerId, s.capitalId, s.government, s.religion].every(v => v == null || typeof v === 'string')
  check(world.states.every(s => validId(s.id) && Object.hasOwn(blocks, s.id) && typeof s.name === 'string' &&
    validFields(s) && Array.isArray(s.history) && s.history.every(c => Number.isSafeInteger(c.date) && validFields(c.patch))))
  const next = { public: world, blocks, revision: data.revision }
  check(await stamp(next) === data.target)
  return next
}
