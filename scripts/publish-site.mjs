// Быстрая выкладка out-site: сравнивает файлы с веткой gh-pages и отправляет только изменённые.
//   node scripts/publish-site.mjs [--dry]
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const OUT = 'out-site', dry = process.argv.includes('--dry'), big = { maxBuffer: 1 << 28 }
for (const f of ['index.html', 'igra/index.html', 'start/index.html', '.nojekyll']) if (!existsSync(join(OUT, f))) throw Error('В сборке нет ' + f)
const url = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim(), dir = mkdtempSync(join(tmpdir(), 'gl-fast-'))
const git = (a, o = {}) => execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'core.quotepath=false', '-c', 'http.postBuffer=1048576000', ...a], { encoding: 'utf8', ...big, ...o, env: { ...process.env, GIT_DIR: join(dir, '.git'), ...o.env } })
// запасной адрес обновлений по сети: копия ветки obnovleniya (scripts/push-update.mjs) лежит на самом сайте
rmSync(join(OUT, 'obnovleniya'), { recursive: true, force: true })
if (execFileSync('git', ['ls-remote', '--heads', url, 'obnovleniya'], { encoding: 'utf8' }).trim()) {
  execFileSync('git', ['-c', 'core.autocrlf=false', 'clone', '-q', '--depth', '1', '-b', 'obnovleniya', url, join(OUT, 'obnovleniya')])
  for (const f of ['.git', '.gitattributes']) rmSync(join(OUT, 'obnovleniya', f), { recursive: true, force: true })
}
try {
  execFileSync('git', ['clone', '-q', '--filter=blob:none', '--no-checkout', '--depth', '1', '-b', 'gh-pages', url, dir])
  const old = new Map(git(['ls-tree', '-r', '-z', 'HEAD']).split('\0').filter(Boolean).map((l) => { const [m, p] = l.split('\t'); return [p, m.split(' ')[2]] }))
  const names = readdirSync(OUT, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => join(d.parentPath, d.name).slice(OUT.length + 1).replaceAll('\\', '/'))
  const now = new Map(); let i = 0
  await Promise.all(Array.from({ length: 12 }, async () => { while (i < names.length) { const n = names[i++], b = await readFile(join(OUT, n)); now.set(n, createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex')) } }))
  const add = names.filter((n) => old.get(n) !== now.get(n)), del = [...old.keys()].filter((n) => !now.has(n))
  console.log(`файлов ${names.length}, изменено ${add.length}, убрано ${del.length}`, add.slice(0, 8), del.slice(0, 5))
  if (!dry && add.length + del.length) {
    git(['read-tree', 'HEAD'])
    if (add.length) git(['hash-object', '-w', '--no-filters', '--stdin-paths'], { input: add.map((n) => join(process.cwd(), OUT, n).replaceAll('\\', '/')).join('\n') + '\n' })
    git(['update-index', '-z', '--index-info'], { input: [...add.map((n) => `100644 ${now.get(n)}\t${n}\0`), ...del.map((n) => `0 ${'0'.repeat(40)}\t${n}\0`)].join('') })
    const tree = git(['write-tree', '--missing-ok']).trim(), who = { GIT_AUTHOR_NAME: 'Gleuderoff', GIT_AUTHOR_EMAIL: 'gleuderoff@users.noreply.github.com', GIT_COMMITTER_NAME: 'Gleuderoff', GIT_COMMITTER_EMAIL: 'gleuderoff@users.noreply.github.com' }
    const c = git(['commit-tree', tree, '-p', 'HEAD', '-m', 'Сайт мира'], { env: who }).trim()
    git(['push', '-q', 'origin', `${c}:refs/heads/gh-pages`]); console.log('отправлено', c.slice(0, 9))
  }
} finally { rmSync(dir, { recursive: true, force: true }) }
