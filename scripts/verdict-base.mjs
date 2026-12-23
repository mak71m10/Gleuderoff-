// База вердиктов для облачных чатов: отдельное ЗАКРЫТОЕ хранилище (по умолчанию E:/gleuderoff-verdicts).
//   node scripts/verdict-base.mjs            — обновить мир, лор стран, правила и инструмент (приказы не трогает)
//   node scripts/verdict-base.mjs принять    — забрать вердикты всех чатов в мир мастера и отметить принятыми
// Устройство: scripts/verdicts/CLAUDE.md и v.mjs. Коммит и отправка в той папке — отдельно, руками.
import { buildSync } from 'esbuild'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
const OUT = process.env.VERDICTS ?? 'E:/gleuderoff-verdicts', REPO = 'mak71m10/gleuderoff-verdicts', SRC = 'scripts/verdicts/'
const put = (f, t) => { mkdirSync(`${OUT}/${f}`.replace(/\/[^/]*$/, ''), { recursive: true }); writeFileSync(`${OUT}/${f}`, t) }

if (process.argv[2] === 'принять') {
  const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=off', '-C', OUT, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 }).trim()
  git('fetch', '--all', '--prune', '--quiet')
  const done = new Set(JSON.parse(readFileSync(OUT + '/принято.json', 'utf8'))), files = new Map()
  for (const ref of git('for-each-ref', '--format=%(refname)', 'refs/remotes').split('\n').filter((r) => !r.endsWith('/HEAD'))) for (const p of git('ls-tree', '-r', '--name-only', ref, '--', 'приказы', 'ходы').split('\n').filter((x) => x.endsWith('.json') && !done.has(x))) { const v = JSON.parse(git('show', `${ref}:${p}`)); if (!files.has(p) || v.at > files.get(p).at) files.set(p, v) }
  const list = [...files].sort((a, b) => a[1].at < b[1].at ? -1 : 1), extra = process.argv.slice(3)
  for (const [p, v] of list) {
    const tmp = 'node_modules/.cache/verdict.json'; writeFileSync(tmp, JSON.stringify(v))
    const r = spawnSync(process.execPath, ['scripts/vpi.mjs', ...(p.startsWith('ходы/') ? ['ход', ...(v.until ? [v.until] : [])] : ['внести', tmp, '--мягко']), ...extra], { encoding: 'utf8', maxBuffer: 1 << 28 })
    console.log(`${r.status === 0 ? '✓' : '✗'} ${p}\n${(r.stdout + r.stderr).trim()}`); if (r.status !== 0) break
    if (!extra.includes('--проба')) { done.add(p); put('принято.json', JSON.stringify([...done], null, 1) + '\n') }
    put(p, JSON.stringify(v, null, 1) + '\n')
  }
  console.log(`вердиктов и ходов: ${list.length}. Дальше: обновить мир базы из мира мастера и отправить её на GitHub.`); process.exit()
}

