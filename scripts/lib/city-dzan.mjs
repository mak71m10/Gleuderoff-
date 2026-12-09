// Конфиг 2D-планов всех 58 поселений страны Дзань Цинь (задача 38, стиль 'dzan').
export const STATE = 'Дзань Цинь'
export const STYLE = 'dzan'

/** Палитра 2D-кровель Дзань Цинь: тёмный сланец, бордово-грушевые и бирюзовые акценты */
const DZAN_ROOF = ['#3f464c', '#4a3536', '#335356', '#353a3e', '#563938']

const SEA_ANGLE_RE = /море\s+(-?\d+)°/i
const RIVER_AXIS_RE = /река\s+ось\s+(-?\d+)°/i
const DROP_RE = /перепад\s+(\d+)/i

/** Вычисляет ось берега в градусах (v = axis + 90 смотрит к морю) из строки why */
export function seaAxisFromWhy(why, fallback = 0) {
  const m = String(why || '').match(SEA_ANGLE_RE)
  return m ? (((Number(m[1]) - 90) % 360) + 360) % 360 : fallback
}

/** Ось реки из строки why («река ось X° в Y») */
export function riverAxisFromWhy(why, fallback = 0) {
  const m = String(why || '').match(RIVER_AXIS_RE)
  return m ? ((Number(m[1]) % 360) + 360) % 360 : fallback
}

/** Перепад высот из строки why */
function reliefDrop(why) {
  const m = String(why || '').match(DROP_RE)
  return m ? Number(m[1]) : 0
}

/** Определяет горный рельеф, каменистость, цвет почвы и долю леса (0.09..0.18) */
function bioFor(p, why, opts = {}) {
  const t = p?.terrain ?? 2
  const drop = reliefDrop(why)
  const hills = opts.hills ?? (t >= 3 || drop >= 35)
  const rocky = opts.rocky ?? (t >= 5 || drop >= 70)
  const land = opts.land ?? (rocky ? '#a89f84' : hills ? '#b2a88a' : '#b9b092')
  let forest = opts.forest
  if (forest == null) {
    const resGood = p?.res?.good
    const resRich = p?.res?.rich ?? 1
    if (t <= 2) forest = resGood === 'wood' ? 0.14 + resRich * 0.013 : 0.14
    else if (!rocky) forest = resGood === 'wood' ? 0.14 : 0.12
    else forest = t >= 6 ? 0.09 : 0.1
  }
  return {
    hills,
    rocky,
    land,
    forest: +Math.max(0.09, Math.min(0.18, forest)).toFixed(2),
  }
}

