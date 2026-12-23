// База вердиктов Gleuderoff. Работает без основного проекта: нужен только Node 20+ и git.
//   node v.mjs старт "<страна>"             — свежие данные всех чатов, досье на сейчас, память страны
//   node v.mjs прогноз|поход|оценка|бой …   — расчёты (как в vpi.mjs, мир уже с учётом всех прошлых вердиктов)
//   node v.mjs проба <файл.json>            — примерить вердикт, ничего не записывая
//   node v.mjs готово <файл.json>           — проверить, записать в память страны, отправить в GitHub
//   node v.mjs сводка [--с 1010.1.1]        — общая сводка всех стран: сводки/<дата>.md
//   node v.mjs ход [до 1010.3.1]            — закончить месяц: общий для всех стран
//   node v.mjs страны                       — список стран; звёздочка — есть вердикты
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, statSync, rmSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
process.chdir(dirname(fileURLToPath(import.meta.url)))
const [cmd, ...rest] = process.argv.slice(2), WORLD = '.cache/world.json'
const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=off', ...a], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const tryGit = (...a) => { try { return git(...a) } catch { return null } }
const fail = (m) => { console.error('✗ ' + m); process.exit(1) }
const LIST = JSON.parse(readFileSync('страны.json', 'utf8'))
const country = (q = '') => { const n = q.trim().toLowerCase().replace(/ё/g, 'е'), f = (s) => s.toLowerCase().replace(/ё/g, 'е'); const hit = LIST.filter((s) => f(s) === n); const part = hit.length ? hit : LIST.filter((s) => f(s).includes(n)); if (!n || !part.length) fail(`нет страны «${q}». Список: node v.mjs страны`); if (part.length > 1) fail(`«${q}» — это ${part.join(' или ')}? Назовите точнее`); return part[0] }

/** приказы и ходы из всех веток: каждый чат пишет в свою ветку, а видят друг друга все */
function sync() {
  const online = tryGit('fetch', 'origin', '+refs/heads/*:refs/remotes/origin/*', '--prune', '--quiet') != null, files = new Map()
  const take = (path, text) => { try { const v = JSON.parse(text); if (!files.has(path) || v.at > files.get(path).at) files.set(path, v) } catch { console.error('пропущен испорченный файл', path) } }
  for (const ref of (tryGit('for-each-ref', '--format=%(refname)', 'refs/remotes') ?? '').split('\n').filter((r) => r && !r.endsWith('/HEAD')))
    for (const p of (tryGit('ls-tree', '-r', '--name-only', ref, '--', 'приказы', 'ходы') ?? '').split('\n').filter((x) => x.endsWith('.json'))) { const t = tryGit('show', `${ref}:${p}`); if (t) take(p, t) }
  for (const d of ['приказы', 'ходы']) if (existsSync(d)) for (const p of readdirSync(d, { recursive: true })) if (String(p).endsWith('.json')) { const f = join(d, String(p)).replace(/\\/g, '/'); take(f, readFileSync(f, 'utf8')) }
  const done = new Set(JSON.parse(readFileSync('принято.json', 'utf8')))
  return { online, all: [...files].map(([path, v]) => ({ path, ...v })).sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : a.path < b.path ? -1 : 1), done }
}
const HELP = {
  прогноз: `node v.mjs прогноз "Тоскана" tax '{"kind":"tax","role":"makers","level":"тяжёлые"}'  (тема и act — как в действии decision, правила/действия.md)`,
  поход: 'node v.mjs поход "<страна>" "<соединение>" "<цель>"', оценка: `node v.mjs оценка "<страна>" "<устав>" '{"armor":"mail"}'`,
  бой: `node v.mjs бой "<A>" "<B>" '{"aUnits":[…],"bUnits":[…],"place":"…"}'`, досье: 'node v.mjs досье "<страна>"' }
