// Мост к Antigravity: письмо для Gemini запускает новый разговор агента Antigravity.
// Работает через встроенный agentapi Antigravity (нужно, чтобы Antigravity был открыт).
//
//   node scripts/office/antigravity.mjs start <id письма> [--new]  — передать письмо (--new — завести новый разговор)
//   Все письма идут в один постоянный разговор «Gemini — офис» (его id — docs/офис/antigravity.json).
//   node scripts/office/antigravity.mjs pending             — запустить по всем новым письмам для Gemini
//   node scripts/office/antigravity.mjs watch               — ждать новые письма и запускать сразу (Ctrl+C — стоп)
//
// Gemini отвечает сам: командой mail.mjs reply. Адрес и ключ сеанса берутся из файла запущенного Antigravity
// (~/.gemini/antigravity/daemon/hub_*.json) и нигде не печатаются.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { allMail, BOX } from './mail.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const AG_DIR = path.join(os.homedir(), '.gemini', 'antigravity')
const LS = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'antigravity', 'resources', 'bin', 'language_server.exe')
const MAIL = path.join(ROOT, 'scripts', 'office', 'mail.mjs')

function alive(pid) { try { process.kill(pid, 0); return true } catch { return false } }

// свежий файл хаба от живого Antigravity
function hub() {
  const dir = path.join(AG_DIR, 'daemon')
  if (!fs.existsSync(dir)) return null
  // после перезапуска Antigravity старый файл хаба остаётся «живым», а порт мёртв — берём самый свежий
  const hubs = fs.readdirSync(dir).filter((f) => /^hub_\d+\.json$/.test(f))
    .sort((a, b) => fs.statSync(path.join(dir, b)).mtimeMs - fs.statSync(path.join(dir, a)).mtimeMs)
    .map((f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) } catch { return null } })
    .filter((h) => h && h.httpPort && alive(h.pid))
  return hubs[0] || null
}

export function antigravityReady() { return fs.existsSync(LS) && !!hub() }

function agentapi(args) {
  const h = hub()
  if (!h) throw new Error('Antigravity не запущен: открой его, и письмо уйдёт')
  const env = { ...process.env, ANTIGRAVITY_LS_ADDRESS: `127.0.0.1:${h.httpPort}`, ANTIGRAVITY_CSRF_TOKEN: h.csrfToken }
  const out = execFileSync(LS, ['agentapi', ...args], { env, encoding: 'utf8', timeout: 60_000 })
  const j = JSON.parse(out)
  if (j.error) throw new Error(j.error)
  return j.response
}

// чей это подагент: id родительского разговора или '' (Antigravity закрыт — тоже '')
export function conversationParent(id) {
  try {
    const md = agentapi(['get-conversation-metadata', id])?.conversationMetadata?.metadata || {}
    return md.parentConversationId || ''
  } catch { return '' }
}

const AGENTAPI_BAT = path.join(AG_DIR, 'bin', 'agentapi.bat')
const TEAMWORK = [
  'Как делить работу:',
  `- Большую задачу дели на части. Часть, которую можно делать отдельно, отдай подагенту: в своём терминале выполни "${AGENTAPI_BAT}" new-conversation --model=pro --title="Подагент: <часть>" "<полное задание с путями и правилами>" — и следи за ним (get-conversation-metadata <id>, send-message <id> "<уточнение>"). Подагенты работают в том же участке; два подагента не правят один файл.`,
  `- Часть чужого участка — письмом хозяину: Директор (вопросы о странах, лоре и мире), Codex (портреты, проверки, Android). Можно просить помощи: «проверь», «посчитай», «нужен список».`,
  '- Пришло письмо с просьбой о помощи — помоги, если это твой участок, и ответь.',
  '- Офис можно расширять: новый отдел или комната — правка docs/офис/отделы.json и письмо директору.'
].join('\n')

