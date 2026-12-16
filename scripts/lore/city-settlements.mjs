import { readFileSync } from 'node:fs'

const profiles = new Map(Object.values(JSON.parse(readFileSync(
  new URL('../../docs/города/стили-стран.json', import.meta.url), 'utf8'
))).map(p => [p.страна, p]))

// Стиль 3D и форма дворов. У рыбацкого села ось берега приходит из growFor.
const local = {
  'Лагоса': ['tos', 'farmsteads'],
  'Кулагон': ['kulag', 'round'],
  'Союз Северных Златайских Полисов': ['cray', 'street'],
  'Златайское Княжество': ['kogal', 'cluster'],
  'Содружество Златайских Общин': ['olek', 'farmsteads'],
  'Златайская Гетманщина': ['tavar', 'farmsteads'],
  'Лангинат': ['krec', 'street'],
  'Дэодэсия': ['south', 'terrace'],
  'Орден Порядка': ['bolet', 'round'],
  'Империя Йота': ['veka', 'terrace'],
  'Южная Башня': ['ntow', 'terrace'],
  'Эльфборн': ['elf', 'glade'],
  'Протекторат Лирия': ['lyria', 'cluster'],
  'Магнолия': ['mgn', 'glade'],
  'Княжества Гарефорда': ['garef', 'terrace'],
  'Имперские Изгнанники': ['exile', 'cluster'],
  'Земли Севера': ['norse', 'cluster'],
  'Архиепархия Луправена': ['lup', 'scatter'],
}
const cultures = {
  orcish: ['orc-camp-covenant', 'cluster'], elven: ['elf', 'glade'], eluin: ['silva', 'glade'],
  romance: ['south', 'farmsteads'], desert: ['jaka', 'cluster'], zlatay: ['kogal', 'street'],
  nordic: ['viking', 'cluster'], kaltrans: ['kalt', 'round'],
}

export function settlementPlan(p, state, slug, grow, country) {
  const { type } = p.settlement
  const ruins = type === 'ruins', fishing = type === 'fishing', village = fishing || type === 'village'
  const camp = p.culture === 'orcish', desert = p.culture === 'desert'
  const [baseStyle, form] = local[state] ?? cultures[p.culture] ?? []
  const style = country?.style ?? baseStyle
  const profile = profiles.get(state) ?? profiles.get(country?.analogue)
  const coast = fishing || type === 'port' || grow.type === 'port'
  const fort = type === 'castle' || type === 'tower'
  const shrine = type === 'temple'
  const landmarks = []
  if (ruins) {
    // Малый план остатков стен и фундаментов. Не заселяем пепелища.
    const stronghold = /замка|крепости|гарда|гард,/.test(p.description ?? '')
    const layout = stronghold ? 'round' : form === 'farmsteads' ? 'scatter' : form ?? 'scatter'
    grow = { type: 'village', layout, axis: grow.axis, minHouses: 8,
      houses: 13 + p.id % 10, density: .15, fields: 0, walls: 0 }
  } else if (village) {
    const layout = fishing ? 'fishing' : form ?? grow.layout
    grow = { ...grow, layout, walls: 0, minHouses: 15, houses: Math.min(54, Math.max(22, grow.houses)),
      fields: fishing ? 0 : camp || desert ? 2 : layout === 'farmsteads' ? 4 : 7 }
  } else {
    if (type === 'port') grow.type = 'port'
    if (fort) landmarks.push([type === 'tower' ? 'Сторожевая башня' : 'Замок ' + p.name, type, 'citadel', ''])
    if (shrine) landmarks.push([camp ? 'Святилище Звезды Клюва' : 'Святилище ' + p.name, 'temple', 'temple', ''])
    if (type === 'port') landmarks.push(['Гавань', 'landmark', 'water', ''])
  }
  if (camp) Object.assign(grow, { houses: 22 + p.id % 10, density: .21, roadClearance: 1.1, houseGap: 1.5 })
  return {
    slug, state, name: p.name, province: p.name, provId: p.id, auto: true, grow, style,
    analogue: country?.analogue, roof: profile?.крыша?.цвета, ruins, landmarks,
    px: village || ruins || fort || shrine ? 1 : 2,
    gen: { walls: Number(fort), citadel: Number(fort || shrine), temple: Number(shrine), coast: Number(!ruins && coast), greens: !ruins && !desert },
    districts: ruins ? [] : [p.name, coast ? '~Лодочные дворы' : camp ? 'Круг очагов' : desert ? 'У колодца' : village ? 'Дальние дворы' : 'Старый тракт'],
    land: camp ? '#b29962' : desert ? '#ceaf7c' : p.culture === 'nordic' ? '#95a075' : '#b8af89',
    forest: desert || camp ? .022 : p.terrain === 2 ? .25 : .09, hills: p.terrain === 3, rocky: p.terrain >= 4,
  }
}
