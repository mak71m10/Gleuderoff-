export const STATE = 'Пираты'
export const STYLE = 'pirt'

const hash = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)

const WET_PORT = [
  '~Чёрная бухта', '~Причалы добычи', '~Смоляной мол',
  '~Корсарский рейд', '~Жемчужный берег', '~Рыбачий берег',
]
const DRY_PORT = [
  'Борго-Марино', 'Пьяцца Клочьев', 'Канатный ряд', 'Таверный конец',
  'Трофейный двор', 'Оружейный конец', 'Верхний бастион', 'Бочарная слобода',
  'Каменная контрада', 'Счётный двор', 'Пороховой ряд', 'Складская сторона',
]

const VILLAGE_WET = ['~Песчаная бухта', '~Сетевой берег', '~Лодочный причал', '~Тихий залив']
const VILLAGE_DRY = [
  'Виноградный склон', 'Матросские дворы', 'Деревенский луг', 'Сетевая сторона',
  'Верхние хижины', 'Трофейный двор', 'Канатный проулок', 'Смоляной угол',
]

const TERRAIN_TERRACE = new Set([
  'Ферарола', 'Лукинелла', 'Палиньеро', 'Сиенерата', 'Палелано', 'Сиенелона', 'Солоне',
])
const EXTRA_FISHING = new Set(['Боскинате', 'Альтелоне', 'Палелла'])

function seaAxis(meta, baseGrow) {
  const m = /море\s+(-?\d+)°/.exec(meta?.why ?? '')
  if (m) return (((+m[1] - 90) % 360) + 360) % 360
  return baseGrow?.axis ?? 0
}

