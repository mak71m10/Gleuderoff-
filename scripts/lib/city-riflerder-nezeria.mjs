import { oathStonesName } from '../../src/renderer/src/city3d/humanSouthSites.ts'

const mark = (name, type, rule, text) => [name, type, rule, text]
const nezeriaCastles = {
  3866: ['Замок Аламуд', 'lore-nz-capital', 'В первом замке Незерии началось восстание рабов.'],
  3948: ['Замок Умекон', 'lore-nz-umekon', 'У восточных ворот принимают караваны из орочьих земель.'],
  3998: ['Замок Вередер', 'lore-nz-veder', 'После мятежа 1004 года амбары запирают на два замка.'],
  4022: ['Замок Регенальд', 'lore-nz-regen', 'Халид принимает и кормит беженцев с перевала.'],
}
const riflerderSites = {
  3855: [
    mark('Меняльные лавки Мернера', 'landmark', 'plaza', 'У трёх причалов меняют деньги и принимают речные грузы.'),
  ],
  3919: [
    mark(oathStonesName, 'landmark', 'oath-square', 'На площади Присяги стоят камни горцев Морика, поречан Натора, мернеров и пастухов Серых холмов. Весной 1010 года камень горцев раскололся.'),
    mark('Дворец Норцев', 'castle', 'citadel', 'Королевский двор примыкает к площади Присяги.'),
    mark('Мастерская Браннока', 'landmark', 'plaza-house', 'Канцлер перебирает здесь указы и донесения о камнях.'),
  ],
  3950: [mark('Плёс Венны Речной', 'landmark', 'river', 'Послов принимают на плоту посреди плёса.')],
  3997: [mark('Башня Высокого Перевала', 'tower', 'citadel', 'Горцы держат здесь караул и берут пошлину с торговцев.')],
  4008: [mark('Кузнечный двор Морика', 'landmark', 'plaza', 'Кузнецы работают с рудой из Каменного Порога.')],
  4035: [mark('Обитель Утра', 'temple', 'temple', 'Йорун служит здесь для малой общины Дома Света.')],
  4091: [mark('Сход Серых холмов', 'assembly', 'parade', 'Старейшины собираются под открытым небом среди рынков и загонов.')],
}

function waterAxis(why, fallback, coastal) {
  const match = (coastal ? /море (-?[\d.]+)°/ : /река ось (-?[\d.]+)°/).exec(why)
  return match ? Number(match[1]) - (coastal ? 90 : 0) : fallback
}

export const riflerder = {
  STATE: 'Рифлердер',
  STYLE: 'riflerder',
  specFor(p, auto, { capital, why }) {
    const { id, description, terrain } = p
    const kind = p.settlement.type
    const market = kind === 'town'
    const shrine = kind === 'temple'
    const pass = id === 3997
    const morik = id === 4008
    const river = [3843, 3855, 3919, 3950].includes(id)
    const mills = [3855, 3950].includes(id)
    const coast = !river && kind === 'fishing'
    const farm = !river && !coast && !market && /усадьба|заимка/.test(description)
    const slope = terrain >= 4 || /на склоне/.test(description)
    const walls = Number(capital || pass)
    return {
      grow: {
        type: capital ? 'river' : pass ? 'castle' : river ? 'river' : shrine ? 'shrine' : morik ? 'hill' : market ? 'cross' : 'village',
        axis: river || coast ? waterAxis(why, auto.axis, coast) : auto.axis,
        houses: capital ? 230 : morik ? 108 : mills ? 99 : market ? 72 : pass ? 31 : shrine ? 23 : 21 + id % 13,
        roads: capital || market || pass ? 3 : 2,
        layout: coast ? 'fishing' : farm ? 'farmsteads' : id === 3900 ? 'street' : morik || slope && !pass ? 'terrace' : 'cluster',
        walls, outside: capital ? 0.12 : 0,
        stretch: river ? 1.65 : pass ? 1.8 : 1.54,
        density: market ? 0.27 : 0.16,
        mainWidth: capital ? 7 : market ? 5.8 : pass ? 4.5 : 4.1,
        localWidth: market ? 3.2 : 2.6,
        roadClearance: market ? 1.25 : 0.95,
        fields: farm || id === 4091 ? 3 : 0,
        ...(river ? { water: capital ? 15 : id === 3950 ? 21 : id === 3855 ? 13 : 7 } : {}),
        ...(id === 3855 ? { pierCount: 3 } : {}),
        // Сохраняем план с площадью Присяги и координатами четырёх камней.
        ...(capital ? { dense: false, plaza: 48, citadelAngle: -1.3, plazaAngle: -0.5 } : {}),
      },
      gen: { walls, coast: Number(coast), citadel: Number(capital || pass || shrine), temple: Number(shrine), greens: !pass },
      citadelName: capital ? 'Дворец Норцев' : pass ? 'Перевальная застава' : 'Обитель Утра',
      land: '#a5a17f', roof: ['#626169', '#726b63', '#80726a'],
      rocky: pass || morik || terrain >= 4,
      forest: slope || farm ? 0.11 : coast ? 0.04 : 0.065,
      districts: capital ? ['Дворы у Присяги', 'Каменные ряды', 'Речной спуск']
        : id === 3855 ? ['Речные склады', 'Меняльные ряды'] : id === 3950 ? ['Дворы поречан', 'Подход к плёсу']
        : morik ? ['Кузнечные улицы', 'Подход к перевалу'] : id === 4091 ? ['Хлебный рынок', 'Овечьи загоны'] : [],
      landmarks: riflerderSites[id], px: capital ? 2 : 1,
    }
  },
}