function promptFor(m) {
  const mail = (cmd) => `node "${MAIL}" ${cmd}`
  return [
    `Ты — Gemini в офисе Gleuderoff. Проект — папка ${ROOT}. Директор офиса — Codex. В почте его адрес — Директор. Пиши по-русски.`,
    `Сначала прочитай правила: ${path.join(ROOT, 'GEMINI.md')} и ${path.join(ROOT, 'docs', 'офис', 'README.md')}. Твой участок — города (список файлов в README).`,
    `Тебе письмо от ${m.от}${m.задача ? ` (задача ${m.задача} на доске)` : ''}: «${m.тема}». Прочитай его: ${mail(`read ${m.id}`)}`,
    `Отметь, что взял: ${mail(`take ${m.id} Gemini`)}. Обнови свою запись в ${path.join(ROOT, 'docs', 'офис', 'статус.json')} (состояние «работает», что делаешь, номер задачи, время).`,
    TEAMWORK,
    `Пиши журнал, чтобы автор видел в офисе, что ты делаешь: после каждого заметного шага — ${mail(`log ${m.id} Gemini "<что сделал или делаю, одной строкой>"`)}. Сделал картинку (скриншот, план) — укажи в журнале имя файла.`,
    'Сделай работу по письму. Не меняй файлы вне своего участка — для чужих файлов напиши письмо их хозяину (mail.mjs send). Коммитить, пушить и сливать нельзя.',
    `Если нужен ответ автора или директора — не жди: напиши вопрос письмом (${mail('send Gemini Директор "<тема>" "<вопрос>"')}) и продолжай то, что можно.`,
    `В конце ответь на письмо коротким отчётом (что сделано, какие файлы, что проверено, что не получилось): ${mail(`reply ${m.id} Gemini "<отчёт>" --done`)}`,
    'Потом поставь в статус.json состояние «отдыхает» и допиши раздел в начало docs/handoff.md, если работа была большой.'
  ].join('\n\n')
}

// Один постоянный разговор «Gemini — офис»: все письма идут в него, большие задачи он раздаёт своим подагентам.
const CHAT = path.join(ROOT, 'docs', 'офис', 'antigravity.json')
function chatId() { try { return JSON.parse(fs.readFileSync(CHAT, 'utf8')).разговор || '' } catch { return '' } }

const INTRO = [
  'Это твой постоянный рабочий разговор в офисе Gleuderoff. Сюда будут приходить письма — от директора, Codex или автора.',
  'На каждое письмо делай то, что сказано в нём, и отвечай через почту. Отвечай на письма по одному, в порядке прихода.',
  'Большую задачу (много городов, долгая пересборка) можешь отдать своему подагенту — отдельному разговору Antigravity, — а сам следи за ним и в конце ответь на письмо.',
  'Помни правила между письмами: свой участок — города, чужие файлы не трогать, коммитить нельзя.'
].join('\n')

export function startLetter(m, fresh = false) {
  let id = fresh ? '' : chatId()
  if (id) {
    try {
      agentapi(['send-message', `--title=Письмо: ${m.тема}`.slice(0, 80), id, promptFor(m)])
    } catch (e) { console.error('Старый разговор не ответил, завожу новый:', e.message); id = '' }
  }
  if (!id) {
    const r = agentapi(['new-conversation', '--model=pro', '--title=Gemini — офис Gleuderoff', INTRO + '\n\n---\n\n' + promptFor(m)])
    id = r?.newConversation?.conversationId
    fs.writeFileSync(CHAT, JSON.stringify({ разговор: id, создан: new Date().toISOString().slice(0, 19) }, null, 2) + '\n')
  }
  fs.appendFileSync(path.join(BOX, m.id + '.md'), `\n_Передано в разговор Antigravity ${id}, ${new Date().toISOString().slice(0, 19)}_\n`)
  return id
}

const started = (m) => /(Запущен|Передано в) разговор Antigravity/.test(m.body)
const pending = () => allMail().filter((m) => m.кому === 'Gemini' && m.статус === 'новое' && !started(m))

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, arg] = process.argv.slice(2)
  try {
    if (cmd === 'start') {
      const m = allMail().find((x) => x.id === arg)
      if (!m) throw new Error('Нет письма ' + arg)
      console.log('Письмо передано Gemini, разговор', startLetter(m, process.argv.includes('--new')))
    } else if (cmd === 'nudge') {
      // толкнуть застрявший офисный разговор: node antigravity.mjs nudge "<текст>"
      const id = chatId(); if (!id) throw new Error('Нет офисного разговора')
      agentapi(['send-message', '--title=Напоминание от директора', id, arg || 'Продолжай текущее письмо с места остановки и в конце ответь через почту.'])
      console.log('Толкнул разговор', id)
    } else if (cmd === 'pending' || cmd === 'watch') {
      const go = () => { for (const m of pending()) { try { console.log(m.id, '→ разговор', startLetter(m)) } catch (e) { console.error(m.id, e.message) } } }
      go()
      if (cmd === 'watch') { console.log('Жду письма для Gemini (раз в 20 с). Ctrl+C — стоп.'); setInterval(go, 20_000) }
    } else {
      console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(0, 11).join('\n'))
    }
  } catch (e) { console.error('Ошибка:', e.message); process.exit(1) }
}
