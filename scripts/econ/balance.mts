// Баланс экономик: год (5 месяцев) всех живых стран тем же расчётом, что в редакторе.
// node scripts/econ-balance.mjs [--json] [--страна "Империя"] [--world <путь>]
import { readFileSync } from 'fs'
import { worldReports } from '../../src/renderer/src/econCalc'
import type { WorldData } from '../../src/renderer/src/types'
const args = process.argv.slice(2)
const flag = (k: string): string | undefined => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined }
const W: WorldData = JSON.parse(readFileSync(flag('--world') ?? 'resources/default-world/world.json', 'utf8'))
const only = flag('--страна')
const P = W.calendar.present
const starts: number[] = []
{ let d = P; for (const m of W.calendar.months.slice(0, 5)) { starts.push(d); d += m.days } }
const months = starts.map((d) => worldReports(W, d))
const rows = W.states.filter((s) => months[0].has(s.id)).map((s) => {
  const rs = months.map((m) => m.get(s.id)!)
  const sum = (k: 'income' | 'expense'): Record<string, number> => { const o: Record<string, number> = {}; for (const r of rs) for (const l of r[k]) o[l.name] = (o[l.name] ?? 0) + l.amount; return o }
  const inc = sum('income'), exp = sum('expense')
  const I = Object.values(inc).reduce((a, b) => a + b, 0), E = Object.values(exp).reduce((a, b) => a + b, 0)
  const r = rs[0], t = s.base.econ!.treasury ?? 0
  return { id: s.id, name: s.base.name, pop: Math.round(r.pop), prov: r.provinces, inc: I, exp: E, net: I - E, treasury: t, years: I - E < 0 ? t / (E - I) : Infinity,
    perHead: I / (r.pop / 1000), army: (Object.entries(exp).filter(([k]) => /^Армия|^Флот/.test(k)).reduce((a, [, v]) => a + v, 0)) / Math.max(1, I), interest: Object.entries(exp).filter(([k]) => k.startsWith('Проценты')).reduce((a, [, v]) => a + v, 0) / Math.max(1, I),
    food: r.food.yearPct, away: r.away ?? 0, content: r.content, special: (s.base.econ!.special ?? []).length, incLines: inc, expLines: exp }
})
if (args.includes('--json')) console.log(JSON.stringify(rows))
else if (only) {
  const x = rows.find((r) => r.name === only)
  if (!x) throw Error('нет ' + only)
  const show = (o: Record<string, number>): string => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `  ${Math.round(v)}  ${k}`).join('\n')
  console.log(`${x.name}: доход ${x.inc}, расход ${x.exp}, итог ${x.net}, казна ${x.treasury}\nДоходы:\n${show(x.incLines)}\nРасходы:\n${show(x.expLines)}`)
} else {
  console.log('страна | жит.тыс | доход | расход | итог | % | казна | лет до нуля | доход/тыс.жит | войско% | проц.% | хлеб% | особых')
  for (const x of rows.sort((a, b) => a.net / a.inc - b.net / b.inc)) console.log([x.name, Math.round(x.pop / 1000), x.inc, x.exp, x.net, Math.round(100 * x.net / x.inc) + '%', x.treasury, x.years === Infinity ? '—' : x.years.toFixed(1), x.perHead.toFixed(1), Math.round(100 * x.army), Math.round(100 * x.interest), x.food, x.special].join(' | '))
}