const villageUses = [
  [/переписчик/, 'Храм и школа переписчиков'],
  [/пасечник/, 'Храм и восковой двор'],
  [/ткацкая/, 'Храм ткацкой слободы'],
  [/красильщик/, 'Храм красильщиков'],
  [/плотник/, 'Храм плотников'],
  [/смоловар/, 'Храм смоловаров'],
  [/рыбацкий/, 'Храм рыбацких дворов'],
]

export const nezeria = {
  STATE: 'Незерия',
  STYLE: 'nezeria',
  preserveMapId: true,
  specFor(p, auto, { capital, why }) {
    const castle = nezeriaCastles[p.id]
    const ruin = p.settlement.type === 'ruins'
    const coast = p.coastal && (p.settlement.type === 'fishing' || /с моря пахнет/i.test(p.description))
    const [castleName, place, castleText] = castle ?? []
    const walls = Number(Boolean(castle || ruin))
    const temple = villageUses.find(([re]) => re.test(p.description))?.[1] ?? 'Храм Дома Света'
    return {
      place: place ?? (ruin ? 'lore-nz-ruin' : undefined),
      grow: {
        type: castle ? 'castle' : ruin ? 'road' : 'village',
        axis: coast ? waterAxis(why, auto.axis, true) : auto.axis,
        // Аламуд зарегистрирован как ugragtar. Сохраняем плотность alamud и двор замка.
        ...(capital ? { dense: true } : {}),
        houses: capital ? 410 : p.id === 3998 ? 113 : castle ? 72 : ruin ? 15 : 19 + p.id % 12,
        roads: castle ? 3 : 2, layout: coast ? 'fishing' : castle ? 'terrace' : p.id === 3927 ? 'round' : 'cluster',
        stretch: capital ? 1.6 : coast ? 2.1 : castle ? 1.72 : 1.48,
        density: castle ? 0.28 : ruin ? 0.13 : 0.18,
        walls, outside: capital ? 0.13 : castle ? 0.12 : 0,
        mainWidth: capital ? 7.5 : castle ? 5.9 : 4.5, localWidth: castle ? 3 : 2.7,
        roadClearance: castle ? 1.2 : 0.95,
        fields: castle && !capital ? 2 : ruin || coast ? 0 : 1,
        ...(castle ? { citadelAngle: Math.PI, plaza: capital ? 70 : 36 } : {}),
      },
      gen: { walls, citadel: Number(Boolean(castle)), temple: Number(!ruin), coast: Number(coast), greens: !ruin },
      citadelName: castleName, ruins: ruin,
      land: '#b0a281', roof: ['#6b4c39', '#855e45', '#756052'],
      forest: coast ? 0.06 : ruin ? 0.18 : 0.14,
      districts: capital ? ['Ряды Хаят', 'Двор Надира', 'Кедровые дворы']
        : castle ? ['Замковый двор', p.id === 3998 ? 'Хлебные ряды' : p.id === 3948 ? 'Караванный двор' : 'Дворы у перевала'] : [],
      landmarks: ruin ? [mark('Развалины Хараб-Тайра', 'landmark', 'parade', p.description)] : [
        ...(castle ? [mark(castleName, 'castle', 'citadel', castleText)] : []),
        mark(capital || castle ? 'Храм Дома Света' : temple, 'temple', 'temple', 'При храме Дома Света учат грамоте.'),
        ...(capital ? [
          mark('Башня Зеркала', 'tower', 'plaza', 'Отсюда Мустафа подавал знаки другим замкам. Зеркало хранится на верхней площадке.'),
          mark('Амбары двора Надира', 'landmark', 'center', 'Здесь хранится королевский запас зерна.'),
        ] : []),
      ],
      px: castle ? 2 : 1,
    }
  },
}
