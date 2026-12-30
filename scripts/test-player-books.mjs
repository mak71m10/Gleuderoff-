// node scripts/test-player-books.mjs — книги игроков: ничего тайного в общих, свои уставы только своим, запретное лишь по решению мастера
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { HIDDEN } from './player/secrets.mjs'
import { access, isBook, playerBooks, tidy } from './player/books.mjs'

const w = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const { open, own } = playerBooks(w, w.entries.filter((e) => e.kind === 'event')), ids = new Set(open.map((e) => e.id))
const text = open.map((e) => JSON.stringify(e)).join('\n')
for (const e of w.entries.filter(isBook)) assert.equal(ids.has(e.id), access(e) === 'all', e.base.name)
assert.ok(ids.has('lore-book-history') && ids.has('lore-doc-treaty-r4') && open.length > 200)
assert.ok(!/Тайна:|тайного общества|тайные общества|Тело Гидры|Литейн\S+ ложа/.test(text), 'в общих книгах осталась тайна')
for (const e of open) if (/^lore-book/.test(e.id)) for (const l of e.base.body.split('\n')) assert.ok(!HIDDEN.test(l) && !/^(-\s*)?\*\*\s*10[1-9]\d(?!\d)|^\|\s*\**10[1-9]\d(?!\d)/.test(l), `${e.base.name}: ${l.slice(0, 120)}`)
for (const e of [...w.entries, ...w.states]) if (e.base.secret?.length > 40) assert.ok(!text.includes(JSON.stringify(e.base.secret.slice(5, 60)).slice(1, -1)), 'тайна: ' + e.base.name)
const gidra = w.states.find((s) => s.base.name === 'Гидра').id, nox = w.states.find((s) => s.base.name === 'Ноксворд').id
assert.ok(own(gidra, w.entries.filter((e) => e.base.tags?.includes('Гидра'))).length >= 3)
assert.deepEqual(own(nox, []), [])
assert.deepEqual(playerBooks({ ...w, known: { [nox]: ['lore-book-dark'] } }, []).own(nox, []).map((e) => e.id), ['lore-book-dark'])
assert.equal(tidy('# А\n## Б\n\n## В\nтекст\n# Г'), '# А\n\n## В\nтекст')
console.log(`книги: общих ${open.length}, тайн нет, свои и выданные доходят до своей страны`)
