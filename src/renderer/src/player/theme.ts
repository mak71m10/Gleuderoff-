import { resolve } from '../temporal'
import type { WorldData, WorldDate, WorldState } from '../types'
import { clothOf } from './signs'

// В приложении игрока нет дерева чужих областей. Берём родину из реестра,
// чтобы захват провинции, смена имени или перенос столицы не меняли традицию.
const realms = {
  'be9b309a-e': ['imperial', 'Лора'], // Империя
  'db02c283-8': ['imperial', 'Лора'], // Графство Мангениум
  'd79a323f-c': ['imperial', 'Лора'], // Корона Аргус
  '0766b6e5-3': ['north', 'Лора'], // Креит
  '13462382-7': ['forest', 'Лора'], // Княжества Гарефорда
  '87100ca0-7': ['arcane', 'Лора'], // Уунааш
  '5db3c080-6': ['arcane', 'Лора'], // Олекохт
  '37cf64d9-8': ['north', 'Лора'], // Объединённые Берега Гренинсворда
  '59092cbe-9': ['forge', 'Лора'], // Фарвольская лига
  '3d5277e1-a': ['imperial', 'Лора'], // Графство Штирия
  'abbe0b39-7': ['imperial', 'Лора'], // Протекторат Лирия
  '4c6aa5e9-5': ['imperial', 'Лора'], // Княжество Харнмарк
  '2b0b8e46-5': ['tide', 'Лора'], // Крайдонианская Лига
  'a478eee7-6': ['republic', 'Лора'], // Республика Чеафарал
  '62f11ff7-3': ['forge', 'Лора'], // Высокогорное Княжество
  '941e230e-0': ['river', 'Лора'], // Кулагон
  'ab3ffb0e-3': ['river', 'Лора'], // Королевство Редания
  '66f5bac5-7': ['arcane', 'Лора'], // Павильон Грёз
  'fbb47726-c': ['imperial', 'Лора'], // Империя Кагия
  '279ce006-5': ['forest', 'Лора'], // Королевство Темерия
  '506562d8-4': ['imperial', 'Лора'], // Рейх
  'f094039b-4': ['elven', 'Лора'], // Таварвайт
  'dbcdc36d-e': ['east', 'Лора'], // Фейноко
  '3e8b9ab5-a': ['tide', 'Лора'], // Семья Каяя
  'cdc2dae8-a': ['forest', 'Лора'], // Династия Креццака
  'f499d904-1': ['elven', 'Лора'], // Магнолия
  '9c957122-c': ['steppe', 'Лора'], // Когалым
  'e6c7f9a6-1': ['forest', 'Лора'], // Королевство Болетария
  'fb02d39d-8': ['sanctuary', 'Лора'], // Обливиум Каэлорум
  '777bbad8-0': ['sanctuary', 'Лора'], // Архиепархия Луправена
  'e441bcd4-9': ['sanctuary', 'Лора'], // Архиепархия Ошоморида
  '788ab1d7-c': ['sanctuary', 'Лора'], // Архиепископия Окрупия
  'cd845745-1': ['sanctuary', 'Лора'], // Архиепархия Бувезеона
  'f9eb44a4-8': ['sanctuary', 'Лора'], // Ла Роше
  '8a37f90f-0': ['republic', 'Лора'], // Республика
  '55b59de9-b': ['republic', 'Лора'], // Кальтранская Республика
  '655f70b8-8': ['republic', 'Лора'], // Тоскана
  '3fbe8f15-b': ['republic', 'Лора'], // Вуфинская Республика
  'acdf292d-2': ['republic', 'Лора'], // Республика Шеша
  'bac2d79b-2': ['elven', 'Восходные острова'], // Сильвленд
  'e84e587f-b': ['imperial', 'Эльза'], // Алые Королевства
  '808ad8a8-a': ['imperial', 'Эльза'], // Империя Йота
  '8b65576c-5': ['clan', 'Эльза'], // Орда
  '881ee8eb-3': ['clan', 'Эльза'], // Клан Арк'ран
  'c65b1039-5': ['clan', 'Эльза'], // Атьмук
  '114cbdfb-d': ['night', 'Эльза'], // Княжества Гротта
  'c5f4eef5-9': ['clan', 'Эльза'], // Клан Марф-Одр
  '4ae55d4e-6': ['clan', 'Эльза'], // Хай-рок
  'c2f938d5-b': ['clan', 'Эльза'], // Рогтер-зок
  '1558fb58-1': ['clan', 'Эльза'], // Крел-уру
  '4fed0a17-7': ['clan', 'Эльза'], // Дрофтарруг
  '3e635045-6': ['imperial', 'Эльза'], // Рифлердер
  '8daf8330-c': ['clan', 'Эльза'], // Азами Звездный Клюв
  '5d173b05-7': ['imperial', 'Эльза'], // Незерия
  'e7f9aef4-4': ['clan', 'Эльза'], // Кернуразог
  '8b8af4db-2': ['imperial', 'Лора'], // Имперские Изгнанники
  '2d41e19a-f': ['sanctuary', 'Святой архипелаг'], // Святая церковь
  '4f63c70b-b': ['north', 'Закатные острова'], // Западная Яна
  '63236c63-9': ['north', 'Закатные острова'], // Восточная Яна
  '60dde72a-6': ['imperial', 'Лиза'], // Королевство Норонадо
  'bdcc8b68-d': ['forge', 'Лиза'], // Дресфент
  '58816f59-4': ['republic', 'Лиза'], // Симионы
  'e5ac7d9c-b': ['river', 'Лиза'], // Гидра
  'ddf4aa6a-b': ['river', 'Лиза'], // Хамелига
  '71ef8bad-1': ['imperial', 'Лиза'], // Ноксворд
  '1267a158-7': ['sanctuary', 'Лиза'], // Горы Века
  '57ee9bc7-b': ['east', 'Лиза'], // Дзань Цинь
  '0745991d-c': ['golden', 'Лиза'], // Союз Северных Златайских Полисов
  '33e1ccb0-2': ['golden', 'Лиза'], // Златайское Княжество
  '52c1c684-a': ['golden', 'Лиза'], // Лангинат
  '367c0cfb-e': ['golden', 'Лиза'], // Златайская Гетманщина
  '4df939a3-7': ['golden', 'Лиза'], // Дэодэсия
  '654dafce-d': ['golden', 'Лиза'], // Содружество Златайских Общин
  'eb52591d-5': ['golden', 'Лиза'], // Орден Порядка
  '91b342d4-5': ['forest', 'Лиза'], // Углук
  'fe23f15c-c': ['oasis', 'Лиза'], // Кросчжас
  '6692268c-f': ['oasis', 'Лиза'], // Анастар
  'a2fe6381-f': ['oasis', 'Лиза'], // Офир
  '86899229-7': ['oasis', 'Лиза'], // Эль-Амур
  'e008ed73-2': ['oasis', 'Лиза'], // Джака
  '6fcd3c36-8': ['forge', 'Лиза'], // Кростфорд
  'ce0ce4fc-c': ['river', 'Закатные острова'], // Лагоса
  '42e6717e-b': ['east', 'Закатные острова'], // Одзукава
  '3573fac9-c': ['east', 'Закатные острова'], // Ятаган
  '8adb33a2-4': ['arcane', 'Лиза'], // Южная Башня
  '2432c539-b': ['arcane', 'Лора'], // Северная Башня
  'fcd356cc-2': ['elven', 'Восходные острова'], // Эльфборн
  'e9599cde-c': ['elven', 'Восходные острова'], // О'Ндар Хаэль
  'f25eda41-2': ['arcane', 'Восходные острова'], // Великая Восточная Башня
  'f54a874e-8': ['night', 'Земли Тьмы'], // Церковь Тьмы
  'c25677b9-d': ['steppe', 'Земли Тьмы'], // Пустошь Наллы
  'ee67f022-e': ['tide', 'Святой архипелаг'], // Пираты
  '05734278-d': ['north', 'Лора'], // Земли Севера
  '99610404-6': ['night', 'Лора'], // Братство Бездны
} as const

