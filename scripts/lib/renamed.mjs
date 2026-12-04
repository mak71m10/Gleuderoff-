// Поздние *-detail переименовывают провинции ({ id: 1990, old: 'Кельбург', name: 'Мориока' }).
// Ранние шаги конвейера ищут их по старым именам — без этой карты повторный прогон падает.
import { readdirSync, readFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..')
export const RENAMED = new Map()
for (const f of readdirSync(DIR).filter((n) => n.endsWith('-detail.mjs'))) {
  for (const m of readFileSync(join(DIR, f), 'utf8').matchAll(/id:\s*(\d+),\s*old:\s*'([^']+)'/g)) RENAMED.set(m[2], Number(m[1]))
}
// добавить в карту «имя → провинция» старые имена переименованных провинций
export function withOldNames(byName, provinces) {
  const byId = new Map(provinces.map((p) => [p.id, p]))
  for (const [old, id] of RENAMED) if (!byName.has(old) && byId.has(id)) byName.set(old, byId.get(id))
  return byName
}
