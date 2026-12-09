// Орочьи кланы Эльзы, первая пятёрка: Хай-рок, Рогтер-зок, Крел-уру, Дрофтарруг, Рифлердер.
// Лор, поселения, места, гарнизоны, походы и экран власти каждого клана. Шаг конвейера после hetmanate-detail, перед books.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { events, houses, people } from './lore/volna-common.mjs'
import { fillSettlements } from './lore/oa-common.mjs'
import hairok from './lore/oa-hairok.mjs'
import rogterzok from './lore/oa-rogterzok.mjs'
import kreluru from './lore/oa-kreluru.mjs'
import drofarrug from './lore/oa-drofarrug.mjs'
import riflerder from './lore/oa-riflerder.mjs'

const worldFile = new URL('../resources/default-world/world.json', import.meta.url)
export const SPECS = [hairok, rogterzok, kreluru, drofarrug, riflerder]
/** версия мира после этого шага (миграция v96; v97 занята другой сессией) */
export const VERSION = 96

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
  for (const [pid, newName] of spec.renames ?? []) {
    const province = world.provinces.find((p) => p.id === pid && p.owners?.at(-1)?.[1] === stateId)
    if (!province) throw new Error(`${name}: нет провинции ${pid}`)
    province.name = newName
    if (spec.culture) province.culture = spec.culture
    const map = province.cityMapId && world.maps.find((m) => m.id === province.cityMapId)
    if (map) map.name = `${newName} — план города`
  }
  const owned = fillSettlements(world, spec)
  const byId = new Map(owned.map((province) => [province.id, province]))
  const need = (pid) => {
    const province = byId.get(Number(pid))
    if (!province?.settlement) throw new Error(`${name}: нет поселения ${pid}`)
    return province
  }
  for (const [pid, text] of Object.entries(spec.settlements)) need(pid).description = text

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
    id: id('side-' + key), name: title, leader: spec.persons.find((p) => p[0] === leader)[1], ideology, influence, description,
  }))

  for (const unit of state.base.military?.formations ?? []) {
    const post = spec.formations[Number(unit.id.slice(1)) - 1]
    if (!post) continue
    const [title, base, commander] = post
    need(base)
    Object.assign(unit, { name: title, base, cmd: { ...unit.cmd, name: spec.persons.find((p) => p[0] === commander)[1], entryId: id(commander) } })
  }

  const oldPlaces = new Map((world.places ?? []).map((place) => [place.id, place]))
  const siteIds = new Set(spec.sites.map(([key]) => id(key)))
  world.places = (world.places ?? []).filter((place) => !place.id.startsWith(`lore-${prefix}-`) || siteIds.has(place.id))
  world.places = replaceById(world.places, spec.sites.map(([key, title, type, pid, year, dx, dy, description]) => {
    const province = need(pid)
    const innerMapId = oldPlaces.get(id(key))?.innerMapId ?? province.cityMapId
    return {
      id: id(key), mapId: 'world', x: province.settlement.x + dx, y: province.settlement.y + dy, from: Y(year), to: null, history: [],
      ...(innerMapId ? { innerMapId } : {}),
      base: { name: title, type, description, stateId, population: key === 'capital' ? String(capital.pop) : '', ruler: '', image: '' },
    }
  }))
  const marchIds = new Set(spec.marches.map(([key]) => `lore-army-${prefix}-${key}`))
  world.armies = (world.armies ?? []).filter((army) => !army.id.startsWith(`lore-army-${prefix}-`) || marchIds.has(army.id))
  world.armies = replaceById(world.armies, spec.marches.map(([key, title, stops, year]) => ({
    id: `lore-army-${prefix}-${key}`, name: title, stateId, mapId: 'world', color: state.base.color,
    waypoints: stops.map((pid, index) => {
      const { x, y } = need(pid).settlement
      return { x, y, date: Y(year) + 2 * index }
    }),
  })))
}

export function applyOrcsADetail(world) {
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
  for (const spec of SPECS) {
    for (const [key] of spec.persons) {
      const entry = byId.get(`lore-${spec.prefix}-${key}`)
      const religion = spec.personReligion?.[key] ?? (spec.religion === undefined ? 'lore-uktulalan' : spec.religion)
      if (religion) entry.base.links.religion = religion
      if (entry.base.props.race === 'Орк') entry.base.links.people = 'lore-orcs'
      else if (spec.peopleLink) entry.base.links.people = spec.peopleLink
    }
  }
  // записи прежней редакции клана (до правок канона) уходят: остаются только ключи из спецификации
  const fresh = new Set(entries.map((entry) => entry.id))
  const prefixes = SPECS.map((spec) => `lore-${spec.prefix}-`)
  world.entries = world.entries.filter((entry) => fresh.has(entry.id) || !prefixes.some((p) => entry.id.startsWith(p)))
  world.entries = replaceById(world.entries, entries)
  for (const spec of SPECS) applyCountry(world, spec, Y)
  world.version = Math.max(world.version ?? 1, VERSION)
  return { entries: entries.length, countries: SPECS.length }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const world = JSON.parse(readFileSync(worldFile, 'utf8'))
  const result = applyOrcsADetail(world)
  writeFileSync(worldFile, JSON.stringify(world))
  console.log('Орочьи кланы (первая пятёрка):', result)
}
