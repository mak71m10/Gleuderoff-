// Обновление у мастера: мир из файла сливается с его миром, правки мастера не теряются.
import type { WorldData } from '../types'
import { MASTER, codeKey, fromJson, openUpdate, toJson, unb64, unseal, type Meta } from './file'
import { mergeWorld, type Changes } from './merge'
import { addImage, aliases, kvGet, kvSet, useAliases, useOverlay } from './overlay'

export interface Prepared { meta: Meta; world: WorldData; changes: Changes; images: number; apply: () => Promise<void> }
export const hasMasterCode = async (): Promise<boolean> => !!(await kvGet('master'))

/** читает файл и считает слияние; мир меняется только в apply */
export async function prepareMaster(file: Blob, mine: WorldData, code?: string): Promise<Prepared> {
  const u = await openUpdate(file)
  const v = (w: WorldData): number => (w as { version?: number }).version ?? 1
  if (u.meta.version < v(mine)) throw Error(`Файл собран для мира версии ${u.meta.version}, а у вас уже ${v(mine)}. Нужен файл поновее.`)
  const key = code?.trim() ? await codeKey(code.trim()) : await kvGet<CryptoKey>('master')
  if (!key) throw Error('Введите код мастера.')
  let theirs: WorldData, extra: { files: Record<string, string> }
  try {
    theirs = await fromJson(await unseal(MASTER, await u.part('world'), key))
    extra = await fromJson(await unseal(MASTER, await u.part('master'), key))
  } catch (e) { throw (e as Error).name === 'OperationError' ? Error('Код мастера не подошёл.') : e }
  // общий предок: прошлое установленное обновление, а в первый раз — мир, который пришёл с приложением
  const last = await kvGet<Blob>('base'), base = last ? await fromJson<WorldData>(last) : await window.api.defaultWorld()
  const web = !window.api.putImage, pristine = web ? await toJson(theirs) : undefined
  if (web) { const a = await aliases(window.api.assetBase); if (last) useAliases(base, a); useAliases(theirs, a) }
  const { world, changes } = mergeWorld(base, mine, theirs, u.meta.made === 'app' ? 'theirs' : 'mine')
  const mark = (mine as { build?: number }).build
  if (mark != null) (world as { build?: number }).build = mark
  const open = u.meta.parts.filter((p) => p.name.startsWith('f/')).map((p) => p.name.slice(2))
  return {
    meta: u.meta, world, changes, images: open.length + Object.keys(extra.files).length,
    apply: async () => {
      if (window.api.putImage) { // ПК: картинки ложатся в папку мира
        for (const p of open) await window.api.putImage(p, await u.part('f/' + p))
        for (const [p, d] of Object.entries(extra.files)) await window.api.putImage(p, unb64(d))
      }
      await window.api.backupWorld()
      await window.api.saveWorld(world)
      await kvSet({ base: new Blob([pristine ?? await toJson(theirs)]), master: key, meta: u.meta, ...(web ? { file: new Blob([file]) } : {}) })
    }
  }
}

/** телефон и браузер: картинки обновления берутся из сохранённого файла при каждом запуске */
export async function masterOverlay(): Promise<void> {
  const file = await kvGet<Blob>('file').catch(() => undefined), key = await kvGet<CryptoKey>('master').catch(() => undefined)
  if (!file) return
  try {
    const u = await openUpdate(file)
    await useOverlay(u)
    if (key) for (const [p, d] of Object.entries((await fromJson<{ files: Record<string, string> }>(await unseal(MASTER, await u.part('master'), key))).files)) addImage(p, unb64(d))
  } catch { /* файл повреждён: мир останется, пропадут только новые картинки */ }
}
