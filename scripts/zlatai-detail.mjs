// Златаи: народ, боги, общая история и четыре государства (Княжество, Союз Полисов, Дэодэсия, Орден Порядка).
// Шаг конвейера после noronado-detail, перед books. Остальные три златайских государства — отдельным шагом.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zlataiCommon } from './lore/zlatai.mjs'
import { events, houses, people } from './lore/volna-common.mjs'
import knyazhestvo from './lore/zl-knyazhestvo.mjs'
import polisy from './lore/zl-polisy.mjs'
import deodesia from './lore/zl-deodesia.mjs'
import orden from './lore/zl-orden.mjs'

const worldFile = new URL('../resources/default-world/world.json', import.meta.url)
export const SPECS = [knyazhestvo, polisy, deodesia, orden]
/** мир после этого шага: v88 Княжество, v89 Союз, v90 Дэодэсия, v91 Орден */
export const VERSION = 91

const replaceById = (old, next) => {
  const ids = new Set(next.map((row) => row.id))
  return [...(old ?? []).filter((row) => !ids.has(row.id)), ...next]
}

const link = (prefix, key) => {
  const [p, k] = key.includes(':') ? key.split(':') : [prefix, key]
  return `lore-${p}-${k}`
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

  const units = state.base.military?.formations ?? []
  for (const unit of units) {
    const post = spec.formations[Number(unit.id.slice(1)) - 1]
    if (!post) continue
    const [title, base, commander] = post
    need(base)
    Object.assign(unit, { name: title, base, cmd: { ...unit.cmd, name: spec.persons.find((p) => p[0] === commander)[1], entryId: id(commander) } })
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

export function applyZlataiDetail(world) {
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
  zlataiCommon({ E, Y })
  for (const spec of SPECS) countryEntries(spec, { E, Y })
  const byId = new Map(entries.map((entry) => [entry.id, entry]))
  for (const spec of SPECS) {
    for (const [key, relations] of Object.entries(spec.kin)) {
      for (const [relation, target] of Object.entries(relations)) byId.get(link(spec.prefix, key)).base.links[relation] = link(spec.prefix, target)
    }
  }
  world.entries = replaceById(world.entries, entries)
  for (const spec of SPECS) applyCountry(world, spec, Y)
  world.version = Math.max(world.version ?? 1, VERSION)
  return { entries: entries.length, countries: SPECS.length }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const world = JSON.parse(readFileSync(worldFile, 'utf8'))
  const result = applyZlataiDetail(world)
  writeFileSync(worldFile, JSON.stringify(world))
  console.log('Златаи:', result)
}
