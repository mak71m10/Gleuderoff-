// node scripts/turn-close.mjs — после «принять» и «ход»: убрать из открытого мира приказы, личные ответы и заметки мастера.
// Полные записи уходят в закрытую базу (журнал.json), в мире остаются общие строки. Запускать перед коммитом мира.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { LOG, splitLog } from './player/log.mjs'

const F = process.env.WORLD ?? 'resources/default-world/world.json', w = JSON.parse(readFileSync(F, 'utf8'))
const [open, full] = splitLog(w.vpiLog)
const old = existsSync(LOG) ? JSON.parse(readFileSync(LOG, 'utf8')) : [], ids = new Set(full.map((x) => x.id))
writeFileSync(LOG, JSON.stringify([...old.filter((x) => !ids.has(x.id)), ...full], null, 1) + '\n')
w.vpiLog = open
// назначение тайных трат видно только в закрытом журнале
const HID = /канцеляри|лазутч|разведк|осадн|пушек|шпион|подкуп|тайн|розыск|письмо канцлера/i
let n = 0
const wash = (o) => { if (Array.isArray(o)) return o.forEach(wash); if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (k === 'note' && typeof o[k] === 'string' && HID.test(o[k])) { o[k] = 'прочие дела двора'; n++ } else wash(o[k]) } }
for (const s of w.states) wash((s.base.econ?.journal ?? []).filter((x) => x.date >= 504500))
wash((w.relations ?? []).filter((x) => x.source === 'master'))
console.log(`строк в журнале мира: ${open.length}, полных записей ушло в базу: ${full.length}, заметок убрано: ${n}`)
writeFileSync(F, JSON.stringify(w, null, 1))
