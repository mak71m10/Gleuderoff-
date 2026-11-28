// Общие помощники карты волны А: описания поселений, места, походы. Каждый *-detail.mjs волны читает и пишет world.json.
import { readFileSync, writeFileSync } from 'fs'

const WORLD = 'resources/default-world/world.json'
const hash = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)

export function openCountry(stateName, pre) {
  const world = JSON.parse(readFileSync(WORLD, 'utf8'))
  const YEAR = world.calendar.months.reduce((s, m) => s + m.days, 0)
  const D = (y) => Math.round((y - 1) * YEAR)
  const st = world.states.find((s) => s.base.name === stateName)
  if (!st) throw new Error(`нет страны ${stateName}`)
  const provs = world.provinces.filter((p) => p.owners?.at(-1)?.[1] === st.id)
  const ad = new Map(world.adminRegions.map((a) => [a.id, a]))
  const byName = (nm) => { const p = provs.find((x) => x.name === nm); if (!p) throw new Error(`${stateName}: нет провинции ${nm}`); return p }
  const sx = (p) => p.settlement ?? { x: p.px[0], y: p.px[1] }
  const land = (p) => { const a = ad.get(p.areaId); return `${ad.get(a?.parentId)?.name ?? ''}, ${a?.name ?? ''}` }
  world.places = world.places.filter((p) => !p.id.startsWith(`lore-${pre}-`))
  world.armies = (world.armies ?? []).filter((a) => !a.id.startsWith(`lore-army-${pre}-`))
  const place = (id, name, type, at, from, description, { off = [14, 10], ruler = '', capital = false } = {}) => {
    const s = sx(at)
    world.places.push({ id: `lore-${pre}-${id}`, mapId: 'world', x: Math.round(s.x) + off[0], y: Math.round(s.y) + off[1], base: { name, type, stateId: capital ? st.id : '', population: '', ruler, image: '', description }, history: [], from: from == null ? null : D(from), to: null })
  }
  /** special: {имя провинции: текст}; notes: бытовые сцены по одной на поселение; people(p) → «кто живёт» */
  const describe = (special, notes, people) => {
    let k = 0
    const list = provs.filter((p) => p.settlement).sort((a, b) => hash(a.id) - hash(b.id))
    for (const p of list) {
      const body = special[p.name] ?? `${notes.kinds[p.settlement.type] ?? notes.kinds.village}`.replace('{name}', p.name) + ' ' + notes.scenes[k++ % notes.scenes.length]
      p.description = `${body} ${land(p)}; ${people(p)}.`
    }
    for (const name of Object.keys(special)) byName(name)
  }
  const army = (id, name, color, points) => {
    world.armies.push({ id: `lore-army-${pre}-${id}`, name, mapId: 'world', stateId: st.id, color, waypoints: points.map(([nm, y]) => { const s = sx(typeof nm === 'string' ? byName(nm) : nm); return { x: Math.round(s.x), y: Math.round(s.y), date: D(y) } }) })
  }
  const save = () => {
    writeFileSync(WORLD, JSON.stringify(world))
    console.log(`${stateName}: поселений ${provs.filter((p) => p.settlement).length}, мест ${world.places.filter((p) => p.id.startsWith(`lore-${pre}-`)).length}, походов ${world.armies.filter((a) => a.id.startsWith(`lore-army-${pre}-`)).length}`)
  }
  return { world, st, provs, byName, sx, place, describe, army, save }
}
