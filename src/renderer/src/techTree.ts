import { TECH_LINES, type TechLine } from './tech'

export interface Knowledge {
  id: string
  line: TechLine | 'craft' | 'state'
  kind: 'tech' | 'magic' | 'institution' | 'resource'
  tier: number
  name: string
  what: string
  gives: string[]
  needs: { id: string; why: string }[]
  blocks?: string
  year?: number
  where?: string
  only?: string[]
  /** изобретение по ходу игры: к какому знанию привито */
  graft?: string
  /** польза изобретения в числах (invent.ts) */
  boon?: import('./invent').Boon
}

export const lines = [...TECH_LINES, { key: 'craft', name: 'Ремёсла' }, { key: 'state', name: 'Учреждения' }]
export const kinds = { tech: 'Знание', institution: 'Учреждение', resource: 'Ресурс', magic: 'Магия' }

// Одна и та же гравировка на камне в сцене и в легенде (16 × 16).
export const marks = {
  'знают': ['#ffcf76', 'M3 8l3 3 7-7'],
  'осваивают': ['#59e2bc', 'M3 12l5-5 5 5M3 7l5-5 5 5'],
  'слышали': ['#93bffd', 'M4 5a4 3 0 1 1 6 3q-2 1-2 2M8 13v.3'],
  'не знают': ['#82909e', 'M4 8h8'],
  'запрет': ['#ff805f', 'M6 6L9 3a3 3 0 0 1 4 4l-2 2M10 10l-3 3a3 3 0 0 1-4-4l2-2M6 10l4-4'],
  'тайна': ['#dc9dff', 'M3 7h10v7H3zM5 7V5a3 3 0 0 1 6 0v2M8 10v1'],
  'утрачено': ['#e5b29f', 'M10 1L5 7l5 2-5 6'],
  'отвергли': ['#f188aa', 'M4 4l8 8M12 4l-8 8']
}
export type Status = keyof typeof marks
export type Attainment = { s: Status; how?: string; who?: string; since?: number; until?: number }
export type CountryTree = Partial<Record<string, Attainment>>
export const owns = (a?: Attainment) => a && ['знают', 'тайна', 'осваивают'].includes(a.s)

export function describe(tree: CountryTree): string {
  const knows = (id: string) => tree[id]?.s === 'знают'
  // Местные свидетельства важнее общего уровня (например, после утраты пашни).
  const local = (...ids: string[]) => ids.map(id => tree[id]?.how)
    .find(text => text && !text.startsWith('Держится на чужом'))
  const field = knows('farm-heavy') ? 'Пашут колёсным плугом' : knows('farm-plow') ? 'Пашут деревянным плугом'
    : knows('farm-hoe') ? 'Землю рыхлят мотыгой' : knows('farm-slash') ? 'Сеют в золу на вырубках' : ''
  const care = knows('med-hospital') ? 'Больных принимают в лечебницах' : knows('med-barber') ? 'Лечат цирюльники и аптекари'
    : knows('med-herbs') ? 'Лечат травники' : knows('med-healers') ? 'К больным зовут знахарей' : ''
  const metal = knows('metal-rune') ? 'Кузнецы кладут руны на горячий металл' : knows('metal-cast') ? 'Из бронзы льют колокола'
    : knows('metal-works') ? 'Молоты в кузнях приводит в ход вода' : knows('metal-forge') ? 'Железо плавят в домницах'
    : knows('metal-bronze') ? 'Мастера работают с бронзой и кричным железом' : ''
  return [
    local('farm-3field', 'farm-hoe', 'farm-plow') || (field && field + (knows('farm-3field') ? ', чередуют озимые, яровые и пар' : '')),
    local('med-hospital', 'med-herbs', 'med-healers') || (care && care + (knows('med-mage') ? ', редкие лекари-маги сращивают кости' : '')),
    local('metal-rune', 'metal-cast', 'metal-works', 'metal-forge') || metal
  ].filter(Boolean).map(s => /[.!?…]$/.test(s) ? s : s + '.').join(' ')
}

export const normalize = (s: string) => s.toLowerCase().replaceAll('ё', 'е').trim()
export function matches(n: Knowledge, query: string, a?: Attainment, b?: Attainment): boolean {
  return !query || normalize([n.name, n.what, n.blocks, ...n.gives, a?.who, a?.how, b?.who, b?.how].join(' ')).includes(query)
}
