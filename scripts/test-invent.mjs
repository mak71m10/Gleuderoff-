// Изобретения: правила вердикта, прививка, рост ветви на ветви, польза в хозяйстве, распространение
import assert from 'node:assert'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
const f = join(tmpdir(), 'gleuderoff-invent.mjs')
await build({ stdin: { contents: "export * from './src/renderer/src/invent'; export { worldReports } from './src/renderer/src/econCalc'; export { SPROUT } from './src/renderer/src/techGrowth'", resolveDir: '.', loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: f, logLevel: 'error' })
const M = await import(pathToFileURL(f)), w = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8')), D = w.vpi?.date ?? w.calendar.present
const st = w.states.find((s) => s.base.name === 'Корона Аргус'), other = w.states.find((s) => s.base.name === 'Орда')
const idea = { name: 'Самострельная сеялка Аргуса', what: 'Ящик на колёсах роняет зерно ровными рядами.', from: ['farm-heavy'], reach: 'near', boon: { kind: 'good', good: 'grain', pct: 5 } }
const t = M.weigh(w, st, idea, D)
assert(t.ok, t.why.join()); assert(t.chance >= 5 && t.chance <= 95)
{ const x = M.weigh(w, st, { ...idea, from: ['нет такого'] }, D); assert(x.ok && x.parents.length === 1 && x.reasons.some(([k]) => k === 'мысль без опоры'), 'без опоры можно, но труднее') }
{ const x = M.weigh(w, st, { ...idea, boon: { kind: 'good', good: 'grain', pct: 90 } }, D); assert(x.ok && x.notes.length && x.chance < t.chance, 'большая польза не запрещена, но труднее') }
{ const x = M.weigh(w, st, { ...idea, cost: 77, days: 33, chance: 61 }, D); assert.deepEqual([x.cost, x.days, x.chance], [77, 33, 61], 'мастер ставит своё') }
const known = w.techTree.nodes.find((n) => n.id === 'farm-plow'); assert(!M.weigh(w, st, { ...idea, name: known.name }, D).ok, 'повтор не изобретение')
{ const top = w.techTree.nodes.find((n) => n.tier === 5 && !n.only), x = M.weigh(w, st, { ...idea, from: [top.id], reach: 'leap' }, D); assert(x.ok && x.tier === 5 && x.notes.some((s) => s.includes('обгоняет век')), 'обгон века не запрет') }
const unknown = w.techTree.nodes.find((n) => !n.only && other.base.tech.tree[n.id]?.s === 'не знают'); { const x = M.weigh(w, other, { ...idea, from: [unknown.id] }, D); assert(x.ok && x.reasons.some(([k]) => k === 'опора ещё не освоена'), 'неосвоенная опора: труднее') }
assert.equal(M.graft(w, st, idea, t, 'провал', D, 1010), null)
const before = M.worldReports(w, D + 900).get(st.id).production.grain
const n = M.graft(w, st, idea, t, 'удача', D, 1010); assert(n.graft === 'farm-heavy')
// ветвь растёт дальше от изобретения, когда оно освоено
const D2 = D + 900, t2 = M.weigh(w, st, { name: 'Тройная упряжка рядами', what: 'x', from: [n.id], reach: 'near' }, D2)
assert(t2.ok, t2.why.join()); assert(M.weigh(w, st, { ...idea, name: 'Тройная упряжка рядами', from: [n.id] }, D).chance < M.weigh(w, st, { ...idea, name: 'Тройная упряжка рядами', from: [n.id] }, D2).chance, 'пока осваивают, опереться труднее')
const n2 = M.graft(w, st, { name: 'Тройная упряжка рядами', what: 'x', from: [n.id], reach: 'near' }, t2, 'частично', D2, 1012); assert.equal(n2.graft, n.id)
const w2 = structuredClone(w), after = M.worldReports(w2, D2).get(st.id).production.grain
assert(Math.abs(after / before - 1.05) < 0.002, `зерно ×${after / before}`)
M.spread(other, n, D, 1010, 'пленный мастер', false); assert.equal(other.base.tech.tree[n.id].s, 'слышали'); assert(n.only.includes(other.id))
console.log(`OK: шанс ${t.chance} %, ${t.cost} мар., ${t.days} дн.; хлеб ×${(after / before).toFixed(3)}; ветвь ${n.id} → ${n2.id}`)