/** Ключевые места Дзань Цинь (8 узлов, согласованных с 3D-модулем dzan.ts, без крестов) */
const KEY_SPECS_BY_ID = {
  // 3291 Тяньян — столица, Двор двусторонней печати, пропорция existingMap (2048x1937)
  3291: (p, baseGrow, why, meta) => ({
    name: p?.name || 'Тяньян',
    hills: true,
    rocky: true,
    land: '#a89f84',
    forest: 0.1,
    citadelName: 'Двор двусторонней печати',
    px: 2,
    gen: { walls: 1, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'hill',
      houses: 460,
      outside: 0,
      axis: baseGrow?.axis ?? 40,
      roads: Math.max(2, baseGrow?.roads ?? 2),
      stretch: 1.55,
      turns: 5,
      plazaAngle: 0.2,
    },
    districts: [
      'Рынок двусторонней печати',
      'Двор резчиков Хань',
      'Школьный ряд',
      'Архивный проезд',
      'Шёлковые лавки',
      'Селитряные ворота',
      'Старый экзаменационный двор',
    ],
    landmarks: [
      [
        'Двор двусторонней печати',
        'landmark',
        'plaza',
        'Проходной печатный зал у рынка с поворотной двусторонней резной доской на двух опорах и открытыми ступенями по обе стороны; с лица объявляют меру, с оборота — срок и возврат.',
      ],
      [
        'Школа писарей и архив',
        'academy',
        'center',
        'Учебный двор за рынком, где будущие писари проходят экзамен на зеркальную резьбу и хранят заверенные архивные пробы указов.',
      ],
      [
        'Рынок бумажных расписок и шёлка',
        'landmark',
        'center',
        'Торговые ряды Тяньяна, где менялы и купцы дома Чжан принимают расчёт бумажными лянами и торгуют шёлком.',
      ],
      [
        'Склады казённой селитры',
        'warehouse',
        'gate',
        'Каменные амбары и погреба казённой селитры у ворот на береговой тракт, охраняемые реестровыми знамёнами.',
      ],
    ],
    ...(meta.place ? { place: meta.place.id } : {}),
  }),

  // 3305 Сянин — городок, суд обратного листа и рыночные ворота
  3305: (p, baseGrow) => ({
    name: p?.name || 'Сянин',
    hills: true,
    rocky: true,
    land: '#a89f84',
    forest: 0.1,
    citadelName: 'Судебный двор Ли',
    px: 2,
    gen: { walls: 1, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'hill',
      houses: 190,
      outside: 0,
      axis: baseGrow?.axis ?? 145,
      roads: Math.max(2, baseGrow?.roads ?? 2),
      stretch: 1.65,
      turns: 4,
      plazaAngle: 0.2,
    },
    districts: [
      'Возвратный суд',
      'Рыночные ворота',
      'Хлебные дворы',
      'Двор рода Ли',
      'Торговый посад',
      'Залоговый ряд',
    ],
    landmarks: [
      [
        'Суд обратного листа Сянина',
        'assembly',
        'plaza',
        'Судебный двор рода Ли: под низким навесом стоят лавки и сундуки для описей, где судья Ли Сюэ ведёт возврат береговых залогов.',
      ],
      [
        'Хлебные дворы Сянина',
        'warehouse',
        'center',
        'Зерновые дворы и крытые амбары, где Ли Чэн лично отсчитывает едокам хлеб по описям.',
      ],
      [
        'Торговые ворота Сянина',
        'landmark',
        'gate',
        'Отдельные рыночные ворота на торговую сторону городка, разводящие обозы от проезда к возвратному суду.',
      ],
    ],
  }),

  // 3271 Фэнлин — приморская база флота Береговой стражи и торговый склад Чжана
  3271: (p, baseGrow, why) => ({
    name: p?.name || 'Фэнлин',
    hills: true,
    rocky: true,
    land: '#a89f84',
    forest: 0.1,
    citadelName: 'Гавань Береговой стражи',
    px: 2,
    gen: { walls: 0, citadel: 0, coast: 1, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'port',
      walls: 0,
      outside: 0,
      layout: 'fishing',
      houses: 145,
      axis: seaAxisFromWhy(why, baseGrow?.axis ?? 195),
      roads: 2,
      stretch: 1.8,
    },
    districts: [
      '~Причал белых свай',
      '~Стоянка Береговой стражи',
      'Рыбацкий двор',
      'Склады Чжана',
      'Селитреный уступ',
    ],
    landmarks: [
      [
        'Причал Береговой стражи и две галеры',
        'landmark',
        'shore',
        'Чёрные причальные сваи с белой верхушкой и длинный навес Береговой стражи Вэй Лань, где несут дозор две сторожевые галеры и хранят описи спорных грузов.',
      ],
      [
        'Рыбацкий двор белых свай',
        'landmark',
        'center',
        'Рыбацкий двор Фэнлина за свайной пристанью мастера Вэй Нина, чьи сваи помечены белой глиной.',
      ],
      [
        'Склад харсарумских грузов Чжана',
        'warehouse',
        'edge',
        'Торговый склад фактора Чжан Мина у выезда на столичный тракт, где цену провоза до Харсарума вывешивают отдельно от цены товара.',
      ],
    ],
  }),

  // 3324 Циншань — храм Дома Света, поминальный двор и очаг для путников (без крестов)
  3324: (p, baseGrow) => ({
    name: p?.name || 'Циншань',
    hills: false,
    rocky: false,
    land: '#b9b092',
    forest: 0.15,
    citadelName: 'Обитель Циншань',
    px: 2,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 1 },
    grow: {
      type: 'cross',
      walls: 0,
      houses: 110,
      outside: 0,
      axis: baseGrow?.axis ?? 235,
      roads: Math.max(2, baseGrow?.roads ?? 2),
      templeAngle: -Math.PI / 2,
      plazaAngle: 0.2,
    },
    districts: [
      'Поминальный двор',
      'Улица глиняных ламп',
      'Храмовый очаг',
      'Бумажный ряд',
      'Порог двух зарубок',
    ],
    landmarks: [
      [
        'Обитель Циншань и поминальный двор',
        'temple',
        'temple',
        'Святилище Дома Света над широкой каменной ступенью с двумя зарубками: открытый поминальный двор с низкими глиняными лампами и очаг, выдающий похлёбку по статье о горсти. Крестов нет.',
      ],
      [
        'Двор храмовой бумаги и ламп',
        'landmark',
        'center',
        'Подворье у дороги к обители, где держат запас храмовой бумаги, глиняных светильников и сверенных архивных оттисков.',
      ],
    ],
  }),

  // 3498 Лиян — замок, проездной весовой двор и зерновой суд дома Сюй
  3498: (p, baseGrow) => ({
    name: p?.name || 'Лиян',
    hills: true,
    rocky: false,
    land: '#b2a88a',
    forest: 0.12,
    citadelName: 'Зерновой суд дома Сюй',
    px: 2,
    gen: { walls: 1, citadel: 1, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'castle',
      houses: 125,
      outside: 0.25,
      axis: baseGrow?.axis ?? 15,
      roads: Math.max(2, baseGrow?.roads ?? 2),
      stretch: 1.48,
    },
    districts: [
      'Весовой проезд',
      'Хлебные амбары Сюй',
      'Зубчатые ворота',
      'Обозный ряд',
      'Серебряный посад',
    ],
    landmarks: [
      [
        'Лиянский весовой двор и ворота',
        'landmark',
        'gate',
        'Дорожный проезд сквозь зубчатую стену и крытый весовой двор у ворот, где крестьянские и военные обозы взвешивают на одних весах.',
      ],
      [
        'Зерновой суд дома Сюй',
        'assembly',
        'citadel',
        'Отдельная палата судьи Сюй Цю за внутренней дверью от весового двора: здесь ведут книги зерновых лянов и хлебных залогов.',
      ],
    ],
  }),

  // 3388 Шаньтин — замок, нижняя галерея гирь и Дорожная палата
  3388: (p, baseGrow) => ({
    name: p?.name || 'Шаньтин',
    hills: true,
    rocky: true,
    land: '#a89f84',
    forest: 0.11,
    citadelName: 'Дорожная палата Шаньтина',
    px: 2,
    gen: { walls: 1, citadel: 1, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'castle',
      houses: 130,
      outside: 0.25,
      axis: baseGrow?.axis ?? 155,
      roads: Math.max(2, baseGrow?.roads ?? 2),
      stretch: 1.48,
    },
    districts: [
      'Нижняя галерея',
      'Подъём у ворот',
      'Вьючный двор',
      'Угольная слобода',
      'Дорожный посад',
    ],
    landmarks: [
      [
        'Замковые ворота и нижняя галерея Шаньтина',
        'landmark',
        'gate',
        'Ворота на горном подъёме и нижняя галерея, где мерщики Хань Шао хранят гири, вьючные меры и вторую резную доску дорожного сбора.',
      ],
      [
        'Дорожная палата Шаньтина',
        'castle',
        'citadel',
        'Верхний замковый двор Дорожной палаты с книгами проезжих сборов и горным караулом тракта.',
      ],
    ],
  }),

  // 3397 Сюэнин — деревня мастерицы Хань Юнь, чаны и сушильные рамки
  3397: (p, baseGrow) => ({
    name: p?.name || 'Сюэнин',
    hills: false,
    rocky: false,
    land: '#b9b092',
    forest: 0.16,
    citadelName: 'Бумажный двор Сюэнина',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: 'street',
      houses: 58,
      axis: baseGrow?.axis ?? 350,
    },
    districts: ['Бумажные чаны', 'Сушильные рамки', 'Двор Хань Юнь', 'Древесный ряд'],
    landmarks: [
      [
        'Бумажные чаны и сушильные рамки Сюэнина',
        'landmark',
        'center',
        'Неглубокие чаны для промывки бумажного волокна и двор с сушильными рамками, где Хань Юнь делает бумагу судебных проб с двумя длинными волокнами.',
      ],
    ],
  }),

  // 3507 Аньцзян — пограничный замок знамён Вэй Фэна
  3507: (p, baseGrow) => ({
    name: p?.name || 'Аньцзян',
    hills: true,
    rocky: true,
    land: '#a89f84',
    forest: 0.1,
    citadelName: 'Пограничная цитадель Аньцзяна',
    px: 2,
    gen: { walls: 1, citadel: 1, coast: 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'castle',
      houses: 115,
      outside: 0.25,
      axis: baseGrow?.axis ?? 110,
      roads: Math.max(2, baseGrow?.roads ?? 2),
      stretch: 1.48,
    },
    districts: [
      'Нижний караульный двор',
      'Навесы вьюков',
      'Войлочный ряд',
      'Перевальный въезд',
      'Гарнизонный посад',
    ],
    landmarks: [
      [
        'Нижний караульный двор Аньцзяна',
        'landmark',
        'gate',
        'Нижний караульный двор под высокими стенами, где стоят навесы для просушки войлока и разгрузки вьюков.',
      ],
      [
        'Пограничная цитадель знамён Аньцзяна',
        'castle',
        'citadel',
        'Верхняя крепость Аньцзянского знамени и Южного корпуса реестра под командой Вэй Фэна, на стене которой вывешивают караульные сводки.',
      ],
    ],
  }),
}

