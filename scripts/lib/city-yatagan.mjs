export const STATE = 'Ятаган'
export const STYLE = 'yatagan'

const YATAGAN_ROOF = ['#342230', '#4d1b36', '#252630', '#5b1e3f', '#1c1d24']

const SEA_ANGLE_RE = /море\s+(\d+)°/i
const DROP_RE = /перепад\s+(\d+)/i

/** Вычисляет ось берега в градусах (v = axis + 90 смотрит к морю) из строки meta.why */
function seaAxisFromWhy(why, fallback = 0) {
  const m = String(why || '').match(SEA_ANGLE_RE)
  return m ? (Number(m[1]) - 90 + 360) % 360 : fallback
}

/** Перепад высот из meta.why */
function reliefDrop(why) {
  const m = String(why || '').match(DROP_RE)
  return m ? Number(m[1]) : 0
}

/** Определяет рельеф, каменистость и долю леса по провинции и meta.why */
function bioFor(p, why, forestOverride) {
  const t = p?.terrain ?? 4
  const drop = reliefDrop(why)
  const hills = t >= 3 || drop >= 30 || /горы/i.test(why || '')
  const rocky = t >= 4 || drop >= 60
  const land = t >= 6 ? '#b9b59e' : t >= 4 ? '#b3ae97' : '#bab59a'
  let forest = forestOverride
  if (forest == null) {
    forest = t >= 6 ? 0.08 : t >= 4 ? (drop > 130 ? 0.09 : 0.12) : 0.14
  }
  return { hills, rocky, land, forest }
}

const TSELENTAL_SPEC = {
  name: 'Целенталь',
  style: STYLE,
  hills: true,
  rocky: true,
  forest: 0.08,
  land: '#b9b59e',
  roof: YATAGAN_ROOF,
  citadelName: 'Запретный Двор',
  grow: {
    type: 'castle',
    houses: 1180,
    outside: 0.36,
    axis: 155,
    roads: 3,
    stretch: 1.5,
    templeAngle: -0.9,
    plazaAngle: 0.2,
  },
  districts: [
    'Верхний посад',
    'Сливовые крыши',
    'Камнетёсный ряд',
    'Слобода сёдзи',
    'Кузнечный двор',
    'Амбарный ряд',
    'Южный тракт',
    'Привратье',
  ],
  landmarks: [
    [
      'Великий храм Запретного Двора',
      'temple',
      'citadel',
      'Высокогорная обитель Архонта и святилище Света Орамея и Аматерасу под солнечным диском. Крестов нет.',
    ],
    [
      'Палата Трёх Ширм Бакуфу',
      'assembly',
      'plaza',
      'Ставка Сёгуна и Сиккэна, где сверяют сменные вахты семи замковых домов и Пайковую книгу коку.',
    ],
    [
      'Казармы Первого Пограничного легиона',
      'castle',
      'gate',
      'Плац легионеров в доспехах лорика и сменных когорт со стальными ятаганами.',
    ],
    [
      'Оружейный и литейный цех сменной вахты',
      'landmark',
      'edge',
      'Двор дварфийских кузнецов и гномов-механиков с клепальными навесами и арсеналом коку.',
    ],
  ],
}

