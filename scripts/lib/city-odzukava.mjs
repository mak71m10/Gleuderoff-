export const STATE = 'Одзукава'
export const STYLE = 'odzukava'

const ODZUKAVA_ROOF = ['#434e52', '#3a4448', '#4f5a5e', '#353e42', '#565048']

const SEA_ANGLE_RE = /море\s+(\d+)°/i
const DROP_RE = /перепад\s+(\d+)/i

/** Вычисляет ось берега в градусах (v = axis + 90 смотрит к морю) из строки meta.why */
export function seaAxisFromWhy(why, fallback = 0) {
  const m = String(why || '').match(SEA_ANGLE_RE)
  return m ? (Number(m[1]) - 90 + 360) % 360 : fallback
}

/** Перепад высот из meta.why */
function reliefDrop(why) {
  const m = String(why || '').match(DROP_RE)
  return m ? Number(m[1]) : 0
}

/** Определяет рельеф, каменистость, почву и долю леса по провинции и meta.why */
function bioFor(p, why, forestOverride) {
  const t = p?.terrain ?? 2
  const drop = reliefDrop(why)
  const hills = t >= 3 || drop >= 30 || /горы/i.test(why || '')
  const rocky = t >= 4 || drop >= 60
  const land = rocky ? '#ada892' : hills ? '#b6b096' : '#beb89b'
  const forest = forestOverride ?? (rocky ? 0.1 : hills ? 0.12 : 0.14)
  return { hills, rocky, land, forest }
}