// Целые союзы стоят на карте одного цвета: республики синие, златайцы жёлтые, церкви белые.
// Карта остаётся прежней, а в своём приложении у каждой страны своя краска.
const paints: Record<string, string> = {
  '55b59de9-b': '#1f8fc4', '655f70b8-8': '#6a3fd0', '3fbe8f15-b': '#1fa8a0', 'acdf292d-2': '#6f86ad',
  '33e1ccb0-2': '#d63a4f', '52c1c684-a': '#e8792b', '367c0cfb-e': '#7fb0a0', '4df939a3-7': '#5fbf4a',
  '654dafce-d': '#c79be0', 'eb52591d-5': '#efe0b0',
  'fb02d39d-8': '#8f8fb8', '777bbad8-0': '#8fd0dc', 'e441bcd4-9': '#5f78d8', '788ab1d7-c': '#d98a4a',
  'cd845745-1': '#e8503a', 'f9eb44a4-8': '#9ccf6a', '2d41e19a-f': '#ffe08a',
  'd79a323f-c': '#c9773a', 'abbe0b39-7': '#b23a78', '4c6aa5e9-5': '#a8624f', '3d5277e1-a': '#8d1030'
}

export type Family = (typeof realms)[keyof typeof realms][0]
type RGB = [number, number, number]

