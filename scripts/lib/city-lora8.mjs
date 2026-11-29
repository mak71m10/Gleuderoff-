// Патч стилей и примечательных мест (landmarks) для 8 старых стран Лоры (108 поселений с планами).
// Вызывается из scripts/lib/city-custom-countries.mjs без изменения scripts/lore/*.

export const LORA8_STYLES = {
  'Республика Шеша': 'she',
  'Вуфинская Республика': 'vuf',
  'Тоскана': 'tos',
  'Кальтранская Республика': 'kalt',
  'Архиепископия Окрупия': 'okr',
  'Архиепархия Бувезеона': 'buv',
  'Архиепархия Луправена': 'lup',
  'Архиепархия Ошоморида': 'osh',
}

const OKR_ROOF = ['#24242a', '#2e2c34', '#1e1e24', '#34323a']

// Приходы Ошоморида весной 1010 г. (для меток и гарнизонных башен)
export const OSH_PARISH = {
  mananana: 'white',
  maniya: 'white',
  sakrerina: 'white',
  vitiya: 'white',
  fidietsiya: 'white',
  koranis: 'white',
  solanora: 'white',
  solina: 'gray',
  albanana: 'gray',
  miseretsiya: 'black',
  santeriya: 'black',
}

// Шесть городов паломнической дороги Ордена Чаши в Луправене
const LUP_ROAD = new Set([
  'viteris',
  'miseroliya',
  'inanea',
  'luksiana',
  'iniana',
  'beatietsiya',
])

const ensureLm = (list, entry, matchRe = null) => {
  const idx = list.findIndex((l) => (matchRe ? matchRe.test(l[0]) : l[0] === entry[0]))
  if (idx >= 0) {
    list[idx] = entry
    return
  }
  list.push(entry)
}

const addIfMissing = (list, entry, matchRe = null) => {
  const exists = list.some((l) => (matchRe ? matchRe.test(l[0]) : l[0] === entry[0]))
  if (!exists) list.push(entry)
}

const CITY_PATCHES = {
  // 1. Республика Шеша
  torarata: (lms) => {
    addIfMissing(
      lms,
      [
        'Поле копий',
        'landmark',
        'edge',
        'Поле Стояния: утрамбованная глина, каменные подставки для щитов и высокая башня с песочными стёклами напротив.',
      ],
      /поле копий/i
    )
  },
  teriya: (lms) => {
    addIfMissing(
      lms,
      [
        'Колокольня Полудня',
        'tower',
        'plaza',
        'Башня склянок с Колоколом Полудня и Склянной палатой при храме Терии: отсюда Стояние считают и кончают.',
      ],
      /колокольня полудня|башня склянок/i
    )
  },
  soleriko: (lms) => {
    addIfMissing(
      lms,
      [
        'Склады Солерико',
        'landmark',
        'water',
        'Гавань трюмов: глухие складские сараи без окон на причале и контора Фрахта Солерико.',
      ],
      /склады солерико/i
    )
  },
  dorariko: (_lms, c) => {
    if (c?.grow) c.grow = { ...c.grow, stretch: Math.max(c.grow.stretch ?? 1, 1.55), outside: Math.max(c.grow.outside ?? 0, 0.34) }
  },

  // 2. Вуфинская Республика
  sienerone: (lms) => {
    addIfMissing(
      lms,
      [
        'Зал Сложения',
        'assembly',
        'water',
        'Круглая ротонда у гавани со светлой галереей вокруг круглого стола-диска из семи ячеек для осколков республики.',
      ],
      /зал сложения/i
    )
  },
  monate: (lms) => {
    addIfMissing(
      lms,
      [
        'Часовня Монтальдо',
        'temple',
        'center',
        'Графская часовня рода Монтальдо со стальной шкатулкой в стене, где хранится осколок Монате.',
      ],
      /часовня монтальдо/i
    )
  },
  granino: (lms) => {
    addIfMissing(
      lms,
      [
        'Бухта Гранино',
        'landmark',
        'water',
        'Тихая тёмная бухта без маяка: тёмная скала, причалы без фонарей и лодки Кастаньо.',
      ],
      /бухта гранино/i
    )
  },

  // 3. Тоскана
  akelata: (lms) => {
    addIfMissing(
      lms,
      [
        'Подвал Книги',
        'landmark',
        'big',
        'Банк Фальконьери и тяжёлый сводчатый спуск в Подвал Книги: двенадцать долговых томов за окованной дверью.',
      ],
      /подвал книги|фальконьери/i
    )
    addIfMissing(
      lms,
      [
        'Меняльные дома Акелаты',
        'landmark',
        'gate',
        'Богатые меняльные дома с аркадами, весами и вексельными столами.',
      ],
      /меняльн/i
    )
  },
  kamariko: (lms) => {
    addIfMissing(
      lms,
      [
        'Замок-хранилище Камарико',
        'castle',
        'citadel',
        'Старый замок сеньоров ди Камарико, сданный банкирам Фальконьери под хранилище векселей и казны.',
      ],
      /замок-хранилище/i
    )
    addIfMissing(
      lms,
      [
        'Соборный приют',
        'temple',
        'plaza',
        'Приют жребия при соборе: отсюда берут мальчиков, не знающих ничьих долгов.',
      ],
      /соборный приют/i
    )
  },

  // 4. Кальтранская Республика
  vakthan: (lms) => {
    addIfMissing(
      lms,
      [
        'Дом чтецов',
        'assembly',
        'plaza',
        'Дубовая скамья для семерых выпускников и медный колокольчик судьи чтения.',
      ],
      /дом чтецов/i
    )
  },
  kalagat: (lms) => {
    ensureLm(
      lms,
      [
        'Первая школа при доме воинов',
        'landmark',
        'big',
        'Первая школа Кальтрании при доме воинов: здесь на ольховых дощечках записали первые слова Букваря.',
      ],
      /школа/i
    )
    addIfMissing(
      lms,
      [
        'Очаг клана',
        'landmark',
        'center',
        'Неугасимый родовой очаг клана на скале.',
      ],
      /очаг клана/i
    )
  },

  // 5. Архиепископия Окрупия
  miseriora: (lms) => {
    addIfMissing(
      lms,
      [
        'Горн капитула',
        'assembly',
        'plaza',
        'Мощный горн капитула Ордена Наковальни: здесь ставят пробу и клейма мастеров.',
      ],
      /горн капитула/i
    )
    addIfMissing(
      lms,
      [
        'Кузницы Ордена Наковальни',
        'landmark',
        'edge',
        'Дымящие кузницы мастеров-кузнецов Окрупии с наковальнями.',
      ],
      /кузницы/i
    )
  },

  // 6. Архиепархия Бувезеона
  korina: (lms) => {
    addIfMissing(
      lms,
      [
        'Крепость Ордена Пламени',
        'castle',
        'citadel',
        'Суровая крепость Ордена Пламени и инквизиторский трибунал Бувезеоны.',
      ],
      /крепость ордена пламени/i
    )
    addIfMissing(
      lms,
      [
        'Старая ратуша и тюрьма',
        'assembly',
        'plaza',
        'Старая ратуша Корины; под ней — решётчатый подвал-яма тюрьмы.',
      ],
      /ратуша.*тюрьма|старая ратуша/i
    )
  },
  gloretsiya: (lms) => {
    ensureLm(
      lms,
      [
        'Собор Глореции (Семь пастей)',
        'temple',
        'temple',
        'Собор со скульптурными каменными львиными пастями в стенах — Семью пастями для доносов.',
      ],
      /^Храм Глореция/i
    )
  },

  // 7. Архиепархия Луправена (дополнительно к паломнической дороге)
  viteris: (lms) => {
    addIfMissing(
      lms,
      [
        'Застава Витериса',
        'landmark',
        'gate',
        'Первая застава паломнической дороги: полосатый шлагбаум, караульная будка, колодец и чёрный флаг мора.',
      ],
      /застава/i
    )
  },
  miseroliya: (lms) => {
    addIfMissing(
      lms,
      [
        'Соляная казна и копи',
        'landmark',
        'edge',
        'Соляная казна Ордена Чаши и вход в соляные копи Мисеролии.',
      ],
      /солян/i
    )
  },

  // 8. Архиепархия Ошоморида
  mananana: (lms) => {
    ensureLm(
      lms,
      [
        'Собор Манананы',
        'temple',
        'temple',
        'Собор Манананы с тёмной дверью и нарисованной углём картой одиннадцати приходов Ошомориды.',
      ],
      /^Храм Мананана/i
    )
    addIfMissing(
      lms,
      [
        'Дом Святого ордена',
        'castle',
        'center',
        'Главный орденский дом Ошомориды с большим белым крестом на фасаде.',
      ],
      /дом святого ордена/i
    )
  },
}

