import { STYLES, type Style } from '../city3d'

export type ArchEra = 'medieval' | 'renaissance' | 'nordic' | 'alpine' | 'maritime' | 'elven' | 'dwarven' | 'gnomish' | 'gothic' | 'eastern'
export type RoofShape = 'gable' | 'hip' | 'mansard' | 'stepped' | 'flat' | 'dome' | 'spire'

export interface ArchProfile {
  id: string
  era: ArchEra
  wealth: 'poor' | 'modest' | 'prosperous' | 'rich'
  baseStyle: Style
  roofWeights: { shape: RoofShape; weight: number }[]
  floorBonus: number
  dormerChance: number
  balconyChance: number
  chimneyChance: number
  turretChance: number
}

export interface CityOverrides {
  styleId?: string
  floorScale?: number
  detailDensity?: number
}

const ERA_BY_STYLE: Record<string, ArchEra> = {
  norse: 'nordic', viking: 'nordic', exile: 'nordic',
  dwarf: 'dwarven', deep: 'dwarven',
  gnome: 'gnomish',
  elf: 'elven', silva: 'elven',
  alpine: 'alpine', kranz: 'alpine',
  cray: 'maritime', pavil: 'maritime',
  south: 'renaissance', kaya: 'renaissance', lrsv: 'renaissance', lyria: 'renaissance',
  styria: 'gothic', bezd: 'gothic', bolet: 'gothic', ntow: 'gothic',
  kagia: 'eastern', kogal: 'eastern', tavar: 'eastern'
}

const ROOF_MIX: Record<ArchEra, { shape: RoofShape; weight: number }[]> = {
  medieval: [{ shape: 'gable', weight: 0.58 }, { shape: 'hip', weight: 0.24 }, { shape: 'mansard', weight: 0.12 }, { shape: 'stepped', weight: 0.06 }],
  renaissance: [{ shape: 'hip', weight: 0.48 }, { shape: 'gable', weight: 0.28 }, { shape: 'mansard', weight: 0.14 }, { shape: 'flat', weight: 0.10 }],
  nordic: [{ shape: 'gable', weight: 0.78 }, { shape: 'hip', weight: 0.22 }],
  alpine: [{ shape: 'gable', weight: 0.65 }, { shape: 'hip', weight: 0.25 }, { shape: 'mansard', weight: 0.10 }],
  maritime: [{ shape: 'gable', weight: 0.45 }, { shape: 'hip', weight: 0.35 }, { shape: 'mansard', weight: 0.20 }],
  elven: [{ shape: 'spire', weight: 0.42 }, { shape: 'hip', weight: 0.36 }, { shape: 'gable', weight: 0.22 }],
  dwarven: [{ shape: 'flat', weight: 0.46 }, { shape: 'gable', weight: 0.34 }, { shape: 'stepped', weight: 0.20 }],
  gnomish: [{ shape: 'mansard', weight: 0.42 }, { shape: 'spire', weight: 0.30 }, { shape: 'gable', weight: 0.28 }],
  gothic: [{ shape: 'gable', weight: 0.52 }, { shape: 'stepped', weight: 0.26 }, { shape: 'spire', weight: 0.22 }],
  eastern: [{ shape: 'hip', weight: 0.44 }, { shape: 'dome', weight: 0.26 }, { shape: 'flat', weight: 0.30 }]
}

/**
 * D. Architectural Style System: подбирает профиль города по стилю, культуре и размеру (или ручному переопределению).
 */
export function resolveArchProfile(styleKey: string, buildingCount: number, overrides?: CityOverrides): ArchProfile {
  const id = overrides?.styleId && STYLES[overrides.styleId] ? overrides.styleId : (STYLES[styleKey] ? styleKey : 'empire')
  const baseStyle = STYLES[id] ?? STYLES.empire
  const era: ArchEra = ERA_BY_STYLE[id] ?? 'medieval'
  const wealth: ArchProfile['wealth'] =
    buildingCount >= 700 ? 'rich'
    : buildingCount >= 260 ? 'prosperous'
    : buildingCount >= 80 ? 'modest'
    : 'poor'

  const density = overrides?.detailDensity ?? 1
  return {
    id,
    era,
    wealth,
    baseStyle,
    roofWeights: ROOF_MIX[era],
    floorBonus: (wealth === 'rich' ? 0.5 : wealth === 'prosperous' ? 0.25 : 0) * (overrides?.floorScale ?? 1),
    dormerChance: Math.min(0.85, (wealth === 'rich' ? 0.5 : 0.32) * density),
    balconyChance: Math.min(0.85, (era === 'renaissance' ? 0.55 : 0.32) * density),
    chimneyChance: Math.min(0.95, 0.55 * density),
    turretChance: Math.min(0.65, (era === 'elven' || era === 'gnomish' ? 0.42 : 0.16) * density)
  }
}

export function pickRoofShape(profile: ArchProfile, u: number, isSpecial: boolean): RoofShape {
  if (isSpecial && (profile.era === 'elven' || profile.era === 'gothic')) return 'spire'
  let acc = 0
  for (const w of profile.roofWeights) {
    acc += w.weight
    if (u <= acc) return w.shape
  }
  return profile.roofWeights[0]?.shape ?? 'gable'
}
