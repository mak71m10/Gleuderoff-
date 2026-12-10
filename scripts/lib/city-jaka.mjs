// Конфиг 2D-планов всех 98 поселений Джаки (столица Каслифан 3061 + 97 провинций, стиль 'jaka').
export const STATE = 'Джака'
export const STYLE = 'jaka'

const JAKA_ROOF = ['#8c5b3a', '#70442a', '#2c262e', '#a06a42', '#4a362a']

const LAND_BY_TERRAIN = {
  1: '#ccb886',
  2: '#d4bc8c',
  4: '#c6ae82',
  6: '#bfb08a',
}

const KASLIFAN_DISTRICTS = [
  'Большой базар Нарги',
  'Двор Девяти Икт',
  'Соборная терраса',
  'Мастерские ярмольских лекарей',
  'Ущелье гулямов',
  'Караванный посад',
  'Ряд медников и ковров',
  'Старая слобода Аль-Джаки',
]

const KASLIFAN_LANDMARKS = [
  [
    'Палата Большого Дивана',
    'assembly',
    'plaza',
    'Резиденция Верховного шейха и палата девяти икт Каслифана.',
  ],
  [
    'Собор Девяти Ламп',
    'temple',
    'temple',
    'Главная соборная мечеть Наллы с золотистым куполом и девятью подвесными медными лампами. Крестов нет.',
  ],
  [
    'Академия и башня Аль-Марсад',
    'tower',
    'citadel',
    'Цитадель звездочётов и врачебной школы Лизы с трёхъярусными латунными часами и арабским куполом.',
  ],
  [
    'Казармы гулямской гвардии',
    'castle',
    'gate',
    'Арсенал купленной гвардии с пороховыми погребами Дзань Цинь у главных ворот.',
  ],
  [
    'Караванный двор ущелья',
    'landmark',
    'edge',
    'Верблюжий караван-сарай с медными бочками воды, навесами и тюками пряностей и соли.',
  ],
]

// ---------- Детерминированные хелперы ----------

const hashStr = (s) =>
  [...String(s || 'jaka')].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)