function rgb(hex: string | undefined, fallback: RGB): RGB {
  if (!hex || !/^#[\da-f]{6}$/i.test(hex)) return fallback
  const n = parseInt(hex.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB
}

function palette(color: string, field: string | undefined, metal: string | undefined) {
  const ink: RGB = [10, 12, 18]
  const white: RGB = [255, 251, 241]
  const base = rgb(color, [75, 96, 123])
  // На карте бывают целые союзы одного цвета и чисто белые/чёрные страны.
  // Подмешиваем поле щита и нормируем яркость до смешивания с фоном и бумагой.
  const neutral = Math.max(...base) - Math.min(...base) < 20
  const dye = mix(base, rgb(field, base), neutral ? 0.82 : 0.32)
  const peak = Math.max(...dye, 1)
  const pigment = dye.map(v => Math.round(224 * v / peak)) as RGB
  const paint = (a: RGB, b: RGB, t: number) => '#' + mix(a, b, t).map(v => v.toString(16).padStart(2, '0')).join('')
  const shade = (t: number) => paint(ink, pigment, t)
  const foil = mix(rgb(metal, [212, 169, 91]), pigment, 0.24)
  // На синем полотне можно сохранить больше насыщенности, чем на жёлтом.
  const [r, g, b] = pigment
  const strength = Math.min(0.78, 89 / Math.sqrt(0.2126 * r * r + 0.7152 * g * g + 0.0722 * b * b))
  return {
    '--bg': shade(0.035), '--bg-2': shade(0.065),
    '--panel': shade(0.095), '--panel-2': shade(0.13), '--panel-3': shade(0.17),
    '--line': paint(mix(ink, pigment, 0.15), white, 0.12),
    '--line-2': paint(mix(ink, pigment, 0.19), white, 0.23),
    '--text': paint(pigment, white, 0.96), '--text-2': paint(pigment, white, 0.86),
    '--muted': paint(pigment, [226, 228, 235], 0.84),
    '--gold': paint(foil, white, 0.72), '--gold-2': paint(foil, white, 0.84),
    '--gold-dim': paint(foil, white, 0.64),
    '--realm-edge': paint(pigment, foil, 0.49), '--realm-light': paint(pigment, white, 0.78),
    '--realm-deep': shade(0.22), '--realm-dye': shade(strength),
    '--realm-active': paint(mix(pigment, foil, 0.22), white, 0.61)
  }
}

// Рисунок насечек на разделителе. Стабилен между входами, не зависит от имени правителя.
function ornament(identity: string) {
  let n = 0
  for (const c of identity) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0
  return Array.from({ length: 5 }, (_, i) => (n >> (3 * i)) & 7)
}

export function themeOf(world: WorldData, stateId: string | null, date: WorldDate) {
  const state = stateId && world.states.find(s => s.id === stateId)
  return state ? themeFor(world, state, date) : null
}

/** облик страны или фракции внутри неё (home: страна, чью картину и узор фракция берёт за основу) */
export function themeFor(world: WorldData, state: WorldState, date: WorldDate, home = state.id) {
  const f = resolve(state, date)
  const ruler = f.rulerId && world.entries.find(e => e.id === f.rulerId)
  const person = ruler ? resolve(ruler, date) : null
  const h = f.heraldry
  const [family, region] = realms[home as keyof typeof realms] ?? ['imperial', '']
  const turn = ornament([state.id, region, f.culture, f.government, f.religion, h?.layout, h?.emblem].join('|'))
  const vars = palette(paints[state.id] ?? f.color, paints[state.id] ? undefined : h?.colors[0], h?.emblemColor)
  return {
    id: state.id, art: home, family, region, name: f.fullName || f.name, motto: f.motto,
    title: f.rulerTitle, ruler: person?.name || f.ruler, portrait: person?.image,
    heraldry: h, color: f.color,
    ornament: turn,
    vars: { ...vars, ...clothOf(state.id, turn, vars['--realm-light']) }
  }
}

export type RealmTheme = ReturnType<typeof themeFor>

// Удаляем только собственные значения, восстанавливая прежние inline-настройки.
let reset: (() => void) | undefined
export function applyTheme(theme: RealmTheme | null): void {
  reset?.()
  reset = undefined
  if (!theme) return
  const root = document.documentElement
  const previous = Object.keys(theme.vars).map(k => [k, root.style.getPropertyValue(k)])
  root.dataset.realm = theme.id
  root.dataset.family = theme.family
  for (const [k, v] of Object.entries(theme.vars)) root.style.setProperty(k, v)
  reset = () => {
    delete root.dataset.realm
    delete root.dataset.family
    for (const [k, v] of previous) {
      if (v) root.style.setProperty(k, v)
      else root.style.removeProperty(k)
    }
  }
}
