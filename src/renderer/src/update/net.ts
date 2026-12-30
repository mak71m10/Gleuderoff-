// Обновления по сети: приложения сами узнают о новом мире и новой версии программы.
// Раздача бесплатная: ветка obnovleniya этого репозитория, запасной адрес — папка на сайте мира.
// latest.json подписан ключом автора; файлы называются своим SHA-256, поэтому не изменившееся не качается второй раз.
import { create } from 'zustand'
import { PLAYER, SITE, playerBlock, worldBuilt } from '../player/full'
import { hex, openUpdate, pack, type Bytes, type Meta } from './file'
import { kvGet, kvSet } from './overlay'
import { SHELL, nativeShell } from './shell'
import { UPDATE_KEY } from './key'

declare const __BUILD__: number
export const BUILD = typeof __BUILD__ === 'number' ? __BUILD__ : 0
export interface AppRelease { build: number; shell: number; version: string; note: string; files: { p: string; size: number; sha: string }[] }
export interface Latest { format: 1; world?: Meta; player?: AppRelease; master?: AppRelease }
export const SOURCES: string[] = import.meta.env?.VITE_UPDATE_URL ? [import.meta.env.VITE_UPDATE_URL] : ['https://raw.githubusercontent.com/mak71m10/Gleuderoff-/obnovleniya/', 'https://mak71m10.github.io/Gleuderoff-/obnovleniya/']
export const RELEASES = 'https://github.com/mak71m10/Gleuderoff-/releases/latest'
const HOUR = 3600e3

interface Net {
  step: 'idle' | 'found' | 'loading' | 'ready' | 'master' | 'installer'
  title: string; note: string; bytes: number; done: number; error: string; checked: number
  /** мастеру: скачанный файл мира ждёт согласия */
  file?: Blob
}
export const useNet = create<Net>(() => ({ step: 'idle', title: '', note: '', bytes: 0, done: 0, error: '', checked: 0 }))
const set = useNet.setState
export const isAuto = (): boolean => localStorage.getItem('gleuderoff.auto') !== '0'
export const setAuto = (on: boolean): void => localStorage.setItem('gleuderoff.auto', on ? '1' : '0')
/** мобильная связь или режим экономии: без спроса не качаем */
const costly = (): boolean => { const c = (navigator as { connection?: { type?: string; saveData?: boolean } }).connection; return !!c && (c.type === 'cellular' || !!c.saveData) }

const sha = async (b: BufferSource): Promise<string> => hex(await crypto.subtle.digest('SHA-256', b))
const raw = (s: string): Bytes => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
export async function verify(text: string, key = UPDATE_KEY): Promise<Latest> {
  const { body, sig } = JSON.parse(text) as { body: string; sig: string }
  const pub = await crypto.subtle.importKey('spki', raw(key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
  if (!await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, raw(sig), new TextEncoder().encode(body))) throw Error('Подпись обновления не подошла.')
  const l = JSON.parse(body) as Latest
  if (l.format !== 1) throw Error('Это обновление для более новой программы.')
  return l
}
async function get(url: string, ms: number): Promise<Response> {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms)
  try { const r = await fetch(url, { cache: 'no-store', signal: stop.signal }); if (!r.ok) throw Error(String(r.status)); return r } finally { clearTimeout(t) }
}
const stamp = (l: Latest): number => Math.max(l.world?.built ?? 0, l.player?.build ?? 0, l.master?.build ?? 0)
async function latest(): Promise<Latest | null> {
  const all = await Promise.all(SOURCES.map(async (s) => { try { return await verify(await (await get(s + 'latest.json', 15000)).text()) } catch { return null } }))
  return all.filter((x): x is Latest => !!x).sort((a, b) => stamp(b) - stamp(a))[0] ?? null
}
/** файл по его отпечатку: по три попытки, оба адреса */
export async function byHash(h: string, size: number): Promise<Bytes> {
  for (let i = 0; i < 3; i++) for (const s of SOURCES) try {
    const b = new Uint8Array(await (await get(`${s}f/${h}`, 120000)).arrayBuffer())
    if (b.length === size && await sha(b) === h) return b
  } catch { /* следующая попытка */ }
  throw Error('Связь прервалась. Обновление докачается в следующий раз.')
}
/** очередь по четыре файла */
async function pool<T>(list: T[], fn: (x: T) => Promise<void>): Promise<void> {
  const todo = [...list]
  await Promise.all(Array.from({ length: 4 }, async () => { for (let x = todo.shift(); x !== undefined; x = todo.shift()) await fn(x) }))
}

/** какие части мира нужны этому устройству: закрытые блоки чужих стран не качаются */
export const wanted = (name: string, home: string | null, master: boolean): boolean => master ? !name.startsWith('c/') : name.startsWith('c/') ? name === 'c/' + home : name !== 'world' && name !== 'master'

interface Plan { latest: Latest; world?: Meta; app?: AppRelease; missing: AppRelease['files']; need: Meta['parts'] }
let plan: Plan | null = null, busy = false

