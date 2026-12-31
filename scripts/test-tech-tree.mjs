// Тест «Древа познаний» (docs/технологии/7-древо.md, «Проверка»). node scripts/test-tech-tree.mjs [путь к world.json]
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { STATUS_RULES } from './lore/tech-tree.mjs'
import { build } from 'esbuild'
import assert from 'node:assert/strict'

const file = process.argv[2] ? resolve(process.argv[2]) : new URL('../resources/default-world/world.json', import.meta.url)
const W = JSON.parse(readFileSync(file, 'utf8'))
let bad = 0
const fail = (m) => { bad++; console.log('✗', m) }

const nodes = W.techTree?.nodes ?? []
if (!nodes.length) { console.log('✗ в мире нет world.techTree.nodes — сперва node scripts/tech-tree-detail.mjs'); process.exit(1) }
const byId = new Map(nodes.map((n) => [n.id, n]))
if (byId.size !== nodes.length) fail('повторяющиеся id узлов')

const LINES = ['powder', 'gear', 'steam', 'print', 'money', 'sea', 'med', 'magic', 'metal', 'mining', 'siege', 'farm', 'alch', 'craft', 'state']
const bundle = await build({ entryPoints: ['src/renderer/src/techTree.ts'], bundle: true, format: 'esm', write: false })
const grow = await build({ entryPoints: ['src/renderer/src/techGrowth.ts'], bundle: true, format: 'esm', write: false })
const { SPROUT } = await import('data:text/javascript;base64,' + Buffer.from(grow.outputFiles[0].contents).toString('base64'))
const T = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
assert.ok([5, 6].includes(T.sections.length))
assert.deepEqual(T.sections.flatMap(s => s.lines).sort(), [...LINES].sort(), 'Каждая линия нужна ровно в одном разделе')
assert.ok(T.sections.every(s => s.name && s.about && s.lines.length))
const hidden = { s: 'не знают', how: 'скрытая причина' }
const own = { tree: { a: hidden, b: { s: 'слышали' } }, nodes: [{ id: 'c' }], buds: new Set(['c']) }
const mate = { tree: { a: { s: 'знают' } }, nodes: [{ id: 'd' }], buds: new Set(['d']) }
const visible = other => T.visibleKnowledge([{ id: 'a' }, { id: 'b' }], own, other).map(n => n.id)
assert.deepEqual(visible(), ['b', 'c'])
assert.deepEqual(visible(mate), ['a', 'b', 'c'])
assert.equal(T.matches(nodes[0], 'скрытая причина', hidden), false)
assert.equal(T.learned({ s: 'осваивают' }), false)
for (const word of ['пушка', 'мельница', 'лекарь', 'корабль', 'колесный плуг'])
  assert.ok(nodes.some(n => T.searchRank(n, word) < 4), word)
for (const word of ['самострел', 'арбалет']) {
  const rank = name => T.searchRank({ name, gives: [] }, word)
  assert.equal(rank('Деревянная игрушка вместо башенных часов'), Infinity)
  assert.ok(rank('Простое устройство самострелов') < rank('Деревянная игрушка вместо самострелов'))
}
const KINDS = ['tech', 'magic', 'institution', 'resource']
const STATUSES = ['знают', 'осваивают', 'слышали', 'не знают', 'запрет', 'тайна', 'утрачено', 'отвергли']
const latin = (where, ...texts) => { for (const t of texts) if (t && /[A-Za-z]/.test(t)) fail(`${where}: латиница в «${t}»`) }

const common = nodes.filter((n) => !n.only)
const national = nodes.filter((n) => n.only)
if (common.length < 110 || common.length > 140) fail(`общих узлов ${common.length}, нужно 110–140`)
for (const l of LINES) {
  const c = common.filter((n) => n.line === l).length
  if (c < 7 || c > 10) fail(`линия ${l}: ${c} общих узлов, нужно 7–10`)
}

for (const n of nodes) {
  if (!LINES.includes(n.line)) fail(`${n.id}: линия ${n.line}`)
  if (!KINDS.includes(n.kind)) fail(`${n.id}: вид ${n.kind}`)
  if (!Number.isInteger(n.tier) || n.tier < 0 || n.tier > 5) fail(`${n.id}: ступень ${n.tier}`)
  if (!n.name || !n.what || !n.gives?.length) fail(`${n.id}: пустые имя, описание или следствия`)
  if (n.year > 1010) fail(`${n.id}: год ${n.year} позже 1010`)
  latin(n.id, n.name, n.what, n.blocks, n.where, ...(n.gives ?? []), ...n.needs.map((p) => p.why))
  for (const p of n.needs) {
    const d = byId.get(p.id)
    if (!d) fail(`${n.id}: нет предпосылки ${p.id}`)
    else if (d.tier > n.tier) fail(`${n.id} (ступень ${n.tier}) требует ${p.id} (ступень ${d.tier})`)
    if (!p.why) fail(`${n.id}: связь с ${p.id} без причины`)
  }
}

// циклы
const done = new Set()
const path = new Set()
const visit = (id) => {
  if (done.has(id) || !byId.has(id)) return
  if (path.has(id)) return fail(`цикл через ${id}: ${[...path].join(' → ')}`)
  path.add(id)
  for (const p of byId.get(id).needs) visit(p.id)
  path.delete(id)
  done.add(id)
}
for (const n of nodes) visit(n.id)

const states = W.states.filter((s) => s.base.tech)
if (states.length < 94) fail(`стран с tech ${states.length} < 94`)
let minEx = Infinity, minNat = Infinity, exTotal = 0
for (const s of states) {
  const name = s.base.name
  const tree = s.base.tech.tree
  if (!tree) { fail(`${name}: нет древа`); continue }
  for (const n of common) if (!tree[n.id]) fail(`${name}: нет статуса ${n.id}`)
  let ex = 0, nat = 0
  for (const [id, st] of Object.entries(tree)) {
    if (SPROUT.has(id)) continue // начатое в игре дело из живого древа, его сверяет test-tech-growth
    const n = byId.get(id)
    if (!n) { fail(`${name}: статус неизвестного узла ${id}`); continue }
    if (!STATUSES.includes(st.s)) fail(`${name}/${id}: статус ${st.s}`)
    if (st.since > 1010) fail(`${name}/${id}: год ${st.since}`)
    latin(`${name}/${id}`, st.how, st.who)
    if (n.only) {
      if (!n.only.includes(name)) fail(`${name}: чужой национальный узел ${id}`)
      nat++
    } else if (st.s !== STATUS_RULES.status(n, s.base.tech.levels)) {
      if (!st.how) fail(`${name}/${id}: исключение без how`)
      ex++
    }
  }
  for (const n of national) if (n.only.includes(name) && !tree[n.id]) fail(`${name}: не знает свой узел ${n.id}`)
  if (ex < 5) fail(`${name}: исключений ${ex} < 5`)
  if (nat < 2) fail(`${name}: национальных узлов ${nat} < 2`)
  minEx = Math.min(minEx, ex); minNat = Math.min(minNat, nat); exTotal += ex
}

const links = nodes.reduce((a, n) => a + n.needs.length, 0)
console.log(bad ? `Провалено: ${bad}` : `OK: ${common.length} общих и ${national.length} национальных узлов, ${links} связей, ${states.length} стран; исключений ${exTotal} (минимум ${minEx}), национальных у страны минимум ${minNat}`)
process.exit(bad ? 1 : 0)
