import type { WorldData } from '../renderer/src/types'
import type { StateMilitary } from '../renderer/src/military'

const stateFields = [
  'fullName', 'motto', 'capitalId', 'ruler', 'rulerTitle', 'rulerId', 'government', 'ideology',
  'religion', 'religionId', 'culture', 'languages', 'population', 'army', 'navy', 'economy',
  'laws', 'diplomacy', 'description', 'secret', 'heraldry',
] as const

function syncPosts<T extends { id: string; name: string; base?: number; cmd?: { name: string; entryId?: string } }>(
  installed: T[] | undefined,
  shipped: T[] | undefined,
): void {
  for (const post of installed ?? []) {
    const source = shipped?.find((row) => row.id === post.id)
    if (!source || post.cmd?.entryId) continue
    // Сохраняем состав, потери, приказы и передвижения части.
    Object.assign(post, { name: source.name, base: source.base, cmd: structuredClone(source.cmd) })
  }
}

function syncMilitary(installed?: StateMilitary, shipped?: StateMilitary): void {
  syncPosts(installed?.formations, shipped?.formations)
  syncPosts(installed?.navy?.fleets, shipped?.navy?.fleets)
  syncPosts(installed?.navy?.squadrons, shipped?.navy?.squadrons)
}

interface CountryLore {
  stateId: string
  prefix: string
  authority: 'tideWindows' | 'roadVow' | 'reversePrint' | 'adit' | 'priceBook' | 'casket' | 'wound' | 'charters' | 'mercy' | 'witness' | 'blade' | 'cauldrons' | 'bowl' | 'locks' | 'sails' | 'gates' | 'flotsam' | 'tourney' | 'ageRanks' | 'teeth' | 'councilFire' | 'covenant' | 'borderGrants' | 'benches' | 'oathStones' | 'heads' | 'salvos' | 'palette' | 'weights' | 'tribute' | 'trails' | 'condotta' | 'needles' | 'touchstone' | 'veins' | 'egg' | 'godord' | 'youngest'
  organ: string
  /** прежние названия: переименование доходит, только если автор не менял их сам */
  oldNames?: Record<number, string>
  oldAreas?: Record<string, string>
  oldPlaceNames?: Record<string, string>
}

function renameFromShipped(installed: WorldData, shipped: WorldData, config: CountryLore, fresh: Map<number, NonNullable<WorldData['provinces']>[number]>): void {
  for (const province of installed.provinces ?? []) {
    const next = fresh.get(province.id)
    const old = config.oldNames?.[province.id]
    if (!next || old === undefined || province.name !== old) continue
    province.name = next.name
    if (province.settlement && next.settlement) province.settlement.type = next.settlement.type
    const map = installed.maps.find((row) => row.id === province.cityMapId)
    if (map?.name.startsWith(old)) map.name = map.name.replace(old, next.name)
  }
  for (const [areaId, old] of Object.entries(config.oldAreas ?? {})) {
    const area = installed.adminRegions?.find((row) => row.id === areaId)
    const next = shipped.adminRegions?.find((row) => row.id === areaId)
    if (area?.name === old && next) area.name = next.name
  }
  for (const [placeId, old] of Object.entries(config.oldPlaceNames ?? {})) {
    const place = installed.places.find((row) => row.id === placeId)
    const next = shipped.places.find((row) => row.id === placeId)
    if (place?.base.name === old && next) place.base.name = next.base.name
  }
}