/** Остальные 8 замков уездов Дзань Цинь (castle, px: 2) */
const CASTLE_SPECS_BY_ID = {
  3348: {
    houses: 87,
    axisFallback: 280,
    citadelName: 'Верхняя застава Сячэна',
    districts: ['Каменная сторожка', 'Верхняя застава', 'Медный двор', 'Тупиковый подъём'],
    landmarks: [
      ['Каменная сторожка у ворот Сячэна', 'landmark', 'gate', 'Укреплённая каменная сторожка над горным тупиком, смотрящая прямо на подход к главным воротам.'],
      ['Гарнизонный двор Сячэнского знамени', 'castle', 'citadel', 'Верхний замковый двор Сотни верхней заставы и Сячэнского знамени под командой Чжан Тао.'],
    ],
  },
  3349: {
    houses: 88,
    axisFallback: 130,
    citadelName: 'Караул Миннина',
    districts: ['Нижний вьючный двор', 'Дорога трёх деревень', 'Медный уступ', 'Привратный посад'],
    landmarks: [
      ['Нижний вьючный двор Миннина', 'landmark', 'gate', 'Просторный нижний замковый двор, куда складывают тюки, снятые с вьюков на дорогах к трём береговым деревням.'],
      ['Караульный двор Миннинского узла', 'castle', 'citadel', 'Верхний двор Миннинского караула Береговой стражи, держащий связь уезда с морем.'],
    ],
  },
  3360: {
    houses: 99,
    axisFallback: 115,
    citadelName: 'Дозор Ютина',
    districts: ['Внешняя стена смены', 'Рыбацкий тракт', 'Железный уступ', 'Привратье'],
    landmarks: [
      ['Проход прибрежной смены Ютина', 'landmark', 'gate', 'Дорожный спуск под внешней стеной замка, где ходит прибрежная смена на пути к рыбакам.'],
      ['Замковый двор Ютинского караула', 'castle', 'citadel', 'Верхний караульный двор над дорогой к побережью Чжоунина.'],
    ],
  },
  3377: {
    houses: 116,
    axisFallback: 320,
    citadelName: 'Горный гарнизон Сюэцзяна',
    districts: ['Вьючный двор гарнизона', 'Двор Чжан Тао', 'Каменный склон', 'Уездные ворота'],
    landmarks: [
      ['Общий двор запасных вьюков Сюэцзяна', 'landmark', 'gate', 'Нижний двор при воротах замка, где горный гарнизон держит запасные вьюки и сёдла.'],
      ['Гарнизонный плац Сюэцзянского знамени', 'castle', 'citadel', 'Верхний замковый двор Чжан Тао и Сюэцзянского караула с ключами оружейных складов.'],
    ],
  },
  3404: {
    houses: 68,
    axisFallback: 60,
    citadelName: 'Сухой двор Хуашаня',
    districts: ['Сухой двор припасов', 'Караульный спуск', 'Железный склон', 'Дорога к причалам'],
    landmarks: [
      ['Застава причальной дороги Хуашаня', 'landmark', 'gate', 'Укреплённые ворота и караульная изба, прикрывающая спуск к береговым причалам.'],
      ['Сухой двор припасов Хуашаньского караула', 'castle', 'citadel', 'Сухой верхний двор замка Хуашань, где береговой дозор хранит запасы.'],
    ],
  },
  3427: {
    houses: 85,
    axisFallback: 265,
    citadelName: 'Палата пограничных грамот',
    districts: ['Деревянная палата', 'Пограничный торг', 'Медный уступ', 'Караульные ворота'],
    landmarks: [
      ['Застава Шаньшаньского караула', 'landmark', 'gate', 'Укреплённые ворота пограничного караула Вэй Фэна на высоком горном подъёме.'],
      ['Деревянная палата пограничных грамот Шаньшаня', 'assembly', 'citadel', 'Обшитая тёмным деревом палата за воротами замка, где хранят грамоты пограничного торга.'],
    ],
  },
  3434: {
    houses: 92,
    axisFallback: 290,
    citadelName: 'Западная застава Цинаня',
    districts: ['Двор погонщиков', 'Двор проверки вьюков', 'Западные холмы', 'Угольный ряд'],
    landmarks: [
      ['Два проверочных двора заставы Цинаня', 'landmark', 'gate', 'Раздельные привратные дворы западной заставы, где отдельно досматривают погонщиков и вьюки.'],
      ['Крепость Цинаньского знамени', 'castle', 'citadel', 'Верхняя крепость Сотни западных ворот и Цинаньского знамени на тракте к Ноксворду.'],
    ],
  },
  3506: {
    houses: 83,
    axisFallback: 345,
    citadelName: 'Застава Южного тракта',
    districts: ['Сухой склад ворот', 'Южный тракт', 'Конный караул', 'Медный склон'],
    landmarks: [
      ['Ворота со складом конского корма Хуалина', 'warehouse', 'gate', 'Ворота южного тракта со встроенным сухим складом овса и конского корма.'],
      ['Укреплённый двор Хуалинской заставы', 'castle', 'citadel', 'Верхний караульный двор, прикрывающий южный тракт через перевал Сюэшань.'],
    ],
  },
}

