export const STATE = 'Церковь Тьмы'
export const STYLE = 'dctm'

const DC_ROOF = ['#7a5438', '#68442c', '#886042', '#593c28', '#3e353e']

const DC_DRY = [
  'Двор Покровов', 'Глинобитный посад', 'Бурый ряд', 'Караванный конец',
  'Соляной ряд', 'Резчицкий двор', 'Меняльный конец', 'Руинная сторона',
  'Тихий квартал', 'Водоносный двор', 'Гончарный конец', 'Масочный ряд',
  'Колодезная сторона', 'Верхний кирпич', 'Сухое русло', 'Пыльная слобода',
]

const DC_VILLAGE_DRY = [
  'У колодца', 'Двор старосты', 'Глиняный конец', 'Соляной амбар',
  'Сухое русло', 'Тёмный переулок', 'Семь черепков', 'Околица',
]

const DC_WET_RIVER = ['~Солёный берег', '~Водопойный брод', '~Иловая отмель']
const DC_WET_COAST = ['~Соляные варницы', '~Тихая пристань', '~Лодочный берег', '~Приливная коса']

const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)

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

function hasPlanWater(grow) {
  return grow.type === 'river' || grow.type === 'port' || (grow.type === 'village' && grow.layout === 'fishing')
}

function buildDistricts(seed, grow, lead = [], village = false) {
  const dryPool = village ? DC_VILLAGE_DRY : DC_DRY
  const baseDry = pickN(dryPool.filter((n) => !lead.includes(n)), village ? 4 : 6, seed + 17)
  const dry = [...lead, ...baseDry]
  if (!hasPlanWater(grow)) return dry
  const wetPool = grow.type === 'river' ? DC_WET_RIVER : DC_WET_COAST
  return [...dry, ...pickN(wetPool, 2, seed + 53)]
}

