// Конфиг 2D-планов всех 113 поселений Ноксворда (задачи 31 и 35).
export const STATE = 'Ноксворд'
export const STYLE = 'noks'

const NOKS_ROOF = ['#3c6e5c', '#4a7e68', '#2e584a', '#568872', '#46505a']
const NOKS_LAND = '#adb49a'

const VERENDORF_DISTRICTS = [
  '~Причал Ливенов',
  '~Сухие склады',
  'Двор сверки',
  'Канцелярский ряд',
  'Ряд поверенных весов',
  'Квартал Светочей',
  'Счётная сторона',
  'Посад тракта',
]

const VERENDORF_LANDMARKS = [
  [
    'Палата Двора сверки',
    'assembly',
    'plaza',
    'Канцелярия встречной марки: открытая площадь для споров с длинными светлыми навесами и весами меры.',
  ],
  [
    'Великий храм-приют дорожных огней',
    'temple',
    'temple',
    'Главный приют Братства дорожных огней (Дом Света) с медными двухзаслоночными лампами. Крестов нет.',
  ],
  [
    'Библиотека и книгохранилище марок',
    'academy',
    'center',
    'Хранилище двойных корешков, ведомостей и старых имперских бланков Дома Верденов.',
  ],
  [
    'Казармы Верендорфской когорты',
    'castle',
    'gate',
    'Укреплённый плац пограничной стражи у северного тракта с арсеналом и приютом возчиков.',
  ],
  [
    'Лоцманские склады Ливенов',
    'landmark',
    'river',
    'Известняково-медные сухие склады на речном причале с кран-балкой и весами зерна.',
  ],
]

/** Прибрежные по маркеру провинции, но фактически удалённые от воды (>24 ед.) — НИКОГДА не получают море/fishing */
const NO_WATER_COASTAL = new Set([3706, 4014, 4097, 4112, 4132, 4152, 4157])

const VILLAGE_COAST_WET = ['~Лодочная бухта', '~Рыбацкий берег', '~Солёные мостки', '~Лоцманский спуск']
const VILLAGE_RIVER_DRY = ['Речной брод', 'Мельничный спуск', 'Паромный край', 'Заливной луг', 'Мостовой конец']
const VILLAGE_HILL_DRY = ['Каменный уступ', 'Верхний выгон', 'Перевальная тропа', 'Сырный двор', 'Хвойный склон']
const VILLAGE_DRY = [
  'Почтовый столб',
  'Зерновой амбар',
  'Приют путников',
  'Двор старосты',
  'Льняной край',
  'Трактовый конец',
  'Кузнечный проулок',
  'Околица',
  'Выгонный луг',
  'Сенной двор',
  'Колодезная сторона',
  'Деревенский сход',
]

const hashStr = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)