export function migrateCountryLore(installed: WorldData, shipped: WorldData, config: CountryLore): void {
  const { stateId, prefix, authority: field, organ } = config
  const lorePrefix = 'lore-' + prefix + '-'
  const reignPrefix = lorePrefix + 'reign-'
  const armyPrefix = 'lore-army-' + prefix + '-'
  const authorityId = lorePrefix + organ
  const authority = shipped.entries.find((entry) => entry.id === authorityId)
  if (!authority?.base[field] || installed.entries.some((entry) => entry.id === authorityId)) return

  const source = shipped.states.find((state) => state.id === stateId)
  const target = installed.states.find((state) => state.id === stateId)
  if (!source || !target) return

  for (const key of stateFields) {
    if (!target.base[key] && source.base[key] !== undefined) {
      Object.assign(target.base, { [key]: structuredClone(source.base[key]) })
    }
  }
  target.history = [
    ...structuredClone(source.history.filter((row) => row.id.startsWith(reignPrefix))),
    ...target.history.filter((row) => !row.id.startsWith(reignPrefix)),
  ]
  if (!target.factions?.length) target.factions = structuredClone(source.factions)
  syncMilitary(target.base.military, source.base.military)

  const knownEntries = new Set(installed.entries.map((entry) => entry.id))
  const records = shipped.entries.filter((entry) => entry.id.startsWith(lorePrefix) && !knownEntries.has(entry.id))
  installed.entries.push(...structuredClone(records))
  const knownPlaces = new Set(installed.places.map((place) => place.id))
  const places = shipped.places.filter((place) => place.id.startsWith(lorePrefix) && !knownPlaces.has(place.id))
  installed.places.push(...structuredClone(places))
  const knownArmies = new Set((installed.armies ?? []).map((army) => army.id))
  const armies = shipped.armies?.filter((army) => army.id.startsWith(armyPrefix) && !knownArmies.has(army.id)) ?? []
  const installedArmies = (installed.armies ??= [])
  installedArmies.push(...structuredClone(armies))

  const provinces = new Map((shipped.provinces ?? []).filter((province) => province.owners?.at(-1)?.[1] === stateId).map((province) => [province.id, province]))
  renameFromShipped(installed, shipped, config, provinces)
  const maps = new Map(shipped.maps.map((map) => [map.id, map]))
  const knownMaps = new Set(installed.maps.map((map) => map.id))
  for (const province of installed.provinces ?? []) {
    if (province.owners?.at(-1)?.[1] !== stateId) continue
    const fresh = provinces.get(province.id)
    if (!fresh) continue
    if (!province.description) province.description = fresh.description
    const map = fresh.cityMapId && maps.get(fresh.cityMapId)
    if (!province.cityMapId && map) {
      province.cityMapId = map.id
      if (!knownMaps.has(map.id)) {
        knownMaps.add(map.id)
        installed.maps.push(structuredClone(map))
      }
    }
  }
}

/** Страна переписана заново (v87, Кростфорд): лор прежней редакции заменяется, казна, состав войск и приказы остаются. */
export function replaceCountryLore(installed: WorldData, shipped: WorldData, config: CountryLore): void {
  const { stateId, prefix, authority: field, organ } = config
  const lorePrefix = 'lore-' + prefix + '-'
  const armyPrefix = 'lore-army-' + prefix + '-'
  const reignPrefix = lorePrefix + 'reign-'
  const source = shipped.states.find((state) => state.id === stateId)
  const target = installed.states.find((state) => state.id === stateId)
  if (!source || !target || !shipped.entries.find((entry) => entry.id === lorePrefix + organ)?.base[field]) return

  for (const key of stateFields) {
    if (source.base[key] !== undefined) Object.assign(target.base, { [key]: structuredClone(source.base[key]) })
  }
  target.history = [
    ...structuredClone(source.history.filter((row) => row.id.startsWith(reignPrefix))),
    ...target.history.filter((row) => !row.id.startsWith(reignPrefix)),
  ]
  target.factions = structuredClone(source.factions)

  const ours = (row: { id: string }) => row.id.startsWith(lorePrefix)
  const images = new Map(installed.entries.filter(ours).map((entry) => [entry.id, entry.base.image]))
  const entries = structuredClone(shipped.entries.filter(ours))
  for (const entry of entries) entry.base.image = images.get(entry.id) || entry.base.image
  installed.entries = [...installed.entries.filter((entry) => !ours(entry)), ...entries]
  installed.places = [...installed.places.filter((place) => !ours(place)), ...structuredClone(shipped.places.filter(ours))]
  installed.armies = [
    ...(installed.armies ?? []).filter((army) => !army.id.startsWith(armyPrefix)),
    ...structuredClone((shipped.armies ?? []).filter((army) => army.id.startsWith(armyPrefix))),
  ]

  const posts = (military?: StateMilitary): { id: string; cmd?: { name: string; entryId?: string } }[] => [...(military?.formations ?? []), ...(military?.navy?.fleets ?? []), ...(military?.navy?.squadrons ?? [])]
  const fresh = new Map(posts(source.base.military).map((post) => [post.id, post]))
  for (const post of posts(target.base.military)) {
    const next = fresh.get(post.id)
    if (next?.cmd && post.cmd?.entryId?.startsWith(lorePrefix)) post.cmd = structuredClone(next.cmd)
  }

  const provinces = new Map((shipped.provinces ?? []).map((province) => [province.id, province]))
  for (const province of installed.provinces ?? []) {
    const next = provinces.get(province.id)
    if (!next || province.owners?.at(-1)?.[1] !== stateId) continue
    province.description = next.description
    province.culture = next.culture
  }
}

