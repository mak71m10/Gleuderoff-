// Сверяет стартовый мир с правилами карточки страны и слоёв карты. Мир читает без записи.
// node scripts/audit-countries.mjs [путь-к-world.json]
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { ARMY_LORE } from './lore/army-lore.mjs'
import { LADDER_STATE, LAW_STATE, UNIQUE } from './lore/military.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const worldFile = process.argv[2] ?? path.join(root, 'resources/default-world/world.json')
const renderer = path.join(root, 'src/renderer/src')
const world = JSON.parse(await readFile(worldFile, 'utf8'))
const date = world.calendar.present
const { outputFiles } = await build({
  absWorkingDir: renderer, bundle: true, format: 'esm', platform: 'node', write: false,
  stdin: { contents: "export {milAt} from './orders'; export {ownerAt} from './provinces'; export {existsAt,resolve} from './temporal'", resolveDir: renderer },
})
const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64')
const { milAt, ownerAt, existsAt, resolve } = await import(moduleUrl)
const powerSource = await readFile(path.join(renderer, 'components/PowerScreens.tsx'), 'utf8')
const declaration = powerSource.match(/const KEYS = \[([^\]]+)\] as const/)
if (!declaration) throw new Error('В PowerScreens не найден список игровых механик')
const chroniclePlan = await readFile(path.join(root, 'docs/хроники-план.md'), 'utf8')
const chronicles = new Set([...chroniclePlan.matchAll(/^- \[x\] (.+?) — /gm)].map((match) => match[1]))
const keys = [...declaration[1].matchAll(/'([^']+)'/g)].map((match) => match[1])

const map = world.maps.find((m) => m.kind === 'world')
if (!map?.provinceMap) throw new Error('У карты мира нет слоя провинций')
const provinceById = new Map(world.provinces.map((p) => [p.id, p]))
const mapIds = new Set(world.maps.map((entry) => entry.id))
const states = new Map(world.states.map((state) => [state.id, state]))
const entryIds = new Set(world.entries.filter((entry) => existsAt(entry, date)).map((entry) => entry.id))
const placeIds = new Set(world.places.filter((place) => existsAt(place, date)).map((place) => place.id))
const owned = new Map()
const areas = new Map(world.adminRegions.map((area) => [area.id, area]))
const countryProblems = new Map()
const mapProblems = []
const duplicateMechanisms = new Map()

function addIssue(stateId, issue) {
  const issues = countryProblems.get(stateId) ?? new Set()
  issues.add(issue)
  countryProblems.set(stateId, issues)
}
function continent(province) {
  let area = areas.get(province.areaId)
  while (area && area.level !== 'continent') area = areas.get(area.parentId)
  return area?.name
}
function inBounds(point) {
  return point && Number.isFinite(point.x) && Number.isFinite(point.y) &&
    point.x >= 0 && point.x < map.width && point.y >= 0 && point.y < map.height
}
for (const province of world.provinces) {
  const owner = ownerAt(province, date)
  if (owner == null) continue
  if (!states.has(owner) || !existsAt(states.get(owner), date)) mapProblems.push('Провинция ' + province.id + ': владелец ' + owner + ' вне даты')
  const list = owned.get(owner) ?? []
  list.push(province)
  owned.set(owner, list)
}

const activeCampaigns = new Map()
const campaignIds = new Set()
const campaignDateProblems = []
const fleetProblems = []
const fleetTotals = { countries: 0, squadrons: 0, merchants: 0, merchantShips: 0 }
for (const army of world.armies ?? []) {
  if (campaignIds.has(army.id)) mapProblems.push('Повтор ID похода ' + army.id)
  campaignIds.add(army.id)
  if (!states.has(army.stateId) || !mapIds.has(army.mapId)) mapProblems.push(army.id + ': неизвестная страна или карта')
  const points = army.waypoints
  if (points.length < 2) {
    mapProblems.push(army.id + ': меньше двух точек маршрута')
    continue
  }
  if (points.some((point, i) => (army.mapId === map.id && !inBounds(point)) || !Number.isFinite(point.date) || (i > 0 && point.date < points[i - 1].date))) {
    mapProblems.push(army.id + ': координаты или порядок дат точек маршрута')
  }
  const state = states.get(army.stateId)
  if (state) {
    const first = points[0].date
    const last = points.at(-1).date
    const route = `${army.id} (${state.base.name}, ${first}–${last})`
    if (state.from != null && first < state.from) campaignDateProblems.push(`${route}: старт до даты основания ${state.from}`)
    if (state.to != null && first >= state.to) campaignDateProblems.push(`${route}: старт с даты исчезновения ${state.to} или позже`)
    if (state.to != null && first < state.to && last + 60 >= state.to) {
      campaignDateProblems.push(`${route}: окно отображения затрагивает дату исчезновения ${state.to}`)
    }
  }
  if (army.mapId === map.id && date >= points[0].date && date <= points.at(-1).date + 60) {
    activeCampaigns.set(army.stateId, (activeCampaigns.get(army.stateId) ?? 0) + 1)
  }
}

