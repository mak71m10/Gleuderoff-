export function decode(buffer, size) {
  const view = new DataView(buffer)
  const ids = new Uint16Array(size)
  let pos = 0
  for (let i = 0; i < view.byteLength; i += 4) {
    const end = pos + view.getUint16(i, true)
    ids.fill(view.getUint16(i + 2, true), pos, end)
    pos = end
  }
  if (pos !== size) throw Error('Неверный размер карты провинций')
  return ids
}

export const active = (item, date) => item && (item.from == null || item.from <= date) && (item.to == null || date < item.to)

export function changes(w, start) {
  const days = new Set([start, w.date])
  const add = d => { if (d != null && d > start && d < w.date) days.add(Math.ceil(d)) }
  for (const item of [...w.states, ...w.relations, ...Object.values(w.capitals)]) {
    add(item.from)
    add(item.to)
    for (const change of item.history || []) add(change.date)
  }
  for (const p of w.provinces) for (const [d] of p[3]) add(d)
  return [...days].sort((a, b) => a - b)
}

export function snapshot(w, date) {
  const states = new Map()
  for (const base of w.states) {
    if (!active(base, date)) continue
    const s = { ...base, land: [], links: new Map() }
    for (const { date: day, patch } of s.history) if (day <= date) Object.assign(s, patch)
    const capital = w.capitals[s.capitalId]
    s.capital = active(capital, date) ? capital.name : ''
    states.set(s.id, s)
  }
  const owners = []
  for (const [id, x, y, history] of w.provinces) {
    let owner
    for (const [day, next] of history) if (day == null || day <= date) owner = states.get(next)
    owners[id] = owner
    owner?.land.push({ x, y })
  }

  for (const s of states.values()) {
    // В ранние эпохи некоторых государств нет на современной схеме подписей.
    const n = s.land.length
    if (n) {
      const x = s.land.reduce((sum, p) => sum + p.x, 0) / n
      const y = s.land.reduce((sum, p) => sum + p.y, 0) / n
      const distance = p => (x - p.x) ** 2 + (y - p.y) ** 2
      s.center = s.land.reduce((a, b) => distance(a) < distance(b) ? a : b)
    }
    const lord = states.get(s.overlordId)
    if (lord) {
      s.links.set(lord, 'Сюзерен')
      lord.links.set(s, 'Вассал')
    }
  }
  for (const r of w.relations) {
    const a = states.get(r.a), b = states.get(r.b)
    if (!a || !b || !active(r, date)) continue
    const kind = r.kind === 'war' ? 'Война' : r.kind === 'alliance' ? 'Союз' : ''
    a.links.set(b, kind || (r.overlord === a.id ? 'Вассал' : 'Сюзерен'))
    b.links.set(a, kind || (r.overlord === b.id ? 'Вассал' : 'Сюзерен'))
  }
  return { states, owners }
}
