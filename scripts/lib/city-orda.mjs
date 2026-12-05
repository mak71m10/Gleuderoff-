// Конфиг 2D-планов всех 71 поселения Орды Красного Клыка (стиль 'orda').
export const STATE = 'Орда'
export const STYLE = 'orda'

const ORDA_LAND = '#c29874'
const ORDA_ROOF = ['#a4523b', '#8c4230', '#cf7954', '#5c3c2e', '#784836']
const ORDA_STONE_ROOF = ['#b8a48c', '#a4523b', '#9e8468', '#78624e', '#cf7954']
const ORDA_SALT_ROOF = ['#cf7954', '#a4523b', '#d9c698', '#8c4230', '#b89f78']
const ORDA_TIDE_ROOF = ['#a4523b', '#91b5aa', '#cf7954', '#5c3c2e', '#784836']

const RUGHULZOK_DISTRICTS = [
  'Терраса Клыка',
  'Глиняный спуск',
  'Ряд цистерн',
  'Загоны скота',
  'Стан караула',
  'Красный сырец',
  'Кочевой тракт',
  'Нижний торг',
]

const RUGHULZOK_LANDMARKS = [
  [
    'Палата общего счёта Красного Клыка',
    'assembly',
    'plaza',
    'Открытая площадка общего счёта под деревянными решётчатыми навесами со ступенчатой трибуной пяти кланов.',
  ],
  [
    'Великий храм Уктулалана',
    'temple',
    'temple',
    'Святилище Великого духа Света Уктулалана: кольцо алых стел и медная небесная чаша огня. Крестов нет.',
  ],
  [
    'Казармы и загоны Красного Клыка',
    'castle',
    'gate',
    'Укреплённый стан караула (1400 бойцов) и загоны степного скота и вьючных зверей у главных ворот.',
  ],
  [
    'Ставка и три цистерны Клыка',
    'landmark',
    'citadel',
    'Верхний водосборный бастион на склоне с тремя глубокими глинобитными цистернами дождя и сигнальным костром.',
  ],
]

const ORDA_VILLAGE_DRY = [
  'Красный сырец',
  'Дождевая цистерна',
  'Овечьи загоны',
  'Плетневый край',
  'Столб клана',
  'Караульная стоянка',
  'Очаг Уктулалана',
  'Каменный спуск',
  'Сухой выгон',
  'Пыльная околица',
  'Глиняный угол',
  'Тракт перегона',
]

const ORDA_RIVER_DRY = ['У речного брода', 'Речные садки', 'Водопой скота', 'Галька и глина']
const ORDA_FISHING_WET = ['~Вешала сушки рыбы', '~Лодочная бухта', '~Соляной берег', '~Причал обмена']
const ORDA_FISHING_DRY = ['Бочки и соль', 'Сетевой двор', 'Глиняный уступ', 'Рыбацкий сход']

const hashStr = (s) => [...String(s || 'orda')].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7)

