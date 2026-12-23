import { PLACE_TYPES } from './constants'
import type { Place, WorldData } from './types'

/** Ближе этого места считаются частью города: отдельной метки на карте мира у них нет, описание открывается вместе с планом. */
export const TOWN_REACH = 22
/** С какого масштаба карты мира видны и нажимаются остальные точки интереса */
export const POI_ZOOM = 1.25

export interface TownPois {
  /** место → карта города, к которому оно относится */
  townOf: Map<string, string>
  /** карта города → места в нём и рядом */
  byTown: Map<string, Place[]>
}

const isTown = (type: string): boolean => (PLACE_TYPES[type as keyof typeof PLACE_TYPES] ?? PLACE_TYPES.landmark).group !== 'poi'
export const isPoi = (type: string): boolean => !isTown(type)

let last: { places: unknown; provinces: unknown; maps: unknown; out: TownPois } | null = null

/** Привязка точек интереса к городам. Считается заново, только когда поменялись места, провинции или карты. */
export function townPois(world: WorldData): TownPois {
  if (last && last.places === world.places && last.provinces === world.provinces && last.maps === world.maps) return last.out
  const plans = new Set(world.maps.filter((m) => m.kind === 'city').map((m) => m.id))
  const worldMaps = new Set(world.maps.filter((m) => m.kind === 'world').map((m) => m.id))
  const towns: { x: number; y: number; map: string }[] = []
  for (const p of world.provinces ?? []) if (p.settlement && p.cityMapId && plans.has(p.cityMapId)) towns.push({ x: p.settlement.x, y: p.settlement.y, map: p.cityMapId })
  for (const p of world.places) if (worldMaps.has(p.mapId) && p.innerMapId && plans.has(p.innerMapId) && isTown(p.base.type)) towns.push({ x: p.x, y: p.y, map: p.innerMapId })
  const out: TownPois = { townOf: new Map(), byTown: new Map() }
  for (const p of world.places) {
    if (!worldMaps.has(p.mapId) || !isPoi(p.base.type)) continue
    let best = TOWN_REACH, map: string | undefined
    for (const t of towns) {
      const d = Math.hypot(t.x - p.x, t.y - p.y)
      if (d <= best) { best = d; map = t.map }
    }
    if (!map) continue
    out.townOf.set(p.id, map)
    const list = out.byTown.get(map)
    if (list) list.push(p)
    else out.byTown.set(map, [p])
  }
  last = { places: world.places, provinces: world.provinces, maps: world.maps, out }
  return out
}

/** Чьё это описание: поселение провинции или место с этим планом */
export function townAbout(world: WorldData, mapId: string): { name: string; description: string } | null {
  const town = world.places.find((p) => p.innerMapId === mapId && isTown(p.base.type))
  const prov = world.provinces?.find((p) => p.cityMapId === mapId)
  const poi = world.places.find((p) => p.innerMapId === mapId)
  if (!town && !prov && !poi) return null
  const description = town?.base.description || prov?.description || poi?.base.description || ''
  return { name: town?.base.name ?? prov?.name ?? poi!.base.name, description }
}
