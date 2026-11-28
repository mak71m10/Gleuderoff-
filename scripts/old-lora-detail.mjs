// Доделка восьми старых стран Лоры (28.11.2026): у каждой — своя власть, люди, история, поселения, войско.
// Каждая страна — «пак» scripts/lore/old/<ключ>.mjs. Скрипт можно прогонять повторно и поверх любого мира: записи
// заменяются по id, места и походы — по id, описания поселений помечены и не копятся.
// Запуск: node scripts/old-lora-detail.mjs            — все паки по порядку версий
//         node scripts/old-lora-detail.mjs she vuf    — только названные
// В конвейере — после church-detail.mjs и legislatures.mjs (убирает заменённые парламенты), до books.mjs.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { rndFrom } from './lore/old/lib.mjs'
import { CHURCH_ORDERS } from './lore/oblivium.mjs'

const WORLD = 'resources/default-world/world.json'
const world = JSON.parse(readFileSync(WORLD, 'utf8'))
const YEAR = world.calendar.months.reduce((s, m) => s + m.days, 0)
const Y = (year) => Math.round((year > 0 ? year - 1 : year) * YEAR)
const only = process.argv.slice(2)

const dir = new URL('./lore/old/', import.meta.url)
const packs = []
for (const f of readdirSync(dir).filter((f) => f.endsWith('.mjs') && f !== 'lib.mjs')) {
  const p = (await import(new URL(f, dir))).default
  if (!only.length || only.includes(p.key)) packs.push(p)
}
packs.sort((a, b) => a.version - b.version)
if (!packs.length) throw new Error('нет таких паков')

const BASE_KEYS = ['title', 'summary', 'body', 'tags', 'props', 'links', 'from', 'to']
const lid = (v) => (!v || v.startsWith('lore-') ? v : `lore-${v}`)
const first = (t) => `${t.split(/(?<=[.!?»])\s+(?=[А-ЯЁ«A-Z])/)[0]}`