async function makePlan(l: Latest): Promise<Plan> {
  const p: Plan = { latest: l, missing: [], need: [] }
  const mine = PLAYER ? worldBuilt() : Math.max(BUILD, (await kvGet<Meta>('meta').catch(() => undefined))?.built ?? 0)
  // мир уже скачан и ждёт перезапуска — второй раз не качаем
  const waiting = PLAYER ? await kvGet<Blob>('file').then((f) => f && openUpdate(f)).catch(() => undefined) : undefined
  if (l.world && l.world.built > Math.max(mine, waiting?.meta.built ?? 0)) {
    p.world = l.world
    const have = new Set(waiting?.meta.parts.map((x) => x.sha))
    p.need = l.world.parts.filter((x) => wanted(x.name, playerBlock(), !PLAYER) && !have.has(x.sha))
  }
  const app = PLAYER ? l.player : l.master, shell = nativeShell()
  if (app && shell && app.build > BUILD && !(await shell.bad()).includes(app.build)) {
    p.app = app
    if (app.shell <= SHELL) p.missing = await shell.missing(app)
  }
  return p
}
const size = (p: Plan): number => [...p.need, ...p.missing].reduce((s, x) => s + x.size, 0)

export async function check(byHand = false): Promise<void> {
  if (SITE || busy || !navigator.onLine) { if (byHand && !navigator.onLine) set({ error: 'Нет сети. Приложение работает и без неё.' }); return }
  const { step } = useNet.getState()
  if (step === 'ready' || step === 'loading') return
  busy = true
  try {
    const l = await latest()
    if (!l) { if (byHand) set({ error: 'Не удалось связаться с сервером обновлений.' }); return }
    set({ checked: Date.now(), error: '' })
    plan = await makePlan(l)
    const { world, app } = plan
    if (!world && !app) { set({ step: 'idle' }); return }
    if (app && app.shell > SHELL && !world) { set({ step: 'installer', title: `Вышла версия ${app.version}`, note: app.note }); return }
    set({ step: 'found', title: world?.title ?? `Программа ${app!.version}`, note: world?.note || app?.note || '', bytes: size(plan), done: 0 })
  } finally { busy = false }
  if (isAuto() && !costly()) await download()
}

export async function download(): Promise<void> {
  if (busy || !plan) return
  busy = true
  const p = plan, shell = nativeShell()
  set({ step: 'loading', done: 0, error: '' })
  const add = (n: number): void => set((s) => ({ done: s.done + n }))
  try {
    const got = new Map<string, Bytes>()
    await pool(p.need, async (x) => { got.set(x.name, await byHash(x.sha, x.size)); add(x.size) })
    let file: Blob | undefined
    if (p.world) {
      const old = PLAYER ? await kvGet<Blob>('file').then((f) => f && openUpdate(f)).catch(() => undefined) : undefined
      const parts = new Map<string, Bytes>(), rest: Meta['parts'] = []
      for (const x of p.world.parts) {
        if (!wanted(x.name, playerBlock(), !PLAYER)) { rest.push(x); continue }
        const same = old?.meta.parts.find((o) => o.sha === x.sha)
        parts.set(x.name, got.get(x.name) ?? await old!.part(same!.name))
      }
      const { parts: _, format: __, ...head } = p.world
      file = new Blob([await pack({ ...head, rest }, parts)])
      await openUpdate(file)
      if (PLAYER) await kvSet({ file })
    }
    if (p.app && p.app.shell <= SHELL && shell) {
      await pool(p.missing, async (f) => { await shell.put(p.app!.build, f.p, await byHash(f.sha, f.size)); add(f.size) })
      await shell.activate(p.app)
    }
    // у мастера свой мир: слияние показываем и ждём согласия
    if (!PLAYER && file) set({ step: 'master', file })
    else set({ step: 'ready' })
  } catch (e) {
    set({ step: 'found', error: e instanceof Error && /[А-Яа-я]/.test(e.message) ? e.message : 'Не хватило места или прервалась связь.' })
  } finally { busy = false }
}

/** ввели код, которого этот мир не знает: качаем свежий мир сразу, даже по мобильной связи */
export async function freshWorld(): Promise<void> {
  for (let i = 0; busy && i < 600; i++) await new Promise((ok) => setTimeout(ok, 500))
  if (busy || !navigator.onLine) return
  const l = await latest(), p = l && await makePlan(l)
  if (!p?.world) return
  plan = { ...p, app: undefined, missing: [] }
  await download()
  const { step, error } = useNet.getState()
  if (step !== 'ready') throw Error(error)
}

/** при запуске, при появлении сети и раз в полчаса */
export function watchUpdates(): () => void {
  if (SITE || import.meta.env.DEV) return () => {}
  void nativeShell()?.ok()
  const soon = setTimeout(() => void check(), 4000), often = setInterval(() => void check(), HOUR / 2)
  const back = (): void => void check(), seen = (): void => { if (!document.hidden && Date.now() - useNet.getState().checked > HOUR / 4) void check() }
  window.addEventListener('online', back); document.addEventListener('visibilitychange', seen)
  return () => { clearTimeout(soon); clearInterval(often); window.removeEventListener('online', back); document.removeEventListener('visibilitychange', seen) }
}
