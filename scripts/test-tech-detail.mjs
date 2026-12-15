// Тест «Технологии v104»: у всех живых стран 13 линий 0–5, потолки эпохи, записи-изобретения, нет «гильдии Огненного насоса».
import { readFileSync } from 'node:fs'
const W = JSON.parse(readFileSync(new URL('../resources/default-world/world.json', import.meta.url), 'utf8'))
const KEYS = ['powder', 'gear', 'steam', 'print', 'money', 'sea', 'med', 'magic', 'metal', 'mining', 'siege', 'farm', 'alch']
let bad = 0
const fail = (m) => { bad++; console.log('✗', m) }
const withTech = W.states.filter((s) => s.base.tech)
if (withTech.length < 94) fail(`стран с tech ${withTech.length} < 94`)
for (const s of withTech) {
  const t = s.base.tech
  for (const k of KEYS) if (!Number.isInteger(t.levels[k]) || t.levels[k] < 0 || t.levels[k] > 5) fail(`${s.base.name}: ${k}=${t.levels[k]}`)
  if (t.levels.steam > 2) fail(`${s.base.name}: пар ${t.levels.steam} выше потолка`)
  if (t.levels.powder > 4) fail(`${s.base.name}: порох выше потолка`)
  if (t.levels.magic >= 4 && t.levels.powder > 1) fail(`${s.base.name}: сильная магия и порох ${t.levels.powder}`)
  if (!t.note.includes('\n')) fail(`${s.base.name}: нет абзаца мастерских`)
  if (/Огненного насоса|Орочьи племена\./.test(t.note + (t.next ?? ''))) fail(`${s.base.name}: старая заготовка`)
}
const n = W.entries.filter((e) => e.id.startsWith('lore-tech-')).length
if (n < 30) fail(`записей lore-tech-: ${n}`)
if (!W.entries.some((e) => e.base.name === 'Печать Палаты' && e.kind === 'artifact')) fail('нет Печати Палаты')
console.log(bad ? `Провалено: ${bad}` : `OK: ${withTech.length} стран, ${n} записей`)
process.exit(bad ? 1 : 0)
