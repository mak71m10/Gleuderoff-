// node scripts/turn-domains.mjs [расходы.json] — разложить итог закрытого месяца по казнам кланов и домов.
// Казна страны с фракциями — сумма их казн, поэтому доход месяца делится по их собственным книгам, а траты главы ложатся и на него, и на страну.
// расходы.json (не обязателен): [{ "domain": "dom-bjarm", "amount": -149, "note": "мастерские и сказители" }]
import { readFileSync, writeFileSync } from 'node:fs'
import { calc } from './player/full.mjs'
import { playerParts } from './player/parts.mjs'

const F = process.env.WORLD ?? 'resources/default-world/world.json', w = JSON.parse(readFileSync(F, 'utf8')), extra = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : []
const end = w.vpi.date, from = end - 100, { domain } = playerParts(structuredClone(w), { calc: await calc() })
for (const id of new Set((w.domains ?? []).map((d) => d.stateId))) {
  const st = w.states.find((s) => s.id === id), total = (st.base.econ.journal ?? []).find((j) => j.date >= from && j.date <= end && /^итог хода/.test(j.note))
  if (!total) continue
  const list = w.domains.filter((d) => d.stateId === id)
  if (list.some((d) => d.econ.journal?.some((j) => j.date === total.date && j.note === total.note))) { console.log(st.base.name, 'уже разложено'); continue }
  const sum = (l) => l.reduce((n, x) => n + x.amount, 0), net = list.map((d) => { const r = domain(d.id).reports[d.id], x = r[Object.keys(r)[0]]; return sum(x.income) - sum(x.expense) }), all = net.reduce((a, b) => a + b, 0)
  // расхождение (дела самого Круга) делим поровну, остаток округления берёт первый
  const share = net.map((n) => Math.round(n + (total.amount - all) / list.length)); share[0] += total.amount - share.reduce((a, b) => a + b, 0)
  list.forEach((d, i) => (d.econ.journal ??= []).push({ date: total.date, amount: share[i], note: total.note, kind: total.kind }))
  for (const x of extra.filter((x) => list.some((d) => d.id === x.domain))) {
    const j = { date: from, amount: x.amount, note: x.note, kind: 'other' }
    list.find((d) => d.id === x.domain).econ.journal.push(j); st.base.econ.journal.push({ ...j, note: 'траты кланов' })
  }
  console.log(st.base.name, total.amount, list.map((d, i) => `${d.name} ${share[i]}`).join(', '), '| свои книги вместе', Math.round(all))
}
writeFileSync(F, JSON.stringify(w, null, 1))
