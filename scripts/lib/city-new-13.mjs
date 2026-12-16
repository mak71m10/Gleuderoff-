import { readFileSync } from 'node:fs'

const analogues = JSON.parse(readFileSync(new URL('../../docs/города/аналоги-13.json', import.meta.url)))
const styles = JSON.parse(readFileSync(new URL('../../docs/города/стили-стран.json', import.meta.url)))

// Столица, профиль, провинция, схема, число дворов, ось, участки и кварталы.
// Код участка отсылает к lore-<страна>-<код>. После @ указано правило посадки.
// Новые места названы по слободам и пристаням. Провинции и их типы не переименовываем.
const groups = [
  ['al', 'tos', 3087, 'luchelella', 'port', 670, -24, 'lighthouse@shore|Монетный двор марки@plaza', 'Белые склады|Двор Веранци|Холм фонарщиков', [
    [3037, 'pietrafina', 'Пьетрафина', 'hill', 'stone@citadel', 'Камнерезы сверяют пробу у подножия башни.'],
    [3021, 'salicetta', 'Саличетта', 'village', '', 'За мостом у Серых Ив сдают столы на день ярмарки.'],
    [3014, 'retaviva', 'Ретавива', 'fishing', '', 'На колышках вдоль косы сушат сети с алыми поплавками.'],
  ]],
  ['yo', 'veka', 3094, 'ravelola', 'hill', 536, 29, 'mine@citadel|Лестница литейщиков@plaza', 'Нижние штольни|Ряд чеканщиков|Медные лестницы', [
    [3117, 'ramedoro', 'Рамедоро', 'river', 'cast@river', 'На речной пристани колокола обматывают соломой перед спуском на плоты.'],
    [3154, 'ferravico', 'Ферравико', 'hill', 'gate@gate', 'Со двора у ворот слышно, как испытывают звенья цепей.'],
    [3120, 'cavetta', 'Каветта', 'village', '', 'Зимой в пустых рудных клетях держат яблоки.'],
  ]],
  ['az', 'orc-camp-covenant', 4081, 'urzukdum', 'port', 145, 15, 'Длинный дом Родов@plaza|Соляной настил@water', 'Круг Родов|Чаны у бухты|Степной выгон', [
    [4135, 'gurzhaktar', 'Гуржак-Тар', 'road', 'Двор солеваров@plaza', 'У сухих чанов перегружают соль с волокуш на повозки.'],
    [4023, 'uzhgruk', 'Уж-Грук', 'village', '', 'Кони пасутся за кругом шатров. Над старшим очагом прибито чёрное перо.'],
    [4147, 'kargazok', 'Карга-Зок', 'fishing', '', 'Корабельные мастера выбирают из плавника кривые рёбра для лодок.'],
  ]],
  ['zy', 'viking', 328, 'vesland', 'port', 524, -38, 'Ратуша Весланд@plaza|Храм Весланд@temple|rock@citadel|Корабельные сараи Весланда@shore', 'Гавань старшин|Длинные дома|Торговый склон', [
    [238, 'stafnvik', 'Стафнвик', 'port', 'cannons@shore', 'Над четырьмя пирсами Мюрахауга стоят сторожевые башни.'],
    [262, 'eyrabru', 'Эйрабру', 'port', 'swa@water', 'У причала Сваравара держат гостевые вёсла для опоздавших к отливу.'],
    [145, 'hrafnsker', 'Храфнскер', 'fishing', '', 'Старые паруса служат навесами над стойками для трески.'],
  ]],
  ['vy', 'viking', 111, 'halvhaug', 'port', 437, 22, 'oars@plaza|hearth@center|Корабельные сараи Хальвхауга@shore', 'Дальняя Книга|Каменные молы|Длинные дома гребцов', [
    [118, 'astanaust', 'Астанауст', 'fishing', 'granary@water', 'Вдовы ведут общий счёт мешкам, выгруженным у амбара.'],
    [152, 'ullhaug', 'Улльхауг', 'village', '', 'Над овечьим загоном каждый дом вешает образец своей шерсти.'],
    [195, 'skaldheim', 'Скальдхейм', 'road', 'Длинный дом певцов@plaza', 'На торг везут струны и овечий сыр. Место певца у огня оставляют пустым до вечера.', [1707,425]],
  ]],
  ['ks', 'jaka', 3396, 'ibnir', 'cross', 622, -12, 'Ратуша Ибн-Ир@plaza|Храм Ибн-Ир@temple|palata@center|stone@edge', 'Белые купола|Соляные склады|Ряд гирь', [
    [3392, 'daramil', 'Дар-Амиль', 'port', 'pans@shore', 'За соляными ваннами Рамирии стоят тесные дворы бондарей.'],
    [3408, 'khanmizan', 'Хан-Мизан', 'village', 'inn@plaza', 'Погонщики оставляют у дверей груз и платят за ночлег по весу.'],
    [3380, 'bentuf', 'Бен-Туф', 'village', '', 'Во дворах сушат фиги для обмена на соль.'],
  ]],
  ['an', 'yatagan', 3294, 'zahkara', 'hill', 564, 47, 'carpet@citadel|Двор мерщиков@plaza', 'Верхний уступ|Медный базар|Двор у колодца', [
    [3288, 'babsid', 'Баб-Сид', 'village', 'north@edge', 'У северных ворот Сидбираба глиняные кружки ставят на камни у тропы.'],
    [3336, 'surkamid', 'Сур-Камид', 'castle', 'west@gate', 'Под западной аркой проверяют тюки полисных купцов.'],
    [3250, 'kafrali', 'Кафр-Али', 'castle', 'granary@edge', 'С кузнечного двора тропа уходит за красную стену Ракамида.'],
  ]],
  ['ea', 'jaka', 3224, 'elmirash', 'port', 517, 64, 'court@citadel|Палата пяти вех@plaza', 'Красная стена|Причал вестовых|Гончарный спуск', [
    [3310, 'darmunir', 'Дар-Мунир', 'castle', 'well@plaza', 'Верёвки сушатся над сухим руслом, пока в кладовой наполняют кувшины.'],
    [3315, 'minatal', 'Мина-Таль', 'port', 'bay@shore', 'От трёх причальных камней видны все пять белых вех Тальхабы.'],
    [3242, 'benimasar', 'Бени-Масар', 'village', '', 'На развилке дети проводят путников до первой вехи.'],
  ]],
  ['sm', 'tos', 3854, 'altiko', 'cross', 462, -91, 'pillar@plaza|gate@gate', 'Рынок ключей|Дворы каменщиков|Воротный ряд', [
    [3889, 'seiferri', 'Сейферри', 'road', 'Ряд шести кузниц@plaza', 'Шесть кузниц делят одну поилку для лошадей.', [2545,4145]],
    [3901, 'tendola', 'Тендола', 'village', 'fair@edge', 'Хозяева хранят ярмарочные полотнища под стропилами до начала лета.'],
    [3958, 'scaletta', 'Скалетта', 'village', '', 'Обломками ступеней здесь мостят пороги.'],
  ]],
  ['sb', 'ntow', 4069, 'erbah', 'port', 342, -17, 'gallery@citadel|ladder@center', 'Лоцманские дворы|Лестница на скалу|Гавань писем', [
    [4105, 'lotsenort', 'Лотзенорт', 'fishing', 'mole@water', 'У мола Лауергарда лоцманы меняются лодками в полдень.'],
    [4077, 'glasriff', 'Гласриф', 'village', '', 'Сквозь закопчённое стекло с мыса следят за маяком.'],
    [4111, 'briefhafen', 'Брифхафен', 'port', 'Двор почтовых лодок@shore', 'Под навесом почтари сушат кожаные сумы.', [1321,4363]],
  ]],
  ['gi', 'kalt', 3932, 'solerate', 'cross', 181, 41, 'scales@plaza|well@center', 'Весовая площадь|Рассольный ряд|Дворы возчиков', [
    [3910, 'carriola', 'Карриола', 'village', 'carts@plaza', 'Перед рассветом отсюда выходят первые телеги Коререллы.'],
    [3910, 'salbruna', 'Сальбруна', 'road', 'Соляной торг@plaza', 'Мешки соли зашивают по цвету двора, откуда их привезли.', [2623,4189]],
    [3932, 'fontesecca', 'Фонтесекка', 'village', '', 'У пересохшего источника пасут обозных быков.', [2711,4171]],
  ]],
  ['df', 'tos', 3832, 'verarone', 'castle', 203, -33, 'cellar@citadel|Оброчный двор@plaza', 'Замковый холм|Ряд писцов|Дворы у рва', [
    [3897, 'terrafonda', 'Террафонда', 'village', 'pits@edge', 'Каменные ограды за дворами теряются в бурьяне.'],
    [3878, 'carbonella', 'Карбонелла', 'village', '', 'Пустые короба угольщиков ставят у леса отверстием вниз.'],
    [3878, 'pontenero', 'Понтенеро', 'road', 'Угольная биржа@plaza', 'Чёрные от пыли счётные палочки моют прямо в бочках у ворот.', [2633,4099]],
  ]],
  ['ml', 'noronado', 3990, 'sienano', 'road', 192, 8, 'pit@edge|Амбар смольщиков@center', 'Ряд бондарей|Смоляные навесы|Лесной выезд', [
    [3966, 'casalume', 'Казалуме', 'village', 'shelter@plaza', 'У постоялого дома на ночь зажигают фонарь в окне.'],
    [3967, 'doganella', 'Доганелла', 'road', 'novarino@gate', 'Возчики ждут досмотра под навесами у тракта.', [2685,4225]],
    [3972, 'telarossa', 'Теларосса', 'village', '', 'Между домами красильщиков натянуты верёвки с полосами ткани.'],
  ]],
]

