// Конфиг 2D-планов всех 21 поселения страны Горы Века («Монастырские долины Гор Века», стиль 'veka').
export const STATE = 'Горы Века'
export const STYLE = 'veka'

/** Палитра 2D-кровель Гор Века: красный зал монастырей, сланцы долин, тёмная хвоя и тёплая глина */
const VEKA_ROOF = ['#752f33', '#465b6a', '#624039', '#374d49', '#5a4a42']

const RIVER_AXIS_RE = /река\s+ось\s+(-?\d+)°/i
const DROP_RE = /перепад\s+(\d+)/i

/** Ось реки из строки why («река ось X° в Y») */
function riverAxisFromWhy(why, fallback = 0) {
  const m = String(why || '').match(RIVER_AXIS_RE)
  return m ? ((Number(m[1]) % 360) + 360) % 360 : fallback
}

/** Перепад высот из строки why */
function reliefDrop(why) {
  const m = String(why || '').match(DROP_RE)
  return m ? Number(m[1]) : 0
}

/** Определяет горный рельеф, каменистость, почву и долю хвойного леса */
function bioFor(p, why, opts = {}) {
  const t = p?.terrain ?? 2
  const drop = reliefDrop(why)
  const hills = opts.hills ?? true
  const rocky = opts.rocky ?? (t >= 3 || drop >= 45)
  const land = rocky ? '#b0aa94' : hills ? '#b9b498' : '#bdb99d'
  const forest = opts.forest ?? (rocky ? 0.1 : 0.12)
  return { hills, rocky, land, forest }
}