function pickList(arr, count, seed) {
  const out = [...arr]
  let h = seed >>> 0
  for (let i = out.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0
    const j = h % (i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out.slice(0, count)
}

function portDistricts(seed, wetFirst = [], dryFirst = []) {
  const wet = [...wetFirst, ...pickList(WET_PORT, 3, seed)].slice(0, 3)
  const dry = [...dryFirst, ...pickList(DRY_PORT, 9, seed + 17)]
  return [...wet, ...dry.filter((d, i) => dry.indexOf(d) === i)].slice(0, 10)
}

function villageDistricts(seed, isFishing, wetFirst = [], dryFirst = []) {
  const wet = isFishing ? [...wetFirst, ...pickList(VILLAGE_WET, 2, seed)].slice(0, 2) : []
  const dry = [...dryFirst, ...pickList(VILLAGE_DRY, 4, seed + 29)]
  return [...wet, ...dry.filter((d, i) => dry.indexOf(d) === i)].slice(0, 4)
}

/**
 * Конфигурация поселений страны «Пираты» (31 земля Святого архипелага, стиль 'pirt').
 * Все 31 земля прибрежные; порты, скальные замки и прибрежные деревни fishing/cluster/terrace.
 */
export function specFor(p, baseGrow, meta = {}) {
  const name = p?.name ?? ''
  const desc = p?.description ?? ''
  const type = p?.settlement?.type ?? 'village'
  const slug = meta?.slug ?? name
  const seed = hash(slug)
  const axis = seaAxis(meta, baseGrow)
  const isCap = !!meta?.capital || name === 'Новико'

  const baseSpec = {
    style: STYLE,
    forest: 0.1,
    hills: (p?.terrain ?? 0) >= 4 || /скал/i.test(desc),
    rocky: /скал/i.test(desc),
    ...(isCap && meta?.place ? { place: meta.place.id } : {}),
  }

  // ---- Столица и крупные порты ----
  if (name === 'Новико' || isCap) {
    return {
      ...baseSpec,
      grow: {
        ...baseGrow,
        type: 'port',
        houses: Math.max(baseGrow?.houses ?? 0, 1200),
        outside: 0.4,
        axis,
        roads: Math.max(baseGrow?.roads ?? 2, 3),
        stretch: 1.55,
      },
      districts: portDistricts(seed, ['~Гавань Чёрных Вёсел', '~Причал Судьи'], ['Двор Кодекса', 'Верхний борго']),
      landmarks: [
        [
          'Дом Судьи Берега',
          'assembly',
          'plaza',
          'Резиденция Судьи Берега Бенно Нотария: перед крыльцом лежит доска для споров и стоит столб Кодекса в промасленной коже.',
        ],
        [
          'Гавань Чёрных Вёсел',
          'landmark',
          'water',
          'Гребная гавань клана Чёрных Вёсел: длинные галеры, навесы и смоляные ямы.',
        ],
        [
          'Склады Берега',
          'landmark',
          'gate',
          'Привратные каменные склады и караульня у главных ворот Новико.',
        ],
      ],
    }
  }

  if (name === 'Вериния') {
    return {
      ...baseSpec,
      grow: {
        ...baseGrow,
        type: 'port',
        houses: Math.max(baseGrow?.houses ?? 0, 340),
        outside: 0.32,
        axis,
        roads: Math.max(baseGrow?.roads ?? 2, 3),
        stretch: 1.55,
      },
      districts: portDistricts(seed, ['~Склады Верини', '~Причал Морганти'], ['Тавернный борго', 'Кружевной ряд']),
      landmarks: [
        [
          'Таверна «Пустой сундук»',
          'landmark',
          'plaza',
          'Таверна Зельды Рог на главной площади: парусные навесы, бочки рома и пустой сундук у крыльца.',
        ],
        [
          'Дом Морганти',
          'assembly',
          'center',
          'Богатый особняк клана Рокко Морганти с белыми кружевными занавесками на окнах и портике.',
        ],
        [
          'Склады Рынка добычи',
          'landmark',
          'water',
          'Прибрежные склады Верини: скупка грузов, выкуп пленных и крайдонское серебро «охранного сбора».',
        ],
      ],
    }
  }

  if (name === 'Луката') {
    return {
      ...baseSpec,
      grow: {
        ...baseGrow,
        type: 'port',
        houses: Math.max(baseGrow?.houses ?? 0, 210),
        outside: 0.32,
        axis,
        roads: Math.max(baseGrow?.roads ?? 2, 2),
        stretch: 1.45,
      },
      districts: portDistricts(seed, ['~Жемчужные причалы', '~Траурная бухта'], ['Двор Вдов', 'Чёрные окна']),
      landmarks: [
        [
          'Дом Вдов',
          'assembly',
          'plaza',
          'Обитель клана Вдов Лукаты: чёрные траурные занавески на фасадах и сундук с платьем Бьянки.',
        ],
        [
          'Жемчужные причалы',
          'landmark',
          'water',
          'Причалы ныряльщиц и торговцев из О’Ндар: перламутр, раковины и ночные лодки.',
        ],
      ],
    }
  }

  // ---- Скальные замки ----
  if (name === 'Сериния') {
    return {
      ...baseSpec,
      hills: true,
      rocky: true,
      citadelName: 'Крепость Серинии',
      grow: {
        ...baseGrow,
        type: 'castle',
        houses: Math.max(baseGrow?.houses ?? 0, 96),
        outside: 0.25,
        axis: baseGrow?.axis ?? axis,
        roads: Math.max(baseGrow?.roads ?? 2, 3),
        stretch: 1.45,
      },
      districts: portDistricts(seed, ['~Якорный спуск'], ['Парусный двор', 'Пушечный посад']),
      landmarks: [
        [
          'Крепость Серинии',
          'castle',
          'citadel',
          'Крепость клана Ферраро на скале: три разнокалиберные трофейные пушки на бастионах и паруса на стенах.',
        ],
        [
          'Дом Ферраро',
          'assembly',
          'plaza',
          'Нижний двор клана Изабо Ферраро и парусные мастерские Марты.',
        ],
      ],
    }
  }

  if (name === 'Ортерелла') {
    return {
      ...baseSpec,
      hills: true,
      rocky: true,
      citadelName: 'Крепость Братства Цепи',
      grow: {
        ...baseGrow,
        type: 'castle',
        houses: Math.max(baseGrow?.houses ?? 0, 108),
        outside: 0.25,
        axis: baseGrow?.axis ?? axis,
        roads: Math.max(baseGrow?.roads ?? 2, 3),
        stretch: 1.45,
        plaza: 54,
      },
      districts: portDistricts(seed, ['~Сходная отмель'], ['Корабельная площадь', 'Цепной посад']),
      landmarks: [
        [
          'Корабль-зал Братства Цепи',
          'assembly',
          'plaza',
          'Огромный старый корабль на берегу вместо зала собраний: на его палубе со скамьями Братство Цепи голосует.',
        ],
        [
          'Крепость Братства Цепи',
          'castle',
          'citadel',
          'Цитадель на скале с разбитыми галерными кандалами на воротах.',
        ],
      ],
    }
  }

  // ---- Особые и общие прибрежные деревни ----
  if (name === 'Фероне') {
    return {
      ...baseSpec,
      grow: {
        type: 'village',
        layout: 'cluster',
        houses: 54,
        axis,
        plaza: 36,
      },
      districts: villageDistricts(seed, false, [], ['Литейная поляна', 'Пороховые дворы', 'Бараки Клыка', 'Колокольный склад']),
      landmarks: [
        [
          'Орочья литейная',
          'landmark',
          'plaza',
          'Орочья литейная яма клана Клык: расплав из колоколов, пирамидки ядер и бочка пороха вместо трона Гхарзы.',
        ],
      ],
    }
  }

  if (name === 'Белинико') {
    return {
      ...baseSpec,
      grow: {
        type: 'village',
        layout: 'fishing',
        houses: 52,
        axis,
        plaza: 28,
      },
      districts: villageDistricts(seed, true, ['~Отмель поединков', '~Бухта Белинико'], ['Судейские дворы', 'Сетевой берег']),
      landmarks: [
        [
          'Отмель поединков',
          'landmark',
          'water',
          'Песчаная отмель на берегу, отмеченная воткнутыми в песок перекрещёнными вёслами для дуэлей за клочья карты.',
        ],
      ],
    }
  }

  if (name === 'Боскинате') {
    return {
      ...baseSpec,
      hills: true,
      rocky: true,
      grow: {
        type: 'village',
        layout: 'fishing',
        houses: 50,
        axis,
      },
      districts: villageDistricts(seed, true, ['~Берег отлива', '~Скальный залив'], ['Виноградный склон', 'Старый причал']),
      landmarks: [
        [
          'Скала отлива',
          'landmark',
          'water',
          'Прибрежная скала с отметками отливов: по тени на ней Хранитель выбирает час спуска к тайнику.',
        ],
      ],
    }
  }

  if (name === 'Санаре') {
    return {
      ...baseSpec,
      grow: {
        type: 'village',
        layout: 'fishing',
        houses: 48,
        axis,
      },
      districts: villageDistricts(seed, true, ['~Бухта Чаек', '~Мостки Пьетро'], ['Сетевые сараи', 'Дворы контрабанды']),
      landmarks: [
        [
          'Причал Чаек',
          'landmark',
          'water',
          'Причал и лодки с двойным дном старшины Пьетро Чайки.',
        ],
      ],
    }
  }

  // На всякий случай, если в мире встретится ещё castle/port
  if (type === 'castle') {
    return {
      ...baseSpec,
      hills: true,
      rocky: true,
      citadelName: `Крепость ${name}`,
      grow: { ...baseGrow, type: 'castle', houses: Math.max(baseGrow?.houses ?? 0, 80), outside: 0.25, axis, stretch: 1.45 },
      districts: portDistricts(seed),
      landmarks: [[`Крепость ${name}`, 'castle', 'citadel', desc]],
    }
  }

  if (type === 'port') {
    return {
      ...baseSpec,
      grow: { ...baseGrow, type: 'port', houses: Math.max(baseGrow?.houses ?? 0, 180), outside: 0.32, axis, stretch: 1.45 },
      districts: portDistricts(seed),
      landmarks: [[`Гавань ${name}`, 'landmark', 'water', desc]],
    }
  }

  const isFishing = type === 'fishing' || EXTRA_FISHING.has(name)
  const layout = isFishing ? 'fishing' : TERRAIN_TERRACE.has(name) ? 'terrace' : 'cluster'
  const houses = 44 + (seed % 14)

  const landmarks = /колокол уш[ёе]л на ядра/i.test(desc)
    ? [['Пустая звонница', 'tower', 'center', 'Старая каменная звонница без колокола — колокол ушёл на литьё ядер в Фероне.']]
    : []

  return {
    ...baseSpec,
    hills: layout === 'terrace' || baseSpec.hills,
    rocky: baseSpec.rocky || name === 'Ферарола' || name === 'Солоне' || name === 'Марелла',
    grow: {
      type: 'village',
      layout,
      houses,
      axis,
    },
    districts: villageDistricts(seed, layout === 'fishing'),
    landmarks,
  }
}
