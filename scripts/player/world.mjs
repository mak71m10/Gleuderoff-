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

export { countryData } from './countries.mjs'
