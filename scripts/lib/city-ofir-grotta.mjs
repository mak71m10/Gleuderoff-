const mark = (name, rule, description, kind = 'landmark') => [name, kind, rule, description]
const shoreAxis = (why, fallback) => {
  const match = why.match(/море (-?[\d.]+)°/)
  return match ? Number(match[1]) - 90 : fallback
}

// Номера провинций и ориентиры из лора мира v98.
const ofirSites = {
  3053: [mark('Дворец султана и зерновой зал', 'citadel', 'Из зернового зала выдают доли вилайетам.', 'assembly'),
    mark('Пристань двадцати парусов', 'shore', 'Здесь отмечают прибывшие суда пяти эмиров-кормильцев.'),
    mark('Хлебный базар', 'plaza', 'Отсюда зерно с причалов отправляют в столичные кварталы.')],
  3169: [mark('Причал Дома Крони', 'shore', 'Отсюда выходят паруса Дома Крони.')],
  3180: [mark('Склад Дома Зирид', 'shore', 'Зерновой запас у рыбацкого причала.')],
  3181: [mark('Колодец Аль-Лифира', 'plaza', 'У колодца собирают финики в счёт пошлины.')],
  3192: [mark('Ячменный двор', 'plaza', 'За двором начинается каменная гряда с ячменными полями.')],
  3203: [mark('Караванный двор', 'plaza', 'Глиняные склады держат запас хлеба для погонщиков.')],
  3207: [mark('Двор водовозов', 'plaza', 'Воду привозят в бурдюках, а зерно из Калинора — на ослах.')],
  3218: [mark('Постоялый двор Мазлифета', 'plaza', 'Хозяева хранят запас лепёшек на случай задержки парусов.')],
  3229: [mark('Мельницы Калинора', 'river', 'Колёса приводятся в движение водой канала.'),
    mark('Двор зерновых барж', 'plaza', 'Зерно отправляют отсюда в вилайеты.')],
  3236: [mark('Зерновой двор Дома Малик', 'plaza', 'Здесь торгуют зерном, перцем и шёлком.'),
    mark('Мечеть с житницей', 'temple', 'У зернового склада при мечети с вечера ждут хлеба.', 'temple')],
  3259: [mark('Огородный двор', 'plaza', 'За двором идут оазисные каналы и зерновые огороды.')],
  3266: [mark('Мельница Хазкарана', 'river', 'Воду отводят из плотины на верхнем канале.')],
  3273: [mark('Соляной торг', 'plaza', 'Здесь меняют соль, хлеб и верблюдов по расписке султана.')],
  3274: [mark('Мечеть под холмом', 'temple', 'В подвале лежит зерно под присмотром сторожевого отряда.', 'temple')],
  3307: [mark('Гончарный двор', 'plaza', 'На кувшинах для хлеба и воды ставят знаки домов.')],
  3316: [mark('Дозорный двор Шазираба', 'edge', 'С края села видны Касманские пески.')],
}

export const ofir = {
  STATE: 'Офир',
  STYLE: 'ofir',
  specFor(p, autoGrow, { why }) {
    const capital = p.id === 3053
    const port = p.settlement.type === 'port'
    const river = [3229, 3266].includes(p.id)
    const town = [3229, 3236].includes(p.id)
    const fishing = p.id === 3180
    const mosque = [3236, 3274].includes(p.id)
    const walls = Number(port || p.id === 3236)
    return {
      grow: {
        type: port ? 'port' : river ? 'river' : town ? 'cross' : mosque ? 'shrine' : 'village',
        axis: port || fishing ? shoreAxis(why, autoGrow.axis) : autoGrow.axis,
        roads: port || town ? 3 : 2, layout: fishing ? 'fishing' : 'cluster',
        houses: capital ? 335 : port ? 155 : town ? 106 : river ? 48 : 25,
        stretch: port ? 1.65 : river ? 1.8 : 1.45, density: port || town ? 0.35 : 0.16,
        walls, outside: capital ? 0.13 : 0,
        mainWidth: port ? 7.5 : town ? 6 : 4.5, localWidth: port ? 3.2 : 2.7,
        roadClearance: 0.9, fields: [3192, 3259].includes(p.id) ? 4 : 0,
        ...(port ? { harborHeadland: true, citadelAngle: 2.55, plazaAngle: -0.75, plaza: capital ? 100 : 42 } : {}),
        ...(river ? { water: p.id === 3229 ? 12 : 7 } : {}),
      },
      gen: { walls, citadel: Number(port || mosque), temple: Number(mosque), coast: Number(port || fishing), greens: [3181, 3259].includes(p.id) },
      citadelName: capital ? 'Дворец султана' : port ? 'Портовое укрепление' : 'Ограда мечети',
      districts: capital ? ['Дворы вилайетов', 'Хлебные ряды', '~Пристани эмиров']
        : port ? ['Склады Дома Крони', '~Гавань'] : town ? ['Зерновые ряды'] : [],
      land: '#d8be8d', forest: [3181, 3259].includes(p.id) ? 0.045 : 0,
      landmarks: ofirSites[p.id], px: port ? 2 : 1,
    }
  },
}