function militaryCoverage(state, military) {
  if (!military) return { troops: 0, formations: 0, land: 0, ports: 0, overseas: 0 }
  const troops = military.companies.reduce((sum, company) => sum + company.men, 0)
  const land = new Set()
  const ports = new Set()
  const overseas = new Set()
  const formations = new Set(military.formations.map((formation) => formation.id))
  const companies = new Set(military.companies.map((company) => company.id))
  const templates = new Set(military.templates.map((template) => template.id))
  const parentOf = new Map()
  const companyCount = new Map()
  const validBase = (id) => {
    const p = provinceById.get(id)
    if (!inBounds(p)) {
      addIssue(state.id, 'Некорректная база ' + id)
      return false
    }
    if (ownerAt(p, date) !== state.id) overseas.add(id)
    return true
  }
  for (const formation of military.formations) {
    if (formation.base != null && validBase(formation.base)) land.add(formation.base)
    for (const id of formation.children) {
      if (!formations.has(id) || parentOf.has(id)) addIssue(state.id, 'Некорректное подчинение соединения ' + id)
      parentOf.set(id, formation.id)
    }
    for (const id of formation.companies ?? []) {
      if (!companies.has(id)) addIssue(state.id, 'Рота ' + id + ' отсутствует')
      companyCount.set(id, (companyCount.get(id) ?? 0) + 1)
    }
  }
  for (const [id, parent] of parentOf) {
    const visited = new Set([id])
    let next = parent
    while (next && !visited.has(next)) { visited.add(next); next = parentOf.get(next) }
    if (next) addIssue(state.id, 'Цикл подчинения ' + id)
  }
  if (formations.size !== military.formations.length || companies.size !== military.companies.length) addIssue(state.id, 'Дублируются ID рот или соединений')
  for (const company of military.companies) {
    if (!templates.has(company.t)) addIssue(state.id, 'Рота без устава ' + company.id)
    if (companyCount.get(company.id) !== 1) addIssue(state.id, 'Рота вне единственного соединения ' + company.id)
    if (!Number.isFinite(company.men) || company.men < 0) addIssue(state.id, 'Некорректная численность роты ' + company.id)
  }
  const squadrons = (military.navy?.squadrons ?? []).filter((squadron) => squadron.count > 0)
  const current = existsAt(state, date)
  if (current && squadrons.length) fleetTotals.countries++
  for (const squadron of squadrons) {
    const base = provinceById.get(squadron.base)
    if (current) {
      fleetTotals.squadrons++
      if (squadron.merchant) {
        fleetTotals.merchants++
        fleetTotals.merchantShips += squadron.count
      }
      const label = `${state.base.name}, ${squadron.name}`
      if (!base) fleetProblems.push(`${label}: стоянка не найдена (${squadron.base ?? 'без привязки'})`)
      else if (!base.coastal || ownerAt(base, date) !== state.id) {
        fleetProblems.push(`${label}: ${base.name} (${base.id}), ${!base.coastal ? 'вне побережья' : 'владение другой страны'}`)
      }
    }
    if (base && validBase(squadron.base)) ports.add(squadron.base)
  }
  return { troops, formations: military.formations.length, land: land.size, ports: ports.size, overseas: overseas.size }
}

