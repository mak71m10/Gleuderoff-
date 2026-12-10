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
  dwarf: 'dwarven', deep: 'dwarven', grotta: 'elven', 'grotta-surface': 'elven', ofir: 'maritime',
  gnome: 'gnomish',
  elf: 'elven', silva: 'elven', ondr: 'elven',
  alpine: 'alpine', kranz: 'alpine',
  cray: 'maritime', pavil: 'maritime', pirt: 'maritime', vuf: 'maritime',
  south: 'renaissance', kaya: 'renaissance', lrsv: 'renaissance', lyria: 'renaissance', she: 'renaissance', tos: 'renaissance', noronado: 'renaissance',
  styria: 'gothic', bezd: 'gothic', bolet: 'gothic', ntow: 'gothic', okr: 'gothic', buv: 'gothic', lup: 'gothic', osh: 'gothic',
  kagia: 'eastern', kogal: 'eastern', tavar: 'eastern', etow: 'eastern', dctm: 'eastern', nall: 'eastern',
  jaka: 'eastern', yatagan: 'eastern', noks: 'renaissance', orda: 'eastern', odzukava: 'eastern', veka: 'alpine', dzan: 'eastern'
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
