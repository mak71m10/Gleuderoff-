// Пять стран Эльзы и Закатных островов: Алые Королевства, Империя Йота, Азами Звёздный Клюв, Западная и Восточная Яна.
// Шаг конвейера после orcs-b-detail, перед books. Идемпотентен: записи страны заменяются по id.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { events, houses, people } from './lore/volna-common.mjs'
import alye from './lore/ey-alye.mjs'
import yota from './lore/ey-yota.mjs'
import azami from './lore/ey-azami.mjs'
import zyana from './lore/ey-zyana.mjs'
import vyana from './lore/ey-vyana.mjs'

const worldFile = new URL('../resources/default-world/world.json', import.meta.url)
export const SPECS = [alye, yota, azami, zyana, vyana]
/** версия мира: 96–98 заняты другими сессиями; 100 и 101 — «Лиза» и «Тайные земли» */
export const VERSION = 99

/** Связи пяти стран: [кто, с кем, вид, число, договоры, год, подпись]. Прежние «связи» этих стран в мире — ошибочные (подставлены по совпадению слов), они заменяются. */
const ID = { alye: 'e84e587f-b', yota: '808ad8a8-a', azami: '8daf8330-c', zyana: '4f63c70b-b', vyana: '63236c63-9', horde: '8b65576c-5', empire: 'be9b309a-e', rifle: '3e635045-6', yatagan: '3573fac9-c', lagosa: 'ce0ce4fc-c', ozukawa: '42e6717e-b' }
export const RELATIONS = [
  ['alye', 'horde', 'tension', -15, [], 1003, 'Орда: степные соседи за южной и западной межой; торгуют брёвнами и шерстью, Гранарона отбивает налёты (осада 1003 г.).'],
  ['alye', 'yota', 'trade', 25, ['trade', 'debt'], 998, 'Серебро Йоты и хлеб алых равнин: договор 998 г.; долг за слитки висит на всех пяти королях.'],
  ['alye', 'empire', 'neutral', 0, [], 980, 'Бывший хозяин: Пятый Алый легион ушёл в 975 г., плащи остались.'],
  ['yota', 'horde', 'tension', -15, [], 1002, 'Орда проходит Медное ущелье (осада 1002 г.); Железная палата тайно продаёт ей железо.'],
  ['azami', 'rifle', 'neutral', 0, ['trade'], 1004, 'Нейтралитет: соль и перья за гвозди и железо; на каждом подъёме у скалы стоит лодка-свидетель Рифлердера (договор 1004 г.).'],
  ['zyana', 'yatagan', 'hostile', -40, [], 1008, 'Хирды Яны жгут хлебные конвои Ятагана у Эльминвальда и Остау; в Остау при этом покупают селёдку и берут письма.'],
  ['zyana', 'lagosa', 'tension', -15, ['trade'], 1008, 'Тайный торг пушками (тюки в обозе Кьяры Мореско), но конвои Лагосы в проливе горят вместе с остальными.'],
  ['zyana', 'vyana', 'tension', -10, [], 899, 'Младший брат по Разделу Яны 899 г.: общий язык и обычаи, но спор о берегах и рыбных местах.'],
  ['zyana', 'ozukawa', 'trade', 10, ['trade'], 1002, 'Серебро Одзукавы за жир и селёдку Яны.'],
  ['vyana', 'yatagan', 'hostile', -25, [], 1009, 'Береговая стража Ятагана пересчитывает мешки; в амбаре Бьёраторпа лежит хлеб с клеймом Остау.'],
  ['vyana', 'ozukawa', 'tension', -20, [], 1007, 'Налёт 1007 г. на Одзукаву унёс тридцать Старших Восточной Яны.'],
]

const replaceById = (old, next) => {
  const ids = new Set(next.map((row) => row.id))
  return [...(old ?? []).filter((row) => !ids.has(row.id)), ...next]
}

