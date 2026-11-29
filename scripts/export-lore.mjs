// Выгрузка лора: по .md-файлу на каждую страну в docs/лор/.
// Живые страны — docs/лор/страны/, исторические — docs/лор/былые/.
// Раздел «## Заметки автора» в конце файла сохраняется при повторной выгрузке.
// Запуск: node scripts/export-lore.mjs [путь к world.json]
import fs from 'node:fs'
import path from 'node:path'

const src = process.argv[2] ?? 'resources/default-world/world.json'
const w = JSON.parse(fs.readFileSync(src, 'utf8'))
const cal = w.calendar
const len = cal.months.reduce((s, m) => s + m.days, 0)
const year = (d) => { const y = Math.floor(d / len); return y >= 0 ? y + 1 : y }
const yearStr = (d) => { const y = year(d); return y >= 0 ? `${y} г.` : `${-y} г. ${cal.eraBeforeShort}` }
const fmt = (d) => {
  if (d == null) return ''
  const y = Math.floor(d / len); let r = d - y * len, m = 0
  while (m < cal.months.length - 1 && r >= cal.months[m].days) { r -= cal.months[m].days; m++ }
  return `${r + 1} ${cal.months[m].name} ${yearStr(d)}`
}
const span = (a, b) => (a == null && b == null ? '' : `${a == null ? '…' : yearStr(a)} — ${b == null ? 'ныне' : yearStr(b)}`)
const OUT = 'docs/лор'
const MARK = '## Заметки автора'
const safe = (s) => s.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim()
const name = (id) => w.states.find((s) => s.id === id)?.base.name ?? id
const ent = new Map(w.entries.map((e) => [e.id, e]))
const place = new Map(w.places.map((p) => [p.id, p]))
const present = cal.present
const live = (s) => s.to == null || s.to > present
const oneLine = (t) => String(t).replace(/\s*\n+\s*/g, ' ').trim()
const KIND = { character: 'Люди', dynasty: 'Династии', organization: 'Организации', event: 'События', artifact: 'Артефакты', note: 'Заметки', religion: 'Вера', god: 'Боги', people: 'Народы' }
const REL = { war: 'война', ally: 'союз', alliance: 'союз', vassal: 'вассалитет', truce: 'перемирие', tension: 'напряжённость', rival: 'вражда', enmity: 'вражда', hostile: 'вражда', trade: 'торговля', peace: 'мир', neutral: 'нейтралитет' }
const PT = { capital: 'столица', city: 'город', town: 'городок', port: 'порт', castle: 'замок', fortress: 'крепость', temple: 'храм', tower: 'башня', village: 'деревня', ruin: 'руины', ruins: 'руины', landmark: 'место' }

