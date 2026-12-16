// Сводит ответы задачи 56 (облик городов каждой страны) в docs/города/стили-стран.json.
// Ключ — id государства; поздний ответ по стране заменяет ранний. Запуск: node scripts/city-styles.mjs
import fs from 'fs'
const D = 'docs/офис/почта/'
const w = JSON.parse(fs.readFileSync('resources/default-world/world.json', 'utf8'))
const states = w.states.filter((s) => s.base.government && !s.to)
const find = (n) => {
  const k = n.replace(/\s*\(.*\)\s*$/, '').trim()
  return states.find((s) => s.base.name === k || s.base.fullName === n || s.base.fullName === k)
}
const out = {}, bad = []
for (const f of fs.readdirSync(D).sort()) {
  const t = fs.readFileSync(D + f, 'utf8')
  if (!/\nзадача: 56\b/.test(t) || !/\n### Ответ /.test(t)) continue
  const ans = t.split(/\n### Ответ [^\n]*\n/).pop().replace(/```(json)?/g, '')
  let arr
  try { arr = JSON.parse(ans.slice(ans.indexOf('['), ans.lastIndexOf(']') + 1)) } catch { bad.push(f); continue }
  for (const x of arr) {
    const s = x?.страна && find(x.страна)
    if (!s) { if (x?.страна) bad.push(`${f}: нет страны «${x.страна}»`); continue }
    out[s.id] = { ...x, страна: s.base.name, источник: (t.match(/### Ответ (\S+)/) || [])[1] }
  }
}
fs.writeFileSync('docs/города/стили-стран.json', JSON.stringify(out, null, 1) + '\n')
const miss = states.filter((s) => !out[s.id]).map((s) => s.base.name)
console.log(`Стилей: ${Object.keys(out).length} из ${states.length}` + (miss.length ? `; нет: ${miss.join(', ')}` : ''))
if (bad.length) console.log('Не разобрано:\n  ' + bad.join('\n  '))