function countryEntries(spec, tools) {
  const { E, Y } = tools
  const { prefix, name } = spec
  const id = (key) => `lore-${prefix}-${key}`
  people(tools, name, prefix, spec.persons)
  houses(tools, name, prefix, spec.houses, spec.houseRace)
  events(tools, name, prefix, spec.history)
  const { data, ...organ } = spec.organEntry
  E(`${prefix}-${spec.organ}`, 'organization', organ.name, {
    ...organ, from: Y(spec.reigns[0][0]), tags: [name], [spec.authority]: data({ Y, id }),
  })
  for (const [key, title, summary, secret] of spec.orgs) {
    E(`${prefix}-${key}`, 'organization', title, { tags: [name], summary, ...(secret ? { secret } : {}) })
  }
  for (const [key, title, summary, secret] of spec.artifacts) {
    E(`${prefix}-${key}`, 'artifact', title, { tags: [name], summary, ...(secret ? { secret } : {}) })
  }
  E(`${prefix}-chronicle`, 'note', `Хроника: ${name}`, {
    tags: [name], title: `Хроника: ${name}`, summary: spec.chronicle,
    body: spec.history.map(([year, title, text]) => `## ${year} · ${title}\n${text}`).join('\n\n'),
  })
}

function applyCountry(world, spec, Y) {
  const { prefix, name, stateId } = spec
  const id = (key) => `lore-${prefix}-${key}`
  const state = world.states.find((item) => item.id === stateId)
  if (!state) throw new Error(`${name}: нет страны в базе`)
  const owned = world.provinces.filter((province) => province.owners?.at(-1)?.[1] === stateId)
  const byId = new Map(owned.map((province) => [province.id, province]))
  const need = (pid) => {
    const province = byId.get(Number(pid))
    if (!province?.settlement) throw new Error(`${name}: нет поселения ${pid}`)
    return province
  }
  const personName = (key) => {
    const row = spec.persons.find((p) => p[0] === key)
    if (!row) throw new Error(`${name}: нет человека ${key}`)
    return row[1]
  }

  for (const [pid, newName, , type] of spec.renames) {
    const province = need(pid)
    province.name = newName
    if (type) province.settlement.type = type
    const map = province.cityMapId && world.maps.find((m) => m.id === province.cityMapId)
    if (map) map.name = `${newName} — план города`
  }
  for (const [areaId, [areaName]] of Object.entries(spec.areas)) {
    const area = world.adminRegions.find((a) => a.id === areaId)
    if (area) area.name = areaName
  }
  for (const province of owned) {
    if (!province.settlement) continue
    province.description = spec.settlements[province.id] ?? spec.describe(province)
  }
  const missing = owned.filter((province) => province.settlement && !province.description)
  if (missing.length) throw new Error(`${name}: нет описания у ${missing.map((p) => p.id).join(', ')}`)

  const capital = need(spec.capital)
  const [, rulerKey, ruler, rulerTitle] = spec.reigns.at(-1)
  const { heraldry, stability, ...fields } = spec.state
  Object.assign(state.base, {
    ...fields, heraldry, stability, capitalId: id('capital'), rulerId: id(rulerKey), ruler, rulerTitle,
    population: owned.reduce((sum, province) => sum + (province.pop ?? 0), 0).toLocaleString('ru-RU'),
  })
  state.history = replaceById(state.history, spec.reigns.map(([year, key, who, title], index) => ({
    id: id('reign-' + index), date: Y(year), patch: { rulerId: id(key), ruler: who, rulerTitle: title, government: fields.government },
  })))
  state.factions = spec.factions.map(([key, title, leader, ideology, influence, description]) => ({
    id: id('side-' + key), name: title, leader: personName(leader), ideology, influence, description,
  }))

  const post = (unit, [title, base, commander]) => {
    need(base)
    Object.assign(unit, { name: title, base, cmd: { ...unit.cmd, name: personName(commander), entryId: id(commander) } })
  }
  for (const unit of state.base.military?.formations ?? []) {
    const spec1 = spec.formations[Number(unit.id.slice(1)) - 1]
    if (spec1) post(unit, spec1)
  }
  const navy = state.base.military?.navy
  if (navy && spec.fleet) {
    for (const fleet of navy.fleets ?? []) if (fleet.id === 'n1') post(fleet, spec.fleet)
    for (const squadron of navy.squadrons ?? []) {
      if (squadron.id !== 's1' || !spec.squadron) continue
      post(squadron, spec.squadron)
      squadron.count = spec.squadron[3]
    }
  }

  const oldPlaces = new Map((world.places ?? []).map((place) => [place.id, place]))
  world.places = replaceById(world.places, spec.sites.map(([key, title, type, pid, year, dx, dy, description]) => {
    const province = need(pid)
    const innerMapId = oldPlaces.get(id(key))?.innerMapId ?? province.cityMapId
    return {
      id: id(key), mapId: 'world', x: province.settlement.x + dx, y: province.settlement.y + dy, from: Y(year), to: null, history: [],
      ...(innerMapId ? { innerMapId } : {}),
      base: { name: title, type, description, stateId, population: key === 'capital' ? String(capital.pop) : '', ruler: '', image: '' },
    }
  }))
  world.armies = replaceById(world.armies, spec.marches.map(([key, title, stops, year]) => ({
    id: `lore-army-${prefix}-${key}`, name: title, stateId, mapId: 'world', color: state.base.color,
    waypoints: stops.map((pid, index) => {
      const { x, y } = need(pid).settlement
      return { x, y, date: Y(year) + 2 * index }
    }),
  })))
}