// Нижнее княжество в разрезе. Поверхностные поселения Верхнего княжества и дроу
// оставлены под открытым небом по описаниям их провинций.
const below = new Set([3383, 3395, 3400, 3406, 3422, 3431, 3439, 3455, 3475, 3478, 3491, 3516, 3602])
const grottaSites = {
  3304: ['Лодочные гроты', 'shore', 'Днём лодки стоят под скалой, ночью выходят на лов.'],
  3358: ['Белая роща', 'plaza', 'Дроу выращивают здесь ночные цветы.'],
  3370: ['Каменный двор Лунгбо', 'plaza', 'Жители готовят хлеб у общего очага.'],
  3383: ['Врата Скуггборга', 'citadel', 'Стража пропускает в нижний ход по приказу Раду.'],
  3384: ['Башня Юты', 'citadel', 'Охраняет лестницу к ночным лодкам.'],
  3395: ['Крепость Стенваль', 'citadel', 'Лестница на перевал вырублена внутри скалы.'],
  3400: ['Часовня Мормор над водопадом', 'river', 'У каменного жёлоба под сводом горят свечи.'],
  3406: ['Грибные галереи', 'plaza', 'У входа в холодные ходы висит табличка на ритсху.'],
  3422: ['Ночной рынок', 'plaza', 'Торговцы открывают лавки вечером.'],
  3431: ['Чёрные врата Хувудстада', 'citadel', 'За чеканными вратами начинаются галереи столицы.'],
  3439: ['Кузнечные залы', 'plaza', 'Под сводом кузницы топят углём.'],
  3455: ['Речной причал в гроте', 'river', 'Лодки входят под арку, рыбу вялят в нишах.'],
  3475: ['Хранилище фонарей', 'plaza', 'На фонарях проходчиков выжжены имена.'],
  3478: ['Дозор цепного моста', 'river', 'За переход через расщелину просят рассказать байку.'],
  3488: ['Соляные склады', 'shore', 'Соль из береговых чанов хранят в белых складах.'],
  3491: ['Столовая Тихих Жил', 'plaza', 'К залу на триста мест идут освещённые галереи.'],
  3516: ['Пограничный двор', 'edge', 'У границы Верхнего княжества говорят шёпотом.'],
  3528: ['Овечий двор Берггорда', 'plaza', 'Чёрных баранов стригут при коптилке.'],
  3539: ['Зерновой склад обозов', 'plaza', 'У склада колодец и дозоры Верхнего княжества.'],
  3548: ['Двор резчиков по рогу', 'river', 'Мастерские стоят у речных мостов.'],
  3553: ['Кузни Свэрдвика', 'plaza', 'Скугга куют мечи, дроу травят клинки лиловым узором.'],
  3557: ['Зал эльфийского суда', 'plaza', 'Суд оглашает приговоры перед белым залом с чёрными колоннами.'],
  3567: ['Баржевый склад Дюпа', 'river', 'У склада разгружают железо.'],
  3602: ['Барак проходчиков', 'plaza', 'Одна колея ведёт от барака к двум шахтам.'],
  3606: ['Пекарня Лильхема', 'plaza', 'Здесь пекут белый хлеб для дроу и чёрный для скугга.'],
  3610: ['Меновой двор Ульвсты', 'plaza', 'У камня присяги меняют скот на железо.'],
}

export const grotta = {
  STATE: 'Княжества Гротта',
  preserveMapId: true,
  STYLE: 'grotta',
  specFor(p, autoGrow, { why }) {
    const capital = p.id === 3431
    const cave = below.has(p.id)
    const castle = p.settlement.type === 'castle'
    const fishing = p.settlement.type === 'fishing' && !cave
    const river = [3400, 3455, 3478, 3548, 3567].includes(p.id)
    const town = p.settlement.type === 'town' || p.id === 3548
    const shore = fishing || p.id === 3384
    const enclosed = capital || castle && !shore
    return {
      style: cave ? 'grotta' : 'grotta-surface',
      grow: {
        type: shore && castle ? 'port' : enclosed ? 'castle' : river ? 'river' : town ? 'road' : 'village',
        axis: shore ? shoreAxis(why, autoGrow.axis) : autoGrow.axis,
        roads: (castle && !shore) || capital || town ? 3 : 2, layout: fishing ? 'fishing' : cave && p.id !== 3422 ? 'terrace' : 'cluster',
        // Хувудстад зарегистрирован как vuguztar. Сохраняем число домов прежнего huvudstad.
        houses: capital ? 360 : castle ? 72 : town ? 78 : river ? 42 : 23,
        stretch: cave ? (capital ? 2.65 : 1.85) : 1.55, density: enclosed || town ? 0.33 : 0.18,
        walls: Number(enclosed), outside: capital ? 0.2 : castle && !shore ? 0.24 : 0,
        mainWidth: enclosed || town ? 5 : 4, localWidth: cave ? 2.3 : 2.7,
        roadClearance: capital ? 1.6 : 0.9, fields: [3370, 3528].includes(p.id) ? 4 : 0,
        ...(river ? { water: p.id === 3478 ? 12 : 9 } : {}),
        ...(shore && castle ? { harborHeadland: true, citadelAngle: 2.55, seed: 3384 } : {}),
      },
      gen: { walls: Number(enclosed), citadel: Number(capital || castle), coast: Number(shore), greens: !cave },
      citadelName: capital ? 'Чёрные врата' : 'Верхнее укрепление',
      districts: capital ? ['Верхние галереи', 'Нижние галереи', 'Дворцы высших'] : [],
      land: cave ? '#8a8189' : '#aaa994', forest: cave ? 0 : 0.045,
      landmarks: [...(grottaSites[p.id] ? [mark(...grottaSites[p.id])] : []), ...(capital ? [
        mark('Зал Трёх Запоров', 'plaza', 'Здесь сходятся ключи князя, Матери Мормор и эльфийского суда.', 'assembly'),
      ] : [])],
      px: capital ? 2 : 1,
    }
  },
}
