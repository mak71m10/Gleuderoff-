// Фракции внутри стран: части сходятся с книгами страны, чужое и тайное к игрокам не уходит.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { calc } from './player/full.mjs'
import { playerParts } from './player/parts.mjs'
const w = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8')), c = await calc(), N = '05734278-d', d = w.domains.find((x) => x.id === 'dom-bjarm')
d.secret = 'ТАЙНА-ФРАКЦИИ'
const areas = w.domains.flatMap((x) => x.areas.map((a) => a.id)); assert.equal(new Set(areas).size, areas.length, 'область у двух фракций')
for (const x of w.domains) { assert.ok(w.entries.some((e) => e.id === x.leaderId), x.name); assert.ok(w.provinces.some((p) => p.id === x.seat && x.areas.some((a) => a.id === p.areaId)), x.name) }
const { open, blocks, domain } = playerParts(structuredClone(w), { calc: c })
const pub = JSON.stringify(open.domains); assert.ok(!/econ|formation|ТАЙНА|treasury/.test(pub)); assert.equal(open.domains.length, w.domains.length)
for (const x of w.domains) assert.ok(open.entries.some((e) => e.id === x.leaderId), 'глава не виден: ' + x.name)
assert.equal(blocks.get(N).domains.length, 9); assert.ok(!/ТАЙНА|treasury/.test(JSON.stringify(blocks.get(N).domains))); assert.equal(blocks.get('be9b309a-e').domains.length, 0)
const all = w.domains.filter((x) => x.stateId === N).map((x) => domain(x.id)), last = (r) => r[Object.keys(r).at(-1)]
const p = all.find((x) => x.domain.id === d.id), t = JSON.stringify(p), st = last(p.reports[N]), own = last(p.reports[d.id])
assert.ok(!/ТАЙНА|"secret"|"graft"/.test(t)); assert.ok(!('military' in p.parent.base)); assert.equal(st.ledger, undefined)
assert.equal(all.reduce((s, x) => s + last(x.reports[x.domain.id]).pop, 0), st.pop); assert.equal(all.reduce((s, x) => s + last(x.reports[x.domain.id]).treasury, 0), st.treasury)
assert.deepEqual(p.state.base.military.formations.map((f) => f.id).sort(), ['f13', 'f14', 'f15', 'f34', 'f35']); assert.equal(own.soldiers, 1829)
console.log('фракции: доли сходятся со страной, лишнего игрок не видит')