/** v88–v91, златаи: лор страны плюс новые названия городов и округов — только там, где автор их сам не менял. */
export function migrateZlatai(installed: WorldData, shipped: WorldData, config: CountryLore & {
  /** [провинция, прежнее название] */
  renamed: [number, string][]
  /** [округ, прежнее название] */
  areas: [string, string][]
}): void {
  const authorityId = 'lore-' + config.prefix + '-' + config.organ
  if (installed.entries.some((entry) => entry.id === authorityId)) return
  migrateCountryLore(installed, shipped, config)
  if (!installed.entries.some((entry) => entry.id === authorityId)) return

  const target = installed.states.find((state) => state.id === config.stateId)
  const source = shipped.states.find((state) => state.id === config.stateId)
  if (target && source && !target.base.dynastyId) target.base.dynastyId = source.base.dynastyId

  for (const [id, old] of config.renamed) {
    const province = installed.provinces?.find((row) => row.id === id)
    const fresh = shipped.provinces?.find((row) => row.id === id)
    if (!province || !fresh || province.name !== old) continue
    province.name = fresh.name
    if (province.settlement && fresh.settlement) province.settlement.type = fresh.settlement.type
    const map = installed.maps.find((row) => row.id === province.cityMapId)
    if (map && map.name.startsWith(old)) map.name = map.name.replace(old, fresh.name)
  }
  for (const [id, old] of config.areas) {
    const area = installed.adminRegions?.find((row) => row.id === id)
    const fresh = shipped.adminRegions?.find((row) => row.id === id)
    if (area && fresh && area.name === old) area.name = fresh.name
  }
}

interface OldCountryPolish {
  stateId: string
  /** новые записи страны: по префиксу id или по списку */
  prefixes?: string[]
  ids?: string[]
  /** организации, у которых могла появиться новая механика: поле → id записи */
  organs?: { id: string; field: 'quietStores' | 'bloodNote' | 'seals' }[]
  /** префикс записей смены правителя в истории страны */
  historyPrefix?: string
}

/**
 * v95: доработка старых стран (Империя, Аргус, Штирия, Мангениум). Мир игрока уже содержит эти страны, поэтому
 * ничего не заменяется: приезжают только новые записи, пустые тайны и пустые поля, новая механика у органа
 * и недостающие строки истории правителей.
 */
