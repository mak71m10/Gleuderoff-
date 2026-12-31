// Что из мира принадлежит каждой стране: закрытый блок игрока. Без картинок и файлов, поэтому работает и внутри приложения мастера.
import { fullLog } from './log.mjs'
import { validId } from '../../src/renderer/src/player/updates.ts'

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
  // правитель одной живой страны всегда свой для неё, даже если в метках записаны две
  const reigns = new Map()
  for (const s of w.states) if (s.base.rulerId && atDate(s, date)) reigns.set(s.base.rulerId, reigns.has(s.base.rulerId) ? null : s.id)
  for (const e of w.entries) {
    // Связь с правителем или союзником сама по себе не даёт права на его тайны.
    const ids = new Set((e.base.tags ?? []).flatMap(tag => byName.get(tag) ?? []))
    const id = e.stateId ?? e.base.stateId ?? reigns.get(e.id) ?? (ids.size === 1 ? [...ids][0] : undefined)
    countries.get(id)?.entries.push(e)
  }
  for (const a of w.armies ?? []) countries.get(a.stateId)?.armies.push(a)
  for (const l of w.legislatures ?? []) countries.get(l.stateId)?.legislatures.push(l)
  for (const t of w.market?.trades ?? []) countries.get(t.stateId)?.trades.push(t)
  // полный журнал с приказами и личными ответами лежит в закрытой базе; ответ герою — не ответ всей стране
  for (const o of fullLog(w)) {
    if (o.hero) continue
    const ids = byName.get(o.state)
    // Заголовок может быть началом приказа. В закрытый блок — только ответ и привязка.
    if (ids?.length === 1 && typeof o.reply === 'string' && o.reply.trim()) {
      const { id, date, state, reply } = o
      countries.get(ids[0]).replies.push({ id, date, state, reply })
    }
  }
  return countries
}