for (const P of packs) {
  const st = world.states.find((s) => s.base.name === P.state)
  if (!st) throw new Error(`нет страны ${P.state}`)
  const tags = [P.state, ...(P.tags ?? [])]
  let made = 0
  /** создать или заменить запись: id без «lore-», прочие поля f (кроме базовых) кладутся в base как есть */
  const E = (id, kind, name, f = {}) => {
    const old = byId.get(`lore-${id}`)
    const extra = Object.fromEntries(Object.entries(f).filter(([k]) => !BASE_KEYS.includes(k)))
    const entry = {
      id: `lore-${id}`,
      kind,
      base: {
        name,
        title: f.title ?? '',
        image: existsSync(`resources/default-world/portraits/${id}.webp`) ? `portraits/${id}.webp` : old?.base.image ?? '',
        summary: f.summary ?? (f.body ? first(f.body.replace(/^#+ .*\n/, '')) : ''),
        body: f.body ?? '',
        tags: [...new Set([...tags, ...(f.tags ?? [])])],
        props: f.props ?? {},
        links: Object.fromEntries(Object.entries(f.links ?? {}).filter(([, v]) => v).map(([k, v]) => [k, lid(v)])),
        ...extra
      },
      history: old?.history ?? [],
      from: f.from ?? null,
      to: f.to ?? null
    }
    if (old) world.entries[world.entries.indexOf(old)] = entry
    else world.entries.push(entry)
    byId.set(entry.id, entry)
    made++
    return entry
  }

  // ---------- убрать заменённое ----------
  const gone = new Set((P.remove ?? []).map(lid))
  world.entries = world.entries.filter((e) => !gone.has(e.id))
  const byId = new Map(world.entries.map((e) => [e.id, e]))
  const legs = new Set(P.dropLegislatures ?? [])
  world.legislatures = (world.legislatures ?? []).filter((l) => !legs.has(l.id))

  // ---------- дома и люди ----------
  const seat = P.seat
  for (const [id, name, heraldry, motto, arms, title, body] of P.houses ?? [])
    E(id, 'dynasty', name, { title, body: `${body}\n\n**Герб.** ${arms}\n**Девиз.** ${motto}`, props: { motto, arms, seat }, heraldry })
  // [id, имя, пол, рождён, должность, дом, текст, тайна, умер, {доп. поля}]
  for (const [id, name, gender, born, title, house, body, secret, died, more = {}] of P.people ?? [])
    E(id, 'character', name, {
      title,
      body,
      ...(secret ? { secret } : {}),
      from: Y(born),
      to: died ? Y(died) : null,
      props: { race: more.race ?? P.race, gender, occupation: more.occupation ?? title.split(',')[0] },
      links: house ? { dynasty: house } : {},
      tags: more.tags ?? []
    })
  // органы, артефакты, заметки: [id, вид, имя, поля]
  for (const [id, kind, name, f] of P.entries ?? []) E(id, kind, name, f)
  // орган власти с экраном
  if (P.power) {
    const { id, name, field, data, ...f } = P.power
    E(id, 'organization', name, { ...f, props: { type: 'Государственный орган', ...(f.props ?? {}) }, [field]: data })
  }
  // события: [id, год, название, вид, текст, до?]
  for (const [id, year, name, type, text, until] of P.events ?? [])
    E(id, 'event', name, { from: Y(year), to: until ? Y(until) : null, summary: text, body: text, props: { type } })

  // ---------- государство ----------
  Object.assign(st.base, P.base)
  if (P.factions)
    st.factions = P.factions.map(([id, name, influence, ideology, leader, description = '']) => ({ id: `lore-${P.pre}-f-${id}`, name, leader: leader ?? '', ideology, influence, description }))
  if (P.rulers) {
    st.history = (st.history ?? []).filter((h) => !String(h.id).startsWith(`lore-${P.pre}-r`)).concat(
      P.rulers.map(([year, ruler, rulerId, rulerTitle], k) => ({ id: `lore-${P.pre}-r${k}`, date: Y(year), patch: { ruler, rulerId: lid(rulerId), ...(rulerTitle ? { rulerTitle } : {}) } }))
    )
  }

  // ---------- поселения ----------
  const provs = world.provinces.filter((p) => p.owners?.at(-1)?.[1] === st.id)
  const dice = rndFrom(P.version * 1000003 + 17)
  const MARK = '**Порядок.**'
  let described = 0
  for (const p of provs) {
    if (!p.settlement) continue
    const old = p.description ?? ''
    const i = old.indexOf('**Освобождение')
    const tail = i >= 0 ? old.slice(i).replace(/\n*_черновик_\s*$/, '') : ''
    let head = (i >= 0 ? old.slice(0, i) : old).replace(/\n*_черновик_\s*$/, '')
    const m = head.indexOf(MARK)
    if (m >= 0) head = head.slice(0, m)
    const ctx = { ...dice, head: head.trim(), world, provs }
    if (P.describe) head = P.describe(p, ctx) // описание целиком
    const note = P.note?.(p, ctx)
    p.description = [head.trim(), note ? `${MARK} ${note}` : '', tail.trim()].filter(Boolean).join('\n\n')
    described++
  }
  const prov = (name) => {
    const p = provs.find((x) => x.name === name) ?? world.provinces.find((x) => x.name === name)
    if (!p) throw new Error(`${P.state}: нет провинции ${name}`)
    return p
  }

  // ---------- места на карте: [id, название, тип, провинция, с какого года, текст, сдвиг, правитель] ----------
  for (const [id, name, type, at, from, description, off = [14, 10], ruler = ''] of P.places ?? []) {
    const old = world.places.find((x) => x.id === id)
    const p = prov(at)
    const s = p.settlement ?? p
    const entry = {
      id, mapId: 'world', x: Math.round(s.x) + off[0], y: Math.round(s.y) + off[1],
      ...(old?.innerMapId ? { innerMapId: old.innerMapId } : {}),
      base: { name, type, stateId: type === 'capital' ? st.id : '', population: old?.base.population ?? '', ruler, image: old?.base.image ?? '', description },
      history: [], from: from == null ? null : Y(from), to: null
    }
    if (old) world.places[world.places.indexOf(old)] = entry
    else world.places.push(entry)
  }
  // ---------- походы: [id, название, цвет, [[провинция, год], …]] ----------
  for (const [id, name, color, route] of P.armies ?? []) {
    world.armies = (world.armies ?? []).filter((a) => a.id !== id)
    world.armies.push({ id, name, mapId: 'world', stateId: st.id, color, waypoints: route.map(([n, year]) => { const p = prov(n); const s = p.settlement ?? p; return { x: Math.round(s.x), y: Math.round(s.y), date: Y(year) } }) })
  }

  // ---------- войско и флот ВПИ ----------
  const mil = st.base.military
  if (mil && P.military) {
    const { law, graft, commanders = {}, rename = {}, navy = {}, templates = {} } = P.military
    if (law) Object.assign(mil.law, law)
    if (graft) Object.assign((mil.graft ??= {}), graft)
    // свои рода войск: [новое имя, пометка]
    for (const t of mil.templates ?? []) if (templates[t.name]) [t.name, t.note] = templates[t.name]
    // новые имена соединений, затем их командиры
    for (const f of mil.formations ?? []) if (rename[f.name]) f.name = rename[f.name]
    for (const f of mil.formations ?? []) if (commanders[f.name]) f.cmd = { ...f.cmd, name: commanders[f.name][0], trait: commanders[f.name][1] }
    for (const x of [...(mil.navy?.fleets ?? []), ...(mil.navy?.squadrons ?? [])]) {
      const n = navy[x.name]
      if (n) { x.cmd = { ...x.cmd, name: n[0], trait: n[1] }; if (n[2]) x.note = n[2] }
    }
  }

  world.version = Math.max(world.version ?? 1, P.version)
  console.log(`${P.state}: записей ${made}, поселений ${described}, мест ${(P.places ?? []).length}`)
}

// записка «Ордена церковных земель» повторяет новые порядки власти архиепархий
const orders = world.entries.find((e) => e.id === 'lore-obl-orders')
if (orders) orders.base.body = ['## Ордена церковных земель', CHURCH_ORDERS.map(([land, order, god, strict, how]) => `**${land}** — ${order} (${god}), ${strict}. ${how}`).join('\n\n')].join('\n')

// файл может быть занят dev-сервером или антивирусом — пробуем несколько раз
for (let t = 0; ; t++) {
  try { writeFileSync(WORLD, JSON.stringify(world)); break } catch (e) { if (t > 20) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000) }
}