/** Специальные настройки городов и деревень Церкви Тьмы */
const SPECIALS = {
  Мораен: (baseGrow) => ({
    citadelName: 'Ночная курия',
    forest: 0.02,
    grow: {
      type: 'castle',
      houses: Math.max(1050, Math.min(1250, baseGrow.houses || 1180)),
      outside: 0.35,
      axis: baseGrow.axis ?? 35,
      roads: Math.max(3, baseGrow.roads ?? 3),
    },
    lead: ['Двор писцов в масках', 'Квартал печатников', 'Бурый вал'],
    landmarks: [
      [
        'Ночная курия',
        'castle',
        'citadel',
        'Замок из бурого кирпича над сухим руслом: глухие внешние стены, окна только внутрь двора и закрытый колодец Чёрной воды.',
      ],
      [
        'Двор выдачи кувшинов',
        'landmark',
        'plaza',
        'Площадь перед Ночной курией, где писцы в масках выдают жалованье кувшинами воды и молчаливыми жетонами.',
      ],
    ],
  }),

  Сумута: (baseGrow) => ({
    citadelName: 'Двор Нового храма',
    forest: 0.015,
    grow: {
      type: 'shrine',
      houses: 280,
      outside: 0,
      axis: baseGrow.axis ?? 75,
      roads: Math.max(2, baseGrow.roads ?? 2),
      shrineGap: 42,
    },
    lead: ['Паломничий стан', 'Камнетёсный двор', 'Шатры у лесов'],
    landmarks: [
      [
        'Новый храм Тьмы',
        'temple',
        'temple',
        'Шесть ярусов тёмного мрамора из семи; седьмой ярус не положен — его блоки лежат под рогожей, а стройку обнесли лесами и воротами.',
      ],
      [
        'Водяная будка',
        'landmark',
        'plaza',
        'Колодезная будка стройки, где водоносы переодеваются и держат ящик свечей.',
      ],
      [
        'Дом камнемастера Грума',
        'landmark',
        'edge',
        'Дом камнемастера Грума Каменнорукого на окраине стана, с углём начерченными расчётами ярусов на стене.',
      ],
    ],
  }),

  Глухута: (baseGrow) => ({
    citadelName: 'Обитель Семи Ниш',
    forest: 0.02,
    grow: {
      type: 'shrine',
      houses: 80,
      outside: 0,
      axis: baseGrow.axis ?? 310,
      roads: Math.max(2, baseGrow.roads ?? 2),
      shrineGap: 40,
    },
    lead: ['Порог паломников', 'Тёмные кельи'],
    landmarks: [
      [
        'Старое святилище Глухуты',
        'temple',
        'temple',
        'Древнее святилище с семью нишами под одной крышей — по нише на бога, с горящими лампадами в каждой.',
      ],
      [
        'Счётный дом приора',
        'landmark',
        'plaza',
        'Дом приора, откуда списки умерших отправляют Ордену Чёрной Воды.',
      ],
    ],
  }),

  Мглоен: (baseGrow) => ({
    citadelName: 'Купольный двор',
    forest: 0.025,
    grow: {
      type: 'river',
      houses: 165,
      outside: 0.32,
      axis: baseGrow.axis ?? 125,
      roads: Math.max(2, baseGrow.roads ?? 2),
      water: baseGrow.water ?? 15,
    },
    lead: ['Базар у столба', 'Караванный двор'],
    landmarks: [
      [
        'Пустой столб',
        'landmark',
        'plaza',
        'Пустой столб на базаре, где в 989 году назвали настоящее имя отца; возле него не говорят громко.',
      ],
      [
        'Караван-сарай Эзры Кальма',
        'landmark',
        'gate',
        'Кирпичный караван-сарай у въезда с тракта, принимающий всех путников и считающий сапоги у дверей.',
      ],
    ],
  }),

  Глухань: (baseGrow) => ({
    citadelName: 'Старая казарма',
    forest: 0.015,
    grow: {
      type: 'road',
      houses: 160,
      outside: 0.32,
      axis: baseGrow.axis ?? 55,
      roads: Math.max(2, baseGrow.roads ?? 2),
    },
    lead: ['Имперский плац', 'Тихое кладбище'],
    landmarks: [
      [
        'Старая имперская казарма',
        'castle',
        'center',
        'Первый город, занятый Тьмой в 978 году: старая имперская казарма с замазанным глиной орлом над воротами.',
      ],
      [
        'Кладбище Глухани',
        'landmark',
        'edge',
        'Большое пустынное кладбище из плоских плит и низких насыпей, где плакальщица Сихра берёт горсть соли за похороны.',
      ],
    ],
  }),

  Скорбила: (baseGrow) => ({
    citadelName: 'Двор Масок',
    forest: 0.02,
    grow: {
      type: 'road',
      houses: 165,
      outside: 0.32,
      axis: baseGrow.axis ?? 295,
      roads: Math.max(2, baseGrow.roads ?? 2),
    },
    lead: ['Ряд менял', 'Улица Масок'],
    landmarks: [
      [
        'Дом танцев Лилит',
        'landmark',
        'plaza',
        'Дом Масок Лилит Ашер с глухими внешними стенами и горящим входом, где танцы идут до рассвета.',
      ],
      [
        'Ряд менял',
        'landmark',
        'gate',
        'Лавки скорбильских менял и счетоводов под бурыми навесами, где молча взвешивают серебро.',
      ],
    ],
  }),

  Мглола: (baseGrow) => ({
    citadelName: 'Канатный двор',
    forest: 0.025,
    grow: {
      type: 'river',
      houses: 155,
      outside: 0.3,
      axis: baseGrow.axis ?? 110,
      roads: Math.max(3, baseGrow.roads ?? 3),
      water: baseGrow.water ?? 14,
    },
    lead: ['Воротный конец', 'Двор канатчиков'],
    landmarks: [
      [
        'Двор колодезных мастеров',
        'landmark',
        'plaza',
        'Дворы мастеров-колодезников с широкими воротами и бухтами канатов; отсюда дварф Орен возит инструмент по стране.',
      ],
      [
        'Склад канатов и воротов',
        'landmark',
        'river',
        'Береговые навесы у реки, где вымачивают пеньку и хранят разобранные колодезные вороты.',
      ],
    ],
  }),

  Войута: (baseGrow) => ({
    citadelName: 'Каменный двор',
    forest: 0.015,
    grow: {
      type: 'cross',
      houses: 155,
      outside: 0.35,
      axis: baseGrow.axis ?? 230,
      ...(baseGrow.dirs ? { dirs: baseGrow.dirs } : {}),
      roads: Math.max(3, baseGrow.roads ?? 3),
    },
    lead: ['Мраморный склад', 'Резчицкий ряд'],
    landmarks: [
      [
        'Склад тёмного мрамора',
        'landmark',
        'gate',
        'Склад резных тёмно-мраморных блоков Великого храма вдоль дороги, который подрядчик Тарик пересчитывает каждое утро.',
      ],
      [
        'Перевалочный двор',
        'landmark',
        'plaza',
        'Двор на перекрёстке трёх трактов для перегрузки камня на стройку в Сумуту.',
      ],
    ],
  }),

  Глухала: (baseGrow) => ({
    citadelName: 'Плац Тихой Стражи',
    forest: 0.03,
    grow: {
      type: 'port',
      houses: 155,
      outside: 0.3,
      axis: baseGrow.axis ?? 340,
      roads: Math.max(2, baseGrow.roads ?? 2),
    },
    lead: ['Казарма новобранцев', 'Южный посад'],
    landmarks: [
      [
        'Плац Тихой Стражи',
        'castle',
        'plaza',
        'Учебный плац среди южной равнины, где новобранцы Тихой Стражи привыкают биться по хлопку, без единого слова.',
      ],
      [
        'Тёмный причал',
        'landmark',
        'water',
        'Южная пристань без фонарей, принимающая соль и камень с береговых барок.',
      ],
    ],
  }),

  Мороище: (baseGrow) => ({
    citadelName: 'Соляной стан',
    forest: 0.03,
    grow: {
      type: 'village',
      layout: 'fishing',
      houses: 48,
      axis: baseGrow.axis ?? 190,
    },
    lead: ['Соляной берег', 'Рыбацкий ряд'],
    landmarks: [
      [
        'Соляные варницы',
        'landmark',
        'water',
        'Квадратные соляные варницы на берегу, откуда лодки Матери Соли и Нереи Чешуи уходят в ночной лов без огней.',
      ],
      [
        'Горький колодец',
        'landmark',
        'plaza',
        'Засоленный в 992 году колодец, от которого паладины Ордена Пламени отступили к кораблям, потеряв четверть людей от жажды.',
      ],
    ],
  }),
}

