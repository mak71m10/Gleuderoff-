export const STATE = 'Великая Восточная Башня'
export const STYLE = 'etow'

const ETOW_ROOF = ['#4a7060', '#9a6e32', '#3e5e50', '#b0803a', '#344e44']
const CAPITAL_ROOF = ['#b0803a', '#4a7060', '#c49242', '#3e5e50', '#9a6e32']

const DROP_RE = /перепад\s+(\d+)/i

/** Извлекает перепад высоты из диагностической строки why (city-grow.mjs) */
function reliefDrop(why) {
  const m = String(why || '').match(DROP_RE)
  return m ? Number(m[1]) : 0
}

/**
 * Особые настройки по конкретным поселениям Великой Восточной Башни (21 провинция).
 * Индивидуальные поля переопределяют типовые раскладки (city / port / fishing / village).
 */
const OVERRIDES = {
  Фианндил: {
    forest: 0.32,
    hills: true,
    rocky: false,
    citadelName: 'Коллегия Пяти Дворов',
    roof: CAPITAL_ROOF,
    grow: (g) => ({
      ...g,
      type: 'river',
      houses: Math.max(1350, Math.min(1650, g.houses || 1474)),
      outside: 0.42,
      water: 15,
      roads: 4,
      stretch: 1.45,
      plazaAngle: 0.16,
      templeAngle: 2.75,
    }),
    districts: [
      '~Двор Школы Воды',
      'Двор Школы Сна',
      'Двор Школы Свода',
      'Двор Школы Опыта',
      'Двор Школы Числа',
      '~Пекарный берег',
      'Заручейный посад',
    ],
    landmarks: [
      [
        'Великая Восточная Башня',
        'castle',
        'center',
        'Башня Книги Неба из белого камня с бронзовым куполом Зала Книги и светящейся верхушкой над пятью университетскими Дворами.',
      ],
      [
        'Пекарня Ханны',
        'landmark',
        'plaza',
        'Хлебный стол Коллегии Исхода: здесь семеро немагов-судей бобами решают, сбылось ли слово.',
      ],
      [
        'Ярус переписчиков',
        'temple',
        'temple',
        'Зал библиотек и переписчиков: верхний ярус обгорел в пожаре 994 года; слово Школы Сна засчитано пятью голосами.',
      ],
      [
        'Мост Пяти Дворов',
        'landmark',
        'river',
        'Рухнувший в 1009 году мост через ручей к Дворам: поверх подпиленных каменных опор перекинуты доски.',
      ],
      [
        'Двор Пяти Школ',
        'assembly',
        'edge',
        'Университетский квартал с каменными аркадами и мостиками между школами.',
      ],
    ],
  },

  Теэльондо: {
    forest: 0.28,
    hills: false,
    rocky: false,
    citadelName: 'Обитель Школы Воды',
    grow: (g) => ({
      ...g,
      type: 'port',
      houses: Math.max(360, g.houses || 363),
      outside: 0.32,
      roads: 3,
    }),
    districts: [
      '~Гавань Сгоревшей Верфи',
      '~Пристань Школы Воды',
      'Меняльный дом Карсы',
      'Двор Лоцманов',
      'Рыбный посад',
      'Канатный ряд',
    ],
    landmarks: [
      [
        'Сгоревшая верфь',
        'landmark',
        'water',
        'Обугленный чёрный остов верфи, вспыхнувшей в 1008 г. ровно в срок; спальника Школы Сна видели в порту той же ночью.',
      ],
      [
        'Меняльный дом Карсы',
        'landmark',
        'plaza',
        'Главная торговая палата гавани: купцы платят здесь за слово о ветре раньше, чем за стоянку судна.',
      ],
      [
        'Обитель Школы Воды',
        'temple',
        'temple',
        'Храм и хранилище гадательных чаш Школы Воды, которые ставят на каждой пристани Теэльондо.',
      ],
    ],
  },

  Аэнанор: {
    forest: 0.3,
    hills: true,
    rocky: false,
    citadelName: 'Торг судьи Фенна',
    grow: (g) => ({
      ...g,
      type: 'port',
      houses: Math.max(380, g.houses || 403),
      outside: 0.34,
      roads: 3,
    }),
    districts: [
      '~Чернильная пристань',
      '~Рыбачий мол',
      'Гончарные печи',
      'Бумажные дворы',
      'Глиняный посад',
      'Торг судьи Фенна',
    ],
    landmarks: [
      [
        'Бумажные дворы',
        'landmark',
        'water',
        'Пристани с глиняными сосудами чернил каракатицы и рамами для сушки бумаги для Книги Неба.',
      ],
      [
        'Торг судьи Фенна',
        'assembly',
        'plaza',
        'Рыночная площадь, где судья Фенн стучит по горшкам на прилавках и по словам в суде.',
      ],
      [
        'Печи горшечников',
        'landmark',
        'edge',
        'Обжиговые печи на глиняном склоне: отсюда везут сосуды и чернила к Башне.',
      ],
    ],
  },

  Лаэльндил: {
    forest: 0.27,
    hills: true,
    rocky: true,
    citadelName: 'Вышки Свода',
    grow: (g) => ({
      ...g,
      type: 'village',
      layout: 'terrace',
      houses: Math.max(52, g.houses || 52),
      turns: 5,
      block: 21,
    }),
    districts: ['Вышки Свода', 'Тысяча ступеней', 'Каменный уступ', 'Двор молчаливых'],
    landmarks: [
      [
        'Вышка Свода',
        'tower',
        'center',
        'Горные вышки Школы Свода с бронзовыми подзорными трубами под деревянными куполами и тропой в тысячу ступеней.',
      ],
    ],
  },

  Ваордор: {
    forest: 0.36,
    hills: true,
    rocky: true,
    citadelName: 'Террасы Лирана',
    grow: (g) => ({
      ...g,
      type: 'village',
      layout: 'terrace',
      houses: Math.max(52, g.houses || 52),
      turns: 4,
      block: 20,
    }),
    districts: ['Верхние террасы', 'Сорок уступов', 'Рисовые сходы', 'Двор Лирана'],
    landmarks: [
      [
        'Амбар старшины Лирана',
        'landmark',
        'center',
        'Амбар на сваях среди зелёных рисовых террас в сорок уступов: сход 1010 г. поклялся не везти зерно, пока судьи берут подарки.',
      ],
    ],
  },

  Кэаналос: {
    forest: 0.3,
    hills: true,
    rocky: true,
    citadelName: 'Камень Большой Волны',
    grow: (g) => ({
      ...g,
      type: 'village',
      layout: 'cluster',
      houses: Math.max(52, g.houses || 52),
    }),
    districts: ['Высокий гребень', 'Камень Большой Волны', 'Спасённый край', 'Рисовый двор'],
    landmarks: [
      [
        'Камень большой волны',
        'landmark',
        'plaza',
        'Камень с отметкой уровня потопа 986 г.: выше неё Нивия увела три рыбацких селения.',
      ],
    ],
  },
}

