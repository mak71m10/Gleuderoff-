// Вносит docs/правки-мира/статьи-казны.txt в econ.special стран (повторный запуск ничего не удваивает).
import { readFileSync, writeFileSync } from 'node:fs'
const F = 'resources/default-world/world.json'
const w = JSON.parse(readFileSync(F, 'utf8'))
let st, n = 0
for (const [i, raw] of readFileSync('docs/правки-мира/статьи-казны.txt', 'utf8').split(/\r?\n/).entries()) {
  const l = raw.trim()
  if (!l || /^# /.test(l)) continue
  if (l.startsWith('## ')) { st = w.states.find((s) => s.base.name === l.slice(3)); if (!st?.base.econ) throw Error('нет страны: ' + l); continue }
  const e = st.base.econ
  let m
  if ((m = l.match(/^казна (\d+)$/))) { e.treasury = +m[1]; continue }
  m = l.match(/^([+\-=])(\d+) \| ([^|]+?)(?: \| (.+))?$/)
  if (!m) throw Error(`строка ${i + 1}: ${l}`)
  const list = (e.special ??= []), old = list.find((x) => x.name === m[3])
  if (m[1] === '=') { if (!old) throw Error(`${st.base.name}: нет статьи «${m[3]}»`); old.amount = +m[2]; continue }
  if (m[1] === '-' && /дан/i.test(m[3])) throw Error('слово «дан…» в расходе отключает расчёт дани: ' + m[3])
  const item = { name: m[3], kind: m[1] === '+' ? 'income' : 'expense', amount: +m[2], text: m[4] }
  if (old) Object.assign(old, item); else list.push(item)
  n++
}
// повторы в бедах и сильных сторонах
let dup = 0
for (const s of w.states) for (const k of ['troubles', 'strengths']) { const a = s.base.econ?.[k]; if (a) { const u = [...new Set(a)]; dup += a.length - u.length; s.base.econ[k] = u } }
writeFileSync(F, JSON.stringify(w, null, 1) + '\n')
console.log(`статей: ${n}, убрано повторов: ${dup}`)
