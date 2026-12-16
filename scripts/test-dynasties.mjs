// Проверка шага dynasties-detail на готовом world.json: правители с родителями, у живого монарха наследник, возрасты и браки, имена, тайны.
// Запуск: node scripts/test-dynasties.mjs
import { readFileSync } from 'node:fs'
import { loadBlocks, validate, report } from './dynasties-detail.mjs'

const world = JSON.parse(readFileSync(new URL('../resources/default-world/world.json', import.meta.url), 'utf8'))
const blocks = await loadBlocks()
const problems = validate(world, blocks)
const dyn = world.entries.filter((e) => e.id.startsWith('lore-dy-'))
if (!dyn.length) problems.push('в world.json нет людей lore-dy-* — пересобери: FROM=dynasties-detail bash scripts/rebuild-world.sh')
for (const p of problems.slice(0, 80)) console.log('✗', p)
for (const r of report(world, blocks)) console.log(`${r.tag.padEnd(36)} домов ${r.houses} людей ${r.people} (+${r.added}) поколений ${r.gens} правителей ${r.rulers}`)
console.log(problems.length ? `ПРОВАЛ: ${problems.length}` : `OK: новых людей ${dyn.length}, блоков ${blocks.length}`)
process.exit(problems.length ? 1 : 0)
