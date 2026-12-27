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

export interface TechSection {
  name: string
  about: string
  icon: string
  lines: Knowledge['line'][]
}

export const sections: TechSection[] = [
  { name: 'Земля и хлеб', about: 'Как вырастить урожай, прокормить стада и сохранить запасы.', icon: 'farm', lines: ['farm'] },
  { name: 'Руда и ремесло', about: 'Как добыть руду, выковать инструмент и привести станок в движение.', icon: 'gear', lines: ['gear', 'steam', 'mining', 'metal', 'craft'] },
  { name: 'Война', about: 'Как укрепить город, взять крепость и освоить пороховое оружие.', icon: 'cannon', lines: ['siege', 'powder'] },
  { name: 'Наука и лечение', about: 'Как лечить людей, готовить составы и передавать знания.', icon: 'med', lines: ['med', 'alch', 'print'] },
  { name: 'Магия', about: 'Какими чарами владеют люди и как маги защищают города.', icon: 'magic', lines: ['magic'] },
  { name: 'Торговля и власть', about: 'Как вести дела, управлять страной и ходить за море.', icon: 'money', lines: ['money', 'state', 'sea'] }
]
export const sectionOf = (line: Knowledge['line']) => sections.find(s => s.lines.includes(line))!
export const lineName = (line: Knowledge['line']) => lines.find(l => l.key === line)!.name
export const tierName = (tier: number) => ['Истоки', 'Первые навыки', 'Ремесло', 'Мастерство', 'Искусство', 'Высшая школа',
  'Опыты', 'Новые методы', 'Большие открытия', 'Вершины'][tier] ?? `Ступень ${tier}`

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
  const local = (...ids: string[]) => ids.map(id => knownTo(tree[id]) ? tree[id]?.how : undefined)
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
export const learned = (a?: Attainment) => a?.s === 'знают' || a?.s === 'тайна'
export const knownTo = (a?: Attainment) => !!a && a.s !== 'не знают'

// Сравнение добавляет только известное соседу. Его следующие шаги остаются скрыты.
type Growth = { tree: CountryTree; buds: Set<string>; nodes: Knowledge[] }
export function visibleKnowledge(nodes: Knowledge[], mine: Growth, other?: Growth): Knowledge[] {
  const seen = (n: Knowledge) => knownTo(mine.tree[n.id]) || mine.buds.has(n.id) || knownTo(other?.tree[n.id])
  return [...nodes.filter(seen), ...new Set([...mine.nodes, ...(other?.nodes ?? [])].filter(seen))]
}

export const shortBenefit = (n: Knowledge) => {
  if (n.name === 'Простое устройство самострелов') return 'Мастера могут сделать рабочий самострел'
  if (n.name === 'Деревянная игрушка вместо самострелов') return 'Модель показывает, как работает механизм'
  if (n.id === 'farm-heavy') return 'Пашут тяжёлые земли, урожай растёт'
  if (n.id === 'farm-3field') return 'Урожай на треть больше'
  return n.gives[0] || 'Польза не указана'
}

export const crossbowQuery = (q: string) => /^(самострел|арбалет)(ы|а|ов)?$/.test(q)
const aliases = [
  ['самострел', 'арбалет'], ['пушк', 'пушек', 'артиллери', 'бомбард'],
  ['мельниц', 'мельнич', 'ветряк', 'водяное колесо'], ['лекар', 'врач', 'лечебниц', 'знахар', 'травник'],
  ['корабл', 'корабель', 'судно', 'верф', 'галер', 'лодк', 'парус'], ['колесный плуг', 'тяжелый плуг']
]

/** Меньше — точнее. Игрушка не отвечает на вопрос, умеют ли делать самострел. */
export function searchRank(n: Knowledge, query: string, a?: Attainment, b?: Attainment): number {
  const title = normalize(n.name)
  const group = aliases.find(words => words.some(word => query.startsWith(word) && (!query.includes(' ') || word === query)))
  if (title === query) return 0
  if (crossbowQuery(query) && title.startsWith('простое устройство самострелов')) return 1
  if (crossbowQuery(query) && title.includes('игрушка вместо самострелов')) return 5
  if (title.includes(query)) return 2
  if (group?.some(word => title.includes(word))) return 3
  return matches(n, query, a, b) ? 4 : Infinity
}

export function matches(n: Knowledge, query: string, a?: Attainment, b?: Attainment): boolean {
  const local = (info?: Attainment) => knownTo(info) ? [info?.who, info?.how] : []
  return !query || normalize([n.name, n.what, n.blocks, ...n.gives, ...local(a), ...local(b)].join(' ')).includes(query)
}
