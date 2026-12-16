// Готовность стран мира: проценты по разделам + техника, экономика, армия; точки провинций для карты.
// node scripts/readiness.mjs [папка] → states.csv, map.csv
import fs from 'fs'
const out = process.argv[2] || 'docs/готовность'
fs.mkdirSync(out, { recursive: true })
const w = JSON.parse(fs.readFileSync('resources/default-world/world.json', 'utf8'))
const KEYS = fs.readFileSync('src/renderer/src/components/PowerScreens.tsx', 'utf8').match(/const KEYS = \[([^\]]+)\]/)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1))
const plan = new Set(w.maps.filter((m) => m.kind === 'city').map((m) => m.name.split(' — ')[0].trim()))
const lore = fs.readdirSync('docs/лор/страны').join('|'), chron = fs.readdirSync('docs/лор/хроники').join('|')
const live = w.states.filter((s) => !s.to)
const pop = {}, prov = {}
for (const p of w.provinces) if (p.state) { pop[p.state] = (pop[p.state] ?? 0) + (p.pop ?? 0); (prov[p.state] ??= []).push(p) }
const TECH = ['powder', 'gear', 'steam', 'print', 'money', 'sea', 'med', 'magic', 'metal', 'mining', 'siege', 'farm', 'alch']
const rows = [], score = {}
for (const s of live) {
  const b = s.base, names = [b.name, b.fullName].filter(Boolean)
  const tagged = (e) => (e.base.tags || []).some((t) => names.includes(t)) || e.base.stateId === s.id || e.base.props?.stateId === s.id
  const ents = w.entries.filter(tagged)
  const chars = ents.filter((e) => e.kind === 'character')
  const sets = (prov[s.id] || []).filter((p) => p.settlement)
  const planned = sets.filter((p) => plan.has(p.name)).length
  const desc = sets.filter((p) => (p.description || '').trim()).length
  const houses = ents.filter((e) => e.kind === 'dynasty').length
  const armies = w.armies.filter((a) => a.stateId === s.id).length
  const power = ents.some((e) => KEYS.some((k) => e.base[k])) || w.legislatures.some((l) => l.stateId === s.id)
  const men = (b.military?.companies || []).reduce((a, c) => a + (c.men || 0), 0)
  const has = (re, list) => list.split('|').some((f) => f.includes(b.name))
  const part = {
    лор: has(0, lore) ? 1 : 0, хроника: has(0, chron) ? 1 : 0, власть: power ? 1 : 0,
    люди: Math.min(1, chars.length / 15), портреты: chars.length ? chars.filter((e) => e.base.image).length / chars.length : 0,
    династии: houses ? 1 : 0, армия: armies && men ? 1 : 0, экономика: b.econ?.coin && b.econ?.treasury != null ? 1 : 0,
    техника: b.tech?.levels && Object.keys(b.tech.levels).length >= 13 ? 1 : 0,
    планы_городов: sets.length ? planned / sets.length : 0, описания_поселений: sets.length ? desc / sets.length : 0,
  }
  const W = { лор: 10, хроника: 10, власть: 10, люди: 10, портреты: 10, династии: 10, армия: 10, экономика: 5, техника: 5, планы_городов: 15, описания_поселений: 5 }
  const pct = Math.round(Object.entries(W).reduce((a, [k, v]) => a + v * part[k], 0))
  score[s.id] = pct
  const cap = w.places.find((p) => p.id === b.capitalId) || w.places.find((p) => p.base.stateId === s.id && p.base.type === 'capital')
  rows.push({
    страна: b.name, готовность: pct, ...Object.fromEntries(Object.entries(part).map(([k, v]) => [k, Math.round(v * 100)])),
    персонажей: chars.length, домов: houses, поселений: sets.length, с_планом: planned, армий: armies, войско: men,
    население: pop[s.id] || 0, казна: b.econ?.treasury ?? '', монета: b.econ?.coin?.name ?? '',
    техника_средняя: b.tech?.levels ? +(TECH.reduce((a, k) => a + (b.tech.levels[k] ?? 0), 0) / TECH.length).toFixed(2) : '',
    ...Object.fromEntries(TECH.map((k) => ['т_' + k, b.tech?.levels?.[k] ?? ''])),
    отношение_к_технике: b.tech?.attitude ?? '', цвет: b.color, x: cap?.x ?? '', y: cap?.y ?? '',
  })
}
rows.sort((a, b) => b.готовность - a.готовность)
const csv = (list) => { const cols = Object.keys(list[0]); return [cols.join(','), ...list.map((r) => cols.map((c) => { const v = String(r[c] ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v }).join(','))].join('\n') + '\n' }
fs.writeFileSync(out + '/states.csv', csv(rows))
const pts = w.provinces.filter((p) => p.state && score[p.state] != null).map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), страна: live.find((s) => s.id === p.state).base.name, готовность: score[p.state] }))
fs.writeFileSync(out + '/map.csv', csv(pts))
const avg = Math.round(rows.reduce((a, r) => a + r.готовность, 0) / rows.length)
console.log('стран', rows.length, 'средняя готовность', avg + '%', 'точек карты', pts.length)
console.log(rows.slice(0, 3).map((r) => r.страна + ' ' + r.готовность).join(', '), '…', rows.slice(-5).map((r) => r.страна + ' ' + r.готовность).join(', '))