/** Именные города и все 5 замков-дзёкамати Ятагана */
const MAJOR_BY_ID = {
  1985: (p, baseGrow, why) => ({
    name: p?.name || 'Шёненхольм',
    hills: false,
    rocky: false,
    forest: 0.14,
    land: '#bab59a',
    citadelName: 'Счётный двор Хлебного ключа',
    px: 2,
    gen: { walls: 1, citadel: 0, coast: 1, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'port',
      houses: 420,
      outside: 0.32,
      axis: seaAxisFromWhy(why, 330),
      roads: 3,
      stretch: 1.48,
      plazaAngle: 0.18,
      templeAngle: -0.95,
    },
    districts: [
      '~Хлебная пристань',
      '~Свайные амбары коку',
      'Двор самострельщиков',
      'Ряд судоверфей',
      'Счётная слобода',
      'Западный посад',
      'Сливовый ряд',
      'Привратье',
    ],
    landmarks: [
      [
        'Свайные амбары коку на Хлебной пристани',
        'landmark',
        'water',
        'Длинные свайные зерновые амбары меры коку и хлебная пристань, через которую проходит весь привозной хлеб острова.',
      ],
      [
        'Счётная палата Хлебного ключа',
        'assembly',
        'plaza',
        'Торговая и хлебосчётная палата гавани, где хранят ключи зерновых амбаров и книги коку.',
      ],
      [
        'Оружейный цех гномов-самострельщиков',
        'landmark',
        'edge',
        'Мастерские и арсенал гномов-самострельщиков с клепальными навесами и стальными арбалетами.',
      ],
      [
        'Храм рассвета Орамея и Аматерасу',
        'temple',
        'temple',
        'Приморское святилище Света Орамея и Аматерасу под золотым солнечным диском и тории. Крестов нет.',
      ],
    ],
  }),

  1564: (p, baseGrow, why) => ({
    name: p?.name || 'Эльминвальд',
    forest: 0.1,
    citadelName: 'Замок Эльминвальд',
    px: 2,
    gen: { walls: 1, citadel: 1, coast: 1, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'port',
      houses: 155,
      outside: 0.25,
      axis: seaAxisFromWhy(why, 300),
      roads: 3,
      stretch: 1.48,
      citadelAngle: -Math.PI / 2 - 0.35,
      plazaAngle: 0.2,
    },
    districts: [
      '~Гавань Береговой стражи',
      '~Каменистая бухта',
      'Медный двор',
      'Сливовый посад',
      'Оружейный ряд',
      'Северные ворота',
    ],
    landmarks: [
      [
        'Медный замок-дзёкамати Эльминвальд',
        'castle',
        'citadel',
        'Северная медная крепость-дзёкамати над проливом под многоярусными сливово-индиговыми кровлями. Крестов нет.',
      ],
      [
        'Гавань и причал Береговой стражи',
        'landmark',
        'water',
        'Укреплённая скалистая бухта и причал коку, где зимуют четыре боевые галеры Береговой стражи.',
      ],
      [
        'Медные кузни и плац стражи',
        'assembly',
        'plaza',
        'Медноплавильный двор и учебный плац стражи пролива с нобори и стойками ятаганов.',
      ],
    ],
  }),

  1906: (p, baseGrow) => ({
    name: p?.name || 'Остау',
    forest: 0.08,
    citadelName: 'Цитадель Остау',
    px: 2,
    gen: { walls: 1, citadel: 1, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      ...baseGrow,
      type: 'castle',
      houses: Math.max(150, (baseGrow?.houses || 110) + 40),
      outside: 0.25,
      axis: baseGrow?.axis ?? 295,
      roads: 3,
      stretch: 1.48,
    },
    districts: [
      'Кузнечный двор',
      'Горновый ряд',
      'Базальтовый посад',
      'Угольный спуск',
      'Оружейная слобода',
      'Ворота стали',
    ],
    landmarks: [
      [
        'Дзёкамати-донжон Остау',
        'castle',
        'citadel',
        'Западная базальтовая цитадель-дзёкамати под сливово-индиговыми кровлями и солнечным венцом. Крестов нет.',
      ],
      [
        'Дварфийский оружейный цех ятаганов',
        'landmark',
        'plaza',
        'Дымные горны дварфов, переплавляющих руду и хольцхаузенский уголь в изогнутые ятаганы и доспехи лорика.',
      ],
      [
        'Пайковый амбар угольных обозов',
        'landmark',
        'gate',
        'Склады хольцхаузенского угля, стальных слитков и зерна коку у главных ворот.',
      ],
    ],
  }),

  1912: (p, baseGrow) => ({
    name: p?.name || 'Ведельведель',
    forest: 0.07,
    citadelName: 'Твердыня Ведельведель',
    px: 2,
    gen: { walls: 1, citadel: 1, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      ...baseGrow,
      type: 'castle',
      houses: Math.max(152, (baseGrow?.houses || 112) + 40),
      outside: 0.25,
      axis: baseGrow?.axis ?? 0,
      roads: 3,
      stretch: 1.5,
    },
    districts: [
      'Террасы когорт',
      'Каменоломный край',
      'Базальтовый ряд',
      'Нижний посад',
      'Пайковый двор',
      'Сливовый спуск',
    ],
    landmarks: [
      [
        'Твердыня-дзёкамати Ведельведель',
        'castle',
        'citadel',
        'Базальтовая горная крепость-дзёкамати на скальных уступах под сливово-бордовыми крышами. Крестов нет.',
      ],
      [
        'Штаб и плац II Речного легиона',
        'assembly',
        'plaza',
        'Ставка дварфийских когорт II Речного легиона с учётными ларями половинного хлебного пайка.',
      ],
      [
        'Каменоломный и пайковый амбар',
        'landmark',
        'edge',
        'Каменотёсный двор базальтовых плит и учётный амбар коку II Речного легиона.',
      ],
    ],
  }),

  2101: (p, baseGrow) => ({
    name: p?.name || 'Линберг',
    forest: 0.11,
    citadelName: 'Замок фон Штайн',
    px: 2,
    gen: { walls: 1, citadel: 1, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      ...baseGrow,
      type: 'castle',
      houses: Math.max(158, (baseGrow?.houses || 136) + 22),
      outside: 0.25,
      axis: baseGrow?.axis ?? 55,
      roads: 2,
      stretch: 1.5,
    },
    districts: [
      'Штольневый склон',
      'Счётный ряд коку',
      'Двор сиккэнов',
      'Железный посад',
      'Верхние террасы',
      'Южный спуск',
    ],
    landmarks: [
      [
        'Горный дзёкамати рода фон Штайн',
        'castle',
        'citadel',
        'Высокогорный замок сиккэнов фон Штайн над восточными железными рудниками. Крестов нет.',
      ],
      [
        'Палата приходных книг коку',
        'assembly',
        'plaza',
        'Учётная палата дома фон Штайн, где сводят приходные книги зерна коку и рудных долей.',
      ],
      [
        'Рудничный двор и штольни Линберга',
        'landmark',
        'edge',
        'Укреплённый вход в железные штольни востока с рудными отвалами и плавильным горном.',
      ],
    ],
  }),

  2171: (p, baseGrow) => ({
    name: p?.name || 'Морау',
    forest: 0.08,
    citadelName: 'Твердыня Морау',
    px: 2,
    gen: { walls: 1, citadel: 1, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      ...baseGrow,
      type: 'castle',
      houses: Math.max(154, (baseGrow?.houses || 125) + 29),
      outside: 0.25,
      axis: baseGrow?.axis ?? 255,
      roads: 2,
      stretch: 1.5,
    },
    districts: [
      'Каменоломни Морау',
      'Храмовая терраса',
      'Сливовый ряд',
      'Двор стражи Света',
      'Посад когорт',
      'Южный тракт',
    ],
    landmarks: [
      [
        'Южный дзёкамати Морау',
        'castle',
        'citadel',
        'Южная базальтовая твердыня каменоломен и храмовой стражи под ярусными сливовыми крышами. Крестов нет.',
      ],
      [
        'Святилище Света Орамея и Аматерасу',
        'temple',
        'temple',
        'Обитель Света Орамея и Аматерасу под солнечным диском и каменными фонарями торо. Крестов нет.',
      ],
      [
        'Двор каменоломен и задержанной когорты',
        'assembly',
        'plaza',
        'Плац храмовой стражи и каменотёсов, где сменная когорта ждёт обоза коку.',
      ],
    ],
  }),
}

