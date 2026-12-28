// Сборка единого файла обновления (.glu). Общая для кнопки в приложении мастера и для scripts/update.mjs.
import { MASTER, b64, codeKey, derive, badPath, pack, seal, toJson, type Bytes, type Meta } from '../renderer/src/update/file'
import type { WorldData } from '../renderer/src/types'
import { HERO, heroPage, newCode } from '../renderer/src/heroes'
import type { Hero } from '../renderer/src/player/hero'
import * as calc from '../../scripts/player/intel-calc'
import { playerParts } from '../../scripts/player/parts.mjs'

export interface BuildInput {
  world: WorldData
  codes: Record<string, string>
  title: string
  note: string
  made: Meta['made']
  /** id героев статей: их портреты открыты всем */
  faces: string[]
  articles?: Record<string, string>
  /** правки разведки из docs/игрок/разведка.json */
  override?: unknown
  /** открытые файлы, на которые мир не ссылается по имени: перерисованные плитки большой карты */
  extra?: string[]
  /** картинка есть в приложениях у игроков, класть не надо */
  /** герои, которые лежат не в мире, а в закрытой базе вердиктов */
  heroes?: { id: string; code: string; hero: Hero }[]
  known: (path: string) => Promise<boolean>
  read: (path: string) => Promise<Bytes | null>
}
export interface BuildInfo { countries: number; images: number; missing: string[]; size: number; parts: Record<string, number> }

/** все пути картинок и планов, на которые ссылается мир */
export function pathsOf(v: unknown, out = new Set<string>()): Set<string> {
  if (typeof v === 'string') { if (v.length < 300 && !badPath(v)) out.add(v) }
  else if (Array.isArray(v)) for (const x of v) pathsOf(x, out)
  else if (v && typeof v === 'object') for (const x of Object.values(v)) pathsOf(x, out)
  return out
}

export async function buildUpdate(o: BuildInput): Promise<{ bytes: Bytes; info: BuildInfo }> {
  const master = o.codes[MASTER]
  if (!master?.trim()) throw Error('В файле кодов нет кода мастера.')
  const full = await toJson(o.world)
  const { open, blocks, domain } = playerParts(structuredClone(o.world), { calc, faces: o.faces, override: o.override })
  // новые картинки: открытые лежат в файле как есть, остальные только в закрытой части тех, кому они видны
  const files = new Map<string, Bytes>(), missing: string[] = []
  for (const p of pathsOf(o.world)) {
    if (await o.known(p)) continue
    const b = await o.read(p)
    if (b) files.set(p, b); else missing.push(p)
  }
  for (const p of o.extra ?? []) if (!badPath(p) && !files.has(p)) { const b = await o.read(p); if (b) files.set(p, b); else missing.push(p) }
  const free = pathsOf(open), parts = new Map<string, Bytes>()
  for (const p of o.extra ?? []) free.add(p)
  const hidden = (paths: Iterable<string>): Record<string, string> => Object.fromEntries([...paths].filter((p) => files.has(p) && !free.has(p)).map((p) => [p, b64(files.get(p)!)]))
  const built = Date.now()
  parts.set('open', await toJson({ ...open, build: built }))
  const salt = crypto.getRandomValues(new Uint8Array(16)), ids: Record<string, string> = {}, used = new Set<string>([master.trim()])
  const todo = [...blocks], done = new Map<string, Bytes>()
  for (const [id] of todo) { const c = o.codes[id]?.trim(); if (!c || used.has(c)) throw Error('Нет отдельного кода для страны: ' + (o.world.states.find((s) => s.id === id)?.base.name ?? id)); used.add(c) }
  // ключи считаются долго, поэтому по четыре страны сразу
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let x = todo.pop(); x; x = todo.pop()) {
      const [id, c] = x, key = await codeKey(o.codes[id].trim())
      ids[b64(new Uint8Array(await derive(key, salt)))] = id
      done.set('c/' + id, await seal(id, await toJson({ ...c, files: hidden(pathsOf(c)) }), key))
    }
  }))
  // герои без страны: такой же закрытый блок под личный код
  const heroes = new Map((o.world.heroes ?? []).map((h) => [h.id, { code: h.код ?? newCode(), hero: heroPage(o.world, h) }]))
  for (const h of o.heroes ?? []) if (!heroes.has(h.id)) heroes.set(h.id, h)
  for (const [id, h] of heroes) {
    // дела фракции считаются по миру, который уходит в этом обновлении
    const side = o.world.heroes?.find((x) => x.id === id)?.фракция ?? h.hero.фракция?.domain.id
    if (side) h.hero = { ...h.hero, фракция: (domain(side) as Hero['фракция']) ?? h.hero.фракция }
    if (used.has(h.code)) throw Error('Код героя совпал с другим: ' + h.hero.имя)
    used.add(h.code)
    const key = await codeKey(h.code), name = HERO + id
    ids[b64(new Uint8Array(await derive(key, salt)))] = name
    done.set('c/' + name, await seal(name, await toJson({ id: name, hero: h.hero }), key))
  }
  parts.set('dir', new TextEncoder().encode(JSON.stringify({ salt: b64(salt), ids })))
  for (const k of [...done.keys()].sort()) parts.set(k, done.get(k)!)
  parts.set('master', await seal(MASTER, await toJson({ files: hidden(files.keys()) }), await codeKey(master.trim())))
  parts.set('world', await seal(MASTER, full, await codeKey(master.trim())))
  if (o.articles) parts.set('articles', new TextEncoder().encode(JSON.stringify(o.articles)))
  for (const [p, b] of files) if (free.has(p)) parts.set('f/' + p, b)
  const bytes = await pack({ title: o.title, note: o.note, made: o.made, built, version: (o.world as { version?: number }).version ?? 1, date: o.world.vpi?.date ?? o.world.calendar.present }, parts)
  const sum = (t: (n: string) => boolean): number => [...parts].filter(([n]) => t(n)).reduce((s, [, b]) => s + b.length, 0)
  return { bytes, info: { countries: blocks.size, images: files.size, missing, size: bytes.length, parts: { общий: sum((n) => n === 'open'), страны: sum((n) => n.startsWith('c/')), мастер: sum((n) => n === 'master' || n === 'world'), картинки: sum((n) => n.startsWith('f/')) } } }
}
