// Последний шаг сборки перед strip-draft: чинит то, что генераторы портят массово,
// и вносит точечные правки по итогам проверок (сверка людей, хроники).
// Точечные правки — в docs/правки-мира/*.json: [{ id, поле, было?, заменить?, стало, почему }].
import fs from 'fs'

const F = 'resources/default-world/world.json'
const w = JSON.parse(fs.readFileSync(F, 'utf8'))
const byId = new Map(w.entries.map((e) => [e.id, e]))
const log = { кратко: 0, правки: 0, мимо: [] }

// 1. Краткое описание резали по первой «. », и «в 1006 г.» обрывало фразу.
//    Если кратко — начало тела и кончается на сокращение, берём из тела до настоящего конца предложения.
const ABBR = /(?:\d\s?г|(?:^|[\s(])(?:гг|вв|ок|им|св|т\.\s?е|т\.\s?н|н\.\s?э))\.$/
function sentence(body, from) {
  const re = /[.!?…](?=\s|$)/g
  re.lastIndex = from
  let m
  while ((m = re.exec(body))) {
    const head = body.slice(0, m.index + 1)
    if (!ABBR.test(head)) return head
  }
  return body
}
for (const e of w.entries) {
  const s = e.base?.summary, b = e.base?.body?.replace(/^#+[^\n]*\n+/, '')
  if (!s) continue
  const t = s.trim()
  if (/[^.]\.\.$/.test(t)) { e.base.summary = t.slice(0, -1); log.кратко++; continue }
  if (!b) continue
  if (/^(undefined|null|NaN)\.?$/.test(t)) { e.base.summary = sentence(b, 0); log.кратко++; continue }
  if (s.length >= b.length) continue
  if (!ABBR.test(t) || !b.startsWith(t)) continue
  e.base.summary = sentence(b, t.length)
  log.кратко++
}

// 2. Точечные правки.
const P = 'docs/правки-мира'
const fixes = fs.existsSync(P) ? fs.readdirSync(P).filter((f) => f.endsWith('.json')).sort().flatMap((f) => JSON.parse(fs.readFileSync(`${P}/${f}`, 'utf8')).map((x) => ({ ...x, файл: f }))) : []
for (const f of fixes) {
  // раздел: "relations" | "legis" | "states" … — правка в другом разделе мира; корень: true — поле записи, а не base
  const e = f.раздел ? (w[f.раздел] || []).find((x) => x.id === f.id) : byId.get(f.id)
  if (!e) { log.мимо.push(`${f.файл}: ${f.раздел ? f.раздел + '/' : ''}${f.id} — нет записи`); continue }
  const path = f.поле.split('.')
  let o = f.раздел || f.корень ? e : e.base
  for (const k of path.slice(0, -1)) o = o[k] ??= {}
  const k = path.at(-1)
  if (f.было !== undefined && o[k] !== f.было) {
    if (o[k] === f.стало) continue // уже стоит
    log.мимо.push(`${f.id}.${f.поле}: ждали «${String(f.было).slice(0, 40)}», стоит «${String(o[k]).slice(0, 40)}»`); continue
  }
  if (f.заменить) { // замена куска текста
    if (typeof o[k] === 'string' && !o[k].includes(f.заменить) && o[k].includes(f.стало)) continue // уже стоит
    if (typeof o[k] !== 'string' || !o[k].includes(f.заменить)) { log.мимо.push(`${f.id}.${f.поле}: нет «${f.заменить.slice(0, 40)}»`); continue }
    o[k] = o[k].replace(f.заменить, f.стало)
  } else o[k] = f.стало
  log.правки++
}

fs.writeFileSync(F, JSON.stringify(w, null, 1) + '\n')
console.log(`Краткие описания дочинены: ${log.кратко}; правок внесено: ${log.правки} из ${fixes.length}`)
if (log.мимо.length) console.log('Не легли:\n  ' + log.мимо.join('\n  '))