function pickN(list, count, seed) {
  const arr = [...list]
  let h = seed >>> 0
  for (let i = arr.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0
    const j = h % (i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr.slice(0, count)
}

/** Ось побережья из строки why («море X° в Y»): город строится вдоль берега, море со стороны +v */
function seaAxisFromWhy(why, fallback = 0) {
  const m = /море\s+(-?\d+)°/.exec(why || '')
  if (!m) return fallback
  return (((Number(m[1]) - 90) % 360) + 360) % 360
}

/** Ось реки из строки why («река ось X° в Y») */
function riverAxisFromWhy(why, fallback = 0) {
  const m = /река\s+ось\s+(-?\d+)°/.exec(why || '')
  if (!m) return fallback
  return ((Number(m[1]) % 360) + 360) % 360
}

function reliefDrop(why) {
  const m = /перепад\s+(\d+)/i.exec(why || '')
  return m ? Number(m[1]) : 0
}

function hasWaterNear(p, why) {
  if (p?.id && NO_WATER_COASTAL.has(p.id)) return false
  if (typeof p?.waterNear === 'boolean') return p.waterNear
  const m = /море\s+-?\d+°\s+в\s+(\d+)/i.exec(why || '')
  return m ? Number(m[1]) <= 24 : false
}

function forestFor(p, stype, drop) {
  const name = p?.name || ''
  const t = p?.terrain ?? 2
  let f = t <= 1 ? 0.1 : t === 2 ? 0.14 : t === 3 ? 0.16 : 0.13
  if (/вальд|хольм/i.test(name)) f += 0.06
  if (stype === 'castle' && p?.id === 3689) f = 0.24
  if (drop >= 90) f = Math.min(f, 0.14)
  return +Math.max(0.08, Math.min(0.24, f)).toFixed(2)
}

/** Именные поселения Ноксворда (город, порт, 2 замка, дозорная башня, 13 городков и 2 рыбацких посёлка) */
const NAMED_SPECS = {
  // 3657 Моренлаге (city, t=4, hill, перепад 102)
  3657: (p, baseGrow) => ({
    name: p.name,
    hills: true,
    rocky: true,
    forest: 0.1,
    citadelName: 'Верхний зерновой бастион',
    grow: {
      type: 'hill',
      houses: Math.max(475, Math.min(490, baseGrow?.houses || 480)),
      outside: 0,
      axis: baseGrow?.axis ?? 50,
      roads: Math.max(2, baseGrow?.roads ?? 2),
      turns: 6,
      templeAngle: 2.85,
      plazaAngle: 0.2,
    },
    districts: [
      'Зерновые дворы',
      'Площадь Поверенных весов',
      'Кирпичный уступ',
      'Суконный ряд Морвенов',
      'Навесная галерея',
      'Хлебная служба',
      'Счётный спуск',
      'Привратье обозов',
    ],
    landmarks: [
      [
        'Палата поверенных весов',
        'assembly',
        'plaza',
        'Главная палата Моренлаге: здесь публично вывешивают вес поверочного мешка и полотно возврата лишней платы округам.',
      ],
      [
        'Зерновые склады с переходами',
        'landmark',
        'center',
        'Кирпично-известняковые зерновые дворы Дома Морвенов, соединённые крытыми навесными переходами над улицами.',
      ],
      [
        'Приют дорожных огней Моренлаге',
        'temple',
        'temple',
        'Горная обитель Братства дорожных огней с тёплыми залами для хлебных возчиков и двухзаслоночными лампами. Крестов нет.',
      ],
    ],
  }),

  // 4124 Ливельштейн (port, t=1, waterNear=true)
  4124: (p, baseGrow, why) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.1,
    citadelName: 'Форт Береговой стражи',
    grow: {
      type: 'port',
      houses: Math.max(365, Math.min(420, baseGrow?.houses || 380)),
      outside: 0.32,
      axis: seaAxisFromWhy(why, baseGrow?.axis ?? 20),
      roads: Math.max(3, baseGrow?.roads ?? 2),
      stretch: 1.5,
      templeAngle: -1.2,
      plazaAngle: -0.25,
    },
    districts: [
      '~Лоцманская гавань',
      '~Дубовые причалы',
      '~Верфь Ливенов',
      'Таможенная сторона',
      'Маячный мыс',
      'Сухие склады',
      'Счётный ряд',
      'Береговой посад',
    ],
    landmarks: [
      [
        'Купеческая таможня и весовая',
        'assembly',
        'plaza',
        'Таможня Ливельштейна с независимым столом возвратных корешков, отметками приливов и поверочными весами.',
      ],
      [
        'Двухщелевой маяк Ливельштейна',
        'tower',
        'water',
        'Маяк Братства дорожных огней на тёмно-дубовом молу: две светящиеся вертикальные щели за медными заслонками показывают, открыт ли фарватер.',
      ],
      [
        'Лоцманская верфь Ливельштейна',
        'landmark',
        'edge',
        'Морская верфь и тёмно-дубовые причалы береговой стражи с кран-балкой и судами на стапеле.',
      ],
      [
        'Приют лоцманов и дорожных огней',
        'temple',
        'temple',
        'Береговой приют Братства для сменных лоцманов и моряков с медными двухзаслоночными фонарями. Крестов нет.',
      ],
    ],
  }),

  // 3605 Лауенрит (castle, t=4)
  3605: (p, baseGrow) => ({
    name: p.name,
    hills: true,
    rocky: true,
    forest: 0.14,
    citadelName: 'Двойной двор Лауэнов',
    grow: {
      type: 'castle',
      houses: Math.max(116, Math.min(136, baseGrow?.houses || 120)),
      outside: 0.25,
      axis: baseGrow?.axis ?? 245,
      roads: Math.max(2, baseGrow?.roads ?? 2),
      stretch: 1.48,
    },
    districts: [
      'Наружный двор',
      'Кузнечный край',
      'Лазаретный ряд',
      'Стена рассылки',
      'Караульный спуск',
      'Перевальный посад',
    ],
    landmarks: [
      [
        'Крепость-ставка двойного двора Лауенрит',
        'castle',
        'citadel',
        'Низкая крепость Восточной когорты с внутренним двором Лауэнов и наружным укреплённым двором, где работают кузница и лазарет когорты.',
      ],
      [
        'Стена рассылки с досками приказов',
        'landmark',
        'plaza',
        'Длинная каменная стена рассылки с навесом и досками приказов: здесь открыто вывешивают график смен и списки ушедших разъездов.',
      ],
    ],
  }),

  // 3689 Нейинвальд (castle, t=4)
  3689: (p, baseGrow) => ({
    name: p.name,
    hills: true,
    rocky: true,
    forest: 0.24,
    citadelName: 'Горная твердыня Нейинвальд',
    grow: {
      type: 'castle',
      houses: Math.max(126, Math.min(140, baseGrow?.houses || 128)),
      outside: 0.25,
      axis: baseGrow?.axis ?? 170,
      roads: Math.max(2, baseGrow?.roads ?? 2),
      stretch: 1.48,
    },
    districts: [
      'Верхний дозор',
      'Лесной караул',
      'Стрелковый двор',
      'Конный спуск',
      'Сосновый вал',
      'Привратный посад',
    ],
    landmarks: [
      [
        'Крепость-ставка Нейинвальд',
        'castle',
        'citadel',
        'Лесной и нагорный замок пограничной стражи с каменным донжоном, стрельницами и дозорным двухщелевым фонарём.',
      ],
      [
        'Приют и постоялый двор разъезда',
        'landmark',
        'plaza',
        'Станция лесного разъезда со сменными лошадьми и приютом для пограничных проводников.',
      ],
    ],
  }),

  // 3801 Эльмервальд (tower, t=2, река ось 10°)
  3801: (p, baseGrow, why) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.18,
    citadelName: 'Почтово-дозорная башня',
    gen: { walls: 1, citadel: 1, river: 1, coast: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'river',
      houses: Math.max(76, Math.min(92, baseGrow?.houses || 78)),
      outside: 0.28,
      axis: riverAxisFromWhy(why, baseGrow?.axis ?? 10),
      roads: Math.max(2, baseGrow?.roads ?? 2),
      water: 15,
      stretch: 1.55,
      citadelAngle: -Math.PI / 2 - 0.55,
    },
    districts: [
      '~Почтовый брод',
      '~Речной причал',
      'Башенный двор',
      'Конный спуск',
      'Трактовая застава',
    ],
    landmarks: [
      [
        'Почтово-дозорная башня Эльмервальда',
        'tower',
        'citadel',
        'Высокая каменная почтово-дозорная башня у трактового брода с сигнальным двухщелевым фонарём на вершине.',
      ],
      [
        'Приречные амбары брода',
        'landmark',
        'river',
        'Укреплённый склад почтовых тюков и переправочный причал на реке.',
      ],
    ],
  }),

  // 4025 Тирерталь (town, t=2, зимняя почтовая станция Западной когорты)
  4025: (p, baseGrow) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.14,
    citadelName: 'Двор Западной когорты',
    grow: {
      type: 'road',
      houses: Math.max(176, Math.min(205, baseGrow?.houses || 184)),
      outside: 0.3,
      axis: baseGrow?.axis ?? 100,
      roads: 3,
      stretch: 1.48,
    },
    districts: [
      'Зимняя станция',
      'Двор возчиков',
      'Конюшенный ряд',
      'Цех гонцов',
      'Тиренов посад',
      'Западный тракт',
      'Дровяной ряд',
      'Привратье',
    ],
    landmarks: [
      [
        'Палата зимней почтовой станции',
        'assembly',
        'plaza',
        'Зимняя почтовая станция Западной когорты и Дома Тиренов: конюшни сменных лошадей, навесы возчиков, поленницы и доски смен.',
      ],
      [
        'Цех гонцов и приют огней',
        'temple',
        'temple',
        'Дом Союза дворовых возчиков и приют Братства дорожных огней для сменных гонцов. Крестов нет.',
      ],
      [
        'Склады кормов и упряжи',
        'landmark',
        'gate',
        'Запасные амбары овса, сёдел и полозьев для зимних западных рейсов.',
      ],
    ],
  }),

  // 3634 Тальвальд (town, t=2, river 280°)
  3634: (p, baseGrow, why) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.2,
    grow: {
      type: 'river',
      houses: Math.max(134, Math.min(144, baseGrow?.houses || 138)),
      outside: 0.3,
      axis: riverAxisFromWhy(why, baseGrow?.axis ?? 280),
      roads: Math.max(3, baseGrow?.roads ?? 2),
      water: baseGrow?.water ?? 15,
      stretch: 1.48,
    },
    districts: [
      '~Сплавная пристань',
      '~Мельничный берег',
      'Лесопильный ряд',
      'Мостовая застава',
      'Торговый конец',
      'Слобода тракта',
    ],
    landmarks: [
      [
        'Речная палата мер и сборов',
        'assembly',
        'plaza',
        'Окружная палата Тальвальда у брода с медными весами сплавного леса и хлебной меры.',
      ],
      [
        'Приречные амбары Тальвальда',
        'landmark',
        'river',
        'Известняково-дубовые амбары и причал сплавного леса на берегу реки.',
      ],
      [
        'Приют дорожных огней Тальвальда',
        'temple',
        'temple',
        'Речной приют Братства дорожных огней у схода к мосту с медными лампами. Крестов нет.',
      ],
    ],
  }),

  // 3885 Норерберг (town, t=2, river 210°)
  3885: (p, baseGrow, why) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.14,
    grow: {
      type: 'river',
      houses: Math.max(198, Math.min(220, baseGrow?.houses || 205)),
      outside: 0.3,
      axis: riverAxisFromWhy(why, baseGrow?.axis ?? 210),
      roads: Math.max(3, baseGrow?.roads ?? 3),
      water: baseGrow?.water ?? 17,
      stretch: 1.46,
    },
    districts: [
      '~Брод Норерберга',
      '~Паромный причал',
      'Водяные мельницы',
      'Суконный ряд',
      'Счётный конец',
      'Речной посад',
    ],
    landmarks: [
      [
        'Весовая палата у брода',
        'assembly',
        'plaza',
        'Счётная и весовая палата Норерберга на торговой площади перед каменным мостом.',
      ],
      [
        'Суконные склады Норерберга',
        'landmark',
        'river',
        'Сухие каменные амбары и пристань суконных тюков на излучине реки.',
      ],
      [
        'Приют мостовщиков дорожных огней',
        'temple',
        'temple',
        'Обитель Братства дорожных огней для путников и паромщиков с двухзаслоночными лампами. Крестов нет.',
      ],
    ],
  }),

  // 3823 Тирельфельд (town, t=2, cross)
  3823: (p, baseGrow) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.12,
    grow: {
      type: 'cross',
      houses: Math.max(126, Math.min(142, baseGrow?.houses || 140)),
      outside: 0.35,
      axis: baseGrow?.axis ?? 320,
      ...(baseGrow?.dirs ? { dirs: baseGrow.dirs } : { dirs: [0, 140, 235] }),
      roads: 3,
    },
    districts: [
      'Трёхдорожный сход',
      'Приют Братства',
      'Обозный двор',
      'Кузнечный клин',
      'Торговый ряд',
      'Полевой посад',
    ],
    landmarks: [
      [
        'Перекрёстная палата сборов',
        'assembly',
        'plaza',
        'Трактовая палата сверки корешков на пересечении трёх почтовых дорог.',
      ],
      [
        'Приют Братства на развилке',
        'temple',
        'temple',
        'Большой придорожный приют Братства дорожных огней у развилки трёх трактов. Крестов нет.',
      ],
      [
        'Постоялый двор трёх дорог',
        'landmark',
        'gate',
        'Обозный двор у главных ворот с навесами для телег, сеном и сменными оглоблями.',
      ],
    ],
  }),

  // 4045 Зонинхольм (town, t=2, cross)
  4045: (p, baseGrow) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.16,
    grow: {
      type: 'cross',
      houses: Math.max(180, Math.min(205, baseGrow?.houses || 192)),
      outside: 0.35,
      axis: baseGrow?.axis ?? 285,
      ...(baseGrow?.dirs ? { dirs: baseGrow.dirs } : { dirs: [0, 115, 205] }),
      roads: 3,
    },
    districts: [
      'Солнечный перекрёсток',
      'Дорожный приют',
      'Суконная площадь',
      'Шорный ряд',
      'Счётная сторона',
      'Трактовая слобода',
    ],
    landmarks: [
      [
        'Палата расчётов Зонинхольма',
        'assembly',
        'plaza',
        'Окружная палата двойных корешков с открытым навесом для дорожных споров.',
      ],
      [
        'Приют путников Зонинхольма',
        'temple',
        'temple',
        'Ночлег и столовая Братства дорожных огней у южной заставы. Крестов нет.',
      ],
      [
        'Почтовый двор Зонинхольма',
        'landmark',
        'gate',
        'Станция сменных упряжек и починочная телег на восточном въезде.',
      ],
    ],
  }),

  // 3745 Дальерфельд (town, t=2, hill, перепад 172!)
  3745: (p, baseGrow) => ({
    name: p.name,
    hills: true,
    rocky: true,
    forest: 0.12,
    grow: {
      type: 'hill',
      houses: Math.max(220, Math.min(248, baseGrow?.houses || 234)),
      outside: 0,
      axis: baseGrow?.axis ?? 300,
      roads: 2,
      turns: 5,
    },
    districts: [
      'Верхние террасы',
      'Серпантинный спуск',
      'Каменные уступы',
      'Горная весовая',
      'Сырный двор',
      'Подгорное привратье',
    ],
    landmarks: [
      [
        'Нагорная палата перевала',
        'assembly',
        'plaza',
        'Каменная палата на террасной площади Дальерфельда для учёта перевальных обозов.',
      ],
      [
        'Перевальный приют дорожных огней',
        'temple',
        'temple',
        'Горный приют Братства с двумя заслоночными маячными лампами на каменных опорах. Крестов нет.',
      ],
    ],
  }),

  // 4112 Норинлаге (town, t=2, coastal=true НО waterNear=false -> СУША!)
  4112: (p, baseGrow) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.13,
    gen: { walls: 1, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'road',
      houses: Math.max(120, Math.min(136, baseGrow?.houses || 122)),
      outside: 0.3,
      axis: baseGrow?.axis ?? 235,
      roads: 2,
      stretch: 1.45,
    },
    districts: [
      'Сухой тракт',
      'Счётный ряд',
      'Хлебная застава',
      'Шорная сторона',
      'Придорожный посад',
      'Околица',
    ],
    landmarks: [
      [
        'Палата дорожных мер Норинлаге',
        'assembly',
        'plaza',
        'Уездная весовая палата на сухом приморском тракте с поверочным столом и весами.',
      ],
      [
        'Постоялый двор Норинлаге',
        'landmark',
        'gate',
        'Укреплённый сухопутный постоялый двор для обозов, идущих к Ливельштейну.',
      ],
    ],
  }),

  // 3660 Альтмюнде (town, t=2, road)
  3660: (p, baseGrow) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.14,
    grow: {
      type: 'road',
      houses: Math.max(158, Math.min(176, baseGrow?.houses === 149 ? 162 : baseGrow?.houses || 162)),
      outside: 0.3,
      axis: baseGrow?.axis ?? 45,
      roads: 2,
      stretch: 1.45,
    },
    districts: [
      'Старая весовая',
      'Сукновальный ряд',
      'Кузнечный конец',
      'Двор возчиков',
      'Северный посад',
      'Привратье',
    ],
    landmarks: [
      [
        'Палата суконных мер Альтмюнде',
        'assembly',
        'plaza',
        'Торговая палата суконщиков и весовая на старом северном тракте.',
      ],
      [
        'Приют путников Альтмюнде',
        'temple',
        'temple',
        'Каменный приют Братства дорожных огней с тёплой кухней для возчиков. Крестов нет.',
      ],
    ],
  }),

  // 3712 Дальенвальд (town, t=2, road)
  3712: (p, baseGrow) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.22,
    grow: {
      type: 'road',
      houses: Math.max(195, Math.min(220, baseGrow?.houses || 201)),
      outside: 0.3,
      axis: baseGrow?.axis ?? 230,
      roads: 2,
      stretch: 1.46,
    },
    districts: [
      'Смолокуренный ряд',
      'Тележный двор',
      'Сосновая слобода',
      'Лесная застава',
      'Счётный конец',
      'Южный посад',
    ],
    landmarks: [
      [
        'Лесная палата сборов Дальенвальда',
        'assembly',
        'plaza',
        'Известняковая палата учёта строевого леса и смоляных поставок.',
      ],
      [
        'Тележные склады Дальенвальда',
        'landmark',
        'gate',
        'Склады дубовых осей, ободьев и запасных дышел для почтовых обозов.',
      ],
    ],
  }),

  // 3931 Росинштейн (town, t=1, road, 3 дороги)
  3931: (p, baseGrow) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.1,
    grow: {
      type: 'road',
      houses: Math.max(245, Math.min(268, baseGrow?.houses || 252)),
      outside: 0.32,
      axis: baseGrow?.axis ?? 35,
      roads: 3,
      stretch: 1.46,
    },
    districts: [
      'Хлебный торг',
      'Столичный тракт',
      'Счётный ряд',
      'Суконная сторона',
      'Постоялый конец',
      'Двор обозов',
      'Привратье',
    ],
    landmarks: [
      [
        'Палата поверенных мер Росинштейна',
        'assembly',
        'plaza',
        'Крупная хлебная и судебная палата с открытыми весами на полпути к столице.',
      ],
      [
        'Запасные амбары Росинштейна',
        'landmark',
        'gate',
        'Длинные каменные амбары, держащие столичный резерв зерна и сукна.',
      ],
      [
        'Приют дорожных огней Росинштейна',
        'temple',
        'temple',
        'Просторная обитель Братства дорожных огней для купеческих караванов. Крестов нет.',
      ],
    ],
  }),

  // 4078 Ульендорф (town, t=2, road)
  4078: (p, baseGrow) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.14,
    grow: {
      type: 'road',
      houses: Math.max(218, Math.min(242, baseGrow?.houses || 225)),
      outside: 0.3,
      axis: baseGrow?.axis ?? 55,
      roads: 2,
      stretch: 1.45,
    },
    districts: [
      'Шорный ряд',
      'Красильный двор',
      'Тележная слобода',
      'Торговый тракт',
      'Счётный конец',
      'Западный посад',
    ],
    landmarks: [
      [
        'Палата ремесленных весов Ульендорфа',
        'assembly',
        'plaza',
        'Площадная палата цехов шорников и красильщиков сукна с медными весами.',
      ],
      [
        'Постоялый двор Ульендорфа',
        'landmark',
        'gate',
        'Почтово-постоялый двор с навесом упряжек и кузницей обозов.',
      ],
      [
        'Приют огней Ульендорфа',
        'temple',
        'temple',
        'Придорожный дом Братства дорожных огней с тёплым очагом. Крестов нет.',
      ],
    ],
  }),

  // 4113 Герельштейн (town, t=2, road)
  4113: (p, baseGrow) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.14,
    grow: {
      type: 'road',
      houses: Math.max(115, Math.min(132, baseGrow?.houses || 118)),
      outside: 0.28,
      axis: baseGrow?.axis ?? 10,
      roads: 2,
      stretch: 1.45,
    },
    districts: [
      'Заставный ряд',
      'Весовой двор',
      'Караульный конец',
      'Южный тракт',
      'Посад возчиков',
      'Околица',
    ],
    landmarks: [
      [
        'Таможенная весовая Герельштейна',
        'assembly',
        'plaza',
        'Южная дорожная таможня с поверочной цепью, столом корешков и весами груза.',
      ],
      [
        'Почтовый двор заставы',
        'landmark',
        'gate',
        'Стоянка сменных коней у южного шлагбаума.',
      ],
    ],
  }),

  // 4139 Брукенталь (town, t=2, road)
  4139: (p, baseGrow) => ({
    name: p.name,
    hills: false,
    rocky: false,
    forest: 0.14,
    grow: {
      type: 'road',
      houses: Math.max(112, Math.min(132, baseGrow?.houses || 118)),
      outside: 0.3,
      axis: baseGrow?.axis ?? 215,
      roads: 2,
      stretch: 1.45,
    },
    districts: [
      'Мостовой ряд',
      'Медный двор',
      'Огненная слобода',
      'Трактовый конец',
      'Счётная сторона',
      'Привратье',
    ],
    landmarks: [
      [
        'Палата дорожной службы Брукенталя',
        'assembly',
        'plaza',
        'Палата мостовщиков и смотрителей тракта с мастерской медных заслонок для ламп.',
      ],
      [
        'Приют дорожных огней Брукенталя',
        'temple',
        'temple',
        'Опорный приют Братства дорожных огней, снабжающий западные заставы маслом и лампами. Крестов нет.',
      ],
    ],
  }),

  // 3595 Кельенбрук (fishing, t=6, waterNear=true, море 5° в 12)
  3595: (p, baseGrow, why) => ({
    name: p.name,
    hills: true,
    rocky: true,
    forest: 0.12,
    px: 1,
    citadelName: 'Скальный причал',
    grow: {
      type: 'village',
      layout: 'fishing',
      houses: Math.max(38, Math.min(52, baseGrow?.houses || 45)),
      axis: seaAxisFromWhy(why, baseGrow?.axis ?? 275),
    },
    districts: ['~Скальная бухта', '~Лодочные мостки', 'Сушильни сетей', 'Маячный уступ'],
    landmarks: [
      [
        'Береговой маяк Кельенбрука',
        'tower',
        'water',
        'Небольшой скальный маяк Братства дорожных огней с двухщелевой медной лампой над северной бухтой.',
      ],
    ],
  }),

  // 4174 Вединхайм (fishing, t=3, waterNear=true, море 105° в 12)
  4174: (p, baseGrow, why) => ({
    name: p.name,
    hills: true,
    rocky: false,
    forest: 0.15,
    px: 1,
    citadelName: 'Рыбацкий сход',
    grow: {
      type: 'village',
      layout: 'fishing',
      houses: Math.max(42, Math.min(52, (baseGrow?.houses || 35) + 10)),
      axis: seaAxisFromWhy(why, baseGrow?.axis ?? 15),
    },
    districts: ['~Песчаный причал', '~Солёные мостки', 'Коптильни', 'Сетевой двор'],
    landmarks: [
      [
        'Рыбацкие амбары Вединхайма',
        'landmark',
        'plaza',
        'Прибрежный рыбацкий двор с коптильней, сушильней сетей и двухзаслоночной дорожной лампой Братства.',
      ],
    ],
  }),
}

