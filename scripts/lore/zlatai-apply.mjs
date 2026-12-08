// Общая раскладка трёх златайских государств (Содружество, Лангинат, Гетманщина) по миру.
// Народ lore-zlatai, боги lore-god-leto/holo/mira и общие события lore-zl-* делает первая сессия — здесь на них только ссылки.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { houses, events, people } from './volna-common.mjs'

const replaceById = (old, next) => {
  const ids = new Set(next.map((row) => row.id))
  return [...(old ?? []).filter((row) => !ids.has(row.id)), ...next]
}

export function applyZlatai(world, spec) {
  const { NAME, STATE_ID, P } = spec
  const id = (key) => `lore-${P}-${key}`
  const state = world.states.find((item) => item.id === STATE_ID)
  if (!state) throw new Error(NAME + ': нет страны в базе')
  const owned = world.provinces.filter((province) => province.owners?.at(-1)?.[1] === STATE_ID)
  const byId = new Map(owned.map((province) => [province.id, province]))
  for (const province of Object.keys(spec.settlements)) {
    if (!byId.get(Number(province))?.settlement) throw new Error(NAME + ': нет поселения ' + province)
  }
  const yearDays = world.calendar.months.reduce((sum, month) => sum + month.days, 0)
  const Y = (year) => Math.round((year - 1) * yearDays)

  // новые названия городов и куреней
  for (const [province, [name, type]] of Object.entries(spec.renames)) {
    const row = byId.get(Number(province))
    const map = world.maps.find((m) => m.id === row.cityMapId)
    if (map && map.name.startsWith(row.name)) map.name = map.name.replace(row.name, name)
    row.name = name
    if (type) row.settlement.type = type
  }
  for (const [areaId, name] of Object.entries(spec.areas)) {
    const area = world.adminRegions.find((a) => a.id === areaId)
    if (area) area.name = name
  }
  for (const [placeId, name] of Object.entries(spec.placeNames ?? {})) {
    const place = world.places.find((p) => p.id === placeId)
    if (place) place.base.name = name
  }

  const images = new Map(world.entries.map((entry) => [entry.id, entry.base.image]))
  const entries = []
  const E = (key, kind, name, { from = null, to = null, links = {}, ...fields }) => {
    const entryId = 'lore-' + key
    const portrait = 'portraits/' + key + '.webp'
    const image = images.get(entryId) || (existsSync(new URL('../../resources/default-world/' + portrait, import.meta.url)) ? portrait : '')
    entries.push({ id: entryId, kind, from, to, history: [], base: {
      name, image, title: '', summary: '', body: '', tags: [], props: {}, ...fields,
      links: Object.fromEntries(Object.entries(links).map(([relation, target]) => [relation, 'lore-' + target])),
    } })
  }
  people({ E, Y }, NAME, P, spec.PERSONS)
  houses({ E }, NAME, P, spec.HOUSES, 'Златаи')
  events({ E, Y }, NAME, P, spec.HISTORY)
  E(`${P}-${spec.organ.key}`, 'organization', spec.organ.name, {
    from: Y(spec.organ.since), tags: [NAME], props: { type: 'Государственный орган', seat: spec.organ.seat },
    summary: spec.organ.summary, body: spec.RULES.join('\n\n'), secret: spec.organ.secret,
    [spec.organ.field]: spec.organ.data(Y, id),
  })
  for (const [key, name, summary, secret] of spec.ORGS) {
    E(`${P}-${key}`, 'organization', name, { tags: [NAME], summary, ...(secret ? { secret } : {}) })
  }
  for (const [key, name, summary, secret] of spec.ARTIFACTS) {
    E(`${P}-${key}`, 'artifact', name, { tags: [NAME], summary, secret })
  }
  E(`${P}-chronicle`, 'note', spec.chronicle.name, {
    tags: [NAME], title: spec.chronicle.title, summary: spec.chronicle.summary,
    body: spec.HISTORY.map(([year, title, note]) => `## ${year} · ${title}\n${note}`).join('\n\n'),
  })
  // родство и народ
  for (const entry of entries) {
    if (entry.kind !== 'character') continue
    const key = entry.id.slice(`lore-${P}-`.length)
    for (const [relation, person] of Object.entries(spec.KIN[key] ?? {})) entry.base.links[relation] = id(person)
    entry.base.links.religion = 'lore-house-light'
    if (entry.base.props.race === 'Златай') entry.base.links.people = 'lore-zlatai'
  }
  world.entries = replaceById(world.entries, entries)

  const nameOf = (key) => spec.PERSONS.find(([k]) => k === key)?.[1] ?? ''
  const keeper = (key, name, title) => ({ rulerId: key ? id(key) : '', ruler: name || nameOf(key), rulerTitle: title })
  const current = spec.REIGNS.at(-1)
  Object.assign(state.base, {
    capitalId: id('capital'), religionId: 'lore-house-light', laws: spec.RULES.join('\n\n'),
    population: owned.reduce((sum, province) => sum + (province.pop ?? 0), 0).toLocaleString('ru-RU'),
    ...keeper(current[1], current[2], current[3]),
    ...spec.base,
  })
  state.history = replaceById(state.history, spec.REIGNS.map(([year, key, name, title], index) => ({
    id: id('reign-' + index), date: Y(year), patch: { ...keeper(key, name, title), government: spec.base.government },
  })))
  state.factions = spec.FACTIONS.map(([key, name, leader, ideology, influence, description]) => (
    { id: id('side-' + key), name, leader: nameOf(leader), ideology, influence, description }
  ))

  const post = (unit, [name, base, commander]) => {
    Object.assign(unit, { name, base, cmd: { ...unit.cmd, name: nameOf(commander), entryId: id(commander) } })
  }
  for (const unit of state.base.military?.formations ?? []) {
    const row = spec.formations[Number(unit.id.slice(1)) - 1]
    if (row) post(unit, row)
  }
  const navy = state.base.military?.navy
  for (const unit of [...(navy?.fleets ?? []), ...(navy?.squadrons ?? [])]) {
    if (spec.navy[unit.id]) post(unit, spec.navy[unit.id])
  }
  for (const [province, description] of Object.entries(spec.settlements)) byId.get(Number(province)).description = description

  const oldPlaces = new Map((world.places ?? []).map((place) => [place.id, place]))
  const places = spec.sites.map(([key, name, type, province, year, dx, dy, description]) => {
    const p = byId.get(province)
    const innerMapId = oldPlaces.get(id(key))?.innerMapId ?? p.cityMapId
    return {
      id: id(key), mapId: 'world', x: p.settlement.x + dx, y: p.settlement.y + dy, from: Y(year), to: null, history: [],
      ...(innerMapId ? { innerMapId } : {}),
      base: { name, type, description, stateId: STATE_ID, population: key === 'capital' ? String(p.pop) : '', ruler: '', image: '' },
    }
  })
  world.places = replaceById(world.places, places)
  const marches = spec.marches.map(([key, name, stops, year]) => ({
    id: `lore-army-${P}-${key}`, name, stateId: STATE_ID, mapId: 'world', color: state.base.color,
    waypoints: stops.map((province, index) => {
      const { x, y } = byId.get(province).settlement
      return { x, y, date: Y(year) + 2 * index }
    }),
  }))
  world.armies = replaceById(world.armies, marches)
  world.version = Math.max(world.version ?? 1, spec.version)
  return { entries: entries.length, settlements: Object.keys(spec.settlements).length, places: places.length, marches: marches.length }
}

/** запуск шага конвейера: node scripts/<страна>-detail.mjs */
export function runZlatai(spec) {
  const worldFile = new URL('../../resources/default-world/world.json', import.meta.url)
  const world = JSON.parse(readFileSync(worldFile, 'utf8'))
  const result = applyZlatai(world, spec)
  writeFileSync(worldFile, JSON.stringify(world))
  console.log(spec.NAME + ':', result)
}