/** Именные узлы Одзукавы: 3 города-порта и руины форта Сококихара */
const MAJOR_BY_ID = {
  1020: (p, _baseGrow, why, meta) => ({
    name: p?.name || 'Варутамура',
    hills: false,
    rocky: false,
    forest: 0.1,
    land: '#beb89b',
    citadelName: 'Складской периметр',
    px: 2,
    gen: { walls: 1, citadel: 0, coast: 1, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'port',
      houses: 430,
      outside: 0.32,
      axis: seaAxisFromWhy(why, 30),
      roads: 2,
      stretch: 1.56,
      plazaAngle: 0.28,
    },
    districts: [
      '~Складской периметр',
      '~Причал Береговой стражи',
      'Восточный створ',
      'Двор Службы башен',
      'Казённый проезд',
      'Ряд Хаяси',
      'Кедровый посад',
      'Сухой въезд',
    ],
    landmarks: [
      [
        'Складской периметр Двенадцати Складов',
        'warehouse',
        'gate',
        'Бывший имперский складской периметр веером по насыпной кромке: двенадцать складов из белёной глины и серой черепицы вдоль прямого проезда, единственный сухой въезд и отдельные грузовые ворота к воде.',
      ],
      [
        'Восточная мерная башня',
        'landmark',
        'center',
        'Отдельная восточная мерная башня Варутамуры на масляно-сером каменном основании: внизу сквозь открытые пролёты виден водяной бак и латунный поплавок, выше — ярус сигнальщиков.',
      ],
      [
        'Ставка Службы двух башен',
        'assembly',
        'plaza',
        'Управа Службы двух башен, где держательница часов Рэна Мори и караульный полк створов сверяют записи трёх приливов.',
      ],
      [
        'Причал и верфь Береговой стражи',
        'landmark',
        'water',
        'Свайная пристань Береговой стражи капитана Нами Каваи с поплавками уреза и стоянкой трёх сторожевых судов Варутамуры.',
      ],
    ],
    ...(meta.place ? { place: meta.place.id } : {}),
  }),

  1245: (p, _baseGrow, why) => ({
    name: p?.name || 'Фурунасато',
    hills: false,
    rocky: false,
    forest: 0.12,
    land: '#beb89b',
    citadelName: 'Лоцманский двор',
    px: 2,
    gen: { walls: 0, citadel: 0, coast: 1, river: 0, plaza: 1, temple: 1 },
    grow: {
      type: 'port',
      walls: 0,
      outside: 0.25,
      houses: 240,
      axis: seaAxisFromWhy(why, 285),
      roads: 2,
      stretch: 1.55,
      plazaAngle: 0.2,
      templeAngle: 2.55,
    },
    districts: [
      '~Свайные пристани',
      '~Навес спасателей',
      'Ряд Сэки',
      'Двор тихого огня',
      'Сушильни сетей',
      'Кедровая слобода',
      'Западный берег',
    ],
    landmarks: [
      [
        'Западная мерная башня Фурунасато',
        'landmark',
        'center',
        'Отдельно стоящая западная мерная башня на свайно-каменном цоколе с открытой доской трёх зарубок со стороны причала, водяным баком внизу и верхним сигнальным ярусом.',
      ],
      [
        'Дом тихого огня',
        'temple',
        'temple',
        'Белёный зал Дома Света и приют потерпевших крушение под серой черепицей с открытым кедровым крыльцом и гладким медным диском над входом. Крестов нет.',
      ],
      [
        'Лоцманский двор и навес спасателей',
        'assembly',
        'plaza',
        'Лоцманский двор Братства мокрого створа и длинный открытый кедровый навес над спасательными лодками Сэки и сушильными рамами сетей.',
      ],
    ],
  }),

  1364: (p, _baseGrow, why) => ({
    name: p?.name || 'Комигава',
    hills: true,
    rocky: true,
    forest: 0.11,
    land: '#ada892',
    citadelName: 'Стапельный двор',
    px: 2,
    gen: { walls: 1, citadel: 0, coast: 1, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'port',
      houses: 225,
      outside: 0.3,
      axis: seaAxisFromWhy(why, 185),
      roads: 2,
      stretch: 1.56,
      plazaAngle: 0.2,
    },
    districts: [
      '~Комигавский стапель',
      '~Причальный уступ',
      'Двор литья втулок',
      'Ряд часовщиков',
      'Сухие мастерские',
      'Кедровый склон',
      'Верхний спуск',
    ],
    landmarks: [
      [
        'Комигавский стапель-верфь',
        'landmark',
        'water',
        'Наклонный судоремонтный стапель с килевыми клетками, ремонтируемым корпусом, лебёдкой и запасом строевого кедра выше линии причала.',
      ],
      [
        'Двор литья втулок и эталонных баков',
        'landmark',
        'plaza',
        'Литейные печи дома Мори и открытый кедровый навес для калибровки эталонных водяных баков и медных поплавков.',
      ],
      [
        'Мастерская часовщиков и мерных реек',
        'landmark',
        'center',
        'Сухие мастерские часовых механиков выше причала со шкалами, калибровочными баками и досками замеров.',
      ],
    ],
  }),

  1164: (p, _baseGrow, why) => ({
    name: p?.name || 'Сококихара',
    subtitle: 'Руины имперского форта',
    custom: 'lib/city-odzukava-ruins.mjs',
    ruins: true,
    hills: true,
    rocky: true,
    forest: 0.08,
    land: '#ada892',
    px: 2,
    gen: { walls: 0, citadel: 0, coast: 1, river: 0, plaza: 0, temple: 0 },
    grow: {
      type: 'port',
      walls: 0,
      houses: 0,
      axis: seaAxisFromWhy(why, 95),
    },
    districts: [],
    landmarks: [
      [
        'Цоколь имперского форта Сококихары',
        'ruins',
        'center',
        'Низкий масляно-серый каменный цоколь разрушенного имперского сигнального форта с обрушенным краем кладки и пустыми гнёздами балок. Целой башни и жилых кварталов нет.',
      ],
      [
        'Обвалившийся мол Сококихары',
        'ruins',
        'water',
        'Остаток каменного причального мола с проломами и поваленными блоками у надломленного берегового спуска.',
      ],
      [
        'Линия приливных камней Сококихары',
        'landmark',
        'water',
        'Линия береговых валунов и приливных камней с известковыми отметками воды у внешнего буя смотрительницы Судзу.',
      ],
    ],
  }),
}

