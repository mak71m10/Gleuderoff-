// «Древо познаний»: общие и национальные узлы в world.techTree, положение каждой страны в state.base.tech.tree.
// Шаг конвейера после tech-detail, до books. Идемпотентен. Схема — docs/технологии/7-древо.md.
// node scripts/tech-tree-detail.mjs [путь к world.json]
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NODES, NATIONAL, EXCEPTIONS, STATUS_RULES } from './lore/tech-tree.mjs'

const worldFile = new URL('../resources/default-world/world.json', import.meta.url)
export const VERSION = 106

export function applyTechTree(world) {
  const nodes = [...NODES, ...NATIONAL]
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const problems = []
  const names = new Set()
  let states = 0

  for (const s of world.states) {
    const t = s.base.tech
    if (!t) continue
    const name = s.base.name
    names.add(name)
    const tree = {}
    for (const n of NODES) tree[n.id] = { s: STATUS_RULES.status(n, t.levels) }
    for (const n of NATIONAL) if (n.only.includes(name)) tree[n.id] = { s: 'знают' }

    // знают, а нужного не знают вовсе — значит, привозят или нанимают; говорим это прямо
    for (const [id, st] of Object.entries(tree)) {
      if (st.s !== 'знают') continue
      const lack = byId.get(id).needs.map((p) => p.id).filter((p) => ['не знают', 'слышали'].includes(tree[p]?.s))
      if (lack.length) st.how = `Держится на чужом: своего «${lack.map((p) => byId.get(p).name).join('», «')}» тут нет — берут у соседей или зовут пришлых.`
    }

    for (const { id, ...st } of EXCEPTIONS[name] ?? []) {
      if (!byId.has(id)) problems.push(`${name}: нет узла ${id}`)
      else tree[id] = st
    }
    t.tree = tree
    states++
  }

  for (const c of Object.keys(EXCEPTIONS)) if (!names.has(c)) problems.push(`исключения для неизвестной страны «${c}»`)
  for (const n of NATIONAL) for (const c of n.only) if (!names.has(c)) problems.push(`${n.id}: неизвестная страна «${c}»`)
  if (problems.length) throw new Error(`Древо познаний:\n${problems.join('\n')}`)

  world.techTree = { nodes }
  world.version = Math.max(world.version ?? 1, VERSION)
  return { states, common: NODES.length, national: NATIONAL.length, links: nodes.reduce((a, n) => a + n.needs.length, 0) }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2] ? resolve(process.argv[2]) : worldFile
  const world = JSON.parse(readFileSync(file, 'utf8'))
  const r = applyTechTree(world)
  writeFileSync(file, JSON.stringify(world))
  console.log(`Древо познаний v${VERSION}:`, r)
}