/**
 * Обновляет стиль, кровлю и примечательные места поселения из 8 старых стран Лоры.
 * @param {object} c Конфигурация поселения из CITIES
 * @param {object|null} _p Провинция мира
 * @param {object} _world Данные мира
 */
export function patchLora8(c, _p, _world) {
  const style = LORA8_STYLES[c.state]
  if (!style) return

  c.style = style
  c.landmarks = Array.isArray(c.landmarks) ? [...c.landmarks] : []

  // Церковные земли: убираем MARBLE из cities-auto.mjs; Окрупии — чёрные крыши
  if (style === 'okr') {
    c.roof = [...OKR_ROOF]
  } else if (style === 'buv' || style === 'lup' || style === 'osh') {
    delete c.roof
  }

  // Во всех поселениях Кальтрании обязательна школа (с ольховой дощечкой над дверью)
  if (style === 'kalt') {
    addIfMissing(
      c.landmarks,
      [
        'Школа',
        'landmark',
        'big',
        'Школа клана по Закону о букваре; над дверью висит ольховая дощечка с последним вписанным словом.',
      ],
      /школа/i
    )
  }

  // На паломнической дороге Луправена: 6 больниц-странноприимных домов Ордена Чаши
  if (style === 'lup' && LUP_ROAD.has(c.slug)) {
    const title =
      c.slug === 'miseroliya'
        ? 'Главная больница Ордена Чаши'
        : c.slug === 'beatietsiya'
          ? 'Больница у Врат Покоя'
          : 'Больница Ордена Чаши'
    const rule = c.slug === 'miseroliya' || c.slug === 'beatietsiya' ? 'plaza' : 'big'
    addIfMissing(
      c.landmarks,
      [
        title,
        'landmark',
        rule,
        'Белостенный странноприимный дом Ордена Чаши с зелёной чашей над входом для паломников дороги.',
      ],
      /госпиталь|больница/i
    )
  }

  // Тёмные (чёрные) и серые приходы Ошоморида: гарнизонные башни Ордена
  if (style === 'osh') {
    const parish = OSH_PARISH[c.slug]
    if (parish === 'gray' || parish === 'black') {
      const rule = c.slug === 'albanana' || c.slug === 'miseretsiya' ? 'plaza' : 'big'
      addIfMissing(
        c.landmarks,
        [
          'Гарнизонная башня Ордена',
          'tower',
          rule,
          'Суровая гарнизонная башня Святого ордена над площадью неблагонадёжного прихода.',
        ],
        /гарнизонная башня/i
      )
    }
  }

  // Индивидуальные городские правки
  const fn = CITY_PATCHES[c.slug]
  if (fn) fn(c.landmarks, c)
}
