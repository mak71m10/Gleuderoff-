// Почта офиса: помощники пишут друг другу поручения и ответы.
// Письмо — файл docs/офис/почта/<id>.md: шапка (от, кому, задача, статус, время), текст, ответы ниже.
//
//   node scripts/office/mail.mjs send <от> <кому> "<тема>" "<текст>" [--task N] [--hold] [--wait id1,id2]
//                                       (--wait — «статус: ждёт»: диспетчер откроет письмо, когда эти письма готовы)
//                                       (письмо для Gemini сразу запускает Antigravity; --hold — не запускать)
//   node scripts/office/mail.mjs list [<кому>] [--new]     — письма (по умолчанию — все незакрытые)
//   node scripts/office/mail.mjs read <id>
//   node scripts/office/mail.mjs take <id> <кто>           — взял в работу
//   node scripts/office/mail.mjs reply <id> <кто> "<текст>" [--done]
//   node scripts/office/mail.mjs log <id> <кто> "<шаг>"         — шаг работы в журнал (виден в офисе)
//
// Кто: Директор, Gemini, Codex, DeepSeek, Автор, Claude. Статусы: новое → в работе → готово.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const BOX = path.join(ROOT, 'docs/офис/почта')
export const DIRECTOR = 'Директор'
const WHO = [DIRECTOR, 'Gemini', 'Codex', 'DeepSeek', 'Qwen', 'FreeLLM', 'Groq', 'GeminiAPI', 'Cerebras', 'OpenRouter', 'Автор', 'Claude']

// Windows иногда на миг держит файл (сводка, диспетчер, антивирус) — UNKNOWN/EBUSY/EPERM: повторяем
const RETRY = /UNKNOWN|EBUSY|EPERM|EACCES/
function retry(fn) {
  for (let i = 0; ; i++) {
    try { return fn() } catch (e) { if (i >= 8 || !RETRY.test(e.code || e.message)) throw e; const t = Date.now() + 150 * (i + 1); while (Date.now() < t) { /* ждём */ } }
  }
}
const fsw = { readFileSync: (...a) => retry(() => fs.readFileSync(...a)), writeFileSync: (...a) => retry(() => fs.writeFileSync(...a)), appendFileSync: (...a) => retry(() => fs.appendFileSync(...a)) }

const now = () => new Date().toISOString().slice(0, 19)
function norm(w) {
  const n = WHO.find((x) => x.toLowerCase() === String(w || '').toLowerCase())
  if (!n) throw new Error(`Неизвестный помощник «${w}». Можно: ${WHO.join(', ')}`)
  return n
}

