import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { validId } from '../../src/renderer/src/player/updates.ts'

// Публичный формат собираем только по белому списку, включая вложенные поля и историю.
const pick = (obj, ...keys) => Object.fromEntries(keys.filter(k => obj?.[k] != null &&
  ['string', 'number', 'boolean'].includes(typeof obj[k])).map(k => [k, obj[k]]))
const dates = o => pick(o, 'from', 'to')
const brief = text => typeof text === 'string' ? text.split(/[:;,(.\n\r]| [—–] /u)[0].trim().slice(0, 60) : ''
const government = text => brief(text).split(/ (?:с|под|и|при) /u)[0].trim()
const publicKinds = new Set(['war', 'alliance', 'vassal'])

async function asset(dir, path) {
  if (!/^(portraits|maps)\/[\w./-]+\.(webp|png|jpe?g)$/i.test(path) || path.includes('..')) {
    throw Error('Недопустимый путь к изображению мира')
  }
  return readFile(join(dir, path))
}

export async function project(w, dir) {
  const people = new Map(w.entries.filter(e => e.kind === 'character').map(e => [e.id, e.base]))
  const portraitIds = new Set(), capitalIds = new Set()
  function fields(b) {
    const out = pick(b, 'name', 'color', 'capitalId', 'rulerId', 'rulerTitle', 'religionId', 'overlordId')
    if (out.capitalId) capitalIds.add(out.capitalId)
    if (out.rulerId) portraitIds.add(out.rulerId)
    if ('ruler' in b || 'rulerId' in b) {
      out.ruler = people.get(out.rulerId)?.name || brief(b.ruler)
      if (!out.rulerId) out.rulerId = ''
    }
    if ('government' in b) out.government = government(b.government)
    if ('religion' in b) out.religion = brief(b.religion)
    if (b.heraldry) out.heraldry = {
      ...pick(b.heraldry, 'layout', 'emblem', 'emblemColor'),
      colors: b.heraldry.colors.filter(c => typeof c === 'string')
    }
    return out
  }
  const states = w.states.map(s => {
    if (!validId(s.id)) throw Error('Недопустимый идентификатор страны')
    const history = (s.history ?? []).map(c => ({ date: c.date, patch: fields(c.patch) }))
      .filter(c => Object.keys(c.patch).length).sort((a, b) => a.date - b.date)
    return { id: s.id, ...dates(s), ...fields(s.base), label: pick(s.label, 'x', 'y', 'angle', 'size'), history }
  })
  const portraits = {}
  for (const id of portraitIds) {
    const path = people.get(id)?.image
    if (!path) continue
    const small = await sharp(await asset(dir, path)).rotate()
      .resize(150, 150, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 74 }).toBuffer()
    portraits[id] = 'data:image/webp;base64,' + small.toString('base64')
  }
  const maps = []
  for (const map of w.maps.filter(m => m.kind === 'world')) {
    const info = pick(map, 'id', 'width', 'height')
    // Цвет пикселя кодирует номер провинции. Нельзя менять размер или сжимать с потерями.
    if (map.provinceMap) {
      const png = await asset(dir, map.provinceMap)
      if (png.readUInt32BE() !== 0x89504e47) throw Error('Для границ нужен PNG')
      info.provinceMap = 'data:image/png;base64,' + png.toString('base64')
    }
    maps.push(info)
  }
  const cal = w.calendar
  // vpiLog.public может содержать суммы сделок и потери. На таймлайне только события.
  const events = [
    ...(w.events ?? []).map(e => pick(e, 'id', 'date', 'title', 'importance')),
    ...w.entries.filter(e => e.kind === 'event' && e.from != null)
      .map(e => ({ id: e.id, date: e.from, title: e.base.name }))
  // В старой хронике дробные годы дают погрешность порядка 1e-11 дня.
  ].map(e => ({ ...e, date: Math.round(e.date) })).sort((a, b) => a.date - b.date)
  return {
    format: 1, name: w.name, date: w.vpi?.date ?? cal.present,
    calendar: {
      ...pick(cal, 'name', 'present', 'rangeFrom', 'rangeTo', 'eraAfterShort', 'eraBeforeShort'),
      months: cal.months.map(m => pick(m, 'name', 'days')),
      eras: (cal.eras ?? []).map(e => pick(e, 'from', 'name'))
    },
    maps, states, portraits, events,
    capitals: Object.fromEntries(w.places.filter(p => capitalIds.has(p.id)).map(p =>
      [p.id, { ...pick(p, 'mapId', 'x', 'y'), name: p.base.name, ...dates(p) }])),
    provinces: (w.provinces ?? []).map(p => ({
      ...pick(p, 'id', 'name', 'x', 'y', 'state'),
      owners: (p.owners ?? []).map(([date, id]) => [date, id])
    })),
    regions: (w.regions ?? []).map(r => ({
      ...pick(r, 'id', 'mapId'), ...dates(r), rings: r.rings.map(ring => ring.map(([x, y]) => [x, y])),
      owners: r.owners.map(o => ({ date: o.date, stateId: o.stateId }))
    })),
    relations: (w.relations ?? []).filter(r => publicKinds.has(r.kind))
      .map(r => pick(r, 'id', 'a', 'b', 'kind', 'from', 'to', 'overlord'))
  }
}