const used = new Set()
let nLive = 0, nOld = 0
for (const s of w.states) {
  const b = s.base, L = []
  const p = (...x) => L.push(...x)
  const sec = (title, text) => { if (text && String(text).trim()) p(`## ${title}`, '', String(text).trim(), '') }
  p(`# ${b.name}`, '')
  if (b.fullName && b.fullName !== b.name) p(`*${b.fullName}*`, '')
  if (b.motto) p(`> ${oneLine(b.motto)}`, '')
  const ruler = b.ruler || (b.rulerId && ent.get(b.rulerId)?.base.name)
  const rows = [
    ['Годы', span(s.from, s.to)],
    ['Правитель', ruler && `${ruler}${b.rulerTitle && !ruler.includes(b.rulerTitle) ? ` (${b.rulerTitle})` : ''}`],
    ['Сюзерен', b.overlordId && name(b.overlordId)],
    ['Столица', b.capitalId && place.get(b.capitalId)?.base.name],
    ['Династия', b.dynastyId && ent.get(b.dynastyId)?.base.name],
    ['Вера', b.religion], ['Население', b.population], ['Языки', b.languages],
    ['Стабильность', b.stability != null ? String(b.stability) : ''], ['id в мире', '`' + s.id + '`'],
  ].filter(([, v]) => v)
  p('| | |', '|---|---|', ...rows.map(([k, v]) => `| ${k} | ${oneLine(v).replace(/\|/g, '/')} |`), '')
  sec('Описание', b.description)
  sec('Власть', [b.government, b.ideology && `**Идеология:** ${b.ideology}`].filter(Boolean).join('\n\n'))
  sec('Законы', b.laws)
  if (s.factions?.length) p('## Партии и силы', '', ...s.factions.map((f) => `- **${f.name}** (влияние ${f.influence})${f.leader ? `, во главе — ${f.leader}` : ''}${f.ideology ? `: ${oneLine(f.ideology)}` : ''}${f.description ? `. ${oneLine(f.description)}` : ''}`), '')
  sec('Культура', b.culture)
  sec('Армия', b.army); sec('Флот', b.navy)
  sec('Экономика', b.economy); sec('Казна', b.treasury)
  for (const c of b.customFields ?? []) sec(c.name ?? c.key ?? 'Поле', c.value)
  sec('Дипломатия (из лора)', b.diplomacy)
  const rels = (w.relations ?? []).filter((r) => r.a === s.id || r.b === s.id)
  if (rels.length) p('## Отношения (в мире)', '', ...rels.map((r) => `- **${name(r.a === s.id ? r.b : r.a)}** — ${REL[r.kind] ?? r.kind}${r.from != null ? `, с ${yearStr(r.from)}` : ''}${r.to != null ? ` по ${yearStr(r.to)}` : ''}${r.note ? `: ${oneLine(r.note)}` : ''}`), '')
  const hist = (s.history ?? []).filter((h) => h.patch)
  const rulers = hist.filter((h) => h.patch.ruler || h.patch.rulerId)
  if (rulers.length) p('## Правители', '', ...rulers.map((h) => { const r = h.patch.ruler || ent.get(h.patch.rulerId)?.base.name || h.patch.rulerId; return `- ${fmt(h.date)} — ${r}${h.patch.rulerTitle ? ` (${h.patch.rulerTitle})` : ''}` }), '')
  const TXT = ['name', 'fullName', 'government', 'ideology', 'religion', 'description', 'laws', 'motto']
  const other = hist.filter((h) => TXT.some((k) => typeof h.patch[k] === 'string' && h.patch[k]))
  if (other.length) p('## Перемены во времени', '', ...other.map((h) => `- ${fmt(h.date)}: ${TXT.filter((k) => typeof h.patch[k] === 'string' && h.patch[k]).map((k) => `${k} → ${oneLine(h.patch[k])}`).join('; ')}`), '')
  // записи с тегом страны
  const tagged = w.entries.filter((e) => (e.base.tags ?? []).includes(b.name) || e.id === b.dynastyId)
  for (const k of Object.keys(KIND)) {
    const list = tagged.filter((e) => e.kind === k).sort((x, y) => (x.from ?? -1e12) - (y.from ?? -1e12))
    if (!list.length) continue
    p(`## ${KIND[k]}`, '')
    for (const e of list) {
      const eb = e.base
      const when = k === 'event' ? (e.from != null ? fmt(e.from) : '') : span(e.from, e.to)
      p(`### ${eb.name}${eb.title ? ` — ${eb.title}` : ''}`, '')
      if (when) p(`*${when}*`, '')
      const props = Object.entries(eb.props ?? {}).filter(([, v]) => v && typeof v === 'string')
      if (props.length) p(props.map(([k2, v]) => `${k2}: ${oneLine(v)}`).join(' · '), '')
      const body = eb.body?.trim() || eb.summary?.trim()
      if (body) p(body, '')
      if (eb.secret) p(`**Тайна:** ${eb.secret}`, '')
    }
  }
  // города и места
  const pl = w.places.filter((x) => x.base.stateId === s.id)
  const desc = pl.filter((x) => x.base.description?.trim())
  const bare = pl.filter((x) => !x.base.description?.trim())
  if (pl.length) {
    p('## Города и места', '')
    for (const x of desc) p(`- **${x.base.name}** (${PT[x.base.type] ?? x.base.type})${x.base.ruler ? `, правит ${x.base.ruler}` : ''}: ${oneLine(x.base.description)}`)
    if (bare.length) {
      const by = {}
      for (const x of bare) (by[PT[x.base.type] ?? x.base.type] ??= []).push(x.base.name)
      if (desc.length) p('')
      for (const [t, ns] of Object.entries(by)) p(`- *${t}:* ${ns.sort((a, c) => a.localeCompare(c, 'ru')).join(', ')}`)
    }
    p('')
  }
  // файл
  const dir = path.join(OUT, live(s) ? 'страны' : 'былые')
  let fn = safe(b.name) || s.id
  if (used.has(dir + fn)) fn += ` (${s.id})`
  used.add(dir + fn)
  const file = path.join(dir, fn + '.md')
  fs.mkdirSync(dir, { recursive: true })
  let notes = `${MARK}\n\n<!-- Всё, что ниже этой строки, выгрузка не трогает. Пишите сюда. -->\n`
  if (fs.existsSync(file)) { const old = fs.readFileSync(file, 'utf8'); const i = old.indexOf(MARK); if (i >= 0) notes = old.slice(i) }
  p('---', '', notes.trimEnd(), '')
  fs.writeFileSync(file, L.join('\n'))
  live(s) ? nLive++ : nOld++
}
console.log(`страны: ${nLive}, былые: ${nOld} → ${OUT}`)
