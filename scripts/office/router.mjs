// Диспетчер офиса: раз в 5 минут смотрит, кто из работников в сети (presence.mjs), и
//  1) будит отложенные письма: «статус: ждёт» + «ждёт: <id>[, <id>]» → «новое», когда все эти письма готовы;
//  2) переназначает новые письма работника, который не в сети, его замене из docs/офис/смены.json
//     (первой в сети и не заваленной — меньше 3 новых писем; не больше 2 писем одной замене за проход).
// Письмо со строкой «только: <имя>» в шапке не переназначается. Итог прохода — docs/офис/диспетчер.json (его показывает сводка).
//   node scripts/office/router.mjs [--once] [--dry]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { allMail, BOX, send } from './mail.mjs'
import { presence } from './presence.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = path.join(ROOT, 'docs/офис/диспетчер.json')
const dry = process.argv.includes('--dry')
const now = () => new Date().toISOString().slice(0, 19)

function edit(id, fn) {
  const file = path.join(BOX, id + '.md')
  const txt = fs.readFileSync(file, 'utf8')
  if (!dry) fs.writeFileSync(file, fn(txt))
}
function journal(id, text) {
  const dir = path.join(ROOT, 'docs/офис/журнал'); fs.mkdirSync(dir, { recursive: true })
  if (!dry) fs.appendFileSync(path.join(dir, id + '.log'), `[${now().slice(11)}] Диспетчер: ${text}\n`)
}