const VILLAGE_SPECIAL_LANDMARKS = {
  Гхашен: [
    [
      'Колодец духов Ясим',
      'landmark',
      'plaza',
      'Глинобитный колодец духов у края посёлка, где сидит слепая ведунья Ясим.',
    ],
  ],
  Кровен: [
    [
      'Солёный колодец Умара',
      'landmark',
      'plaza',
      'Солёный колодец, который третий год не чинят: вся десятина уходит на храм в Сумуте.',
    ],
  ],
}

function chooseVillageLayout(p, seed, why) {
  if (p.settlement?.type === 'fishing') return 'fishing'
  if (p.terrain >= 4 || /перепад (?:[4-9]\d|1\d\d)/.test(why || '')) return 'terrace'
  const roadMatches = (why || '').match(/\d+[·:#]/g)?.length ?? 0
  if (roadMatches >= 2 && seed % 3 === 0) return 'street'
  return seed % 2 === 0 ? 'round' : 'cluster'
}

/** Возвращает спеку поселения { style, forest, hills, rocky, citadelName, roof, grow, districts, landmarks, place } */
export function specFor(p, baseGrow, meta = {}) {
  const name = p.name
  const seed = hash(meta.slug || name)
  const why = meta.why || ''
  const hills = (p.terrain ?? 0) >= 3 || /горы/i.test(why)
  const rocky = (p.terrain ?? 0) >= 5 || /перепад (?:[6-9]\d|1\d\d)/.test(why) || (p.terrain >= 4 && seed % 3 === 0)

  const customFn = SPECIALS[name]
  if (customFn) {
    const cfg = customFn(baseGrow, meta)
    const isVillage = cfg.grow.type === 'village'
    return {
      style: STYLE,
      forest: cfg.forest ?? 0.02,
      hills,
      rocky,
      citadelName: cfg.citadelName,
      roof: DC_ROOF,
      grow: cfg.grow,
      districts: buildDistricts(seed, cfg.grow, cfg.lead ?? [], isVillage),
      landmarks: cfg.landmarks ?? [],
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  const stType = p.settlement?.type || 'village'
  const isFishing = stType === 'fishing'
  const layout = chooseVillageLayout(p, seed, why)
  const houses =
    p.name === 'Кровала' || p.name === 'Пепор'
      ? 48
      : isFishing
        ? 32 + (seed % 13)
        : 28 + (seed % 15)
  const grow = {
    type: 'village',
    layout,
    houses,
    axis: baseGrow.axis ?? seed % 180,
  }
  const forest = +(
    isFishing || p.coastal
      ? 0.025 + ((seed % 25) / 1000)
      : 0.01 + ((seed % 20) / 1000)
  ).toFixed(3)

  return {
    style: STYLE,
    forest,
    hills,
    rocky,
    citadelName: isFishing ? 'Соляной двор' : 'Двор колодца',
    roof: DC_ROOF,
    grow,
    districts: buildDistricts(seed, grow, [], !isFishing),
    landmarks: VILLAGE_SPECIAL_LANDMARKS[name] ?? [],
    ...(meta.place ? { place: meta.place.id } : {}),
  }
}
