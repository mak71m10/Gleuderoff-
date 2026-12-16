import styles from '../../../../docs/города/стили-стран.json'
import type { Look as BaseLook } from '../city3dPeople'

const palettes = new Map(Object.values(styles).map(s => [s.страна, [...s.стены.цвета, ...s.крыша.цвета].filter(c => /^#[0-9a-f]{6}$/i.test(c))]))
type Cut = 'north' | 'coast' | 'south' | 'east' | 'clan'
type Calling = 'монах' | 'фонарщик' | 'крестьянин' | 'крестьянка' | 'ремесленник' | 'ремесленница' | 'моряк' | 'морячка' | 'знать' | 'стражник' | 'торговец' | 'ребёнок' | 'священник' | 'жрица'
export interface Look extends BaseLook {
  cut: Cut
  calling: Calling
  trim: string
  sash: string
  high: boolean
}

export function wardrobe(state: string, style: string): (person: BaseLook) => Look {
  const cut: Cut = /Яна$/.test(state) ? 'coast'
    : /Дзань Цинь|Одзукава/.test(state) || ['dzan', 'odzukava'].includes(style) ? 'east'
    : /Джака|Эль-Амур|Офир/.test(state) || ['jaka', 'south', 'desert', 'ofir'].includes(style) ? 'south'
    : style.startsWith('orc-camp-') || ['orda', 'orcish'].includes(style) ? 'clan' : 'north'
  const palette = palettes.get(state)
  // Цвета облачений по обряду страны. Для разноверных городов оставляем местную гамму.
  const vestments = /Джака|Дом Тьмы|Церковь Тьмы|Олекохт|Магнолия|Ндар Хаэль|Пустошь Наллы|Пираты|Шейхство|Ханство Кара-Тепе|Ханство Джалаир|Королевство пустынь|Последователи Пустынного Пророка|Алые шейхи/.test(state) ? ['#31243e', '#cab9dc']
    : state === 'Братство Бездны' ? ['#321f24', '#b95a44']
    : state === 'Орда' ? ['#eee3c5', '#ce9837']
    : cut === 'clan' || /Креит|Земли Севера/.test(state) ? ['#573d30', '#e3ca9b']
    : state === 'Фарвольская лига' ? ['#463936', '#dc8953']
    : /Империя|Гарефорд|Дзань Цинь|Эльфборн|Святая церковь|Архиеп|Ноксворд|Горы Века|Лирия|Аргус|Редания|Темерия|Лагоса|Ятаган|Одзукава|Королевство Норонадо|Уунааш|Гренинсворд|Штирия|Харнмарк|Крайдонианская|Высокогорное|Кулагон|Павильон Грёз|Таварвайт|Семья Каяя|Креццака|Когалым|Болетария|Обливиум|Ла Роше|Республика|Тоскана|Сильвленд|Имперские Изгнанники/.test(state) ? ['#eee3c5', '#ce9837']
    : null
  return base => {
    const { role, seed, race } = base
    const f = role === 'woman', adult = f || role === 'man'
    const roll = seed % 100
    const high = adult && race.id === 'skugga' && roll < 7
    const calling: Calling = role === 'guard' ? 'стражник' : role === 'vendor' ? 'торговец' : role === 'child' ? 'ребёнок'
      : high || (roll < 7 && race.id !== 'skugga') ? 'знать'
      : roll < 13 && state !== 'Фейноко' && state !== 'Республика Чеафарал' ? f ? 'жрица' : roll < 10 ? 'монах' : 'священник'
      : cut === 'coast' && roll < 79 ? f ? 'морячка' : 'моряк'
      : roll < 43 ? f ? 'ремесленница' : 'ремесленник'
      : f ? 'крестьянка' : 'крестьянин'
    const regional = cut === 'coast' ? ['#214262', '#436886', '#c4b998'] : cut === 'south' ? ['#b95638', '#257678', '#ecd6a5']
      : cut === 'east' ? ['#304e59', '#8b3130', '#526851'] : [base.cloth]
    const colors = palette?.length ? palette : regional
    const local = colors[(seed >>> 9) % colors.length]
    const priest = calling === 'монах' || calling === 'священник' || calling === 'жрица'
    const rich = calling === 'знать' || role === 'vendor'
    const cloth = calling === 'монах' ? vestments?.[0] ?? '#735038' : priest ? vestments?.[0] ?? local
      : role === 'guard' || seed % 4 === 1 ? local : regional[(seed >>> 6) % regional.length]
    const trim = priest ? vestments?.[1] ?? '#dfc595' : rich || role === 'guard' ? '#e5b859' : cut === 'coast' ? '#eee5c8' : '#cdb693'
    const sash = cut === 'coast' ? '#973c30' : local === cloth ? colors[(1 + (seed >>> 9)) % colors.length] : local
    const long = priest || (adult && (cut === 'east' || cut === 'south'))
    return { ...base, cut, calling, high, trim, sash, cloth, skirt: long ? cloth : base.skirt }
  }
}