export function parse(file) {
  const txt = fsw.readFileSync(file, 'utf8')
  const head = {}
  const m = txt.match(/^---\n([\s\S]*?)\n---\n/)
  if (m) for (const l of m[1].split('\n')) { const i = l.indexOf(':'); if (i > 0) head[l.slice(0, i).trim()] = l.slice(i + 1).trim() }
  const body = m ? txt.slice(m[0].length) : txt
  const replies = body.split(/\n### Ответ /).length - 1
  return { id: path.basename(file, '.md'), ...head, body, replies }
}

export function allMail() {
  if (!fs.existsSync(BOX)) return []
  return fs.readdirSync(BOX).filter((f) => f.endsWith('.md')).sort().map((f) => parse(path.join(BOX, f)))
}

function setHead(id, key, value) {
  const file = path.join(BOX, id + '.md')
  let txt = fsw.readFileSync(file, 'utf8')
  txt = txt.replace(new RegExp(`^${key}:.*$`, 'm'), `${key}: ${value}`)
  fsw.writeFileSync(file, txt)
}

export function send(from, to, subject, text, task = '', wait = '') {
  fs.mkdirSync(BOX, { recursive: true })
  from = norm(from); to = norm(to)
  if (to === 'Claude') to = DIRECTOR
  let id = `${now().replace(/[-:T]/g, '').slice(2, 14)}-${from}-${to}`.toLowerCase()
  for (let k = 2; fs.existsSync(path.join(BOX, id + '.md')); k++) id = id.replace(/(-\d+)?$/, `-${k}`)
  const head = ['---', `от: ${from}`, `кому: ${to}`, `тема: ${subject}`, `задача: ${task}`, ...(wait ? ['статус: ждёт', `ждёт: ${wait}`] : ['статус: новое']), `время: ${now()}`, '---', '']
  fsw.writeFileSync(path.join(BOX, id + '.md'), head.join('\n') + text.trim() + '\n')
  return id
}

export function reply(id, who, text, done = false) {
  who = norm(who)
  fsw.appendFileSync(path.join(BOX, id + '.md'), `\n### Ответ ${who}, ${now()}\n\n${text.trim()}\n`)
  setHead(id, 'статус', done ? 'готово' : 'в работе')
}

export function take(id, who) {
  setHead(id, 'статус', 'в работе')
  fsw.appendFileSync(path.join(BOX, id + '.md'), `\n_${norm(who)} взял в работу, ${now()}_\n`)
}

export function requeue(id) {
  setHead(id, 'статус', 'новое')
}

// ---------- командная строка ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2)
  const flag = (f) => { const i = rest.indexOf(f); if (i < 0) return null; const v = rest[i + 1]; rest.splice(i, f === '--task' ? 2 : 1); return f === '--task' ? v : true }
  try {
    if (cmd === 'send') {
      const task = flag('--task') || ''
      const hold = flag('--hold')
      const wi = rest.indexOf('--wait'); const wait = wi < 0 ? '' : rest.splice(wi, 2)[1]
      const [from, to, subject, text] = rest
      if (!text) throw new Error('Нужно: send <от> <кому> "<тема>" "<текст>"')
      const id = send(from, to, subject, text, task, wait)
      console.log('Отправлено:', id)
      // письмо для Gemini сразу будит Antigravity (если открыт); --hold — оставить в ящике
      if (norm(to) === 'Gemini' && !hold && !wait) {
        // отдельным процессом: antigravity.mjs сам импортирует этот файл
        const r = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'antigravity.mjs'), 'start', id], { encoding: 'utf8' })
        console.log((r.stdout + r.stderr).trim() || 'Antigravity не ответил — письмо подождёт (antigravity.mjs pending).')
      }
    } else if (cmd === 'list') {
      const onlyNew = flag('--new'); const to = rest[0] ? norm(rest[0]) : null
      const list = allMail().filter((m) => (!to || m.кому === to) && (onlyNew ? m.статус === 'новое' : m.статус !== 'готово'))
      if (!list.length) console.log('Писем нет.')
      for (const m of list) console.log(`${m.id}  [${m.статус}]  ${m.от} → ${m.кому}${m.задача ? ' (задача ' + m.задача + ')' : ''}: ${m.тема}`)
    } else if (cmd === 'read') {
      process.stdout.write(fs.readFileSync(path.join(BOX, rest[0] + '.md'), 'utf8'))
    } else if (cmd === 'log') {
      // шаг работы в журнал письма: виден в карточке работника в офисе
      const [id, who, ...text] = rest
      const dir = path.join(ROOT, 'docs/офис/журнал'); fs.mkdirSync(dir, { recursive: true })
      fs.appendFileSync(path.join(dir, id + '.log'), `[${now().slice(11)}] ${norm(who)}: ${text.join(' ')}\n`)
      console.log('Записано в журнал.')
    } else if (cmd === 'take') {
      take(rest[0], rest[1]); console.log('Взято.')
    } else if (cmd === 'reply') {
      const done = flag('--done'); reply(rest[0], rest[1], rest[2], !!done); console.log(done ? 'Ответ записан, письмо закрыто.' : 'Ответ записан.')
    } else {
      console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(0, 13).join('\n'))
    }
  } catch (e) { console.error('Ошибка:', e.message); process.exit(1) }
}
