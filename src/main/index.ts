import { app, BrowserWindow, dialog, ipcMain, nativeImage, net, protocol, shell } from 'electron'
import { dirname, join, basename, extname, normalize, sep } from 'path'
import { pathToFileURL } from 'url'
import { promises as fs, existsSync, watchFile } from 'fs'
import { randomBytes } from 'crypto'
import { buildUpdate } from './updateBuild'
import { MASTER, badPath } from '../renderer/src/update/file'
import { makeShell } from './shell'
import { pushUpdate } from './updatePush'
import { UPDATE_KEY } from '../renderer/src/update/key'
import { migrateOzukawa } from './ozukawaMigration'
import { migrateVeka } from './vekaMigration'
import { migrateCountryLore, migrateZlatai, polishOldCountry, replaceConceptCountry, replaceCountryLore } from './countryLoreMigration'
import { migrateOldPolish } from './oldPolishMigration'
import { OLD_PORTRAIT, OLD_TEXT, print } from './worldV114'
import { OLD_HOME, OLD_PORTRAIT as OLD_FACE, OLD_SPOT, OLD_TEXT as OLD_LINES } from './worldV115'
import { OLD_ECON, OLD_PORTRAIT as OLD_FACE_116 } from './worldV116'
import { OLD_PORTRAIT as OLD_FACE_117 } from './worldV117'
import { OLD_118 } from './worldV118'
import type { WorldData } from '../renderer/src/types'

// Файлы мира отдаются рендереру через схему world://asset/<относительный путь>
protocol.registerSchemesAsPrivileged([
  { scheme: 'world', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
])

const MAX_BACKUPS = 40

function defaultWorldSource(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'default-world')
    : join(app.getAppPath(), 'resources', 'default-world')
}

function worldDir(): string {
  return join(app.getPath('documents'), 'Gleuderoff', 'worlds', 'gleuderoff')
}

async function ensureWorld(): Promise<string> {
  const dir = worldDir()
  if (!existsSync(join(dir, 'world.json'))) {
    await fs.mkdir(dir, { recursive: true })
    await fs.cp(defaultWorldSource(), dir, { recursive: true })
  }
  return dir
}

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Обновление мира пользователя до новой версии стартового мира.
 * v1 -> v2: карта и государства перенесены из PSD (другая система координат), календарь «Реквием», статьи лора.
 * Метки пользователя пересчитываются в новые координаты, его записи справочника сохраняются.
 */
/** Убирает пометки «черновик»: теги, строки «_черновик_», «(черновик)» (тот же код — scripts/strip-draft.mjs) */
function stripDraft<T>(node: T): T {
  if (Array.isArray(node)) {
    const out: unknown[] = []
    for (const v of node) { if (typeof v === 'string' && /^черновик$/i.test(v.trim())) continue; out.push(stripDraft(v)) }
    return out as T
  }
  if (node && typeof node === 'object') {
    const o = node as Record<string, unknown>
    for (const k of Object.keys(o)) o[k] = stripDraft(o[k])
    return node
  }
  if (typeof node === 'string' && /черновик/i.test(node)) {
    return node
      .replace(/\n*_[^_\n]*черновик[^_\n]*_/gi, '')
      .replace(/ ?Придумано по поручению автора[^.]*черновик\.?/gi, '')
      .replace(/ ?\([^()]*черновик[^()]*\)/gi, '')
      .replace(/[ \t]*[—-][ \t]*черновик\b/gi, '')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/\s+$/, '') as T
  }
  return node
}

