import { orcSites } from '../../src/renderer/src/city3d/orcCampSites.ts'

// Подписи кварталов и места собраний из механик и описаний провинций v98.
const clans = [
  { state: 'Хай-рок', key: 'fire', layout: 'cluster', land: '#8e8063', density: 0.21, stretch: 1.55,
    districts: ['Дворы у очага', 'Подход к торгу'], capital: ['Дом Золы', 'Рынок у кострища', 'Склады «Головы» и «Кулаки»'] },
  { state: 'Рогтер-зок', key: 'covenant', layout: 'street', land: '#ac9472', density: 0.19, stretch: 1.85,
    districts: ['Дворы вдоль тракта', 'Съезд к столбу'], capital: ['Ряд Первого столба', 'Обозные дворы', 'Съезд со старого пути'] },
  { state: 'Крел-уру', key: 'march', layout: 'farmsteads', land: '#99946c', density: 0.18, stretch: 1.9,
    districts: ['Наделы Межи', 'Караульная тропа'], capital: ['Узкая площадь Межи', 'Дощатые склады', 'Дворы наделов'] },
  { state: 'Дрофтарруг', key: 'lodge', layout: 'glade', land: '#8d8a6d', density: 0.19, stretch: 1.55,
    districts: ['Родовые дворы', 'Лесной край'], capital: ['Родовые дворы', 'Ячменный ряд', 'Дворы приёмышей'] },
  { state: 'Кернуразог', key: 'tide', layout: 'street', land: '#849082', density: 0.21, stretch: 1.8,
    districts: ['Дворы лесного тракта', 'Грузовой двор'], capital: ['Речные сходы', 'Ряд корабельного леса', 'Двор Береговой книги'] },
  { state: "Клан Арк'ран", key: 'tourney', layout: 'cluster', land: '#9e896b', density: 0.2, stretch: 1.6,
    districts: ['Длинные дворы', 'Общий очаг'], capital: ['Дома старшин', 'Двор кузни Тужа', 'Круг борьбы'] },
  { state: 'Клан Марф-Одр', key: 'ranks', layout: 'glade', land: '#999073', density: 0.18, stretch: 1.65,
    districts: ['Дворы возрастных рядов', 'Общая поляна'], capital: ['Дома Копий', 'Дома Седых', 'Дома Матерей'] },
  { state: 'Атьмук', key: 'teeth', layout: 'cluster', land: '#a39c82', density: 0.21, stretch: 1.65,
    districts: ['Дворы паёв', 'Проход к коптильням'], capital: ['Верхние рыбные амбары', 'Двор мерной доски', 'Подход к мысу'] },
]

const sitesByProvince = new Map()
for (const [name, site] of Object.entries(orcSites)) {
  const marks = sitesByProvince.get(site.province) ?? []
  marks.push([name, site.type, site.rule, site.description])
  sitesByProvince.set(site.province, marks)
}

const riverWidths = new Map([[3295, 9], [3374, 13], [3781, 13], [3806, 12], [4007, 19]])
const stockades = new Set([3374, 3476, 3573, 3673, 3820])
const coastalTowns = new Set([4015, 4130])
// Выселок и заимка растут вдоль одного подхода к лесной поляне.
const roadsideClearings = new Set([3743, 3856])

function specFor(clan, p, auto, { capital, why }) {
  const kind = p.settlement.type
  const ruins = kind === 'ruins'
  const temple = kind === 'temple'
  const tower = kind === 'tower'
  const cape = p.id === 3337
  const port = kind === 'port' || cape
  const coast = port || kind === 'fishing' || coastalTowns.has(p.id)
  const town = capital || ['city', 'town'].includes(kind)
  const river = !coast && (riverWidths.has(p.id) || town && auto.type === 'river')
  const type = port ? 'port' : coast ? 'village' : river ? 'river' : temple ? 'shrine'
    : tower ? 'castle' : town ? stockades.has(p.id) ? 'road' : auto.type === 'cross' ? 'cross' : 'road' : 'village'
  const walls = Number(cape || tower || stockades.has(p.id))
  const sea = /море (-?[\d.]+)°/.exec(why)
  const riverAxis = /река ось (-?[\d.]+)°/.exec(why)
  const axis = coast && sea ? Number(sea[1]) - 90 : river && riverAxis ? Number(riverAxis[1]) : auto.axis
  const houses = p.id === 4007 ? 405 : cape ? 58 : capital ? (p.id === 3374 ? 55 : 87)
    : port ? 92 : tower ? 28 : temple ? 27 : ruins ? 13 : town ? 55 : 20 + p.id % 10
  const layout = coast ? 'fishing' : roadsideClearings.has(p.id) ? 'street'
    : p.terrain >= 3 && !ruins ? 'terrace' : clan.layout
  const woods = ['lodge', 'tide', 'tourney'].includes(clan.key)
  return {
    grow: {
      type, axis, houses, layout, walls,
      roads: cape || tower || coast && !port ? 2 : Math.max(2, Math.min(3, auto.roads ?? 2)),
      stretch: coast ? 2.2 : tower ? 1.75 : clan.stretch,
      density: ruins ? 0.12 : town || port ? clan.density + 0.06 : clan.density,
      outside: tower ? 0.28 : walls && town && !cape ? 0.2 : 0,
      mainWidth: town || port ? 6.2 : coast ? 4.2 : 4.8, localWidth: town || port ? 3 : 2.5,
      roadClearance: town || port ? 1.1 : 0.9,
      fields: ruins || coast || tower || temple ? 0 : ['march', 'covenant'].includes(clan.key) ? 3 : 1,
      ...(river ? { water: riverWidths.get(p.id) ?? auto.water ?? 12 } : {}),
      // Ругхулмар: сохраняем мост и клановую схему при размере прежнего города (350 зданий).
      ...(p.id === 4007 ? { density: 0.45, houseGap: 0.55 } : {}),
      ...(p.id === 3642 ? { plaza: 33, plazaAngle: -0.5 } : {}),
      ...(p.id === 3420 || p.id === 3556 ? { plaza: 53 } : {}),
      ...(p.id === 3587 ? { pierCount: 5 } : {}),
      ...(cape ? { harborHeadland: true, citadelAngle: 2.55, plazaAngle: -0.75 } : {}),
    },
    gen: { walls, coast: Number(coast), citadel: Number(cape || tower || temple), temple: Number(temple), greens: !ruins },
    ruins, rocky: tower || cape || p.terrain >= 3,
    land: clan.land, forest: ruins ? 0.2 : woods ? 0.16 : coast ? 0.025 : 0.055,
    districts: ruins ? [] : capital ? clan.capital : coast ? ['Сетевые дворы', '~Берег и мостки'] : clan.districts,
    landmarks: sitesByProvince.get(p.id) ?? [],
    px: capital ? 2 : 1,
  }
}

export const orcCamps = clans.map(clan => ({
  STATE: clan.state,
  STYLE: `orc-camp-${clan.key}`,
  preserveMapId: true,
  specFor: (p, auto, context) => specFor(clan, p, auto, context),
}))