/** Индивидуальные записи всех 20 посёлков Одзукавы (4 fishing + 16 village) по provId */
const SETTLEMENTS_BY_ID = {
  // ---- 4 рыбацких посёлка (type: 'fishing') ----
  1126: {
    kind: 'fishing',
    houses: 42,
    citadelName: 'Галечная выкладка',
    districts: ['~Галечная выкладка', '~Низкие козлы', 'Лаковые рукояти', 'Лодочный ряд'],
    landmarks: [
      [
        'Галечная выкладка и сушильные козлы сетей',
        'landmark',
        'water',
        'Береговые галечные выкладки Накокагавы и низкие козлы, на которых меряют и сушат сети шириной в две связанные ладони.',
      ],
    ],
  },
  1171: {
    kind: 'fishing',
    houses: 46,
    citadelName: 'Сарай запасных вёсел',
    districts: ['~Линия прибоя', '~Сарай вёсел', 'Кедровый берег', 'Дворы лодочников'],
    landmarks: [
      [
        'Длинный сарай запасных вёсел',
        'landmark',
        'water',
        'Длинный кедровый сарай над линией прибоя Сэкоры, где хранят запасные вёсла и пережидают шторм семьи лодочников.',
      ],
    ],
  },
  1296: {
    kind: 'fishing',
    houses: 48,
    citadelName: 'Сетевые навесы',
    districts: ['~Сетевые навесы', '~Прибойный край', 'Ряд зарубок', 'Лодочный спуск'],
    landmarks: [
      [
        'Открытый навес починки сетей и штормовые зарубки',
        'landmark',
        'water',
        'Длинный сарай без стен в Ханатамуре, на косяках которого вырезаны зарубки уровней воды прошлых штормов.',
      ],
    ],
  },
  1415: {
    kind: 'fishing',
    houses: 44,
    hills: true,
    rocky: true,
    forest: 0.1,
    citadelName: 'Лодочные навесы',
    districts: ['~Лодочные навесы', '~Дощатый сход', 'Скальный берег', 'Сигнальный пост'],
    landmarks: [
      [
        'Лодочные навесы и дощатый склад стражи',
        'landmark',
        'water',
        'Открытые кедровые навесы горной Ханамуры с запасом досок, которые береговая стража берёт для ремонта настила сигнального поста.',
      ],
    ],
  },

  // ---- 16 деревень (type: 'village') ----
  1011: {
    kind: 'village',
    layout: 'fishing',
    coast: 1,
    houses: 52,
    citadelName: 'Каменные садки',
    districts: ['~Каменные садки', '~Рыбные рамы', 'Мастерская флажков', 'Туманый берег'],
    landmarks: [
      [
        'Сушильные рамы рыбы и садки Юноки',
        'landmark',
        'water',
        'Ветровые сушильные рамы для рыбы, каменные садки у берега и навес починки сменных сигнальных флажков для варутамурской башни.',
      ],
    ],
  },
  1042: {
    kind: 'river',
    houses: 68,
    water: 12,
    axisFallback: 240,
    citadelName: 'Мачтовый двор',
    districts: ['~Речной спуск', 'Мачтовый двор', 'Воловья поляна', 'Проезд стражи'],
    landmarks: [
      [
        'Дворы строгания мачтового леса и площадка обоза',
        'landmark',
        'plaza',
        'Речные дворы Хики, где волами вывозят и строгают мачтовый лес, держа рыночную площадку свободной для обоза береговой стражи.',
      ],
    ],
  },
  1043: {
    // 1043 Мокаяма — НЕ путать с 1119 Мокояма! Узкие мостки с пробами покрытия лодок на подходе к Варутамуре.
    kind: 'village',
    layout: 'fishing',
    coast: 1,
    houses: 46,
    citadelName: 'Мостки свежего лака',
    districts: ['~Узкие мостки', '~Лодочный спуск', 'Лаковый ряд', 'Дорога на Варутамуру'],
    landmarks: [
      [
        'Узкие мостки свежего покрытия Мокаямы',
        'landmark',
        'water',
        'Ремесленные мостки на подходе к Варутамуре: по оттенку свежего покрытия на досках определяют, какие лодки ещё нельзя спускать.',
      ],
    ],
  },
  1052: {
    kind: 'village',
    layout: 'street',
    houses: 54,
    forest: 0.2,
    axisFallback: 175,
    citadelName: 'Склад сигнальных стволов',
    districts: ['Строевой ряд', 'Сортирный двор', 'Галечный спуск', 'Верхняя околица'],
    landmarks: [
      [
        'Лесной двор сигнальных стволов Матамиямы',
        'landmark',
        'center',
        'Двор отбора прямых кедровых стволов для сигнальных ярусов башен; старые столбы идут на опоры береговых настилов.',
      ],
    ],
  },
  1058: {
    kind: 'village',
    layout: 'fishing',
    coast: 1,
    houses: 36,
    citadelName: 'Мастерская часовых кукол',
    districts: ['~Переправный причал', '~Лодочный сарай', 'Резной ряд', 'Островной склон'],
    landmarks: [
      [
        'Мастерская часовых кукол и лодочный сарай',
        'landmark',
        'water',
        'Островная резная мастерская Минадзимы: деревянные фигуры для водяных часов ждут переправы на верхней полке лодочного сарая.',
      ],
    ],
  },
  1070: {
    kind: 'village',
    layout: 'scatter',
    houses: 42,
    axisFallback: 185,
    citadelName: 'Таможенный обоз',
    districts: ['Воловьи дворы', 'Известковые ворота', 'Обозный ряд', 'Сенокосный край'],
    landmarks: [
      [
        'Таможенный обозный двор Синокиоки',
        'landmark',
        'center',
        'Зимние дворы воловьих упряжек таможни с известковыми отметками бесплатных смен обоза на воротах.',
      ],
    ],
  },
  1119: {
    // 1119 Мокояма — НЕ путать с 1043 Мокаяма! Закрытые сушильни лака, рукояти для Накокагавы.
    kind: 'village',
    layout: 'cluster',
    houses: 44,
    axisFallback: 25,
    citadelName: 'Сушильни лака',
    districts: ['Закрытые сушильни', 'Ряд лакировщиков', 'Двор рукоятей', 'Тракт в Накокагаву'],
    landmarks: [
      [
        'Закрытые сушильни лака Мокоямы',
        'landmark',
        'center',
        'Закрытые от пыли и влаги сушильни лака Мокоямы, откуда покрытые лаком рукояти везут рыбакам Накокагавы.',
      ],
    ],
  },
  1140: {
    // 1140 Симисато — waterNear: false! Без моря и без fishing!
    kind: 'village',
    layout: 'street',
    coast: 0,
    houses: 52,
    forest: 0.18,
    axisFallback: 35,
    citadelName: 'Навес караула',
    districts: ['Драночный ряд', 'Столярный двор', 'Старый навес', 'Лесной тракт'],
    landmarks: [
      [
        'Двор кровельной драни и караульный навес',
        'landmark',
        'center',
        'Двор заготовки кровельной драни и деревянных мерных реек у старого караульного навеса на сухом тракте.',
      ],
    ],
  },
  1180: {
    kind: 'village',
    layout: 'fishing',
    coast: 1,
    houses: 46,
    citadelName: 'Коптильни бухты',
    districts: ['~Каменная лестница', '~Наружный причал', 'Коптильный ряд', 'Двор древков'],
    landmarks: [
      [
        'Коптильни бухты и каменная лестница к причалу',
        'landmark',
        'water',
        'Коптильни рыбы и сушильни заготовок для древков над бухтой Мотатасато со ступенчатым каменным спуском к наружному причалу.',
      ],
    ],
  },
  1191: {
    kind: 'village',
    layout: 'street',
    houses: 54,
    stretch: 2.5,
    axisFallback: 90,
    citadelName: 'Канатный двор',
    districts: ['Пеньковый ряд', 'Синяя скрутка', 'Сушильные станы', 'Дорога в Фурунасато'],
    landmarks: [
      [
        'Канатный двор пенькового линя Киками',
        'landmark',
        'center',
        'Длинные канатные станы, где плетут линь из двух сортов пеньки с синей нитью вдоль скрутки для лодочников Фурунасато.',
      ],
    ],
  },
  1207: {
    kind: 'village',
    layout: 'round',
    houses: 38,
    fields: 2,
    axisFallback: 280,
    citadelName: 'Верхний выгон',
    districts: ['Верхний выгон', 'Каменные изгороди', 'Лодочный взвоз', 'Островной круг'],
    landmarks: [
      [
        'Каменные загоны и лодочный выгон Рисорадзимы',
        'landmark',
        'center',
        'Островные пастбища за низкими каменными стенами и верхний выгон, куда рыбаки перетаскивают лодки при большой воде.',
      ],
    ],
  },
  1253: {
    kind: 'village',
    layout: 'scatter',
    houses: 40,
    forest: 0.19,
    axisFallback: 115,
    citadelName: 'Сухой лесной двор',
    districts: ['Сухие дворы', 'Бревенчатый настил', 'Шпангоутный ряд', 'Причальный тракт'],
    landmarks: [
      [
        'Сухие лесные дворы Юкорумуры',
        'landmark',
        'center',
        'Склады строевого леса для судового ремонта и разборный весенний настил для спуска брёвен к воде.',
      ],
    ],
  },
  1314: {
    kind: 'village',
    layout: 'cluster',
    houses: 56,
    axisFallback: 0,
    citadelName: 'Общая печь',
    districts: ['Лоцманский постой', 'Тележный двор', 'Общая печь', 'Поворот тракта'],
    landmarks: [
      [
        'Общая печь и обозный двор Сакиоки',
        'landmark',
        'center',
        'Постоялый двор лоцманских экипажей, стоянка телег береговой стражи и общая зимняя печь разбора жалоб.',
      ],
    ],
  },
  1363: {
    kind: 'village',
    layout: 'terrace',
    houses: 60,
    hills: true,
    rocky: true,
    forest: 0.09,
    axisFallback: 150,
    citadelName: 'Каменотёсный уступ',
    districts: ['Ломка цоколей', 'Спуск полозьев', 'Ряд грузил', 'Дорога в Комигаву'],
    landmarks: [
      [
        'Каменотёсный двор башенных цоколей',
        'landmark',
        'center',
        'Горные террасы Ханокиямы, где вытёсывают камень для башенных цоколей Комигавы и мелкие грузила для сетей.',
      ],
    ],
  },
  1368: {
    kind: 'village',
    layout: 'cluster',
    houses: 54,
    hills: true,
    rocky: true,
    forest: 0.1,
    axisFallback: 330,
    citadelName: 'Ступенчатый двор',
    districts: ['Плиты рисок', 'Ступенчатый ряд', 'Огородные стены', 'Горный склон'],
    landmarks: [
      [
        'Мастерская приливных рисок и каменных ступеней',
        'landmark',
        'center',
        'Каменотёсный двор Ронососато, где отбирают плотный камень для приливных рисок и слабый камень для стен огородов.',
      ],
    ],
  },
  1400: {
    kind: 'village',
    layout: 'terrace',
    houses: 58,
    hills: true,
    rocky: true,
    forest: 0.11,
    axisFallback: 315,
    citadelName: 'Пекарня и родник',
    districts: ['Сухарная пекарня', 'Чистый родник', 'Водовозная тропа', 'Верхний уступ'],
    landmarks: [
      [
        'Пекарня сухарей и родник чистой воды',
        'landmark',
        'center',
        'Горные печи Сами, где пекари меняют сухари на рыбу, а часовщики заказывают чистую родниковую воду для испытаний латуни.',
      ],
    ],
  },
}