function applyRelations(world, Y) {
  const mine = new Set(SPECS.map((spec) => spec.stateId))
  // прежние связи этих стран подставлены по совпадению слов («Восточная» → Великая Восточная Башня): заменяются
  const kept = (world.relations ?? []).filter((r) => !((mine.has(r.a) || mine.has(r.b)) && (r.source === 'lore' || r.source === 'auto')))
  const fresh = RELATIONS.map(([a, b, kind, base, treaties, year, note], index) => ({
    id: 'lore-ey-r' + (index + 1), a: ID[a], b: ID[b], kind, base, treaties, note, source: 'lore', from: Y(year),
  }))
  world.relations = replaceById(kept, fresh)
}

export function applyElzaYanaDetail(world) {
  const yearDays = world.calendar.months.reduce((sum, month) => sum + month.days, 0)
  const Y = (year) => Math.round((year < 0 ? year : year - 1) * yearDays)
  const images = new Map(world.entries.map((entry) => [entry.id, entry.base.image]))
  const entries = []
  const E = (key, kind, name, { from = null, to = null, links = {}, ...fields }) => {
    const entryId = 'lore-' + key
    const portrait = 'portraits/' + key + '.webp'
    const image = images.get(entryId) || (existsSync(new URL('../resources/default-world/' + portrait, import.meta.url)) ? portrait : '')
    entries.push({ id: entryId, kind, from, to, history: [], base: {
      name, image, title: '', summary: '', body: '', tags: [], props: {}, ...fields,
      links: Object.fromEntries(Object.entries(links).map(([relation, target]) => [relation, 'lore-' + target])),
    } })
  }
  for (const spec of SPECS) countryEntries(spec, { E, Y })
  const byId = new Map(entries.map((entry) => [entry.id, entry]))
  for (const spec of SPECS) {
    for (const [key, relations] of Object.entries(spec.kin)) {
      for (const [relation, target] of Object.entries(relations)) byId.get(`lore-${spec.prefix}-${key}`).base.links[relation] = `lore-${spec.prefix}-${target}`
    }
  }
  world.entries = replaceById(world.entries, entries)
  for (const spec of SPECS) applyCountry(world, spec, Y)
  applyRelations(world, Y)
  world.version = Math.max(world.version ?? 1, VERSION)
  return { entries: entries.length, countries: SPECS.length }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const world = JSON.parse(readFileSync(worldFile, 'utf8'))
  const result = applyElzaYanaDetail(world)
  writeFileSync(worldFile, JSON.stringify(world))
  console.log('Эльза и Яна (Алые, Йота, Азами, Западная и Восточная Яна):', result)
}