const FISHING_DISTRICTS = {
  Маэльэссе: ['~Пристань с Чашей', '~Лодочный берег', 'Сушильни сетей', 'Двор судейских бобов'],
  Теэльндил: ['~Пристань с Чашей', '~Рисовый причал', 'Сушильни сетей', 'Двор бирок'],
  Илардор: ['~Пристань судьи Мирты', '~Лодочный берег', 'Сушильни сетей', 'Рыбачий сход'],
  Лиасинор: ['~Пристань с Чашей', '~Лодочный берег', 'Тетрадный двор', 'Сушильни сетей'],
  Финндил: ['~Пристань с Чашей', '~Лодочный берег', 'Сушильни бумаг', 'Двор таблиц'],
  Аэльалос: ['~Пристань с Чашей', '~Лодочный берег', 'Сушильни сетей', 'Двор судейских бобов'],
  Элнаватар: ['~Пристань с Чашей', '~Лодочный берег', 'Сушильни сетей', 'Береговой сход'],
}

const VILLAGE_LAYOUTS = {
  Санаинор: 'terrace',
  Кэландил: 'terrace',
  Исильтиль: 'terrace',
  Санатиль: 'terrace',
  Эллаэссе: 'cluster',
  Ауреаннор: 'cluster',
  Кэаннор: 'cluster',
  Лиенвен: 'scatter',
}

