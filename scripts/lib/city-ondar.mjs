export const STATE = "О'Ндар Хаэль"
export const STYLE = 'ondr'

const ROOF_ONDR = ['#241f2c', '#2e2636', '#1c1824', '#3a2638', '#462232']

/** Спецификации всех 6 поселений О'Ндар Хаэль для city-custom-countries.mjs */
export function specFor(p, baseGrow, meta = {}) {
  const name = p.name
  const isCap = !!meta.capital || name === 'Иснандил'

  if (isCap || name === 'Иснандил') {
    return {
      name,
      style: STYLE,
      forest: 0.48,
      hills: true,
      rocky: true,
      roof: ROOF_ONDR,
      citadelName: 'Уступ Ваэр',
      grow: {
        type: 'port',
        houses: 640,
        outside: 0.3,
        axis: 240,
        roads: 3,
        stretch: 1.55,
      },
      districts: [
        '~Пристань Лиат’Ар',
        'Склон Ваэр',
        'Ряд Аш’Ниэль',
        '~Чёрные причалы',
        'Аптека Оссар',
        'Квартал корней',
        'Стеклянный уступ',
        'Верхняя чаща',
        'Тенистый посад',
      ],
      landmarks: [
        [
          'Зал пряжи',
          'assembly',
          'plaza',
          'Зал на столбах, где сидит королева Сиарэт Ваэр: доска с одиннадцатью крючками и алые нити долга всех Домов Матерей.',
        ],
        [
          'Пристань Лиат’Ар',
          'landmark',
          'water',
          'Статуя первой королевы с оборванной нитью на пристани: ей отдали последнюю воду. Мужчины обходят её молча.',
        ],
        [
          'Дом Аш’Ниэль',
          'landmark',
          'center',
          'Судебная палата счётчиц нитей: здесь кровью из мизинца записывают долги жизни.',
        ],
        [
          'Аптека Оссар',
          'landmark',
          'edge',
          'Тёмный двор Дома ядов: флаконы ядов и противоядий для половины островов.',
        ],
      ],
    }
  }

  if (name === 'Саналанте') {
    return {
      name,
      style: STYLE,
      forest: 0.48,
      hills: true,
      rocky: true,
      roof: ROOF_ONDR,
      px: 1,
      grow: {
        type: 'village',
        layout: 'terrace',
        houses: 44,
        axis: baseGrow?.axis ?? 80,
        stretch: 2.3,
        block: 21,
      },
      districts: ['Расселина Наллы', 'Ступени Ис’Каэр', 'Гроты Тэрис', 'Фиолетовый уступ', 'Нижняя чаща'],
      landmarks: [
        [
          'Святилище Наллы',
          'temple',
          'temple',
          'Храм Дома Ис’Каэр в горной расселине: каменные ступени, фиолетовые лампы, жертвы и книга имён на изнанке жреческого пояса.',
        ],
      ],
    }
  }

  if (name === 'Ринаондо') {
    return {
      name,
      style: STYLE,
      forest: 0.04,
      hills: true,
      rocky: true,
      roof: ROOF_ONDR,
      px: 1,
      grow: {
        type: 'village',
        layout: 'cluster',
        houses: 46,
        axis: baseGrow?.axis ?? 320,
        stretch: 1.7,
      },
      districts: ['Стекловарни Нир’Ильт', 'Лавовая жила', 'Гарь', 'Двор тишины', 'Двор Ут-Мор'],
      landmarks: [
        [
          'Лавовые печи',
          'landmark',
          'center',
          'Стекловарни Нир’Ильт на лавовой реке: тёмные печи с оранжевым жаром, чёрный дым и обсидиановые зеркала на просушке.',
        ],
        [
          'Дом тишины',
          'landmark',
          'edge',
          'Глухой чёрный дом за оградой: сюда после Чистой ночи уходят свергнутые королевы. С 1002 г. здесь молчит Ирисс Ут-Мор.',
        ],
      ],
    }
  }

  if (name === 'Салаэссе') {
    return {
      name,
      style: STYLE,
      forest: 0.44,
      hills: true,
      rocky: true,
      roof: ROOF_ONDR,
      px: 1,
      grow: {
        type: 'village',
        layout: 'fishing',
        houses: 46,
        axis: baseGrow?.axis ?? 310,
        stretch: 2.3,
      },
      districts: ['~Гавань чёрных парусов', '~Верфь Квэн', 'Склады Кагии', 'Прибрежный уступ', 'Таверны капитанш'],
      landmarks: [
        [
          'Верфь Квэн',
          'landmark',
          'water',
          'Верфь Дома Квэн у воды: здесь на стапеле спешно смолят королевскую лодку с заделанной изнутри пробоиной.',
        ],
      ],
    }
  }

  if (name === 'Мэльэссе') {
    return {
      name,
      style: STYLE,
      forest: 0.46,
      hills: true,
      rocky: true,
      roof: ROOF_ONDR,
      px: 1,
      grow: {
        type: 'village',
        layout: 'fishing',
        houses: 40,
        axis: baseGrow?.axis ?? 70,
        stretch: 2.2,
      },
      districts: ['~Бухта ныряльщиц', '~Причал Шаэль', 'Уступ корней', 'Тёмная тропа'],
      landmarks: [
        [
          'Пристань ныряльщиц Шаэль',
          'landmark',
          'water',
          'Гавань, где жемчуг складывают в заколоченные бочки; при отливе у берега видны остовы утопленных лодок Диких эльфов 978 года.',
        ],
      ],
    }
  }

  if (name === 'Мэорвен') {
    return {
      name,
      style: STYLE,
      forest: 0.45,
      hills: true,
      rocky: true,
      roof: ROOF_ONDR,
      px: 1,
      grow: {
        type: 'village',
        layout: 'fishing',
        houses: 42,
        axis: baseGrow?.axis ?? 0,
        stretch: 2.2,
      },
      districts: ['~Рифовый берег', 'Прядильни Зильрэ', 'Загоны ящеров', 'Сторожевой склон'],
      landmarks: [
        [
          'Дозорная вышка',
          'tower',
          'edge',
          'Высокая вышка с сигнальным костром на берегу: отсюда высматривают сторожевые лодки Эльфборна у рифов.',
        ],
        [
          'Прядильни ночного шёлка',
          'landmark',
          'center',
          'Рамы прядильщиц Дома Зильрэ с полотнами ночного шёлка и загоны осёдланных ящеров Дома Вельтаар.',
        ],
      ],
    }
  }

  // Запасная ветка для любых новых поселений О'Ндар Хаэль
  return {
    name,
    style: STYLE,
    forest: 0.45,
    hills: true,
    rocky: true,
    roof: ROOF_ONDR,
    px: ['village', 'fishing'].includes(p.settlement?.type) ? 1 : undefined,
    grow: baseGrow,
    districts: ['Чаща', 'Склон корней', 'Чёрный посад'],
    landmarks: [],
  }
}
