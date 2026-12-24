// Память и состояние дел директора в закрытое хранилище, чтобы работать с телефона при выключенном компьютере.
// node scripts/director-cloud.mjs          → положить файлы
// node scripts/director-cloud.mjs забрать  → показать, что облачный директор дописал в своих ветках
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
const OUT = process.env.VERDICTS ?? 'E:/gleuderoff-verdicts', D = OUT + '/директор', MEM = homedir().replaceAll('\\', '/') + '/.claude/projects/E---------Gleuderoff/memory'
const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=off', '-C', OUT, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 }).trim()
git('fetch', '--all', '--prune', '--quiet')
const refs = git('for-each-ref', '--format=%(refname)', 'refs/remotes').split('\n').filter((r) => !r.endsWith('/HEAD'))
const fresh = refs.filter((r) => git('log', '--oneline', `HEAD..${r}`, '--', 'директор'))
if (process.argv[2] === 'забрать') {
  for (const r of fresh) console.log(`\n=== ${r}\n` + git('diff', `HEAD...${r}`, '--', 'директор'))
  if (!fresh.length) console.log('Из облака нового нет.')
  process.exit()
}
// облачные записи нельзя затереть: сначала их надо забрать и слить
if (fresh.length) { console.error('В облаке есть записи директора, сначала `забрать` и слить:\n' + fresh.join('\n')); process.exit(1) }
const secret = /(\bsk-[\w-]{16,}|\bgh[pousr]_\w{20,}|AIza[\w-]{20,}|vk1\.a\.|hf_\w{20,}|[\w.]+@gmail\.com|vk\.(ru|com)\/id\d+)/
mkdirSync(D + '/память', { recursive: true })
const files = readdirSync(MEM).filter((f) => f.endsWith('.md')).map((f) => [`${MEM}/${f}`, `память/${f}`])
files.push(['docs/handoff.md', 'handoff.md'], ['CLAUDE.md', 'CLAUDE-проекта.md'], ['scripts/verdicts/директор.md', 'README.md'], ['docs/офис/README.md', 'офис.md'])
for (const [from] of files) { const m = readFileSync(from, 'utf8').match(secret); if (m) { console.error('Похоже на ключ или личное, не копирую: ' + from); process.exit(1) } }
for (const [from, to] of files) copyFileSync(from, `${D}/${to}`)
if (!existsSync(D + '/сейчас.md')) writeFileSync(D + '/сейчас.md', '# Сейчас\n')
console.log(`директор: ${files.length} файлов в ${D}. Состояние дел в сейчас.md обнови руками, затем коммит и пуш базы.`)