// 3) запас работы: у FreeLLM пустая очередь — выдаём следующую карточку государства на сверку (docs/офис/запас.json)
const STOCK = path.join(ROOT, 'docs/офис/запас.json')
function refill(mail, who, actions, W = 'FreeLLM', N = 16) {
  const w = who[W]
  if (!w?.online || mail.some((m) => m.кому === W && m.статус !== 'готово' && m.статус !== 'ждёт')) return
  let stock; try { stock = JSON.parse(fs.readFileSync(STOCK, 'utf8')) } catch { return }
  const world = JSON.parse(fs.readFileSync(path.join(ROOT, 'resources/default-world/world.json'), 'utf8'))
  for (let n = 0; n < 4 && stock.очередь.length; n++) {
    const id = stock.очередь.shift(), st = world.states.find((x) => x.id === id)
    if (!st) continue
    const b = st.base
    const card = ['name', 'fullName', 'ruler', 'rulerTitle', 'government', 'religion', 'population', 'army', 'navy', 'economy', 'treasury', 'laws', 'culture', 'diplomacy', 'description'].map((k) => `${k}: ${typeof b[k] === 'object' ? JSON.stringify(b[k]).slice(0, 800) : String(b[k] ?? '—').slice(0, 1500)}`).join('\n')
    const people = world.entries.filter((e) => e.kind === 'character' && (e.base.tags || []).includes(b.name)).slice(0, 25).map((e) => `${e.base.name}${e.base.title ? ' — ' + e.base.title : ''}`).join('; ')
    if (!dry) send('Директор', W, `Сверка карточки: ${b.name}`, `Задача 51 (запас). Проверь карточку государства на внутренние противоречия: правитель, форма власти, вера, числа (население, войско, флот), даты, имена, ссылки на соседей. Ответ — таблица: | Поле | Что не так | Как поправить | Уверенность (высокая/средняя/низкая) |. Если всё сходится — напиши «Противоречий нет». Ничего не выдумывай, только по данным ниже.

## Карточка
${card}

## Люди страны
${people || '—'}`, '51')
    actions.push(`запас: сверка ${b.name} → ${W}`)
  }
  // задача 64 — контент: полные биографии людей династий (body короче 200 знаков), по одному дому, до 6 человек в письме
  const byId = new Map(world.entries.map((e) => [e.id, e]))
  const houseSize = {}
  stock.биоОтправлено ||= []
  const sent = new Set(stock.биоОтправлено)
  const thin = world.entries.filter((e) => e.kind === 'character' && String(e.base.body || '').length < 200 && !sent.has(e.id))
  // люди без дома идут пачками по стране
  const group = (e) => (byId.has(e.base.links?.dynasty) ? e.base.links.dynasty : 'страна ' + (e.base.tags?.[0] || '—'))
  for (const e of thin) houseSize[group(e)] = (houseSize[group(e)] ?? 0) + 1
  thin.sort((a, b) => houseSize[group(b)] - houseSize[group(a)] || group(a).localeCompare(group(b)) || a.id.localeCompare(b.id))
  let at = 0
  const nm = (id) => byId.get(id)?.base.name
  for (let n = 0; W !== 'OpenRouter' && n < Math.min(8, N) && !stock.очередь.length && at < thin.length; n++) {
    const hid = group(thin[at]), house = byId.get(hid)?.base ?? { name: hid.slice(7), tags: [hid.slice(7)], body: world.states.find((x) => x.base.name === hid.slice(7))?.base.summary }
    const batch = []
    while (batch.length < 6 && at < thin.length && group(thin[at]) === hid) batch.push(thin[at++])
    const kids = (id) => world.entries.filter((e) => e.base.links?.father === id || e.base.links?.mother === id).map((e) => e.base.name).join(', ')
    const text = batch.map((e) => { const b = e.base, l = b.links || {}; return `### ${e.id}\nимя: ${b.name}\n` + [b.title && `титул: ${b.title}`, ...Object.entries(b.props || {}).map(([k, v]) => `${k}: ${v}`), l.father && `отец: ${nm(l.father)}`, l.mother && `мать: ${nm(l.mother)}`, l.spouse && `супруг(а): ${nm(l.spouse)}`, kids(e.id) && `дети: ${kids(e.id)}`, b.body && `сейчас: ${b.body}`].filter(Boolean).join('\n') }).join('\n\n')
    if (!dry) send('Директор', W, `Биографии: ${house.name} (${batch.length})`, `Задача 64 (контент). Напиши полные биографии людей: «${house.name}» (${(house.tags || []).join(', ')}). Мир — средневековое фэнтези Gleuderoff, пиши по-русски, без английских слов.
Для каждого человека — 3–5 предложений (500–800 знаков): характер, чем запомнился, главный поступок или беда, как жил и умер (если умер), что о нём говорят в доме. Строго держись данных ниже: не меняй имена, годы, титулы, родство и расу, не придумывай новых жён, детей и войн с названиями. Можно придумать бытовые черты, привычки, прозвища, слухи. Живым (нет даты смерти) не приписывай смерть. Не пиши допущений, оснований и примечаний.
Формат ответа — только так, ничего больше:
### id
текст биографии

## Дом
${String(house.body || house.summary || '').slice(0, 1200)}

## Люди
${text}`, '64')
    if (!dry) stock.биоОтправлено.push(...batch.map((e) => e.id))
    actions.push(`запас: биографии ${house.name} (${batch.length}) → ${W}`)
  }
  // государства кончились — сверяем людей: по 10 карточек персонажей одной страны в письме (задача 53)
  if (thin.length && W !== 'OpenRouter') { if (!dry) fs.writeFileSync(STOCK, JSON.stringify(stock, null, 1) + '\n'); return }
  const lands = new Set(world.states.map((x) => x.base.name))
  const chars = world.entries.filter((e) => e.kind === 'character' && lands.has(e.base.tags?.[0])).sort((a, b) => String(a.base.tags?.[0] || '').localeCompare(String(b.base.tags?.[0] || '')) || a.id.localeCompare(b.id))
  stock.людиСдвиг ||= 0
  for (let n = 0; n < N && !stock.очередь.length && stock.людиСдвиг < chars.length; n++) {
    const land = chars[stock.людиСдвиг].base.tags?.[0] || '—'
    const batch = []
    while (batch.length < 10 && stock.людиСдвиг < chars.length && (chars[stock.людиСдвиг].base.tags?.[0] || '—') === land) batch.push(chars[stock.людиСдвиг++])
    const text = batch.map((e) => `### ${e.base.name} (${e.id})\n` + [e.base.title && `титул: ${e.base.title}`, ...Object.entries(e.base.props || {}).map(([k, v]) => `${k}: ${v}`), e.base.summary && `кратко: ${String(e.base.summary).slice(0, 600)}`, e.base.description && `описание: ${String(e.base.description).slice(0, 900)}`].filter(Boolean).join('\n')).join('\n\n')
    if (!dry) send('Директор', W, `Сверка людей: ${land} (${batch.length})`, `Задача 53 (запас). Проверь карточки людей страны «${land}» на противоречия: возраст и даты, родство, должность и титул, раса и пол, место жительства, повторы имён, расхождения между «кратко» и «описанием». Ответ — таблица: | Персонаж (id) | Что не так | Как поправить | Уверенность |. Если всё сходится — «Противоречий нет». Ничего не выдумывай, только по данным ниже.\n\n${text}`, '53')
    actions.push(`запас: люди ${land} (${batch.length}) → ${W}`)
  }
  if (!dry) fs.writeFileSync(STOCK, JSON.stringify(stock, null, 1) + '\n')
}

