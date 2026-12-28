// Мир v118: понятные тексты (факты прежние), ложные «литейные дворы», доля полуэльфов в Эльфборне.
//   node --max-old-space-size=8192 --import ./scripts/lib/safe-write.mjs scripts/texts/apply-118.mjs [--dry]
// Заодно пишет src/main/worldV118.ts: отпечатки прежних текстов, чтобы в мире мастера менялось только нетронутое им.
import fs from 'node:fs'
import { clean } from './vody.mjs'
const FILE = 'resources/default-world/world.json', dry = process.argv.includes('--dry')
const w = JSON.parse(fs.readFileSync(FILE, 'utf8'))
if (w.version !== 117) throw new Error('ожидался мир v117, а тут v' + w.version)
const print = (v) => { let h = 2166136261; for (const c of typeof v === 'string' ? v : JSON.stringify(v) ?? '') h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36) }
const OLD = { entries: {}, states: {}, areas: {} }
const set = (group, id, obj, key, next) => {
  if (obj[key] === next || next == null) return false
  ;(OLD[group][id] ??= {})[key] = print(obj[key] ?? '')
  obj[key] = next
  return true
}
const byId = new Map(w.entries.map((e) => [e.id, e]))
const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r/g, '').split(/^@/m).slice(1).map((b) => { const i = b.indexOf('\n'); return [b.slice(0, i).trim(), b.slice(i + 1).trim()] })
const hand = new Set()
for (const f of ['люди-1.txt', 'люди-2.txt']) for (const [id, t] of read(f)) {
  const e = byId.get(id) ?? byId.get('lore-' + id)
  if (!e) throw new Error('нет ' + id)
  const m = t.match(/^С: (.+)\n([\s\S]+)$/)
  if (m) set('entries', e.id, e.base, 'summary', m[1].trim())
  set('entries', e.id, e.base, 'body', (m ? m[2] : t).trim())
  hand.add(e.id)
}
for (const [id, t] of read('записи.txt')) {
  const e = w.entries.find((x) => x.kind === 'organization' && 'org:' + x.base.name === id)
  if (!e) throw new Error('нет ' + id)
  set('entries', e.id, e.base, 'body', t); hand.add(e.id)
}
let water = 0
for (const e of w.entries) if (e.kind === 'character' && !hand.has(e.id) && e.base.body) if (set('entries', e.id, e.base, 'body', clean(e.base.body))) water++
const st = JSON.parse(fs.readFileSync(new URL('государства.json', import.meta.url), 'utf8'))
for (const [name, t] of Object.entries(st)) {
  const s = w.states.find((x) => x.base.name === name && x.to == null)
  if (!s) throw new Error('нет страны ' + name)
  for (const [k, v] of Object.entries(t)) set('states', s.id, s.base, k, v)
}
// ---------- постройки, найденные по чужому слову: «опушка» — не пушка, «портрет» — не порт ----------
const BUILD = [[/ткач|ткацк|сукн|мануфакт|откачива/gi, 'ткацкая мануфактура'], [/[а-яё]*(литейн|оружейн|пушк)[а-яё]*/gi, 'литейный двор'], [/[а-яё]*(рудник|шахт|копи|жил[аы])[а-яё]*/gi, 'рудник'], [/[а-яё]*(порт|гавань)[а-яё]*/gi, 'порт']]
const FALSE = /^(опушк.*|портрет.*|откачива|[а-яё]*копи[йяюи]|жилых)$/
const own = (p) => p.owners?.at(-1)?.[1], byArea = {}
for (const p of w.provinces) (byArea[p.areaId] ??= []).push(p)
const ELF = new Set(w.states.filter((s) => ['Эльфборн', 'Сильвленд'].includes(s.base.name)).map((s) => s.id)), ELB = w.states.find((s) => s.base.name === 'Эльфборн' && s.to == null).id
let bows = 0, gone = 0
for (const a of w.adminRegions) {
  if (!a.econ) continue
  const ap = byArea[a.id] ?? [], text = (ap.map((p) => p.description ?? '').join(' ') + ' ' + (a.description ?? '')).slice(0, 6000).toLowerCase()
  let list = [...a.econ.buildings]
  for (const [re, n] of BUILD) {
    const hits = text.match(re)
    if (!list.includes(n) || !hits || !hits.every((x) => FALSE.test(x))) continue
    if (n === 'литейный двор' && ap.some((p) => ELF.has(own(p)))) { list = list.map((x) => (x === n ? 'мастерская луков' : x)); bows++ } else { list = list.filter((x) => x !== n); gone++ }
  }
  if (list.join() !== a.econ.buildings.join()) set('areas', a.id, a.econ, 'buildings', list)
  if (ap.some((p) => own(p) === ELB)) {
    // по летописям полуэльфов больше половины, и почти все они внизу: доля из каждой роли, число жителей прежнее
    const SH = { feeders: 0.62, makers: 0.58, servants: 0.75, rulers: 0.03, learned: 0.1 }, pop = structuredClone(a.econ.pop)
    const H = 'Полуэльфы', E = 'Эльфы'
    if (!pop[E]) continue
    pop[H] ??= {}
    for (const [r, q] of Object.entries(SH)) {
      const all = Object.values(pop).reduce((s, x) => s + (x[r] ?? 0), 0), want = Math.round((all * q) / 10) * 10
      const move = Math.min(want - (pop[H][r] ?? 0), pop[E][r] ?? 0)
      pop[H][r] = (pop[H][r] ?? 0) + move; pop[E][r] = (pop[E][r] ?? 0) - move
    }
    set('areas', a.id, a.econ, 'pop', pop)
  }
}
const tot = {}; let sum = 0
for (const a of w.adminRegions) if (a.econ && (byArea[a.id] ?? []).some((p) => own(p) === ELB)) for (const [r, x] of Object.entries(a.econ.pop)) for (const v of Object.values(x)) { tot[r] = (tot[r] ?? 0) + v; sum += v }
console.log({ вручную: hand.size, вода: water, луки: bows, убрано: gone, жителей: sum }, Object.fromEntries(Object.entries(tot).map(([k, v]) => [k, Math.round((v / sum) * 1000) / 10])))
if (!dry) {
  w.version = 118
  fs.writeFileSync(FILE, JSON.stringify(w, null, 1))
  fs.writeFileSync('src/main/worldV118.ts', `// v118: отпечатки текстов и построек мира v117. Если у мастера такой же, берётся новый; своё остаётся. Пишет scripts/texts/apply-118.mjs\nexport const OLD_118: Record<'entries' | 'states' | 'areas', Record<string, Record<string, string>>> = ${JSON.stringify(OLD)}\n`)
}
