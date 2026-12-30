// Полное приложение игрока: интерфейс редактора, общий мир + своя страна по коду.
// Сборка: VITE_PLAYER=1 (scripts/build-player-full.mjs). Код хранится как неэкспортируемый ключ в IndexedDB.
import type { WorldData } from '../types'
import { setFixedEcon, type FixedEcon } from '../econCalc'
import { access } from './local'
import { importCode, locate, type Directory } from './unlock'
import { readBytes } from './updates'
import { addImage, aliases, installed, kvSet, useAliases, useOverlay, type Opened } from '../update/overlay'
import { useHero, type Hero } from './hero'
import { enterDomain, type Domain } from '../domain'
import { HERO } from '../heroes'
import { fromJson, openUpdate, pack, unb64, type Bytes } from '../update/file'
import { byHash, freshWorld } from '../update/net'

export const PLAYER = import.meta.env?.VITE_PLAYER === '1'
/** открытый сайт: тот же вид, но без входа по коду */
export const SITE = import.meta.env?.VITE_SITE === '1'
const utf8 = new TextEncoder()

interface Country {
  state: WorldData['states'][number]
  provinces: NonNullable<WorldData['provinces']>
  adminRegions: unknown[]; places: WorldData['places']; entries: WorldData['entries']
  armies: unknown[]; legislatures: NonNullable<WorldData['legislatures']>; replies?: WorldData['vpiLog']; trades: unknown[]
  direct?: unknown[]; bans?: unknown[]
  intel?: Record<string, Intel>
  reports?: FixedEcon['reports']
  /** фракции внутри своей страны */
  domains?: Domain[]
  inventions?: NonNullable<WorldData['techTree']>['nodes']
  /** картинки из обновления, которые видит только эта страна */
  files?: Record<string, string>
}

export type Range = [number, number]
/** что своя разведка знает о чужой стране: вилки чисел (могут быть и ложными), уровень 1–100 */
export interface Intel { level: number; sources?: string[]; treasury?: Range; income?: Range; soldiers?: Range; ships?: Range; stability: Range; factions: Record<string, number> }
let intel: Record<string, Intel> = {}
export const intelOf = (id: string): Intel | undefined => intel[id]

async function decrypt<T = Country>(bytes: Uint8Array, id: string, code: CryptoKey): Promise<T> {
  if (bytes.length < 48 || new TextDecoder().decode(bytes.slice(0, 4)) !== 'GCB1') throw Error('Неверный блок страны')
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: bytes.slice(4, 20) }, code, 256)
  const key = await crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['decrypt'])
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(20, 32), additionalData: utf8.encode('GCB1:' + id) }, key, bytes.slice(32))
  const stream = new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))
  const c = JSON.parse(await (await readBytes(stream, 64 * 1024 * 1024)).text())
  if ((c.hero ? c.id : c.state.id) !== id) throw Error('Блок другой страны')
  return c as T
}

const byId = <T extends { id: string | number }>(list: T[] | undefined, add: T[]) => {
  const ids = new Set(add.map((x) => x.id))
  return [...(list ?? []).filter((x) => !ids.has(x.id)), ...add]
}

export function mergeChronicle(lines: WorldData['vpiLog'] = [], replies: WorldData['vpiLog'] = []) {
  const log = new Map(lines.map(line => [line.id, line]))
  for (const reply of replies) log.set(reply.id, { ...log.get(reply.id), ...reply })
  return [...log.values()]
}

/** Своя страна поверх общего мира: полные записи заменяют открытые */
function merge(w: WorldData, c: Country): WorldData {
  const x = w as unknown as Record<string, unknown>
  return {
    ...w,
    // доли сил чужих стран — по своей разведке
    states: w.states.map((s) => (s.id === c.state.id ? c.state : { ...s, factions: s.factions.map((x) => ({ ...x, influence: c.intel?.[s.id]?.factions[x.id] ?? 0 })) })),
    entries: byId(w.entries, c.entries),
    ...(c.domains?.length ? { domains: byId(w.domains, c.domains) } : {}),
    places: byId(w.places, c.places),
    provinces: byId(w.provinces, c.provinces),
    legislatures: byId(w.legislatures, c.legislatures),
    ...(x.armies ? { armies: byId(x.armies as { id: string }[], c.armies as { id: string }[]) } : {}),
    ...(x.adminRegions ? { adminRegions: byId(x.adminRegions as { id: string }[], c.adminRegions as { id: string }[]) } : {}),
    ...(w.techTree ? { techTree: { ...w.techTree, nodes: [...w.techTree.nodes, ...(c.inventions ?? [])] } } : {}),
    vpiLog: mergeChronicle(w.vpiLog, c.replies),
    ...(w.market ? { market: { ...w.market, trades: c.trades, direct:c.direct, bans:c.bans } } : {})
  } as unknown as WorldData
}

