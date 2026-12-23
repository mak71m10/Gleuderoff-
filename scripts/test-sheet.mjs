// Тест: склад персонажей и Круги магии; что из этого уходит игрокам. node scripts/test-sheet.mjs [--words]
import { readFileSync } from 'node:fs'
import { knownEntries } from './player/parts.mjs'
import { secretFilter } from './player/secrets.mjs'
const W = JSON.parse(readFileSync(new URL('../resources/default-world/world.json', import.meta.url), 'utf8')), P = W.calendar.present
let bad = 0; const fail = (m) => { if (++bad < 25) console.log('✗', m) }
const live = W.entries.filter((e) => e.kind === 'character' && (e.to == null || e.to > P)), seen = new Set(), sum = [0, 0, 0, 0, 0, 0]
let words = 0
const sig = new Set(), kin = /[A-Za-z一-鿿{}<>\[\]]|undefined|null/, rulers = new Set(W.states.filter((s) => s.to == null || s.to > P).map((s) => s.base.rulerId))
for (const e of live) {
  const s = e.base.sheet, age = e.from == null ? 35 : (P - e.from) / 500
  if (!s || s.t.length !== 5 || s.t.some((x) => !Number.isInteger(x) || x < 1 || x > 5)) { fail(`${e.base.name}: качества ${s?.t}`); continue }
  s.t.forEach((x) => sum[x]++)
  const h = s.hero, card = !!h?.meter, q = s.stats ?? []
  if (q.length < 4 || q.length > 6 || new Set(q.map((x) => x[0])).size !== q.length || q.some(([n, d, v]) => !n || !'ТРУСВ'.includes(d) || !(v >= 1 && v <= 10))) fail(`${e.base.name}: черты ${JSON.stringify(q)}`)
  const key = q.map((x) => x.join()).sort().join('|'); if (sig.has(key)) fail(`${e.base.name}: карточка повторяется`); sig.add(key)
  if (rulers.has(e.id) && !card) fail(`${e.base.name}: правитель без карточки`)
  if (card) {
    const v = q.map((x) => x[2]); if (Math.max(...v) < 8 || Math.min(...v) > 3) fail(`${e.base.name}: черты без контраста ${v}`)
    if (!e.base.poster?.role || !e.base.poster.quote || !h.ace || !h.trace || !h.was || h.path?.length !== 3 || !h.reward || !(h.meter.now <= h.meter.max)) fail(`${e.base.name}: карточка неполная`)
    if (!e.base.secret) fail(`${e.base.name}: нет тайны`)
    if (kin.test(JSON.stringify([q, h.ace, h.was, h.path, h.meter.how, e.base.poster.quote, e.base.poster.play].flat(3)).replace(/["\[\],\\]/g, ''))) fail(`${e.base.name}: чужие знаки`)
  }
  if (!card && (s.t.filter((x) => x === 5).length > 1 || s.t.filter((x) => x >= 4).length > 2)) fail(`${e.base.name}: слишком силён ${s.t}`)
  if (!card && age < 13 && Math.max(...s.t) > 2) fail(`${e.base.name}: ребёнок ${s.t}`)
  if (!card && age >= 17 && (Math.max(...s.t) < 3 || Math.min(...s.t) > 2)) fail(`${e.base.name}: без лица ${s.t}`)
  if (s.edge) { words++; for (const [n] of [s.edge, s.flaw]) { const k = n.toLowerCase(); if (seen.has(k)) fail(`повтор «${n}»`); seen.add(k) } if (!e.base.omen) fail(`${e.base.name}: нет приметы`) }
}
if (process.argv.includes('--words') && words < live.length) fail(`слова у ${words} из ${live.length}`)
for (const id of ['elements', 'light', 'dark', 'chaos']) { const e = W.entries.find((x) => x.id === 'lore-circle-' + id); if ((e?.base.body ?? '').length < 700 || !e.base.secret) fail('Круг ' + id) }
const ids = new Set(W.entries.map((e) => e.id)), names = new Set([...W.entries, ...W.states, ...W.places].map((e) => e.base.name))
for (const e of W.entries.filter((e) => /^lore-circle|adelar-vik/.test(e.id))) {
  for (const v of Object.values(e.base.links)) if (!ids.has(v)) fail(`${e.id}: связь ${v}`)
  for (const m of e.base.body.matchAll(/\[\[([^\]|]+)/g)) if (!names.has(m[1])) fail(`${e.id}: ссылка ${m[1]}`)
  if (e.kind === 'event' && e.from > P) fail(`${e.id}: в будущем`)
}
// игрокам: глава Круга Тьмы открыто не назван, тайные слова Кругов не проговариваются
const open = JSON.stringify(W.entries.filter((e) => /^lore-circle/.test(e.id)).map(({ base: { secret, ...b } }) => b))
if (/Аделар|Тихий двор|всегда двое|одиннадцать договоров|воском/.test(open)) fail('тайна Кругов в открытом тексте')
const { clean } = secretFilter(W)
for (const id of ['elements', 'light', 'dark', 'chaos']) { const e = W.entries.find((x) => x.id === 'lore-circle-' + id), a = e.base.body, b = clean(a, [...e.base.tags, e.base.name]); console.log(`  ${e.base.name}: игроку уйдёт ${b.length} из ${a.length} знаков`) }
console.log(bad ? `Провалено: ${bad}` : 'OK', `| живых ${live.length}, со словами ${words}, ступени 1–5: ${sum.slice(1).join(' ')}`, '| всем известны', knownEntries(W).open.size)
process.exit(bad ? 1 : 0)
