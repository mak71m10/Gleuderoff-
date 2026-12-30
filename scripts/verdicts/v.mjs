// База вердиктов Gleuderoff. Работает без основного проекта: нужен только Node 20+ и git.
//   node v.mjs старт "<страна>"             — свежие данные всех чатов, досье на сейчас, память страны
//   node v.mjs герой "<страна>" "<имя>"    — то же для обычного персонажа: карточка, его память, новости
//   node v.mjs прогноз|поход|оценка|бой …   — расчёты (как в vpi.mjs, мир уже с учётом всех прошлых вердиктов)
//   node v.mjs мир ["<страна>"]             — что случилось во всех странах по вердиктам (с названием — глазами этой страны)
//   node v.mjs кто "<имя>"                 — всё о человеке, городе, ордене, доме, законе или событии из любой страны
//   node v.mjs цены "<страна>"             — экономика мира и страны: цены, кто что продаёт, что уже назначали другие судьи (правила/цены.md)
//   node v.mjs разбор <файл.json>          — пост по предложениям и что о названном знает мир (правила/строгость.md)
//   node v.mjs пост <файл.json>            — сохранить ответ на пост игрока внутри хода (правила/отыгрыш.md)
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

/** свежие правила и мир из main: старый чат судит по сегодняшним правилам, а не по тем, с которыми открылся */
function fresh() {
  if (process.env.V_FRESH || tryGit('fetch', 'origin', 'main', '--quiet') == null) return
  const was = tryGit('rev-parse', 'HEAD'), note = () => tryGit('hash-object', 'правила/строгость.md', 'правила/отыгрыш.md', 'правила/цены.md', 'CLAUDE.md', 'v.mjs'), rules = note()
  if (tryGit('merge', '--no-edit', '--quiet', 'origin/main') == null) { tryGit('merge', '--abort'); console.log('! Свежие правила не подтянулись. Выполни git merge origin/main и повтори.'); return }
  if (tryGit('rev-parse', 'HEAD') === was) return
  if (note() !== rules) console.log('! ПРАВИЛА ОБНОВИЛИСЬ. До ответа перечитай CLAUDE.md, правила/строгость.md, правила/отыгрыш.md и правила/цены.md.\n')
  const r = spawnSync(process.execPath, ['v.mjs', ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, V_FRESH: '1' } }); process.exit(r.status ?? 1)
}
/** приказы и ходы из всех веток: каждый чат пишет в свою ветку, а видят друг друга все */
function sync() {
  const online = tryGit('fetch', 'origin', '+refs/heads/*:refs/remotes/origin/*', '--prune', '--quiet') != null, files = new Map()
  const take = (path, text) => { try { const v = JSON.parse(text); if (!files.has(path) || v.at > files.get(path).at) files.set(path, v) } catch { console.error('пропущен испорченный файл', path) } }
  for (const ref of (tryGit('for-each-ref', '--format=%(refname)', 'refs/remotes') ?? '').split('\n').filter((r) => r && !r.endsWith('/HEAD')))
    for (const p of (tryGit('ls-tree', '-r', '--name-only', ref, '--', 'приказы', 'ходы', 'посты') ?? '').split('\n').filter((x) => x.endsWith('.json'))) { const t = tryGit('show', `${ref}:${p}`); if (t) take(p, t) }
  for (const d of ['приказы', 'ходы', 'посты']) if (existsSync(d)) for (const p of readdirSync(d, { recursive: true })) if (String(p).endsWith('.json')) { const f = join(d, String(p)).replace(/\\/g, '/'); take(f, readFileSync(f, 'utf8')) }
  const done = new Set(JSON.parse(readFileSync('принято.json', 'utf8')))
  const list = [...files].map(([path, v]) => ({ path, ...v })).sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : a.path < b.path ? -1 : 1)
  return { online, all: list.filter((x) => !x.path.startsWith('посты/')), posts: list.filter((x) => x.path.startsWith('посты/')), done }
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
/** чьё дело: страны или её отдельного человека; у каждого свой игрок и свои тайны */
const side = (x) => x.hero ? `${x.state}/${x.hero}` : x.state, label = (x) => x.hero ? `${x.hero} (${x.state})` : x.state
const folder = (state, hero) => `приказы/${state}/` + (hero ? `герои/${hero}/` : ''), plain = (s) => String(s ?? '').replace(/[\\/:*?"<>|.]+/g, ' ').replace(/\s+/g, ' ').trim()
const memory = (st, name, hero) => st.all.filter((x) => x.path.startsWith(folder(name, hero)) && !x.hero === !hero)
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
  if (v.hero != null) { v.hero = plain(v.hero); if (!v.hero) fail('поле hero пустое: имя персонажа') }
  for (const k of ['title', 'order', 'reply', 'verdict', 'public']) if (!String(v[k] ?? '').trim()) fail(`в вердикте пусто поле ${k}`)
  if (/тайна мастера|🔒/i.test(v.reply + v.public)) fail('в ответе игроку или в сводке пометка тайны: уберите тайное в verdict')
  if (v.reply.length < 1000 && (v.actions ?? []).length) console.log(`! ответ игроку короткий: ${v.reply.length} знаков, нужно 1200–2500 (слог.md)`)
  if (v.echo != null && !Array.isArray(v.echo)) fail('echo — список: [{ "to": "<страна>|соседи|все", "text": "…", "open": true }]')
  if (!/анкет/i.test(v.title)) { strict(v); if (!Array.isArray(v.события) || v.события.filter((x) => String(x?.что ?? '').trim() && String(x?.откуда ?? '').trim()).length < 2) fail('поле события: не меньше двух, у каждого что и откуда (правила/строгость.md)') }
  for (const e of v.echo ?? []) { if (!String(e.text ?? '').trim()) fail('в echo пустой text'); if (!['соседи', 'все'].includes(e.to)) e.to = country(e.to); if (e.open !== false && /тайна мастера|🔒/i.test(e.text)) fail('в открытом echo пометка тайны') }
  // кости бросаются один раз и остаются в файле: повтор мира даёт тот же исход
  for (const a of v.actions ??= []) { if (a.type === 'invent' && a.roll == null && !a.outcome) a.roll = 1 + Math.floor(Math.random() * 100); if (a.type === 'battle') a.seed ??= 1 + Math.floor(Math.random() * 1e6) }
  return v
}
/** кто этой стране сосед и с кем у неё договоры или вражда — по миру на сегодня */
function around(name) {
  const w = JSON.parse(readFileSync(WORLD, 'utf8')), P = w.vpi?.date ?? w.calendar.present, own = new Map(), title = new Map(w.states.map((s) => [s.id, s.base.name])), me = w.states.find((s) => s.base.name === name && (s.to == null || s.to > P))?.id
  for (const p of w.provinces) { let o = null; for (const [d, id] of p.owners ?? []) if (d == null || d <= P) o = id; own.set(p.id, o) }
  const near = new Map()
  for (const p of w.provinces) if (own.get(p.id) === me) for (const n of p.neighbors ?? []) { const o = own.get(n); if (o && o !== me && title.has(o)) near.set(title.get(o), 'сосед') }
  for (const x of w.relations ?? []) if (x.kind !== 'neutral' && (x.a === me || x.b === me) && (x.from == null || x.from <= P) && (x.to == null || x.to > P)) { const o = title.get(x.a === me ? x.b : x.a); if (o) near.set(o, [near.get(o), KIND[x.kind] ?? x.kind].filter(Boolean).join(', ')) }
  return near
}
const KIND = { alliance: 'союз', war: 'война', vassal: 'вассалитет', trade: 'торговля', tension: 'трения', hostile: 'вражда' }
const short = (t, n) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n).replace(/\s\S*$/, '') + ' …' : t }
/** события других стран: открытое знают все, скрытое — только судье, чтобы мир сходился */
function news(st, name, hero) {
  const near = name ? around(name) : new Map(), list = st.all.filter((x) => x.path.startsWith('приказы/') && side(x) !== (hero ? `${name}/${hero}` : name)), out = []
  const mine = (x) => x.state === name || near.has(x.state) || (x.echo ?? []).some((e) => e.to === name || e.to === 'все') || (name && JSON.stringify([x.order, x.verdict, x.actions]).includes(name)), when = (x) => x.когда ?? x.at.slice(0, 10)
  if (!list.length && !st.posts.some((x) => side(x) !== (hero ? `${name}/${hero}` : name))) return 'Вердиктов в других странах ещё не было: мир такой, как в лоре.'
  const heard = list.flatMap((x) => (x.echo ?? []).filter((e) => name && (e.to === name || e.to === 'все' || (e.to === 'соседи' && /сосед/.test(near.get(x.state) ?? '')))).map((e) => `- ${label(x)} (${when(x)}): ${e.text}${e.open === false ? ' [СКРЫТО: страна видит только следствие, причины не знает]' : ''}`))
  if (heard.length) out.push(`## Дошло до страны «${name}» прямо\n${heard.slice(-30).join('\n')}`)
  const pub = (x) => `- ${label(x)}${x.state === name ? ' [своя страна]' : near.get(x.state) ? ` [${near.get(x.state)}]` : ''} (${when(x)}): ${x.public}`
  const a = list.filter(mine), b = list.filter((x) => !mine(x))
  if (a.length) out.push(`## Открыто: ${name ? 'соседи, союзники и враги' : 'все страны'}\n${a.slice(-60).map(pub).join('\n')}`)
  if (b.length) out.push(`## Открыто: остальной мир\n${b.slice(-60).map(pub).join('\n')}`)
  const hid = (name ? a.filter((x) => !x.совсекретно) : list).slice(-25) // совсекретно: не видит даже судья другой страны
  const live = st.posts.filter((x) => side(x) !== (hero ? `${name}/${hero}` : name) && x.at > (memory(st, x.state, x.hero).at(-1)?.at ?? '')), wall = live.filter((x) => x.from === 'стена').slice(-30), quiet = live.filter((x) => x.from !== 'стена' && (!name || x.state === name || near.has(x.state) || JSON.stringify([x.order, x.reply]).includes(name))).slice(-20)
  if (wall.length) out.push(`## Объявлено на стене в этом ходу, исход ещё неизвестен\n${wall.map((x) => `- ${label(x)}: ${short(x.order, 400)}`).join('\n')}`)
  if (quiet.length) out.push(`## ТОЛЬКО СУДЬЕ: что делается тайно в этом ходу\nВ ответах игроку ни слова, ни намёка.\n${quiet.map((x) => `- ${label(x)}: ${x.title}. ${short(x.помнить || x.reply || x.order, 300)}`).join('\n')}`)
  if (hid.length) out.push(`## ТОЛЬКО СУДЬЕ: подоплёка\nПо этому считай последствия. В reply и public ни слова, ни намёка; игрок узнаёт такое лишь разведкой (intel).\n${hid.map((x) => `- ${label(x)}: ${short(x.verdict, 700)}${x.memory ? ` Дальше: ${short(x.memory, 300)}` : ''}`).join('\n')}`)
  return out.join('\n\n')
}
/** посты текущего хода: всё, что записано после последнего вердикта этой стороны */
const postDir = (state, hero) => folder(state, hero).replace(/^приказы/, 'посты')
const FROM = { стена: 'пост на стене, знают все', лс: 'тайный приказ', рп: 'личная сцена', беда: 'беда пришла сама, игрок малых постов не писал' }
const openPosts = (st, name, hero) => { const last = memory(st, name, hero).at(-1)?.at ?? ''; return st.posts.filter((x) => x.path.startsWith(postDir(name, hero)) && !x.hero === !hero && x.at > last) }
function turn(st, name, hero) {
  const own = st.posts.filter((x) => x.path.startsWith(postDir(name, hero)) && !x.hero === !hero), list = openPosts(st, name, hero), lines = own.filter((x) => x.линии).at(-1)?.линии
  return `\n# Этот ход: постов ${list.length}, из них малое РП: ${list.filter((x) => x.from === 'рп').length}\n${list.map((x) => `### ${x.title} (${FROM[x.from]})\n**Пост:** ${x.order}\n\n**Ответ:** ${x.reply || 'ещё не дан, исход в вердикте хода'}\n${x.мастеру ? `\n**Мастеру:** ${x.мастеру}\n` : ''}${x.помнить ? `\n**Помнить:** ${x.помнить}\n` : ''}`).join('\n') || 'Постов с прошлого вердикта нет.'}${lines ? `\n**Ступени линий сейчас:** ${Object.entries(lines).map(([k, n]) => `${k} ${n} из 5`).join('; ')}` : ''}`
}
/** беда дома есть у каждого, а за малое РП вердикт называет пользу (правила/строгость.md, раздел 6) */
function fair(v, st) {
  if (/анкет/i.test(v.title)) return
  if (!v.события.some((x) => x?.дома === true)) fail('события: хотя бы одно с пометкой "дома": true. Беды дома бывают у всех, пишет игрок малое РП или нет (правила/строгость.md, раздел 6)')
  const n = openPosts(st, v.state, v.hero).filter((x) => x.from === 'рп').length
  if (n && !String(v.малое_рп ?? '').trim()) fail(`за ход малых постов: ${n}. Поле малое_рп: что они дали игроку (правила/строгость.md, раздел 6)`)
}
/** общий журнал цен: что судьи всех стран уже назначили за товар, работу и службу */
function priceLog(st) {
  const rows = [...st.all, ...st.posts].filter((x) => Array.isArray(x.цены)).sort((a, b) => a.at < b.at ? -1 : 1).flatMap((x) => x.цены.map((c) => `| ${c.что} | ${String(c.сколько).replace('.', ',')} мар. ${c.за} | ${x.state}, ${x.когда ?? ''} | ${short(c.почему, 160)} |`))
  return `# Журнал цен: что уже назначили судьи\nТОЛЬКО СУДЬЕ. За похожее бери похожую цену или объясни разницу.\n\n${rows.length ? '| Что | Сколько | Где и когда | Почему |\n|---|---|---|---|\n' + rows.slice(-150).join('\n') : 'Пока пусто: журнал начат 31.12.2026.'}`
}
const economy = (st, name) => `# Экономика мира на сегодня\nКак всё устроено и как назначать цену: правила/цены.md\n\n${tool(['цены', name])}\n\n${priceLog(st)}\n`
/** назвал деньги, занеси цену в общий журнал: иначе в соседних чатах одно и то же стоит по-разному */
function priced(v) {
  if (v.цены == null) { if (/\d\s*(мар\.|марк|марок|серебряник|талер|эйрир)|(марк[аиу]|марок|серебряник)/i.test([v.reply, v.verdict, v.мастеру].join(' ')) || (v.actions ?? []).some((a) => ['cost', 'monthly', 'income', 'gain'].some((k) => a[k]))) fail('в тексте или действиях есть деньги, а поля цены нет. Сверься с .cache/экономика.md и впиши каждую НОВУЮ цену: "цены": [{ "что": "жалованье писаря", "сколько": 2, "за": "в месяц", "почему": "кормит семью из пяти вчетверо" }]. Новых цен нет: "цены": [] (правила/цены.md)'); return }
  if (!Array.isArray(v.цены)) fail('цены: нужен список')
  for (const c of v.цены) { for (const k of ['что', 'за', 'почему']) if (!String(c?.[k] ?? '').trim()) fail(`цены: в записи «${c?.что ?? ''}» пусто ${k}`); if (!(Number(c.сколько) >= 0)) fail(`цены: «${c.что}»: сколько пиши числом, в марках`) }
}
/** границы хода и дела, которые ещё не кончились */
const MONTHS = ['Ячори', 'Фраул', 'Алпрас', 'Лаций', 'Драгос']
function deadlines(st, name, hero) {
  const now = tool(['дата']).replace(/^Дата игры: /, '').trim(), [, d, m, y] = now.match(/(\d+)\s+(\S+)\s+(\d+)/) ?? [], i = MONTHS.indexOf(m)
  const next = i < 0 ? '' : i === 4 ? `${MONTHS[0]} ${+y + 1}` : `${MONTHS[i + 1]} ${y}`, open = new Map()
  for (const x of [...memory(st, name, hero), ...st.posts.filter((p) => p.path.startsWith(postDir(name, hero)) && !p.hero === !hero)].sort((a, b) => String(a.at).localeCompare(String(b.at)))) for (const s of x.сроки ?? []) s.готово ? open.delete(s.дело) : open.set(s.дело, s.когда)
  return `${i < 0 ? '' : `Ход: с ${d} по 100 ${m} ${y}. Что не успеет, кончится в следующем ходу, это ${next}. Срок долгого дела называй в ответе.`}${open.size ? `\n**Ждут срока:**\n${[...open].map(([k, v]) => `- ${v}: ${k}`).join('\n')}` : ''}`
}
const words = (t) => String(t ?? '').toLowerCase().replace(/ё/g, 'е').match(/[а-яa-z0-9]+/g) ?? [], runs = (t, n = 6) => { const w = words(t); return w.slice(0, Math.max(0, w.length - n + 1)).map((_, i) => w.slice(i, i + n).join(' ')) }
/** чужое скрытое, попавшее в ответ игроку или в сводку слово в слово */
const FORM = 'правила/принятие-анкеты.md' // слова самой формы одинаковы у всех и тайны не выдают
function leaks(v, st) {
  const others = st.all.filter((x) => x.path.startsWith('приказы/') && side(x) !== side(v)), open = new Set([...others.flatMap((x) => runs(x.public)), ...st.all.filter((x) => x.state && side(x) === side(v)).flatMap((x) => [...runs(x.reply), ...runs(x.order)]), ...runs(v.order), ...runs(existsSync(FORM) ? readFileSync(FORM, 'utf8') : ''), ...others.flatMap((x) => (x.echo ?? []).filter((e) => e.open !== false).flatMap((e) => runs(e.text)))])
  for (const x of st.posts) if (side(x) !== side(v)) others.push({ ...x, order: x.from === 'стена' ? '' : x.order, reply: x.from === 'стена' ? '' : x.reply, verdict: x.мастеру, memory: x.помнить }); else for (const g of [...runs(x.order), ...runs(x.reply)]) open.add(g)
  const said = new Set([...runs(v.reply), ...runs(v.public), ...(v.echo ?? []).flatMap((e) => runs(e.text))])
  for (const x of others) for (const t of [x.order, x.reply, x.verdict, x.memory, ...(x.echo ?? []).filter((e) => e.open === false && e.to !== v.state && e.to !== 'соседи' && e.to !== 'все').map((e) => e.text)]) for (const g of runs(t)) if (said.has(g) && !open.has(g)) return `утечка из чужого вердикта (${label(x)}): «${g}». Игрок этого не знает: перепиши reply, public и echo без этого`
}
/** проверка каждого утверждения обязательна: сколько их, столько же, сколько предложений у игрока */
const MARKS = ['верно', 'неверно', 'не описано', 'нет в мире']
const phrases = (t) => String(t).split(/(?<=[.!?…])\s+|\n+/).map((x) => x.trim()).filter((x) => /[а-яёa-z]/i.test(x)), needed = (t) => Math.min(20, Math.max(2, phrases(t).length))
function strict(v) {
  const need = needed(v.order), list = v.проверка
  if (!Array.isArray(list) || list.length < need) fail(`поле проверка: нужно не меньше ${need} записей, есть ${list?.length ?? 0}. Проверь каждое предложение игрока и факты своего ответа (правила/строгость.md)`)
  for (const x of list) { for (const k of ['что', 'где', 'нашёл']) if (!String(x?.[k] ?? '').trim()) fail(`проверка: в записи «${x?.что ?? ''}» пусто ${k}`); if (!MARKS.includes(x.итог)) fail(`проверка: итог «${x.итог}», а нужно: ${MARKS.join(', ')}`) }
  if (!Array.isArray(v.пробелы)) fail('поле пробелы: чего игрок не описал и чем это обернулось. Пробелов нет: []')
  for (const x of v.пробелы) if (!String(x?.нет ?? '').trim() || !String(x?.вышло ?? '').trim()) fail('пробелы: в каждой записи нужны нет и вышло')
  if (list.some((x) => x.итог === 'не описано') && !v.пробелы.length) fail('в проверке есть «не описано», а пробелы пусты: недосказанное должно чем-то обернуться')
}
/** пост по предложениям и всё, что о названных людях и местах знает мир */
const ROAD = { p: 'мощёная дорога', d: 'грунтовая дорога', t: 'тропа', r1: 'малая река без моста', r2: 'река без моста', r3: 'большая река без моста' }
function province(p, w) {
  const by = new Map(w.provinces.map((x) => [x.id, x])), P = w.vpi?.date ?? w.calendar.present; let own = null
  for (const [d, id] of p.owners ?? []) if (d == null || d <= P) own = id
  const roads = Object.entries(p.links ?? {}).map(([k, t]) => by.get(+k) && `${by.get(+k).name}: ${ROAD[t] ?? t}`).filter(Boolean)
  return `# Место: ${p.name} (${w.states.find((s) => s.id === own)?.base.name ?? 'ничья земля'})\nСоседи напрямик: ${roads.join('; ') || 'дорог на карте нет'}${p.pop ? `\nЖителей: ${p.pop}` : ''}\n${p.description ?? ''}`
}
function parse(v) {
  const w = JSON.parse(readFileSync(WORLD, 'utf8')), f = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е'), stem = (s) => { const t = f(s); return t.slice(0, Math.max(4, t.length - 2)) }
  const lines = phrases(v.order), names = new Map()
  for (const l of lines) for (const m of l.matchAll(/[А-ЯЁ][а-яё’'-]{3,}/g)) { const at = m.index === 0 || /[«"—–-]\s*$/.test(l.slice(0, m.index)); if (!names.has(stem(m[0]))) names.set(stem(m[0]), { word: m[0], first: at }); else if (!at) names.get(stem(m[0])).first = false }
  const pool = [...w.states.filter((s) => s.to == null).map((s) => [s.base.name, () => `страна ${s.base.name}`]), ...w.provinces.filter((p) => p.name).map((p) => [p.name, () => province(p, w).replace(/^# /, '').replace(/\n/g, ' ')]), ...w.entries.filter((e) => e.kind !== 'event' && e.kind !== 'note').map((e) => [e.base.name, () => `${e.base.name}${e.base.title ? ', ' + e.base.title : ''} (${(e.base.tags ?? []).slice(0, 2).join(', ')})${e.to != null && e.to <= (w.vpi?.date ?? w.calendar.present) ? ' [УМЕР или в прошлом]' : ''}`, e])]
  const own = (x) => x[1]().includes(v.state) ? 0 : 1, found = [], none = []
  for (const [s, { word, first }] of names) {
    const hit = pool.filter(([n]) => f(n).split(/[^а-яa-z0-9’'-]+/).some((k) => k.startsWith(s) && k.length <= word.length + 3)).sort((a, b) => own(a) - own(b))
    if (hit.length) found.push(`- ${word}: ${hit.slice(0, 3).map((x) => short(x[1](), 420)).join(' | ')}${hit.length > 3 ? ` | ещё ${hit.length - 3}` : ''}`); else if (!first) none.push(word)
  }
  return `# Проверь каждое предложение (${lines.length})\n${lines.map((l, i) => `${i + 1}. ${l}${/\d/.test(l) ? '  [есть число: сверь]' : ''}`).join('\n')}\n\n# Что знает мир о названном\n${found.join('\n') || 'Имён из мира не видно.'}${none.length ? `\n\nВ мире не найдено: ${none.join(', ')}. Выдумка игрока, прозвище или ошибка: разберись.` : ''}\n\nПодробно: node v.mjs кто "<имя>". Записей в поле проверка нужно не меньше ${needed(v.order)}.`
}
/** карточка любой записи мира */
function who(q) {
  const w = JSON.parse(readFileSync(WORLD, 'utf8')), f = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е'), n = f(q).trim(), by = new Map(w.entries.map((e) => [e.id, e])), P = w.vpi?.date ?? w.calendar.present, yr = (d) => d == null ? '?' : d >= 0 ? Math.floor(d / 500) + 1 : Math.floor(d / 500)
  if (!n) fail('кого искать: node v.mjs кто "<имя>"')
  const exact = w.entries.filter((e) => f(e.base.name) === n), hit = exact.length ? exact : w.entries.filter((e) => n.split(/\s+/).every((k) => f(e.base.name).includes(k)))
  if (hit.length > 8) return `Нашлось ${hit.length}, уточните:\n` + hit.slice(0, 40).map((e) => `- ${e.base.name}${e.base.title ? `, ${e.base.title}` : ''} (${(e.base.tags ?? []).join(', ')})`).join('\n')
  const land = w.provinces.filter((p) => f(p.name) === n).slice(0, 5), places = land.length ? [] : w.places.filter((p) => f(p.name ?? p.base?.name) === n).slice(0, 5), one = (e) => { const b = e.base, s = b.sheet, h = s?.hero, sec = e.secret ?? b.secret ?? b.props?.secret, kin = Object.entries(b.links ?? {}).flatMap(([k, v]) => [v].flat().map((id) => by.get(id) && `${({ dynasty: 'дом', father: 'отец', mother: 'мать', spouse: 'супруг(а)', founder: 'основатель' })[k] ?? k}: ${by.get(id).base.name}`)).filter(Boolean), kids = w.entries.filter((x) => x.base.links?.father === e.id || x.base.links?.mother === e.id).map((x) => x.base.name)
    return [`# ${b.name}${b.title ? `, ${b.title}` : ''}`, `${(b.tags ?? []).join(', ')}. Годы: ${yr(e.from)}–${e.to != null ? yr(e.to) : ''}${e.to != null && e.to <= P ? ' (в прошлом)' : ''}`, kin.length || kids.length ? `Родство: ${[...kin, kids.length ? 'дети: ' + kids.join(', ') : ''].filter(Boolean).join('; ')}` : '', b.summary, b.body, s?.stats ? `Черты: ${s.stats.map(([a, , v]) => `${a} ${v}`).join('; ')}. Сила: ${s.edge?.join(' — ') ?? '—'} Слабость: ${s.flaw?.join(' — ') ?? '—'}${h?.ace ? ` Козырь: ${h.ace.join(' — ')}` : ''}` : '', sec || h?.mystery ? `ТОЛЬКО СУДЬЕ, тайна: ${[sec, h?.mystery].filter(Boolean).join(' ')}` : ''].filter(Boolean).join('\n\n') }
  return [...hit.map(one), ...land.map((p) => province(p, w)), ...places.map((p) => `# Место: ${p.name ?? p.base?.name}\n${p.description ?? p.base?.description ?? ''}`)].join('\n\n---\n\n') || `«${q}» в мире нет. Не придумывай: ищи иначе или обойдись безымянным.`
}
const attempt = (v) => { mkdirSync('.cache', { recursive: true }); writeFileSync('.cache/try.json', JSON.stringify(v)); return tool(['внести', '.cache/try.json', '--проба']).split('\n').slice(1).filter(Boolean) }

if (cmd === 'старт' || cmd === 'герой') fresh()
if (cmd === 'старт') {
  const name = country(rest.join(' ')), st = sync(); world(st)
  const mem = memory(st, name), about = st.all.filter((x) => x.path.startsWith('приказы/') && x.state !== name && JSON.stringify([x.public, x.actions]).includes(name))
  console.log(`# ${name}\n${tool(['дата'])}${st.online ? '' : '\n! GitHub недоступен: данные других стран могут быть старыми'}\nЛор, люди и тайны: страны/${name}.md — прочитать перед первым вердиктом\n\n# Память страны: вердиктов ${mem.length}\n${mem.slice(-12).map(show).join('\n') || 'Приказов ещё не было.'}`)
  if (mem.length > 12) console.log(`Старые: папка приказы/${name}`)
  console.log('\n' + deadlines(st, name)); console.log(turn(st, name)); if (existsSync(`сюжет/${name}.md`)) console.log(`\nЛинии и голоса людей: сюжет/${name}.md, прочитать перед первым ответом`)
  if (about.length) console.log('\n# Что о стране решили в других чатах\n' + about.slice(-15).map((x) => `- ${x.state}: ${x.public}`).join('\n'))
  writeFileSync('.cache/мир-сейчас.md', `# Что происходит в мире\n\n${news(st, name)}\n`); console.log('\n# Что происходит в мире\nПрочитай целиком: .cache/мир-сейчас.md (новости других стран и их подоплёка)')
  writeFileSync('.cache/досье.md', tool(['досье', name])); console.log('\n# Досье на сейчас\nПрочитай целиком: .cache/досье.md')
  writeFileSync('.cache/экономика.md', economy(st, name)); console.log('\n# Экономика мира и страны\nПрочитай целиком: .cache/экономика.md. Там рынок, хозяйство всех стран, что и кому может продать эта страна и какие цены уже назначили другие судьи. Как назначать цену: правила/цены.md')
} else if (cmd === 'герой') {
  if (rest.length < 2) fail('как вызвать: node v.mjs герой "<страна>" "<имя>"')
  const name = country(rest[0]), hero = plain(rest.slice(1).join(' ')), st = sync(); world(st)
  const mem = memory(st, name, hero), others = [...new Set(st.all.filter((x) => x.hero && x.state === name && x.hero !== hero).map((x) => x.hero))]
  console.log(`# ${hero}, ${name}\n${tool(['дата'])}${st.online ? '' : '\n! GitHub недоступен: данные других чатов могут быть старыми'}\nСтрана, её люди и законы: страны/${name}.md${others.length ? '\nДругие персонажи игроков здесь: ' + others.join(', ') : ''}\n\n# Карточка\n${who(hero)}\n\n# Память персонажа: вердиктов ${mem.length}\n${mem.slice(-15).map(show).join('\n') || 'Постов ещё не было.'}`)
  if (mem.length > 15) console.log(`Старые: папка ${folder(name, hero)}`)
  console.log('\n' + deadlines(st, name, hero)); console.log(turn(st, name, hero))
  writeFileSync('.cache/мир-сейчас.md', `# Что происходит в мире\n\n${news(st, name, hero)}\n`); console.log('\n# Что происходит в мире\nПрочитай целиком: .cache/мир-сейчас.md. Раздел «ТОЛЬКО СУДЬЕ» персонаж не знает, даже о своём правителе.')
  writeFileSync('.cache/экономика.md', economy(st, name)); console.log('\n# Экономика мира и страны\nНужны деньги, товар или плата: сначала .cache/экономика.md и правила/цены.md')
} else if (['прогноз', 'поход', 'оценка', 'бой', 'досье'].includes(cmd)) { if (rest.length < NEED[cmd]) fail('как вызвать: ' + HELP[cmd]); world(sync()); console.log(tool([cmd, ...rest])) }
else if (cmd === 'мир') { const st = sync(); world(st); console.log(news(st, rest.length ? country(rest.join(' ')) : undefined)) }
else if (cmd === 'цены') { const st = sync(), name = country(rest.join(' ')); world(st); console.log(economy(st, name)) }
else if (cmd === 'кто') { world(sync()); console.log(who(rest.join(' '))) }
else if (cmd === 'разбор') { const v = JSON.parse(readFileSync(rest[0] ?? fail('укажите файл поста'), 'utf8')); v.state = country(v.state); if (!String(v.order ?? '').trim()) fail('в файле пусто поле order'); world(sync()); console.log(parse(v)) }
else if (cmd === 'пост') {
  const file = rest[0] ?? fail('укажите файл поста'), v = JSON.parse(readFileSync(file, 'utf8')); v.state = country(v.state); if (v.hero != null) { v.hero = plain(v.hero); if (!v.hero) fail('поле hero пустое: имя персонажа') }
  v.from = String(v.from ?? '').toLowerCase(); if (!FROM[v.from]) fail('поле from: стена, лс, рп или беда')
  const wait = v.from === 'стена' || v.from === 'лс' // глобальный пост и тайный приказ ждут вердикта в последний день хода
  v.reply = String(v.reply ?? '').trim()
  if (wait && v.reply) fail('глобальный пост и тайный приказ до конца хода без ответа: оставь reply пустым, исход пойдёт в вердикт (правила/отыгрыш.md)')
  for (const k of wait ? ['title', 'order'] : ['title', 'order', 'reply']) if (!String(v[k] ?? '').trim()) fail(`в посте пусто поле ${k}`)
  if (/тайна мастера|🔒/i.test(v.reply)) fail('в ответе игроку пометка тайны: уберите тайное в поле «мастеру»')
  if (v.reply.length > 1300) fail(`ответ длинный: ${v.reply.length} знаков, нужно до 1000. Сократи до одной сцены`)
  for (const [k, n] of Object.entries(v.линии ?? {})) if (!Number.isInteger(n) || n < 0 || n > 5) fail(`линия «${k}»: ступень от 0 до 5`)
  if (!wait) { strict(v); priced(v) } if (!wait && typeof v.случай !== 'string') fail('поле случай: что вошло в сцену, или ""')
  const st = sync(), bad = leaks(v, st); if (bad) fail(bad)
  const before = st.posts.filter((x) => x.path.startsWith(postDir(v.state, v.hero)) && !x.hero === !v.hero && x.reply).at(-1); if (!wait && before && !before.случай?.trim() && !v.случай.trim()) fail('прошлый пост был без случая, в этом он обязателен (правила/строгость.md, раздел 5)')
  world(st); v.at = new Date().toISOString(); v.когда = tool(['дата']).replace(/^Дата игры: /, '')
  const dir = postDir(v.state, v.hero), n = st.posts.filter((x) => x.path.startsWith(dir) && !x.hero === !v.hero).reduce((m, x) => Math.max(m, parseInt(x.path.split('/').pop(), 10) || 0), 0) + 1, path = `${dir}${String(n).padStart(3, '0')}.json`
  mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, JSON.stringify(v, null, 1) + '\n'); if (file.replace(/\\/g, '/') !== path) rmSync(file, { force: true })
  console.log(`Записано: ${path} (${v.reply.length} знаков)`); push([path], `${label(v)}, пост: ${v.title}`)
}
else if (cmd === 'проба') { const st = sync(); world(st); const v = read(rest[0]), bad = leaks(v, st); if (bad) fail(bad); fair(v, st); priced(v); console.log(attempt(v).join('\n') || 'Действий нет, вердикт только словами.') }
else if (cmd === 'готово') {
  const st = sync(); world(st); const v = read(rest[0]), bad = leaks(v, st); if (bad) fail(bad); fair(v, st); priced(v); v.changes = attempt(v); v.at = new Date().toISOString(); v.когда = tool(['дата']).replace(/^Дата игры: /, '')
  const n = memory(st, v.state, v.hero).reduce((m, x) => Math.max(m, parseInt(x.path.split('/').pop(), 10) || 0), 0) + 1, path = `${folder(v.state, v.hero)}${String(n).padStart(3, '0')}.json`
  mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, JSON.stringify(v, null, 1) + '\n')
  if (rest[0].replace(/\\/g, '/') !== path) rmSync(rest[0], { force: true })
  console.log(`Записано: ${path}\n${v.changes.join('\n')}`); push([path], `${label(v)}: ${v.title}`)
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
else console.log(readFileSync('v.mjs', 'utf8').split('\n').slice(1, 14).join('\n').replace(/^\/\/ ?/gm, ''))
