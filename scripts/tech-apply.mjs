// Собирает docs/технологии/4-страны.md из world.json (после scripts/tech-detail.mjs): таблица 94 стран × 13 линий и портрет каждой.
// Данные стран — scripts/lore/tech.mjs + tech-2.mjs, линии и уровни — src/renderer/src/tech.ts. node scripts/tech-apply.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { TECH_LINES, POWDER_ATTITUDES } from '../src/renderer/src/tech.ts'

const W = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const ar = new Map(W.adminRegions.map((a) => [a.id, a]))
const top = (id) => { let a = ar.get(id); while (a?.parentId && ar.get(a.parentId)) a = ar.get(a.parentId); return a?.name }
const cont = new Map(), count = new Map()
for (const p of W.provinces) {
  const o = p.owners?.at(-1)?.[1]
  if (!o) continue
  const m = cont.get(o) ?? {}
  const c = top(p.areaId); m[c] = (m[c] ?? 0) + 1; cont.set(o, m); count.set(o, (count.get(o) ?? 0) + 1)
}
const ORDER = ['Лора', 'Святой архипелаг', 'Восходные острова', 'Закатные острова', 'Лиза', 'Эльза', 'Земли Тьмы']
const by = new Map(ORDER.map((c) => [c, []]))
for (const s of W.states) {
  if (!s.base.tech || !cont.has(s.id)) continue
  const c = Object.entries(cont.get(s.id)).sort((a, b) => b[1] - a[1])[0][0]
  if (!by.has(c)) by.set(c, [])
  by.get(c).push(s)
}
const dots = (n) => '●'.repeat(n) + '○'.repeat(5 - n)
const out = ['# 4. Страны: уровни технологий на 1010 г.', '', '> Собирается `node scripts/tech-apply.mjs` из мира. Править — `scripts/lore/tech.mjs`, `scripts/lore/tech-2.mjs`. Шкалы уровней — `src/renderer/src/tech.ts`.', '',
  'Уровни по тринадцати линиям: **Пор**ох, **Шес**терня, **Пар**, **Печ**ать, **Ден**ьги, **Мор**е, **Лек**ари, **Маг**ия, **Мет**аллургия, **Гор**ное дело, **Оса**да, **Зем**леделие, **Алх**имия.', '']
const SH = ['Пор', 'Шес', 'Пар', 'Печ', 'Ден', 'Мор', 'Лек', 'Маг', 'Мет', 'Гор', 'Оса', 'Зем', 'Алх']
const KEYS = ['powder', 'gear', 'steam', 'print', 'money', 'sea', 'med', 'magic', 'metal', 'mining', 'siege', 'farm', 'alch']
out.push(`| Страна | ${SH.join(' | ')} | Порох |`, `|---|${SH.map(() => ':-:').join('|')}|---|`)
for (const [c, list] of by) {
  if (!list.length) continue
  out.push(`| **${c}** |${SH.map(() => '').join('|')}| |`)
  for (const s of list.sort((a, b) => (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0))) out.push(`| ${s.base.name} | ${KEYS.map((k) => s.base.tech.levels[k] ?? 0).join(' | ')} | ${s.base.tech.attitude} |`)
}
out.push('', '## Портреты стран', '')
for (const [c, list] of by) {
  if (!list.length) continue
  out.push(`### ${c}`, '')
  for (const s of list) {
    const t = s.base.tech
    out.push(`#### ${s.base.name}`, '', TECH_LINES.map((l) => `${l.name} ${dots(t.levels[l.key] ?? 0)}`).join(' · '), '', `**Порох:** ${t.attitude} — ${POWDER_ATTITUDES[t.attitude] ?? ''}`, '')
    for (const p of t.note.split('\n')) out.push(p, '')
    if (t.next) out.push(`**Следующий шаг:** ${t.next}`, '')
  }
}
writeFileSync('docs/технологии/4-страны.md', out.join('\n'))
console.log('docs/технологии/4-страны.md собран:', [...by.values()].reduce((n, l) => n + l.length, 0), 'стран')
