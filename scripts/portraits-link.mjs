// Прописывает base.image записям lore-<id>, у которых есть portraits/<id>.webp, а картинки нет.
//   node scripts/portraits-link.mjs   — после нарезки листов (portraits-grid.mjs)
import fs from 'node:fs'
const F = 'resources/default-world/world.json'
const DIR = 'resources/default-world/portraits/'
const w = JSON.parse(fs.readFileSync(F, 'utf8'))
const have = new Set(fs.readdirSync(DIR).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)))
const set = []
for (const e of w.entries) {
  const id = String(e.id).replace(/^lore-/, '')
  if (!e.base?.image && have.has(id)) { e.base.image = `portraits/${id}.webp`; set.push(id) }
}
if (set.length) fs.writeFileSync(F, JSON.stringify(w, null, 1) + '\n')
console.log(`Прописано портретов: ${set.length}${set.length ? '\n' + set.join(' ') : ''}`)
