// Технологии v104: тринадцать линий у всех стран, поправки старых данных, абзац «мастерские и связи»,
// записи-изобретения и мастерские (scripts/lore/tech-entries.mjs). Шаг конвейера перед books. Идемпотентен.
// Система — docs/технологии/. node scripts/tech-detail.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FIX, ROWS } from './lore/tech-2.mjs'
import { ENTRIES } from './lore/tech-entries.mjs'

const worldFile = new URL('../resources/default-world/world.json', import.meta.url)
export const VERSION = 104
const NEW = ['metal', 'mining', 'siege', 'farm', 'alch']

export function applyTechDetail(world) {
  let states = 0
  const missing = []
  for (const s of world.states) {
    const t = s.base.tech
    if (!t) continue
    const row = ROWS[s.base.name]
    if (!row) { missing.push(s.base.name); continue }
    const fix = FIX[s.base.name] ?? {}
    NEW.forEach((k, i) => { t.levels[k] = row[i] })
    Object.assign(t.levels, fix.levels ?? {})
    const first = fix.note ?? t.note.split('\n')[0]
    t.note = `${first}\n${row[5]}`
    if (fix.next) t.next = fix.next
    states++
  }
  if (missing.length) console.log('Нет строки технологий:', missing.join(', '))

  const ids = new Set(world.entries.map((e) => e.id))
  const made = []
  for (const [id, kind, name, f] of ENTRIES) {
    const full = `lore-${id}`
    const links = {}
    for (const [k, v] of Object.entries(f.links ?? {})) if (ids.has(v) || ids.has(`lore-${v}`)) links[k] = ids.has(v) ? v : `lore-${v}`
    world.entries = world.entries.filter((e) => e.id !== full)
    world.entries.push({
      id: full, kind, from: null, to: null, history: [],
      base: { name, title: f.title ?? '', image: '', summary: f.summary, body: f.body, tags: ['технологии', ...(f.tags ?? [])], props: f.props ?? {}, links, ...(f.secret ? { secret: f.secret } : {}) }
    })
    made.push(full)
  }
  world.version = Math.max(world.version ?? 1, VERSION)
  return { states, entries: made.length }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const world = JSON.parse(readFileSync(worldFile, 'utf8'))
  const r = applyTechDetail(world)
  writeFileSync(worldFile, JSON.stringify(world))
  console.log('Технологии v104:', r)
}
