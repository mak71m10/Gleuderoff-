import { STYLES, type Style } from '../city3d'

export type ArchEra = 'medieval' | 'renaissance' | 'nordic' | 'alpine' | 'maritime' | 'elven' | 'dwarven' | 'gnomish' | 'gothic' | 'eastern'

export interface ArchProfile {
  id: string
  era: ArchEra
  wealth: 'poor' | 'modest' | 'prosperous' | 'rich'
  baseStyle: Style
}

export interface CityOverrides {
  styleId?: string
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

  return { id, era, wealth, baseStyle }
}