/** Индивидуальные записи всех 21 поселений Гор Века по provId */
const SPECS_BY_ID = {
  // ---- Столица и 2 города (town, px: 2) ----

  // 3975 Дальенберг — столица: открытые белые гостевые террасы и ступенчатый монастырь Красной Кровли (без громоздкой крепостной стены)
  3975: (p, baseGrow, why, meta) => ({
    name: p?.name || 'Дальенберг',
    hills: true,
    rocky: true,
    forest: 0.11,
    land: '#b0aa94',
    citadelName: 'Монастырь Красной Кровли',
    px: 2,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 1 },
    grow: {
      type: 'cross',
      walls: 0,
      outside: 0,
      houses: 412,
      axis: baseGrow?.axis ?? 285,
      dirs: baseGrow?.dirs ?? [0, 250, 120],
      roads: Math.max(3, baseGrow?.roads ?? 3),
      stretch: 1.48,
      templeAngle: -1.15,
      plazaAngle: 0.2,
    },
    districts: [
      'Белые гостевые террасы',
      'Ступени Красной Кровли',
      'Соляной съезд',
      'Двор Эренвальдов',
      'Ряд паломников',
      'Ущелье вьюков',
      'Нижняя дверь',
    ],
    landmarks: [
      [
        'Ступенчатый монастырь Красной Кровли',
        'temple',
        'temple',
        'Главный монастырский ансамбль Дальенберга над белыми гостевыми террасами: белёные откосы, красный зал реестра Обета, тёмные деревянные карнизы, широкая парадная лестница с цепью тёплых ламп и нишей для мокрой обуви. Крестов нет.',
      ],
      [
        'Красный зал путевых книг',
        'assembly',
        'plaza',
        'Палата настоятельницы Ирмы Эренвальд на главной площади с открытой книгой смен, досками вместимости приютов и знаком Обета.',
      ],
      [
        'Белые гостевые террасы',
        'landmark',
        'center',
        'Длинные белёные корпуса ночлега для путников со светящимися окнами, нишами для обуви и открытыми створками Обета у входа.',
      ],
      [
        'Вьючный двор под ступенями',
        'landmark',
        'gate',
        'Нижний караванный и вьючный двор ниже лестницы монастыря для погонщиков, сменных упряжек и разгрузки обозов.',
      ],
    ],
    ...(meta.place ? { place: meta.place.id } : {}),
  }),

  // 3983 Корфельд — западный соляной и приёмный двор дома Ротманов
  3983: (p, baseGrow) => ({
    name: p?.name || 'Корфельд',
    hills: true,
    rocky: false,
    forest: 0.11,
    land: '#b9b498',
    citadelName: 'Приёмный двор Ротманов',
    px: 2,
    gen: { walls: 1, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'road',
      houses: Math.max(165, Math.min(190, (baseGrow?.houses || 130) + 45)),
      outside: 0.28,
      axis: baseGrow?.axis ?? 225,
      roads: Math.max(2, baseGrow?.roads ?? 2),
      stretch: 1.52,
      plazaAngle: 0.22,
    },
    districts: [
      'Приёмный двор Ротманов',
      'Соляной тракт',
      'Складская сторона',
      'Западная застава',
      'Возчицкий ряд',
      'Караванный посад',
    ],
    landmarks: [
      [
        'Западный приёмный двор Ротманов',
        'assembly',
        'plaza',
        'Гостевой и приёмный двор дома Ротманов с широкой распашной створкой на Соляной тракт и досками дежурств.',
      ],
      [
        'Соляные склады тракта',
        'warehouse',
        'center',
        'Длинные белёные склады позади гостевого двора со штабелями соли для Ноксворда и весами приёма.',
      ],
      [
        'Застава Соляного тракта',
        'landmark',
        'gate',
        'Дорожная застава у въезда на западный путь с низкой белёной стенкой, фонарём и знаком Обета.',
      ],
    ],
  }),

  // 4094 Коренбург — восточный город и гарнизон II легиона Коренбургского
  4094: (p, baseGrow) => ({
    name: p?.name || 'Коренбург',
    hills: true,
    rocky: false,
    forest: 0.11,
    land: '#b9b498',
    citadelName: 'Монастырский двор Коренбурга',
    px: 2,
    gen: { walls: 1, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 1 },
    grow: {
      type: 'cross',
      houses: Math.max(245, Math.min(275, (baseGrow?.houses || 241) + 24)),
      outside: 0.32,
      axis: baseGrow?.axis ?? 35,
      dirs: baseGrow?.dirs ?? [0, 215, 110],
      roads: Math.max(3, baseGrow?.roads ?? 3),
      stretch: 1.48,
      templeAngle: -1.15,
      plazaAngle: 0.2,
    },
    districts: [
      'Монастырский двор',
      'Торговый ряд шерсти',
      'Гарнизонный плац',
      'Восточные ворота',
      'Шорная слобода',
      'Караванный спуск',
      'Привратный посад',
    ],
    landmarks: [
      [
        'Гарнизон и монастырский двор Коренбурга',
        'temple',
        'temple',
        'Двор II легиона Коренбургского и монастырская обитель Восточного хода с белёными стенами, красной кровлей, нишей для обуви и знаком Обета. Крестов нет.',
      ],
      [
        'Торговый навес шерсти и ремней',
        'assembly',
        'plaza',
        'Длинный кедровый навес между монастырским двором и воротами, где принимают квитанции Лангината на шерсть и упряжные ремни.',
      ],
      [
        'Восточные ворота Коренбурга',
        'landmark',
        'gate',
        'Застава Восточного хода у въезда в Коренбург с низкой белёной стенкой, распашными створками и фонарями.',
      ],
    ],
  }),

  // ---- Ключевые посты и речные поселения (village, px: 1) ----

  // 3939 Обербрук — застигнутый обвалом / осадкой мост Брукнеров
  3939: (p, baseGrow) => ({
    name: p?.name || 'Обербрук',
    hills: true,
    rocky: true,
    forest: 0.1,
    land: '#b0aa94',
    citadelName: 'Пост мостовщиков Брукнеров',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'cluster',
      houses: 44,
      axis: baseGrow?.axis ?? 220,
      stretch: 1.4,
    },
    districts: ['Мостовой спуск', 'Двор Брукнеров', 'Осыпной край', 'Верхний посад'],
    landmarks: [
      [
        'Осевший мост Обербрука',
        'landmark',
        'center',
        'Осевший после обвала каменный мост Брукнеров: под провисшим пролётом висит строительный отвес, а у кладки сложены запасные стропила.',
      ],
    ],
  }),

  // 3957 Унтерербург — общий западный узел и доска Руты Фальк
  3957: (p, baseGrow) => ({
    name: p?.name || 'Унтерербург',
    hills: true,
    rocky: false,
    forest: 0.12,
    land: '#b9b498',
    citadelName: 'Западная развилка',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'street',
      houses: 34,
      axis: baseGrow?.axis ?? 235,
      stretch: 2.2,
    },
    districts: ['Западная развилка', 'Двор Фальков', 'Корфельдский выезд', 'Окраина спуска'],
    landmarks: [
      [
        'Западная развилка и доска Руты',
        'landmark',
        'center',
        'Общий западный узел дорог на Обербрук и Хольцштейн: у низкой белёной заставы с фонарём висит доска Руты с двумя открытыми створками.',
      ],
    ],
  }),

  // 4026 Хольцштейн — резервный приют обходного хода с длинной лежанкой и одним низким светом над дверью
  4026: (p, baseGrow) => ({
    name: p?.name || 'Хольцштейн',
    hills: true,
    rocky: true,
    forest: 0.16,
    land: '#b0aa94',
    citadelName: 'Приют Штайнеров',
    px: 1,
    gen: { walls: 1, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    // город-образец плотной застройки (5260 жителей)
    grow: {
      dense: true,
      houses: 330,
      axis: baseGrow?.axis ?? 90,
      roads: 3,
      stretch: 1.45,
    },
    districts: ['Длинная лежанка', 'Приют обхода', 'Двор Штайнеров', 'Дровяной уступ'],
    landmarks: [
      [
        'Резервный приют с длинной лежанкой',
        'landmark',
        'center',
        'Запасной приют дома Штайнеров на обходном ходе: открытый деревянный навес ведёт к низкой печи и длинной лежанке с щепками дежурных. Над дверью горит один низкий светильник.',
      ],
    ],
  }),

  // 4039 Герталь — восточная сменная застава
  4039: (p, baseGrow) => ({
    name: p?.name || 'Герталь',
    hills: true,
    rocky: false,
    forest: 0.12,
    land: '#b9b498',
    citadelName: 'Восточная застава',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'street',
      houses: 48,
      axis: baseGrow?.axis ?? 110,
      stretch: 2.2,
    },
    districts: ['Восточная смена', 'Навес расписок', 'Караванный подъём', 'Верхний ряд'],
    landmarks: [
      [
        'Восточная сменная застава Герталя',
        'landmark',
        'center',
        'Застава восточной смены: открытый навес над каменными ступенями для провожатых и сухих расписок, низкая стена и дорожный фонарь.',
      ],
    ],
  }),

  // 4049 Ройинбах — речные террасы и разборные настилы
  4049: (p, baseGrow, why) => ({
    name: p?.name || 'Ройинбах',
    hills: true,
    rocky: false,
    forest: 0.13,
    land: '#b9b498',
    citadelName: 'Травяные террасы',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 1, plaza: 1, temple: 0 },
    grow: {
      type: 'river',
      walls: 0,
      outside: 0,
      houses: 44,
      water: 12,
      axis: riverAxisFromWhy(why, baseGrow?.axis ?? 145),
      roads: 2,
      stretch: 1.75,
    },
    districts: ['~Травяные террасы', 'Разборные настилы', 'Двор Ротманов', 'Речной спуск'],
    landmarks: [
      [
        'Сушильни лекарственных трав и речные настилы',
        'landmark',
        'river',
        'Береговые террасы Ройинбаха с сушильнями лекарственных трав, полкой для промокших записок и разборными настилами между дворами.',
      ],
    ],
  }),

  // 4098 Лининфельд — террасы над водой, приречная мельница с высоким помостом
  4098: (p, baseGrow, why) => ({
    name: p?.name || 'Лининфельд',
    hills: true,
    rocky: false,
    forest: 0.13,
    land: '#b9b498',
    citadelName: 'Высокий помост',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 1, plaza: 1, temple: 0 },
    grow: {
      type: 'river',
      walls: 0,
      outside: 0,
      houses: 44,
      water: 12,
      axis: riverAxisFromWhy(why, baseGrow?.axis ?? 305),
      roads: 2,
      stretch: 1.75,
    },
    districts: ['~Приречная мельница', 'Высокий помост', 'Водяные террасы', 'Грузовой берег'],
    landmarks: [
      [
        'Приречная мельница и высокий помост Лининфельда',
        'landmark',
        'river',
        'Приречная мельница на террасах над водой с высоким деревянным погрузочным помостом для приёма грузов в разлив.',
      ],
    ],
  }),

  // ---- Остальные 12 горных сёл (village, px: 1) ----

  // 3895 Зониндорф — смолистые жерди под кровлей у школьной лампы
  3895: (p, baseGrow) => ({
    name: p?.name || 'Зониндорф',
    hills: true,
    rocky: false,
    forest: 0.18,
    land: '#b9b498',
    citadelName: 'Жердевой двор',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'street',
      houses: baseGrow?.houses ?? 46,
      axis: baseGrow?.axis ?? 235,
      stretch: 2.2,
    },
    districts: ['Жердевой двор', 'Смоляной край', 'Школьная лампа', 'Лесной спуск'],
    landmarks: [
      [
        'Навес смолистых жердей у школьной лампы Зониндорфа',
        'landmark',
        'center',
        'Крытый двор Зониндорфа, где под кровлей у школьной лампы хранят готовые связки смолистых жердей для настилов.',
      ],
    ],
  }),

  // 3911 Росталь — двухцветные пеньковые канаты-поручни
  3911: (p, baseGrow) => ({
    name: p?.name || 'Росталь',
    hills: true,
    rocky: false,
    forest: 0.12,
    land: '#b9b498',
    citadelName: 'Канатный двор',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'street',
      houses: 34,
      axis: baseGrow?.axis ?? 325,
      stretch: 2.3,
    },
    districts: ['Канатный двор', 'Пеньковый ряд', 'Двор Фальков', 'Верхний край'],
    landmarks: [
      [
        'Канатный двор двухцветной пеньки Росталя',
        'landmark',
        'center',
        'Длинные канатные станы Росталя, где вьют поручни из двух цветов пеньки, чтобы износ пряди был виден издалека.',
      ],
    ],
  }),

  // 3920 Остенгард — летние дозорные и два низких навеса для смен и вьюков
  3920: (p, baseGrow) => ({
    name: p?.name || 'Остенгард',
    hills: true,
    rocky: true,
    forest: 0.11,
    land: '#b0aa94',
    citadelName: 'Застава Остенгарда',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'terrace',
      houses: 56,
      axis: baseGrow?.axis ?? 65,
      turns: 4,
      block: 19,
      stretch: 2.2,
    },
    districts: ['Летний дозор', 'Два навеса вьюков', 'Заставный уступ', 'Перевальный край'],
    landmarks: [
      [
        'Застава и два навеса вьюков Остенгарда',
        'landmark',
        'center',
        'Пост летних дозорных Остенгарда с низкой заставой, фонарём и двумя низкими навесами для смен и вьюков.',
      ],
    ],
  }),

  // 3979 Бадштадт — «рядом ничего», круговая деревня с купальным двором шерстяных покрывал
  3979: (p, baseGrow) => ({
    name: p?.name || 'Бадштадт',
    hills: true,
    rocky: false,
    forest: 0.12,
    land: '#b9b498',
    citadelName: 'Купальный двор',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'round',
      houses: 42,
      axis: baseGrow?.axis ?? 20,
      stretch: 1,
    },
    districts: ['Купальный двор', 'Сушильня рукавиц', 'Двор Штайнеров', 'Околица'],
    landmarks: [
      [
        'Купальный двор шерсти и сушильня Бадштадта',
        'landmark',
        'plaza',
        'Низкий каменный купальный двор Бадштадта, где стирают шерстяные покрывала и у лампы сушат рукавицы.',
      ],
    ],
  }),

  // 3994 Эльмхайм — строгание дверных щепок и бирок
  3994: (p, baseGrow) => ({
    name: p?.name || 'Эльмхайм',
    hills: true,
    rocky: false,
    forest: 0.15,
    land: '#b9b498',
    citadelName: 'Щепной двор',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'scatter',
      houses: baseGrow?.houses ?? 52,
      axis: baseGrow?.axis ?? 340,
    },
    districts: ['Резка бирок', 'Щепной двор', 'Проводниковый ряд', 'Хвойная околица'],
    landmarks: [
      [
        'Мастерская дверных щепок и бирок Эльмхайма',
        'landmark',
        'center',
        'Двор резчиков Эльмхайма, где строгают дверные щепки дежурных и режут бирки для проводников, читаемые на морозе.',
      ],
    ],
  }),

  // 4016 Амервейлер — две нижние ветрозащитные террасы для веяния ячменя
  4016: (p, baseGrow) => ({
    name: p?.name || 'Амервейлер',
    hills: true,
    rocky: true,
    forest: 0.1,
    land: '#b0aa94',
    citadelName: 'Ячменные террасы',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'terrace',
      houses: 56,
      axis: baseGrow?.axis ?? 275,
      turns: 4,
      block: 19,
      stretch: 2.2,
    },
    districts: ['Ветрозащитные террасы', 'Ячменный двор', 'Веяльный уступ', 'Верхняя тропа'],
    landmarks: [
      [
        'Ветрозащитные террасы и веяльня Амервейлера',
        'landmark',
        'center',
        'Две нижние белёные террасы Амервейлера с высокими стенами от ветра, где веют ячмень для монастырских кухонь.',
      ],
    ],
  }),

  // 4038 Норенлаге — продуваемые выпасы и загоны с карманами для сена
  4038: (p, baseGrow) => ({
    name: p?.name || 'Норенлаге',
    hills: true,
    rocky: false,
    forest: 0.11,
    land: '#b9b498',
    citadelName: 'Вьючный выпас',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'cluster',
      houses: baseGrow?.houses ?? 50,
      axis: baseGrow?.axis ?? 335,
    },
    districts: ['Карманные загоны', 'Вьючный выпас', 'Сенной край', 'Трактовый конец'],
    landmarks: [
      [
        'Карманные загоны и выпас вьючных Норенлаге',
        'landmark',
        'center',
        'Скотные и вьючные загоны Норенлаге на продуваемом выпасе со стенами, выложенными карманами для сухого сена.',
      ],
    ],
  }),

  // 4043 Орберг — обжиг глиняных подставок для ламп
  4043: (p, baseGrow) => ({
    name: p?.name || 'Орберг',
    hills: true,
    rocky: true,
    forest: 0.11,
    land: '#b0aa94',
    citadelName: 'Печной двор Орберга',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'cluster',
      houses: baseGrow?.houses ?? 54,
      axis: baseGrow?.axis ?? 150,
    },
    districts: ['Печной двор', 'Гончарный ряд', 'Обжиговый уступ', 'Каменная околица'],
    landmarks: [
      [
        'Гончарные печи подставок Орберга',
        'landmark',
        'center',
        'Печной двор Орберга с дымящими гончарными печами и каменными столами, куда выставляют обожжённые глиняные подставки для ламп.',
      ],
    ],
  }),

  // 4074 Коринталь — овсяный амбар с нижней нишей весового камня
  4074: (p, baseGrow) => ({
    name: p?.name || 'Коринталь',
    hills: true,
    rocky: false,
    forest: 0.12,
    land: '#b9b498',
    citadelName: 'Овсяной амбар',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'scatter',
      houses: baseGrow?.houses ?? 42,
      axis: baseGrow?.axis ?? 115,
    },
    districts: ['Ниша весового камня', 'Овсяный двор', 'Вьючный спуск', 'Околица'],
    landmarks: [
      [
        'Амбар овса и весовой камень Коринталя',
        'landmark',
        'center',
        'Овсяный амбар снабжения застав: в нижней арочной нише амбара стоит весовой камень, куда заводят вьючное животное.',
      ],
    ],
  }),

  // 4079 Веденберг — дозор над подъёмом к Коренбургу и один светильник к ночлегу
  4079: (p, baseGrow) => ({
    name: p?.name || 'Веденберг',
    hills: true,
    rocky: true,
    forest: 0.12,
    land: '#b0aa94',
    citadelName: 'Дозор Веденберга',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'terrace',
      houses: 56,
      axis: baseGrow?.axis ?? 45,
      turns: 4,
      block: 19,
      stretch: 2.2,
    },
    districts: ['Дозорный подъём', 'Одиночный светильник', 'Ночлежный уступ', 'Дорога в Коренбург'],
    landmarks: [
      [
        'Дозорный пост и светильник Веденберга',
        'landmark',
        'center',
        'Высокий дозор над подъёмом к Коренбургу, где один яркий дозорный светильник указывает путникам дорогу к ночлегу.',
      ],
    ],
  }),

  // 4085 Дорнельгард — резка кожаных ремней и скоб для упряжи
  4085: (p, baseGrow) => ({
    name: p?.name || 'Дорнельгард',
    hills: true,
    rocky: false,
    forest: 0.13,
    land: '#b9b498',
    citadelName: 'Ременной двор',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'cluster',
      houses: baseGrow?.houses ?? 52,
      axis: baseGrow?.axis ?? 210,
    },
    districts: ['Ременной двор', 'Скобяной ряд', 'Упряжная слобода', 'Трактовый сход'],
    landmarks: [
      [
        'Ременно-скобяная мастерская Дорнельгарда',
        'landmark',
        'center',
        'Мастерская упряжи Дорнельгарда, где режут кожаные ремни, куют скобы и вдавливают клеймо мастера у крайнего отверстия.',
      ],
    ],
  }),

  // 4117 Кирхельбург — починка дорожных ламп и поленницы под лестницей
  4117: (p, baseGrow) => ({
    name: p?.name || 'Кирхельбург',
    hills: true,
    rocky: false,
    forest: 0.14,
    land: '#b9b498',
    citadelName: 'Ламповый двор',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'terrace',
      houses: 56,
      axis: baseGrow?.axis ?? 235,
      turns: 4,
      block: 19,
      stretch: 2.2,
    },
    districts: ['Нижний дом поленниц', 'Ламповый двор', 'Лестничный уступ', 'Поздняя смена'],
    landmarks: [
      [
        'Мастерская ламп и поленница Кирхельбурга',
        'landmark',
        'center',
        'Нижний дом под каменной лестницей Кирхельбурга, где чинят дорожные лампы и складывают сухие поленья для поздней смены.',
      ],
    ],
  }),
}