export function polishOldCountry(installed: WorldData, shipped: WorldData, config: OldCountryPolish): void {
  const source = shipped.states.find((state) => state.id === config.stateId)
  const target = installed.states.find((state) => state.id === config.stateId)
  if (!source || !target) return
  const known = new Set(installed.entries.map((entry) => entry.id))
  const wanted = (id: string): boolean => !!config.ids?.includes(id) || !!config.prefixes?.some((prefix) => id.startsWith(prefix))
  const fresh = shipped.entries.filter((entry) => wanted(entry.id))
  installed.entries.push(...structuredClone(fresh.filter((entry) => !known.has(entry.id))))
  for (const entry of fresh) {
    const mine = installed.entries.find((row) => row.id === entry.id)
    if (mine && !mine.base.secret && entry.base.secret) mine.base.secret = entry.base.secret
  }
  for (const { id, field } of config.organs ?? []) {
    const mine = installed.entries.find((entry) => entry.id === id)
    const next = shipped.entries.find((entry) => entry.id === id)
    if (mine && next?.base[field] && !mine.base[field]) Object.assign(mine.base, { [field]: structuredClone(next.base[field]) })
  }
  for (const key of ['secret', 'treasury'] as const) {
    if (!target.base[key] && source.base[key]) Object.assign(target.base, { [key]: source.base[key] })
  }
  const econ = target.base.econ
  const nextEcon = source.base.econ
  if (econ && nextEcon) {
    if (!econ.special?.length && nextEcon.special?.length) econ.special = structuredClone(nextEcon.special)
    if (nextEcon.strengths?.length && econ.strengths?.length === 1) econ.strengths = structuredClone(nextEcon.strengths)
  }
  if ((source.factions?.length ?? 0) > (target.factions?.length ?? 0) && !config.historyPrefix) target.factions = structuredClone(source.factions)
  if (config.historyPrefix) {
    const have = new Set(target.history.map((row) => row.id))
    const rows = source.history.filter((row) => row.id.startsWith(config.historyPrefix!) && !have.has(row.id))
    target.history = [...target.history, ...structuredClone(rows)].sort((a, b) => a.date - b.date)
  }
}

/**
 * v98: страны по концептам автора (Углук, Гротта, Офир). В мире до этого лежали почти пустые заготовки: лор страны заменяется
 * целиком, прежние названия поселений и округов — только там, где игрок не переименовывал сам; казна, состав войск и приказы остаются.
 */
export function replaceConceptCountry(installed: WorldData, shipped: WorldData, config: CountryLore & {
  /** [провинция, прежнее название] */
  renamed: [number, string][]
  /** [округ, прежнее название] */
  areas: [string, string][]
}): void {
  const authorityId = 'lore-' + config.prefix + '-' + config.organ
  if (!shipped.entries.some((entry) => entry.id === authorityId)) return
  replaceCountryLore(installed, shipped, config)
  for (const [id, old] of config.renamed) {
    const province = installed.provinces?.find((row) => row.id === id)
    const fresh = shipped.provinces?.find((row) => row.id === id)
    if (!province || !fresh || province.name !== old) continue
    province.name = fresh.name
    if (province.settlement && fresh.settlement) province.settlement.type = fresh.settlement.type
    const map = installed.maps.find((row) => row.id === province.cityMapId)
    if (map && map.name.startsWith(old)) map.name = map.name.replace(old, fresh.name)
  }
  for (const [id, old] of config.areas) {
    const area = installed.adminRegions?.find((row) => row.id === id)
    const fresh = shipped.adminRegions?.find((row) => row.id === id)
    if (area && fresh && area.name === old) area.name = fresh.name
  }
  // флот: по канону у Офира около двадцати судов
  const target = installed.states.find((state) => state.id === config.stateId)
  const source = shipped.states.find((state) => state.id === config.stateId)
  if (target && source && !target.base.dynastyId) target.base.dynastyId = source.base.dynastyId
  for (const squadron of target?.base.military?.navy?.squadrons ?? []) {
    const next = source?.base.military?.navy?.squadrons?.find((row) => row.id === squadron.id)
    if (next && squadron.count < next.count) squadron.count = next.count
  }
}
