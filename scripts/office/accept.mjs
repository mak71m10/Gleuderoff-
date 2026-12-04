// Приёмка без автора и без браузера: одна команда, короткий итог (по строке на проверку).
//   node scripts/office/accept.mjs          — всё, кроме проверки всех городов
//   node scripts/office/accept.mjs --cities — плюс city-check по всем планам (дольше)
// При провале печатает последние строки вывода этой проверки. Код выхода 1, если что-то не прошло.
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const steps = [['типы (tsc)', 'npx', ['tsc', '--noEmit', '-p', 'tsconfig.json']]]
const cities = process.argv.includes('--cities')
// test-cities идёт 4+ минуты — только с --cities
for (const f of readdirSync(path.join(ROOT, 'scripts')).filter((n) => /^test-.*\.mjs$/.test(n) && (cities || n !== 'test-cities.mjs')).sort()) steps.push([f, 'node', [`scripts/${f}`]])
steps.push(['карточки стран (audit-countries)', 'node', ['scripts/audit-countries.mjs']])
if (cities) steps.push(['планы городов (city-check all)', 'node', ['scripts/city-check.mjs', 'all']])

let bad = 0
for (const [name, cmd, args] of steps) {
  const t = Date.now()
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 64 << 20 })
  const out = `${r.stdout || ''}${r.stderr || ''}`.trim().split('\n')
  const ok = r.status === 0
  if (!ok) bad++
  console.log(`${ok ? 'ок ' : 'ПРОВАЛ'} ${name} (${Math.round((Date.now() - t) / 1000)} с)${ok ? '' : '\n   ' + out.slice(-6).join('\n   ')}`)
}
console.log(bad ? `Итог: провалено ${bad} из ${steps.length}` : `Итог: всё прошло (${steps.length})`)
process.exit(bad ? 1 : 0)
