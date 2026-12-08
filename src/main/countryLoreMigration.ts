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
  authority: 'tideWindows' | 'roadVow' | 'reversePrint' | 'adit' | 'priceBook'
  organ: string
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