const NEED = { прогноз: 3, поход: 3, оценка: 2, бой: 2, досье: 1 }
const tool = (args, quiet) => { const r = spawnSync(process.execPath, ['vpi.mjs', ...args, '--world', WORLD], { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.status !== 0) { if (quiet) return null; fail((r.stderr || r.stdout || 'ошибка расчёта').trim().split('\n').filter((l) => l.length < 400 && !/^\s+at |^Node\.js|^file:|^\s*\^/.test(l)).slice(0, 6).join('\n').trim() || 'ошибка расчёта: проверьте аргументы') } return r.stdout.trim() }

/** мир = снимок + все вердикты и ходы по порядку; пересчёт только при переменах */
function world(state) {
  const { all, done } = state, todo = all.filter((x) => !done.has(x.path)), key = createHash('sha1').update(statSync('мир.json.gz').size + JSON.stringify(todo.map((x) => [x.path, x.at]))).digest('hex')
  if (existsSync(WORLD) && existsSync('.cache/key') && readFileSync('.cache/key', 'utf8') === key) return
  mkdirSync('.cache', { recursive: true }); writeFileSync(WORLD, gunzipSync(readFileSync('мир.json.gz')))
  const slips = []
  for (let i = 0; i < todo.length;) {
    if (todo[i].path.startsWith('ходы/')) { tool(['ход', ...(todo[i].until ? [todo[i].until] : []), '--без-копии']); i++; continue }
    const pack = []; while (i < todo.length && todo[i].path.startsWith('приказы/')) pack.push(todo[i++])
    writeFileSync('.cache/pack.json', JSON.stringify(pack)); slips.push(...tool(['внести', '.cache/pack.json', '--мягко', '--без-копии']).split('\n').filter((l) => l.startsWith('✗')))
  }
  writeFileSync('.cache/key', key)
  if (slips.length) console.log('При повторе не прошло (учтите в вердикте):\n' + slips.join('\n'))
}
const memory = (st, name) => st.all.filter((x) => x.path.startsWith(`приказы/${name}/`))
const show = (x) => `### ${x.title} (${x.когда ?? x.at.slice(0, 10)})\n**Приказ:** ${x.order}\n\n**Ответ игроку:** ${x.reply}\n\n**Для мастера:** ${x.verdict}\n${x.memory ? `\n**Помнить:** ${x.memory}\n` : ''}${x.changes?.length ? `\n**Внесено:** ${x.changes.join('; ')}\n` : ''}`
function push(paths, msg) {
  git('add', '--', ...paths); if (tryGit('diff', '--cached', '--quiet') == null) git('commit', '-q', '-m', msg)
  const br = git('rev-parse', '--abbrev-ref', 'HEAD')
  for (let i = 0; i < 4; i++) {
    if (tryGit('push', '-u', 'origin', 'HEAD') != null) return console.log(`✓ сохранено на GitHub (ветка ${br})`)
    if (tryGit('pull', '--rebase', '--quiet', 'origin', br) == null) tryGit('rebase', '--abort')
  }
  console.log('! Записано и закоммичено, но не отправлено на GitHub. Выполните: git push -u origin HEAD'); process.exitCode = 2
}
function read(file) {
  const v = JSON.parse(readFileSync(file ?? fail('укажите файл вердикта'), 'utf8')); v.state = country(v.state)
  for (const k of ['title', 'order', 'reply', 'verdict', 'public']) if (!String(v[k] ?? '').trim()) fail(`в вердикте пусто поле ${k}`)
  if (/тайна мастера|🔒/i.test(v.reply + v.public)) fail('в ответе игроку или в сводке пометка тайны: уберите тайное в verdict')
  if (v.reply.length < 1500 && (v.actions ?? []).length) console.log(`! ответ игроку короткий: ${v.reply.length} знаков, нужно 1500–4000 (слог.md)`)
  // кости бросаются один раз и остаются в файле: повтор мира даёт тот же исход
  for (const a of v.actions ??= []) { if (a.type === 'invent' && a.roll == null && !a.outcome) a.roll = 1 + Math.floor(Math.random() * 100); if (a.type === 'battle') a.seed ??= 1 + Math.floor(Math.random() * 1e6) }
  return v
}
const attempt = (v) => { mkdirSync('.cache', { recursive: true }); writeFileSync('.cache/try.json', JSON.stringify(v)); return tool(['внести', '.cache/try.json', '--проба']).split('\n').slice(1).filter(Boolean) }

if (cmd === 'старт') {
  const name = country(rest.join(' ')), st = sync(); world(st)
  const mem = memory(st, name), others = st.all.filter((x) => x.path.startsWith('приказы/') && x.state !== name && JSON.stringify([x.order, x.public, x.actions]).includes(name))
  console.log(`# ${name}\n${tool(['дата'])}${st.online ? '' : '\n! GitHub недоступен: данные других стран могут быть старыми'}\nЛор, люди и тайны: страны/${name}.md — прочитать перед первым вердиктом\n\n# Память страны: вердиктов ${mem.length}\n${mem.slice(-12).map(show).join('\n') || 'Приказов ещё не было.'}`)
  if (mem.length > 12) console.log(`Старые: папка приказы/${name}`)
  if (others.length) console.log('\n# Что о стране решили в других чатах\n' + others.slice(-15).map((x) => `- ${x.state}: ${x.public}`).join('\n'))
  writeFileSync('.cache/досье.md', tool(['досье', name])); console.log('\n# Досье на сейчас\nПрочитай целиком: .cache/досье.md')
} else if (['прогноз', 'поход', 'оценка', 'бой', 'досье'].includes(cmd)) { if (rest.length < NEED[cmd]) fail('как вызвать: ' + HELP[cmd]); world(sync()); console.log(tool([cmd, ...rest])) }
else if (cmd === 'проба') { world(sync()); console.log(attempt(read(rest[0])).join('\n') || 'Действий нет, вердикт только словами.') }
else if (cmd === 'готово') {
  const st = sync(); world(st); const v = read(rest[0]); v.changes = attempt(v); v.at = new Date().toISOString(); v.когда = tool(['дата']).replace(/^Дата игры: /, '')
  const n = memory(st, v.state).reduce((m, x) => Math.max(m, parseInt(x.path.split('/').pop(), 10) || 0), 0) + 1, path = `приказы/${v.state}/${String(n).padStart(3, '0')}.json`
  mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, JSON.stringify(v, null, 1) + '\n')
  if (rest[0].replace(/\\/g, '/') !== path) rmSync(rest[0], { force: true })
  console.log(`Записано: ${path}\n${v.changes.join('\n')}`); push([path], `${v.state}: ${v.title}`)
} else if (cmd === 'сводка') {
  const st = sync(), i = rest.indexOf('--с'), turns = st.all.filter((x) => x.path.startsWith('ходы/')), from = i >= 0 ? rest[i + 1] : turns.at(-1)?.at ?? '', by = new Map(); world(st)
  for (const x of st.all) if (x.path.startsWith('приказы/') && x.at > from) by.set(x.state, [...(by.get(x.state) ?? []), x])
  const day = new Date().toISOString().slice(0, 10), file = `сводки/${day}.md`, body = [...by].sort((a, b) => a[0].localeCompare(b[0], 'ru')).map(([s, l]) => `## ${s}\n${l.map((x) => x.public).join('\n\n')}`).join('\n\n')
  if (!by.size) { console.log('С прошлого хода вердиктов нет.'); process.exit() }
  mkdirSync('сводки', { recursive: true }); writeFileSync(file, `# Сводка: ${tool(['дата']).replace(/^Дата игры: /, '')}\n\n${body}\n`); console.log(readFileSync(file, 'utf8')); push([file], 'Сводка ' + day)
} else if (cmd === 'ход') {
  const st = sync(); world(st); const until = rest.find((x) => /^\d/.test(x)), at = new Date().toISOString(), file = `ходы/${at.slice(0, 19).replace(/[:T]/g, '-')}.json`
  console.log(tool(['ход', ...(until ? [until] : []), '--без-копии'])); rmSync('.cache/key', { force: true })
  mkdirSync('ходы', { recursive: true }); writeFileSync(file, JSON.stringify({ at, until }) + '\n'); push([file], 'Конец месяца')
} else if (cmd === 'страны') { const st = sync(); for (const s of LIST) { const n = memory(st, s).length; console.log((n ? `* ${s} — ${n}` : `  ${s}`)) } }
else console.log(readFileSync('v.mjs', 'utf8').split('\n').slice(1, 9).join('\n').replace(/^\/\/ ?/gm, ''))
