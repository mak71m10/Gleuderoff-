// Пиксельный офис Gleuderoff: кто из помощников что делает.
// Запуск: npm run office → http://localhost:5300
// Читает docs/офис/статус.json, доску задач, почту и разговоры Antigravity.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { DIRECTOR, allMail } from './mail.mjs'
import { conversationParent } from './antigravity.mjs'
import { execSync } from 'node:child_process'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PORT = Number(process.env.OFFICE_PORT || 5300)
const PROJECTS = path.join(os.homedir(), '.claude', 'projects')
const DAY = 24 * 3600 * 1000

// что делает инструмент — по-русски, для пузыря над человечком
const TOOL_RU = {
  Bash: 'запускает команду', PowerShell: 'запускает команду', Read: 'читает файл', Edit: 'правит файл', Write: 'пишет файл',
  Grep: 'ищет в коде', Glob: 'ищет файлы', WebSearch: 'ищет в интернете', Agent: 'зовёт помощника', AskUserQuestion: 'спрашивает автора',
  Skill: 'берёт навык', ToolSearch: 'достаёт инструмент'
}
function toolRu(name) {
  if (TOOL_RU[name]) return TOOL_RU[name]
  if (/Browser|chrome/i.test(name)) return 'смотрит в браузере'
  if (/start_session/.test(name)) return 'запускает сессию'
  if (/update_plan/.test(name)) return 'обновляет план'
  if (/wrap_up/.test(name)) return 'подводит итог'
  return 'работает'
}

// хвост большого файла: последние ~400 КБ, только целые строки
function tailLines(file, bytes = 400_000) {
  const st = fs.statSync(file)
  const fd = fs.openSync(file, 'r')
  const len = Math.min(bytes, st.size)
  const buf = Buffer.alloc(len)
  fs.readSync(fd, buf, 0, len, st.size - len)
  fs.closeSync(fd)
  const lines = buf.toString('utf8').split('\n')
  if (len < st.size) lines.shift()
  return lines.filter(Boolean)
}

// заголовок сессии ищем отдельно: он может быть в начале файла
const titleCache = new Map()
function sessionTitle(file, lines) {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].includes('"custom-title"')) {
      try { const t = JSON.parse(lines[i]).customTitle; titleCache.set(file, t); return t } catch { /* битая строка */ }
    }
  }
  if (titleCache.has(file)) return titleCache.get(file)
  let t = ''
  try {
    const all = fs.readFileSync(file, 'utf8')
    const m = all.match(/"customTitle":"((?:[^"\\]|\\.)*)"/g)
    if (m) t = JSON.parse('{' + m.at(-1) + '}').customTitle
  } catch { /* нет заголовка */ }
  titleCache.set(file, t)
  return t
}

function claudeSessions() {
  const out = []
  let dirs = []
  try { dirs = fs.readdirSync(PROJECTS).filter((d) => /Gleuderoff/i.test(d)) } catch { return out }
  const now = Date.now()
  for (const d of dirs) {
    const dir = path.join(PROJECTS, d)
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.jsonl')) continue
      const file = path.join(dir, f)
      const mtime = fs.statSync(file).mtimeMs
      if (now - mtime > DAY) continue
      const lines = tailLines(file)
      let action = '', detail = '', said = '', lastType = '', model = ''
      for (let i = lines.length - 1; i >= 0 && (!action || !said || !lastType); i--) {
        let j
        try { j = JSON.parse(lines[i]) } catch { continue }
        if (!lastType && (j.type === 'assistant' || j.type === 'user')) lastType = j.type
        if (j.type !== 'assistant') continue
        if (!model && j.message?.model) model = j.message.model
        for (const c of [...(j.message?.content || [])].reverse()) {
          if (!action && c.type === 'tool_use') {
            action = toolRu(c.name)
            detail = c.input?.description || c.input?.title || (c.input?.file_path ? path.basename(c.input.file_path) : '') || c.input?.pattern || c.input?.query || ''
          }
          if (!said && c.type === 'text' && c.text.trim()) said = c.text.trim().replace(/\s+/g, ' ').slice(0, 160)
        }
      }
      const age = now - mtime
      const worktree = d.match(/worktrees-(.+)$/)?.[1]?.replace(/-[0-9a-f]{6}$/, '') || ''
      out.push({
        id: f.replace('.jsonl', ''),
        who: 'Claude',
        name: sessionTitle(file, lines) || (worktree ? `Сессия ${worktree}` : 'Главная сессия'),
        main: !worktree,
        model: /sonnet/.test(model) ? 'Sonnet' : /opus/.test(model) ? 'Opus' : /fable/.test(model) ? 'Fable' : '',
        // работает: файл менялся меньше двух минут назад
        state: age < 120_000 ? 'work' : age < 30 * 60_000 ? 'idle' : 'away',
        action, detail, said, ageMin: Math.round(age / 60000)
      })
    }
  }
  // главная — первой, дальше по свежести
  return out.sort((a, b) => (b.main - a.main) || (a.ageMin - b.ageMin)).slice(0, 8)
}