function chooseVillageLayout(p, seed, why, isSea, isMountain, hasRiver) {
  if (isSea) return 'fishing'
  if (isMountain) return seed % 3 === 0 ? 'cluster' : 'terrace'
  if (hasRiver) return seed % 4 === 0 ? 'cluster' : 'street'
  const roadMatches = (why || '').match(/\d+[·:#]/g)?.length ?? 0
  if (roadMatches === 0) return 'scatter'
  if (roadMatches >= 2) return seed % 3 === 0 ? 'cluster' : 'street'
  if (p?.id && (NO_WATER_COASTAL.has(p.id) || p.id === 3817 || p.id === 3971)) return 'street'
  const pool = ['street', 'cluster', 'round', 'farmsteads']
  return pool[seed % pool.length]
}

function buildVillageDistricts(seed, layout, isRiver, isMountain) {
  if (layout === 'fishing') {
    return [...pickN(VILLAGE_COAST_WET, 2, seed), ...pickN(VILLAGE_DRY, 3, seed + 19)]
  }
  const lead = isRiver
    ? pickN(VILLAGE_RIVER_DRY, 2, seed + 7)
    : isMountain
      ? pickN(VILLAGE_HILL_DRY, 2, seed + 11)
      : []
  const dry = pickN(VILLAGE_DRY.filter((d) => !lead.includes(d)), 4 - lead.length, seed + 31)
  return [...lead, ...dry]
}

function buildVillageLandmarks(p, seed, layout, isRiver, isMountain, rawHouses) {
  const name = p.name
  if (layout === 'fishing') {
    return rawHouses >= 36
      ? [
          [
            `Рыбацкие амбары ${name}`,
            'landmark',
            'plaza',
            'Береговой приют с сухими рыбными складами и двухзаслоночной лампой на пристани.',
          ],
        ]
      : []
  }
  if (isRiver) {
    return [
      [
        `Мельничный амбар ${name}`,
        'landmark',
        'center',
        'Приречный амбар на каменных опорах у брода с весами зерна и фонарным столбом.',
      ],
    ]
  }
  if (isMountain) {
    return rawHouses >= 32
      ? [
          [
            `Приют дорожных огней ${name}`,
            'temple',
            'temple',
            'Небольшой горный приют Братства дорожных огней с очагом для путников и медными лампами без крестов.',
          ],
        ]
      : [
          [
            `Перевальный амбар ${name}`,
            'landmark',
            'plaza',
            'Каменный перевальный амбар припасов с дорожной лампой Братства.',
          ],
        ]
  }
  if (rawHouses < 26) return []
  if (seed % 2 === 0) {
    return [
      [
        `Почтовый двор ${name}`,
        'landmark',
        'plaza',
        'Двор сменных почтовых лошадей, навес для телег и столб Братства с двухзаслоночной медной лампой.',
      ],
    ]
  }
  return [
    [
      `Зерновой амбар ${name}`,
      'landmark',
      'plaza',
      'Общинный известняково-дубовый амбар с поверочными весами и доской расчётов двора.',
    ],
  ]
}

/** Возвращает спеку для всех 113 поселений Ноксворда */
export function specFor(p, baseGrow = {}, meta = {}) {
  if (!p) return null

  // Эталонная столица 3941 Верендорф (задача 31) — сохраняется без изменений
  if (p.id === 3941 || meta.slug === 'verendorf') {
    return {
      name: 'Верендорф',
      style: STYLE,
      hills: false,
      rocky: false,
      forest: 0.14,
      land: NOKS_LAND,
      roof: NOKS_ROOF,
      citadelName: 'Приречный бастион Сверки',
      grow: {
        type: 'river',
        houses: 1200,
        outside: 0.36,
        axis: baseGrow?.axis ?? 25,
        roads: 3,
        water: 18,
        stretch: 1.45,
        templeAngle: -1.15,
        plazaAngle: 2.75,
      },
      districts: VERENDORF_DISTRICTS,
      landmarks: VERENDORF_LANDMARKS,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  const why = meta.why || p.why || ''
  const named = NAMED_SPECS[p.id]
  if (named) {
    const cfg = named(p, baseGrow, why)
    return {
      style: STYLE,
      land: NOKS_LAND,
      roof: NOKS_ROOF,
      ...cfg,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  // Все 92 деревни (и запасная ветка для прочих поселений)
  const stype = p.settlement?.type || p.type || 'village'
  const slug = meta.slug || p.slug || p.name || String(p.id)
  const seed = hashStr(slug)
  const drop = reliefDrop(why)
  const terrain = p.terrain ?? 2
  const isRiver = /река\s+ось/i.test(why)
  const isSea = hasWaterNear(p, why)
  const isMountain = terrain >= 4 || drop >= 60
  const hills = terrain >= 3 || drop >= 35 || /горы/i.test(why)
  const rocky = terrain >= 4 || drop >= 60
  const layout = chooseVillageLayout(p, seed, why, isSea, isMountain, isRiver)

  const axis =
    layout === 'fishing'
      ? seaAxisFromWhy(why, baseGrow?.axis ?? 0)
      : isRiver
        ? riverAxisFromWhy(why, baseGrow?.axis ?? 0)
        : baseGrow?.axis ?? (seed % 180)

  const rawHouses = baseGrow?.houses || 32
  const houses = Math.max(40, Math.min(54, rawHouses + 12))
  const grow = {
    type: 'village',
    layout,
    houses,
    axis,
    ...(layout === 'terrace' ? { turns: 4, block: 20 } : {}),
  }

  return {
    name: p.name,
    style: STYLE,
    hills,
    rocky,
    forest: forestFor(p, stype, drop),
    land: NOKS_LAND,
    roof: NOKS_ROOF,
    px: 1,
    gen: {
      walls: 0,
      citadel: 0,
      coast: layout === 'fishing' ? 1 : 0,
      river: 0,
      plaza: 1,
      temple: 0,
    },
    grow,
    districts: buildVillageDistricts(seed, layout, isRiver, isMountain),
    landmarks: buildVillageLandmarks(p, seed, layout, isRiver, isMountain, rawHouses),
    ...(meta.place ? { place: meta.place.id } : {}),
  }
}
