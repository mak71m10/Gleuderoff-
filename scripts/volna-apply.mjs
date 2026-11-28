// Вносит страны волны А в уже собранный мир, не пересобирая и не трогая остальные страны.
// Лор: scripts/lore/<файл>.mjs → карта: scripts/<файл>-detail.mjs → ВПИ (экономика, войско, флот, дипломатия, технологии,
// пути походов): общие скрипты прогоняются целиком, а в мир переносится только то, что относится к странам волны.
// Запуск: node scripts/volna-apply.mjs            (все готовые страны)
// Полный конвейер (seed-lore и дальше) тоже подключает эти страны: см. README.
import { readFileSync, writeFileSync, existsSync, renameSync } from 'fs'
import { execFileSync } from 'child_process'

const WF = 'resources/default-world/world.json'
// порядок = номера миграций v77–v81
export const VOLNA = [
  ['od', 'ondar'],
  ['et', 'easttower'],
  ['pi', 'pirates'],
  ['ct', 'darkchurch'],
  ['pn', 'wasteland'],
]
const POWER = ['veils', 'sky', 'threads', 'hoard', 'oases']
const ready = VOLNA.filter(([, f]) => existsSync(`scripts/lore/${f}.mjs`))
const read = () => JSON.parse(readFileSync(WF, 'utf8'))
const write = (w) => { writeFileSync(WF + '.tmp', JSON.stringify(w)); renameSync(WF + '.tmp', WF) }
const node = (...args) => execFileSync(process.execPath, ['--max-old-space-size=8192', ...args], { stdio: 'inherit' })

const world = read()
const YEAR = world.calendar.months.reduce((s, m) => s + m.days, 0)
const Y = (year) => (year > 0 ? year - 1 : year) * YEAR
const names = []
for (const [pre, file] of ready) {
  const mod = await import(`./lore/${file}.mjs`)
  const entries = []
  const E = (id, kind, name, f = {}) => {
    const old = world.entries.find((e) => e.id === `lore-${id}`)
    entries.push({
      id: `lore-${id}`, kind,
      base: {
        name, title: f.title ?? '',
        image: existsSync(`resources/default-world/portraits/${id}.webp`) ? `portraits/${id}.webp` : old?.base.image ?? '',
        summary: f.summary ?? '', body: f.body ?? '', tags: f.tags ?? [], props: f.props ?? {},
        links: Object.fromEntries(Object.entries(f.links ?? {}).map(([k, v]) => [k, v.startsWith('lore-') || !v ? v : `lore-${v}`])),
        ...(f.secret ? { secret: f.secret } : {}), ...(f.heraldry ? { heraldry: f.heraldry } : {}),
        ...Object.fromEntries(POWER.filter((k) => f[k]).map((k) => [k, f[k]])),
      },
      history: [], from: f.from ?? null, to: f.to ?? null,
    })
  }
  mod.default({ E, Y, world })
  const ids = new Set(entries.map((e) => e.id))
  world.entries = [...world.entries.filter((e) => !ids.has(e.id) && !e.id.startsWith(`lore-${pre}-`)), ...entries]
  names.push(mod.STATE)
  console.log(`${mod.STATE}: записей ${entries.length}`)
}
world.version = Math.max(world.version ?? 0, 81)
write(world)
for (const [, file] of ready) node(`scripts/${file}-detail.mjs`)

// ---------- ВПИ: считаем общими скриптами, переносим только своё ----------
const mine = readFileSync(WF, 'utf8')
node('scripts/econ-seed.mjs')
node('scripts/military-seed.mjs')
node('scripts/navy-seed.mjs')
node('scripts/diplomacy-seed.mjs')
node('scripts/tech-apply.mjs')
node('scripts/army-routes.mjs')
const full = read()
const W = JSON.parse(mine)
const ids = new Set(W.states.filter((s) => names.includes(s.base.name)).map((s) => s.id))
for (const st of W.states) {
  if (!ids.has(st.id)) continue
  const f = full.states.find((s) => s.id === st.id)
  for (const k of ['econ', 'military', 'tech']) if (f.base[k]) st.base[k] = f.base[k]
}
const owner = (p) => p.owners?.at(-1)?.[1]
const fp = new Map(full.provinces.map((p) => [p.id, p]))
const areas = new Set()
for (const p of W.provinces) {
  if (!ids.has(owner(p))) continue
  const f = fp.get(p.id)
  p.res = f.res; p.pop = f.pop
  areas.add(p.areaId)
}
// область переносится, только если в ней нет чужих провинций
const foreign = new Set(W.provinces.filter((p) => owner(p) && !ids.has(owner(p))).map((p) => p.areaId))
const fa = new Map(full.adminRegions.map((a) => [a.id, a]))
for (const a of W.adminRegions) if (areas.has(a.id) && !foreign.has(a.id) && fa.get(a.id)?.econ) a.econ = fa.get(a.id).econ
const touches = (r) => ids.has(r.a) || ids.has(r.b)
if (full.relations) W.relations = [...(W.relations ?? []).filter((r) => !touches(r)), ...full.relations.filter(touches)]
const fArmy = new Map((full.armies ?? []).map((a) => [a.id, a]))
W.armies = W.armies.map((a) => (ready.some(([pre]) => a.id.startsWith(`lore-army-${pre}-`)) ? fArmy.get(a.id) ?? a : a))
write(W)
console.log(`Волна А внесена: ${names.join(', ')}; мир v${W.version}`)