/** Остальные 42 поселения (2 fishing + 9 береговых + 8 речных + 23 сухопутные деревни, px: 1) */
const SETTLEMENT_SPECS_BY_ID = {
  // ---- 2 рыбацкие гавани (fishing, coastal, layout: 'fishing') ----
  3365: {
    kind: 'fishing',
    houses: 32,
    axisFallback: 220,
    citadelName: 'Общая коптильня Чжоунина',
    districts: ['~Общая коптильня', '~Причал вяленой рыбы', 'Скальный уступ', 'Рыбацкий ряд'],
    landmarks: [
      ['Коптильня Чжоунина', 'landmark', 'water', 'Береговая общая коптильня над причальными сваями, где рыбаки Чжоунина вяжут и коптят пучки вяленой рыбы.'],
    ],
  },
  3527: {
    kind: 'fishing',
    houses: 39,
    axisFallback: 325,
    citadelName: 'Стойки причала Лунчжоу',
    districts: ['~Двойной ряд стоек', '~Рыбацкий причал', 'Сушильня вёсел', 'Скальный берег'],
    landmarks: [
      ['Двойной ряд стоек Лунчжоу', 'landmark', 'water', 'Причальные мостки Лунчжоу с двойным рядом стоек, на которых сушат сети и вёсла.'],
    ],
  },

  // ---- 6 приморских деревень вплотную к воде (layout: 'fishing', coast: 1) ----
  3258: {
    kind: 'coastal-fishing',
    houses: 53,
    axisFallback: 165,
    citadelName: 'Рыночный спуск Юнина',
    districts: ['~Рыночный спуск', '~Прибойная кромка', 'Навесы сменных гирь', 'Конный взвоз'],
    landmarks: [
      ['Навесы сменных гирь Юнина', 'landmark', 'water', 'Навесы над прибрежным рыночным спуском, где держат две пары сменных гирь на случай высокой воды.'],
    ],
  },
  3264: {
    kind: 'coastal-fishing',
    houses: 59,
    axisFallback: 210,
    citadelName: 'Парусный двор Сяаня',
    districts: ['~Парусный причал', '~Солёная отмель', 'Холщовые стойки', 'Скотный край'],
    landmarks: [
      ['Холщовые стойки парусного двора Сяаня', 'landmark', 'water', 'Приморский двор Сяаня, где сдают холст на паруса и оставляют пробный локоть ткани у каждой стойки.'],
    ],
  },
  3325: {
    kind: 'coastal-fishing',
    houses: 44,
    axisFallback: 170,
    citadelName: 'Соляные плиты Минаня',
    districts: ['~Соляные плиты', '~Рыбачья полоса', 'Дворы каменщиков', 'Горный взвоз'],
    landmarks: [
      ['Соляные плиты каменщиков Минаня', 'landmark', 'water', 'Широкие плоские каменные плиты перед домами у воды, на которых каменщики Минаня сушат морскую соль.'],
    ],
  },
  3328: {
    kind: 'coastal-fishing',
    houses: 42,
    axisFallback: 195,
    citadelName: 'Парусные навесы Шаньчэна',
    districts: ['~Парусный берег', '~Лодочные мостки', 'Конопляные навесы', 'Жердевой уступ'],
    landmarks: [
      ['Парусные навесы с жердями Шаньчэна', 'landmark', 'water', 'Конопляные навесы у берега, прижатые длинными жердями, где шьют парусные строчки для дозора.'],
    ],
  },
  3341: {
    kind: 'coastal-fishing',
    houses: 46,
    axisFallback: 205,
    citadelName: 'Спускная дорожка Цзинцзяна',
    districts: ['~Каменный спуск', '~Лодочный берег', 'Навес плотников', 'Медный склон'],
    landmarks: [
      ['Каменная дорожка и навес плотников Цзинцзяна', 'landmark', 'water', 'Каменная дорожка для спуска лодок и плотницкий навес у её начала для починки сломанного набора.'],
    ],
  },
  3412: {
    kind: 'coastal-fishing',
    houses: 40,
    axisFallback: 245,
    citadelName: 'Высокий склад у отмели',
    districts: ['~Отмель снастей', '~Высокий берег', 'Убежище сетей', 'Железный уступ'],
    landmarks: [
      ['Высокий склад у отмели Аньаня', 'warehouse', 'water', 'Высокий прочный склад у морской отмели, куда рыбаки переносят сети и снасти при сильном ветре.'],
    ],
  },

  // ---- 3 береговые деревни чуть выше от моря (береговой street/cluster с coast: 1) ----
  3275: {
    kind: 'coastal-land',
    layout: 'street',
    houses: 36,
    axisFallback: 240,
    citadelName: 'Бумажные свесы Линина',
    districts: ['Бумажные свесы', 'Береговой взвоз', 'Вымочный ряд', 'Скотный выгон'],
    landmarks: [
      ['Сушильные свесы бумажных рамок Линина', 'landmark', 'center', 'Береговые дома с широкими свесами крыш над морем, где Линин раскладывает и сушит вымоченные бумажные рамки.'],
    ],
  },
  3313: {
    kind: 'coastal-land',
    layout: 'street',
    houses: 36,
    axisFallback: 195,
    citadelName: 'Каменные ступени Лихэ',
    districts: ['Каменные ступени', 'Сетевой берег', 'Масляный обмен', 'Медный склон'],
    landmarks: [
      ['Каменные ступени сушки сетей Лихэ', 'landmark', 'center', 'Широкие каменные ступени у берега Лихэ, где сушат сети и меняют сушёную рыбу на ламповое масло.'],
    ],
  },
  3462: {
    kind: 'coastal-land',
    layout: 'cluster',
    houses: 46,
    axisFallback: 255,
    citadelName: 'Высокие столбы Чжоухэ',
    districts: ['Высокие столбы', 'Лозовый край', 'Плетёные кули', 'Приморский взвоз'],
    landmarks: [
      ['Навес плетёных кулей на столбах Чжоухэ', 'landmark', 'center', 'Продуваемый навес на высоких столбах неподалёку от моря, под которым держат плетёные кули из лозы.'],
    ],
  },

  // ---- 8 речных деревень (type: 'river', walls: 0, gen.river: 1) ----
  3347: {
    kind: 'river',
    houses: 50,
    axisFallback: 235,
    citadelName: 'Двор волокна Чжоучжоу',
    districts: ['~Речной спуск', 'Сушильный двор волокна', 'Пеньковый обмен', 'Медный берег'],
    landmarks: [
      ['Общий двор сушки волокна Чжоучжоу', 'landmark', 'river', 'Приречный общий двор для сушки волокна, где пеньку меняют на бумагу.'],
    ],
  },
  3357: {
    kind: 'river',
    houses: 60,
    axisFallback: 190,
    citadelName: 'Масляные кладовые Сюэлина',
    districts: ['~Речной берег', 'Масляные кладовые', 'Угольный спуск', 'Меченые пробки'],
    landmarks: [
      ['Полуподземные масляные кладовые Сюэлина', 'landmark', 'river', 'Полуподземные кладовые у реки, где хранят масла и помечают каждую пробку именем двора.'],
    ],
  },
  3448: {
    kind: 'river',
    houses: 59,
    axisFallback: 30,
    citadelName: 'Валяльня попон Сялина',
    districts: ['~Речной берег', 'Шерстобитный двор', 'Сушильные ограды', 'Селитреный склон'],
    landmarks: [
      ['Сушильные ограды попон Сялина', 'landmark', 'river', 'Приречная валяльня шерсти для попон, чьи готовые полотнища сушат вдоль длинных оград.'],
    ],
  },
  3459: {
    kind: 'river',
    houses: 42,
    axisFallback: 10,
    citadelName: 'Мостовая застава Тяньхэ',
    districts: ['~Мостовая застава', 'Караульный двор', 'Речной подъём', 'Медный ряд'],
    landmarks: [
      ['Мостовая застава Тяньхэ', 'landmark', 'river', 'Переправа у реки с общим двором у мостовой заставы, где пересчитывают сменных караульных.'],
    ],
  },
  3470: {
    kind: 'river',
    houses: 44,
    axisFallback: 240,
    citadelName: 'Кузня обручей Юцзяна',
    districts: ['~Речная наковальня', 'Бондарный берег', 'Железные обручи', 'Лесная опушка'],
    landmarks: [
      ['Кузня обручей Юцзяна', 'landmark', 'river', 'Приречные кузни, где катают железные обручи для рыночных бочек под гул наковален до самого леса.'],
    ],
  },
  3472: {
    kind: 'river',
    houses: 44,
    axisFallback: 140,
    citadelName: 'Грушевый двор Байшаня',
    districts: ['~Речной сплав', 'Грушевые доски', 'Зеркальная резьба', 'Древесный посад'],
    landmarks: [
      ['Грушевые доски Байшаня', 'landmark', 'river', 'Двор у реки, где отбирают грушевые доски и обрезки для школы резьбы и зеркальной записи имён ученицей Чжан Су.'],
    ],
  },
  3485: {
    kind: 'river',
    houses: 50,
    axisFallback: 165,
    citadelName: 'Овсяной двор Ючэна',
    districts: ['~Овсяной причал', 'Весовая чаша', 'Торговый берег', 'Лесной выезд'],
    landmarks: [
      ['Овсяной двор с пробной чашей Ючэна', 'landmark', 'river', 'Приречный зерновой двор, где торгуют овсом и держат корм на пробу в чаше прямо над весами.'],
    ],
  },
  3546: {
    kind: 'river',
    houses: 42,
    axisFallback: 280,
    citadelName: 'Двор восковых дощечек',
    districts: ['~Речной брод', 'Восковые дощечки', 'Связка троек', 'Скотный берег'],
    landmarks: [
      ['Хранилище восковых дощечек Миняна', 'landmark', 'river', 'Приречный двор дорожных расписок, где восковые дощечки связывают по три перед отправкой.'],
    ],
  },

  // ---- 23 сухопутные и горные деревни (village, px: 1) ----
  3279: {
    kind: 'village',
    layout: 'street',
    houses: 36,
    axisFallback: 280,
    citadelName: 'Проезжий двор Фэншаня',
    districts: ['Проезжий двор писем', 'Соляной спуск', 'Столичный тракт', 'Каменный уступ'],
    landmarks: [
      ['Проезжий двор писем Фэншаня', 'landmark', 'center', 'Проезжий двор на дороге между Тяньяном и Фэнлином, где посыльные Сюй Хэ хранят запечатанные описи.'],
    ],
  },
  3286: {
    kind: 'village',
    layout: 'street',
    houses: 36,
    axisFallback: 175,
    citadelName: 'Свайные штабеля Байнина',
    districts: ['Свайные штабеля', 'Меловой край', 'Соляные склады', 'Большой тракт'],
    landmarks: [
      ['Дворы свайного леса Байнина', 'landmark', 'center', 'Дворы заготовки резервного леса для причалов, где торцы свай метят белой глиной.'],
    ],
  },
  3311: {
    kind: 'village',
    layout: 'terrace',
    houses: 58,
    axisFallback: 265,
    citadelName: 'Общий очаг Лунлина',
    districts: ['Шерстяные террасы', 'Общий очаг', 'Медный спуск', 'Верхний выгон'],
    landmarks: [
      ['Шерстяные террасы и общий очаг Лунлина', 'landmark', 'center', 'Горные террасы пастухов, развешивающих шерсть вдоль уступов и сносящих сломанные мерки к общему очагу.'],
    ],
  },
  3332: {
    kind: 'village',
    layout: 'terrace',
    houses: 56,
    axisFallback: 175,
    citadelName: 'Шёлковые дворы Фэнхэ',
    districts: ['Шёлковые станы', 'Светлые пороги', 'Железный спуск', 'Террасный ряд'],
    landmarks: [
      ['Шёлковые дворы и пороги Фэнхэ', 'landmark', 'center', 'Ткацкие дворы, где шёлковые полотнища подвешивают над порогами для проверки дневного цвета.'],
    ],
  },
  3344: {
    kind: 'village',
    layout: 'terrace',
    houses: 58,
    axisFallback: 150,
    citadelName: 'Сушильные террасы Юшаня',
    districts: ['Верхние террасы сушки', 'Грушевые пилы', 'Склон ремесленников', 'Дорожный край'],
    landmarks: [
      ['Сушильные террасы грушевых досок Юшаня', 'landmark', 'center', 'Верхние террасы дворов, где режут и сушат хозяйственные доски из груши.'],
    ],
  },
  3378: {
    kind: 'village',
    layout: 'cluster',
    houses: 44,
    axisFallback: 190,
    citadelName: 'Сажевый двор Сюэяна',
    districts: ['Сажевый двор', 'Низкие печи', 'Чёрная штукатурка', 'Лесная просека'],
    landmarks: [
      ['Печи чернильной сажи Сюэяна', 'landmark', 'center', 'Тесный двор с низкими дымными печами и чёрной от копоти штукатуркой, где гонят чернильную сажу для резчиков.'],
    ],
  },
  3390: {
    kind: 'village',
    layout: 'street',
    houses: 47,
    axisFallback: 280,
    citadelName: 'Стружечные навесы Цинцзяна',
    districts: ['Стружечные навесы', 'Вязальный ряд', 'Железный уступ', 'Дорожная сторона'],
    landmarks: [
      ['Навесы стружки для бумажных рам Цинцзяна', 'landmark', 'center', 'Двускатные навесы вдоль дороги со связками стружки для изготовления бумажных рам.'],
    ],
  },
  3391: {
    kind: 'village',
    layout: 'glade',
    houses: 48,
    axisFallback: 20,
    citadelName: 'Коровой двор Хуацзяна',
    districts: ['Коровой двор', 'Полотна между деревьев', 'Промывочная поляна', 'Лесной въезд'],
    landmarks: [
      ['Полотна промывки коры Хуацзяна', 'landmark', 'center', 'Лесная поляна с коровым двором, где между деревьями натянуты светлые полотна для промывки сырья бумажных дворов.'],
    ],
  },
  3402: {
    kind: 'village',
    layout: 'cluster',
    houses: 56,
    axisFallback: 150,
    citadelName: 'Мастерская весов Байтина',
    districts: ['Мастерская весов', 'Стена стрелок', 'Угольная кузня', 'Шаньтинский выезд'],
    landmarks: [
      ['Мастерская починки весов Байтина', 'landmark', 'center', 'Двор весовщиков для Шаньтина, на стене которого хранят сломанные стрелки весов до починки.'],
    ],
  },
  3410: {
    kind: 'village',
    layout: 'street',
    houses: 34,
    axisFallback: 65,
    citadelName: 'Плетёный двор Циннина',
    districts: ['Плетёный двор', 'Меченые ручки', 'Железная тропа', 'Проезжий ряд'],
    landmarks: [
      ['Двор плетёнок для сырого груза Циннина', 'landmark', 'center', 'Дорожный двор, выдающий путникам плетёнки для сырого груза с вырезанной меркой на ручке.'],
    ],
  },
  3411: {
    kind: 'village',
    layout: 'street',
    houses: 36,
    axisFallback: 345,
    citadelName: 'Колёсные навесы Минчэна',
    districts: ['Колёсные навесы', 'Ряд ободьев', 'Кузнечный склон', 'Гарнизонный съезд'],
    landmarks: [
      ['Колёсные навесы с ободьями Минчэна', 'landmark', 'center', 'Мастерские разборки телег для гарнизонов, под навесами которых висят длинные ряды ободьев.'],
    ],
  },
  3425: {
    kind: 'village',
    layout: 'terrace',
    houses: 56,
    axisFallback: 320,
    citadelName: 'Просяные террасы Минтина',
    districts: ['Подпорные террасы', 'Просяные навесы', 'Сноповой уступ', 'Медный край'],
    landmarks: [
      ['Подпорные террасы и сушильные навесы Минтина', 'landmark', 'center', 'Подпорные горные террасы проса с общими навесами для просушки снопов.'],
    ],
  },
  3457: {
    kind: 'village',
    layout: 'street',
    houses: 36,
    axisFallback: 265,
    citadelName: 'Угольный двор Тяньтина',
    districts: ['Угольные ямы', 'Двор мешков', 'Столярный ряд', 'Лесной тракт'],
    landmarks: [
      ['Угольный двор крытых мешков Тяньтина', 'landmark', 'center', 'Погрузочный двор древесного угля для печатников в мешках под деревянной крышкой.'],
    ],
  },
  3458: {
    kind: 'village',
    layout: 'street',
    houses: 36,
    axisFallback: 315,
    citadelName: 'Каменный двор Чжоуяна',
    districts: ['Колонны образцов', 'Каменотёсный двор', 'Дорожный склад', 'Горный выезд'],
    landmarks: [
      ['Колонны дорожного камня Чжоуяна', 'warehouse', 'center', 'Каменотёсный двор и склад дорожного камня с выставленными перед входом колоннами образцов.'],
    ],
  },
  3461: {
    kind: 'village',
    layout: 'round',
    houses: 36,
    axisFallback: 160,
    citadelName: 'Сушильня садоводов Фэнаня',
    districts: ['Садовая сушильня', 'Стена корзин', 'Плодовый край', 'Нижняя дорога'],
    landmarks: [
      ['Общественная сушильня садоводов Фэнаня', 'landmark', 'center', 'Общая садовая сушильня со счётной стеной, на которой отмечают день возврата корзин.'],
    ],
  },
  3481: {
    kind: 'village',
    layout: 'street',
    houses: 46,
    axisFallback: 165,
    citadelName: 'Обозный навес Лианя',
    districts: ['Упряжной навес', 'Обозная развилка', 'Лесная просека', 'Шорный край'],
    landmarks: [
      ['Обозный навес смены упряжи Лианя', 'landmark', 'center', 'Общий навес на сходе двух лесных дорог, где сводят обозы и меняют упряжь.'],
    ],
  },
  3511: {
    kind: 'village',
    layout: 'cluster',
    houses: 44,
    axisFallback: 150,
    citadelName: 'Ночлежный двор Хэхэ',
    districts: ['Ночлежный двор гонцов', 'Глиняный фонарь', 'Лесная сторона', 'Скотный ряд'],
    landmarks: [
      ['Ночлежный двор гонцов Хэхэ', 'landmark', 'center', 'Постоялый и ночлежный двор для гонцов Аньцзяна с дежурным глиняным фонарём на лесной стороне.'],
    ],
  },
  3512: {
    kind: 'village',
    layout: 'street',
    houses: 38,
    axisFallback: 300,
    citadelName: 'Смоляной двор Цинхэ',
    districts: ['Смоляной двор', 'Ряд кувшинов', 'Счётный угол', 'Скотный край'],
    landmarks: [
      ['Смоляной двор глиняных кувшинов Цинхэ', 'landmark', 'center', 'Хранилище смолы в глиняных кувшинах с датой сдачи на каждом сосуде во избежание спора о долге.'],
    ],
  },
  3535: {
    kind: 'village',
    layout: 'scatter',
    houses: 54,
    axisFallback: 115,
    citadelName: 'Мастерские Минлина',
    districts: ['Дубовые накладки', 'Боковые навесы', 'Ярмарочная поляна', 'Лесной край'],
    landmarks: [
      ['Мастерские дубовых накладок Минлина', 'landmark', 'center', 'Возовые мастерские с откидными боковыми навесами на время ярмарки для резки дубовых накладок.'],
    ],
  },
  3551: {
    kind: 'village',
    layout: 'street',
    houses: 36,
    axisFallback: 85,
    citadelName: 'Мерный двор Цинлина',
    districts: ['Мерная балка', 'Ткацкий ряд', 'Тележные покрышки', 'Лесная дорога'],
    landmarks: [
      ['Двор мерной балки и холста Цинлина', 'landmark', 'center', 'Ткацкий двор вдоль тракта, где отрезы холста на покрышки зерновых телег сверяют с мерной балкой.'],
    ],
  },
  3555: {
    kind: 'village',
    layout: 'round',
    houses: 38,
    axisFallback: 80,
    citadelName: 'Общий колодец Цзинаня',
    districts: ['Общий колодец', 'Постоялый двор', 'Кузнечный край', 'Лесной выезд'],
    landmarks: [
      ['Общий колодец у кузницы Цзинаня', 'landmark', 'center', 'Круглая площадь Цзинаня с общим колодцем между постоялым двором и кузницей.'],
    ],
  },
  3562: {
    kind: 'village',
    layout: 'terrace',
    houses: 56,
    axisFallback: 295,
    citadelName: 'Стойла склона Фэннина',
    districts: ['Закрытые стойла', 'Каменистый склон', 'Дорожный навес', 'Верхний уступ'],
    landmarks: [
      ['Стойла и дорожный навес Фэннина', 'landmark', 'center', 'Закрытые каменные стойла при дорожном навесе, где лошадей приучают держаться каменистого склона.'],
    ],
  },
  3565: {
    kind: 'village',
    layout: 'terrace',
    houses: 56,
    axisFallback: 105,
    citadelName: 'Перевал Сюэшаня',
    districts: ['Верхняя ступень перевала', 'Обозный навес', 'Каменный спуск', 'Южный тракт'],
    landmarks: [
      ['Перевальный навес Сюэшаня', 'landmark', 'center', 'Пустой навес на верхней ступени горного перевала для застигнутых снегопадом обозов.'],
    ],
  },
}

