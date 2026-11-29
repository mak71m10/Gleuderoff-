// Пустошь Наллы — 67 земель, стиль 'nall': пески, руины, тёмный мрамор, колодцы в центре, кожаные шатры.
export const STATE = 'Пустошь Наллы'
export const STYLE = 'nall'

const hashStr = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)

const pickN = (list, n, seed) => {
  const a = [...list]
  let h = seed >>> 0
  for (let i = a.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0
    const j = h % (i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, n)
}

const PN_ROOF = ['#9e865c', '#88724c', '#b49a6c', '#746042', '#4a444c']

const PN_CITY_DRY = [
  'Колодезный двор', 'Битые арки', 'Тёмный мрамор', 'Шатры клана',
  'Старый канал', 'Песчаные стены', 'Караванный след', 'Сухой базар',
  'Глиняный край', 'Разбитый портик', 'Пыльная слобода', 'Меховой ряд'
]
const PN_VILLAGE_DRY = [
  'Колодезная яма', 'Шатры у стены', 'Мраморные лачуги', 'Сухой канал',
  'Песчаный двор', 'Старые обломки', 'Глиняный угол', 'Караванная тропа'
]
const PN_WET = ['~Солёный берег', '~Свайные хижины', '~Тёмные лодки', '~Соляная отмель']

const PN_SPECS = {
  ghashor: {
    citadelName: 'Разбитая крепость Шакалов',
    districts: [
      'Штурмовой пролом', 'Двор Шакалов', 'Руины Великого храма', 'Мраморные каменоломни',
      'Караванный посад', 'Глиняные лачуги', 'Сухая балка', 'Шатры ватаги', 'Восточная тропа'
    ],
    grow: (g) => ({
      ...g,
      type: 'castle',
      houses: 155,
      outside: 0.28,
      roads: 3,
      stretch: 1.5,
      citadelAngle: Math.PI,
      templeAngle: -1.95,
      fields: 2
    }),
    landmarks: [
      [
        'Разбитая крепость Шакалов',
        'castle',
        'citadel',
        'Разбитая крепость Шакалов с проломами в стенах и колодцем в сорок локтей. Со стены свисает верёвка, по которой ватага Кхарза вошла внутрь.'
      ],
      [
        'Руины Великого храма Наллы',
        'temple',
        'temple',
        'Огромные руины Великого храма Наллы из тёмного мрамора: разрушенный ступенчатый стилобат, поваленные и расколотые колонны, обломки.'
      ]
    ]
  },
  pepila: {
    districts: [
      'Три колодца', 'Засыпанные арки', 'Двор Ибн-Сафар', 'Сухой канал',
      'Мёртвые ряды', 'Тёмный мрамор', 'Шатры судей', 'Песчаный посад',
      'Глиняный край', 'Старые ворота'
    ],
    grow: (g) => ({
      ...g,
      type: 'road',
      houses: 420,
      outside: 0.34,
      roads: 3,
      stretch: 1.6,
      templeAngle: 2.65,
      plazaAngle: 0.16,
      fields: 2
    }),
    landmarks: [
      [
        'Три каменных колодца',
        'landmark',
        'plaza',
        'Три каменных колодца посреди мёртвого города Пепилы: один живой и два сухих в Сухой год.'
      ],
      [
        'Пустые арки Пепилы',
        'temple',
        'temple',
        'Засыпанные песком пустые арки руин прежнего Королевства пустынь.'
      ]
    ]
  },
  ghashaor: {
    districts: [
      'Купол Джакасты', 'Лагерь шейхов', 'Ковровый двор', 'Дозорная стоянка',
      'Мраморный ряд', 'Глиняные дворы', 'Сухое русло', 'Караванный посад',
      'Шатры племён', 'Пыльная слобода'
    ],
    grow: (g) => ({
      ...g,
      type: 'road',
      houses: 380,
      outside: 0.34,
      roads: 3,
      stretch: 1.55,
      plazaAngle: 0.16,
      fields: 2
    }),
    landmarks: [
      [
        'Купольная цистерна Джакасты',
        'landmark',
        'plaza',
        'Большая крытая купольная цистерна времён Джакасты, дающая воду лагерю шейхов.'
      ],
      [
        'Лагерь шейхов',
        'assembly',
        'edge',
        'Шатры и цветные ковры шейхов вокруг цистерны, где старая Зейнаб поёт о царе на горящем соборе.'
      ]
    ]
  },
  voiel: {
    districts: [
      'Ковровый базар', 'Караванный колодец', 'Угольный столб', 'Верблюжий двор',
      'Шатры купцов', 'Тёмный мрамор', 'Тракт на Пепилу', 'Песчаные лачуги'
    ],
    grow: (g) => ({
      ...g,
      type: 'road',
      houses: Math.max(95, g.houses ?? 96),
      outside: 0,
      walls: 0,
      roads: 3,
      stretch: 1.55,
      fields: 0
    }),
    landmarks: [
      [
        'Караванный колодец',
        'landmark',
        'plaza',
        'Караванный колодец, базар на коврах и столб, где цену ведра пишут углём и перечёркивают к полудню.'
      ]
    ]
  },
  cheroel: {
    rocky: true,
    districts: [
      'Мраморный уступ', 'Каменоломня', 'Двор волокуш', 'Подземная цистерна',
      'Штабеля блоков', 'Посёлок мраморщиков', 'Сухой спуск', 'Верблюжья стоянка'
    ],
    grow: (g) => ({
      ...g,
      type: 'cross',
      houses: g.houses ?? 147,
      outside: 0,
      walls: 0,
      stretch: 1.5,
      fields: 0
    }),
    landmarks: [
      [
        'Подземная цистерна Чероеля',
        'landmark',
        'plaza',
        'Подземная цистерна под старой каменоломней, куда Сарра ведёт чужаков к воде.'
      ],
      [
        'Каменоломня мраморщиков',
        'landmark',
        'edge',
        'Каменоломня на уступе: вырубленный тёмный мрамор, штабеля блоков и деревянные вороты.'
      ]
    ]
  },
  tenian: {
    districts: [
      '~Свайная гавань', '~Пристань Халида', 'Солёный родник', 'Тростниковые хижины',
      'Ночной берег', 'Раковинный двор', 'Лачуги людоящеров', 'Песчаная отмель'
    ],
    grow: (g) => ({
      ...g,
      type: 'port',
      houses: Math.min(260, g.houses ?? 240),
      outside: 0,
      walls: 0,
      plazaAngle: -0.25,
      fields: 0
    }),
    landmarks: [
      [
        'Солёный родник Тенианя',
        'landmark',
        'plaza',
        'Солоноватый родник у гавани людоящеров, где раковина на ремне заменяет рукопожатие.'
      ],
      [
        'Пристань людоящеров',
        'landmark',
        'water',
        'Свайные хижины из тростника над отмелью и ночные лодки без фонарей.'
      ]
    ]
  },
  ghashala: {
    districts: [
      '~Соляные чеки', '~Соляная отмель', 'Родник на цепи', 'Двор Матерей',
      'Мерная площадь', 'Тёмный мрамор', 'Склады соли', 'Сухой берег'
    ],
    grow: (g) => ({
      ...g,
      type: 'port',
      houses: g.houses ?? 230,
      outside: 0,
      walls: 0,
      plazaAngle: -0.25,
      fields: 0
    }),
    landmarks: [
      [
        'Родник на цепи',
        'landmark',
        'plaza',
        'Родник под присмотром Матерей с единственной бронзовой меркой на цепи.'
      ],
      [
        'Соляные чеки Матерей',
        'landmark',
        'water',
        'Квадратные соляные чеки на побережье, где ведро воды стоит мерку соли.'
      ]
    ]
  },
  skorbien: {
    districts: [
      'Стойбище Пепельных', 'Вараний загон', 'Колодец клана', 'Серые шатры',
      'Костяной двор', 'Кожевенный край', 'Тропа к морю', 'Песчаный выгон'
    ],
    grow: (g) => ({
      ...g,
      type: 'road',
      houses: Math.min(200, g.houses ?? 185),
      outside: 0,
      walls: 0,
      stretch: 1.55,
      fields: 0
    }),
    landmarks: [
      [
        'Колодец Пепельных',
        'landmark',
        'plaza',
        'Центральный колодец орочьего стойбища, которому по утрам желают здоровья.'
      ],
      [
        'Загон для варанов',
        'landmark',
        'edge',
        'Укреплённый загон среди серых кожаных шатров, где держат ездовых варанов.'
      ]
    ]
  },
  sumien: {
    districts: [
      'Открытый колодец', 'Двор Ждущих', 'Каменный венец', 'Глиняные кельи',
      'Тёмные сполии', 'Сухой путь', 'Тихие шатры', 'Песчаная площадь'
    ],
    grow: (g) => ({
      ...g,
      type: 'road',
      houses: g.houses ?? 93,
      outside: 0,
      walls: 0,
      stretch: 1.5,
      fields: 0
    }),
    landmarks: [
      [
        'Открытый колодец Ждущих',
        'landmark',
        'plaza',
        'Община без стен и оружия: каждое утро на каменном венце сухого колодца ставят полную чашу воды для Пророка.'
      ]
    ]
  },
  moror: {
    citadelName: 'Крепость Морор',
    districts: [
      'Верхний двор', 'Битая стена', 'Караванный спуск', 'Шатры у дороги',
      'Тёмные лачуги', 'Сухой колодец', 'Песчаный посад'
    ],
    grow: (g) => ({ ...g, type: 'castle', houses: 84, outside: 0.25, stretch: 1.45, fields: 1 }),
    landmarks: [
      ['Полуразрушенная крепость Морор', 'castle', 'citadel', 'Полуразрушенная крепость над дорогой в Пепоских руинах.']
    ]
  },
  ghashoische: {
    districts: [
      'Святой колодец', 'Восточные развалины', 'Молельня Нераль', 'Шатры паломников',
      'Тёмный мрамор', 'Сухая балка'
    ],
    grow: (g) => ({ ...g, type: 'road', houses: g.houses ?? 72, outside: 0, walls: 0, stretch: 1.5, fields: 0 }),
    landmarks: [
      ['Святой колодец и молельня', 'temple', 'plaza', 'Уцелевшая молельня и святой колодец у восточных развалин.']
    ]
  },
  krovaen: {
    districts: [
      'Уцелевшая стена', 'Обломок святилища', 'Сухой колодец', 'Шатры клана',
      'Мраморные лачуги', 'Песчаный край'
    ],
    grow: (g) => ({ ...g, type: 'road', houses: g.houses ?? 106, outside: 0, walls: 0, stretch: 1.5, fields: 0 }),
    landmarks: [
      ['Обломок святилища', 'temple', 'plaza', 'Обломок святилища с одной уцелевшей стеной в Пепоских руинах.']
    ]
  },
  ghashien: {
    districts: [
      'Имперский пост', 'Колодезный двор', 'Мраморные лачуги', 'Шатры пришельцев',
      'Разбитый плац', 'Песчаный край'
    ],
    grow: (g) => ({ ...g, type: 'road', houses: g.houses ?? 87, outside: 0, walls: 0, stretch: 1.5, fields: 0 }),
    landmarks: [
      ['Остатки имперского поста', 'landmark', 'plaza', 'Остатки имперского поста, обжитые тем, кто пришёл последним.']
    ]
  },
  sumael: {
    districts: [
      'Старый пост', 'Колодезный двор', 'Шатры отряда', 'Мраморные лачуги',
      'Тракт к морю', 'Песчаный край'
    ],
    grow: (g) => ({ ...g, type: 'road', houses: g.houses ?? 159, outside: 0, walls: 0, stretch: 1.55, fields: 0 }),
    landmarks: [
      ['Остатки имперского поста', 'landmark', 'plaza', 'Остатки имперского поста у южного берега Пустоши Наллы.']
    ]
  }
}

const VILLAGE_LAYOUTS = ['cluster', 'scatter', 'street', 'round']

/** Возвращает спеку поселения { style, forest, hills, rocky, citadelName, roof, grow, districts, landmarks, px } */
export function specFor(p, baseGrow, meta = {}) {
  const slug = meta.slug ?? ''
  const seed = hashStr(slug || p.name || 'nall')
  const type = p.settlement?.type || 'village'
  const forest = +(0.01 + (seed % 3) * 0.01).toFixed(2) // строго 0.01..0.03
  const base = {
    style: STYLE,
    forest,
    roof: PN_ROOF,
    ...(p.terrain === 3 ? { hills: true } : {}),
    ...(p.terrain >= 4 ? { rocky: true } : {}),
    ...(['village', 'fishing', 'castle', 'temple'].includes(type) ? { px: 1 } : {})
  }

  const sp = PN_SPECS[slug]
  if (sp) {
    return {
      ...base,
      ...(sp.rocky ? { rocky: true } : {}),
      ...(sp.citadelName ? { citadelName: sp.citadelName } : {}),
      grow: sp.grow(baseGrow),
      districts: sp.districts,
      landmarks: sp.landmarks
    }
  }

  const isFish = type === 'fishing'
  const layout = isFish
    ? 'fishing'
    : p.terrain >= 5 && seed % 3 === 0
      ? 'terrace'
      : VILLAGE_LAYOUTS[seed % VILLAGE_LAYOUTS.length]

  const grow = {
    ...baseGrow,
    type: 'village',
    layout,
    walls: 0,
    outside: 0,
    fields: 0
  }

  const wet = isFish ? pickN(PN_WET, 2, seed + 3) : []
  const dry = pickN(PN_VILLAGE_DRY.length ? PN_VILLAGE_DRY : PN_CITY_DRY, 7, seed)

  return {
    ...base,
    grow,
    districts: [...wet.slice(0, 1), ...dry],
    landmarks: []
  }
}