async function migrateWorld(dir: string): Promise<void> {
  const file = join(dir, 'world.json')
  const user: Json = JSON.parse(await fs.readFile(file, 'utf8'))
  const def: Json = JSON.parse(await fs.readFile(join(defaultWorldSource(), 'world.json'), 'utf8'))
  if ((user.version ?? 1) >= def.version) return

  await fs.copyFile(file, join(dir, `world-before-v${def.version}.json`))
  await fs.cp(join(defaultWorldSource(), 'maps'), join(dir, 'maps'), { recursive: true, force: true })
  // v107: портреты перерисованы — старые файлы с тем же именем откладываются в portraits-before-v107, ничего не пропадает
  if ((user.version ?? 1) < 107) {
    const from = join(defaultWorldSource(), 'portraits'), to = join(dir, 'portraits'), old = join(dir, 'portraits-before-v107')
    for (const f of await fs.readdir(from).catch(() => [] as string[])) {
      const [a, b] = await Promise.all([fs.stat(join(from, f)), fs.stat(join(to, f)).catch(() => null)])
      if (!a.isFile() || !b || a.size === b.size) continue
      await fs.mkdir(old, { recursive: true })
      await fs.rename(join(to, f), join(old, f))
    }
  }
  // v114: каноничные портреты глав Домов — прежние файлы откладываются в portraits-before-v114
  if ((user.version ?? 1) < 114) for (const [f, size] of Object.entries(OLD_PORTRAIT)) {
    const was = join(dir, 'portraits', f), old = join(dir, 'portraits-before-v114')
    if ((await fs.stat(was).catch(() => null))?.size !== size) continue
    await fs.mkdir(old, { recursive: true })
    await fs.rename(was, join(old, f))
  }
  // v115, v116: портреты, нарисованные заново: прежние картинки из выпусков откладываются, картинки мастера не трогаем
  for (const [v, faces] of [[115, OLD_FACE], [116, OLD_FACE_116], [117, OLD_FACE_117]] as const) if ((user.version ?? 1) < v) {
    const old = join(dir, `portraits-before-v${v}`)
    await fs.mkdir(old, { recursive: true })
    await Promise.all(Object.entries(faces).map(async ([f, sizes]) => {
      const was = join(dir, 'portraits', f + '.webp'), size = (await fs.stat(was).catch(() => null))?.size
      if (size != null && sizes.includes(size)) await fs.rename(was, join(old, f + '.webp'))
    }))
  }
  // портреты персонажей (если есть) — копируются, не затирая картинки автора
  await fs.cp(join(defaultWorldSource(), 'portraits'), join(dir, 'portraits'), { recursive: true, force: false }).catch(() => undefined)
  await fs.cp(join(defaultWorldSource(), 'assets'), join(dir, 'assets'), { recursive: true, force: false }).catch(() => undefined)
  // иллюстрации книг
  await fs.cp(join(defaultWorldSource(), 'books'), join(dir, 'books'), { recursive: true, force: true }).catch(() => undefined)

  if ((user.version ?? 1) < 2) {
    const oldMap = user.maps.find((m: Json) => m.id === 'world')
    const newMap = def.maps.find((m: Json) => m.id === 'world')
    const kx = newMap.width / oldMap.width
    const ky = newMap.height / oldMap.height
    for (const p of user.places) {
      if (p.mapId !== 'world') continue
      p.x = Math.round(p.x * kx * 10) / 10
      p.y = Math.round(p.y * ky * 10) / 10
    }
    user.maps = [newMap, ...user.maps.filter((m: Json) => m.id !== 'world')]
    user.states = def.states
    user.regions = [...def.regions, ...user.regions.filter((r: Json) => r.mapId !== 'world')]
    user.calendar = def.calendar
  }
  if ((user.version ?? 1) < 3) {
    // v3: подложка улучшена нейросетью и нарезана на плитки
    const newMap = def.maps.find((m: Json) => m.id === 'world')
    const map = user.maps.find((m: Json) => m.id === 'world')
    if (map) Object.assign(map, { image: newMap.image, tiles: newMap.tiles })
  }
  if ((user.version ?? 1) < 4) mergeLoreV4(user, def)
  if ((user.version ?? 1) < 5) mergeHistoryV5(user, def)
  if ((user.version ?? 1) < 8) {
    // v8: карта провинций (тысячи провинций, иерархия, постепенная история) вместо векторных участков
    if (isEmpty(user.provinces)) user.provinces = structuredClone(def.provinces)
    if (isEmpty(user.adminRegions)) user.adminRegions = structuredClone(def.adminRegions)
    const wm = user.maps.find((m: Json) => m.id === 'world')
    const dm = def.maps.find((m: Json) => m.id === 'world')
    if (wm && dm) wm.provinceMap = dm.provinceMap
    const untouched = (r: Json): boolean => r.mapId === 'world' && r.owners.length === 1 && r.owners[0].date === null
    user.regions = user.regions.filter((r: Json) => !untouched(r))
    const defStates = new Map<string, Json>(def.states.map((s: Json) => [s.id, s]))
    user.states = [...user.states.filter((s: Json) => !String(s.id).startsWith('hist-')), ...structuredClone(def.states.filter((s: Json) => String(s.id).startsWith('hist-')))]
    for (const us of user.states) {
      const ds = defStates.get(us.id)
      if (ds && !String(us.id).startsWith('hist-')) {
        us.from = ds.from
        us.to = ds.to
      }
    }
  }
  if ((user.version ?? 1) < 7) {
    // v7: Креит входил в Империю 150–980 — нетронутые участки карты мира заменяются заново
    const untouched = (r: Json): boolean => r.mapId === 'world' && r.owners.length === 1 && r.owners[0].date === null
    user.regions = [...user.regions.filter((r: Json) => !untouched(r)), ...structuredClone(def.regions.filter((r: Json) => r.mapId === 'world'))]
  }
  if ((user.version ?? 1) < 6) {
    // v6: даты основания стран, чья история целиком от составителя (Империя существует с эпохи княжеств)
    const defStates = new Map<string, Json>(def.states.map((s: Json) => [s.id, s]))
    for (const us of user.states) {
      const ds = defStates.get(us.id)
      if (ds && us.history.every((c: Json) => String(c.id).startsWith('lore-'))) us.from = ds.from
    }
  }
  if ((user.version ?? 1) < 9) {
    // v9: карта рельефа и поселения провинций (объёмные модели)
    const wm = user.maps.find((m: Json) => m.id === 'world')
    const dm = def.maps.find((m: Json) => m.id === 'world')
    if (wm && dm) wm.terrainMap = dm.terrainMap
    const defProv = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProv.get(p.id)
      if (!dp) continue
      if (p.settlement === undefined) p.settlement = structuredClone(dp.settlement ?? null)
      if (p.coastal === undefined) p.coastal = dp.coastal
    }
  }
  if ((user.version ?? 1) < 10) {
    // v10: новая подробная подложка 32768 px (плитки 1024), сглаженные провинции — соседи и поселения заново
    const wm = user.maps.find((m: Json) => m.id === 'world')
    const dm = def.maps.find((m: Json) => m.id === 'world')
    if (wm && dm) {
      wm.tiles = structuredClone(dm.tiles)
      delete wm.terrainMap
    }
    const defProv = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProv.get(p.id)
      if (!dp) continue
      p.neighbors = structuredClone(dp.neighbors)
      p.settlement = structuredClone(dp.settlement ?? null)
      p.coastal = dp.coastal
    }
  }
  if ((user.version ?? 1) < 13) {
    // v13: проработка Империи — лор («lore-…») заменяется, история провинций, описания поселений, дома регионов, битвы
    const defEntries = new Map<string, Json>(def.entries.map((e: Json) => [e.id, e]))
    user.entries = [...user.entries.filter((e: Json) => !String(e.id).startsWith('lore-') || !defEntries.has(e.id)).filter((e: Json) => !String(e.id).startsWith('lore-battle-')), ...structuredClone(def.entries.filter((e: Json) => String(e.id).startsWith('lore-')))]
    user.states = [...user.states.filter((s: Json) => !String(s.id).startsWith('hist-')), ...structuredClone(def.states.filter((s: Json) => String(s.id).startsWith('hist-')))]
    const defStates = new Map<string, Json>(def.states.map((s: Json) => [s.id, s]))
    for (const us of user.states) {
      const ds = defStates.get(us.id)
      if (!ds || String(us.id).startsWith('hist-')) continue
      us.from = ds.from
      us.to = ds.to
      // карточки, которые составил лор (Империя, вассалы): поля и история — из стартового мира
      if (['Империя', 'Корона Аргус', 'Графство Мангениум', 'Графство Штирия'].includes(ds.base.name)) {
        us.base = { ...us.base, ...structuredClone(ds.base) }
        us.history = structuredClone(ds.history)
        if (ds.factions) us.factions = structuredClone(ds.factions)
      }
    }
    const defProv = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProv.get(p.id)
      if (!dp) continue
      p.owners = structuredClone(dp.owners)
      p.settlement = structuredClone(dp.settlement ?? null)
      if (dp.description) p.description = dp.description
      if (dp.landmark) p.landmark = dp.landmark
    }
    const defAdmin = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) {
      const da = defAdmin.get(a.id)
      if (!da) continue
      if (da.houseId) a.houseId = da.houseId
      if (da.description && (!a.description || a.descAuto !== false)) {
        a.description = da.description
        a.descAuto = true
      }
    }
    const defPlaces = def.places.filter((p: Json) => String(p.id).startsWith('lore-'))
    const defPlaceIds = new Set(defPlaces.map((p: Json) => p.id))
    user.places = [...user.places.filter((p: Json) => !defPlaceIds.has(p.id) && !String(p.id).startsWith('lore-battle-')), ...structuredClone(defPlaces)]
  }
  if ((user.version ?? 1) < 14) {
    // v14: отколовшиеся от Республики государства больше не возвращаются Империи в 980 г.; походы армий
    const defProv = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProv.get(p.id)
      if (!dp) continue
      p.owners = structuredClone(dp.owners)
      p.settlement = structuredClone(dp.settlement ?? null)
      if (dp.description) p.description = dp.description
      if (dp.landmark) p.landmark = dp.landmark
      else delete p.landmark
    }
    const lorePlaces = def.places.filter((p: Json) => String(p.id).startsWith('lore-'))
    const ids = new Set(lorePlaces.map((p: Json) => p.id))
    user.places = [...user.places.filter((p: Json) => !ids.has(p.id)), ...structuredClone(lorePlaces)]
    user.armies = [...(user.armies ?? []).filter((a: Json) => !String(a.id).startsWith('lore-')), ...structuredClone(def.armies ?? [])]
  }
  if ((user.version ?? 1) < 16) {
    // v16: Корона Аргус — пять княжеств, Дом Аргус и Совет Крови, системы власти по годам, младшие дома, Сенат, армия, мятежи 976–977,
    // столица Норерштадт, описания поселений. Лор («lore-…») и история провинций — из стартового мира
    const defIds = new Set(def.entries.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !String(e.id).startsWith('lore-') || !defIds.has(e.id)), ...structuredClone(def.entries.filter((e: Json) => String(e.id).startsWith('lore-')))]
    user.states = [...user.states.filter((s: Json) => !String(s.id).startsWith('hist-')), ...structuredClone(def.states.filter((s: Json) => String(s.id).startsWith('hist-')))]
    const ds = def.states.find((s: Json) => s.base.name === 'Корона Аргус')
    const us = user.states.find((s: Json) => s.id === ds?.id)
    if (ds && us) {
      us.base = { ...us.base, ...structuredClone(ds.base) }
      us.history = structuredClone(ds.history)
      us.factions = structuredClone(ds.factions)
    }
    const defProv = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProv.get(p.id)
      if (!dp) continue
      p.owners = structuredClone(dp.owners)
      p.settlement = structuredClone(dp.settlement ?? null)
      if (dp.description) p.description = dp.description
    }
    const defAdmin = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) {
      const da = defAdmin.get(a.id)
      if (!da) continue
      if (da.houseId) a.houseId = da.houseId
      if (da.description && (!a.description || a.descAuto !== false)) {
        a.description = da.description
        a.descAuto = true
      }
    }
    const lorePlaces = def.places.filter((p: Json) => String(p.id).startsWith('lore-'))
    const ids = new Set(lorePlaces.map((p: Json) => p.id))
    user.places = [...user.places.filter((p: Json) => !ids.has(p.id) && !String(p.id).startsWith('lore-battle-')), ...structuredClone(lorePlaces)]
    user.armies = [...(user.armies ?? []).filter((a: Json) => !String(a.id).startsWith('lore-')), ...structuredClone(def.armies ?? [])]
    // Верховный совет и Сенат Короны: составы, законы и голоса по годам
    user.legislatures = structuredClone(def.legislatures ?? [])
  }
  if ((user.version ?? 1) < 17) {
    // v17: Республика — Временное правительство, Освобождение 977 г. по городам, Охота, Ночь Ножниц, канцлер, дома, губернаторы,
    // армия, Народное собрание с выборами по весу голоса, кабинеты, городские парламенты, Совет рабочих, особые места
    const defIds = new Set(def.entries.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !String(e.id).startsWith('lore-') || !defIds.has(e.id)), ...structuredClone(def.entries.filter((e: Json) => String(e.id).startsWith('lore-')))]
    user.states = [...user.states.filter((s: Json) => !String(s.id).startsWith('hist-')), ...structuredClone(def.states.filter((s: Json) => String(s.id).startsWith('hist-')))]
    const ds = def.states.find((s: Json) => s.base.name === 'Республика')
    const us = user.states.find((s: Json) => s.id === ds?.id)
    if (ds && us) {
      us.base = { ...us.base, ...structuredClone(ds.base) }
      us.history = structuredClone(ds.history)
      us.factions = structuredClone(ds.factions)
    }
    const defProv = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProv.get(p.id)
      if (!dp) continue
      p.owners = structuredClone(dp.owners)
      p.settlement = structuredClone(dp.settlement ?? null)
      if (dp.description) p.description = dp.description
      if (dp.cityMapId) p.cityMapId = dp.cityMapId
    }
    const defAdmin = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) {
      const da = defAdmin.get(a.id)
      if (!da) continue
      if (da.houseId !== undefined) a.houseId = da.houseId
      if (da.description && (!a.description || a.descAuto !== false)) {
        a.description = da.description
        a.descAuto = true
      }
    }
    // планы городов Республики (генератор Watabou + city-maps.mjs): картинки уже скопированы вместе с maps;
    // метки зданий city-* добавятся ниже вместе с прочими новыми местами
    const cityMaps = (def.maps ?? []).filter((m: Json) => String(m.id).startsWith('map-city-'))
    const cityIds = new Set(cityMaps.map((m: Json) => m.id))
    user.maps = [...user.maps.filter((m: Json) => !cityIds.has(m.id)), ...structuredClone(cityMaps)]
    const lorePlaces = def.places.filter((p: Json) => String(p.id).startsWith('lore-'))
    const ids = new Set(lorePlaces.map((p: Json) => p.id))
    user.places = [...user.places.filter((p: Json) => !ids.has(p.id) && !String(p.id).startsWith('lore-battle-') && !String(p.id).startsWith('lore-rp-')), ...structuredClone(lorePlaces)]
    user.armies = [...(user.armies ?? []).filter((a: Json) => !String(a.id).startsWith('lore-')), ...structuredClone(def.armies ?? [])]
    user.legislatures = structuredClone(def.legislatures ?? [])
  }
  if ((user.version ?? 1) < 19) {
    // v18: план Хауссера по эскизу автора (scripts/hausser-plan.mjs); v19: планы городов, городков, портов и кастр
    // Империи и Короны Аргус. Карты, вход из столицы или провинции; метки зданий city-* добавятся ниже со всеми новыми местами
    const cityMaps = (def.maps ?? []).filter((m: Json) => String(m.id).startsWith('map-city-'))
    const cityIds = new Set(cityMaps.map((m: Json) => m.id))
    user.maps = [...user.maps.filter((m: Json) => !cityIds.has(m.id)), ...structuredClone(cityMaps)]
    for (const m of cityMaps) {
      const up = m.placeId && user.places.find((p: Json) => p.id === m.placeId)
      if (up && !up.innerMapId) up.innerMapId = m.id
    }
    const defCity = new Map<number, string>((def.provinces ?? []).filter((p: Json) => p.cityMapId).map((p: Json) => [p.id, p.cityMapId]))
    for (const p of user.provinces ?? []) if (!p.cityMapId && defCity.has(p.id)) p.cityMapId = defCity.get(p.id)
  }
  if ((user.version ?? 1) < 20) {
    // v20: южные республики — доимперский юг, канцлерские дома, парламенты с цензом и партиями, рабочие комитеты,
    // описания поселений, столицы; планы всех южных городов и деревень. Перерисованы Корельвейлер, Дальау и Тирельлаге —
    // их метки зданий city-* заменяются целиком (свои локации пользователя в зданиях — с другими id — не трогаются)
    const defIds = new Set(def.entries.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !String(e.id).startsWith('lore-') || !defIds.has(e.id)), ...structuredClone(def.entries.filter((e: Json) => String(e.id).startsWith('lore-')))]
    const SOUTH = ['Тоскана', 'Вуфинская Республика', 'Республика Шеша', 'Кальтранская Республика']
    for (const ds of def.states.filter((s: Json) => SOUTH.includes(s.base.name))) {
      const us = user.states.find((s: Json) => s.id === ds.id)
      if (us) {
        us.base = { ...us.base, ...structuredClone(ds.base) }
        us.factions = structuredClone(ds.factions)
      }
    }
    user.states = [...user.states.filter((s: Json) => !String(s.id).startsWith('hist-south-')), ...structuredClone(def.states.filter((s: Json) => String(s.id).startsWith('hist-south-')))]
    const southIds = new Set(def.states.filter((s: Json) => SOUTH.includes(s.base.name)).map((s: Json) => s.id))
    const defProv = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProv.get(p.id)
      if (!dp) continue
      if (dp.cityMapId) p.cityMapId = dp.cityMapId
      if (!southIds.has(dp.owners?.at(-1)?.[1])) continue
      p.owners = structuredClone(dp.owners)
      p.description = dp.description
    }
    const cityMaps = (def.maps ?? []).filter((m: Json) => String(m.id).startsWith('map-city-'))
    const cityIds = new Set(cityMaps.map((m: Json) => m.id))
    user.maps = [...user.maps.filter((m: Json) => !cityIds.has(m.id)), ...structuredClone(cityMaps)]
    user.places = user.places.filter((p: Json) => !String(p.id).startsWith('city-'))
    for (const m of cityMaps) {
      const up = m.placeId && user.places.find((p: Json) => p.id === m.placeId)
      if (up && !up.innerMapId) up.innerMapId = m.id
    }
    user.legislatures = structuredClone(def.legislatures ?? [])
  }
  if ((user.version ?? 1) < 21) {
    // v21: походы армий идут по дорогам и местности (scripts/army-routes.mjs); планы всех деревень, замков и посёлков
    // Империи, Короны Аргус, Республики и Святой церкви; портреты депутатов южных парламентов; Святая церковь —
    // папы, святые архиепископы, ордена, Совет, иерархия, архиепархии, описания поселений
    const defIds = new Set(def.entries.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !String(e.id).startsWith('lore-') || !defIds.has(e.id)), ...structuredClone(def.entries.filter((e: Json) => String(e.id).startsWith('lore-')))]
    const HOLY = ['Святая церковь', 'Архиепархия Луправена', 'Архиепархия Ошоморида', 'Архиепископия Окрупия', 'Архиепархия Бувезеона']
    const holyIds = new Set<string>()
    for (const ds of def.states.filter((s: Json) => HOLY.includes(s.base.name))) {
      holyIds.add(ds.id)
      const us = user.states.find((s: Json) => s.id === ds.id)
      if (us) us.base = { ...us.base, ...structuredClone(ds.base) }
    }
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && holyIds.has(dp.owners?.at(-1)?.[1])) p.description = dp.description
    }
    const defArmies = new Map<string, Json>((def.armies ?? []).map((a: Json) => [a.id, a]))
    user.armies = (user.armies ?? []).map((a: Json) => (defArmies.has(a.id) ? structuredClone(defArmies.get(a.id)) : a))
    const cityMaps = (def.maps ?? []).filter((m: Json) => String(m.id).startsWith('map-city-'))
    const cityIds = new Set(cityMaps.map((m: Json) => m.id))
    user.maps = [...user.maps.filter((m: Json) => !cityIds.has(m.id)), ...structuredClone(cityMaps)]
    user.places = user.places.filter((p: Json) => !String(p.id).startsWith('city-'))
    const defCity = new Map<number, string>((def.provinces ?? []).filter((p: Json) => p.cityMapId).map((p: Json) => [p.id, p.cityMapId]))
    for (const p of user.provinces ?? []) if (defCity.has(p.id)) p.cityMapId = defCity.get(p.id)
    user.legislatures = structuredClone(def.legislatures ?? [])
  }
  if ((user.version ?? 1) < 22) {
    // v22: походы Святого ордена на материк (978–979), осада Корины и костры 979 г.; портреты членов Верховного совета,
    // Сената Короны и Совета святых архиепископов. Новые лорные походы добавляются, свои походы пользователя не трогаются
    const have = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => !have.has(a.id)))]
    user.legislatures = structuredClone(def.legislatures ?? [])
    const places = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => p.id.startsWith('lore-ch-') && !places.has(p.id)))]
    // хранитель библиотеки Иероним Гласиан — отдельная запись (раньше совпадал по id с самой библиотекой)
    const hier = (def.entries ?? []).find((e: Json) => e.id === 'lore-ch-hieronym')
    if (hier && !(user.entries ?? []).some((e: Json) => e.id === hier.id)) user.entries = [...(user.entries ?? []), structuredClone(hier)]
  }
  if ((user.version ?? 1) < 23) {
    // v23: Графство Штирия — вместо великого герцогства; граф Конрад, род Штирийских, Немая палата, Ночной рынок,
    // Вексельный дом, Ночной совет, описания и планы всех поселений, роты на перевалах 978 г.
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Графство Штирия')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-sty-') || ['lore-house-styria', 'lore-styria-now', 'lore-vampires'].includes(e.id)
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) { p.description = dp.description; if (dp.cityMapId) p.cityMapId = dp.cityMapId }
    }
    const cityMaps = (def.maps ?? []).filter((m: Json) => String(m.id).startsWith('map-city-') && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-sty-') || String(x.id).startsWith('lore-army-sty-') || cityMaps.some((m: Json) => x.mapId === m.id)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
    user.legislatures = structuredClone(def.legislatures ?? [])
  }
  if ((user.version ?? 1) < 25) {
    // v25: Графство Мангениум — граф Жан Наний и дом Орнибуций вместо графини Изабеллы, города Манген, Ним, Нарни, Граднец,
    // Совет Десяти графа, описания и планы всех поселений
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Графство Мангениум')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-man-') || ['lore-house-mangenium', 'lore-mangenium-now'].includes(e.id)
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) { p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description; if (dp.cityMapId) p.cityMapId = dp.cityMapId }
    }
    const defAreas = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) { const da = defAreas.get(a.id); if (da && /^Округ (Манген|Ним|Нарни)$/.test(da.name)) a.name = da.name }
    const cityMaps = (def.maps ?? []).filter((m: Json) => String(m.id).startsWith('map-city-') && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-man-') || String(x.id).startsWith('lore-army-man-') || cityMaps.some((m: Json) => x.mapId === m.id)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
    user.legislatures = structuredClone(def.legislatures ?? [])
  }
  if ((user.version ?? 1) < 27) {
    // v27: Имперские изгнанники — Сабельная ставка, местоблюстители, генералы и коменданты, крепости, набеги,
    // описания и планы всех поселений
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Имперские Изгнанники')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-ex-')
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) { p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description; if (dp.cityMapId) p.cityMapId = dp.cityMapId }
    }
    const cityMaps = (def.maps ?? []).filter((m: Json) => String(m.id).startsWith('map-city-') && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-ex-') || String(x.id).startsWith('lore-army-ex-') || cityMaps.some((m: Json) => x.mapId === m.id)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 28) {
    // v28: Земли Севера — Каменный круг, девять кланов, Седые, конунги, Тингвёлль, описания и планы поселений
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Земли Севера')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-no-') || e.id === 'lore-book-houses'
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) { p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description; if (dp.cityMapId) p.cityMapId = dp.cityMapId }
    }
    const cityMaps = (def.maps ?? []).filter((m: Json) => String(m.id).startsWith('map-city-') && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-no-') || String(x.id).startsWith('lore-army-no-') || cityMaps.some((m: Json) => x.mapId === m.id)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 29) {
    // v29: Креит — род Мальмгримов, Выводок и Жатва, Слушающие, этты, гарды вместо городов, описания и планы поселений
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Креит')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-kr-') || e.id === 'lore-book-houses'
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    // «Нордланд 2» — рабочее имя генератора; теперь Эйдварская земля
    const defAdmin = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) { const dn = defAdmin.get(a.id)?.name; if (a.name === 'Нордланд 2' && dn) a.name = dn }
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) { p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description; if (dp.cityMapId) p.cityMapId = dp.cityMapId }
    }
    const cityMaps = (def.maps ?? []).filter((m: Json) => String(m.id).startsWith('map-city-') && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-kr-') || String(x.id).startsWith('lore-army-kr-') || cityMaps.some((m: Json) => x.mapId === m.id)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 30) {
    // v30: Фарвольская лига — род Железных, Первый Молот и Весы Свода, Совет Свода (три палаты), Семь Щитов и Пять Шестерён,
    // Глубинный Дозор, Красная лампа, Безлампье, описания и планы поселений (подгорные чертоги, дварфы, гномы, люди)
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Фарвольская лига')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-fv-') || ['lore-book-houses', 'lore-book-war', 'lore-book-lands'].includes(e.id)
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) { p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description; if (dp.cityMapId) p.cityMapId = dp.cityMapId }
    }
    const cityMaps = (def.maps ?? []).filter((m: Json) => String(m.id).startsWith('map-city-') && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-fv-') || String(x.id).startsWith('lore-army-fv-') || cityMaps.some((m: Json) => x.mapId === m.id)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
    // Совет Свода — новое собрание; остальные собрания пользователя не трогаем
    const fvLeg = (def.legislatures ?? []).find((l: Json) => l.id === 'fv-council')
    if (fvLeg) user.legislatures = [...(user.legislatures ?? []).filter((l: Json) => l.id !== 'fv-council'), structuredClone(fvLeg)]
  }
  if ((user.version ?? 1) < 31) {
    // v31: Высокогорное Княжество — дом Адлерхорн, Лестница Высот и Совет Венца (голос по высоте), Великий Ворот,
    // Колокол жалобы, подгорники; города на вершинах Химмельскранц, Вайсхорн, Шнеевахт; описания и планы поселений
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Высокогорное Княжество')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-hl-') || ['lore-book-houses', 'lore-book-war', 'lore-book-lands'].includes(e.id)
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) { p.name = dp.name; p.owners = structuredClone(dp.owners); p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description; if (dp.cityMapId) p.cityMapId = dp.cityMapId }
    }
    const defAreas = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) { const da = defAreas.get(a.id); if (da && /^Удел (Химмельскранц|Вайсхорн|Шнеевахт)$/.test(da.name)) a.name = da.name }
    const cityMaps = (def.maps ?? []).filter((m: Json) => String(m.id).startsWith('map-city-') && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-hl-') || String(x.id).startsWith('lore-army-hl-') || cityMaps.some((m: Json) => x.mapId === m.id)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 32) {
    // v32: Республика Чеафарал — Совет Двадцати и Соляная урна, дома, протекторы, члены Совета, ложа Тихого часа;
    // описания и планы 91 поселения
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Республика Чеафарал')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-ch-') || ['lore-book-houses', 'lore-book-war', 'lore-book-lands'].includes(e.id)
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) { p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description; if (dp.cityMapId) p.cityMapId = dp.cityMapId }
    }
    // Высокогорное Княжество: города только в горах — Ул-Зум и Грунзум на равнине стали деревнями
    const hl = (def.states ?? []).find((s: Json) => s.base.name === 'Высокогорное Княжество')
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && hl && dp.owners?.at(-1)?.[1] === hl.id) { p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description; if (dp.cityMapId) p.cityMapId = dp.cityMapId }
    }
    const cityMaps = (def.maps ?? []).filter((m: Json) => String(m.id).startsWith('map-city-') && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-ch-') || String(x.id).startsWith('lore-army-ch-') || cityMaps.some((m: Json) => x.mapId === m.id)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 33) {
    // v33: убраны пометки «черновик» отовсюду (по просьбе автора); дальше — Крайдонианская Лига
    stripDraft(user)
    // Крайдонианская Лига — Рейд и Верховный адмирал, дома, адмиралы, Коллегия Флагов; города только на берегу, внутри — рудничные посёлки;
    // описания и планы 77 поселений
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Крайдонианская Лига')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-cr-') || ['lore-book-houses', 'lore-book-war', 'lore-book-lands'].includes(e.id)
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) { p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description; if (dp.cityMapId) p.cityMapId = dp.cityMapId }
    }
    const cityMaps = (def.maps ?? []).filter((m: Json) => String(m.id).startsWith('map-city-') && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-cr-') || String(x.id).startsWith('lore-army-cr-') || cityMaps.some((m: Json) => x.mapId === m.id)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 34) {
    // v34: Княжества Гарефорда — Круг Светоча (десять князей по очереди носят фонарь со Святым Пламенем), дома, 40 людей,
    // города и порты (Орхайм — столица 1010 г.), описания и планы 67 поселений; Светочная башня на площади
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Княжества Гарефорда')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-gf-') || ['lore-book-houses', 'lore-book-war', 'lore-book-lands'].includes(e.id)
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const ourMaps = new Set<string>()
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) {
        p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description
        if (dp.cityMapId) { p.cityMapId = dp.cityMapId; ourMaps.add(dp.cityMapId) }
      }
    }
    const cityMaps = (def.maps ?? []).filter((m: Json) => ourMaps.has(m.id) && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-gf-') || String(x.id).startsWith('lore-army-gf-') || ourMaps.has(x.mapId)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 35) {
    // v35: Королевство Темерия — Порог (Кров, Обход Очагов, Пять Ключей), дома, 32 человека, Вызима/Дориан/Бренна вместо Ливинштейна/Вальельдорфа/Целгарда,
    // описания и планы 52 поселений; Очаг Крова на площади
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Королевство Темерия')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-tm-') || ['lore-book-houses', 'lore-book-war', 'lore-book-lands'].includes(e.id)
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const ourMaps = new Set<string>()
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) {
        p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description
        if (dp.cityMapId) { p.cityMapId = dp.cityMapId; ourMaps.add(dp.cityMapId) }
      }
    }
    const defAreas = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) { const da = defAreas.get(a.id); if (da && ['Округ Вызима', 'Округ Дориан', 'Округ Бренна'].includes(da.name)) a.name = da.name }
    const cityMaps = (def.maps ?? []).filter((m: Json) => ourMaps.has(m.id) && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-tm-') || String(x.id).startsWith('lore-army-tm-') || ourMaps.has(x.mapId)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 36) {
    // v36: большие родословные древа — новые люди (отцы, матери, жёны, мужья, дети, внуки) добавятся ниже вместе с остальными записями стартового мира;
    // здесь — связи «отец», «мать», «супруг» у уже существующих людей (то, что заполнил пользователь, не трогается)
    const defMap = new Map<string, Json>((def.entries ?? []).map((e: Json) => [e.id, e]))
    for (const e of user.entries) {
      if (e.kind !== 'character' || !String(e.id).startsWith('lore-')) continue
      const d = defMap.get(e.id)
      if (!d) continue
      for (const k of ['father', 'mother', 'spouse', 'spouse2', 'spouse3']) if (d.base?.links?.[k] && !e.base.links?.[k]) e.base.links = { ...e.base.links, [k]: d.base.links[k] }
      if (e.id === 'lore-cr-hildebrand') { e.base.body = d.base.body; e.base.summary = d.base.summary }
    }
  }
  if ((user.version ?? 1) < 37) {
    // v37: Протекторат Лирия — Стена Трёх Тысяч (тридцать Сотен, Сбор, Вписание), дома, люди, Лирия/Айзанх/Медиволанум вместо Хеймельштейна/Бадельштадта/Штайнштейна,
    // описания и планы 51 поселения; Стена на площади
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Протекторат Лирия')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-ly-') || ['lore-book-houses', 'lore-book-war', 'lore-book-lands'].includes(e.id)
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const ourMaps = new Set<string>()
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) {
        p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description
        if (dp.cityMapId) { p.cityMapId = dp.cityMapId; ourMaps.add(dp.cityMapId) }
      }
    }
    const defAreas = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) { const da = defAreas.get(a.id); if (da && ['Округ Лирия', 'Округ Айзанх', 'Округ Медиволанум'].includes(da.name)) a.name = da.name }
    const cityMaps = (def.maps ?? []).filter((m: Json) => ourMaps.has(m.id) && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-ly-') || String(x.id).startsWith('lore-army-ly-') || ourMaps.has(x.mapId)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 38) {
    // v38: Когалым — Воз (Сельский сбор, Бремя, Три Слова, Общий Сход), дворы, люди, Когалым/Мёльн/Хмельнц/Нюнех вместо Унтерельвальда/Эберенберга/Корбаха/Брасельхаузена,
    // описания и планы 13 поселений; Сходный круг на площади
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Когалым')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-kg-') || ['lore-book-houses', 'lore-book-war', 'lore-book-lands'].includes(e.id)
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const ourMaps = new Set<string>()
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) {
        p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description
        if (dp.cityMapId) { p.cityMapId = dp.cityMapId; ourMaps.add(dp.cityMapId) }
      }
    }
    const defAreas = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) { const da = defAreas.get(a.id); if (da && ['Округ Когалым', 'Округ Мёльн'].includes(da.name)) a.name = da.name }
    const cityMaps = (def.maps ?? []).filter((m: Json) => ourMaps.has(m.id) && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-kg-') || String(x.id).startsWith('lore-army-kg-') || ourMaps.has(x.mapId)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 39) {
    // v39: Кулагон — Кольцо Заложников, Дома, люди, поселения; Дом Колец на площади
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Кулагон')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-kl-') || String(e.id).startsWith('lore-book-')
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const ourMaps = new Set<string>()
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) {
        p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description
        if (dp.cityMapId) { p.cityMapId = dp.cityMapId; ourMaps.add(dp.cityMapId) }
      }
    }
    const defAreas = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) { const da = defAreas.get(a.id); if (da && da.name.startsWith('Округ ')) a.name = da.name }
    const cityMaps = (def.maps ?? []).filter((m: Json) => ourMaps.has(m.id) && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-kl-') || String(x.id).startsWith('lore-army-kl-') || ourMaps.has(x.mapId)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 40) {
    // v40: Эльфборн — Серебряная Ива и двенадцать ветвей Домов, Стражи Корня, Стена отчаяния, поселения; Ива на площади
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Эльфборн')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-el-') || String(e.id).startsWith('lore-book-')
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const ourMaps = new Set<string>()
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) {
        p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description
        if (dp.cityMapId) { p.cityMapId = dp.cityMapId; ourMaps.add(dp.cityMapId) }
      }
    }
    const cityMaps = (def.maps ?? []).filter((m: Json) => ourMaps.has(m.id) && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-el-') || String(x.id).startsWith('lore-army-el-') || ourMaps.has(x.mapId)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 41) {
    // v41: Сильвленд — Круг Плодов, пять Великих Матерей, Дома-Опекуны, Корневой Ряд (совещательный), поселения; Мать на площади Нэнадора
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Сильвленд')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-sv-') || String(e.id).startsWith('lore-book-')
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const ourMaps = new Set<string>()
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) {
        p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description
        if (dp.cityMapId) { p.cityMapId = dp.cityMapId; ourMaps.add(dp.cityMapId) }
      }
    }
    const cityMaps = (def.maps ?? []).filter((m: Json) => ourMaps.has(m.id) && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-sv-') || String(x.id).startsWith('lore-army-sv-') || ourMaps.has(x.mapId)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 42) {
    // v42: Княжество Харнмарк — Пять Колыбелей (колыбельный счёт), Дом Колыбелей, поселения, планы городов
    const ds = (def.states ?? []).find((s: Json) => s.base.name === 'Княжество Харнмарк')
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith('lore-hm-') || String(e.id).startsWith('lore-book-')
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const ourMaps = new Set<string>()
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) {
        p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description
        if (dp.cityMapId) { p.cityMapId = dp.cityMapId; ourMaps.add(dp.cityMapId) }
      }
    }
    const cityMaps = (def.maps ?? []).filter((m: Json) => ourMaps.has(m.id) && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith('lore-hm-') || String(x.id).startsWith('lore-army-hm-') || ourMaps.has(x.mapId)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 43) {
    // v43: новые механики власти вместо повторов — Харнмарк: «Разрядная книга» (вместо Пяти Колыбелей),
    // Сильвленд: «Запреты Опушки» (вместо Круга Плодов). Лор обеих стран, места и походы — заново из стартового мира;
    // старые записи (Пять Колыбелей, Круг Плодов и др.), которых больше нет, удаляются. Нити у соседей — из стартового мира.
    for (const name of ['Княжество Харнмарк', 'Сильвленд']) {
      const ds = (def.states ?? []).find((s: Json) => s.base.name === name)
      const us = ds && user.states.find((s: Json) => s.id === ds.id)
      if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    }
    for (const id of ['be9b309a-e', 'f094039b-4', 'fbb47726-c']) {
      const ds = (def.states ?? []).find((s: Json) => s.id === id)
      const us = user.states.find((s: Json) => s.id === id)
      if (ds && us) us.base.diplomacy = ds.base.diplomacy
    }
    const ours = (id: string) => ['lore-hm-', 'lore-sv-', 'lore-fm-hm', 'lore-fm-sv', 'lore-army-hm-', 'lore-army-sv-'].some((p) => id.startsWith(p))
    const fresh = (def.entries ?? []).filter((e: Json) => ours(String(e.id)))
    user.entries = [...user.entries.filter((e: Json) => !ours(String(e.id))), ...structuredClone(fresh)]
    user.places = [...(user.places ?? []).filter((p: Json) => !ours(String(p.id))), ...structuredClone((def.places ?? []).filter((p: Json) => ours(String(p.id))))]
    user.armies = [...(user.armies ?? []).filter((a: Json) => !ours(String(a.id))), ...structuredClone((def.armies ?? []).filter((a: Json) => ours(String(a.id))))]
    // метки на картах городов Харнмарка: «Дом Колыбелей» стал Разрядной палатой, родовые замки — без колыбелей
    const defPlace = new Map<string, Json>((def.places ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.places ?? []) {
      const dp = defPlace.get(p.id)
      if (dp && /^city-(orelberg|ziginholm|unterelholm|oberenveiler|unterholm)-/.test(String(p.id)) && /Колыбел/.test(`${p.base?.name} ${p.base?.description}`)) p.base = { ...p.base, name: dp.base.name, description: dp.base.description }
    }
    // описания поселений обеих стран (упоминали старые механики)
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    const sids = new Set(['Княжество Харнмарк', 'Сильвленд'].map((n) => (def.states ?? []).find((s: Json) => s.base.name === n)?.id).filter(Boolean))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && sids.has(dp.owners?.at(-1)?.[1])) { p.description = dp.description; if (dp.settlement) p.settlement = structuredClone(dp.settlement) }
    }
  }
  // v50–v54: волна 2 Лоры (центр) — страна целиком из стартового мира: поля страны, записи по префиксам, поселения, планы городов, места, походы
  const migrateCountry = (name: string, prefixes: string[]): void => {
    const ds = (def.states ?? []).find((s: Json) => s.base.name === name)
    if (!ds) return
    const us = user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions ?? []); us.history = structuredClone(ds.history ?? []) }
    const ours = (id: unknown): boolean => prefixes.some((p) => String(id).startsWith(p))
    const fresh = (def.entries ?? []).filter((e: Json) => ours(e.id) || String(e.id).startsWith('lore-book-'))
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const ourMaps = new Set<string>()
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && dp.owners?.at(-1)?.[1] === ds.id) {
        p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description
        if (dp.cityMapId) { p.cityMapId = dp.cityMapId; ourMaps.add(dp.cityMapId) }
      }
    }
    const defAreas = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) { const da = defAreas.get(a.id); if (da && da.name.startsWith('Округ ') && (user.provinces ?? []).some((p: Json) => p.areaId === a.id && defProvs.get(p.id)?.owners?.at(-1)?.[1] === ds.id)) a.name = da.name }
    const cityMaps = (def.maps ?? []).filter((m: Json) => ourMaps.has(m.id))
    const mapIds = new Set(cityMaps.map((m: Json) => m.id))
    user.maps = [...user.maps.filter((m: Json) => !mapIds.has(m.id)), ...structuredClone(cityMaps)]
    const army = prefixes.map((p) => p.replace('lore-', 'lore-army-'))
    const isOurs = (x: Json): boolean => ours(x.id) || army.some((p) => String(x.id).startsWith(p)) || ourMaps.has(x.mapId)
    const newPlaces = (def.places ?? []).filter(isOurs)
    const pIds = new Set(newPlaces.map((p: Json) => p.id))
    user.places = [...(user.places ?? []).filter((p: Json) => !pIds.has(p.id)), ...structuredClone(newPlaces)]
    const newArmies = (def.armies ?? []).filter(isOurs)
    const aIds = new Set(newArmies.map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []).filter((a: Json) => !aIds.has(a.id)), ...structuredClone(newArmies)]
  }
  // v50: Империя Кагия — Ворота Торга (трон на торгах у Семи ворот), дома и родословные, поселения, Ворота Торга на площади
  if ((user.version ?? 1) < 50) migrateCountry('Империя Кагия', ['lore-kj-', 'lore-fm-kK-', 'lore-fm-kS-', 'lore-fm-kB-', 'lore-fm-kH-', 'lore-fm-kW-', 'lore-fm-kR-'])
  // v51: Королевство Редания — Мостовые и Звёздная ночь, Тревенбург, Нойбрюк, Оксенау; Звёздная вышка на площади
  if ((user.version ?? 1) < 51) migrateCountry('Королевство Редания', ['lore-rd-', 'lore-fm-rR-', 'lore-fm-rF-', 'lore-fm-rS-', 'lore-fm-rM-'])
  // v52: Павильон Грёз — Золотой запас и Грёзы, Сингор, Сонное Хранилище в 3D
  if ((user.version ?? 1) < 52) migrateCountry('Павильон Грёз', ['lore-pv-', 'lore-fm-pR-', 'lore-fm-pK-', 'lore-fm-pY-'])
  // v53: Таварвайт — Лесные паи и Заложенный венец, Аваллонэ, Палата Паёв в 3D
  if ((user.version ?? 1) < 53) migrateCountry('Таварвайт', ['lore-tw-', 'lore-fm-tT-', 'lore-fm-tN-'])
  // v54: Фейноко — Гряда Великанов, Фейн, Ниото, Мориока, Вокио; Гряда в 3D
  if ((user.version ?? 1) < 54) migrateCountry('Фейноко', ['lore-fn-', 'lore-fm-fM-', 'lore-fm-fO-'])
  // Север Лоры (волна 1): страна целиком из стартового мира — состояние, записи лора и родословных, провинции, округа, планы, места, походы,
  // строки дипломатии соседей, где упомянута страна
  const migrateNorth = (name: string, pfx: string, fam: string, neighbors: string[]): void => {
    const ds = (def.states ?? []).find((s: Json) => s.base.name === name)
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const re = new RegExp(`^lore-(${pfx}-|fm-${fam}|book-)`)
    const fresh = (def.entries ?? []).filter((e: Json) => re.test(String(e.id)))
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const ourMaps = new Set<string>()
    const ourAreas = new Set<string>()
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) {
        p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description
        if (dp.areaId) ourAreas.add(dp.areaId)
        if (dp.cityMapId) { p.cityMapId = dp.cityMapId; ourMaps.add(dp.cityMapId) }
      }
    }
    const defAreas = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) { const da = defAreas.get(a.id); if (ourAreas.has(a.id) && da) a.name = da.name }
    const cityMaps = (def.maps ?? []).filter((m: Json) => ourMaps.has(m.id) && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith(`lore-${pfx}-`) || String(x.id).startsWith(`lore-army-${pfx}-`) || ourMaps.has(x.mapId)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
    for (const n of neighbors) {
      const d = (def.states ?? []).find((s: Json) => s.base.name === n), u = d && user.states.find((s: Json) => s.id === d.id)
      if (!u) continue
      const have = new Set(String(u.base.diplomacy ?? '').split('\n'))
      const add = String(d.base.diplomacy ?? '').split('\n').filter((l: string) => l.includes(name) && !have.has(l))
      if (add.length) u.base.diplomacy = [u.base.diplomacy, ...add].filter(Boolean).join('\n')
    }
  }
  // v45: Эрэдамство Олекохт — Белая нить (девять сфер, узлы Ясного дня), Храм Нити; Талиурит → Антсла, Нээль → Элва
  if ((user.version ?? 1) < 45) migrateNorth('Олекохт', 'ol', 'ol', ['Империя', 'Земли Севера'])
  // v46: Уунааш — Ворота и дымы (дымы владетелей, День Ворот, дальние дымы); Брасенхольм → Авель, Хагинштейн → Айно, Линельгард → Лаяно, Дорнинталь → Филь
  if ((user.version ?? 1) < 46) migrateNorth('Уунааш', 'uu', 'uu', ['Империя', 'Княжества Гарефорда', 'Олекохт', 'Креит'])
  // v47: Объединённые Берега Гренинсворда — Стяг Саренто и чистая вода; Оберталь → Дрогенмау, Оствейлер → Этнор, Фрейхаузен → Артензи'Винар, Оберенведель → Онершайм, Вердорф → Саренто
  if ((user.version ?? 1) < 47) migrateNorth('Объединённые Берега Гренинсворда', 'gs', 'gs', ['Фарвольская лига', 'Уунааш'])
  // v48: Северная Башня — Великое испытание (двенадцать кафедр, Магистр по баллам); Башня, Нижняя библиотека, городки ордена
  if ((user.version ?? 1) < 48) migrateNorth('Северная Башня', 'nt', 'nt', ['Земли Севера'])
  // v49: Братство Бездны — Колодец и Лестница (наборы-ступени, Магистр по стажу); Дальберг, деревни острова, планы
  if ((user.version ?? 1) < 49) migrateNorth('Братство Бездны', 'bz', 'bz', ['Земли Севера'])
  // v55–v61: страны юга центра Лоры (волна 3) — общий перенос страны из стартового мира по имени и префиксу id
  const moveCountry = (name: string, pre: string): void => {
    const ds = (def.states ?? []).find((s: Json) => s.base.name === name)
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (us) { us.base = { ...us.base, ...structuredClone(ds.base) }; us.factions = structuredClone(ds.factions); us.history = structuredClone(ds.history ?? []) }
    const isNew = (e: Json) => String(e.id).startsWith(`lore-${pre}-`) || String(e.id).startsWith('lore-book-')
    const fresh = (def.entries ?? []).filter(isNew)
    const ids = new Set(fresh.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !ids.has(e.id)), ...structuredClone(fresh)]
    const ourMaps = new Set<string>()
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    const areaNames = new Map<string, string>((def.adminRegions ?? []).map((a: Json) => [a.id, a.name]))
    for (const p of user.provinces ?? []) {
      const dp = defProvs.get(p.id)
      if (dp && ds && dp.owners?.at(-1)?.[1] === ds.id) {
        p.name = dp.name; p.settlement = structuredClone(dp.settlement ?? null); p.description = dp.description
        if (dp.cityMapId) { p.cityMapId = dp.cityMapId; ourMaps.add(dp.cityMapId) }
        const ua = (user.adminRegions ?? []).find((a: Json) => a.id === p.areaId)
        if (ua && areaNames.has(ua.id)) ua.name = areaNames.get(ua.id)
      }
    }
    const cityMaps = (def.maps ?? []).filter((m: Json) => ourMaps.has(m.id) && !user.maps.some((u: Json) => u.id === m.id))
    user.maps = [...user.maps, ...structuredClone(cityMaps)]
    const isOurs = (x: Json) => String(x.id).startsWith(`lore-${pre}-`) || String(x.id).startsWith(`lore-army-${pre}-`) || ourMaps.has(x.mapId)
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => isOurs(p) && !placeIds.has(p.id)))]
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => isOurs(a) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 55) {
    // v55: Королевство Болетария — Свод Предков и Пепельный суд (Галерея Предков), города Бельфор, Балфиера, Бал-Фойен, стиль bolet
    moveCountry('Королевство Болетария', 'bt')
  }
  if ((user.version ?? 1) < 56) {
    // v56: Магнолия — восьмушки крови и Чаша Наллы, Эрисан, Альен, Гливин, Фастинат, стиль mgn и Шпиль Наллы
    moveCountry('Магнолия', 'mn')
  }
  if ((user.version ?? 1) < 57) {
    // v57: Династия Креццака — Пояс Старшей Матери, Терем Матерей в Фальергарде, стиль krec
    moveCountry('Династия Креццака', 'kc')
  }
  if ((user.version ?? 1) < 58) {
    // v58: Рейх — Срок рода и Пустой трон, Сигузмун, Фила, Сумаркат, Сумаркад, стиль reich
    moveCountry('Рейх', 'rh')
  }
  if ((user.version ?? 1) < 59) {
    // v59: Обливиум Каэлорум — Капитул молчащих (Орден Безмолвного Неба, Аргенту), Пиеция; записка «Ордена церковных земель»
    moveCountry('Обливиум Каэлорум', 'obl')
  }
  if ((user.version ?? 1) < 60) {
    // v60: Семья Каяя — Сто Долей и Ночь Карт, Империум и Большой банк; глава дома теперь Геральд (канон автора)
    moveCountry('Семья Каяя', 'ky')
    const kay = (def.entries ?? []).filter((e: Json) => e.id === 'lore-kaya' || e.id === 'lore-kaya-head')
    const kids = new Set(kay.map((e: Json) => e.id))
    user.entries = [...user.entries.filter((e: Json) => !kids.has(e.id)), ...structuredClone(kay)]
  }
  if ((user.version ?? 1) < 61) {
    // v61: Ла Роше — Сёстры Лозы (Аматерасу) под двумя ключами, Тореццо и Дом Лозы
    moveCountry('Ла Роше', 'lrs')
  }
  if ((user.version ?? 1) < 62) {
    // v62 (0.46): поселения — 496 потерянных при слиянии «Графики» (0.44.0) возвращены, стоявшие в воде перенесены
    // на сушу, Империум у моря (обмен с Хагербергом, провинции 2062 ↔ 2139). Сдвиг — только если игрок сам не двигал.
    const MOVED: Record<string, [number, number]> = {"967":[2727,1143],"1023":[2659,1173],"1192":[4477,1309],"1219":[5735,1355],"1244":[6087,1367],"1282":[3475,1413],"1338":[3909,1469],"1341":[3549,1455],"1370":[3489,1489],"1384":[4233,1501],"1482":[3525,1599],"1483":[3457,1603],"1586":[5043,1657],"1773":[4610,1853],"1798":[3331,1883],"1815":[3217,1889],"1821":[3165,1897],"1849":[2959,1923],"1903":[4664,1966],"1927":[4625,1986],"1954":[4557,2005],"1989":[3103,2033],"2052":[4279,2089],"2080":[2943,2125],"2128":[3233,2149],"2137":[4499,2171],"2139":[4889,2189],"2147":[3277,2169],"2183":[3219,2187],"2195":[1907,2215],"2197":[3259,2211],"2433":[2841,2421],"2436":[5335,2435],"2450":[3317,2451],"3152":[6925,3317]}
    const MOVED_PLACES: Record<string, [number, number]> = {"lore-santareya":[3935,3335],"lore-battle-north-cities":[4233,249],"lore-battle-rp-kaswald":[4449,2201],"lore-rp-border-forts":[5505,2513],"lore-rp-hunt-10":[5687,2211],"lore-rp-strike-2":[5706,2436],"lore-rp-strike-4":[5511,2517],"lore-rp-strike-5":[5706,2436],"lore-rp-strike-8":[5745,2215],"lore-ch-battle-corina":[5055,2465],"lore-ch-burn-2486":[5055,2465],"lore-sty-capital":[4244,1296],"lore-sty-tower":[4258,1306],"lore-ex-fort-0":[5483,295],"lore-ex-fort-1":[5561,279],"lore-ex-fort-3":[5383,327],"lore-cr-tilhaven":[5787,1983],"lore-ly-silence":[4624,1865],"lore-el-stone-10":[6870,2225],"lore-hm-ship":[4631,2289],"lore-hm-roll":[4599,1963],"lore-fn-ridge":[4787,2022],"lore-uu-stone":[4197,275],"lore-gs-pact":[4991,703],"lore-gs-wreck":[5157,497],"lore-gs-war976":[5125,497],"lore-nt-library":[5231,679],"lore-nt-needle":[5229,705],"lore-bz-stair":[4101,199],"lore-mn-night":[5709,2023],"lore-ky-capital":[4893,2108],"lore-lrs-house":[4799,2629],"lore-lrs-smugglers":[5023,2811]}
    const defProv = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) {
      const d = defProv.get(p.id)
      if (!d) continue
      if (p.id === 2062 || p.id === 2139) {
        p.name = d.name; p.px = d.px; p.settlement = structuredClone(d.settlement ?? null); p.description = d.description
        if (d.cityMapId) p.cityMapId = d.cityMapId; else delete p.cityMapId
        continue
      }
      if (!p.settlement && d.settlement) { p.settlement = structuredClone(d.settlement); if (d.cityMapId) p.cityMapId = d.cityMapId; continue }
      const m = MOVED[p.id]
      if (m && p.settlement && p.settlement.x === m[0] && p.settlement.y === m[1] && d.settlement) { p.settlement.x = d.settlement.x; p.settlement.y = d.settlement.y }
    }
    const defPlace = new Map<string, Json>((def.places ?? []).map((p: Json) => [p.id, p]))
    for (const pl of user.places ?? []) {
      const m = MOVED_PLACES[pl.id], d = defPlace.get(pl.id)
      if (m && d && pl.x === m[0] && pl.y === m[1]) { pl.x = d.x; pl.y = d.y }
    }
    // v62: «Век Шестерни» — технологии стран (вкладка «Технологии»), если своих у страны ещё нет
    const defStates = new Map<string, Json>((def.states ?? []).map((st: Json) => [st.id, st]))
    for (const st of user.states ?? []) {
      const d = defStates.get(st.id)
      if (d?.base?.tech && !st.base.tech) st.base.tech = structuredClone(d.base.tech)
    }
  }
  if ((user.version ?? 1) < 63) {
    // v63: экономика ВПИ (docs/впи-экономика.md) — промыслы и население провинций, население и амбары областей,
    // монета, сословия, казна, беды и силы стран; только там, где своих данных ещё нет
    const dp = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) { const d = dp.get(p.id); if (d?.res && !p.res) { p.res = structuredClone(d.res); p.pop = d.pop } }
    const da = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) { const d = da.get(a.id); if (d?.econ && !a.econ) a.econ = structuredClone(d.econ) }
    const ds = new Map<string, Json>((def.states ?? []).map((st: Json) => [st.id, st]))
    for (const st of user.states ?? []) { const d = ds.get(st.id); if (d?.base?.econ && !st.base.econ) st.base.econ = structuredClone(d.base.econ) }
  }
  if ((user.version ?? 1) < 64) {
    // v64: войско ВПИ (docs/впи-армия.md) — лестница, закон призыва, уставы рот, роты и соединения стран; только где своего ещё нет
    const ds = new Map<string, Json>((def.states ?? []).map((st: Json) => [st.id, st]))
    for (const st of user.states ?? []) { const d = ds.get(st.id); if (d?.base?.military && !st.base.military) st.base.military = structuredClone(d.base.military) }
  }
  if ((user.version ?? 1) < 65) {
    // v65: войско ВПИ пересобрано — базы и гарнизоны, корпуса по сторонам света, утечки по лору, свои рода войск всех стран Лоры;
    // меры и приказы мастера сохраняются
    const ds = new Map<string, Json>((def.states ?? []).map((st: Json) => [st.id, st]))
    for (const st of user.states ?? []) {
      const d = ds.get(st.id)
      if (!d?.base?.military) continue
      const keep = { measures: st.base.military?.measures, orders: st.base.military?.orders }
      st.base.military = { ...structuredClone(d.base.military), ...(keep.measures ? { measures: keep.measures } : {}), ...(keep.orders ? { orders: keep.orders } : {}) }
    }
  }
  if ((user.version ?? 1) < 66) {
    // v66: флот ВПИ — эскадры и флоты приморских стран (fleet.ts); только где своего флота ещё нет
    const ds = new Map<string, Json>((def.states ?? []).map((st: Json) => [st.id, st]))
    for (const st of user.states ?? []) { const d = ds.get(st.id); if (d?.base?.military?.navy && st.base.military && !st.base.military.navy) st.base.military.navy = structuredClone(d.base.military.navy) }
    // связи соседних провинций для калькулятора походов: дороги и реки на границах
    const dp = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) { const d = dp.get(p.id); if (d?.links) p.links = structuredClone(d.links) }
  }
  if ((user.version ?? 1) < 67) {
    // v67: дипломатия ВПИ — отношения пар стран из лора, вассалитета и границ (diplomacy.ts); если своих ещё нет
    if (!user.relations?.length && def.relations) user.relations = structuredClone(def.relations)
  }
  if ((user.version ?? 1) < 68) {
    // v68: ревизия противоречий (scripts/fix-revision.mts) — технологии под лорные рода войск и корабли (только вверх),
    // эскадры не у моря — в приморские области, долг банку Лиги Векселя, голод по расчёту — в беды страны
    const ds = new Map<string, Json>((def.states ?? []).map((st: Json) => [st.id, st]))
    for (const st of user.states ?? []) {
      const d = ds.get(st.id)
      if (!d) continue
      const lv = st.base?.tech?.levels, dl = d.base?.tech?.levels
      if (lv && dl) for (const k of Object.keys(dl)) if ((lv[k] ?? 0) < dl[k]) lv[k] = dl[k]
      const nv = st.base?.military?.navy, dn = d.base?.military?.navy
      if (nv && dn) {
        const sq = new Map<string, Json>(dn.squadrons.map((x: Json) => [x.id, x])), fl = new Map<string, Json>(dn.fleets.map((x: Json) => [x.id, x]))
        for (const q of nv.squadrons) { const x = sq.get(q.id); if (x && x.base !== q.base) q.base = x.base }
        for (const q of nv.fleets) { const x = fl.get(q.id); if (x && x.base !== q.base) q.base = x.base }
      }
      for (const db of st.base?.econ?.debts ?? []) if (db.to === 'Банк Гольдах') db.to = 'Банк Гольдах (Лига Векселя, Тиррит)'
      const tr: string[] | undefined = st.base?.econ?.troubles
      if (tr) for (const line of d.base?.econ?.troubles ?? []) if (!tr.includes(line) && /хлеб/.test(line) && /нужд/.test(line)) tr.push(line)
    }
  }
  // v69–v76: доделка восьми старых стран Лоры (scripts/old-lora-detail.mjs): своя власть, люди, поселения, войско.
  // Казна, технологии, приказы и меры мастера не трогаются; заменённые парламенты убираются.
  const moveOldLora = (name: string, ids: (id: string) => boolean, gone: string[] = [], legs: string[] = []): void => {
    const ds = (def.states ?? []).find((s: Json) => s.base.name === name)
    const us = ds && user.states.find((s: Json) => s.id === ds.id)
    if (!ds || !us) return
    for (const k of ['fullName', 'motto', 'ruler', 'rulerTitle', 'rulerId', 'dynastyId', 'government', 'ideology', 'religion', 'religionId', 'population', 'army', 'navy', 'treasury', 'economy', 'laws', 'diplomacy', 'stability', 'description', 'secret', 'capitalId', 'heraldry'])
      if (ds.base[k] !== undefined) us.base[k] = structuredClone(ds.base[k])
    if (ds.base.military) us.base.military = { ...structuredClone(ds.base.military), ...(us.base.military?.measures ? { measures: us.base.military.measures } : {}), ...(us.base.military?.orders ? { orders: us.base.military.orders } : {}) }
    us.factions = structuredClone(ds.factions ?? [])
    us.history = structuredClone(ds.history ?? [])
    const fresh = (def.entries ?? []).filter((e: Json) => ids(String(e.id)))
    const byId = new Map<string, Json>((user.entries ?? []).map((e: Json) => [e.id, e]))
    const drop = new Set<string>([...gone, ...fresh.map((e: Json) => e.id)])
    user.entries = [...user.entries.filter((e: Json) => !drop.has(e.id)), ...fresh.map((e: Json) => { const c = structuredClone(e); const o = byId.get(e.id); if (o && o.kind === c.kind && o.base.image) c.base.image = o.base.image; return c })]
    user.legislatures = (user.legislatures ?? []).filter((l: Json) => !legs.includes(l.id))
    const defProvs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) { const dp = defProvs.get(p.id); if (dp && dp.owners?.at(-1)?.[1] === ds.id && dp.description) p.description = dp.description }
    const dPlaces = (def.places ?? []).filter((p: Json) => ids(String(p.id)))
    const placeBy = new Map<string, Json>((user.places ?? []).map((p: Json) => [p.id, p]))
    for (const p of dPlaces) { const u = placeBy.get(p.id); if (u) u.base = { ...u.base, ...structuredClone(p.base) }; else user.places.push(structuredClone(p)) }
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => ids(String(a.id)) && !armyIds.has(a.id)))]
  }
  if ((user.version ?? 1) < 69) {
    // v69: Республика Шеша — Стояние на щитах (канцлер-генерал — кто дольше простоял), Сенат Меча без выборов
    moveOldLora('Республика Шеша', (id) => /^lore-(army-)?she-/.test(id), [], ['she-senate'])
  }
  if ((user.version ?? 1) < 70) {
    // v70: Вуфинская Республика — Сиенеронский диск (указ ходит по землям принесённых осколков), Большой совет без выборов
    moveOldLora('Вуфинская Республика', (id) => /^lore-(army-)?vuf-/.test(id), [], ["vuf-council"])
  }
  if ((user.version ?? 1) < 71) {
    // v71: Тоскана — Сумки имён (жребий приоров и Балия), Синьория без выборов
    moveOldLora('Тоскана', (id) => /^lore-(army-)?tos-/.test(id), [], ["tos-signoria"])
  }
  if ((user.version ?? 1) < 72) {
    // v72: Кальтранская Республика — Закон из Букваря (семеро чтецов), Совет кланов без выборов
    moveOldLora('Кальтранская Республика', (id) => /^lore-(army-)?kal-/.test(id), [], ["kal-council"])
  }
  if ((user.version ?? 1) < 73) {
    // v73: Архиепископия Окрупия — Орден Наковальни: Капитул клейм, проба на наковальне, Холодный горн; столица Мисериора
    moveOldLora('Архиепископия Окрупия', (id) => /^lore-(army-)?ch-okrupij(-|$)/.test(id), [], [])
  }
  if ((user.version ?? 1) < 74) {
    // v74: Архиепархия Бувезеона — Орден Пламени: семь пастей доносов, Пепельная неделя; столица Корина
    moveOldLora('Архиепархия Бувезеона', (id) => /^lore-(army-)?ch-bouvezeon(-|$)/.test(id), [], [])
  }
  if ((user.version ?? 1) < 75) {
    // v75: Архиепархия Луправена — Орден Чаши: Дорога шести чаш (счёт выживших, заставы, мор на пути); столица Мисеролия
    moveOldLora('Архиепархия Луправена', (id) => /^lore-(army-)?ch-lupraven(-|$)/.test(id), [], [])
  }
  if ((user.version ?? 1) < 76) {
    // v76: Архиепархия Ошоморида — Святой орден: белые и чёрные приходы, пограничная стража; столица Мананана
    moveOldLora('Архиепархия Ошоморида', (id) => /^lore-(army-)?ch-oshomorid(-|$)/.test(id), [], [])
    // записка «Ордена церковных земель» — с новыми порядками власти всех четырёх архиепархий
    const dn = (def.entries ?? []).find((e: Json) => e.id === 'lore-obl-orders')
    const un = user.entries.find((e: Json) => e.id === 'lore-obl-orders')
    if (dn && un) un.base.body = dn.base.body
  }
  // v77–v81: волна А — пять стран вне Лоры (scripts/volna-apply.mjs): О'Ндар Хаэль («Красные нити»), Великая Восточная
  // Башня («Книга Неба»), Пираты («Двенадцать клочьев»), Церковь Тьмы («Безликий престол»), Пустошь Наллы (колодцы без власти)
  for (const [v, name, pre] of [[77, "О'Ндар Хаэль", 'od'], [78, 'Великая Восточная Башня', 'et'], [79, 'Пираты', 'pi'], [80, 'Церковь Тьмы', 'ct'], [81, 'Пустошь Наллы', 'pn']] as const) {
    if ((user.version ?? 1) >= v) continue
    moveCountry(name, pre)
    // население, промыслы и амбары земель этой страны, её отношения с соседями
    const ds = (def.states ?? []).find((s: Json) => s.base.name === name)
    if (!ds) continue
    const dp = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    const areas = new Set<string>()
    for (const p of user.provinces ?? []) {
      const d = dp.get(p.id)
      if (!d || d.owners?.at(-1)?.[1] !== ds.id) continue
      if (d.res) { p.res = structuredClone(d.res); p.pop = d.pop }
      areas.add(p.areaId)
    }
    const da = new Map<string, Json>((def.adminRegions ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.adminRegions ?? []) { const d = da.get(a.id); if (areas.has(a.id) && d?.econ) a.econ = structuredClone(d.econ) }
    const mine = (r: Json) => r.a === ds.id || r.b === ds.id
    const pair = (r: Json) => [r.a, r.b].sort().join('|')
    // записи мастера («с даты») не трогаем — меняем только то, что было посчитано из лора
    const kept = (user.relations ?? []).filter((r: Json) => !mine(r) || r.source === 'master')
    const have = new Set(kept.map(pair))
    user.relations = [...kept, ...structuredClone((def.relations ?? []).filter((r: Json) => mine(r) && !have.has(pair(r))))]
  }
  // v82: Одзукава, власть по независимым таблицам приливов.
  if ((user.version ?? 1) < 82) migrateOzukawa(user as WorldData, def as WorldData)
  // v83: Горы Века, Обет дороги и монастырские посты.
  if ((user.version ?? 1) < 83) migrateVeka(user as WorldData, def as WorldData)
  // v84: Дзань Цинь, временные указы и суд обратного листа.
  if ((user.version ?? 1) < 84) migrateCountryLore(user as WorldData, def as WorldData, {
    stateId: '57ee9bc7-b', prefix: 'dq', authority: 'reversePrint', organ: 'reverse-print',
  })
  // v85: Кростфорд, Право наследной штольни.
  if ((user.version ?? 1) < 85) {
    const kf = user.states?.find((s: Json) => s.id === '6fcd3c36-8')
    // заглушка из старого мира не должна заслонять новое описание
    if (kf?.base.description === 'Бывшая часть Империи.') kf.base.description = ''
    migrateCountryLore(user as WorldData, def as WorldData, {
      stateId: '6fcd3c36-8', prefix: 'kf', authority: 'adit', organ: 'adit',
    })
  }
  // v86: Королевство Норонадо, Книга Цен.
  if ((user.version ?? 1) < 86) {
    migrateCountryLore(user as WorldData, def as WorldData, {
      stateId: '60dde72a-6', prefix: 'nr', authority: 'priceBook', organ: 'price-book',
    })
    // почти белый цвет на карте не виден — меняем, только если автор не перекрашивал сам
    const nr = user.states?.find((s: Json) => s.id === '60dde72a-6')
    const fresh = def.states?.find((s: Json) => s.id === '60dde72a-6')
    if (nr && fresh && nr.base.color === '#fbf6c7') nr.base.color = fresh.base.color
  }
  // v87: Кростфорд переписан (колония имперцев в арабском мире) — прежняя редакция из v85 заменяется. v86 — Норонадо.
  if ((user.version ?? 1) < 87) replaceCountryLore(user as WorldData, def as WorldData, {
    stateId: '6fcd3c36-8', prefix: 'kf', authority: 'adit', organ: 'adit',
  })
  // v88: Златайское Княжество, ларец за матицей. Народ, боги и общая история златаев допишутся вместе с прочими новыми записями.
  if ((user.version ?? 1) < 88) migrateZlatai(user as WorldData, def as WorldData, {
    stateId: '33e1ccb0-2', prefix: 'zk', authority: 'casket', organ: 'casket',
    renamed: [[3733, 'Златоица'], [3598, 'Степоный Брод'], [3639, 'Липный Кут'], [3549, 'Гороный Кут']],
    areas: [['a-517', 'Курень Златоица'], ['a-518', 'Курень Степоный Брод'], ['a-519', 'Курень Липный Кут']],
  })
  // v89: Союз Северных Златайских Полисов, Право свежей раны.
  if ((user.version ?? 1) < 89) migrateZlatai(user as WorldData, def as WorldData, {
    stateId: '0745991d-c', prefix: 'zs', authority: 'wound', organ: 'wound',
    renamed: [[3433, 'Степный Брод'], [3441, 'Лугоин'], [3490, 'Остец']],
    areas: [['a-498', 'Курень Степный Брод'], ['a-500', 'Курень Лугоин'], ['a-499', 'Курень Остец']],
  })
  // v90: Дэодэсия, Грамоты открытых дорог.
  if ((user.version ?? 1) < 90) migrateZlatai(user as WorldData, def as WorldData, {
    stateId: '4df939a3-7', prefix: 'zd', authority: 'charters', organ: 'charters',
    renamed: [[3579, 'Яворов'], [3597, 'Святиче'], [3646, 'Липица'], [3656, 'Явороиче']],
    areas: [['a-533', 'Курень Яворов']],
  })
  // v91: Орден Порядка, Мера милости.
  if ((user.version ?? 1) < 91) migrateZlatai(user as WorldData, def as WorldData, {
    stateId: 'eb52591d-5', prefix: 'zp', authority: 'mercy', organ: 'mercy',
    renamed: [[3694, 'Дубань']], areas: [['a-556', 'Курень Дубань']],
  })
  // v92–v94: златайские государства — Содружество Общин, Лангинат, Гетманщина.
  if ((user.version ?? 1) < 92) migrateCountryLore(user as WorldData, def as WorldData, {
    stateId: '654dafce-d', prefix: 'zo', authority: 'witness', organ: 'circle',
    oldNames: { 3432: 'Лугный Брод', 3463: 'Яроица', 3540: 'Степовка', 3568: 'Белгород' },
    oldAreas: { 'a-501': 'Курень Яроица', 'a-503': 'Курень Степовка', 'a-502': 'Курень Белгород' },
  })
  if ((user.version ?? 1) < 93) migrateCountryLore(user as WorldData, def as WorldData, {
    stateId: '52c1c684-a', prefix: 'ln', authority: 'blade', organ: 'altar',
    oldNames: { 3831: 'Белань', 3763: 'Остищ', 3783: 'Яров', 3922: 'Сечиов' },
    oldAreas: { 'a-574': 'Курень Белань', 'a-576': 'Курень Остищ', 'a-573': 'Курень Яров', 'a-575': 'Курень Сечиов' },
  })
  if ((user.version ?? 1) < 94) migrateCountryLore(user as WorldData, def as WorldData, {
    stateId: '367c0cfb-e', prefix: 'gt', authority: 'cauldrons', organ: 'rada',
    oldNames: { 3725: 'Красяр', 3636: 'Дононый Кут', 3623: 'Липищ' },
    oldAreas: { 'a-550': 'Курень Красяр', 'a-551': 'Курень Дононый Кут' },
    oldPlaceNames: { 'city-krasyar-0': 'Ратуша Красяр', 'city-krasyar-1': 'Храм Красяр' },
  })
  // v96: орочьи кланы Эльзы (первая пятёрка) — Хай-рок, Рогтер-зок, Крел-уру, Дрофтарруг, Рифлердер. v97 занята второй пятёркой.
  if ((user.version ?? 1) < 96) {
    for (const clan of [
      { stateId: '4ae55d4e-6', prefix: 'hr', authority: 'councilFire', organ: 'circle' },
      { stateId: 'c2f938d5-b', prefix: 'rz', authority: 'covenant', organ: 'moot' },
      { stateId: '1558fb58-1', prefix: 'ku', authority: 'borderGrants', organ: 'mezha' },
      { stateId: '4fed0a17-7', prefix: 'dr', authority: 'benches', organ: 'lodge' },
      { stateId: '3e635045-6', prefix: 'rf', authority: 'oathStones', organ: 'oath' },
    ] as const) migrateCountryLore(user as WorldData, def as WorldData, clan)
  }
  // v95: доработка старых стран — Империя (две печати), Аргус (смена королей), Штирия (вексель крови), Мангениум (тихие амбары).
  if ((user.version ?? 1) < 95) {
    polishOldCountry(user as WorldData, def as WorldData, { stateId: 'be9b309a-e', ids: ['lore-seals', 'lore-emp-how', 'lore-council-ten'], organs: [{ id: 'lore-seals', field: 'seals' }] })
    polishOldCountry(user as WorldData, def as WorldData, { stateId: 'd79a323f-c', historyPrefix: 'lore-ag-reign-' })
    polishOldCountry(user as WorldData, def as WorldData, { stateId: '3d5277e1-a', ids: ['lore-sty-night', 'lore-sty-second-book'], prefixes: ['lore-sty-ev-'], organs: [{ id: 'lore-sty-night', field: 'bloodNote' }] })
    polishOldCountry(user as WorldData, def as WorldData, { stateId: 'db02c283-8', ids: ['lore-man-koessen', 'lore-man-hertz'], prefixes: ['lore-man-ev-'], organs: [{ id: 'lore-man-council', field: 'quietStores' }] })
  }
  // v95: законы и тайны старых стран (Республика, юг, Святая церковь, архиепархии); Святцы приходят общим слиянием записей
  if ((user.version ?? 1) < 95) migrateOldPolish(user as WorldData, def as WorldData)
  // v97: орочьи кланы Эльзы, вторая пятёрка — Незерия (ворота замков, людское королевство), Кернуразог (береговой знак), Арк'ран (три круга турнира), Марф-Одр (восьмилетия), Атьмук (зубная казна).
  for (const clan of [
    { stateId: '5d173b05-7', prefix: 'nz', authority: 'gates', organ: 'gates', oldNames: { 3866: 'Уграг-Тар', 3998: 'Вугокнак', 3948: 'Таргургнак', 4022: 'Каргош-Ухт', 3876: 'Урзург-Дум', 3882: 'Ногук-Гаш', 3888: 'Болош-Дум', 3902: 'Гашул', 3925: 'Кхарош-Рук', 3927: 'Каргар-Ухт', 3949: 'Угрул-Дум', 3980: 'Шагуз-Тар', 4003: 'Шагаг-Ухт', 4065: 'Ругхагнак', 4067: 'Каргул-Гор', 4068: 'Угрург', 4116: 'Дрогош-Тар' }, oldAreas: { 'a-584': 'Стоянка Уграг-Тар', 'a-585': 'Стоянка Вугокнак' } },
    { stateId: 'e7f9aef4-4', prefix: 'kz', authority: 'flotsam', organ: 'shore' },
    { stateId: '881ee8eb-3', prefix: 'ar', authority: 'tourney', organ: 'tourney', oldNames: { 3374: 'Вугук-Ухт', 3295: 'Урзармар', 3297: 'Ногург-Ухт', 3321: 'Гашок-Зок', 3281: 'Хрулмар' }, oldAreas: { 'a-484': 'Стоянка Вугук-Ухт', 'a-486': 'Стоянка Гашок-Зок' } },
    { stateId: 'c5f4eef5-9', prefix: 'mo', authority: 'ageRanks', organ: 'ranks' },
    { stateId: 'c65b1039-5', prefix: 'at', authority: 'teeth', organ: 'palata' },
  ] as Parameters<typeof migrateCountryLore>[2][]) {
    if ((user.version ?? 1) < 97) migrateCountryLore(user as WorldData, def as WorldData, clan)
  }
  // v98: Углук (Большая Миска), Княжества Гротта (три запора), Офир (двадцать парусов) — страны по концептам автора. v96 и v97 — другие сессии.
  if ((user.version ?? 1) < 98) {
    for (const stub of ['91b342d4-5', 'a2fe6381-f']) {
      const st = user.states?.find((s: Json) => s.id === stub)
      // заглушки из старого мира не должны заслонять новое описание
      if (st && ['Государство огров и троллей в центре Златайских земель; постоянно враждует со златайцами. Боги Углука — пятеро, верховный — Гурб-Гаш, пятый — Бурдяк.', 'Бывшая часть Империи.'].includes(st.base.description)) st.base.description = ''
    }
    replaceConceptCountry(user as WorldData, def as WorldData, {
      stateId: '91b342d4-5', prefix: 'ug', authority: 'bowl', organ: 'bowl',
      renamed: [[3497, 'Таргург-Ухт'], [3484, 'Моруз-Тар'], [3529, 'Дрогагнак'], [3541, 'Грош-Ухт']], areas: [['a-516', 'Стоянка Таргург-Ухт']],
    })
    replaceConceptCountry(user as WorldData, def as WorldData, {
      stateId: '114cbdfb-d', prefix: 'gr', authority: 'locks', organ: 'locks',
      renamed: [[3431, 'Вугуз-Тар'], [3383, 'Дрогукнак'], [3395, 'Таргар-Гаш'], [3400, 'Болошмар'], [3406, 'Хрул-Гор'], [3422, 'Шагукнак'], [3439, 'Таргулнак'], [3455, 'Урзаг-Зок'], [3475, 'Кхарул-Зок'], [3478, 'Каргош-Гаш'], [3488, 'Гашук-Гаш'], [3491, 'Урзук-Гор'], [3516, 'Каргург-Тар'], [3528, 'Храг-Гор'], [3304, 'Шагулмар'], [3358, 'Ругхуз-Ухт'], [3370, 'Угрош-Зок'], [3384, 'Каргург-Гаш'], [3548, 'Дрогар-Гаш'], [3553, 'Храгмар'], [3557, 'Гашаг-Тар'], [3606, 'Таргузмар'], [3539, 'Гашар-Ухт'], [3567, 'Таргул'], [3602, 'Ругхаг-Зок'], [3610, 'Ругхул-Рук']],
      areas: [['a-488', 'Стоянка Вугуз-Тар'], ['a-489', 'Стоянка Каргург-Гаш'], ['a-491', 'Стоянка Гашаг-Тар'], ['a-490', 'Стоянка Таргул']],
    })
    replaceConceptCountry(user as WorldData, def as WorldData, {
      stateId: 'a2fe6381-f', prefix: 'of', authority: 'sails', organ: 'sails',
      renamed: [[3053, 'Кассарир'], [3236, 'Эль-Лифур'], [3169, 'Касзирур'], [3229, 'Хаззирия']], areas: [['a-467', 'Вилайет Кассарир']],
    })
  }
  // v99: Алые Королевства (Пробирный камень), Империя Йота (Три жилы), Азами Звёздный Клюв (Первое яйцо), Западная Яна (Камень Весланда), Восточная Яна (Младший у очага)
  if ((user.version ?? 1) < 99) {
    const mine = [
      { stateId: 'e84e587f-b', prefix: 'al', authority: 'touchstone', organ: 'touchstone' },
      { stateId: '808ad8a8-a', prefix: 'yo', authority: 'veins', organ: 'veins' },
      { stateId: '8daf8330-c', prefix: 'az', authority: 'egg', organ: 'egg' },
      { stateId: '4f63c70b-b', prefix: 'zy', authority: 'godord', organ: 'godord' },
      { stateId: '63236c63-9', prefix: 'vy', authority: 'youngest', organ: 'youngest' },
    ] as const
    for (const c of mine) {
      const st = user.states?.find((x: Json) => x.id === c.stateId)
      // заглушка из старого мира не должна заслонять новое описание
      if (st && ['Бывшая часть Империи.'].includes(st.base.description)) st.base.description = ''
      replaceConceptCountry(user as WorldData, def as WorldData, { ...c, renamed: [], areas: [] })
    }
    // старые связи этих стран подставлены по совпадению слов — заменяются связями из лора
    const ids = new Set<string>(mine.map((c) => c.stateId))
    const fresh = (def.relations ?? []).filter((r: Json) => String(r.id).startsWith('lore-ey-r'))
    const freshIds = new Set<string>(fresh.map((r: Json) => r.id))
    user.relations = [
      ...(user.relations ?? []).filter((r: Json) => !freshIds.has(r.id) && !((ids.has(r.a) || ids.has(r.b)) && (r.source === 'lore' || r.source === 'auto'))),
      ...fresh,
    ]
  }
  // v100: Кросчжас (Мать-гиря), Анастар (двойная дань), Эль-Амур (хозяева троп), Симионы (ферма и респетто), Южная Башня (три стрелки)
  if ((user.version ?? 1) < 100) {
    replaceConceptCountry(user as WorldData, def as WorldData, {
      stateId: 'fe23f15c-c', prefix: 'ks', authority: 'weights', organ: 'weights', renamed: [], areas: [],
    })
    replaceConceptCountry(user as WorldData, def as WorldData, {
      stateId: '6692268c-f', prefix: 'an', authority: 'tribute', organ: 'tribute', renamed: [], areas: [],
    })
    replaceConceptCountry(user as WorldData, def as WorldData, {
      stateId: '86899229-7', prefix: 'ea', authority: 'trails', organ: 'trails', renamed: [], areas: [],
    })
    replaceConceptCountry(user as WorldData, def as WorldData, {
      stateId: '58816f59-4', prefix: 'sm', authority: 'condotta', organ: 'condotta', renamed: [], areas: [],
    })
    replaceConceptCountry(user as WorldData, def as WorldData, {
      stateId: '8adb33a2-4', prefix: 'sb', authority: 'needles', organ: 'needles', renamed: [], areas: [],
    })
  }
  // v101: тайные земли между Норонадо и Ноксвордом — Гидра (рубка голов), Дресфент (расписки на залп), Хамелига (палитра перегонов). v99 и v100 — другие сессии.
  if ((user.version ?? 1) < 101) {
    for (const secret of [
      { stateId: 'e5ac7d9c-b', prefix: 'gi', authority: 'heads', organ: 'heads' },
      { stateId: 'bdcc8b68-d', prefix: 'df', authority: 'salvos', organ: 'salvos' },
      { stateId: 'ddf4aa6a-b', prefix: 'ml', authority: 'palette', organ: 'palette' },
    ] as const) {
      replaceConceptCountry(user as WorldData, def as WorldData, { ...secret, renamed: [], areas: [] })
    }
  }
  // v102: армии 19 стран без войск (lore-army-vs-*); новые люди Каяя, Обливиума, Ла Роше и Рейха добавляются общим хвостом ниже (по id)
  if ((user.version ?? 1) < 102) {
    const armyIds = new Set((user.armies ?? []).map((a: Json) => a.id))
    user.armies = [...(user.armies ?? []), ...structuredClone((def.armies ?? []).filter((a: Json) => String(a.id).startsWith('lore-army-vs-') && !armyIds.has(a.id)))]
  }
  // v104: технологии — 13 линий (металл, горное дело, осада, земледелие, алхимия), потолок эпохи: пар ≤ 2, порох ≤ 4, мастерские и связи
  // (docs/технологии/). Если мастер уже менял уровни (log не пуст) — уровни остаются, обновляются описание и новые линии; записи-изобретения идут общим хвостом по id.
  if ((user.version ?? 1) < 104) {
    const ds = new Map<string, Json>((def.states ?? []).map((st: Json) => [st.id, st]))
    for (const st of user.states ?? []) {
      const d = ds.get(st.id)?.base?.tech
      if (!d) continue
      const t = st.base.tech
      if (!t || !t.log?.length) { st.base.tech = { ...structuredClone(d), log: t?.log ?? [] }; continue }
      t.note = d.note; t.next = d.next
      for (const k of ['metal', 'mining', 'siege', 'farm', 'alch']) if (t.levels[k] === undefined) t.levels[k] = d.levels[k]
    }
  }
  // v105: аудит экономики и армий — орочьи заготовки Рифлердера, Незерии и Гротта заменены целиком; у прочих стран только реестр и текст войска,
  // пустые тексты казны и флота, долги; Пустошь Наллы получает столицу и девиз; новые связи и теги. Ход игры (казна, приказы) не затирается. v103–v104 — другие сессии
  if ((user.version ?? 1) < 105) {
    const byName = new Map<string, Json>((def.states ?? []).filter((s: Json) => !s.to).map((s: Json) => [s.base.name, s]))
    for (const us of user.states ?? []) {
      const ds = us.to ? undefined : byName.get(us.base.name)
      if (!ds) continue
      if (['Рифлердер', 'Незерия', 'Княжества Гротта'].includes(us.base.name)) {
        us.base.econ = structuredClone(ds.base.econ)
        us.base.military = structuredClone(ds.base.military)
        continue
      }
      if (us.base.name === 'Углук' && us.base.econ?.coin) us.base.econ.coin = structuredClone(ds.base.econ.coin)
      const dm = ds.base.military?.companies ?? []
      const um = us.base.military?.companies ?? []
      if (um.length === dm.length && um.every((c: Json, i: number) => c.id === dm[i].id)) { um.forEach((c: Json, i: number) => (c.men = dm[i].men)); us.base.army = ds.base.army }
      for (const k of ['treasury', 'navy']) if (!String(us.base[k] ?? '').trim()) us.base[k] = ds.base[k]
      for (const d of ds.base.econ?.debts ?? []) if (us.base.econ && !us.base.econ.debts?.some((x: Json) => x.to === d.to)) (us.base.econ.debts ??= []).push(structuredClone(d))
      if (us.base.name === 'Пустошь Наллы') { us.base.capitalId ||= ds.base.capitalId; us.base.motto ||= ds.base.motto }
    }
    const placeIds = new Set((user.places ?? []).map((p: Json) => p.id))
    user.places = [...(user.places ?? []), ...structuredClone((def.places ?? []).filter((p: Json) => p.id === 'lore-pn-capital' && !placeIds.has(p.id)))]
    const relIds = new Set((user.relations ?? []).map((r: Json) => r.id))
    user.relations = [...(user.relations ?? []), ...structuredClone((def.relations ?? []).filter((r: Json) => String(r.id).startsWith('lore-ec-r-') && !relIds.has(r.id)))]
    const defArmies = new Map((def.armies ?? []).map((a: Json) => [a.id, a]))
    for (const a of user.armies ?? []) { const da = defArmies.get(a.id) as Json | undefined; if (da && da.name !== a.name && da.name.startsWith(a.name + ' — ')) a.name = da.name }
    const defTags = new Map((def.entries ?? []).map((e: Json) => [e.id, e.base?.tags]))
    for (const e of user.entries ?? []) { const dt = defTags.get(e.id) as string[] | undefined; if (dt && e.base?.tags) for (const tag of dt) if (!e.base.tags.includes(tag)) e.base.tags.push(tag) }
  }
  // v103: династические древа — новые люди и дома (lore-dy-*) добавляются общим хвостом ниже; у старых записей дописываются пустые связи родства и дом страны
  if ((user.version ?? 1) < 103) {
    const defById = new Map<string, Json>(def.entries.map((e: Json) => [e.id, e]))
    for (const e of user.entries) {
      const d = defById.get(e.id)
      if (!d || d.kind !== 'character') continue
      e.base.links ??= {}
      for (const k of ['father', 'mother', 'spouse', 'spouse2', 'spouse3', 'dynasty']) if (!e.base.links[k] && d.base.links?.[k]) e.base.links[k] = d.base.links[k]
      if (!e.base.props?.founder && d.base.props?.founder) e.base.props = { ...(e.base.props ?? {}), founder: d.base.props.founder }
    }
    const defStates = new Map<string, Json>(def.states.map((s: Json) => [s.id, s]))
    for (const s of user.states) if (!s.base.dynastyId && defStates.get(s.id)?.base.dynastyId) s.base.dynastyId = defStates.get(s.id)!.base.dynastyId
  }
  // v106: «древо познаний» — общее древо мира и положение каждой страны (docs/технологии/7-древо.md). Если мастер уже менял уровни линий,
  // статусы общих узлов этой линии пересчитываются по правилу; у ремёсел и учреждений остаются из стартового мира.
  if ((user.version ?? 1) < 106 && (def as Json).techTree) {
    ;(user as Json).techTree = structuredClone((def as Json).techTree)
    const nodes = (def as Json).techTree.nodes as Json[]
    const ds = new Map<string, Json>((def.states ?? []).map((st: Json) => [st.id, st]))
    const byRule = (tier: number, level: number): string => (tier <= level ? 'знают' : tier === level + 1 ? 'слышали' : 'не знают')
    for (const st of user.states ?? []) {
      const d = ds.get(st.id)?.base?.tech
      const t = st.base.tech
      if (!d?.tree || !t) continue
      t.tree = structuredClone(d.tree)
      for (const n of nodes) {
        const was = d.levels[n.line]
        const now = t.levels?.[n.line]
        if (n.only || was === undefined || now === undefined || was === now) continue
        if (t.tree[n.id]?.s === byRule(n.tier, was)) t.tree[n.id] = { s: byRule(n.tier, now) }
      }
    }
  }
  // v107: баланс казны — особые статьи по лору у 90 с лишним стран (docs/правки-мира/статьи-казны.txt), без повторов бед и сильных сторон;
  // южные государства 126 года живут до перехода последней своей провинции. Журнал казны и свои статьи мастера не трогаются
  if ((user.version ?? 1) < 107) {
    const ds = new Map<string, Json>((def.states ?? []).map((st: Json) => [st.id, st]))
    const have = new Set((user.states ?? []).map((st: Json) => st.id))
    user.states = [...(user.states ?? []), ...structuredClone((def.states ?? []).filter((st: Json) => !have.has(st.id)))]
    for (const st of user.states ?? []) {
      const d = ds.get(st.id)
      if (!d) continue
      if (st.to === 62750 && d.to > st.to) st.to = d.to
      const e = st.base.econ, de = d.base.econ
      if (!e || !de) continue
      for (const x of de.special ?? []) {
        const old = (e.special ??= []).find((y: Json) => y.name === x.name)
        if (old) old.amount = x.amount
        else e.special.push(structuredClone(x))
      }
      for (const k of ['troubles', 'strengths']) if (e[k]) e[k] = [...new Set(e[k])]
      if (st.base.name === 'Таварвайт' && e.treasury === 4000 && !e.journal?.length) e.treasury = de.treasury
    }
  }
  // v108: новые флаги и гербы стран (scripts/data/флаги.txt); загруженная картинка флага и герб с каймой не трогаются
  if ((user.version ?? 1) < 108) {
    const arms = new Map<string, Json>((def.states ?? []).map((st: Json) => [st.id, st.base.heraldry]))
    for (const st of user.states ?? []) if (arms.get(st.id)?.border && !st.base.heraldry?.border) {
      st.base.heraldry = structuredClone(arms.get(st.id))
      const crowned = st.history?.find((h: Json) => h.id === 'lore-reign-13')
      if (crowned?.patch && !crowned.patch.heraldry) crowned.patch.heraldry = structuredClone(arms.get(st.id))
    }
  }
  // v109: столица Империи перестроена — метки на её плане встают на новые здания
  if ((user.version ?? 1) < 109) {
    const spot = new Map<string, Json>(def.places.filter((p: Json) => p.mapId === 'map-city-hausser').map((p: Json) => [p.id, p]))
    for (const p of user.places) {
      const to = p.mapId === 'map-city-hausser' ? spot.get(p.id) : undefined
      if (to) { p.x = to.x; p.y = to.y; p.building = to.building }
    }
  }
  // v110: история четырёх Кругов магии; Круг, чей текст мастер уже писал сам, не трогается (новые люди и события добавятся ниже)
  if ((user.version ?? 1) < 110) {
    const circles = new Map<string, Json>(def.entries.filter((e: Json) => /^lore-circle-(elements|light|dark|chaos)$/.test(e.id)).map((e: Json) => [e.id, e.base]))
    for (const e of user.entries) {
      const d = circles.get(e.id)
      if (d && !String(e.base.body ?? '').trim()) e.base = { ...structuredClone(d), name: e.base.name, image: e.base.image || d.image, secret: e.base.secret || d.secret }
    }
  }
  // v112: карточки персонажей (черты, шкала, козырь, предыстория, афиша, примета); что мастер уже вписал сам, остаётся
  if ((user.version ?? 1) < 112) {
    const sheets = new Map<string, Json>(def.entries.filter((e: Json) => e.base?.sheet).map((e: Json) => [e.id, e.base]))
    for (const e of user.entries) {
      const d = sheets.get(e.id)
      if (d && !e.base.sheet?.stats) e.base.sheet = structuredClone(d.sheet)
      if (d?.poster && !e.base.poster) e.base.poster = structuredClone(d.poster)
      if (d && /\[данные|текст биографии:/.test(String(e.base.body ?? ''))) e.base.body = d.body
      if (d?.omen && !e.base.omen) e.base.omen = d.omen
    }
  }
  // v113: год основания у городов; места, стоявшие в море, вынесены на берег (сдвинутые мастером далеко не трогаем)
  if ((user.version ?? 1) < 113) {
    // планы, которых не хватает после старых обновлений, добавляются; планы и привязки мастера остаются как были
    const have = new Set<string>((user.maps ?? []).map((m: Json) => m.id)), home = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    user.maps = [...(user.maps ?? []), ...structuredClone(def.maps.filter((m: Json) => !have.has(m.id)))]
    for (const m of def.maps) have.add(m.id)
    for (const p of user.provinces ?? []) {
      const d = home.get(p.id)
      if (d?.cityMapId && !have.has(p.cityMapId)) p.cityMapId = d.cityMapId
      if (d?.settlement && !p.settlement) p.settlement = structuredClone(d.settlement)
    }
    const born = new Map<string, number>((def.maps ?? []).filter((m: Json) => m.founded != null).map((m: Json) => [m.id, m.founded]))
    for (const m of user.maps ?? []) if (m.founded == null && born.has(m.id)) m.founded = born.get(m.id)
    const seats = new Map<number, Json>((def.provinces ?? []).filter((p: Json) => p.settlement).map((p: Json) => [p.id, p.settlement]))
    for (const p of user.provinces ?? []) {
      const d = seats.get(p.id)
      if (!d || !p.settlement) continue
      p.settlement.founded ??= d.founded
      if (Math.hypot(d.x - p.settlement.x, d.y - p.settlement.y) < 13) { p.settlement.x = d.x; p.settlement.y = d.y }
    }
    const spots = new Map<string, Json>(def.places.map((p: Json) => [p.id, p]))
    for (const p of user.places) {
      const d = spots.get(p.id)
      if (d && p.mapId === 'world' && d.mapId === 'world' && Math.hypot(d.x - p.x, d.y - p.y) < 45) { p.x = d.x; p.y = d.y }
    }
  }
  // v114: ветви народов, лист Исо, биография Сатоко; новые народы добавятся ниже
  if ((user.version ?? 1) < 114) {
    const next = new Map<string, Json>(def.entries.filter((e: Json) => OLD_TEXT[e.id]).map((e: Json) => [e.id, e.base]))
    for (const e of user.entries) for (const [k, was] of Object.entries(OLD_TEXT[e.id] ?? {})) {
      const d = next.get(e.id)
      if (d && print(e.base[k]) === was) e.base[k] = structuredClone(d[k])
    }
  }
  // v115: города перестроены по карте мира (файлы планов уже скопированы вместе с maps)
  if ((user.version ?? 1) < 115) {
    const plans = new Map<string, Json>(def.maps.filter((m: Json) => m.plan).map((m: Json) => [m.id, m])), stretch = new Map<string, number>()
    for (const m of user.maps) {
      const d = plans.get(m.id)
      if (!d || m.plan !== d.plan) continue
      stretch.set(m.id, d.height / (m.height || d.height))
      Object.assign(m, { image: d.image, width: d.width, height: d.height })
    }
    const spots = new Map<string, Json>(def.places.map((p: Json) => [p.id, p]))
    for (const p of user.places) {
      const d = spots.get(p.id), was = OLD_SPOT[p.id]
      if (p.mapId === 'world') { if (d && was && p.x === was[0] && p.y === was[1]) { p.x = d.x; p.y = d.y } continue }
      if (!stretch.has(p.mapId)) continue
      if (d && d.mapId === p.mapId) { p.x = d.x; p.y = d.y; if (d.building == null) delete p.building; else p.building = d.building }
      else { p.y *= stretch.get(p.mapId)!; delete p.building } // место мастера: дома под ним уже другие
    }
    const homes = new Map<number, Json>(def.provinces.map((p: Json) => [p.id, p]))
    for (const p of user.provinces ?? []) if (OLD_HOME[p.id] && p.cityMapId === OLD_HOME[p.id]) p.cityMapId = homes.get(p.id)!.cityMapId
    const next = new Map<string, Json>(def.entries.map((e: Json) => [e.id, e.base]))
    for (const e of user.entries) {
      if (e.id === 'lore-ly-legate' && e.kind === 'organization') e.id = 'lore-ly-praetoria' // претория и легат жили под одним именем
      for (const [k, was] of Object.entries(OLD_LINES[e.id] ?? {})) if (print(e.base[k]) === was) e.base[k] = structuredClone(next.get(e.id)?.[k])
    }
  }
  // v116: экономика стран: заменяются только статьи и казна, которых ни мастер, ни ходы игры не касались
  if ((user.version ?? 1) < 116) {
    const next = new Map<string, Json>(def.states.map((s: Json) => [s.id, s.base]))
    for (const s of user.states) for (const [k, was] of Object.entries(OLD_ECON[s.id] ?? {})) {
      const [to, from, key] = k === 'text' ? [s.base, next.get(s.id), 'treasury'] : [s.base.econ, next.get(s.id)?.econ, k]
      if (to && from && print(to[key]) === was) to[key] = structuredClone(from[key])
    }
  }
  // v117: года основания приведены к летописям, древние города закреплены; в приложении эти даты не правят, поэтому берутся целиком
  if ((user.version ?? 1) < 117) {
    const maps = new Map<string, Json>((def.maps ?? []).map((m: Json) => [m.id, m])), provs = new Map<number, Json>((def.provinces ?? []).map((p: Json) => [p.id, p]))
    for (const m of user.maps ?? []) { const d = maps.get(m.id); if (d?.founded != null) { m.founded = d.founded; m.ancient = d.ancient } }
    for (const p of user.provinces ?? []) { const y = provs.get(p.id)?.settlement?.founded; if (p.settlement && y != null) p.settlement.founded = y }
    for (const s of user.states) if (s.base.tech) s.base.tech = JSON.parse(JSON.stringify(s.base.tech).replaceAll('запретом Опушки', 'запретом Стража Корня').replaceAll('"who":"Опушка"', '"who":"Страж Корня"'))
  }
  // v118: тексты переписаны понятнее, убраны ложные литейные дворы, полуэльфов в Эльфборне больше половины; своё у мастера остаётся
  if ((user.version ?? 1) < 118) {
    const print = (v: unknown): string => { let h = 2166136261; for (const c of typeof v === 'string' ? v : (JSON.stringify(v) ?? '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36) }
    const take = (group: 'entries' | 'states' | 'areas', mine: Json[], fresh: Json[], part: (x: Json) => Json): void => {
      const next = new Map<string, Json>(fresh.map((x) => [x.id, x]))
      for (const x of mine) for (const [k, was] of Object.entries(OLD_118[group][x.id] ?? {})) {
        const to = part(x), from = part(next.get(x.id) ?? {})
        if (to && from && print(to[k] ?? '') === was) to[k] = structuredClone(from[k])
      }
    }
    take('entries', user.entries, def.entries, (x) => x.base)
    take('states', user.states, def.states, (x) => x.base)
    take('areas', user.adminRegions ?? [], def.adminRegions ?? [], (x) => x.econ)
  }
  // v119: фракции внутри стран; берутся те, чья страна цела и чья дружина стоит в войске под тем же именем
  if ((user.version ?? 1) < 119) {
    const have = new Set<string>((user.domains ?? []).map((d: Json) => d.id)), form = (s: Json | undefined, id?: string): string | undefined => s?.base.military?.formations.find((f: Json) => f.id === id)?.name
    const states = (w: Json): Map<string, Json> => new Map(w.states.map((s: Json) => [s.id, s])), mine = states(user), fresh = states(def)
    for (const s of user.states) if (!s.base.flag && fresh.get(s.id)?.base.flag) s.base.flag = fresh.get(s.id)!.base.flag // нарисованные флаги стран
    user.domains = [...(user.domains ?? []), ...structuredClone((def.domains ?? []).filter((d: Json) => mine.has(d.stateId) && !have.has(d.id)))]
    for (const d of user.domains) if (d.formation && !have.has(d.id)) {
      const name = form(fresh.get(d.stateId), d.formation), s = mine.get(d.stateId)
      if (form(s, d.formation) !== name) d.formation = s?.base.military?.formations.find((f: Json) => f.name === name)?.id
    }
  }
  // v107: биографии персонажей дописаны; текст мастера меняется, только если новый начинается с него слово в слово
  if ((user.version ?? 1) < 107) {
    const bio = new Map<string, string>(def.entries.filter((e: Json) => e.kind === 'character' && e.base?.body).map((e: Json) => [e.id, e.base.body]))
    for (const e of user.entries) {
      const next = bio.get(e.id), was = String(e.base.body ?? '').trim()
      if (next && next.length > was.length && next.startsWith(was)) e.base.body = next
    }
  }
  // v11–v12: перерисована подложка (пашни, лес, берега, дороги, тени гор) — новые плитки уже скопированы вместе с maps выше
  // v15: портреты из стартового мира — тем записям лора, у которых своей картинки нет
  const defImages = new Map<string, string>(def.entries.filter((e: Json) => e.base?.image).map((e: Json) => [e.id, e.base.image]))
  for (const e of user.entries) if (!e.base.image && defImages.has(e.id)) e.base.image = defImages.get(e.id)
  const ids = new Set(user.entries.map((e: Json) => e.id))
  user.entries = [...user.entries, ...def.entries.filter((e: Json) => !ids.has(e.id))]
  const placeIds = new Set(user.places.map((p: Json) => p.id))
  user.places = [...user.places, ...def.places.filter((p: Json) => !placeIds.has(p.id))]
  user.version = def.version
  await fs.writeFile(file, JSON.stringify(user, null, 1), 'utf8')
}

const isEmpty = (v: unknown): boolean => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Дописывает в target только то, что там пусто. Заполненное пользователем не трогается. */
function fillEmpty(target: Json, src: Json): void {
  for (const [k, v] of Object.entries(src)) {
    if (isEmpty(target[k])) target[k] = structuredClone(v)
    else if (isObj(target[k]) && isObj(v)) fillEmpty(target[k], v)
  }
}

/**
 * v4: исправленные названия стран, Клан Марф-Одр и Братство Бездны, флаги, правители Империи,
 * боги, расы, династия Монстаргов, эпохи и 1010 год. Правки пользователя сохраняются.
 */
function mergeLoreV4(user: Json, def: Json): void {
  const TYPOS: Record<string, string> = {
    'Имперсике Изгнаники': 'Имперские Изгнанники',
    'Королество Темерия': 'Королевство Темерия',
    'Алое Королевства': 'Алые Королевства',
    'Великая Востояная Башня': 'Великая Восточная Башня',
    'Содружество Злайтайских Общин': 'Содружество Златайских Общин',
    'Клан Арк"ран': "Клан Арк'ран",
    'Империя Кагай': 'Империя Кагия'
  }
  const userStates = new Map<string, Json>(user.states.map((s: Json) => [s.id, s]))
  for (const ds of def.states) {
    const us = userStates.get(ds.id)
    if (!us) {
      user.states.push(structuredClone(ds))
      continue
    }
    if (TYPOS[us.base.name]) us.base.name = TYPOS[us.base.name]
    fillEmpty(us.base, ds.base)
    for (const k of ['history', 'factions', 'label', 'from']) if (isEmpty(us[k]) && !isEmpty(ds[k])) us[k] = structuredClone(ds[k])
  }
  const userRegions = new Map<string, Json>(user.regions.map((r: Json) => [r.id, r]))
  for (const dr of def.regions) {
    const ur = userRegions.get(dr.id)
    if (!ur) user.regions.push(structuredClone(dr))
    else if (ur.owners.length === 1 && ur.owners[0].date === null) {
      // владение не правили — можно обновить форму (например, Гротта без Марф-Одр)
      ur.rings = dr.rings
      ur.name = dr.name
    }
  }
  const userEntries = new Map<string, Json>(user.entries.map((e: Json) => [e.id, e]))
  for (const de of def.entries) {
    const ue = userEntries.get(de.id)
    if (!ue) continue // новые добавятся ниже
    fillEmpty(ue.base, de.base)
    if (ue.from == null && de.from != null) ue.from = de.from
    if (ue.to == null && de.to != null) ue.to = de.to
  }
  const OLD_PRESENT = 1199 * 500
  if (user.calendar.present === OLD_PRESENT) user.calendar.present = def.calendar.present
  if (user.calendar.rangeFrom === -300 && user.calendar.rangeTo === 1400) {
    user.calendar.rangeFrom = def.calendar.rangeFrom
    user.calendar.rangeTo = def.calendar.rangeTo
  }
  fillEmpty(user.calendar, def.calendar)
}

/**
 * v5: история границ (княжества, Дагерфорд, Империя, распад), государства прошлого, подписи географии,
 * Сантарея и Ул-гхайм, дни недели, правки лора (Калев, Аматерасу, мироны, Империя Кагия).
 */
function mergeHistoryV5(user: Json, def: Json): void {
  mergeLoreV4(user, def) // названия, пустые поля, новые страны
  const defStates = new Map<string, Json>(def.states.map((s: Json) => [s.id, s]))
  for (const us of user.states) {
    const ds = defStates.get(us.id)
    if (!ds) continue
    // история, составленная только составителем (id «lore-…»), обновляется целиком
    if (us.history.every((c: Json) => String(c.id).startsWith('lore-'))) {
      us.history = structuredClone(ds.history)
      for (const k of ['ruler', 'rulerId', 'rulerTitle']) us.base[k] = ds.base[k]
    }
    if (us.from == null && ds.from != null) us.from = ds.from
  }
  // участки карты мира: нетронутые пользователем заменяются историческими
  const untouched = (r: Json): boolean => r.mapId === 'world' && r.owners.length === 1 && r.owners[0].date === null
  user.regions = [...user.regions.filter((r: Json) => !untouched(r)), ...structuredClone(def.regions.filter((r: Json) => r.mapId === 'world'))]
  // точечные правки лора по ответам автора
  const fix = (id: string, extra?: (e: Json) => void): void => {
    const e = user.entries.find((x: Json) => x.id === id)
    const d = def.entries.find((x: Json) => x.id === id)
    if (!e || !d) return
    e.base.props = { ...e.base.props, ...d.base.props }
    e.base.links = { ...e.base.links, ...d.base.links }
    extra?.(e)
  }
  fix('lore-kalev', (e) => (e.base.links.religion = ''))
  fix('lore-amaterasu')
  fix('lore-mirons', (e) => delete e.base.secret)
  if ((user.calendar.weekdays ?? []).join() === 'День I,День II,День III,День IV,День V') user.calendar.weekdays = def.calendar.weekdays
  if (isEmpty(user.mapLabels)) user.mapLabels = structuredClone(def.mapLabels ?? [])
}

async function backupWorld(dir: string): Promise<void> {
  const backups = join(dir, 'backups')
  await fs.mkdir(backups, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  await fs.copyFile(join(dir, 'world.json'), join(backups, `world-${stamp}.json`))
  const files = (await fs.readdir(backups)).filter((f) => f.startsWith('world-')).sort()
  for (const old of files.slice(0, Math.max(0, files.length - MAX_BACKUPS))) {
    await fs.unlink(join(backups, old))
  }
}

function insideWorld(dir: string, rel: string): string | null {
  const full = normalize(join(dir, rel))
  return full.startsWith(normalize(dir) + sep) ? full : null
}

// программа может обновляться по сети: скачанная открывается вместо встроенной
let program: string | undefined
const ownShell = (): ReturnType<typeof makeShell> => makeShell(join(app.getPath('userData'), 'app-update'), join(__dirname, '../renderer'))

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1600,
    height: 960,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    backgroundColor: '#0f1115',
    title: 'Gleuderoff',
    autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false }
  })
  win.once('ready-to-show', () => {
    win.maximize()
    win.show()
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else win.loadFile(join(program ??= ownShell().pick(), 'index.html'))
}

// Ноутбуки с двумя видеокартами: просим систему отдавать окно дискретной (RTX), а не встроенной Intel.
// Должно стоять до app.ready.
app.commandLine.appendSwitch('force_high_performance_gpu')

app.whenReady().then(async () => {
  // Один раз пишем в консоль, какая видеокарта реально работает (для отчётов тестеров).
  app.getGPUInfo('basic').then((info: any) => {
    const devs = (info?.gpuDevice ?? []).map((d: any) => `${d.vendorId?.toString(16)}:${d.deviceId?.toString(16)}${d.active ? ' (активна)' : ''}`)
    console.log('[gpu]', info?.auxAttributes?.glRenderer ?? '', devs.join(', '))
  }).catch(() => {})
  const dir = await ensureWorld()
  await backupWorld(dir)
  await migrateWorld(dir)

  protocol.handle('world', (req) => {
    const rel = decodeURIComponent(new URL(req.url).pathname.replace(/^\/+/, ''))
    const full = insideWorld(dir, rel)
    if (!full) return new Response('forbidden', { status: 403 })
    return net.fetch(pathToFileURL(full).toString())
  })

  // мир правят и снаружи (вердикты ВПИ: scripts/vpi/apply.mjs) — тогда окно перечитывает его, а не затирает своим сохранением
  let lastOwnWrite = 0
  watchFile(join(dir, 'world.json'), { interval: 1500 }, (cur, prev) => {
    if (cur.mtimeMs === prev.mtimeMs || Date.now() - lastOwnWrite < 4000) return
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send('world:external')
  })

  ipcMain.handle('world:load', async () => {
    const raw = await fs.readFile(join(dir, 'world.json'), 'utf8')
    return { dir, data: JSON.parse(raw) }
  })

  ipcMain.handle('world:save', async (_e, data: unknown) => {
    const tmp = join(dir, 'world.json.tmp')
    lastOwnWrite = Date.now()
    await fs.writeFile(tmp, JSON.stringify(data, null, 1), 'utf8')
    await fs.rename(tmp, join(dir, 'world.json'))
    lastOwnWrite = Date.now()
    return true
  })

  ipcMain.handle('world:importImage', async (_e, folder: string) => {
    const res = await dialog.showOpenDialog({
      title: 'Выберите изображение',
      properties: ['openFile'],
      filters: [{ name: 'Изображения', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'] }]
    })
    if (res.canceled || !res.filePaths[0]) return null
    const src = res.filePaths[0]
    const safeFolder = folder.replace(/[^a-z0-9_-]/gi, '') || 'images'
    const name = `${basename(src, extname(src)).replace(/[^\p{L}\p{N}_-]+/gu, '_')}-${Date.now()}${extname(src).toLowerCase()}`
    const rel = `assets/${safeFolder}/${name}`
    await fs.mkdir(join(dir, 'assets', safeFolder), { recursive: true })
    await fs.copyFile(src, join(dir, rel))
    return rel
  })

  ipcMain.handle('world:default', async () => JSON.parse(await fs.readFile(join(defaultWorldSource(), 'world.json'), 'utf8')))
  ipcMain.handle('world:backup', () => backupWorld(dir))
  ipcMain.handle('world:putImage', async (_e, rel: string, data: Uint8Array) => {
    const full = typeof rel === 'string' && !badPath(rel) ? insideWorld(dir, rel) : null
    if (!full) throw Error('Недопустимый путь картинки')
    await fs.mkdir(dirname(full), { recursive: true })
    await fs.writeFile(full, data)
  })
  const prepareUpdate = async (o: { title: string; note: string; articles: Record<string, string> }) => {
    const cfg = join(app.getPath('userData'), 'update.json')
    let codesPath: string | undefined
    try { codesPath = JSON.parse(await fs.readFile(cfg, 'utf8')).codes } catch { /* ещё не выбирали */ }
    if (!codesPath || !existsSync(codesPath)) {
      const res = await dialog.showOpenDialog({ title: 'Файл с кодами стран', properties: ['openFile'], filters: [{ name: 'Коды', extensions: ['json'] }] })
      if (res.canceled || !res.filePaths[0]) return null
      codesPath = res.filePaths[0]
    }
    const codes = JSON.parse(await fs.readFile(codesPath, 'utf8')) as Record<string, string>
    if (!codes[MASTER]) { codes[MASTER] = randomBytes(16).toString('base64url'); await fs.writeFile(codesPath, JSON.stringify(codes, null, 2), 'utf8') }
    await fs.writeFile(cfg, JSON.stringify({ codes: codesPath }), 'utf8')
    const src = defaultWorldSource()
    // герои из закрытой базы лежат рядом с кодами; героев из самого мира buildUpdate добавит сам
    const heroes = await fs.readFile(join(dirname(codesPath), 'gleuderoff-heroes.json'), 'utf8').then(JSON.parse).catch(() => [])
    const { bytes, info } = await buildUpdate({
      ...o, codes, heroes, made: 'app', world: JSON.parse(await fs.readFile(join(dir, 'world.json'), 'utf8')),
      faces: Object.values(o.articles).flatMap((t) => [...t.matchAll(/portrait:([\w-]+)/g)].map((m) => m[1])),
      known: async (p) => { // у игроков уже есть картинки из приложения; свои отличаются размером
        const [a, b] = await Promise.all([join(src, p), join(dir, p)].map((f) => fs.stat(f).catch(() => null)))
        return !!a && (!b || a.size === b.size)
      },
      read: async (p) => {
        const full = insideWorld(dir, p), raw = full && await fs.readFile(full).catch(() => null)
        if (!raw) return null
        const img = raw.length > 400000 && /^(portraits|assets)\/.*\.jpe?g$/i.test(p) ? nativeImage.createFromBuffer(raw) : undefined
        return new Uint8Array(img && !img.isEmpty() && img.getSize().width > 900 ? img.resize({ width: 900 }).toJPEG(82) : raw)
      }
    })
    return { bytes, info, codesPath }
  }
  ipcMain.handle('world:buildUpdate', async (_e, o) => {
    const out = await dialog.showSaveDialog({ title: 'Куда сохранить файл обновления', defaultPath: `Gleuderoff-обновление-${new Date().toISOString().slice(0, 10)}.glu`, filters: [{ name: 'Обновление Gleuderoff', extensions: ['glu'] }] })
    if (out.canceled || !out.filePath) return null
    const got = await prepareUpdate(o)
    if (!got) return null
    const { bytes, info } = got
    await fs.writeFile(out.filePath, bytes)
    return `Готово: ${out.filePath}, ${(info.size / 1048576).toFixed(1)} МБ, стран ${info.countries}, новых картинок ${info.images}.${info.missing.length ? ` Не нашлось файлов картинок: ${info.missing.length}.` : ''} Код мастера лежит в файле кодов, строка «${MASTER}».`
  })
  ipcMain.handle('world:sendUpdate', async (_e, o) => {
    const got = await prepareUpdate(o)
    if (!got) return null
    const key = join(dirname(got.codesPath), 'gleuderoff-update-key.pem')
    if (!existsSync(key)) throw Error('Рядом с файлом кодов нет ключа подписи gleuderoff-update-key.pem.')
    const r = await pushUpdate({ key, expect: UPDATE_KEY, world: got.bytes }).catch((e: Error) => { throw Error(/[А-Яа-я]/.test(e.message.split('\n')[0]) ? e.message : 'Не удалось отправить. Проверьте сеть: нужен git со входом в GitHub, как на этом компьютере.') })
    return { text: `Отправлено: ${(r.size / 1048576).toFixed(1)} МБ. Приложения увидят обновление в течение нескольких минут, когда у них есть сеть.`, meta: r.meta }
  })

  ipcMain.handle('world:openFolder', () => shell.openPath(dir))
  const calls = ownShell().calls
  ipcMain.handle('shell:missing', (_e, a) => calls.missing(a))
  ipcMain.handle('shell:put', (_e, b, p, d) => calls.put(b, p, d))
  ipcMain.handle('shell:activate', (_e, a) => calls.activate(a))
  ipcMain.handle('shell:ok', () => calls.ok())
  ipcMain.handle('shell:bad', () => calls.bad())
  ipcMain.handle('shell:restart', () => { app.relaunch(); app.quit() })

  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
