import * as THREE from 'three'
import { buildCity, type CityPlace, type CityPlan, type CityWorld } from '../city3d'
import { parseCityPlan, type ParsedCity } from './parser'
import { resolveArchProfile, type CityOverrides } from './styles'
import { collectDiagnostics, DEFAULT_LAYERS, type CityDiagnostics, type LayerToggles } from './diagnostics'

export type { CityDiagnostics, LayerToggles } from './diagnostics'
export type { CityOverrides } from './styles'
export { DEFAULT_LAYERS } from './diagnostics'

const parsedCache = new Map<string, ParsedCity>()
function getParsedCached(plan: CityPlan, cityId: string): ParsedCity {
  const cached = parsedCache.get(cityId)
  if (cached) return cached
  const p = parseCityPlan(plan, cityId)
  if (parsedCache.size >= 16) {
    const first = parsedCache.keys().next().value
    if (first !== undefined) parsedCache.delete(first)
  }
  parsedCache.set(cityId, p)
  return p
}

export interface ProceduralCityHandle extends CityWorld {
  getDiagnostics: (renderer: THREE.WebGLRenderer, camPos: THREE.Vector3) => CityDiagnostics
  setLayers: (layers: LayerToggles) => void
}

/**
 * Единая точка входа нового процедурного 3D-движка:
 * 1. Парсит и валидирует 2D-план без мутации исходных данных (City Map Parser).
 * 2. Подбирает архитектурный профиль (Architectural Style System).
 * 3. Строит 3D-сцену с поддержкой диагностики, слоёв и безопасным fallback.
 */
export function buildProceduralCity(
  plan: CityPlan,
  cityId: string,
  opts: {
    mobile: boolean
    maxTexture: number
    places: CityPlace[]
    state: string
    culture: string
    gov?: string
    overrides?: CityOverrides
    loadMs?: number
  }
): ProceduralCityHandle {
  const t0 = performance.now()
  const parsed = getParsedCached(plan, cityId)
  const profile = resolveArchProfile(parsed.scene.style, parsed.buildings.length, opts.overrides)
  const errors = [...parsed.warnings]

  const world = buildCity(plan, cityId, opts)
  const genMs = Math.round(performance.now() - t0)

  let curLayers: LayerToggles = { ...DEFAULT_LAYERS }
  let activeLod = 'LOD2 (близко) / LOD1 (средн.) / LOD0 (дальн.)'

  const applyLayers = (layers: LayerToggles): void => {
    curLayers = { ...layers }
    world.sun.visible = layers.lighting
    world.scene.traverse((obj) => {
      if (obj instanceof THREE.HemisphereLight || obj instanceof THREE.PointLight) {
        obj.visible = layers.lighting
        return
      }
      if (!(obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh)) return
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material
      if (!mat) return
      // Классифицируем объекты сцены по назначению для послойной отладки
      if (obj instanceof THREE.InstancedMesh) {
        if (obj.geometry.type === 'CylinderGeometry' || obj.geometry.type === 'ConeGeometry' || obj.count > 100) {
          // деревья, кусты или жители
          obj.visible = layers.vegetation && layers.props
        } else {
          obj.visible = layers.props
        }
        return
      }
      if (obj.receiveShadow && !obj.castShadow && obj.geometry.attributes.uv) {
        // земля / дороги
        obj.visible = layers.roads
      } else if (obj.castShadow && !obj.receiveShadow) {
        obj.visible = layers.buildings
      } else if (obj.castShadow && obj.receiveShadow) {
        const isRoof = (mat as THREE.MeshStandardMaterial).map !== null && (mat as THREE.MeshStandardMaterial).roughness < 0.75
        obj.visible = isRoof ? layers.roofs : layers.buildings
      }
    })
  }

  return {
    ...world,
    setLayers: applyLayers,
    getDiagnostics: (renderer: THREE.WebGLRenderer, camPos: THREE.Vector3): CityDiagnostics => {
      const dist = Math.hypot(camPos.x - world.center[0], camPos.z - world.center[1])
      activeLod = dist > world.radius * 1.4 ? 'LOD 0 (дальний)' : dist > world.radius * 0.65 ? 'LOD 1 (средний)' : 'LOD 2–3 (детальный)'
      return collectDiagnostics(renderer, {
        cityId: parsed.cityId,
        styleId: profile.id,
        era: profile.era,
        buildings: parsed.buildings.length,
        activeLod,
        genMs,
        loadMs: opts.loadMs ?? 0,
        errors: curLayers ? errors.slice(0, 8) : []
      })
    }
  }
}
