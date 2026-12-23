// Глашатаи: в каждом городе и в каждую эпоху есть что объявить, стороны распада Империи говорят своё, тайн нет
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { buildSync } from 'esbuild'
const { outputFiles } = buildSync({ entryPoints: ['src/renderer/src/tidings.ts'], bundle: true, write: false, format: 'esm', platform: 'neutral' })
const { tidings, cityOwner } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))
const w = JSON.parse(fs.readFileSync('resources/default-world/world.json', 'utf8'))
const D = (y, d = 1) => (y - 1) * 500 + d - 1, cities = w.provinces.filter((p) => p.cityMapId), now = 504500
const say = (id, d) => tidings(w, id, d)
let n = 0, rich = 0
for (let i = 0; i < cities.length; i += 9) for (const d of [D(500), D(976, 200), D(977, 300), D(990), now]) {
  const h = say(cities[i].cityMapId, d)
  assert.ok(h.length >= 1 && h[0].lines.length >= 3, cities[i].name + ' ' + d)
  for (const l of h.flatMap((x) => x.lines)) { assert.ok(l.length < 420, l); assert.ok(!/undefined|null|NaN|🔒|Тайна/.test(l), l) }
  n++; if (h[0].lines.length > 4) rich++
}
const cap = say('map-city-hausser', D(976, 100))
assert.deepEqual(cap.map((h) => h.who), ['Глашатай Короны', 'Глашатай Совета'])
const at = (who, d) => cities.filter((p) => cityOwner(w, p.cityMapId, d) === who)
const pact = new Set(at('hist-pact', D(976, 100)).map((p) => say(p.cityMapId, D(976, 100))[0].who))
assert.deepEqual([...pact].sort(), ['Глашатай Верховного совета', 'Глашатай Ставки'])
assert.match(say(at('hist-northrebels', D(976, 300))[0].cityMapId, D(976, 300))[0].lines.join(' '), /Север свободен/)
assert.match(say(at('be9b309a-e', D(981))[3].cityMapId, D(981))[0].lines.join(' '), /война окончена/)
console.log(`Вести: ${n} проверок, подробных ${rich}; стороны распада: Корона, Ставка, Совет, Республика, Север`)
for (const [id, d] of [[cities[40].cityMapId, now], [at('hist-pact', D(976, 100))[0].cityMapId, D(980, 100)]]) console.log(JSON.stringify(say(id, d), null, 1))
