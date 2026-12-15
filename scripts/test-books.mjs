// Проверка книг и документов: node scripts/test-books.mjs (после шага books)
import { readFileSync } from 'fs'
const w = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const notes = w.entries.filter((e) => e.kind === 'note' && e.base.body)
const by = (d) => notes.filter((e) => e.base.props?.doc === d)
let bad = 0
const check = (ok, msg) => {
  if (!ok) {
    bad++
    console.log('✗', msg)
  }
}
const live = w.states.filter((s) => !String(s.id).startsWith('hist-') && s.base.laws)
check(by('codex').length === live.length, `кодексов ${by('codex').length}, государств с законами ${live.length}`)
check(by('decree').length >= 30, `указов мало: ${by('decree').length}`)
const tr = by('treaty')
check(tr.length >= 10 && tr.length <= 20, `договоров ${tr.length} (нужно 10–20)`)
check(tr.every((e) => e.base.props.state && e.base.props.state2 && e.base.props.signs.split(';').length === 2), 'договор без сторон или подписей')
check(by('textbook').length >= 14, `учебников ${by('textbook').length}`)
const withSecret = notes.filter((e) => e.base.secret)
check(withSecret.length >= 5, `документов с тайной ${withSecret.length}`)
// тайны не должны попадать в открытый текст
for (const e of notes) for (const s of withSecret) if (e.id !== s.id && s.base.secret.length > 60 && e.base.body.includes(s.base.secret.slice(0, 60))) check(false, `тайна ${s.id} просочилась в ${e.id}`)
for (const e of by('textbook')) {
  check(!/\*\*Тайна|на самом деле/i.test(e.base.body), `в учебнике ${e.id} осталась тайна`)
  check(/\n# Глава II\./.test(e.base.body) && /\| Год \|/.test(e.base.body), `в учебнике ${e.id} нет глав или таблицы лет`)
}
for (const e of notes) check(!/черновик/i.test(e.base.body), `«черновик» в ${e.id}`)
const dup = new Map()
for (const e of notes) dup.set(e.base.name, (dup.get(e.base.name) ?? 0) + 1)
check([...dup.values()].every((n) => n === 1), 'одинаковые названия: ' + [...dup].filter(([, n]) => n > 1).map(([k]) => k).join('; '))
console.log(`Учебников ${by('textbook').length}, кодексов ${by('codex').length}, указов ${by('decree').length}, договоров ${tr.length}, писем ${by('letter').length}; ${bad ? bad + ' ошибок' : 'всё хорошо'}`)
process.exit(bad ? 1 : 0)