/**
 * Спецификации 2D-плана всех 24 поселений Одзукавы для city-custom-countries.mjs / city-organic.mjs.
 */
export function specFor(p, baseGrow = {}, meta = {}) {
  const id = p?.id
  const name = p?.name || meta.slug || 'Поселение'
  const why = meta.why || ''
  const bio = bioFor(p, why)

  // 1. Четыре именных узла: Варутамура, Фурунасато, Комигава, Сококихара
  const majorFactory = MAJOR_BY_ID[id]
  if (majorFactory) {
    const spec = majorFactory(p, baseGrow, why, meta)
    return {
      style: STYLE,
      hills: bio.hills,
      rocky: bio.rocky,
      land: bio.land,
      forest: bio.forest,
      roof: ODZUKAVA_ROOF,
      ...spec,
      ...(meta.place ? { place: meta.place.id } : {}),
    }
  }

  // 2. Индивидуальные конфигурации всех 20 поселений (4 fishing + 16 village)
  const sSpec = SETTLEMENTS_BY_ID[id]
  if (sSpec) {
    const sBio = bioFor(p, why, sSpec.forest)
    const isFishingLayout = sSpec.kind === 'fishing' || sSpec.layout === 'fishing'
    const isRiver = sSpec.kind === 'river'
    const hasCoast = isFishingLayout || sSpec.coast === 1

    const axis = isRiver
      ? (sSpec.axisFallback ?? baseGrow?.axis ?? 240)
      : hasCoast
        ? seaAxisFromWhy(why, baseGrow?.axis ?? 0)
        : (sSpec.axisFallback ?? baseGrow?.axis ?? ((id ?? 7) * 37) % 180)

    const grow = isRiver
      ? {
          type: 'river',
          walls: 0,
          outside: 0,
          houses: sSpec.houses ?? 48,
          water: sSpec.water ?? 12,
          axis,
          stretch: 1.5,
        }
      : {
          type: 'village',
          layout: sSpec.layout ?? (sSpec.kind === 'fishing' ? 'fishing' : 'street'),
          houses: sSpec.houses ?? 44,
          axis,
          ...(sSpec.fields != null ? { fields: sSpec.fields } : {}),
          ...(sSpec.stretch != null ? { stretch: sSpec.stretch } : {}),
          ...(isFishingLayout ? { stretch: sSpec.stretch ?? 2.3 } : {}),
          ...(sSpec.layout === 'terrace' ? { turns: 4, block: 20, stretch: 2.3 } : {}),
        }

    return {
      name,
      style: STYLE,
      hills: sSpec.hills ?? sBio.hills,
      rocky: sSpec.rocky ?? sBio.rocky,
      land: sBio.land,
      forest: sBio.forest,
      roof: ODZUKAVA_ROOF,
      citadelName: sSpec.citadelName,
      px: 1,
      gen: {
        walls: 0,
        citadel: 0,
        coast: hasCoast ? 1 : 0,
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

  // 3. Безопасный fallback (на случай новых поселений)
  const stype = p?.settlement?.type || baseGrow?.type || 'village'
  const isFish = stype === 'fishing' && p?.waterNear !== false
  return {
    name,
    style: STYLE,
    hills: bio.hills,
    rocky: bio.rocky,
    land: bio.land,
    forest: bio.forest,
    roof: ODZUKAVA_ROOF,
    citadelName: isFish ? 'Лодочный причал' : 'Кедровый двор',
    px: 1,
    gen: { walls: 0, citadel: 0, coast: isFish ? 1 : 0, river: 0, plaza: 1, temple: 0 },
    grow: {
      type: 'village',
      layout: isFish ? 'fishing' : 'street',
      houses: Math.max(36, Math.min(54, baseGrow?.houses || 42)),
      axis: isFish ? seaAxisFromWhy(why, baseGrow?.axis ?? 0) : (baseGrow?.axis ?? 0),
      ...(isFish ? { stretch: 2.3 } : {}),
    },
    districts: isFish
      ? ['~Сушильные рамы', '~Лодочный спуск', 'Кедровый ряд', 'Дальний берег']
      : ['Кедровый ряд', 'Сушильный двор', 'Ремесленный край', 'Околица'],
    landmarks: [
      isFish
        ? ['Лодочный спуск и сушильные рамы', 'landmark', 'water', 'Спуск для лодок и открытые сушильные рамы для сетей.']
        : ['Ремесленный навес двора', 'landmark', 'center', 'Открытый кедровый навес с чистой водой и запасом инструмента.'],
    ],
    ...(meta.place ? { place: meta.place.id } : {}),
  }
}