function pickList(pool, count, seed) {
  const arr = [...pool]
  let h = seed >>> 0
  for (let i = arr.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0
    const j = h % (i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr.slice(0, count)
}

const pickOne = (pool, seed) => pool[seed % pool.length]

function reliefDrop(why) {
  const m = String(why || '').match(/перепад\s+(\d+)/i)
  return m ? Number(m[1]) : 0
}

function seaAngleFromWhy(why) {
  const m = String(why || '').match(/море\s+(-?\d+)°/i)
  return m ? Number(m[1]) : null
}

function seaAxisFromWhy(why, fallback = 0) {
  const ang = seaAngleFromWhy(why)
  return ang === null ? fallback : (((ang - 90) % 360) + 360) % 360
}

function seaDistFromWhy(why) {
  const m = String(why || '').match(/море\s+-?\d+°\s+в\s+(\d+)/i)
  return m ? Number(m[1]) : null
}

function isWaterNear(p, why) {
  if (typeof p?.waterNear === 'boolean') return p.waterNear
  const d = seaDistFromWhy(why)
  return d !== null && d <= 24
}

function riverFromWhy(why) {
  const m = String(why || '').match(/река\s+ось\s+(-?\d+)°(?:\s+в\s+(\d+))?/i)
  return m ? { axis: Number(m[1]), dist: m[2] ? Number(m[2]) : 10 } : null
}

function bioOf(p, why, seed) {
  const terrain = p?.terrain ?? 2
  const drop = reliefDrop(why)
  const hills = terrain >= 4 || drop >= 35 || /горы/i.test(why || '')
  const rocky = terrain >= 5 || drop >= 60 || (terrain === 4 && drop >= 45)
  const land = LAND_BY_TERRAIN[terrain] ?? (rocky ? '#c2b088' : '#d2ba88')
  const stype = p?.settlement?.type || p?.type || 'village'

  let forest = 0.025
  if (terrain <= 1) forest = 0.065 + (seed % 3) * 0.01
  else if (terrain === 2) forest = 0.035 + (seed % 3) * 0.008
  else if (terrain === 4) forest = 0.02 + (seed % 2) * 0.006
  else forest = 0.015 + (seed % 2) * 0.005

  if (stype === 'temple' && terrain <= 2) forest = Math.max(forest, 0.055)
  if (stype === 'fishing' || isWaterNear(p, why)) forest = Math.max(forest, 0.035)

  return {
    terrain,
    drop,
    hills,
    rocky,
    land,
    forest: +forest.toFixed(3),
  }
}

// ---------- Словари кварталов и типовых деревенских ориентиров ----------

const VILLAGE_DRY_POOL = [
  'Саманный посад',
  'Кяризный ряд',
  'Двор с бадгирами',
  'Соляной край',
  'Караванная околица',
  'Глиняные террасы',
  'Верблюжий загон',
  'Верхний колодец',
  'Ряд медников',
  'Степной въезд',
]

const VILLAGE_OASIS_POOL = [
  'Финиковая роща',
  'Арычный край',
  'Тень пальм',
  'Оазисный посад',
  'Саманный двор',
  'Пряный ряд',
]

const VILLAGE_HIGHLAND_POOL = [
  'Скальные уступы',
  'Базальтовый край',
  'Медный спуск',
  'Каменные террасы',
  'Горный кяриз',
  'Перевальный ряд',
]

const FISHING_WET_POOL = [
  '~Соляные лари',
  '~Рыбачья пристань',
  '~Сушильный берег',
  '~Лодочный мол',
]

const FISHING_DRY_POOL = [
  'Саманный ряд',
  'Двор сетей',
  'Прибрежный колодец',
  'Верхние лачуги',
  'Солёный посад',
]

const VILLAGE_LANDMARKS = [
  [
    'Кяризный колодец',
    'landmark',
    'center',
    'Крытый каменным куполом кяризный колодец и прохладный водосборный хауз в центре селения.',
  ],
  [
    'Бадгирный двор старейшин',
    'landmark',
    'center',
    'Глинобитный двор под высокой ветроловкой-бадгиром и медной жаровней караванного приёма.',
  ],
  [
    'Медно-соляной двор',
    'landmark',
    'center',
    'Торговый навес с плитами соли, медными чанами воды и весами для караванного припаса.',
  ],
  [
    'Караванный привал',
    'landmark',
    'center',
    'Постоялый дворик на тракте с полосатыми шатрами, поилками для верблюдов и вьючными тюками.',
  ],
  [
    'Оазисный источник',
    'landmark',
    'center',
    'Открытый каменный источник и оросительный канал среди редких финиковых пальм.',
  ],
  [
    'Финиковый двор с навесами',
    'landmark',
    'center',
    'Двор сушки фиников и пряностей под полосатыми тканевыми навесами и кедровой перголой.',
  ],
]

const FISHING_LANDMARKS = [
  [
    'Пристань и соляные лари',
    'landmark',
    'water',
    'Береговые соляные лари, рамы сушки рыбы и причал с медным фонарём у отмели.',
  ],
  [
    'Рыбачья пристань с сушильнями',
    'landmark',
    'water',
    'Смолёные лодочные мостки, деревянные сушильни улова и солевые короба под навесом.',
  ],
]

// ---------- Индивидуальные спецификации ключевых поселений ----------

const NAMED_SPECS = {
  // Города (кроме столицы 3061 Каслифан)
  2822: ({ bg, bio }) => ({
    name: 'Дахабид',
    hills: true,
    rocky: true,
    forest: 0.02,
    land: '#c9a67a',
    citadelName: 'Бастион II Железного полка',
    grow: {
      type: 'castle',
      houses: 510,
      outside: 0.25,
      axis: bg.axis ?? 290,
      roads: 3,
      stretch: 1.5,
      templeAngle: -0.95,
      plazaAngle: 0.2,
    },
    districts: [
      'Соляные ворота Аль-Касри',
      'Базар под навесами',
      'Двор II Железного полка',
      'Квартал Аль-Касры',
      'Караванные амбары',
      'Красные стены',
      'Кростфордский посад',
      'Верхние бадгиры',
    ],
    landmarks: [
      [
        'Казармы и бастион II Железного полка',
        'castle',
        'citadel',
        'Крепостной бастион II Железного полка в красноватой известняковой стене на северном тракте к Кростфорду.',
      ],
      [
        'Башня вторых латунных часов Джаки',
        'tower',
        'plaza',
        'Северная обсерваторская башня со вторыми механическими латунными часами Джаки, медным куполом и циферблатами без крестов.',
      ],
      [
        'Минарет и мечеть Аль-Касры',
        'temple',
        'temple',
        'Соборная мечеть Наллы Дома Аль-Касри со стройным восьмигранным минаретом, медным куполом и лампами. Крестов нет.',
      ],
      [
        'Соляные амбары и ворота Дома Аль-Касри',
        'landmark',
        'gate',
        'Укреплённые соляные склады и караванный двор у Соляных ворот севера.',
      ],
    ],
    bio,
  }),

  // 3 порта (все waterNear = true)
  2904: ({ bg, why }) => ({
    name: 'Мазджараш',
    hills: true,
    rocky: true,
    forest: 0.035,
    citadelName: 'Двор Береговой стражи',
    grow: {
      type: 'port',
      houses: 345,
      outside: 0.3,
      axis: seaAxisFromWhy(why, bg.axis),
      roads: 3,
      stretch: 1.48,
    },
    districts: [
      '~Гавань галер Джалаира',
      '~Солевые и галечные причалы',
      'Склады парусов и смолы',
      'Береговой караул',
      'Каменный подъём',
      'Рыбный торг',
      'Горный посад',
    ],
    landmarks: [
      [
        'Маяк Береговой стражи',
        'tower',
        'water',
        'Базальтовый сигнальный маяк с открытой огненной чашей над гаванью галер Береговой стражи.',
      ],
      [
        'Склады парусов и смолы',
        'landmark',
        'plaza',
        'Длинные портовые склады корабельного леса, парусины, смоляных бочек и солёной рыбы у гавани.',
      ],
      [
        'Казармы галерной стражи Джалаира',
        'castle',
        'gate',
        'Укреплённая береговая казарма и арсенал экипажей стражных галер у привратной дороги.',
      ],
    ],
  }),

  3007: ({ bg, why }) => ({
    name: 'Эль-Бира',
    hills: true,
    rocky: false,
    forest: 0.04,
    citadelName: 'Бухта Соли и Ладана',
    grow: {
      type: 'port',
      houses: 420,
      outside: 0.3,
      axis: seaAxisFromWhy(why, bg.axis),
      roads: 3,
      stretch: 1.5,
    },
    districts: [
      '~Бухта соли и ладана',
      '~Верфь дау',
      'Таможенный мол',
      'Лавки благовоний',
      'Восточный базар',
      'Соляной посад',
      'Каменистый склон',
    ],
    landmarks: [
      [
        'Верфь дау Эль-Биры',
        'landmark',
        'water',
        'Приморская верфь парусных дау с косыми латинскими реями, кедровым лесом и котлами смолы.',
      ],
      [
        'Таможенная палата соли и ладана',
        'assembly',
        'plaza',
        'Восточная купеческая таможня у причала: здесь взвешивают соль, ладан и взимают портовую пошлину.',
      ],
      [
        'Приморская мечеть Эль-Биры',
        'temple',
        'temple',
        'Мечеть Наллы с куполом-ориентиром для судов, дворовым хаузом и медными лампами. Крестов нет.',
      ],
    ],
  }),

  3155: ({ bg, why }) => ({
    name: 'Харсарум',
    hills: true,
    rocky: true,
    forest: 0.03,
    citadelName: 'Пороховой мыс Дзань Цинь',
    grow: {
      type: 'port',
      houses: 320,
      outside: 0.3,
      axis: seaAxisFromWhy(why, bg.axis),
      roads: 3,
      stretch: 1.5,
    },
    districts: [
      '~Гавань южного пролива',
      '~Пристань селитры',
      'Морские склады',
      'Мыс Дзань Цинь',
      'Минбарный квартал',
      'Верхний посад',
      'Горный тракт',
    ],
    landmarks: [
      [
        'Секретные склады и пороховой погреб Дзань Цинь',
        'landmark',
        'water',
        'Заглублённый каменный пороховой погреб Дзань Цинь с земляными отвалами, бочками селитры и сигнальным огнём мыса.',
      ],
      [
        'Палата портовых купцов Харсарума',
        'assembly',
        'plaza',
        'Приморский торговый дом южного пролива, принимающий джонки Дзань Цинь с шёлком, фарфором и порохом.',
      ],
      [
        'Обитель колебаний у минбара',
        'temple',
        'temple',
        'Мечеть Наллы над южной бухтой, где голос минбара колеблется в споре о Немой хутбе. Крестов нет.',
      ],
    ],
  }),

  // 6 городков (town)
  2856: ({ bg }) => ({
    name: 'Хазмирум',
    hills: true,
    rocky: false,
    forest: 0.035,
    citadelName: 'Мостовой торг',
    grow: {
      type: 'river',
      houses: 200,
      outside: 0.3,
      axis: bg.axis ?? 95,
      roads: 3,
      water: bg.water ?? 20,
      stretch: 1.48,
    },
    districts: [
      '~Речной брод',
      '~Берег акведука',
      'Караванный ряд',
      'Соляной торг',
      'Мельничный посад',
      'Верблюжьи дворы',
    ],
    landmarks: [
      [
        'Мельница и акведук Хазмирума',
        'landmark',
        'river',
        'Арочный каменный мельничный акведук у речного брода и переправы Хазмирума.',
      ],
      [
        'Караван-сарай у соляного брода',
        'landmark',
        'plaza',
        'Степной соляной торг и перевалочный двор верблюжьих обозов на северном речном пути.',
      ],
    ],
  }),

  2891: ({ bg }) => ({
    name: 'Захан',
    hills: true,
    rocky: true,
    forest: 0.02,
    citadelName: 'Узел Захана',
    grow: {
      type: 'cross',
      houses: 225,
      outside: 0.35,
      axis: bg.axis ?? 35,
      dirs: [0, 235, 125],
      roads: 3,
      stretch: 1.45,
    },
    districts: [
      'Восточный узел',
      'Соляная станция',
      'Двор звездочётов',
      'Тракт к Пустоши Наллы',
      'Каменный посад',
      'Караванный край',
    ],
    landmarks: [
      [
        'Сигнальная вышка Захана',
        'tower',
        'plaza',
        'Высокая сигнальная башня обсерватории на восточном караванном узле с медным куполом и жаровней. Крестов нет.',
      ],
      [
        'Дом звездочётов на узле',
        'landmark',
        'edge',
        'Станционный дом наблюдателей с армиллярной сферой на кровле и запасом соляных пайков к Пустоши Наллы.',
      ],
    ],
  }),

  2911: ({ bg }) => ({
    name: 'Ибн-Ид',
    hills: false,
    rocky: false,
    forest: 0.085,
    land: '#cdb984',
    citadelName: 'Оазис Ибн-Ида',
    grow: {
      type: 'road',
      houses: 164,
      outside: 0.3,
      axis: bg.axis ?? 15,
      roads: 3,
      stretch: 1.5,
    },
    districts: [
      'Финиковые рощи',
      'Двор наргских лучников',
      'Каналы оазиса',
      'Резные машрабии',
      'Большой водоём',
      'Западный посад',
    ],
    landmarks: [
      [
        'Двор наргских лучников',
        'landmark',
        'plaza',
        'Глинобитно-кедровый двор племени наргов с резными машрабиями, навесами и мишенями среди финиковых пальм.',
      ],
      [
        'Большой оазисный водоём Ибн-Ида',
        'landmark',
        'edge',
        'Открытый ступенчатый каменный колодец-водоём и финиковые каналы западного оазиса.',
      ],
    ],
  }),

  2995: ({ bg }) => ({
    name: 'Касмирир',
    hills: true,
    rocky: true,
    forest: 0.025,
    citadelName: 'Табунный ряд',
    grow: {
      type: 'hill',
      houses: 168,
      outside: 0,
      axis: bg.axis ?? 75,
      roads: 2,
      stretch: 1.75,
    },
    districts: [
      'Верблюжьи загоны',
      'Конные дворы',
      'Ярмарка верховых животных',
      'Шорные мастерские',
      'Горный посад',
      'Вьючный уступ',
    ],
    landmarks: [
      [
        'Ярмарка верховых животных и загоны',
        'landmark',
        'plaza',
        'Обширные верблюжьи и конные загоны с поилками, навесами и торгами упряжи для обеих армий.',
      ],
      [
        'Шорный двор и конюшни',
        'landmark',
        'edge',
        'Каменно-глиняные конюшни, седельные ряды и коновязи на горном склоне.',
      ],
    ],
  }),

  3034: ({ bg }) => ({
    name: 'Хазманан',
    hills: false,
    rocky: false,
    forest: 0.045,
    land: '#d2bb88',
    citadelName: 'Сердце Кара-Тепе',
    grow: {
      type: 'road',
      houses: 207,
      outside: 0.3,
      axis: bg.axis ?? 230,
      roads: 3,
      stretch: 1.5,
    },
    districts: [
      'Сердце Кара-Тепе',
      'Очаг Молчаливой хутбы',
      'Двор западных лучников',
      'Старый кяриз',
      'Глиняный посад',
      'Западный тракт',
    ],
    landmarks: [
      [
        'Очаг Молчаливой хутбы',
        'temple',
        'temple',
        'Древний памятный очаг Пророка 233 г. и особое святилище-медресе Кара-Тепе. Крестов нет.',
      ],
      [
        'Двор западных лучников Кара-Тепе',
        'landmark',
        'plaza',
        'Укреплённый соборный двор на площади, где собираются западные лучники и не звучит имя шейха.',
      ],
    ],
  }),

  3186: ({ bg }) => ({
    // coastal=true, НО waterNear=false — строго БЕЗ моря, строим как речной горный город!
    name: 'Касманаш',
    hills: true,
    rocky: false,
    forest: 0.035,
    citadelName: 'Речная застава Касманаша',
    grow: {
      type: 'river',
      houses: 188,
      outside: 0.3,
      axis: bg.axis ?? 190,
      roads: 3,
      water: bg.water ?? 16,
      stretch: 1.5,
    },
    districts: [
      '~Речной брод',
      '~Горный берег',
      'Скотные пастбища',
      'Юго-западная застава',
      'Тракт на Эль-Амур',
      'Каменный посад',
    ],
    landmarks: [
      [
        'Пограничная застава Касманаша',
        'landmark',
        'plaza',
        'Укреплённый скотный и караульный двор у реки на границе с Эль-Амуром.',
      ],
      [
        'Речной мост и мельница',
        'landmark',
        'river',
        'Каменные устои переправы и водяная мельница на горной реке.',
      ],
    ],
  }),

  // 5 замков (castle, все t=4)
  2804: ({ bg }) => ({
    name: 'Захджаран',
    hills: true,
    rocky: true,
    forest: 0.02,
    citadelName: 'Касба I Горного полка',
    grow: {
      type: 'castle',
      houses: 110,
      outside: 0.25,
      axis: bg.axis ?? 85,
      roads: 2,
      stretch: 1.48,
    },
    districts: ['Плац I Горного полка', 'Кростфордский тракт', 'Каменный посад', 'Степной край'],
    landmarks: [
      [
        'Замок-касба Захджаран',
        'castle',
        'citadel',
        'Передовая горная касба I Горного полка на тракте в Кростфорд с зубчатыми базальтовыми башнями.',
      ],
      [
        'Караульный двор перевала',
        'landmark',
        'plaza',
        'Гарнизонные склады, конюшни и место сбора Немой хутбы перед выходом на тракт.',
      ],
    ],
  }),

  2867: ({ bg, why }) => {
    const riv = riverFromWhy(why)
    return {
      name: 'Расара',
      hills: true,
      rocky: false,
      forest: 0.025,
      citadelName: 'Замок Расара',
      grow: {
        type: 'castle',
        houses: 92,
        outside: 0.25,
        axis: riv ? riv.axis : bg.axis ?? 345,
        roads: 2,
        stretch: 1.45,
      },
      districts: ['Соляной узел', 'Речная дорога на Дахабид', 'Степной посад', 'Оазисный въезд'],
      landmarks: [
        [
          'Замок-касба Расара',
          'castle',
          'citadel',
          'Степной каменный замок у речной переправы, запирающий путь между Дахабидом и западными оазисами.',
        ],
        [
          'Соляной караванный двор',
          'landmark',
          'plaza',
          'Укреплённый перевалочный соляной двор с навесами и колодцем для степных обозов.',
        ],
      ],
    }
  },

  3078: ({ bg }) => ({
    name: 'Дабирур',
    hills: true,
    rocky: true,
    forest: 0.02,
    citadelName: 'Медная касба Дабирура',
    grow: {
      type: 'castle',
      houses: 76,
      outside: 0.25,
      axis: bg.axis ?? 165,
      roads: 2,
      stretch: 1.46,
    },
    districts: ['Перевал Офира', 'Медные штольни', 'Горный посад', 'Каменный спуск'],
    landmarks: [
      [
        'Замок-касба Дабирур',
        'castle',
        'citadel',
        'Горная крепость над перевалом, сторожащая подступы к Офиру и медные копи к югу от столицы.',
      ],
      [
        'Медный рудник у перевала',
        'landmark',
        'plaza',
        'Рудные дворы, плавильные ямы и слитки черновой меди под охраной гарнизона.',
      ],
    ],
  }),

  3134: ({ bg }) => ({
    name: 'Сидмирид',
    hills: true,
    rocky: true,
    forest: 0.02,
    citadelName: 'Железный форт Сидмирид',
    grow: {
      type: 'castle',
      houses: 116,
      outside: 0.25,
      axis: bg.axis ?? 160,
      roads: 3,
      stretch: 1.48,
    },
    districts: ['Железная башня', 'Двор Чёрных песков', 'Южный посад', 'Кяризный спуск'],
    landmarks: [
      [
        'Замок-касба Сидмирид',
        'castle',
        'citadel',
        'Суровый железный замок из тёмного базальта у южной кромки страны — оплот мятежа Чёрных песков.',
      ],
      [
        'Минбар Чёрных песков',
        'temple',
        'plaza',
        'Открытый базальтовый минбар и двор проповеди на площади мятежной крепости. Крестов нет.',
      ],
    ],
  }),

  3187: ({ bg }) => ({
    name: 'Кармирур',
    hills: true,
    rocky: true,
    forest: 0.02,
    citadelName: 'Медный форт Кармирур',
    grow: {
      type: 'castle',
      houses: 88,
      outside: 0.25,
      axis: bg.axis ?? 350,
      roads: 2,
      stretch: 1.45,
    },
    districts: ['Медный бастион', 'Плавильный край', 'Пограничный посад', 'Тракт Эль-Амура'],
    landmarks: [
      [
        'Замок-касба Кармирур',
        'castle',
        'citadel',
        'Медная горная твердыня на юго-западной границе с Эль-Амуром с медной обшивкой ворот.',
      ],
      [
        'Медноплавильный двор',
        'landmark',
        'plaza',
        'Литейные печи и штабеля медных чушек у площади приграничной крепости.',
      ],
    ],
  }),

  // 2 сторожевые башни (tower, t=2, через castle houses=48..54, без крестов)
  2906: ({ bg }) => ({
    name: 'Хазаш',
    hills: false,
    rocky: false,
    forest: 0.025,
    citadelName: 'Башня Хазаш',
    grow: {
      type: 'castle',
      houses: 52,
      outside: 0.2,
      axis: bg.axis ?? 325,
      roads: 2,
      stretch: 1.45,
    },
    districts: ['Дозорный тракт', 'Караванный двор', 'Восточная застава', 'Степной посад'],
    landmarks: [
      [
        'Дозорная башня-цитадель Хазаш',
        'tower',
        'citadel',
        'Пустынная сторожевая башня на тракте с сигнальным огнём на кровле и базальтовым цоколем. Крестов нет.',
      ],
      [
        'Караванный привал у заставы',
        'landmark',
        'plaza',
        'Стоянка гонцов и караванов у подножия дозорной башни с колодцем и навесом.',
      ],
    ],
  }),

  3122: ({ bg }) => ({
    name: 'Мазум',
    hills: false,
    rocky: false,
    forest: 0.025,
    citadelName: 'Башня Мазум',
    grow: {
      type: 'castle',
      houses: 48,
      outside: 0.2,
      axis: bg.axis ?? 205,
      roads: 3,
      stretch: 1.45,
    },
    districts: ['Перекрёсток трёх дорог', 'Дозорный двор', 'Южный тракт', 'Кяризный край'],
    landmarks: [
      [
        'Сигнальная башня-цитадель Мазум',
        'tower',
        'citadel',
        'Перекрёстная сигнальная башня Джаки с маячной жаровней, подающая световые вести по южным трактам. Крестов нет.',
      ],
      [
        'Караванный привал на развилке',
        'landmark',
        'plaza',
        'Перевалочный двор и колодец на перекрёстке караванных дорог под сенью башни.',
      ],
    ],
  }),

  // 5 храмовых центров (temple — Дом Тьмы / Налла, shrine, БЕЗ КРЕСТОВ!)
  2930: ({ bg }) => ({
    name: 'Эль-Лифум',
    hills: false,
    rocky: false,
    forest: 0.075,
    land: '#cdb984',
    citadelName: 'Обитель Эль-Лифума',
    grow: {
      type: 'shrine',
      houses: 69,
      outside: 0,
      axis: bg.axis ?? 195,
      roads: 2,
      shrineGap: 42,
    },
    districts: ['Роща переписчиков', 'Оазисный источник', 'Кельи свитков', 'Паломничий ряд'],
    landmarks: [
      [
        'Обитель переписчиков Эль-Лифума',
        'temple',
        'temple',
        'Обитель переписчиков свитков Дома Тьмы в финиковой роще с купольной мечетью и медными лампами. Крестов нет.',
      ],
      [
        'Оазисный источник паломников',
        'landmark',
        'plaza',
        'Чистый каменный источник под финиковыми пальмами на пути в западную обитель.',
      ],
    ],
  }),

  2987: ({ bg }) => ({
    name: 'Мазия',
    hills: false,
    rocky: false,
    forest: 0.055,
    land: '#d1ba88',
    citadelName: 'Соборная обитель улемов',
    grow: {
      type: 'shrine',
      houses: 155,
      outside: 0,
      axis: bg.axis ?? 230,
      roads: 2,
      shrineGap: 45,
    },
    districts: ['Двор улемов', 'Хранилище тафсиров', 'Медресе Наллы', 'Паломничий посад', 'Кяризный сад'],
    landmarks: [
      [
        'Соборная мечеть улемов Мазии',
        'temple',
        'temple',
        'Главный богословский собор улемов Дома Тьмы и хранилище судебных тафсиров с двумя куполами и минаретом. Крестов нет.',
      ],
      [
        'Кяризный колодец учёных',
        'landmark',
        'plaza',
        'Крытый кяризный колодец с медными лампами на площади перед собором улемов.',
      ],
    ],
  }),

  2999: ({ bg }) => ({
    name: 'Ас-Зирир',
    hills: false,
    rocky: false,
    forest: 0.045,
    citadelName: 'Святыня Ас-Зирира',
    grow: {
      type: 'shrine',
      houses: 67,
      outside: 0,
      axis: bg.axis ?? 15,
      roads: 2,
      shrineGap: 42,
    },
    districts: ['Целительный кяриз', 'Странноприимный ряд', 'Степная обитель', 'Двор омовений'],
    landmarks: [
      [
        'Святилище и кяриз Ас-Зирира',
        'temple',
        'temple',
        'Степная святыня Наллы над подземным целительным кяризным резервуаром со ступенчатой аркадой. Крестов нет.',
      ],
      [
        'Караванный привал паломников',
        'landmark',
        'plaza',
        'Приют для путников и паломников, идущих к целительным водам Ас-Зирира.',
      ],
    ],
  }),

  3104: ({ bg }) => ({
    name: 'Шакараур',
    hills: true,
    rocky: true,
    forest: 0.035,
    citadelName: 'Обитель стражи Шархана',
    grow: {
      type: 'shrine',
      houses: 101,
      outside: 0,
      axis: bg.axis ?? 230,
      roads: 2,
      shrineGap: 44,
    },
    districts: ['Базальтовая обитель', 'Улица тайной стражи', 'Каменный спуск', 'Приречный ряд'],
    landmarks: [
      [
        'Каменная мечеть Тьмы Шакараур',
        'temple',
        'temple',
        'Древняя темнокаменная мечеть из вулканического базальта, где хранят предания о тайной страже Шархана. Крестов нет.',
      ],
      [
        'Бадгирный двор обители',
        'landmark',
        'plaza',
        'Каменный двор у дороги с ветроловками и лампами для пришедших из Каслифана.',
      ],
    ],
  }),

  3171: ({ bg }) => ({
    name: 'Мазджарет',
    hills: true,
    rocky: true,
    forest: 0.02,
    citadelName: 'Нагорный рибат Мазджарета',
    grow: {
      type: 'shrine',
      houses: 97,
      outside: 0,
      axis: bg.axis ?? 80,
      roads: 2,
      shrineGap: 44,
    },
    districts: ['Укреплённый рибат', 'Нагорный приют', 'Каменные кельи', 'Караульный тракт'],
    landmarks: [
      [
        'Горный рибат Мазджарета',
        'temple',
        'temple',
        'Укреплённая нагорная обитель-рибат Дома Тьмы из охристого известняка и чёрного базальта. Крестов нет.',
      ],
      [
        'Кяризный колодец рибата',
        'landmark',
        'plaza',
        'Глубокий нагорный кяризный колодец и двор у ворот обители.',
      ],
    ],
  }),
}

// ---------- Главная точка входа specFor ----------

/**
 * Возвращает спецификацию 2D-плана любого из 98 поселений Джаки для city-organic.mjs.
 * @param {object} p Провинция из world.json / jaka-provs.json
 * @param {object} baseGrow Базовый grow от city-grow.mjs
 * @param {object} meta Дополнительный контекст ({ slug, capital, place, why, world })
 */
export function specFor(p, baseGrow = {}, meta = {}) {
  if (!p) return null

  const slug = meta.slug || p.slug || p.name || 'jaka'
  const why = meta.why ?? p.why ?? ''
  const bg = baseGrow && Object.keys(baseGrow).length ? baseGrow : p.autoGrow || {}

  // 1. Столица 3061 Каслифан — дорожный зазор учитывается уже при расстановке рядов.
  if (p.id === 3061 || slug === 'kaslifan') {
    return {
      name: 'Каслифан',
      style: STYLE,
      hills: true,
      rocky: true,
      forest: 0.03,
      land: '#ccb488',
      roof: JAKA_ROOF,
      citadelName: 'Цитадель Аль-Марсад',
      grow: {
        type: 'castle',
        houses: 1080,
        outside: 0.27,
        axis: bg.axis ?? 320,
        roads: 3,
        stretch: 1.48,
        templeAngle: -0.95,
        plazaAngle: 0.22,
        alignRoadClearance: true,
      },
      districts: KASLIFAN_DISTRICTS,
      landmarks: KASLIFAN_LANDMARKS,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  const seed = hashStr(slug)
  const bio = bioOf(p, why, seed)
  const stype = p.settlement?.type || p.type || 'village'

  // 2. Все прочие именные поселения (Дахабид, 3 порта, 6 городков, 5 замков, 2 башни, 5 обителей)
  const namedFactory = NAMED_SPECS[p.id]
  if (namedFactory) {
    const cfg = namedFactory({ p, bg, why, bio, seed })
    return {
      name: cfg.name ?? p.name,
      style: STYLE,
      hills: cfg.hills ?? bio.hills,
      rocky: cfg.rocky ?? bio.rocky,
      forest: cfg.forest ?? bio.forest,
      land: cfg.land ?? bio.land,
      roof: JAKA_ROOF,
      citadelName: cfg.citadelName,
      grow: cfg.grow,
      districts: cfg.districts,
      landmarks: cfg.landmarks,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  // 3. 6 рыбацких сёл (fishing, px: 1, все waterNear=true)
  if (stype === 'fishing') {
    const axis = seaAxisFromWhy(why, bg.axis ?? seed % 360)
    const houses = 34 + (seed % 11) // 34..44
    const districts = [...pickList(FISHING_WET_POOL, 2, seed + 11), ...pickList(FISHING_DRY_POOL, 2, seed + 29)]
    const lm = pickOne(FISHING_LANDMARKS, seed + 3)

    return {
      name: p.name,
      style: STYLE,
      hills: bio.hills,
      rocky: bio.rocky,
      forest: bio.forest,
      land: bio.land,
      roof: JAKA_ROOF,
      citadelName: 'Соляная пристань',
      grow: {
        type: 'village',
        layout: 'fishing',
        houses,
        axis,
      },
      districts,
      landmarks: [lm],
      px: 1,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  // 4. 69 деревень (village, px: 1): waterNear -> берег/оазис, река -> axis реки, горы -> terrace/cluster/round
  // НИКОГДА layout: 'fishing' при waterNear=false, даже если coastal=true!
  const riv = riverFromWhy(why)
  const isCoastWater = isWaterNear(p, why) && seaAngleFromWhy(why) !== null
  let layout
  let axis

  if (isCoastWater) {
    layout = 'fishing'
    axis = seaAxisFromWhy(why, bg.axis ?? seed % 360)
  } else if (p.id === 3093) {
    // Касхаба: ровный горный уступ без перепада на одной дороге
    layout = 'street'
    axis = bg.axis ?? seed % 360
  } else {
    axis = riv ? riv.axis : bg.axis ?? seed % 360
    if (bio.terrain >= 4 || bio.drop >= 40) {
      layout = pickOne(['terrace', 'cluster', 'round'], seed)
    } else {
      layout = pickOne(['cluster', 'round', 'street', 'scatter'], seed)
    }
  }

  const houses = Math.max(32, Math.min(56, bg.houses ? Math.max(32, Math.min(54, bg.houses)) : 34 + (seed % 20)))

  const dryPool =
    bio.terrain <= 2
      ? [...VILLAGE_OASIS_POOL, ...VILLAGE_DRY_POOL]
      : [...VILLAGE_HIGHLAND_POOL, ...VILLAGE_DRY_POOL]

  const districts = isCoastWater
    ? [...pickList(FISHING_WET_POOL, 2, seed + 13), ...pickList(FISHING_DRY_POOL, 2, seed + 37)]
    : pickList(dryPool, 4, seed + 19)

  const lm = isCoastWater
    ? pickOne(FISHING_LANDMARKS, seed + 5)
    : bio.terrain <= 2
      ? pickOne([VILLAGE_LANDMARKS[0], VILLAGE_LANDMARKS[4], VILLAGE_LANDMARKS[5], VILLAGE_LANDMARKS[3]], seed + 7)
      : pickOne([VILLAGE_LANDMARKS[0], VILLAGE_LANDMARKS[1], VILLAGE_LANDMARKS[2], VILLAGE_LANDMARKS[3]], seed + 7)

  return {
    name: p.name,
    style: STYLE,
    hills: layout === 'terrace' ? true : bio.hills,
    rocky: bio.rocky,
    forest: bio.forest,
    land: bio.land,
    roof: JAKA_ROOF,
    citadelName: isCoastWater ? 'Береговой причал' : bio.terrain <= 2 ? 'Оазисный двор' : 'Двор кяриза',
    grow: {
      type: 'village',
      layout,
      houses,
      axis,
      ...(layout === 'terrace' ? { turns: 4, block: 20 } : {}),
    },
    districts,
    landmarks: [lm],
    px: 1,
    ...(meta.place ? { place: meta.place.id } : {}),
  }
}