/** Особые рыбацкие сёла (по ID) + общий пул для остальных сёл бухт */
const FISHING_SPECIAL_BY_ID = {
  2041: {
    citadelName: 'Тайный причал коку',
    districts: ['~Тайный причал коку', '~Бухта барок', 'Сосновый берег', 'Уступ Шёненхольма'],
    landmarks: [
      [
        'Тайный причал зерновых барок коку',
        'landmark',
        'water',
        'Укромная пристань и прибрежный лабаз, где купцы Шёненхольма тайно укрывают запасные зерновые барки.',
      ],
    ],
  },
  1974: {
    citadelName: 'Пристань Бадерталь',
    districts: ['~Гавань Бадерталя', '~Прибойный берег', 'Сушильни снастей', 'Скальный посад'],
    landmarks: [
      [
        'Приморское святилище тории и огненный торо',
        'landmark',
        'water',
        'Береговые врата тории и высокий каменный фонарь торо на скале бухты Бадерталя. Крестов нет.',
      ],
    ],
  },
  2151: {
    citadelName: 'Рыбный причал Зигмюнде',
    districts: ['~Бухта Зигмюнде', '~Рыбный причал', 'Коптильный ряд', 'Пайковый двор'],
    landmarks: [
      [
        'Коптильни и вешала сушёной рыбы',
        'landmark',
        'water',
        'Береговые коптильни и рамы сушёной рыбы, спасающей легионы в годы Голодного занавеса.',
      ],
    ],
  },
}