const rows = world.states.map((state) => {
  const current = existsAt(state, date)
  const base = resolve(state, date)
  const provinces = owned.get(state.id) ?? []
  const continents = [...new Set(provinces.map(continent).filter(Boolean))]
  const taggedEntries = world.entries.filter((entry) => entry.base.tags?.includes(base.name))
  const people = taggedEntries.filter((entry) => entry.kind === 'character' && existsAt(entry, date)).length
  const events = taggedEntries.filter((entry) => entry.kind === 'event').length
  const cityPlans = provinces.filter((province) => province.cityMapId && mapIds.has(province.cityMapId)).length
  const military = milAt(state.base.military, date)
  const coverage = militaryCoverage(state, military)
  const legislatures = new Set((world.legislatures ?? []).filter((assembly) => assembly.stateId === state.id).map((assembly) => assembly.entryId))
  const organs = taggedEntries.filter((entry) => entry.kind === 'organization' && existsAt(entry, date) &&
    !legislatures.has(entry.id) && (keys.some((key) => entry.base[key]) || entry.base.advisors?.length ||
      entry.base.props?.type === 'Государственный орган')).map((entry) => resolve(entry, date))
  const screens = keys.filter((key) => organs.some((organ) => organ[key]))
  if (current) for (const screen of screens) {
    const names = duplicateMechanisms.get(screen) ?? []
    names.push(base.name)
    duplicateMechanisms.set(screen, names)
  }
  const missing = [
    ['столица', base.capitalId && placeIds.has(base.capitalId)],
    ['правитель', base.rulerId && entryIds.has(base.rulerId)],
    ['описание', base.description?.trim()],
    ['форма власти', base.government?.trim()],
    ['законы', base.laws?.trim()],
    ['население', base.population?.trim()],
    ['экономика', base.economy?.trim()],
    ['вера', base.religion?.trim()],
    ['культура', base.culture?.trim()],
    ['связи', base.diplomacy?.trim()],
  ].filter(([, value]) => !value).map(([field]) => field)
  const loreArmy = ARMY_LORE[base.name]
  const custom = Boolean(loreArmy || LAW_STATE[base.name] || LADDER_STATE[base.name] || UNIQUE[base.name]?.length)
  const noCommonArmy = Boolean(loreArmy?.independent)
  if (noCommonArmy && military?.formations.some((formation) => formation.level === 'army')) addIssue(state.id, 'Общее войско при независимых формированиях по лору')
  for (const formation of current ? military?.formations ?? [] : []) {
    const canon = loreArmy?.bases?.[formation.name]
    if (canon && provinceById.get(formation.base)?.name !== canon) addIssue(state.id, formation.name + ' — база по лору: ' + canon)
  }
  const campaigns = activeCampaigns.get(state.id) ?? 0
  return { id: state.id, name: base.name, current, people, events, cityPlans, assemblies: legislatures.size, chronicle: chronicles.has(base.name), provinces: provinces.length, continents, military: Boolean(military), custom, noCommonArmy, campaigns, screens, missing, ...coverage }
})
const territorial = rows.filter((row) => row.current && row.provinces)
const active = rows.filter((row) => row.current)
const covered = territorial.filter((row) => row.land)
const sum = (label, count) => '- ' + label + ' — ' + count
const escapes = (value) => String(value).replaceAll('|', '\\|').replaceAll('\n', ' ')
const lines = [
  '# Аудит стран и армий Gleuderoff', '',
  'Снимок стартового мира версии ' + world.version + '. Дата движка ' + date + '.',
  'Метки постоянных баз считаются для выбранной страны при включённом слое «Походы армий». Походы считаются отдельно по датам маршрутов.',
  'Собственный экран определяется тем же набором ключей и привязкой к стране, что в карточке. Поля проверены на наличие и ссылки, содержательная приёмка канона ведётся отдельно.',
  'Люди и события посчитаны по тегу страны. «Собрания» — отдельно от 45 экранов игровых механик.',
  '«Особенности войска» означают хотя бы одну запись в справочниках закона призыва, лестницы, уникальных частей или военного лора.', '',
  sum('Всего записей государств', rows.length),
  sum('Существуют на стартовую дату', active.length),
  sum('Владеют провинциями и существуют на дату', territorial.length),
  sum('Имеют свой экран власти (территориальные)', territorial.filter((row) => row.screens.length).length),
  sum('Страны с экраном власти и всеми проверяемыми полями карточки', territorial.filter((row) => row.screens.length && !row.missing.length).length),
  sum('Имеют готовую хронику в плане', territorial.filter((row) => row.chronicle).length),
  sum('Имеют военные данные', territorial.filter((row) => row.military).length),
  sum('Имеют действующие сухопутные роты', territorial.filter((row) => row.troops > 0).length),
  sum('Имеют сухопутные базы на карте', covered.length),
  sum('Имеют особенности войска', territorial.filter((row) => row.custom).length),
  sum('Имеют походы, видимые на стартовую дату', territorial.filter((row) => row.campaigns).length),
  sum('Имеют маршруты с замечаниями или есть замечания к владельцам провинций', mapProblems.length),
  sum('Замечания к датам походов и стран', campaignDateProblems.length),
  sum('Страны с действующими флотами', fleetTotals.countries),
  sum('Действующие эскадры', fleetTotals.squadrons),
  sum('Торговые эскадры и корабли в них', `${fleetTotals.merchants} / ${fleetTotals.merchantShips}`),
  sum('Замечания к стоянкам действующих эскадр', fleetProblems.length),
  sum('Страны с замечаниями к военным данным', countryProblems.size), '',
  '## Все записи государств', '',
  '| Страна | Регион | Провинции | Экран власти | Сухопутные силы | Базы | Порты | Походы на дату | Особенности войска | Собрания | Люди по тегу | События по тегу | Планы поселений | Хроника | Что проверить в карточке |',
  '| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | --- | --- |',
]
for (const row of rows.sort((a, b) => Number(b.current) - Number(a.current) || b.provinces - a.provinces || a.name.localeCompare(b.name, 'ru'))) {
  const region = row.current ? row.continents.join(', ') || 'без провинций' : 'вне текущей даты'
  const militaryNote = row.noCommonArmy ? 'нет общего войска по лору' : row.custom ? 'есть' : 'по культуре'
  lines.push('| ' + [row.name + ' (' + row.id + ')', region, row.provinces, row.screens.join(', ') || '—', row.troops, row.land, row.ports, row.campaigns, militaryNote, row.assemblies, row.people, row.events, row.cityPlans, row.chronicle ? 'готова' : '—', row.missing.join(', ') || '—'].map(escapes).join(' | ') + ' |')
}
lines.push('', '## Разбивка на регионы', '', '| Регион | Страны с территориями | Без отдельного экрана органа |', '| --- | ---: | ---: |')
const regionNames = [...new Set(territorial.flatMap((row) => row.continents))].sort((a, b) => a.localeCompare(b, 'ru'))
for (const region of regionNames) {
  const regional = territorial.filter((row) => row.continents.includes(region))
  lines.push('| ' + [region, regional.length, regional.filter((row) => !row.screens.length).length].join(' | ') + ' |')
}
lines.push('', '## Страны с экраном и незаполненными полями', '')
for (const row of territorial.filter((row) => row.screens.length && row.missing.length)) lines.push('- ' + row.name + ' — ' + row.missing.join(', ') + '.')
const shared = [...duplicateMechanisms].filter(([, names]) => names.length > 1)
lines.push('', '## Совпадения ключей механик', '', ...(shared.length ? shared.map(([key, names]) => '- ' + key + ' — ' + names.join(', ')) : ['Совпадений нет.']))
lines.push('', '## Замечания к карте и войскам', '', ...mapProblems.map((issue) => '- ' + issue))
for (const row of rows) {
  const issues = countryProblems.get(row.id)
  if (issues?.size) lines.push('- ' + row.name + ' — ' + [...issues].join(', '))
  if (row.overseas) lines.push('- ' + row.name + ' — проверить базы в чужих провинциях (' + row.overseas + ').')
}
lines.push('', '## Замечания к датам походов', '', ...campaignDateProblems.map((issue) => '- ' + issue))
lines.push('', '## Замечания к стоянкам флотов', '', ...(fleetProblems.length ? fleetProblems.map((issue) => '- ' + issue) : ['У каждой действующей эскадры есть стоянка в прибрежной провинции своей страны.']))
console.log(lines.join('\n'))