// Сохраняем удачный вариант даже при повторном запуске поверх плотного плана.
const layouts = {
  vesland: { seed: 'vesland/layout/2' },
  zahkara: { seed: 'zahkara/layout/1', stretch: 1.77 },
  verarone: { seed: 'verarone/layout/1', stretch: 1.77 },
}

export const citySlugs = new Set(groups.flatMap(g => [g[3], ...g.at(-1).map(t => t[1])]))

// Соседние сёла получают тот же облик, что и столица. Поселения в отдельной
// точке (town[6]) не занимают метку самой провинции.
export function settlementProfiles(world) {
  const result = new Map()
  for (const [prefix, style, capitalId, , , , , , , towns] of groups) {
    const id = world.places.find(p => p.id === 'lore-' + prefix + '-capital')?.base.stateId
    const state = world.states.find(s => s.id === id)?.base.name
    if (!state) continue
    const reserved = new Set([capitalId, ...towns.filter(t => !t[6]).map(t => t[0])])
    result.set(state, { style, analogue: analogues[state], reserved })
  }
  return result
}

export function newCities(world) {
  const result = []
  for (const [prefix, style, capitalId, slug, type, houses, axis, marks, districts, towns] of groups) {
    const lore = key => world.places.find(p => p.id === 'lore-' + prefix + '-' + key)
    const capital = lore('capital')
    if (!capital) throw Error('Нет столицы lore-' + prefix + '-capital. Нужен мир с 13 новыми странами (v101 или новее).')
    const stateId = capital.base.stateId
    const state = world.states.find(s => s.id === stateId).base.name
    const analogue = analogues[state]
    const profile = styles[stateId] ?? Object.values(styles).find(s => s.страна === analogue)
    const camp = prefix === 'az'
    const south = ['ks', 'ea', 'an'].includes(prefix)
    function add(provId, slug, name, type, marks, description, point) {
      const p = world.provinces.find(p => p.id === provId)
      if (p.owners.at(-1)?.[1] !== stateId) throw Error('Чужая провинция ' + provId)
      const main = provId === capitalId && !point
      const village = type === 'village' || type === 'fishing'
      const coast = type === 'port' || type === 'fishing'
      const walls = Number(!village && (main || type === 'castle' || type === 'hill') && prefix !== 'ml')
      const citadel = Number(type === 'castle' || main && !['az', 'gi', 'ml', 'vy'].includes(prefix))
      const [x,y] = point ?? (main ? [capital.x, capital.y] : [p.settlement.x, p.settlement.y])
      const count = main ? houses : village ? 23 + provId % 16 : camp ? 79 : 128 + provId % 65
      const local = marks ? marks.split('|').map(m => {
        const [key, rule] = m.split('@')
        const source = lore(key)
        if (!source && /^[a-z]+$/.test(key)) throw Error('Нет места ' + key)
        const title = source?.base.name ?? key
        const kind = (/^Храм /.test(title) ? 'temple' : /^Ратуша /.test(title) ? 'assembly' : 'landmark')
        return { source, title, rule, kind, description: source?.base.description ?? '' }
      }) : []
      const grow = {
        type: village ? 'village' : type, houses: count, walls, roads: main ? 4 : village ? 2 : 3,
        axis: main ? axis : (provId * 67) % 170, culture: p.culture, seed: slug,
        layout: coast ? 'fishing' : camp ? 'cluster' : provId === 3120 ? 'glade' : ['street', 'farmsteads', 'glade'][provId % 3],
        stretch: coast ? 2.1 : 1.65, fields: coast ? 0 : camp ? 2 : 7,
        ...layouts[slug],
        ...(camp ? { density: main ? .33 : .21, roadClearance: 1.1, houseGap: 1.5, pierCount: 5 }
          : village ? {} : { dense: true, spreadSites: true }),
      }
      result.push({
        slug, name, state, stateId, provId, province: p.name, main, point, x, y, local, description,
        place: main ? capital.id : 'settlement-' + slug,
        kind: village ? 'village' : coast ? 'port' : 'town',
        custom: 'city-organic.mjs', style, analogue, grow, px: main ? 2 : 1,
        gen: { walls, coast: Number(coast), citadel, temple: 0, greens: !south },
        districts: main ? districts.split('|') : [name, coast ? 'Лодочные дворы' : village ? 'Дальние дворы' : 'Старый тракт'],
        landmarks: local.map(m => [m.title, m.kind, m.rule, m.description]),
        hills: type === 'hill' || type === 'castle', rocky: p.terrain >= 4,
        roof: profile.крыша?.цвета, forest: south || camp ? .022 : prefix === 'ml' ? .26 : .09,
        land: camp ? '#b29962' : south ? '#ceaf7c' : style === 'viking' ? '#95a075' : '#b8af89',
      })
    }
    add(capitalId, slug, capital.base.name, type, marks)
    for (const town of towns) add(...town)
  }
  return result
}