const VILLAGE_GRANARY_DESC = {
  Санаинор: 'Амбар на сваях и доска с долгом Башне: здесь говорят «если никто не записал иначе».',
  Кэландил: 'Амбар на сваях среди террас и лиан: на стене красной краской выведены проваленные слова здешнего школяра.',
  Эллаэссе: 'Амбар на сваях и доска с долгом Башне: здесь копят марки, чтобы отдать детей во Двор.',
  Исильтиль: 'Амбар на сваях среди горных террас: здесь по именам помнят Темняков затмения 996 года.',
  Ауреаннор: 'Амбар на сваях и доска с долгом Башне: сборщик «на сонный дым» ушёл отсюда с пустыми мешками.',
  Кэаннор: 'Амбар на сваях на прибрежной равнине: отсюда видна белая игла Башни и по тени узнают час.',
  Лиенвен: 'Амбар на сваях и доска с долгом Башне: перед выходом в море здесь читают вслух сбывшееся слово.',
  Санатиль: 'Амбар на сваях у солёных колодцев: после канала Школы Опыта воду носят за две версты.',
}

/** Выбирает долю леса и флаги рельефа (hills/rocky) по биомам тропиков и гор */
function bioOf(p, why) {
  const drop = reliefDrop(why)
  const terrain = p.terrain ?? 2
  const hills = terrain >= 3 || drop >= 35 || /горы/i.test(why || '')
  const rocky = terrain === 4 || drop >= 65
  const type = p.settlement?.type || 'village'
  let forest = terrain === 1 ? 0.34 : terrain === 2 ? 0.38 : 0.36
  if (type === 'fishing') forest = hills ? 0.33 : 0.35
  if (rocky && terrain === 4) forest = 0.28
  if (p.coastal && forest > 0.36) forest -= 0.02
  return {
    forest: Math.max(0.25, Math.min(0.45, +forest.toFixed(2))),
    hills,
    rocky,
  }
}

/**
 * Формирует спеку 2D-плана поселения страны «Великая Восточная Башня» для city-organic.mjs.
 * @param {object} p Провинция из world.json
 * @param {object} baseGrow Базовый grow от city-grow.mjs
 * @param {object} meta Дополнительный контекст ({ slug, capital, place, why, world })
 */
export function specFor(p, baseGrow, meta = {}) {
  const name = p?.name || ''
  const stype = p?.settlement?.type || 'village'
  const bio = bioOf(p, meta.why)
  const custom = OVERRIDES[name]

  if (custom) {
    return {
      name,
      style: STYLE,
      forest: custom.forest ?? bio.forest,
      hills: custom.hills ?? bio.hills,
      rocky: custom.rocky ?? bio.rocky,
      citadelName: custom.citadelName,
      roof: custom.roof ?? ETOW_ROOF,
      grow: custom.grow(baseGrow || {}),
      districts: custom.districts,
      landmarks: custom.landmarks,
      ...(meta.place?.id ? { place: meta.place.id } : {}),
      ...(stype === 'village' || stype === 'fishing' ? { px: 1 } : {}),
    }
  }

  if (stype === 'fishing') {
    const districts = FISHING_DISTRICTS[name] || [
      '~Пристань с Чашей',
      '~Лодочный берег',
      'Сушильни сетей',
      'Береговой сход',
    ]
    return {
      name,
      style: STYLE,
      forest: bio.forest,
      hills: bio.hills,
      rocky: bio.rocky,
      citadelName: 'Пристань с Чашей',
      roof: ETOW_ROOF,
      grow: {
        ...baseGrow,
        type: 'village',
        layout: 'fishing',
        houses: Math.max(38, Math.min(58, (baseGrow?.houses || 24) + 16)),
      },
      districts,
      landmarks: [],
      px: 1,
    }
  }

  const layout = VILLAGE_LAYOUTS[name] || (bio.hills ? 'terrace' : 'cluster')
  const districts = p.coastal
    ? ['~Береговой край', 'Двор с амбаром', 'Террасы лиан', 'Долговая доска']
    : ['Двор с амбаром', 'Террасы лиан', 'Околица', 'Верхний сход']

  return {
    name,
    style: STYLE,
    forest: bio.forest,
    hills: bio.hills,
    rocky: bio.rocky,
    citadelName: 'Амбар на сваях',
    roof: ETOW_ROOF,
    grow: {
      ...baseGrow,
      type: 'village',
      layout,
      houses: Math.max(42, Math.min(58, (baseGrow?.houses || 30) + 14)),
      ...(layout === 'terrace' ? { turns: 4, block: 20 } : {}),
    },
    districts,
    landmarks: [
      [
        'Амбар на сваях',
        'landmark',
        'center',
        VILLAGE_GRANARY_DESC[name] || 'Амбар на сваях и доска с долгом Башне среди тропических террас.',
      ],
    ],
    px: 1,
  }
}
