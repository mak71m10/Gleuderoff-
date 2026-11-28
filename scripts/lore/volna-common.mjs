// Общие помощники лора волны А (О'Ндар Хаэль, Великая Восточная Башня, Пираты, Церковь Тьмы, Пустошь Наллы).
export const M = { gender: 'Мужской' }
export const F = { gender: 'Женский' }
export const H = (layout, colors, emblem, emblemColor) => ({ layout, colors, emblem, emblemColor })
const first = (t) => t.split(/(?<=[.!?])\s/)[0]

// [id, имя, пол, родился, умер|null, раса, титул, текст, тайна|null, где живёт, дом|null]
export function people({ E, Y }, tag, pre, list) {
  for (const [id, name, g, born, died, race, title, text, secret, residence, house] of list) {
    E(`${pre}-${id}`, 'character', name, {
      title, summary: first(text), from: Y(born), ...(died ? { to: Y(died) } : {}),
      props: { race, ...g, occupation: title, ...(residence ? { residence } : {}) },
      links: house ? { dynasty: `${pre}-${house}` } : {},
      body: text, ...(secret ? { secret } : {}), tags: [tag],
    })
  }
}
// [ключ, имя, герб, место, текст, титул]
export function houses({ E }, tag, pre, list, race) {
  for (const [key, name, heraldry, seat, text, title] of list) {
    E(`${pre}-${key}`, 'dynasty', name, { title: title ?? 'Дом', summary: first(text), heraldry, props: { race, seat }, body: `## ${name}\n${text}`, tags: [tag, 'кланы'] })
  }
}
// [год, название, текст, тип]
export function events({ E, Y }, tag, pre, list) {
  for (const [y, title, note, type] of list) {
    E(`${pre}-ev-${String(y).replace('.', '-')}`, 'event', title, { from: Y(y), to: null, summary: note, props: { type }, tags: [tag] })
  }
}
export const organizer = (E, tag) => (id, name, f) => E(id, 'organization', name, { ...f, tags: [tag, ...(f.tags ?? [])] })

/** Поля страны, история правителей (rulers: [{from, name, id, title}]) и фракции ([key, имя, вождь, цель, влияние]) */
export function setState({ world, Y }, stateName, pre, base, rulers, factions) {
  const st = world.states.find((s) => s.base.name === stateName)
  if (!st) return null
  Object.assign(st.base, base)
  st.history = (st.history ?? []).filter((h) => !String(h.id).startsWith(`lore-${pre}-r`)).concat(
    rulers.map((r, k) => ({ id: `lore-${pre}-r${k}`, date: Y(r.from), patch: { rulerId: r.id ? `lore-${r.id}` : '', ruler: r.name, rulerTitle: r.title } })))
  st.factions = factions.map(([k, name, leader, ideology, influence]) => ({ id: `lore-${pre}-f-${k}`, name, leader, ideology, influence, description: '' }))
  return st
}
