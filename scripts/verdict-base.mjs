// База вердиктов для облачных чатов: отдельное ЗАКРЫТОЕ хранилище (по умолчанию E:/gleuderoff-verdicts).
//   node scripts/verdict-base.mjs            — обновить мир, лор стран, правила и инструмент (приказы не трогает)
//   node scripts/verdict-base.mjs принять    — забрать вердикты всех чатов в мир мастера и отметить принятыми
// Устройство: scripts/verdicts/CLAUDE.md и v.mjs. Коммит и отправка в той папке — отдельно, руками.
import { buildSync } from 'esbuild'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fullLog } from './player/log.mjs'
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

const WORLD = process.env.WORLD ?? 'resources/default-world/world.json', w = JSON.parse(readFileSync(WORLD, 'utf8')), P = w.vpi?.date ?? w.calendar.present, year = (d) => d == null ? '' : d >= 0 ? Math.floor(d / 500) + 1 : Math.floor(d / 500)
w.vpiLog = fullLog(w) // база закрытая: судьям нужны полные вердикты прошлых ходов
const live = w.states.filter((s) => s.to == null && (s.from == null || s.from <= P)).sort((a, b) => a.base.name.localeCompare(b.base.name, 'ru')), names = live.map((s) => s.base.name), by = new Map(w.entries.map((e) => [e.id, e]))
buildSync({ entryPoints: ['scripts/vpi/vpi.mts'], bundle: true, platform: 'node', format: 'esm', minify: true, outfile: OUT + '/vpi.mjs', logLevel: 'error' })
put('мир.json.gz', gzipSync(JSON.stringify(w), { level: 9 })); put('страны.json', JSON.stringify(names, null, 1) + '\n')
rmSync(OUT + '/страны', { recursive: true, force: true })
const cut = (t, n) => { t = String(t ?? '').trim(); if (t.length <= n) return t; const c = t.slice(0, n), i = Math.max(c.lastIndexOf('. '), c.lastIndexOf('\n')); return c.slice(0, i > n / 2 ? i + 1 : n) + ' …' }
const F = { fullName: 'Полное имя', motto: 'Девиз', government: 'Строй', rulerTitle: 'Титул правителя', ideology: 'Идеи', religion: 'Вера', population: 'Население', culture: 'Народ', languages: 'Языки', economy: 'Хозяйство', army: 'Войско', navy: 'Флот', diplomacy: 'Дипломатия', laws: 'Законы' }
const TREE = { знают: 'знают', осваивают: 'осваивают', тайна: 'тайна (только мастеру)', отвергли: 'отвергли', запрет: 'под запретом' }, SPHERE = { 'magic-charms': 'обереги', 'magic-wild': 'дикая магия', 'magic-runes': 'руны', 'magic-service': 'маги на службе', 'magic-circles': 'Круги', 'magic-wards': 'защитные чары', 'magic-state': 'магия как опора власти', 'magic-rule': 'власть магов' }
const magic = (s) => { const t = s.base.tech, m = JSON.stringify(t ?? {}).match(/"magic":(\d)/)?.[1]; return m == null ? '' : `\n**Магия, уровень ${m} из 5.** ${Object.entries(SPHERE).map(([k, n]) => { const x = t.tree?.[k]; return x && TREE[x.s] ? `${n}: ${TREE[x.s]}${x.how ? ` (${x.how})` : ''}` : '' }).filter(Boolean).join('; ')}\n\n**Ремёсла и Дака:** ${t.note ?? '—'}\n` }
for (const s of live) {
  const n = s.base.name, own = w.entries.filter((e) => (e.base.tags ?? []).includes(n) || Object.values(e.base.props ?? {}).includes(n)), kind = (k) => own.filter((e) => e.kind === k), article = `src/renderer/src/articles/${readdirSync('src/renderer/src/articles').find((f) => s.id.startsWith(f.replace('.md', ''))) ?? '-'}`
  const alive = kind('character').filter((e) => (e.from == null || e.from <= P) && (e.to == null || e.to > P)), dead = kind('character').filter((e) => e.to != null && e.to <= P)
  const sec = (e) => { const x = e.secret ?? e.base.secret ?? e.base.props?.secret; return x ? `\n  **Тайна:** ${x}` : '' }
  // склад персонажа: пять качеств, сильная сторона, слабость и примета (docs/склад-персонажа.md)
  const DOM = { Т: 'тело', Р: 'рука', У: 'ум', С: 'слово', В: 'воля' }
  const sheet = ({ base: { sheet: s, omen } }) => { if (!s) return ''; const h = s.hero ?? {}, m = h.meter; return `\n  _Черты (1–10): ${(s.stats ?? []).map(([q, d, v]) => `${q} ${v} (${DOM[d]})`).join('; ')}._${s.edge ? ` Сила «${s.edge[0]}»: ${s.edge[1]} Слабость «${s.flaw[0]}»: ${s.flaw[1]}` : ''}${h.ace ? `\n  **Козырь, раз в год, «${h.ace[0]}»:** ${h.ace[1]}` : ''}${m ? `\n  **Шкала «${m.name}» ${m.now} из ${m.max}:** ${m.how}. На краю: ${m.full}. Внимание: ${m.care}.` : ''}${h.trace ? `\n  **След в стране:** ${h.trace}` : ''}${h.path ? `\n  **Личный путь:** ${h.path.join('; ')} → ${h.reward}.` : ''}${h.mystery ? `\n  **Личная тайна:** ${h.mystery}` : ''}${omen ? ` Примета: ${omen}` : ''}` }
  const line = (e, k) => `- **${e.base.name}**${e.base.title ? `, ${e.base.title}` : ''}${e.kind === 'character' && e.from != null ? ` (р. ${year(e.from)})` : ''}. ${cut(e.base.body && e.base.body.length > (e.base.summary ?? '').length ? e.base.body.replace(/\s*\n+\s*/g, ' ').replace(/#+ /g, '') : e.base.summary, k)}${sheet(e)}${sec(e)}`
  const block = (t, list, k) => list.length ? `\n## ${t}\n${list.map((e) => line(e, k)).join('\n')}\n` : ''
  put(`страны/${n}.md`, `# ${n}\n\n${s.base.description ?? ''}\n\n${Object.entries(F).filter(([k]) => s.base[k]).map(([k, t]) => `**${t}:** ${s.base[k]}`).join('\n\n')}\n${magic(s)}${s.base.secret ? `\n**Тайна (только мастеру):** ${s.base.secret}\n` : ''}
## Силы\n${(s.factions ?? []).map((f) => `- **${f.name}** (${f.influence} %), ведёт ${by.get(f.leader)?.base.name ?? f.leader ?? '—'}. ${f.ideology ?? ''} ${f.description ?? ''}`).join('\n') || '—'}
${existsSync(article) ? '\n## Статья о стране\n' + readFileSync(article, 'utf8').replace(/^---[\s\S]*?\n---\r?\n/, '').replace(/!\[.*?\]\(.*?\)\r?\n?/g, '').replace(/^## /gm, '### ').trim() + '\n' : ''}${block('Органы и ордена', kind('organization'), 2500)}${block('Законы и заметки', kind('note'), 1800)}${block('Живые люди', alive, 420)}${block('Дома', kind('dynasty'), 450)}${block('События', kind('event'), 700)}${block('Реликвии', kind('artifact'), 400)}${dead.length ? `\n## Умершие\n${dead.map((e) => `- ${e.base.name}, ${e.base.title ?? ''} (${year(e.from)}–${year(e.to)})`).join('\n')}\n` : ''}`)
}
// Общий лор: чат страны обязан знать не только себя, но и весь мир
{
  const one = (t, n) => cut(String(t ?? '').replace(/\s*\n+\s*/g, ' ').replace(/#+ /g, '').replace(/\*\*/g, ''), n), of = (k) => w.entries.filter((e) => e.kind === k).sort((a, b) => a.base.name.localeCompare(b.base.name, 'ru')), hid = (e) => { const x = e.secret ?? e.base?.secret ?? e.base?.props?.secret; return x ? ` **Тайна:** ${one(x, 500)}` : '' }
  const books = w.entries.filter((e) => e.kind === 'note' && /^lore-book-(magic|chaos|light|dark|monstargs|requiem|mechanics)$/.test(e.id))
  put('лор/мир.md', `# Мир Gleuderoff\n\nGleuderoff — весь мир, Лора — один из его континентов. Идёт ${year(P)} год. Год длится 500 дней: пять месяцев по сто дней (Ячори, Фраул, Алпрас, Лаций, Драгос), неделя пять дней. Живых государств ${live.length}, власть у каждого своя.\n\n${readFileSync('docs/мир-сейчас.md', 'utf8').match(/\| Континент[\s\S]*?\n\n/)?.[0] ?? ''}
## Государства\n${live.map((s) => `- **${s.base.name}.** ${one(s.base.government, 130)} ${one(s.base.description, 230)}`).join('\n')}\n
## Веры\n${of('religion').map((e) => `- **${e.base.name}.** ${one(e.base.summary, 300)} ${one(e.base.body, 700)}${hid(e)}`).join('\n')}\n
## Народы\n${of('people').map((e) => `- **${e.base.name}.** ${one(e.base.summary, 120)} ${one(e.base.props?.features ?? e.base.body, 180)}`).join('\n')}\n`)
  put('лор/круги.md', `# Круги магии\n\nЧетыре школы магии всего мира. Правила самой магии — магия/судье.md. Строки «Тайна» игрокам не показывать.\n\n${['elements', 'light', 'dark', 'chaos'].map((k) => by.get('lore-circle-' + k)).filter(Boolean).map((e) => `## ${e.base.name}\n${e.base.body.replace(/^## /gm, '### ').replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1')}\n\nГлава: ${e.base.props.leader}. Людей: ${e.base.props.members}. Дом: ${e.base.props.headquarters}.\n\n**Тайна:** ${e.base.secret}`).join('\n\n')}\n\n## Люди\n${w.entries.filter((e) => /^lore-circle-|^lore-im-adelar-vik$/.test(e.id) && e.kind === 'character').map((e) => `- **${e.base.name}**, ${e.base.title}. ${e.base.body} **Тайна:** ${e.base.secret}`).join('\n')}\n`)
  put('лор/боги.md', `# Боги\n\n${of('god').map((e) => `## ${e.base.name}\n${e.base.title ?? ''}. ${one(e.base.summary, 400)} ${one(e.base.body, 900)}\n\nОбласть: ${e.base.props?.domains ?? '—'}. Культ: ${one(e.base.props?.cult, 400) || '—'}${hid(e)}`).join('\n\n')}\n`)
  put('лор/летопись.md', `# Летопись мира\n\nВсе события по годам. Тайны только для мастера.\n\n${w.entries.filter((e) => e.kind === 'event' && e.from != null && e.from <= P).sort((a, b) => a.from - b.from).map((e) => `- **${year(e.from)}** ${e.base.name}. ${one(e.base.summary || e.base.body, year(e.from) >= 960 ? 320 : 170)}${hid(e)}`).join('\n')}\n`)
  put('лор/книги.md', `# Книги мира\n\n${books.map((e) => `# ${e.base.name}\n\n${String(e.base.body ?? '').replace(/^# /gm, '## ')}`).join('\n\n---\n\n')}\n`)
}
const agent = readFileSync('.claude/agents/vpi-strana.md', 'utf8')
put('правила/действия.md', '# Действия вердикта\n\nПроверяются командой `node v.mjs проба вердикт.json`.\n\n' + (agent.slice(agent.indexOf('## Действия (actions)'), agent.indexOf('## Правила')) + agent.slice(agent.indexOf('## Изобретения'))).replaceAll('node scripts/vpi.mjs', 'node v.mjs'))
for (const [f, t] of [['впи-армия', 'армия'], ['впи-экономика', 'экономика'], ['впи-рынок-и-дипломатия', 'рынок-и-дипломатия'], ['склад-персонажа', 'склад-персонажа']]) copyFileSync(`docs/${f}.md`, `${OUT}/правила/${t}.md`)
copyFileSync('docs/анкеты/принятие-анкеты.md', OUT + '/правила/принятие-анкеты.md'); copyFileSync(SRC + 'слог.md', OUT + '/правила/слог.md'); copyFileSync(SRC + 'отыгрыш.md', OUT + '/правила/отыгрыш.md'); copyFileSync(SRC + 'строгость.md', OUT + '/правила/строгость.md'); copyFileSync(SRC + 'цены.md', OUT + '/правила/цены.md'); copyFileSync(SRC + 'CLAUDE.md', OUT + '/CLAUDE.md'); copyFileSync(SRC + 'v.mjs', OUT + '/v.mjs')
put('.gitignore', '.cache/\nвердикт.json\nпост.json\nмагия/страница.html\n'); put('.gitattributes', '* text=auto eol=lf\n*.gz binary\n'); put('.claude/settings.json', JSON.stringify({ model: 'sonnet', permissions: { allow: ['Bash(node:*)', 'Bash(git:*)', 'Read', 'Write', 'Edit', 'Glob', 'Grep'] } }, null, 1) + '\n')
if (!existsSync(OUT + '/принято.json')) put('принято.json', '[]\n')
const url = (t) => `https://claude.ai/code?repositories=${encodeURIComponent(REPO)}&prompt=${encodeURIComponent(t)}`
put('README.md', `# Вердикты Gleuderoff\n\nНажмите на страну: откроется новый чат этой страны, останется отправить первое сообщение. Дальше в тот же чат вставляйте приказы. На одну страну нужен один чат.\n\n**[Директор](https://claude.ai/code?repositories=mak71m10%2Fgleuderoff-verdicts,mak71m10%2FGleuderoff-&prompt=%D0%94%D0%B8%D1%80%D0%B5%D0%BA%D1%82%D0%BE%D1%80)**: чат с директором с телефона, компьютер не нужен. Он знает мир, правила и все дела проекта.\n\n**[Сводка всех стран](${url('Сводка')})**\n\n**[Обычный персонаж](${url('Персонаж: ИМЯ. Страна: СТРАНА.')})**: впишите имя и страну, ниже вставьте анкету. Дальше в тот же чат вставляйте посты из личных сообщений. На одного персонажа нужен один чат.\n\n## Страны\n\n${live.map((s) => `- [${s.base.name}](${url(`${s.base.name}. Это чат этой страны.`)})`).join('\n')}\n`)
console.log(`база: ${OUT}, стран ${live.length}, мир v${w.version}, архив ${(readFileSync(OUT + '/мир.json.gz').length / 1e6).toFixed(1)} МБ`)