/**
 * Спецификации 2D-планов всех 58 поселений страны Дзань Цинь для city-custom-countries.mjs / city-organic.mjs.
 */
export function specFor(p, baseGrow = {}, meta = {}) {
  if (!p) return null

  const id = Number(p.id)
  const name = p.name || meta.slug || 'Поселение'
  const why = meta.why ?? p.why ?? ''
  const bio = bioFor(p, why)

  // 1. 8 ключевых именных мест Дзань Цинь
  const keyFactory = KEY_SPECS_BY_ID[id]
  if (keyFactory) {
    const spec = keyFactory(p, baseGrow, why, meta)
    return {
      style: STYLE,
      hills: bio.hills,
      rocky: bio.rocky,
      land: bio.land,
      forest: bio.forest,
      roof: DZAN_ROOF,
      ...spec,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  // 2. 8 уездных замков (castle, px: 2)
  const castleSpec = CASTLE_SPECS_BY_ID[id]
  if (castleSpec) {
    return {
      name,
      style: STYLE,
      hills: bio.hills,
      rocky: bio.rocky,
      land: bio.land,
      forest: bio.forest,
      roof: DZAN_ROOF,
      citadelName: castleSpec.citadelName,
      px: 2,
      gen: { walls: 1, citadel: 1, coast: 0, river: 0, plaza: 1, temple: 0 },
      grow: {
        type: 'castle',
        houses: castleSpec.houses,
        outside: 0.25,
        axis: baseGrow?.axis ?? castleSpec.axisFallback,
        roads: Math.max(2, baseGrow?.roads ?? 2),
        stretch: 1.48,
      },
      districts: castleSpec.districts,
      landmarks: castleSpec.landmarks,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  // 3. 42 прочих поселения (2 fishing, 9 береговых, 8 речных, 23 сухопутные деревни)
  const sSpec = SETTLEMENT_SPECS_BY_ID[id]
  if (sSpec) {
    const isFishing = sSpec.kind === 'fishing' || sSpec.kind === 'coastal-fishing'
    const isCoastal = isFishing || sSpec.kind === 'coastal-land' || !!p.coastal
    const isRiver = sSpec.kind === 'river'

    const axis = isRiver
      ? riverAxisFromWhy(why, baseGrow?.axis ?? sSpec.axisFallback)
      : isCoastal
        ? seaAxisFromWhy(why, baseGrow?.axis ?? sSpec.axisFallback)
        : (baseGrow?.axis ?? sSpec.axisFallback)

    const grow = isRiver
      ? {
          type: 'river',
          walls: 0,
          outside: 0,
          houses: sSpec.houses,
          water: 12,
          axis,
          roads: 2,
          stretch: 1.75,
        }
      : {
          type: 'village',
          layout: isFishing ? 'fishing' : sSpec.layout,
          houses: sSpec.houses,
          axis,
          ...(isFishing ? { stretch: 2.3 } : {}),
          ...(sSpec.layout === 'terrace' ? { turns: 4, block: 19, stretch: 2.2 } : {}),
        }

    return {
      name,
      style: STYLE,
      hills: bio.hills,
      rocky: bio.rocky,
      land: bio.land,
      forest: bio.forest,
      roof: DZAN_ROOF,
      citadelName: sSpec.citadelName,
      px: 1,
      gen: {
        walls: 0,
        citadel: 0,
        coast: isCoastal ? 1 : 0,
        river: isRiver ? 1 : 0,
        plaza: 1,
        temple: 0,
      },
      grow,
      districts: sSpec.districts,
      landmarks: sSpec.landmarks,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  // 4. Безопасный fallback для любых дополнительных поселений Дзань Цинь
  const stype = p.settlement?.type || baseGrow?.type || 'village'
  const isCoast = stype === 'fishing' || !!p.coastal
  const isRiver = !isCoast && stype !== 'castle' && RIVER_AXIS_RE.test(why)
  const axis = isRiver
    ? riverAxisFromWhy(why, baseGrow?.axis ?? 0)
    : isCoast
      ? seaAxisFromWhy(why, baseGrow?.axis ?? 0)
      : (baseGrow?.axis ?? 0)

  return {
    name,
    style: STYLE,
    hills: bio.hills,
    rocky: bio.rocky,
    land: bio.land,
    forest: bio.forest,
    roof: DZAN_ROOF,
    citadelName: isCoast ? 'Причальный двор' : 'Уездный двор',
    px: stype === 'castle' || stype === 'town' || stype === 'city' ? 2 : 1,
    gen: {
      walls: stype === 'castle' || stype === 'town' || stype === 'city' ? 1 : 0,
      citadel: stype === 'castle' ? 1 : 0,
      coast: isCoast ? 1 : 0,
      river: isRiver ? 1 : 0,
      plaza: 1,
      temple: stype === 'temple' ? 1 : 0,
    },
    grow: isRiver
      ? { type: 'river', walls: 0, outside: 0, houses: baseGrow?.houses ?? 36, water: 12, axis, roads: 2, stretch: 1.75 }
      : {
          type: 'village',
          layout: stype === 'fishing' ? 'fishing' : 'street',
          houses: Math.max(24, Math.min(58, baseGrow?.houses ?? 36)),
          axis,
        },
    districts: isCoast
      ? ['~Причальный ряд', '~Рыбацкий берег', 'Навесы описей', 'Верхний выезд']
      : ['Печатный двор', 'Складская сторона', 'Вьючный ряд', 'Околица'],
    landmarks: [
      [
        `Двор описей и навес ${name}`,
        'landmark',
        isRiver ? 'river' : stype === 'fishing' ? 'water' : 'center',
        'Уездный двор с навесом для взвешивания, хранения описей и сверки проезжих досок.',
      ],
    ],
    ...(meta.place ? { place: meta.place.id } : {}),
  }
}
