// Полное приложение игрока: интерфейс редактора, общий мир + своя страна по коду.
// Сборка: VITE_PLAYER=1 (scripts/build-player-full.mjs). Код хранится как неэкспортируемый ключ в IndexedDB.
import type { WorldData } from '../types'
import { setFixedEcon, type FixedEcon } from '../econCalc'
import { access } from './local'
import { importCode, locate, type Directory } from './unlock'
import { readBytes } from './updates'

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
  inventions?: NonNullable<WorldData['techTree']>['nodes']
}

export type Range = [number, number]
/** что своя разведка знает о чужой стране: вилки чисел (могут быть и ложными), уровень 1–100 */
export interface Intel { level: number; sources?: string[]; treasury?: Range; income?: Range; soldiers?: Range; ships?: Range; stability: Range; factions: Record<string, number> }
let intel: Record<string, Intel> = {}
export const intelOf = (id: string): Intel | undefined => intel[id]

async function decrypt(bytes: Uint8Array, id: string, code: CryptoKey): Promise<Country> {
  if (bytes.length < 48 || new TextDecoder().decode(bytes.slice(0, 4)) !== 'GCB1') throw Error('Неверный блок страны')
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: bytes.slice(4, 20) }, code, 256)
  const key = await crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['decrypt'])
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(20, 32), additionalData: utf8.encode('GCB1:' + id) }, key, bytes.slice(32))
  const stream = new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))
  const c: Country = JSON.parse(await (await readBytes(stream, 64 * 1024 * 1024)).text())
  if (c.state.id !== id) throw Error('Блок другой страны')
  return c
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

let home: string | null = null
export const playerHome = () => home

export async function loadPlayerWorld(base: string): Promise<WorldData> {
  const w: WorldData = await (await fetch(base + 'world.json', { cache: 'no-cache' })).json()
  const market = (w as unknown as { marketReports?: FixedEcon['market'] }).marketReports
  setFixedEcon({ market })
  const saved = SITE ? undefined : await access().catch(() => undefined)
  if (!saved) return w
  try {
    const bytes = new Uint8Array(await (await fetch(base + 'private/' + saved.id + '.bin')).arrayBuffer())
    const c = await decrypt(bytes, saved.id, saved.key)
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
  const dir: Directory = await (await fetch(base + 'directory.json')).json()
  const key = await importCode(code.trim())
  const id = await locate(dir, key)
  if (!id) return null
  const bytes = new Uint8Array(await (await fetch(base + 'private/' + id + '.bin')).arrayBuffer())
  await decrypt(bytes, id, key)
  await access({ id, key })
  return id
}

export const forgetCode = () => access(null)