// Gemini и Codex пишут о себе в docs/офис/статус.json; если файла нет — смотрим на свежие правки в их файлах
function otherAgents() {
  let st = {}
  try { st = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/офис/статус.json'), 'utf8')) } catch { /* файла ещё нет */ }
  const director = st[DIRECTOR] || {}
  const watch = {
    Gemini: ['scripts/city-organic.mjs', 'scripts/city-maps.mjs', 'src/renderer/src/city3d.ts', 'src/renderer/src/settlementPlans.ts', 'src/renderer/src/components/City3D.tsx', 'src/renderer/src/city3d'],
    Codex: ['../Gleuderoff-codex', 'tools/sd/queue.log'],
    DeepSeek: [],
    Qwen: []
  }
  const now = Date.now()
  const agents = ['Gemini', 'Codex', 'FreeLLM'].map((who) => {
    const s = st[who] || {}
    let touched = 0
    for (const p of watch[who] || []) {
      try { touched = Math.max(touched, fs.statSync(path.resolve(ROOT, p)).mtimeMs) } catch { /* нет файла */ }
    }
    const told = s.время ? Date.parse(s.время) : 0
    const last = Math.max(touched, told || 0)
    const age = last ? now - last : Infinity
    const active = age < 10 * 60_000 && s.состояние !== 'отдыхает'
    const state = s.состояние === 'ждёт автора' ? 'ask' : active ? 'work' : age < 60 * 60_000 ? 'idle' : 'away'
    return {
      id: who.toLowerCase(), who, name: who === 'Gemini' ? 'Gemini (Antigravity)' : who, main: false, model: who === 'Qwen' ? 'qwen3:8b' : '',
      state, action: s.делаю || (state === 'work' ? 'правит файлы' : ''), detail: s.задача ? `задача ${s.задача}` : '',
      said: s.сказал || '', ageMin: Number.isFinite(age) ? Math.round(age / 60000) : null
    }
  })
  return [{
    id: 'director', who: DIRECTOR, name: 'Claude — директор', main: true, model: '',
    state: ({ 'работает': 'work', 'ждёт автора': 'ask', 'ушёл': 'away' })[director.состояние] || 'idle',
    action: director.делаю || '', detail: director.задача ? 'задача ' + director.задача : '',
    said: director.сказал || '', ageMin: null
  }, ...agents]
}

// Каждый разговор Antigravity — отдельный Gemini: постоянный «офисный», его подагенты и разговоры с автором.
// Работает тот, чей файл разговора менялся меньше полутора минут назад.
const metaCache = new Map()
function geminiChats() {
  const dir = path.join(os.homedir(), '.gemini', 'antigravity', 'conversations')
  let office = ''
  try { office = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/офис/antigravity.json'), 'utf8')).разговор } catch { /* нет моста */ }
  let st = {}
  try { st = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/офис/статус.json'), 'utf8')).Gemini || {} } catch { /* нет */ }
  const last = new Map()
  try {
    for (const f of fs.readdirSync(dir)) {
      const id = f.split('.')[0]
      const t = fs.statSync(path.join(dir, f)).mtimeMs
      if (t > (last.get(id) || 0)) last.set(id, t)
    }
  } catch { return [] }
  const now = Date.now()
  const out = []
  for (const [id, t] of last) {
    const age = now - t
    if (age > 6 * 3600_000 && id !== office) continue
    if (!metaCache.has(id)) metaCache.set(id, conversationParent(id))
    const parent = metaCache.get(id)
    const kind = id === office ? 'office' : parent ? 'sub' : 'author'
    if (kind !== 'office' && age > 30 * 60_000) continue // давно ушедшие разговоры не засоряют офис
    const state = age < 90_000 ? 'work' : age < 30 * 60_000 ? 'idle' : 'away'
    out.push({
      id: 'g-' + id, who: 'Gemini', main: false, model: '',
      name: kind === 'office' ? 'Gemini — офис' : kind === 'sub' ? `Подагент Gemini ${id.slice(0, 4)}` : `Gemini · ${id.slice(0, 4)}`,
      state: kind === 'office' && st.состояние === 'ждёт автора' ? 'ask' : state,
      action: state === 'work' ? (kind === 'office' && st.делаю) || 'работает в Antigravity' : '',
      detail: kind === 'office' && st.задача ? `задача ${st.задача}` : '', said: kind === 'office' ? st.сказал || '' : '',
      ageMin: Math.round(age / 60000)
    })
  }
  return out.sort((a, b) => a.ageMin - b.ageMin).slice(0, 8)
}

// текущее письмо помощника: самое свежее «в работе»
function currentLetter(who, mail) {
  const active = [...mail].reverse().find((m) => m.кому === who && m.статус === 'в работе')
  if (active || !['Qwen', 'FreeLLM', 'Groq', 'GeminiAPI', 'Cerebras', 'OpenRouter'].includes(who)) return active || null
  const pending = mail.filter((m) => m.от === DIRECTOR && m.кому === who && m.статус === 'новое')
  return pending.find((m) => m.тема === 'Приглашение на собеседование') || pending[0] || null
}

// отдел по ключевым словам названия сессии или темы письма, иначе — первый отдел этого помощника без ключей
function deptFor(a, office, letter) {
  if (a.who === DIRECTOR) return office.отделы.find((d) => d.кто.includes(DIRECTOR))?.id
  const mine = office.отделы.filter((d) => d.кто.includes(a.who))
  const text = `${a.name} ${letter?.тема || ''}`
  const hit = mine.find((d) => d.ключи && new RegExp(d.ключи).test(text))
  return (hit || mine.find((d) => !d.ключи) || mine[0])?.id
}

function enrich(agents, office, mail) {
  for (const a of agents) {
    const hasInbox = a.who === DIRECTOR || ['codex', 'deepseek', 'qwen'].includes(a.id) || a.name === 'Gemini — офис'
    const letter = hasInbox ? currentLetter(a.who, mail) : null
    a.letter = letter ? letter.id : ''
    a.dept = deptFor(a, office, letter)
    const study = /^Учёба/.test(letter?.тема || '') || /^Учёба/.test(a.name)
    if (study && a.state !== 'away') { a.state = 'study'; a.action = 'учится: ' + (letter?.тема || a.name).replace(/^Учёба:\s*/, '').slice(0, 50) }
    // собеседование: открытое письмо начальнику «Собеседование: <имя>» от этого работника
    const key = a.name.toLowerCase().slice(0, 18)
    const interview = mail.find((m) => m.статус !== 'готово' && (m.кому === a.who && m.тема === 'Приглашение на собеседование' ||
      m.кому === DIRECTOR && /^Собеседование/.test(m.тема) &&
      (a.who === 'Claude' ? !a.main && m.тема.toLowerCase().includes(key) : m.от === a.who)))
    if (interview && a.state !== 'away') { a.state = 'interview'; a.action = 'собеседование у директора' }
  }
  return agents
}

// ---------- карточка работника ----------
const IMG = /\.(png|webp|jpe?g)$/i
function recentImages(dirs, limit = 8) {
  const out = []
  for (const d of dirs || []) {
    const dir = path.resolve(ROOT, d)
    let files = []
    try { files = fs.readdirSync(dir).filter((f) => IMG.test(f)) } catch { continue }
    for (const f of files) { try { out.push({ p: path.join(dir, f), t: fs.statSync(path.join(dir, f)).mtimeMs }) } catch { /* нет */ } }
  }
  return out.sort((a, b) => b.t - a.t).slice(0, limit).map((x) => ({ name: path.basename(x.p), url: '/file?p=' + encodeURIComponent(x.p), min: Math.round((Date.now() - x.t) / 60000) }))
}
function claudeSteps(id) {
  let file = ''
  for (const d of fs.readdirSync(PROJECTS).filter((x) => /Gleuderoff/i.test(x))) {
    const f = path.join(PROJECTS, d, id + '.jsonl'); if (fs.existsSync(f)) { file = f; break }
  }
  if (!file) return []
  const steps = []
  for (const l of tailLines(file, 600_000)) {
    let j; try { j = JSON.parse(l) } catch { continue }
    if (j.type !== 'assistant') continue
    for (const c of j.message?.content || []) {
      if (c.type === 'tool_use') steps.push({ t: j.timestamp, text: toolRu(c.name) + (c.input?.description ? ': ' + c.input.description : c.input?.file_path ? ': ' + path.basename(c.input.file_path) : '') })
      if (c.type === 'text' && c.text.trim()) steps.push({ t: j.timestamp, text: '💬 ' + c.text.trim().replace(/\s+/g, ' ').slice(0, 220), said: true })
    }
  }
  return steps.slice(-25).reverse()
}
function details(id, office, mail) {
  const all = enrich([...geminiChats(), ...otherAgents()], office, mail)
  const a = all.find((x) => x.id === id) || claudeSessions().find((x) => x.id === id)
  if (!a) return null
  const dept = office.отделы.find((d) => d.id === a.dept)
  const res = { agent: a, dept: dept?.название || '', task: dept?.задача || '', images: recentImages(dept?.картинки), steps: [], letter: null, log: '' }
  if (a.who === 'Claude') res.steps = claudeSteps(a.id)
  const L = a.letter ? mail.find((m) => m.id === a.letter) : null
  if (L) {
    res.letter = { id: L.id, from: L.от, subject: L.тема, task: L.задача, body: L.body.slice(0, 2500) }
    try { res.log = fs.readFileSync(path.join(ROOT, 'docs/офис/журнал', L.id + '.log'), 'utf8').split('\n').slice(-60).join('\n') } catch { /* журнала нет */ }
  }
  const done = [...mail].reverse().filter((m) => m.кому === a.who && m.статус === 'готово').slice(0, 5)
  res.done = done.map((m) => ({ subject: m.тема, answer: (m.body.split('### Ответ').at(-1) || '').split('\n').slice(1).join(' ').trim().slice(0, 300) }))
  return res
}

function departments() {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/офис/отделы.json'), 'utf8')) } catch { return { отделы: [], комнаты: [] } }
}

function board() {
  const rows = []
  try {
    const md = fs.readFileSync(path.join(ROOT, 'docs/офис/доска.md'), 'utf8')
    const part = md.split('## Задачи')[1]?.split('\n## ')[0] || ''
    for (const line of part.split('\n')) {
      const c = line.split('|').map((x) => x.trim())
      if (c.length < 6 || !/^\d+$/.test(c[1])) continue
      rows.push({ n: c[1], task: c[2].replace(/`/g, ''), who: c[3], status: c[4], note: c[5] })
    }
  } catch { /* нет доски */ }
  return rows
}

// картинки отдаём только из папок проекта и копии Codex
const ALLOWED = [ROOT, path.resolve(ROOT, '..', 'Gleuderoff-codex')].map((p) => path.resolve(p).toLowerCase())


// ---------- живая сводка (/svodka): мир, работники, диспетчер, картинки, коммиты, план ----------
const POWER_KEYS = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'src/renderer/src/components/PowerScreens.tsx'), 'utf8').match(/const KEYS = (\[[^\]]*\])/)[1].replace(/'/g, '"')) } catch { return [] } })()
let worldCache = { t: 0, m: 0, v: null }
function worldStats() {
  const file = path.join(ROOT, 'resources/default-world/world.json')
  const m = fs.statSync(file).mtimeMs
  if (worldCache.v && worldCache.m === m) return worldCache.v
  const w = JSON.parse(fs.readFileSync(file, 'utf8'))
  const kinds = {}
  for (const e of w.entries) { const k = (kinds[e.kind] ||= { всего: 0, сКартинкой: 0 }); k.всего++; if (e.base?.image) k.сКартинкой++ }
  const power = w.entries.filter((e) => POWER_KEYS.some((k) => e.base?.[k])).length
  worldCache = { m, v: { версия: w.version, записей: w.entries.length, государств: w.states.length, экрановВласти: power, видовВласти: POWER_KEYS.length, виды: kinds, собран: new Date(m).toISOString() } }
  return worldCache.v
}
function portraitsRate() {
  const dir = path.join(ROOT, 'resources/default-world/portraits')
  let hour = 0, day = 0, total = 0
  try { for (const f of fs.readdirSync(dir)) { total++; const age = Date.now() - fs.statSync(path.join(dir, f)).mtimeMs; if (age < 3600e3) hour++; if (age < DAY) day++ } } catch { /* нет */ }
  return { файлов: total, заЧас: hour, заСутки: day, последние: recentImages(['resources/default-world/portraits'], 10) }
}
function gitLog() { try { return execSync('git log -12 --format=%h|%cr|%s', { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').map((l) => { const [h, when, ...s] = l.split('|'); return { h, when, s: s.join('|') } }) } catch { return [] } }
function plan() {
  try {
    const md = fs.readFileSync(path.join(ROOT, 'docs/офис/план-до-нового-года.md'), 'utf8')
    const parts = []
    for (const line of md.split('\n')) {
      const h = line.match(/^## (.+)/); if (h) { parts.push({ title: h[1], items: [] }); continue }
      const it = line.match(/^- \[( |x|~)\] (.+)/i); if (it && parts.length) parts.at(-1).items.push({ done: it[1].toLowerCase() === 'x', doing: it[1] === '~', text: it[2] })
    }
    return parts
  } catch { return [] }
}
// по каждому работнику: что делает сейчас, очередь, сколько сделал за сегодня и за сутки, последний шаг журнала
function workerStats(mail, disp) {
  const BOXD = path.join(ROOT, 'docs/офис/почта'), LOG = path.join(ROOT, 'docs/офис/журнал')
  const mt = (f) => { try { return fs.statSync(f).mtimeMs } catch { return 0 } }
  const lastLog = (id) => { try { const l = fs.readFileSync(path.join(LOG, id + '.log'), 'utf8').trim().split('\n'); return l[l.length - 1] } catch { return '' } }
  const day0 = new Date(); day0.setHours(0, 0, 0, 0)
  // только те, кто в штате (docs/офис/смены.json): уволенные и разовые адресаты не засоряют сводку
  let staff = []; try { staff = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/офис/смены.json'), 'utf8')).работники) } catch { /* нет */ }
  const names = staff.length ? staff : Object.keys(disp.работники || {})
  return names.map((n) => {
    const mine = mail.filter((m) => m.кому === n)
    const done = mine.filter((m) => m.статус === 'готово').map((m) => ({ m, t: mt(path.join(BOXD, m.id + '.md')) })).sort((a, b) => b.t - a.t)
    const work = mine.filter((m) => m.статус === 'в работе')
    const d = disp.работники?.[n] || {}
    return {
      имя: n, вСети: d.вСети ?? null, почему: d.почему || '',
      сейчас: work.map((m) => ({ тема: m.тема, задача: m.задача, с: m.время, шаг: lastLog(m.id) })),
      очередь: mine.filter((m) => m.статус === 'новое').length, ждут: mine.filter((m) => m.статус === 'ждёт').length,
      сегодня: done.filter((x) => x.t >= day0.getTime()).length, заСутки: done.filter((x) => x.t >= Date.now() - 864e5).length, всего: done.length,
      последнее: done[0] ? { тема: done[0].m.тема, когда: new Date(done[0].t).toISOString() } : null,
      простой: work.length ? 0 : done[0] ? Math.round((Date.now() - done[0].t) / 60000) : null,
    }
  })
}

function svodka() {
  let disp = {}; try { disp = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/офис/диспетчер.json'), 'utf8')) } catch { /* нет */ }
  const mail = allMail()
  const open = mail.filter((m) => m.статус !== 'готово')
  const byTask = {}
  for (const m of open) { const k = m.задача || '—'; (byTask[k] ||= { новое: 0, 'в работе': 0, ждёт: 0 })[m.статус] = ((byTask[k] ||= {})[m.статус] || 0) + 1 }
  let запас = null; try { const q = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/офис/запас.json'), 'utf8')); const ws = worldStats(); запас = { людей: q.людиСдвиг || 0, всего: ws.виды?.character?.всего || 0 } } catch { /* нет */ }
  return { время: new Date().toISOString(), запас, работа: workerStats(mail, disp), мир: worldStats(), портреты: portraitsRate(), диспетчер: disp, письма: byTask, доска: board().slice(-12), коммиты: gitLog(), план: plan(), сессии: claudeSessions().map((a) => ({ name: a.name, state: a.state, doing: [a.action, a.detail].filter(Boolean).join(': ') })) }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  const json = (o) => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)) }
  if (url.pathname === '/state') {
    const office = departments(), mailAll = allMail()
    const chats = geminiChats()
    const agents = enrich([...chats, ...otherAgents().filter((a) => !(a.who === 'Gemini' && chats.length))], office, mailAll)
    const mail = mailAll.slice(-20).reverse().map((m) => ({ id: m.id, from: m.от, to: m.кому, subject: m.тема, status: m.статус, task: m.задача, replies: m.replies, time: m.время }))
    return json({ agents, board: board(), mail, office, time: new Date().toISOString() })
  }
  if (url.pathname === '/svodka.json') { try { return json(svodka()) } catch (e) { return json({ ошибка: e.message }) } }
  if (url.pathname === '/svodka') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(fs.readFileSync(path.join(ROOT, 'scripts/office/svodka.html'))) }
  if (url.pathname === '/agent') return json(details(url.searchParams.get('id'), departments(), allMail()) || {})
  if (url.pathname === '/file') {
    const p = path.resolve(url.searchParams.get('p') || '')
    if (!IMG.test(p) || !ALLOWED.some((r) => p.toLowerCase().startsWith(r + path.sep)) || !fs.existsSync(p)) { res.writeHead(404); return res.end() }
    res.writeHead(200, { 'content-type': p.endsWith('.webp') ? 'image/webp' : p.endsWith('.png') ? 'image/png' : 'image/jpeg', 'cache-control': 'max-age=60' })
    return fs.createReadStream(p).pipe(res)
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  res.end(fs.readFileSync(path.join(ROOT, 'scripts/office/index.html')))
})
// OFFICE_HOST=0.0.0.0 — смотреть офис с телефона в той же сети (сервер только читает, ничего не меняет)
server.listen(PORT, process.env.OFFICE_HOST || '127.0.0.1', () => console.log(`Офис Gleuderoff: http://localhost:${PORT}`))
