export const STATE = 'Королевство Норонадо'
export const STYLE = 'noronado'

const towns = {
  3818: { houses: 116, hall: 'Двор найма Сфорцони', detail: 'Под аркадами на главной улице записывают кондотьеров и вывешивают месячную плату.' },
  3951: { houses: 128, hall: 'Дом Орсолино', detail: 'Отсюда видны штабеля мачтового леса. На торцах брёвен выжжены клейма и цены.' },
  4017: { houses: 112, hall: 'Ратуша Ортьеро', detail: 'Под карнизом висят три снятых герба прежних хозяев вотчины.' },
  4128: { houses: 145, hall: 'Двор Барбьери', detail: 'Под площадью хранят вино, а у канала работают шёлковые мотовильни.' },
}

const ruralSites = {
  3753: ['Конный двор Кориньеро', 'gate', 'У жеребят на шее дощечки, на которых хозяин сам пишет цену.'],
  3760: ['Двор мачтового леса', 'gate', 'Сосну на реи клеймят маркой лесника и ценой.'],
  3875: ['Молчащее поле Монаты', 'plaza2', 'Межевой камень без ценника напоминает о статье о молчании.'],
  3917: ['Двор белого камня', 'gate', 'Из местного камня тешут тумбы для причалов.'],
  3934: ['Мельница Акате', 'edge', 'Здесь хранится расписка о первом выкупе вотчины по Книге Цен.'],
  4012: ['Постоялый двор на Ноксвордском тракте', 'gate', 'На дворе торгуются о соли и мачтовых хлыстах в двух мерах.'],
  4087: ['Соляной двор Солиньеро', 'shore', 'Соль выпаривают в низких чанах у косы.'],
  4095: ['Постоялый двор у развилки', 'gate', 'Гость вправе купить двор по цене, вывешенной на табличке.'],
  4114: ['Двор плотогонов', 'water', 'Отсюда в паводок спускают лес по ручью.'],
}

export function specFor(p, autoGrow, { why }) {
  const capital = p.id === 3992
  const harbor = capital || p.settlement.type === 'port'
  const shrine = p.settlement.type === 'temple'
  const town = towns[p.id]
  const canal = p.id === 4128
  const fishing = p.settlement.type === 'fishing' || [3824, 4055, 4150].includes(p.id)
  const steep = p.terrain === 3 || p.terrain === 4 || p.id === 3824
  const coastal = harbor || fishing || p.coastal
  const walls = Number(harbor || Boolean(town))
  const citadel = Number(harbor || shrine)
  const grow = {
    type: harbor ? 'port' : shrine ? 'shrine' : canal ? 'river' : town ? 'road' : 'village',
    axis: coastal && why?.sea ? why.sea.angle - 90 : autoGrow.axis,
    houses: capital ? 480 : harbor ? 220 : town?.houses ?? (shrine ? 42 : fishing ? 28 : 35),
    roads: harbor || canal ? 3 : 2,
    stretch: capital ? 1.65 : harbor ? 1.5 : p.id === 4017 ? 1.95 : canal ? 1.7 : 1.35,
    density: walls ? 0.34 : 0.16,
    outside: capital ? 0.1 : 0,
    walls,
    block: walls ? 26 : 20,
    mainWidth: harbor ? 6.5 : town ? 6 : 4.5,
    localWidth: walls ? 2.8 : 2.6,
    roadClearance: 0.9,
    ...(walls ? { houseGap: 0.9 } : {}),
    fields: capital || harbor || fishing ? 0 : 5,
    ...(harbor ? { harborHeadland: true, citadelAngle: 2.55, plazaAngle: -0.82, plaza: capital ? 128 : 56 } : {}),
    ...(capital ? { churchSquare: true } : {}),
    ...(canal ? { water: 10 } : {}),
    ...(!walls && !shrine ? { layout: coastal ? 'fishing' : steep ? 'terrace' : 'cluster' } : {}),
    ...(coastal && !harbor && !fishing ? { quietShore: true } : {}),
  }
  const citadelName = capital ? 'Замок над проливом' : harbor ? 'Форт Тораты' : 'Ограда святилища'
  let landmarks
  if (capital) landmarks = [
    ['Дворец вице-короля и Палата Цен', 'assembly', 'plaza', 'В зале Палаты под балдахином оставлено пустое кресло короля. Здесь называют цены вотчин.'],
    ['Собор святой Северины', 'temple', 'temple', 'Собор Дома Света на площади Дня Цены. Здесь хранят склянку с кровью святой.'],
    [citadelName, 'castle', 'citadel', 'Каменное укрепление на мысу над входом в гавань.'],
    ['Верфь Кастельмаре', 'landmark', 'shore', 'Стапели над проливом и двор корабельных мастеров.'],
  ]
  else if (harbor) landmarks = [
    [citadelName, 'castle', 'citadel', 'Укрепление над молом, откуда видны суда Береговой стражи.'],
    ['Таможня Тораты', 'landmark', 'shore', 'Шкиперы объявляют цену груза ещё с борта, до швартовки.'],
    ['Церковь Береговой стражи', 'temple', 'temple', 'Прихожане поднимаются сюда с причалов.'],
    ['Дом капитанов Фальконьери', 'landmark', 'plaza', 'Капитаны собираются у торга перед выходом в пролив.'],
  ]
  else if (town) landmarks = [
    [town.hall, 'landmark', 'plaza', town.detail],
    ...(canal ? [['Мотовильни Терелеллы', 'landmark', 'river', 'Под длинными кровлями у канала разматывают шёлковые коконы.']] : []),
    ['Приходская церковь Дома Света', 'temple', 'temple', 'Каменная приходская церковь над торговой улицей.'],
  ]
  else if (shrine) landmarks = [
    ['Святилище Альтинино', 'temple', 'temple', 'Перед Днём Цены здесь присягают с открытыми ладонями.'],
  ]
  else {
    const [name, rule, description] = ruralSites[p.id] ?? (fishing
      ? ['Рыбачий двор', 'shore', 'У спуска к лодкам сушат и чинят сети.']
      : ['Общий двор', 'plaza2', 'Каменный двор у развилки, где жители объявляют цены.'])
    landmarks = [[name, 'landmark', rule, description]]
  }

  return {
    grow,
    gen: { walls, citadel, temple: Number(Boolean(walls || shrine)), coast: Number(coastal), greens: !fishing },
    citadelName,
    districts: capital ? ['Кварталы верхнего города', 'Седиле Порто', '~Верфи и рыбный берег']
      : harbor ? ['Верхняя Тората', '~Таможенный берег'] : town ? ['Каменные кварталы', ...(canal ? ['~Шёлковый берег'] : [])] : [],
    hills: capital || harbor || shrine || steep,
    rocky: capital || p.id === 3824,
    forest: coastal ? 0.02 : town ? 0.045 : 0.08,
    roof: ['#b65536', '#b16844', '#c97950', '#a34832', '#c66843'],
    land: '#d3b88a',
    landmarks,
    px: capital || harbor ? 2 : 1,
  }
}
