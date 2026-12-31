// Большие дела казны (ventures.ts): каждое правило на своей копии мира. node scripts/test-ventures.mjs
import { buildSync } from 'esbuild'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = buildSync({ stdin: { contents: ['econCalc', 'economy', 'turn', 'commerce', 'tradeRules', 'ventures', 'ventureActions'].map((x) => `export * from "./src/renderer/src/${x}"`).join('\n'), resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'cjs', write: false })
const mod = {}; new Function('module', 'require', out.outputFiles[0].text)(mod, null)
const api = mod.exports, world = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8')), d = world.vpi?.date ?? world.calendar.present // сегодняшний день игры: дела ложатся с него
const live = [...api.worldReports(world, d).keys()].map((id) => world.states.find((s) => s.id === id))
// правим только хозяйства, поэтому копируем их, а карту и записи берём общие: тест идёт секунды, а не минуты
const fresh = () => { api.invalidateEconomy(); return { ...world, states: structuredClone(world.states), market: structuredClone(world.market), vpi: structuredClone(world.vpi), relations: structuredClone(world.relations) } }
const by = (w, n) => w.states.find((s) => s.base.name === n), act = (w, s, a, t = api.nextTurn(w)) => api.commerceAction(w, s, t, a)
const rep = (w, s, t = d) => { api.invalidateEconomy(); return api.worldReports(w, t).get(s.id) }
const line = (r, n) => [...r.income, ...r.expense].find((l) => l.name.startsWith(n))
const fails = (f, re) => assert.throws(f, re)
const rich = (w, s) => { s.base.econ.treasury = 1e6; return s }

{ // монополия: доход есть и тает, мастера злы; стража режет контрабанду; снять можно
  const w = fresh(), s = rich(w, by(w, 'Корона Аргус')), was = rep(w, s)
  act(w, s, { type: 'monopoly', good: 'salt', closed: true })
  const one = line(rep(w, s), 'Монополия').amount, five = line(rep(w, s, d + 500), 'Монополия').amount
  assert.ok(one > 0 && five < one, `${one} → ${five}`); assert.equal(rep(w, s).content.makers, was.content.makers - 4)
  act(w, s, { type: 'customs', closed: true }); assert.ok(line(rep(w, s, d + 500), 'Монополия').amount > five)
  fails(() => act(w, s, { type: 'monopoly', good: 'salt', closed: true }), /уже есть/)
  for (const good of ['iron', 'cloth', 'wood']) act(w, s, { type: 'monopoly', good, closed: true })
  for (const good of ['salt', 'iron', 'cloth', 'wood']) act(w, s, { type: 'monopoly', good, closed: false }); assert.equal(line(rep(w, s), 'Монополия'), undefined)
  console.log('монополия на соль, Аргус:', one, '→ через 5 мес.', five)
}
{ // слава края
  const w = fresh(), s = rich(w, by(w, 'Фарвольская лига')), p = api.ventureSites(w, s, d, 'fame', 'iron')[0]
  act(w, s, { type: 'fame', good: 'iron', province: p.id })
  assert.equal(line(rep(w, s), 'Слава'), undefined); const v = line(rep(w, s, d + 500), 'Слава'); assert.ok(v.amount > 0)
  fails(() => act(w, s, { type: 'fame', good: 'iron', province: p.id }), /один раз/); fails(() => act(w, s, { type: 'fame', good: 'wood', province: -1 }), /своя провинция/)
  console.log('слава железа, Фарволь:', v.amount, v.note)
}
{ // стройка: платёж каждый месяц, вторая сразу нельзя, польза после срока, потеря земли её отнимает
  const w = fresh(), s = rich(w, by(w, 'Корона Аргус')), was = rep(w, s), p = api.ventureSites(w, s, d, 'project', 'университет')[0]
  act(w, s, { type: 'project', what: 'университет', province: p.id })
  assert.equal(line(rep(w, s), 'Стройка').amount, Math.round(5000 / 15)); assert.equal(line(rep(w, s, d + 1500), 'Стройка'), undefined)
  let paid = 0; for (let t = 0; t < 20; t++) paid += line(rep(w, s, d + t * 100), 'Стройка')?.amount ?? 0; assert.ok(Math.abs(paid - 5000) < 20, String(paid))
  act(w, s, { type: 'project', what: 'великий храм', province: p.id }) // вторая стройка сразу — можно, хватило бы денег
  assert.ok(rep(w, s, d + 1500).content.learned >= Math.min(100, was.content.learned + 1)); assert.equal(api.studyDiscount(w, s, d + 1500), 0.15)
  w.provinces = w.provinces.map((x) => (x.id === p.id ? { ...x, owners: [...x.owners, [d + 100, by(w, 'Империя').id]] } : x)); api.invalidateEconomy(); assert.equal(api.studyDiscount(w, s, d + 1500), 0)
}
{ // мастера: только туда, где они лучше; хозяин теряет, если переманили, и получает деньги по договору
  const w = fresh(), F = by(w, 'Фарвольская лига'), s = rich(w, live.map((x) => by(w, x.base.name)).find((x) => (x.base.tech?.levels.gear ?? 9) < F.base.tech.levels.gear && !api.route(w, x.id, F.id, d).closed)), a0 = rep(w, s), f0 = rep(w, F)
  act(w, s, { type: 'masters', what: 'механики', other: 'Фарвольская лига', months: 5 })
  assert.ok(Math.abs(rep(w, s).production.tools / a0.production.tools - 1.2) < 0.001); assert.ok(Math.abs(rep(w, F).production.tools / f0.production.tools - 0.95) < 0.001)
  assert.equal(line(rep(w, s, d + 500), 'Мастера'), undefined)
  fails(() => act(w, rich(w, F), { type: 'masters', what: 'механики', other: s.base.name, months: 5 }), /не лучше/)
}
{ // контора приносит долю торговли, эмбарго её закрывает
  const w = fresh(), s = rich(w, by(w, 'Корона Аргус')), t = rep(w, s).trade.find((x) => x.by !== 'рынок Каяи')
  act(w, s, { type: 'office', other: t.id }); const v = line(rep(w, s), 'Контора'); assert.equal(v.amount, Math.round(t.value * 0.05 - 8))
  act(w, s, { type: 'embargo', other: t.id, closed: true }, d + 100); act(w, s, { type: 'embargo', other: t.id, closed: false }, d + 200); assert.equal(line(rep(w, s, d + 300), 'Контора'), undefined)
  console.log('контора:', t.name, v.amount)
}
{ // долги: возврат, выкуп печати, отказ
  const w = fresh(), s = rich(w, by(w, 'Корона Аргус')), I = rich(w, by(w, 'Империя'))
  act(w, s, { type: 'repay', to: 'Семья Каяя', sum: 2000 }); assert.equal(s.base.econ.debts[0].sum, 10000)
  act(w, s, { type: 'repay', to: 'Семья Каяя' }); assert.equal(line(rep(w, s), 'Проценты'), undefined)
  act(w, s, { type: 'seal', other: 'Империя', to: 'Святая церковь' }); assert.equal(line(rep(w, s), 'Печать · Империя').amount, 30); assert.equal(rep(w, I).expense.filter((l) => l.name.startsWith('Проценты')).length, 2)
  act(w, I, { type: 'default' }); assert.equal(rep(w, I).expense.filter((l) => l.name.startsWith('Проценты')).length, 0); assert.equal(line(rep(w, s), 'Печать'), undefined)
  fails(() => act(w, I, { type: 'repay', to: 'Семья Каяя' }), /Нет такого/)
}
{ // у каждой страны своя цена и срок; своя великая стройка; отклик сословия на событие
  const w = fresh(), s = rich(w, by(w, 'Корона Аргус')), was = rep(w, s), p = api.ventureSites(w, s, d, 'project', 'большая дорога')[0], role = Object.keys(was.content)[0]
  act(w, s, { type: 'project', what: 'большая дорога', province: p.id, cost: 1800, span: 6 }); assert.equal(line(rep(w, s), 'Стройка').amount, 300); assert.equal(line(rep(w, s, d + 600), 'Стройка'), undefined)
  fails(() => act(w, s, { type: 'project', what: 'Маяк', province: p.id }), /Своя стройка/)
  act(w, s, { type: 'project', what: 'Маяк', does: 'корабли идут и ночью', province: p.id, cost: 1000, span: 4, income: 90, content: { makers: 2 } })
  assert.equal(line(rep(w, s, d + 400), 'Маяк').amount, 90); assert.equal(line(rep(w, s, d + 300), 'Маяк'), undefined)
  act(w, s, { type: 'mood', role, delta: -4, span: 2, text: 'сожгли рынок' }); assert.equal(rep(w, s).content[role], Math.max(0, was.content[role] - 4)); assert.equal(rep(w, s, d + 200).content[role], api.worldReports(world, d + 200).get(s.id).content[role])
  fails(() => act(w, s, { type: 'demand', yes: true }), /./); console.log('своя цена дороги 1800, маяк +90, отклик −4')
}
{ // контрабанда при высокой пошлине; товары на изучение
  assert.equal(api.tariffLeak(20, false), 0); assert.equal(api.tariffLeak(40, false), 0.4); assert.equal(api.tariffLeak(40, true), 0.2)
  const w = fresh(), s = rich(w, by(w, 'Корона Аргус')), n = { line: 'metal', tier: 2 }, x = api.studySupplies(w, s, d, n)
  assert.equal(x.qty, 42); assert.ok(x.cost > 0); s.base.econ.commerce = { moves: [{ date: d, good: 'iron', qty: 100, note: '' }] }
  assert.equal(api.studySupplies(w, s, d, n, true).cost, 0); assert.equal(api.stockOf(s.base.econ, 'iron', d), 58)
}
{ // у каждой страны есть хоть одно доступное большое дело; ход и откат с делами работают
  let none = []
  for (const s of live) { if (!api.PROJECTS.some((p) => api.ventureSites(world, s, d, 'project', p.name).length) && !api.GOODS.some((g) => api.ventureSites(world, s, d, 'fame', g.key).length)) none.push(s.base.name) }
  assert.deepEqual(none, [])
  const w = fresh(), s = rich(w, by(w, 'Корона Аргус')); act(w, s, { type: 'customs', closed: true }); const n = s.base.econ.journal?.length ?? 0
  api.applyTurn(w, api.turnPreview(w)); assert.equal(s.base.econ.journal.length, n + 1); api.undoTurn(w); assert.equal(s.base.econ.journal.length, n)
}
console.log('OK: большие дела казны, стран', live.length)