const WORLD = process.env.WORLD ?? 'resources/default-world/world.json', w = JSON.parse(readFileSync(WORLD, 'utf8')), P = w.vpi?.date ?? w.calendar.present, year = (d) => d == null ? '' : Math.floor(d / 500)
const live = w.states.filter((s) => s.to == null && (s.from == null || s.from <= P)).sort((a, b) => a.base.name.localeCompare(b.base.name, 'ru')), names = live.map((s) => s.base.name), by = new Map(w.entries.map((e) => [e.id, e]))
buildSync({ entryPoints: ['scripts/vpi/vpi.mts'], bundle: true, platform: 'node', format: 'esm', minify: true, outfile: OUT + '/vpi.mjs', logLevel: 'error' })
put('мир.json.gz', gzipSync(JSON.stringify(w), { level: 9 })); put('страны.json', JSON.stringify(names, null, 1) + '\n')
rmSync(OUT + '/страны', { recursive: true, force: true })
const cut = (t, n) => { t = String(t ?? '').trim(); if (t.length <= n) return t; const c = t.slice(0, n), i = Math.max(c.lastIndexOf('. '), c.lastIndexOf('\n')); return c.slice(0, i > n / 2 ? i + 1 : n) + ' …' }
const F = { fullName: 'Полное имя', motto: 'Девиз', government: 'Строй', rulerTitle: 'Титул правителя', ideology: 'Идеи', religion: 'Вера', population: 'Население', culture: 'Народ', languages: 'Языки', economy: 'Хозяйство', army: 'Войско', navy: 'Флот', diplomacy: 'Дипломатия', laws: 'Законы' }
for (const s of live) {
  const n = s.base.name, own = w.entries.filter((e) => (e.base.tags ?? []).includes(n) || Object.values(e.base.props ?? {}).includes(n)), kind = (k) => own.filter((e) => e.kind === k), article = `src/renderer/src/articles/${readdirSync('src/renderer/src/articles').find((f) => s.id.startsWith(f.replace('.md', ''))) ?? '-'}`
  const alive = kind('character').filter((e) => (e.from == null || e.from <= P) && (e.to == null || e.to > P)), dead = kind('character').filter((e) => e.to != null && e.to <= P)
  const sec = (e) => { const x = e.secret ?? e.base.secret ?? e.base.props?.secret; return x ? `\n  **Тайна:** ${x}` : '' }
  const line = (e, k) => `- **${e.base.name}**${e.base.title ? `, ${e.base.title}` : ''}${e.kind === 'character' && e.from != null ? ` (р. ${year(e.from)})` : ''}. ${cut(e.base.body && e.base.body.length > (e.base.summary ?? '').length ? e.base.body.replace(/\s*\n+\s*/g, ' ').replace(/#+ /g, '') : e.base.summary, k)}${sec(e)}`
  const block = (t, list, k) => list.length ? `\n## ${t}\n${list.map((e) => line(e, k)).join('\n')}\n` : ''
  put(`страны/${n}.md`, `# ${n}\n\n${s.base.description ?? ''}\n\n${Object.entries(F).filter(([k]) => s.base[k]).map(([k, t]) => `**${t}:** ${s.base[k]}`).join('\n\n')}\n${s.base.secret ? `\n**Тайна (только мастеру):** ${s.base.secret}\n` : ''}
## Силы\n${(s.factions ?? []).map((f) => `- **${f.name}** (${f.influence} %), ведёт ${by.get(f.leader)?.base.name ?? f.leader ?? '—'}. ${f.ideology ?? ''} ${f.description ?? ''}`).join('\n') || '—'}
${existsSync(article) ? '\n## Статья о стране\n' + readFileSync(article, 'utf8').replace(/^---[\s\S]*?\n---\r?\n/, '').replace(/!\[.*?\]\(.*?\)\r?\n?/g, '').replace(/^## /gm, '### ').trim() + '\n' : ''}${block('Органы и ордена', kind('organization'), 2500)}${block('Законы и заметки', kind('note'), 1800)}${block('Живые люди', alive, 420)}${block('Дома', kind('dynasty'), 450)}${block('События', kind('event'), 700)}${block('Реликвии', kind('artifact'), 400)}${dead.length ? `\n## Умершие\n${dead.map((e) => `- ${e.base.name}, ${e.base.title ?? ''} (${year(e.from)}–${year(e.to)})`).join('\n')}\n` : ''}`)
}
const agent = readFileSync('.claude/agents/vpi-strana.md', 'utf8')
put('правила/действия.md', '# Действия вердикта\n\nПроверяются командой `node v.mjs проба вердикт.json`.\n\n' + (agent.slice(agent.indexOf('## Действия (actions)'), agent.indexOf('## Правила')) + agent.slice(agent.indexOf('## Изобретения'))).replaceAll('node scripts/vpi.mjs', 'node v.mjs'))
for (const [f, t] of [['впи-армия', 'армия'], ['впи-экономика', 'экономика'], ['впи-рынок-и-дипломатия', 'рынок-и-дипломатия']]) copyFileSync(`docs/${f}.md`, `${OUT}/правила/${t}.md`)
copyFileSync(SRC + 'слог.md', OUT + '/правила/слог.md'); copyFileSync(SRC + 'CLAUDE.md', OUT + '/CLAUDE.md'); copyFileSync(SRC + 'v.mjs', OUT + '/v.mjs')
put('.gitignore', '.cache/\nвердикт.json\n'); put('.gitattributes', '* text=auto eol=lf\n*.gz binary\n'); put('.claude/settings.json', JSON.stringify({ model: 'sonnet', permissions: { allow: ['Bash(node:*)', 'Bash(git:*)', 'Read', 'Write', 'Edit', 'Glob', 'Grep'] } }, null, 1) + '\n')
if (!existsSync(OUT + '/принято.json')) put('принято.json', '[]\n')
const url = (t) => `https://claude.ai/code?repositories=${encodeURIComponent(REPO)}&prompt=${encodeURIComponent(t)}`
put('README.md', `# Вердикты Gleuderoff\n\nНажмите на страну: откроется новый чат этой страны, останется отправить первое сообщение. Дальше в тот же чат вставляйте приказы. На одну страну нужен один чат.\n\n**[Сводка всех стран](${url('Сводка')})**\n\n${live.map((s) => `- [${s.base.name}](${url(`${s.base.name}. Это чат этой страны.`)})`).join('\n')}\n`)
console.log(`база: ${OUT}, стран ${live.length}, мир v${w.version}, архив ${(readFileSync(OUT + '/мир.json.gz').length / 1e6).toFixed(1)} МБ`)