export function pass() {
  const mail = allMail(), who = presence(), done = new Set(mail.filter((m) => m.статус === 'готово').map((m) => m.id))
  const actions = []
  // 1) отложенные письма
  for (const m of mail.filter((m) => m.статус === 'ждёт')) {
    const deps = String(m.ждёт || '').split(/[,\s]+/).filter(Boolean)
    if (deps.every((d) => done.has(d) || [...done].some((x) => x.startsWith(d + "-")))) {
      edit(m.id, (t) => t.replace(/^статус:.*$/m, 'статус: новое'))
      journal(m.id, 'всё, чего ждало письмо, готово — письмо открыто')
      actions.push(`открыто ${m.id} (${m.кому}): ${m.тема}`)
      m.статус = 'новое'
    }
  }
  // 2) переназначение
  const queue = (w) => mail.filter((m) => m.кому === w && m.статус === 'новое').length
  const given = {}
  for (const m of mail.filter((m) => m.статус === 'новое' && who[m.кому] && !who[m.кому].online && !m.только)) {
    const from = m.кому
    const sub = who[from].subs.find((s) => who[s]?.online && queue(s) + (given[s] || 0) < 3 && (given[s] || 0) < 2)
    if (!sub) continue
    given[sub] = (given[sub] || 0) + 1
    edit(m.id, (t) => t.replace(/^кому:.*$/m, `кому: ${sub}`) + `\n_Диспетчер, ${now()}: ${from} не в сети (${who[from].why}) — письмо передано ${sub}._\n`)
    journal(m.id, `${from} не в сети — передано ${sub}`)
    actions.push(`${m.id}: ${from} → ${sub} (${m.тема})`)
  }
  try { refill(mail, who, actions); refill(mail, who, actions, 'GeminiAPI', 6); refill(mail, who, actions, 'OpenRouter', 3) } catch (e) { actions.push('запас: ' + e.message) }
  const report = {
    время: new Date().toISOString(),
    работники: Object.fromEntries(Object.entries(who).map(([k, v]) => [k, { вСети: v.online, почему: v.why, роль: v.role, очередь: queue(k), занят: v.busy, делаю: v.doing }])),
    ждут: mail.filter((m) => m.статус === 'ждёт').map((m) => ({ id: m.id, кому: m.кому, тема: m.тема, ждёт: m.ждёт })),
    сделано: actions,
  }
  const prev = (() => { try { return JSON.parse(fs.readFileSync(OUT, 'utf8')) } catch { return {} } })()
  report.история = [...actions.map((a) => `${now().slice(5, 16).replace('T', ' ')} ${a}`), ...(prev.история || [])].slice(0, 40)
  if (!dry) fs.writeFileSync(OUT, JSON.stringify(report, null, 2) + '\n')
  return report
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const run = () => { try { const r = pass(); if (r.сделано.length || dry) console.log(now(), r.сделано.join('\n') || 'нечего делать', dry ? JSON.stringify(r.работники, null, 1) : '') } catch (e) { console.error(now(), e.message) } }
  run()
  if (!process.argv.includes('--once') && !dry) setInterval(run, 5 * 60_000)
}