function atDate(item, date) {
  return (item.from == null || item.from <= date) && (item.to == null || item.to > date)
}

function owner(p, date) {
  if (!p.owners?.length) return p.state
  let id = null
  for (const [d, next] of p.owners) if (d == null || d <= date) id = next
  return id
}

export function countryData(w) {
  const date = w.vpi?.date ?? w.calendar.present
  const countries = new Map()
  const byName = new Map()
  for (const state of w.states) {
    if (countries.has(state.id) || !validId(state.id)) throw Error('Проверьте id стран')
    countries.set(state.id, {
      state, provinces: [], adminRegions: [], places: [], entries: [],
      armies: [], legislatures: [], replies: [], trades: [],
      direct: (w.market?.direct ?? []).filter(c => c.a === state.id || c.b === state.id),
      bans: (w.market?.bans ?? []).filter(c => c.a === state.id || c.b === state.id)
    })
    const ids = byName.get(state.base.name) ?? []
    ids.push(state.id)
    byName.set(state.base.name, ids)
  }
  const areaOwners = new Map()
  for (const p of w.provinces ?? []) {
    const id = owner(p, date)
    countries.get(id)?.provinces.push(p)
    if (p.areaId) areaOwners.set(p.areaId, areaOwners.has(p.areaId) && areaOwners.get(p.areaId) !== id ? null : id)
  }
  // Не отдаём общие остатки зерна и население спорной области обеим сторонам.
  for (const a of w.adminRegions ?? []) countries.get(areaOwners.get(a.id))?.adminRegions.push(a)
  for (const p of w.places) {
    if (!atDate(p, date)) continue
    let id = p.base.stateId
    for (const c of [...(p.history ?? [])].sort((a, b) => a.date - b.date)) {
      if (c.date <= date && 'stateId' in c.patch) id = c.patch.stateId
    }
    countries.get(id)?.places.push(p)
  }
  for (const e of w.entries) {
    // Связь с правителем или союзником сама по себе не даёт права на его тайны.
    const ids = new Set((e.base.tags ?? []).flatMap(tag => byName.get(tag) ?? []))
    const id = e.stateId ?? e.base.stateId ?? (ids.size === 1 ? [...ids][0] : undefined)
    countries.get(id)?.entries.push(e)
  }
  for (const a of w.armies ?? []) countries.get(a.stateId)?.armies.push(a)
  for (const l of w.legislatures ?? []) countries.get(l.stateId)?.legislatures.push(l)
  for (const t of w.market?.trades ?? []) countries.get(t.stateId)?.trades.push(t)
  for (const o of w.vpiLog ?? []) {
    const ids = byName.get(o.state)
    // Заголовок может быть началом приказа. В закрытый блок — только ответ и привязка.
    if (ids?.length === 1 && typeof o.reply === 'string' && o.reply.trim()) {
      const { id, date, state, reply } = o
      countries.get(ids[0]).replies.push({ id, date, state, reply })
    }
  }
  return countries
}
