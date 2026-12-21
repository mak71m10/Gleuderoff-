// Пересчёт разделов 1–2 в docs/мир-сейчас.md из мира. node scripts/world-now.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const w = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const KEYS = [...readFileSync('src/renderer/src/powerKeys.ts', 'utf8').matchAll(/'(\w+)'/g)].map((m) => m[1])
const P = w.calendar.present, now = (x) => (x.from == null || x.from <= P) && (x.to == null || x.to > P)
const ad = new Map(w.adminRegions.map((a) => [a.id, a]))
const cont = (p) => { let a = ad.get(p.areaId); while (a && a.level !== 'continent') a = ad.get(a.parentId); return a?.name ?? 'без континента' }
const cnt = {}
for (const p of w.provinces) { const o = [...(p.owners ?? [])].reverse().find(([d]) => d <= P)?.[1]; if (o) { const c = (cnt[o] ??= {}); c[cont(p)] = (c[cont(p)] ?? 0) + 1 } }
const orgs = w.entries.filter((e) => e.kind === 'organization')
const rows = w.states.filter((s) => now(s) && cnt[s.id]).map((s) => {
  const c = Object.entries(cnt[s.id]).sort((a, b) => b[1] - a[1])
  const keys = [...new Set(orgs.filter((e) => e.base.tags?.includes(s.base.name)).flatMap((e) => KEYS.filter((k) => e.base[k])))]
  return { name: s.base.name, cont: c[0][0], n: c.reduce((a, x) => a + x[1], 0), keys, hall: w.legislatures.some((l) => l.stateId === s.id) }
}).sort((a, b) => b.n - a.n)
const groups = Object.groupBy(rows, (r) => r.cont)
const people = w.entries.filter((e) => e.kind === 'character')
const text = `## 1. Континенты

Живых государств: ${rows.length}, исторических: ${w.states.length - rows.length}; провинций: ${w.provinces.length}; записей: ${w.entries.length}; персонажей: ${people.length}, с портретом: ${people.filter((e) => e.base.image).length}; файлов хроник: ${readdirSync('docs/лор/хроники').filter((f) => f.endsWith('.md')).length}.

| Континент | Стран | Провинций | Своя механика власти | Только зал собрания |
|---|---|---|---|---|
${Object.entries(groups).map(([k, g]) => `| **${k}** | ${g.length} | ${g.reduce((a, r) => a + r.n, 0)} | ${g.filter((r) => r.keys.length).length} | ${g.filter((r) => !r.keys.length && r.hall).map((r) => r.name).join(', ') || '—'} |`).join('\n')}

## 2. По странам: провинции и занятые ключи механик

Ключ — поле госоргана и экран в \`PowerScreens.tsx\`; занятые ключи и их идеи повторять нельзя.

${Object.entries(groups).map(([k, g]) => `- **${k}:** ${g.map((r) => `${r.name} (${r.n}${r.keys.length ? ', ' + r.keys.map((x) => '`' + x + '`').join(' ') : r.hall ? ', зал' : ', нет экрана'})`).join('; ')}.`).join('\n')}

`
const F = 'docs/мир-сейчас.md', s = readFileSync(F, 'utf8').replace(/\r\n/g, '\n')
const a = s.indexOf('## 1. '), b = s.indexOf('## 3. ')
if (a < 0 || b < 0) throw Error('не найдены разделы 1 и 3')
writeFileSync(F, s.slice(0, a) + text + s.slice(b))
console.log(text.slice(0, 1500))
