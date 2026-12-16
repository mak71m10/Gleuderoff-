// Собирает биографии из ответов на задачу 64 (FreeLLM, OpenRouter, Gemini) в docs/правки-мира/биографии.json.
// Брак отсеивается: латиница, слишком коротко или длинно, чужой id. node scripts/office/bio-collect.mjs
import fs from 'node:fs'
const DIR = 'docs/офис/почта', OUT = 'docs/правки-мира/биографии.json'
const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : []
const got = new Map() // пересобираем с нуля из писем: правила отсева могли поменяться
const bad = { латиница: 0, длина: 0, чужой: 0 }
const FORBIDDEN = /(^|[^а-яё])(тайн|секрет|на самом деле|подмен[её]н|в действительности)/i
let letters = 0
for (const f of fs.readdirSync(DIR).filter((f) => f.endsWith('.md'))) {
  const t = fs.readFileSync(`${DIR}/${f}`, 'utf8')
  if (!/^задача: 64$/m.test(t) || !/^статус: готово$/m.test(t)) continue
  const [ask, ...answers] = t.split(/\n### Ответ (?=\S)/)
  if (!answers.length) continue
  letters++
  const ids = new Set([...ask.matchAll(/^### (\S+)$/gm)].map((m) => m[1]))
  const ans = answers.at(-1).replace(/^[^\n]*\n/, '')
  for (const m of ans.matchAll(/^#{2,4}\s*\**(lore-[\w-]+)\**\s*$\n([\s\S]*?)(?=^#{2,4}\s|$(?![\s\S]))/gm)) {
    const id = m[1]
    // тайны — только в поле secret: предложения с «тайна/секрет/на самом деле» вырезаем (правило мира, test-dynasties)
    const text = m[2].trim().replace(/\n{2,}/g, '\n\n').split(/(?<=[.!?…])\s+/).filter((x) => !FORBIDDEN.test(x)).join(' ')
    if (!ids.has(id)) { bad.чужой++; continue }
    if (/[A-Za-z]{3,}/.test(text)) { bad.латиница++; continue }
    if (text.length < 250 || text.length > 1600) { bad.длина++; continue }
    got.set(id, { id, поле: 'body', стало: text, почему: `биография дома, задача 64 (${f.split('-')[2]?.replace('.md', '') || 'офис'})` })
  }
}
fs.writeFileSync(OUT, JSON.stringify([...got.values()], null, 1) + '\n')
console.log(`писем с ответом: ${letters}; биографий: ${got.size}; отсеяно: ${JSON.stringify(bad)}`)