const FISHING_GENERIC_POOLS = [
  {
    districts: ['~Каменный мол', '~Лодочный берег', 'Сушильни сетей', 'Пайковый ряд'],
    landmark: ['Лодочный причал и вешала сетей', 'landmark', 'water', 'Свайные мостки, сушильные рамы сетей и соляные бочки улова.'],
  },
  {
    districts: ['~Причал фонаря торо', '~Солёная отмель', 'Коптильный ряд', 'Верхний спуск'],
    landmark: ['Причал коку и каменный торо бухты', 'landmark', 'water', 'Рыбацкая пристань под каменным фонарём торо со счётом сушёной рыбы в коку.'],
  },
  {
    districts: ['~Узкая гавань', '~Канатный берег', 'Рыбный лабаз', 'Уступ сёдзи'],
    landmark: ['Коптильни и рыбный лабаз коку', 'landmark', 'water', 'Прибрежные коптильни и навес учёта улова для пограничных когорт.'],
  },
]

/** Особые рудничные и углежогные деревни Ятагана */
const VILLAGE_SPECIAL_BY_ID = {
  1712: {
    layout: 'terrace',
    forest: 0.22,
    citadelName: 'Углежогный двор',
    districts: ['Углежогные ямы', 'Дровяной двор', 'Терраса копра', 'Горный спуск'],
    landmarks: [
      [
        'Углежогные ямы и дровяной двор Ордорфа',
        'landmark',
        'center',
        'Дымные земляные печи-углежоги и поленницы горного леса, питающие кузницы Остау.',
      ],
    ],
  },
  1738: {
    layout: 'cluster',
    forest: 0.2,
    citadelName: 'Копи Хольцхаузена',
    districts: ['Угольные копи', 'Дровяной ряд', 'Печной двор', 'Тракт на Остау'],
    landmarks: [
      [
        'Угольные копи и углежогный двор',
        'landmark',
        'center',
        'Западные угольные ямы и дровяные поленницы, снабжающие горны кузниц Остау.',
      ],
    ],
  },
  2152: {
    layout: 'terrace',
    forest: 0.08,
    citadelName: 'Штольня Линдорфа',
    districts: ['Заваленная штольня', 'Серебряные отвалы', 'Плавильный ряд', 'Верхний уступ'],
    landmarks: [
      [
        'Обвалившаяся серебряная штольня Линдорфа',
        'landmark',
        'center',
        'Заколоченный брёвнами вход в серебряную копи с каменными отвалами после завала 1005 года.',
      ],
    ],
  },
  2235: {
    layout: 'terrace',
    forest: 0.08,
    citadelName: 'Выработки Митхаузена',
    districts: ['Заколоченная выработка', 'Серебряные отвалы', 'Плавильный двор', 'Южный спуск'],
    landmarks: [
      [
        'Серебряные выработки и плавильный двор',
        'landmark',
        'center',
        'Заколоченная горная штольня, серые рудные отвалы и малая плавильня серебра юга.',
      ],
    ],
  },
}

const VILLAGE_DISTRICT_POOLS = [
  ['Каменные уступы', 'Сливовый ряд', 'Двор сёдзи', 'Верхняя пашня'],
  ['Базальтовый сход', 'Амбарный конец', 'Ряд каменотёсов', 'Сосновый край'],
  ['Террасы коку', 'Фонарный проулок', 'Кузнечный двор', 'Горная околица'],
  ['Верхняя слобода', 'Счётный ряд', 'Склоны сёдзи', 'Тракт когорт'],
]

const VILLAGE_LANDMARK_VARIANTS = [
  [
    'Святилище Орамея и тории',
    'temple',
    'temple',
    'Горное святилище Света Орамея и Аматерасу под солнечным диском и вратами тории. Крестов нет.',
  ],
  [
    'Пайковый амбар коку',
    'landmark',
    'center',
    'Свайный зерновой амбар меры коку с доской учёта поставок гарнизонам.',
  ],
  [
    'Дварфийская кузня-горн',
    'landmark',
    'center',
    'Малая базальтовая кузня дварфов с дымным горном и стойкой закалённых клинков.',
  ],
  [
    'Счётный столб и караульня сёдзи',
    'landmark',
    'center',
    'Деревянная караульня сёдзи у счётного столба коку и каменного фонаря торо.',
  ],
]

