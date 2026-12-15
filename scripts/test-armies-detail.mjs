// Проверка шага armies-detail: у 19 стран есть армии, командиры живут в лоре, тонкие страны догнаны.
// Запуск: node scripts/test-armies-detail.mjs
import { readFileSync } from 'node:fs'
import { ARMIES } from './lore/ar-armies.mjs'

const world = JSON.parse(readFileSync(new URL('../resources/default-world/world.json', import.meta.url), 'utf8'))
let bad = 0
const check = (ok, text) => { if (!ok) { bad++; console.log('✗', text) } }

const NEED = ['62f11ff7-3', '941e230e-0', '3e8b9ab5-a', '9c957122-c', 'fb02d39d-8', '777bbad8-0', 'e441bcd4-9', '788ab1d7-c', 'cd845745-1', 'f9eb44a4-8',
  '55b59de9-b', '655f70b8-8', '3fbe8f15-b', 'acdf292d-2', 'bac2d79b-2', '8b65576c-5', '71ef8bad-1', '2432c539-b', 'fcd356cc-2']
const entries = new Map(world.entries.map((e) => [e.id, e]))
for (const id of NEED) {
  const state = world.states.find((s) => s.id === id)
  const mine = world.armies.filter((a) => a.stateId === id && a.id.startsWith('lore-army-vs-'))
  check(mine.length >= 1, `${state?.base.name ?? id}: нет армий`)
  for (const a of mine) {
    check(a.waypoints.length >= 2, `${a.id}: меньше двух остановок`)
    check(a.waypoints.every((w, i) => i === 0 || w.date > a.waypoints[i - 1].date), `${a.id}: даты не растут`)
  }
}

// командир — персонаж лора, и его имя есть в названии отряда
for (const [key, , title, cmdId] of ARMIES) {
  const e = entries.get(cmdId)
  check(e?.kind === 'character', `${key}: командир ${cmdId} не персонаж`)
  const surname = e?.base.name.split(' ').filter((w) => !/[«»(]/.test(w) && w.length > 3).pop()
  check(!e || title.includes(surname), `${key}: в названии нет фамилии командира ${e?.base.name}`)
}

// тонкие страны: персонажей по тегу не меньше порога, без повтора имён, тайны только в secret
const THIN = [['Семья Каяя', 12], ['Обливиум Каэлорум', 10], ['Ла Роше', 10], ['Рейх', 10]]
for (const [tag, min] of THIN) {
  const list = world.entries.filter((e) => e.kind === 'character' && (e.base.tags ?? []).includes(tag))
  check(list.length >= min, `${tag}: персонажей ${list.length} < ${min}`)
}
const names = new Map()
for (const e of world.entries.filter((e) => e.kind === 'character' && /^lore-(ky|obl|lrs|rh)-/.test(e.id))) {
  check(!names.has(e.base.name), `повтор имени: ${e.base.name} (${e.id} и ${names.get(e.base.name)})`)
  names.set(e.base.name, e.id)
  check(!/тайн|секрет/i.test(e.base.body ?? ''), `${e.id}: в открытом тексте слово «тайна/секрет»`)
}
// связи ведут на существующие записи
for (const e of world.entries.filter((e) => /^lore-(ky|obl|lrs|rh)-/.test(e.id)))
  for (const target of Object.values(e.base.links ?? {})) check(entries.has(target), `${e.id}: связь на несуществующий ${target}`)

console.log(bad ? `ПРОВАЛ: ${bad}` : `OK: ${NEED.length} стран с армиями, тонкие страны догнаны`)
process.exit(bad ? 1 : 0)