function pickN(list, n, seed) {
  const arr = [...list]
  let h = seed >>> 0
  for (let i = arr.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0
    const j = h % (i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr.slice(0, n)
}

function seaInfoFromWhy(why) {
  const m = /море\s+(-?\d+)°(?:\s+в\s+(\d+))?/.exec(String(why || ''))
  if (!m) return null
  return { angle: Number(m[1]), dist: m[2] ? Number(m[2]) : 24 }
}

function seaAxisFromWhy(why, fallback = 0) {
  const s = seaInfoFromWhy(why)
  if (!s) return fallback
  return (((s.angle - 90) % 360) + 360) % 360
}

function reliefDrop(why) {
  const m = /перепад\s+(\d+)/i.exec(String(why || ''))
  return m ? Number(m[1]) : 0
}

function isWaterNear(p, why) {
  if (typeof p?.waterNear === 'boolean') return p.waterNear
  const s = seaInfoFromWhy(why)
  return !!(s && s.dist <= 24)
}

function buildVillageDistricts(seed, { fishing = false, river = false } = {}) {
  if (fishing) {
    return [...pickN(ORDA_FISHING_WET, 2, seed + 13), ...pickN(ORDA_FISHING_DRY, 3, seed + 29)]
  }
  const lead = river ? pickN(ORDA_RIVER_DRY, 2, seed + 7) : []
  const rest = pickN(ORDA_VILLAGE_DRY, 5 - lead.length, seed + 19)
  return [...lead, ...rest]
}

/** Спецификации именных и ключевых поселений Орды (3 столицы кланов, 2 порта, форт, 3 городка, 3 святилища). */
const NAMED_SPECS = {
  // ---- 3 столицы больших кланов (city) ----
  3184: (baseGrow) => ({
    name: 'Ногул-Гор',
    hills: true,
    rocky: true,
    forest: 0.015,
    roof: ORDA_STONE_ROOF,
    citadelName: 'Плато Каменщиков',
    grow: {
      ...baseGrow,
      type: 'cross',
      houses: Math.max(540, baseGrow.houses ?? 579),
      outside: 0.35,
      axis: baseGrow.axis ?? 0,
      dirs: baseGrow.dirs ?? [0, 225, 75],
      roads: Math.max(3, baseGrow.roads ?? 3),
      stretch: 1.48,
      plazaAngle: 0.2,
      templeAngle: -1.15,
    },
    districts: [
      'Плато цистерн',
      'Каменотёсный уступ',
      'Двор Авги',
      'Сырой водосбор',
      'Загоны плато',
      'Караул Сухого Камня',
      'Охряный ряд',
      'Восточный спуск',
    ],
    landmarks: [
      [
        'Палата каменщиков и цистерны плато',
        'assembly',
        'plaza',
        'Водосборные каменные цистерны клана Сухой Камень на плато с подземными жёлобами, бежевым песчаником и чертёжным столом.',
      ],
      [
        'Каменотёсный двор Ногул-Гора',
        'landmark',
        'edge',
        'Каменоломни бежево-охристого песчаника, уступы резки плит, вороты и штабеля тёсаных блоков.',
      ],
      [
        'Святилище Уктулалана на плато',
        'temple',
        'temple',
        'Открытый круг бежево-красного песчаника с древней каменной мерильной чашей и солнечными стелами. Крестов нет.',
      ],
      [
        'Казармы Сухого Камня',
        'castle',
        'gate',
        'Укреплённый стан караула Сухого Камня (1050 бойцов) из тёсаного камня и красной глины у северного тракта.',
      ],
    ],
  }),

  3247: (baseGrow) => ({
    name: 'Закок-Дум',
    hills: true,
    rocky: false,
    forest: 0.015,
    roof: ORDA_SALT_ROOF,
    citadelName: 'Соляной двор Коры',
    grow: {
      ...baseGrow,
      type: 'road',
      houses: Math.max(600, baseGrow.houses ?? 642),
      outside: 0.35,
      axis: baseGrow.axis ?? 285,
      roads: Math.max(3, baseGrow.roads ?? 2),
      stretch: 1.55,
      plazaAngle: 0.2,
      templeAngle: -1.1,
    },
    districts: [
      'Тёплые солеварни',
      'Весовой двор',
      'Ряд соляных слитков',
      'Западный караван',
      'Сушильные травы',
      'Караул Белой Соли',
      'Глиняный посад',
      'Солёная слобода',
    ],
    landmarks: [
      [
        'Весовая палата Белой Соли',
        'assembly',
        'plaza',
        'Большой караванный весовой двор клана Белая Соль с коромысловыми весами, штабелями соляных слитков и доской договоров.',
      ],
      [
        'Солеварни Белой Соли',
        'landmark',
        'edge',
        'Тёплые испарительные чаны-варницы в глиняных бортах с белой солью, дымящие топки и пирамидки соляных чеков.',
      ],
      [
        'Святилище Солнечной Соли Уктулалана',
        'temple',
        'temple',
        'Степное святилище с каменной мерильной чашей, соляными стелами и медными жаровнями. Крестов нет.',
      ],
      [
        'Казармы Белой Соли',
        'castle',
        'gate',
        'Укреплённый стан караула Белой Соли (900 бойцов) и склад дорожной соли у западного караванного тракта.',
      ],
    ],
  }),

  3334: (baseGrow) => ({
    name: 'Таргукмар',
    hills: true,
    rocky: true,
    forest: 0.02,
    roof: ORDA_ROOF,
    citadelName: 'Стойбище Длинного Следа',
    grow: {
      ...baseGrow,
      type: 'hill',
      houses: Math.max(680, baseGrow.houses ?? 729),
      outside: 0,
      axis: baseGrow.axis ?? 140,
      roads: 2,
      stretch: 2.35,
      plazaAngle: 0.22,
      templeAngle: -0.95,
    },
    districts: [
      'Большие загоны скота',
      'Конский ряд',
      'Волчий караул',
      'Двусторонние столбы',
      'Овсяный торг',
      'Трактовая застава',
      'Шорный уступ',
      'Дальний перегон',
    ],
    landmarks: [
      [
        'Загоны и палата Длинного Следа',
        'assembly',
        'plaza',
        'Гигантские загоны вьючного скота, степных коней и сторожевых волков с двусторонними дорожными столбами и мерой овса.',
      ],
      [
        'Святилище перегона Уктулалана',
        'temple',
        'temple',
        'Дорожное святилище путников с каменной мерильной чашей и обетными стелами. Крестов нет.',
      ],
      [
        'Казармы и застава Волчьего караула',
        'castle',
        'gate',
        'Трактовая застава Волчьего караула Длинного Следа (950 бойцов) с двусторонними указателями перегона.',
      ],
    ],
  }),

  // ---- 2 порта (port, waterNear=true, ось моря) ----
  2964: (baseGrow, meta) => ({
    name: 'Дрогул-Ухт',
    hills: true,
    rocky: true,
    forest: 0.04,
    roof: ORDA_TIDE_ROOF,
    citadelName: 'Гавань Солёного Весла',
    grow: {
      ...baseGrow,
      type: 'port',
      houses: Math.max(390, baseGrow.houses ?? 405),
      outside: 0.32,
      axis: seaAxisFromWhy(meta.why, baseGrow.axis ?? 130),
      roads: 3,
      stretch: 1.48,
      plazaAngle: 0.16,
    },
    districts: [
      '~Гавань Пяти Лодок',
      '~Причалы Солёного Весла',
      '~Сушильные козлы',
      'Склады Рухи',
      'Двор лоцмана Ула',
      'Береговой караул',
      'Скальный спуск',
      'Соляной торг',
    ],
    landmarks: [
      [
        'Верфь и пристань Пяти Лодок',
        'landmark',
        'water',
        'Скалистая бухта и пристань Солёного Весла с пятью сторожевыми лодками на слипе и причальной доской учёта улова, пошлин и пропавших моряков.',
      ],
      [
        'Палата гаванного счёта',
        'assembly',
        'plaza',
        'Контора берегового счёта Солёного Весла, где хранят лоцманские списки, вымпелы соседей и доли хозяев лодок.',
      ],
      [
        'Казармы берегового караула',
        'castle',
        'gate',
        'Укреплённый стан берегового караула Солёного Весла (700 бойцов) и склады сушёной рыбы и зерна.',
      ],
    ],
  }),

  3232: (baseGrow, meta) => ({
    name: 'Ногаг-Гор',
    hills: false,
    rocky: false,
    forest: 0.02,
    roof: ORDA_SALT_ROOF,
    citadelName: 'Соляная пристань',
    grow: {
      ...baseGrow,
      type: 'port',
      houses: Math.max(350, baseGrow.houses ?? 372),
      outside: 0.32,
      axis: seaAxisFromWhy(meta.why, baseGrow.axis ?? 80),
      roads: 3,
      stretch: 1.5,
      plazaAngle: 0.18,
    },
    districts: [
      '~Соляные причалы',
      '~Лодочные сараи',
      '~Солончаковая отмель',
      'Склады Белой Соли',
      'Двор погрузки',
      'Караванный спуск',
      'Соляной посад',
      'Окраинные загоны',
    ],
    landmarks: [
      [
        'Соляные склады и причалы Ногаг-Гора',
        'landmark',
        'water',
        'Плоские песчано-солончаковые причалы, крытые лодочные сараи и соляные склады на берегу.',
      ],
      [
        'Палата берегового торга',
        'assembly',
        'plaza',
        'Открытый торговый двор обмена степной соли и вьючного корма на рыбу и привозное зерно.',
      ],
    ],
  }),

  // ---- Береговой мысовой форт без воды в 2D (coastal=true, waterNear=false) ----
  3221: (baseGrow) => ({
    name: 'Закар-Ухт',
    hills: true,
    rocky: true,
    forest: 0.02,
    roof: ORDA_STONE_ROOF,
    citadelName: 'Мысовой форт Закар-Ухт',
    gen: { walls: 1, citadel: 1, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      ...baseGrow,
      type: 'castle',
      houses: Math.max(120, baseGrow.houses ?? 122),
      outside: 0.25,
      axis: baseGrow.axis ?? 95,
      roads: 2,
      stretch: 1.48,
    },
    districts: [
      'Мысовой гарнизон',
      'Смена Ногул-Гора',
      'Контрфорсный вал',
      'Оружейный двор',
      'Загоны разъезда',
      'Нижний тракт',
    ],
    landmarks: [
      [
        'Ставка мысового форта Закар-Ухт',
        'castle',
        'citadel',
        'Дозорный мысовой форт с вахтой каменщиков Ногул-Гора, наклонными песчаниковыми контрфорсами, цистерной и сигнальной башней.',
      ],
    ],
  }),

  // ---- 3 городка (town, t=6) ----
  3098: (baseGrow) => ({
    name: 'Каргаг-Дум',
    hills: true,
    rocky: true,
    forest: 0.03,
    roof: ORDA_ROOF,
    citadelName: 'Сторожа переправы',
    grow: {
      ...baseGrow,
      type: 'river',
      houses: Math.max(150, baseGrow.houses ?? 100),
      outside: 0.3,
      axis: baseGrow.axis ?? 85,
      roads: 3,
      water: baseGrow.water ?? 14,
      stretch: 1.5,
    },
    districts: [
      '~Речная переправа',
      '~Садки у брода',
      'Караванный подъезд',
      'Соляные склады',
      'Загоны у моста',
      'Горный посад',
    ],
    landmarks: [
      [
        'Застава переправы и речные садки',
        'landmark',
        'river',
        'Переправа через горную реку с дозорной заставой, караванным бродом и деревянными речными садками.',
      ],
      [
        'Палата брода и торга',
        'assembly',
        'plaza',
        'Торговый двор у моста через реку: мерная чаша, весы корма и навесы возчиков.',
      ],
    ],
  }),

  3293: (baseGrow) => ({
    name: 'Таргург-Зок',
    hills: true,
    rocky: true,
    forest: 0.02,
    roof: ORDA_ROOF,
    citadelName: 'Разъезд Таргург-Зока',
    grow: {
      ...baseGrow,
      type: 'road',
      houses: Math.max(124, baseGrow.houses ?? 124),
      outside: 0.3,
      axis: baseGrow.axis ?? 85,
      roads: 2,
      stretch: 1.55,
    },
    districts: [
      'Постовой разъезд',
      'Соляно-мясные склады',
      'Дорожный стан',
      'Загоны перегона',
      'Красный тракт',
      'Южный спуск',
    ],
    landmarks: [
      [
        'Соляно-мясные склады разъезда',
        'landmark',
        'plaza',
        'Крытые глинобитные амбары солонины, сушёного мяса и вьючной соли на постовом разъезде.',
      ],
      [
        'Постовой разъезд и дозор',
        'landmark',
        'gate',
        'Дорожный пост с коновязью, двусторонним указателем клана и жаровней.',
      ],
    ],
  }),

  3335: (baseGrow) => ({
    name: 'Вугук',
    hills: true,
    rocky: false,
    forest: 0.02,
    roof: ORDA_ROOF,
    citadelName: 'Развилка трёх трактов',
    gen: { walls: 1, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      ...baseGrow,
      type: 'cross',
      houses: Math.max(166, baseGrow.houses ?? 166),
      outside: 0.35,
      axis: baseGrow.axis ?? 255,
      dirs: [0, 135, 240],
      roads: 3,
      stretch: 1.48,
    },
    districts: [
      'Узел трёх трактов',
      'Караванный разъезд',
      'Загоны вьючных',
      'Сенной торг',
      'Сухой колодец',
      'Соляной посад',
    ],
    landmarks: [
      [
        'Палата перекрёстка трёх трактов',
        'assembly',
        'plaza',
        'Сухой трактовый узел степных дорог с мерой корма, поилкой для коней и двусторонними дорожными столбами.',
      ],
      [
        'Склады сухого тракта',
        'landmark',
        'gate',
        'Глинобитные склады фуража, соли и кувшинов воды у развилки трёх дорог.',
      ],
    ],
  }),

  // ---- 3 святилища Уктулалана (temple -> shrine, БЕЗ крестов) ----
  3211: (baseGrow) => ({
    name: 'Ругхук-Гор',
    hills: true,
    rocky: true,
    forest: 0.02,
    roof: ORDA_ROOF,
    citadelName: 'Священный круг Чаши',
    grow: {
      ...baseGrow,
      type: 'shrine',
      houses: Math.max(66, baseGrow.houses ?? 66),
      outside: 0,
      axis: baseGrow.axis ?? 90,
      roads: 2,
      stretch: 1.65,
    },
    districts: [
      'Круг Мерной Чаши',
      'Кельи свидетелей',
      'Каменные стелы',
      'Паломничий спуск',
      'Двор поминальных книг',
    ],
    landmarks: [
      [
        'Святилище Древней Мерной Чаши',
        'temple',
        'temple',
        'Скальное святилище с древней каменной мерильной чашей в центре священного круга стел и огней Уктулалана. Крестов нет.',
      ],
    ],
  }),

  3372: (baseGrow) => ({
    name: 'Угрул-Зок',
    hills: true,
    rocky: false,
    forest: 0.02,
    roof: ORDA_ROOF,
    citadelName: 'Святилище Огненных Стел',
    grow: {
      ...baseGrow,
      type: 'shrine',
      houses: Math.max(85, baseGrow.houses ?? 85),
      outside: 0,
      axis: baseGrow.axis ?? 355,
      roads: Math.max(3, baseGrow.roads ?? 3),
      stretch: 1.65,
    },
    districts: [
      'Круг Огненных Стел',
      'Очаг Уктулалана',
      'Степной приют',
      'Кольцо паломников',
      'Тракт трёх дорог',
    ],
    landmarks: [
      [
        'Святилище Огненных Стел Уктулалана',
        'temple',
        'temple',
        'Степное святилище огненных стел красного песчаника с каменной мерильной чашей и медными жаровнями. Крестов нет.',
      ],
    ],
  }),

  3414: (baseGrow) => ({
    name: 'Таргош',
    hills: true,
    rocky: false,
    forest: 0.03,
    roof: ORDA_ROOF,
    citadelName: 'Обитель Солнечных Чаш',
    grow: {
      ...baseGrow,
      type: 'shrine',
      houses: Math.max(56, baseGrow.houses ?? 56),
      outside: 0,
      axis: baseGrow.axis ?? 50,
      roads: 2,
      stretch: 1.65,
    },
    districts: [
      'Обитель Солнечных Чаш',
      'Двор омовений',
      'Стелы у переправы',
      'Приют путников',
      'Береговая дорога',
    ],
    landmarks: [
      [
        'Обитель омовений и солнечных чаш',
        'temple',
        'temple',
        'Приречная обитель Уктулалана с каменной мерильной чашей омовений, солнечными чашами и стелами. Крестов нет.',
      ],
    ],
  }),
}

const SLUG_TO_ID = {
  nogulgor: 3184,
  zakokdum: 3247,
  targukmar: 3334,
  droguluht: 2964,
  nogaggor: 3232,
  zakaruht: 3221,
  kargagdum: 3098,
  targurgzok: 3293,
  vuguk: 3335,
  rughukgor: 3211,
  ugrulzok: 3372,
  targosh: 3414,
}

/** Возвращает спеку 2D-плана любого из 71 поселения Орды. */
export function specFor(p, baseGrow = {}, meta = {}) {
  if (!p) return null

  // Эталонная столица 3086 Ругхул-Зок (сохранена полностью без изменений)
  if (p.id === 3086 || meta.slug === 'rughulzok') {
    return {
      name: 'Ругхул-Зок',
      style: STYLE,
      hills: true,
      rocky: true,
      forest: 0.02,
      land: ORDA_LAND,
      roof: ORDA_ROOF,
      citadelName: 'Холм Трёх Цистерн',
      grow: {
        type: 'castle',
        houses: 860,
        outside: 0.34,
        axis: baseGrow?.axis ?? 180,
        roads: 3,
        stretch: 1.52,
        templeAngle: -0.9,
        plazaAngle: 0.22,
      },
      districts: RUGHULZOK_DISTRICTS,
      landmarks: RUGHULZOK_LANDMARKS,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  const specialId = NAMED_SPECS[p.id] ? p.id : SLUG_TO_ID[meta.slug]
  if (specialId && NAMED_SPECS[specialId]) {
    const cfg = NAMED_SPECS[specialId](baseGrow || {}, meta)
    return {
      style: STYLE,
      land: ORDA_LAND,
      ...cfg,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  const stType = p.settlement?.type || p.type || 'village'
  const seed = hashStr(meta.slug || p.name || p.id)
  const why = meta.why || ''
  const sea = seaInfoFromWhy(why)
  const waterNear = isWaterNear(p, why)
  const riverNear = /река\s+ось/i.test(why)
  const drop = reliefDrop(why)

  // ---- 5 рыбацких посёлков (fishing, ВСЕ с waterNear=true, px=1) ----
  if (stType === 'fishing') {
    return {
      name: p.name,
      style: STYLE,
      hills: true,
      rocky: true,
      forest: 0.03,
      land: ORDA_LAND,
      roof: ORDA_ROOF,
      citadelName: 'Рыбацкий сход',
      px: 1,
      gen: { walls: 0, citadel: 0, coast: 1, river: 0, plaza: 1, temple: 0 },
      grow: {
        type: 'village',
        layout: 'fishing',
        houses: Math.max(44, Math.min(60, (baseGrow?.houses ?? 28) + 18)),
        axis: seaAxisFromWhy(why, baseGrow?.axis ?? 0),
        stretch: 2.3,
      },
      districts: buildVillageDistricts(seed, { fishing: true }),
      landmarks: [],
    }
  }

  // ---- 53 деревни (px=1, land='#c29874', горный/степной/прибрежный рельеф; НИКОГДА fishing при waterNear=false!) ----
  const mountain = (p.terrain ?? 0) >= 4
  const coastalFishing = waterNear && (sea ? sea.dist <= 20 || drop < 40 : false)
  let layout
  if (coastalFishing) {
    layout = 'fishing'
  } else if (drop >= 45 || (mountain && drop >= 20 && seed % 2 === 0) || ((p.terrain ?? 0) >= 6 && drop >= 25)) {
    layout = 'terrace'
  } else {
    layout = seed % 3 === 1 ? 'round' : 'cluster'
  }

  const houses = Math.max(46, Math.min(60, (baseGrow?.houses ?? 32) + 18))
  const axis = layout === 'fishing' ? seaAxisFromWhy(why, baseGrow?.axis ?? seed % 180) : baseGrow?.axis ?? seed % 180

  return {
    name: p.name,
    style: STYLE,
    hills: mountain,
    rocky: mountain,
    forest: +(0.015 + (seed % 3) * 0.005).toFixed(3),
    land: ORDA_LAND,
    roof: ORDA_ROOF,
    citadelName: layout === 'fishing' ? 'Рыбацкий сход' : 'Двор очага',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: layout === 'fishing' ? 1 : 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout,
      houses,
      axis,
      ...(layout === 'terrace' ? { stretch: 2.0, block: 20 } : layout === 'cluster' ? { stretch: 1.35 } : layout === 'fishing' ? { stretch: 2.3 } : { stretch: 1 }),
    },
    districts: buildVillageDistricts(seed, { fishing: layout === 'fishing', river: riverNear }),
    landmarks: [],
    ...(meta.place ? { place: meta.place.id } : {}),
  }
}
