// Проверка аудита экономики и армий (econ-detail, holes-detail). node scripts/test-econ.mjs
import { readFileSync } from 'node:fs'
const w = JSON.parse(readFileSync(new URL('../resources/default-world/world.json', import.meta.url), 'utf8'))
const live = w.states.filter((s) => !s.to)
const by = new Map(live.map((s) => [s.base.name, s]))
let bad = 0
const ok = (cond, msg) => { if (!cond) { bad++; console.log('✗', msg) } }

for (const n of ['Рифлердер', 'Незерия', 'Княжества Гротта']) {
  const b = by.get(n).base
  ok(!/зуб/.test(b.econ.coin.name), `${n}: монета орочья`)
  ok(b.military.ladder.company !== 'кулак', `${n}: лестница орочья`)
  ok(b.military.law.name !== 'Закон кулака', `${n}: закон орочий`)
  ok(!b.military.companies.some((c) => ['Орки', 'Тролли', 'Огры', 'Гремлины'].includes(c.race)), `${n}: орочьи расы в ротах`)
  ok(!b.military.companies.some((c) => /Кровавый Клык|Череполом|Сломанный Нос|Одноглазый/.test(c.cmd.name)), `${n}: орочьи имена командиров`)
  const ids = new Set(b.military.templates.map((t) => t.id))
  ok(b.military.companies.every((c) => ids.has(c.t)), `${n}: у роты нет шаблона`)
  ok(!/стадо|рабы/.test(JSON.stringify(b.econ.estates)), `${n}: орочьи сословия`)
}
ok(by.get('Углук').base.econ.coin.name === 'кусок', 'Углук: монета')

// реестр: до 5 % населения, кроме оправданных лором
const pop = {}
for (const p of w.provinces) if (p.state) pop[p.state] = (pop[p.state] ?? 0) + (p.pop ?? 0)
const LORE = new Set(['Имперские Изгнанники', "О'Ндар Хаэль", 'Таварвайт', 'Креит', 'Империя'])
for (const s of live) {
  const men = s.base.military.companies.reduce((a, c) => a + c.men, 0)
  const pct = men / (pop[s.id] || 1)
  ok(pct <= 0.0505 || LORE.has(s.base.name), `${s.base.name}: реестр ${(pct * 100).toFixed(1)} % населения`)
  ok(String(s.base.treasury).trim() && String(s.base.navy).trim(), `${s.base.name}: пустой текст казны или флота`)
  for (const f of s.base.military.formations) {
    const e = f.cmd?.entryId && w.entries.find((x) => x.id === f.cmd.entryId)
    if (e && e.to != null && e.to < 504000) ok(false, `${s.base.name}: «${f.name}» — мёртвый командир ${e.base.name}`)
  }
}
const tr = {}
for (const s of live) (tr[s.base.econ.treasury] ??= []).push(s.base.name)
ok(Object.entries(tr).every(([v, a]) => a.length < 2 || +v === 0), 'одинаковая казна: ' + JSON.stringify(Object.values(tr).filter((a) => a.length > 1)))
for (const n of ['Королевство Болетария', 'Республика Чеафарал', 'Вуфинская Республика']) ok(by.get(n).base.econ.debts.length > 0, `${n}: нет долга`)

// дыры мира
const nalla = by.get('Пустошь Наллы').base
ok(nalla.capitalId && w.places.some((p) => p.id === nalla.capitalId), 'Налла: нет столицы')
ok(nalla.motto, 'Налла: нет девиза')
const has = (a, b) => w.relations.some((r) => [r.a, r.b].sort().join() === [by.get(a).id, by.get(b).id].sort().join() && r.note)
for (const [a, b] of [['Дзань Цинь', 'Джака'], ['Дзань Цинь', 'Одзукава'], ['Горы Века', 'Одзукава'], ['Кросчжас', 'Джака'], ['Орда', 'Незерия']]) ok(has(a, b), `нет связи ${a} — ${b}`)
const noCountry = w.entries.filter((e) => e.kind === 'character' && (e.base.tags ?? []).some((t) => t === 'Монстарги' || t === 'Великие дома') && (e.to == null) && !e.base.tags.includes('Империя'))
ok(!noCountry.length, 'люди Империи без тега: ' + noCountry.length)
console.log(bad ? `Не прошло: ${bad}` : 'Всё в порядке')
process.exit(bad ? 1 : 0)
