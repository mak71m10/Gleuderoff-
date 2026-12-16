// Работник офиса: забирает новые письма для Codex или Gemini, запускает нейросеть без окна
// в её собственной копии проекта (git worktree) и пишет ответ обратно в почту.
//
//   node scripts/office/worker.mjs codex     — нужен Codex CLI: npm i -g @openai/codex, потом `codex login`
//   node scripts/office/worker.mjs gemini    — нужен ключ GEMINI_API_KEY (Google AI Studio, бесплатный); вход
//                                             через личный аккаунт Google в Gemini CLI больше не работает
//   --once — обработать письма один раз и выйти
//
// Работник не трогает главную папку: копия ../Gleuderoff-<имя>, ветка <имя>/work. Слияние ведёт директор офиса.
import fs from 'node:fs'
import path from 'node:path'
import { spawn, spawnSync, execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { allMail, take, reply } from './mail.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const who = (process.argv[2] || '').toLowerCase()
const NAME = { codex: 'Codex', gemini: 'Gemini' }[who]
if (!NAME) { console.error('Укажи: codex или gemini'); process.exit(1) }
const once = process.argv.includes('--once')
if (who === 'gemini' && !process.env.GEMINI_API_KEY) {
  console.error('Нет GEMINI_API_KEY. Вход через личный аккаунт в Gemini CLI больше не работает — нужен бесплатный ключ Google AI Studio.')
  process.exit(1)
}
if (who === 'codex') {
  try { execSync('codex --version', { stdio: 'ignore' }) } catch {
    console.error('Codex CLI не установлен: npm i -g @openai/codex, затем codex login')
    process.exit(1)
  }
}
const WT = path.resolve(ROOT, '..', `Gleuderoff-${who}`)
const STATUS = path.join(ROOT, 'docs/офис/статус.json')

function status(patch) {
  let s = {}
  try { s = JSON.parse(fs.readFileSync(STATUS, 'utf8')) } catch { /* нет файла */ }
  s[NAME] = { ...(s[NAME] || {}), ...patch, время: new Date().toISOString().slice(0, 19) }
  // Windows иногда на миг не даёт открыть файл (UNKNOWN/EBUSY) — статус не повод бросать письмо
  for (let i = 0; i < 5; i++) {
    try { fs.writeFileSync(STATUS, JSON.stringify(s, null, 2) + '\n'); return } catch (e) { if (i === 4) console.error('статус не записан:', e.message) }
  }
}

function ensureWorktree() {
  if (fs.existsSync(WT)) return
  console.log('Создаю копию проекта:', WT)
  execSync(`git worktree add "${WT}" -b ${who}/work`, { cwd: ROOT, stdio: 'inherit' })
}

function command(prompt, outFile) {
  if (who === 'codex') {
    // задание идёт через стандартный ввод: в Windows длинная строка в аргументах режется на слова
    // --add-dir: git-каталог копии лежит в главной папке (.git/worktrees) — без него песочница не даёт коммитить
    return ['codex', ['exec', '-m', 'gpt-6.3-astra', '-c', 'model_reasoning_effort=high', '--sandbox', 'workspace-write', '--skip-git-repo-check', '-C', `"${WT}"`, '--add-dir', `"${path.join(ROOT, '.git')}"`, '-o', `"${outFile}"`], prompt]
  }
  if (!process.env.GEMINI_API_KEY) throw new Error('Нет GEMINI_API_KEY: Gemini CLI на личном аккаунте больше не работает')
  return ['gemini', ['-p', '" "', '--approval-mode', 'auto_edit', '-o', 'text'], prompt]
}

function run(m) {
  return new Promise((resolve) => {
    const out = path.join(WT, '.office-answer.txt')
    const prompt = [
      `Ты — ${NAME} в офисе Gleuderoff. Пиши по-русски. Правила (читай из главной папки, там свежие): ${path.join(ROOT, who === 'codex' ? 'AGENTS.md' : 'GEMINI.md')}, ${path.join(ROOT, 'CLAUDE.md')} и ${path.join(ROOT, 'docs', 'офис', 'README.md')}.`,
      `Почта офиса: node "${path.join(ROOT, 'scripts', 'office', 'mail.mjs')}" (send/list/read). Для сдачи работы или вопроса пиши адресату Директор. По городам пиши Gemini.`,
      'Большую задачу дели: свою часть делай, а отдельные куски отдай письмами — себе (Codex), Gemini (города) или директору, если нужны изменения в мире или лоре. Просьбы о помощи от других выполняй, если это твой участок.',
      'Из песочницы писать в почту нельзя — письма отправит работник. Для каждого письма добавь в конец ответа отдельную строку: «ПИСЬМО Gemini: <тема> | <текст>» (вместо Gemini — Директор, Codex или Автор).',
      `Работай только в этой папке (${WT}). Коммить только в свою ветку ${who}/work, в main не сливай и не пушь.`,
      `Поручение от ${m.от}${m.задача ? ` (задача ${m.задача} на доске)` : ''}: ${m.тема}`,
      m.body.trim(),
      'В конце дай короткий отчёт: что сделано, какие файлы, что проверено, что не получилось.'
    ].join('\n\n')
    const [bin, args, stdin] = command(prompt, out)
    let log = ''
    // журнал письма: всё, что пишет нейросеть, видно в карточке работника в офисе
    const jdir = path.join(ROOT, 'docs/офис/журнал'); fs.mkdirSync(jdir, { recursive: true })
    const journal = fs.createWriteStream(path.join(jdir, m.id + '.log'), { flags: 'a' })
    // Codex запускаем напрямую через node (без cmd.exe): через оболочку Windows конец ввода не доходит и codex ждёт вечно
    const codexJs = path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@openai', 'codex', 'bin', 'codex.js')
    const direct = bin === 'codex' && fs.existsSync(codexJs)
    const p = direct
      ? spawn(process.execPath, [codexJs, ...args.map((a) => a.replace(/^"(.*)"$/, '$1'))], { cwd: WT, env: process.env })
      : spawn(bin, args, { cwd: WT, shell: process.platform === 'win32', env: process.env })
    p.stdin.end(stdin)
    p.stdout.on('data', (d) => { log += d; journal.write(d); process.stdout.write(d) })
    p.stderr.on('data', (d) => { log += d; journal.write(d) })
    p.on('close', () => journal.end())
    p.on('close', (code) => {
      let answer = ''
      try { answer = fs.readFileSync(out, 'utf8'); fs.rmSync(out) } catch { answer = log.slice(-4000) }
      resolve({ code, answer: answer.trim() || '(пустой ответ)', log })
    })
  })
}

let busy = false
async function tick() {
  if (busy) return
  busy = true
  try { await work() } finally { busy = false }
}
// лимит подписки: письмо возвращается в ящик, работник ждёт до времени, которое назвала нейросеть
let pausedUntil = 0
function limitUntil(text) {
  if (!/usage limit|rate limit|limit reached/i.test(text)) return 0
  const m = text.match(/try again at ([^\n]+?)\.?\s*$/im)
  const t = m ? Date.parse(m[1].replace(/(\d+)(st|nd|rd|th)/, '$1')) : NaN
  return Number.isFinite(t) ? t + 60_000 : Date.now() + 60 * 60_000
}
async function work() {
  if (Date.now() < pausedUntil) return
  const mine = allMail().filter((m) => m.кому === NAME && m.статус === 'новое')
  for (const m of mine) {
    console.log(`\n=== ${m.id}: ${m.тема}`)
    take(m.id, NAME)
    status({ состояние: 'работает', делаю: m.тема.slice(0, 40), задача: m.задача || '', сказал: '' })
    const { code, answer, log } = await run(m)
    const until = code !== 0 ? limitUntil(answer + '\n' + log) : 0
    if (until) {
      pausedUntil = until
      const file = path.join(ROOT, 'docs/офис/почта', m.id + '.md')
      const when = new Date(until).toLocaleString('ru-RU')
      fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^статус:.*$/m, 'статус: новое') + `\n_${NAME} упёрся в лимит подписки, письмо вернулось в ящик; продолжу после ${when}_\n`)
      status({ состояние: 'отдыхает', делаю: '', сказал: `лимит подписки до ${when}` })
      console.log(`Лимит подписки: жду до ${when}`)
      return
    }
    // песочница Codex не может писать .git (index.lock) — коммит делает работник, он вне песочницы
    let committed = ''
    if (who === 'codex' && code === 0) {
      try {
        execSync('git add -A -- . ":!*.bundle" ":!*.patch" ":!.*-git" ":!.*-preview" ":!.task*"', { cwd: WT, stdio: 'ignore' })
        execSync(`git commit -q -m "${(m.тема || 'Задача Codex').replace(/["`$\\]/g, '')}${m.задача ? ` (задача ${m.задача})` : ''}"`, { cwd: WT, stdio: 'ignore' })
        committed = `\n\n_Работник закоммитил в ${who}/work: ${execSync('git rev-parse --short HEAD', { cwd: WT, encoding: 'utf8' }).trim()}_`
      } catch { /* нечего коммитить */ }
    }
    reply(m.id, NAME, (code === 0 ? answer : `Не получилось (код ${code}).\n\n${answer}`) + committed, true)
    // письма, которые нейросеть попросила отправить: «ПИСЬМО <кому>: <тема> | <текст>»
    for (const [, to, subj, text] of answer.matchAll(/^ПИСЬМО\s+(Директор|Claude|Gemini|Codex|Автор):\s*(.+?)\s*\|\s*(.+)$/gm)) {
      const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/office/mail.mjs'), 'send', NAME, to, subj, text, ...(m.задача ? ['--task', m.задача] : [])], { encoding: 'utf8' })
      console.log((r.stdout || r.stderr).trim())
    }
    // учёба: конспект из своей копии (или из ответа) кладём в общую папку знаний
    const k = m.body.match(/^Конспект: (.+\.md)\s*$/m)?.[1]
    if (code === 0 && k && /^Учёба/.test(m.тема)) {
      const dst = path.join(ROOT, k), src = path.join(WT, k)
      if (!fs.existsSync(dst)) {
        fs.mkdirSync(path.dirname(dst), { recursive: true })
        fs.writeFileSync(dst, fs.existsSync(src) ? fs.readFileSync(src, 'utf8') : `# ${m.тема.replace(/^Учёба:\s*/, '')}\n\n${answer}\n`)
      }
    }
    status({ состояние: 'отдыхает', делаю: '', сказал: answer.split('\n')[0].slice(0, 120) })
  }
}

ensureWorktree()
// письма, брошенные «в работе» прошлым запуском, — снова в очередь
for (const m of allMail().filter((m) => m.кому === NAME && m.статус === 'в работе')) {
  const f = path.join(ROOT, 'docs/офис/почта', m.id + '.md')
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/^статус:.*$/m, 'статус: новое'))
  console.log('Снова в очереди:', m.id)
}
status({ состояние: 'отдыхает', делаю: 'жду письма' })
await tick()
if (!once) {
  console.log(`${NAME} ждёт письма (проверка раз в 30 с). Остановить — Ctrl+C.`)
  setInterval(() => { tick().catch((e) => console.error(e.message)) }, 30_000)
  process.on('SIGINT', () => { status({ состояние: 'ушёл', делаю: '' }); process.exit(0) })
}