/** Подбирает раскладку деревни детерминированно по рельефу и ID */
function pickVillageLayout(p, why) {
  const t = p?.terrain ?? 4
  const drop = reliefDrop(why)
  const id = p?.id ?? 0
  if (t >= 6 || drop >= 115) {
    return id % 3 === 0 ? 'cluster' : 'terrace'
  }
  if (drop >= 65) {
    return ['terrace', 'cluster', 'round'][id % 3]
  }
  return ['cluster', 'round', 'street'][id % 3]
}

/**
 * Спецификации 2D-плана всех 39 поселений Ятагана для city-custom-countries.mjs / city-organic.mjs.
 */
export function specFor(p, baseGrow = {}, meta = {}) {
  const id = p?.id
  const name = p?.name || meta.slug || 'Поселение'
  const why = meta.why || ''

  // 1. Эталонная столица Целенталь (задача 31) — сохранена без изменений
  if (id === 1953 || meta.slug === 'tselental') {
    return {
      ...TSELENTAL_SPEC,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  const bio = bioFor(p, why)

  // 2. Шёненхольм (город-порт) и 5 замков-дзёкамати
  const majorFactory = MAJOR_BY_ID[id]
  if (majorFactory) {
    const spec = majorFactory(p, baseGrow, why)
    return {
      style: STYLE,
      hills: bio.hills,
      rocky: bio.rocky,
      land: bio.land,
      forest: bio.forest,
      roof: YATAGAN_ROOF,
      ...spec,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  const stype = p?.settlement?.type || baseGrow?.type || 'village'

  // 3. Рыбацкие сёла (7 сёл, все с waterNear=true)
  if (stype === 'fishing') {
    const special = FISHING_SPECIAL_BY_ID[id]
    const pool = FISHING_GENERIC_POOLS[(id ?? 0) % FISHING_GENERIC_POOLS.length]
    const axis = seaAxisFromWhy(why, baseGrow?.axis ?? 0)
    const houses = Math.max(40, Math.min(54, (baseGrow?.houses || 36) + 8))
    return {
      name,
      style: STYLE,
      hills: true,
      rocky: true,
      forest: bio.forest,
      land: bio.land,
      roof: YATAGAN_ROOF,
      citadelName: special?.citadelName || 'Лодочная пристань',
      px: 1,
      gen: { walls: 0, citadel: 0, coast: 1, river: 0, plaza: 1, temple: 0 },
      grow: {
        type: 'village',
        layout: 'fishing',
        houses,
        axis,
        stretch: 2.3,
      },
      districts: special?.districts || pool.districts,
      landmarks: special?.landmarks || [pool.landmark],
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  // 4. Горные, лесные, углежогные и рудничные деревни (25 деревень, БЕЗ fishing-раскладки)
  const vSpec = VILLAGE_SPECIAL_BY_ID[id]
  const vBio = bioFor(p, why, vSpec?.forest)
  const layout = vSpec?.layout || pickVillageLayout(p, why)
  const houses = Math.max(42, Math.min(58, (baseGrow?.houses || 36) + 10))
  const dPool = VILLAGE_DISTRICT_POOLS[(id ?? 0) % VILLAGE_DISTRICT_POOLS.length]
  const lm = VILLAGE_LANDMARK_VARIANTS[(id ?? 0) % VILLAGE_LANDMARK_VARIANTS.length]

  return {
    name,
    style: STYLE,
    hills: vBio.hills,
    rocky: vBio.rocky,
    forest: vBio.forest,
    land: vBio.land,
    roof: YATAGAN_ROOF,
    citadelName: vSpec?.citadelName || 'Двор сёдзи',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout,
      houses,
      axis: baseGrow?.axis ?? ((id ?? 7) * 37) % 180,
      ...(layout === 'terrace' ? { turns: 4, block: 20, stretch: 2.3 } : {}),
    },
    districts: vSpec?.districts || dPool,
    landmarks: vSpec?.landmarks || [lm],
    ...(meta.place ? { place: meta.place.id } : {}),
  }
}