/**
 * Спецификации 2D-плана всех 21 поселения страны Горы Века для city-custom-countries.mjs / city-organic.mjs.
 */
export function specFor(p, baseGrow = {}, meta = {}) {
  const id = p?.id
  const name = p?.name || meta.slug || 'Поселение'
  const why = meta.why || ''
  const bio = bioFor(p, why)
  const factory = SPECS_BY_ID[id]

  if (factory) {
    const spec = factory(p, baseGrow, why, meta)
    return {
      style: STYLE,
      hills: bio.hills,
      rocky: bio.rocky,
      land: bio.land,
      forest: bio.forest,
      roof: VEKA_ROOF,
      ...spec,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  // Безопасный fallback для любых дополнительных горных поселений
  const stype = p?.settlement?.type || baseGrow?.type || 'village'
  const isTown = stype === 'town' || stype === 'city'
  return {
    name,
    style: STYLE,
    hills: bio.hills,
    rocky: bio.rocky,
    land: bio.land,
    forest: bio.forest,
    roof: VEKA_ROOF,
    citadelName: 'Двор Обета',
    px: isTown ? 2 : 1,
    gen: { walls: isTown ? 1 : 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: isTown
      ? {
          type: 'road',
          houses: Math.max(120, Math.min(200, baseGrow?.houses || 140)),
          outside: 0.3,
          axis: baseGrow?.axis ?? 0,
          roads: Math.max(2, baseGrow?.roads ?? 2),
          stretch: 1.5,
        }
      : {
          type: 'village',
          layout: 'terrace',
          houses: Math.max(34, Math.min(48, baseGrow?.houses || 40)),
          axis: baseGrow?.axis ?? 0,
          turns: 4,
          block: 20,
          stretch: 2.2,
        },
    districts: ['Гостевые террасы', 'Сменный двор', 'Вьючный ряд', 'Верхний уступ'],
    landmarks: [
      [
        'Дорожный приют и застава Обета',
        'landmark',
        'center',
        'Придорожный приют и застава Гор Века с низкой белёной стенкой, навесом, щепками дежурных и знаком Обета. Крестов нет.',
      ],
    ],
    ...(meta.place ? { place: meta.place.id } : {}),
  }
}