let update: Opened | undefined, built = 0
/** когда собран открытый сейчас мир */
export const worldBuilt = (): number => built
/** обновление по сети привозит только свою страну; блок другой докачивается при вводе её кода и остаётся на устройстве */
async function fromNet(u: Opened, name: string): Promise<Bytes> {
  const x = u.meta.rest?.find((p) => p.name === name)
  if (!x) throw Error('В обновлении нет этой страны')
  const b = await byHash(x.sha, x.size), parts = new Map<string, Bytes>()
  for (const p of u.meta.parts) parts.set(p.name, await u.part(p.name))
  parts.set(name, b)
  const { parts: _, format: __, ...head } = u.meta
  const file = new Blob([await pack({ ...head, rest: u.meta.rest!.filter((p) => p.name !== name) }, parts)])
  await kvSet({ file }); update = await openUpdate(file)
  return b
}
/** имя файла закрытого блока: у героев id русский, а русские имена файлов открываются не везде */
const fileOf = (id: string): string => id.startsWith(HERO) ? HERO + [...utf8.encode(id.slice(HERO.length))].map((b) => b.toString(16).padStart(2, '0')).join('') : id
const blockOf = async (base: string, id: string): Promise<Uint8Array> => update ? update.has('c/' + id) ? update.part('c/' + id) : fromNet(update, 'c/' + id) : new Uint8Array(await (await fetch(base + 'private/' + fileOf(id) + '.bin')).arrayBuffer())
let home: string | null = null, block: string | null = null
export const playerHome = () => home
/** чей закрытый блок нужен этому устройству: своей страны или своего героя */
export const playerBlock = () => block

/** Файл мира большой, мобильная связь рвётся: три попытки с паузой */
async function loadJson<T>(url: string): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { cache: 'no-cache' })
      if (!r.ok) throw Error(String(r.status))
      return await r.json() as T
    } catch (e) {
      if (i >= 3) throw e
      await new Promise((ok) => setTimeout(ok, i * 1500))
    }
  }
}

export async function loadPlayerWorld(base: string): Promise<WorldData> {
  let w = await loadJson<WorldData>(base + 'world.json')
  // установленное обновление новее приложения: мир, указатель кодов и закрытые части берутся из него
  built = (w as { build?: number }).build ?? 0
  update = SITE ? undefined : await installed(built)
  if (update) try {
    await useOverlay(update)
    w = useAliases(await fromJson<WorldData>(await update.part('open')), await aliases(base))
    built = update.meta.built
  } catch { update = undefined }
  const market = (w as unknown as { marketReports?: FixedEcon['market'] }).marketReports
  setFixedEcon({ market })
  const saved = SITE ? undefined : await access().catch(() => undefined)
  if (!saved) return w
  block = saved.id
  try {
    if (saved.id.startsWith(HERO)) {
      const { hero } = await decrypt<{ hero: Hero }>(await blockOf(base, saved.id), saved.id, saved.key)
      useHero.setState({ hero })
      return hero.фракция ? enterDomain(w, hero.фракция) : w
    }
    const c = await decrypt(await blockOf(base, saved.id), saved.id, saved.key)
    for (const [p, data] of Object.entries(c.files ?? {})) addImage(p, unb64(data))
    if (update) useAliases(c, await aliases(base))
    const merged = merge(w, c)
    intel = c.intel ?? {}
    home = saved.id
    setFixedEcon({ market, home, reports: c.reports })
    return merged
  } catch {
    return w // код не подходит к этой сборке: остаётся общий мир, игрок вводит код заново
  }
}

/** Проверяет код и запоминает страну. Возвращает id страны или null */
export async function enterCode(base: string, code: string): Promise<string | null> {
  const dirOf = async (u: Opened): Promise<Directory> => JSON.parse(new TextDecoder().decode(await u.part('dir')))
  const key = await importCode(code.trim())
  let id: string | undefined = await locate(update ? await dirOf(update) : await (await fetch(base + 'directory.json')).json(), key)
  if (!id && !SITE) {
    // код новее этого мира: берём свежий мир из сети и ищем ещё раз
    await freshWorld()
    const next = await installed(built)
    id = next && await locate(await dirOf(next), key)
    if (id) update = next
  }
  if (!id) return null
  await decrypt(await blockOf(base, id), id, key)
  await access({ id, key })
  return id
}

/** Личная ссылка игры в браузере: …/igra/#k=КОД. Часть после # браузер серверу не отправляет.
 *  Код остаётся в адресе: у значка на экране «Домой» айфона своя память, и без кода в адресе он открылся бы без страны */
export async function enterByLink(base: string): Promise<void> {
  const code = import.meta.env?.VITE_WEB_GAME === '1' && /^#k=([\w-]+)$/.exec(location.hash)?.[1]
  if (code) await enterCode(base, code).catch(() => null)
}
/** страну сменили вручную: старая ссылка не должна вернуть прежнюю */
export const dropLink = (): void => { if (location.hash.startsWith('#k=')) history.replaceState(null, '', location.pathname + location.search) }

export const forgetCode = () => access(null)
