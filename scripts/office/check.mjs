// Проверка офиса: все ли работают и не застряло ли что-то.
//   node scripts/office/check.mjs           — отчёт один раз
//   node scripts/office/check.mjs --watch   — проверять раз в 5 минут и печатать только новые неполадки (для наблюдения Claude)
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execSync, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { DIRECTOR, allMail, BOX } from './mail.mjs'
import { giveStudy } from './study.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const AG = path.join(os.homedir(), '.gemini', 'antigravity')
const min = (ms) => Math.round(ms / 60000)

function alive(pid) { try { process.kill(pid, 0); return true } catch { return false } }
function antigravityOpen() {
  try {
    return fs.readdirSync(path.join(AG, 'daemon')).some((f) => {
      try { return alive(JSON.parse(fs.readFileSync(path.join(AG, 'daemon', f), 'utf8')).pid) } catch { return false }
    })
  } catch { return false }
}
function codexWorker() {
  try {
    const out = execSync('powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"Name=\'node.exe\'\\" | Where-Object { $_.CommandLine -match \'worker.mjs codex\' } | Measure-Object | % Count"', { encoding: 'utf8', timeout: 20000 })
    return Number(out.trim()) > 0
  } catch { return null }
}
function convAge(id) {
  let t = 0
  for (const ext of ['.db', '.db-wal']) { try { t = Math.max(t, fs.statSync(path.join(AG, 'conversations', id + ext)).mtimeMs) } catch { /* нет */ } }
  return t ? Date.now() - t : Infinity
}

// Кадры: оценка работы и кандидаты на увольнение (см. docs/офис/кадры.md)
export function staff() {
  const out = []
  const mail = allMail()
  for (const who of ['Gemini', 'Codex', 'Qwen']) { // DeepSeek уволен 04.12.2026
    const done = mail.filter((m) => m.кому === who && m.статус === 'готово' && !/^Учёба/.test(m.тема))
    const failed = done.filter((m) => { const a = m.body.split('### Ответ').at(-1) || ''; return /Не получилось/.test(a) && !/usage limit|лимит подписки/i.test(a) })
    out.push(`${who}: сделано ${done.length - failed.length}, провалено ${failed.length}`)
    const last2 = done.slice(-2)
    if (last2.length === 2 && last2.every((m) => failed.includes(m))) out.push(`⚠ ${who}: два провала подряд — разобраться (кадры.md, п. 3)`)
  }
  // сессии Claude: копия проекта без несданной работы и без дела больше суток — кандидат на увольнение
  const WT = path.join(ROOT, '.claude', 'worktrees')
  const P = path.join(os.homedir(), '.claude', 'projects')
  let wts = []
  try { wts = fs.readdirSync(WT) } catch { /* нет копий */ }
  for (const w of wts) {
    const dir = path.join(WT, w)
    let branch = '', ahead = 0, dirty = 0
    try {
      branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd: dir, encoding: 'utf8' }).trim()
      ahead = Number(execSync(`git rev-list --count main..${branch}`, { cwd: dir, encoding: 'utf8' }).trim())
      dirty = execSync('git status --short --untracked-files=no', { cwd: dir, encoding: 'utf8' }).split('\n').filter(Boolean).length
    } catch { continue }
    if (branch === 'HEAD') continue // копия уже уволенной сессии, её убирает приложение
    let last = 0
    try {
      const pd = fs.readdirSync(P).find((d) => d.endsWith('worktrees-' + w))
      if (pd) for (const f of fs.readdirSync(path.join(P, pd))) last = Math.max(last, fs.statSync(path.join(P, pd, f)).mtimeMs)
    } catch { /* нет журнала */ }
    const idleH = last ? Math.round((Date.now() - last) / 3600_000) : null
    if (idleH !== null && idleH >= 24 && ahead === 0 && dirty === 0) out.push(`⚠ Кандидат на увольнение: сессия ${w} — без дела ${idleH} ч, вся работа в main`)
    else if (idleH !== null && idleH >= 24 && ahead > 0) out.push(`Сессия ${w}: без дела ${idleH} ч, но ${ahead} коммитов не слито — сначала слить или решить`)
  }
  return out
}

export function check() {
  const out = []
  const now = Date.now()
  const mail = allMail()
  // диск C: — на нём временные файлы всех нейросетей; при нуле встают все сессии разом
  try { const s = fs.statfsSync(os.homedir()); const gb = (s.bavail * s.bsize) / 2 ** 30; if (gb < 3) out.push(`На диске C: осталось ${gb.toFixed(1)} ГБ — сессии скоро встанут, нужно освободить место`) } catch { /* нет statfs */ }
  const ag = antigravityOpen()
  const waitingGemini = mail.filter((m) => m.кому === 'Gemini' && m.статус !== 'готово')
  if (!ag && waitingGemini.length) out.push(`Antigravity закрыт, а Gemini ждут письма: ${waitingGemini.length}. Открой Antigravity, потом: node scripts/office/antigravity.mjs pending`)
  const codexMail = mail.filter((m) => m.кому === 'Codex' && m.статус !== 'готово')
  for (const [worker, command] of [['Qwen', 'qwen queue'], ['Groq', 'groq queue'], ['Cerebras', 'cerebras queue'], ['GeminiAPI', 'gemini queue'], ['OpenRouter', 'openrouter queue'], ['FreeLLM', 'freellm queue']]) {
    const pending = mail.filter((m) => m.кому === worker && m.статус !== 'готово')
    if (!pending.length) continue
    let status = ''
    try { status = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/офис/статус.json'), 'utf8'))[worker]?.сказал } catch { /* статус ещё не записан */ }
    out.push(`${worker}: в очереди ${pending.length}. ${status || `Состояние: node scripts/office/deepseek.mjs ${command}`}`)
  }
  const cw = codexWorker()
  if (cw === false && codexMail.length) out.push(`Работник Codex не запущен, а Codex ждут письма: ${codexMail.length}. Запусти: node scripts/office/worker.mjs codex`)
  let office = ''
  try { office = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/офис/antigravity.json'), 'utf8')).разговор } catch { /* нет */ }
  for (const m of mail) {
    if (m.статус !== 'в работе') continue
    const age = now - fs.statSync(path.join(BOX, m.id + '.md')).mtimeMs
    if (m.кому === 'Gemini' && office) {
      const quiet = convAge(office)
      if (quiet > 15 * 60_000 && age > 15 * 60_000) out.push(`Gemini молчит ${min(quiet)} мин по письму «${m.тема}» (${m.id}) — возможно, ждёт разрешения в Antigravity или застрял`)
    } else if (m.кому === 'Codex') {
      if (age > 60 * 60_000) out.push(`Codex делает письмо «${m.тема}» уже ${min(age)} мин (${m.id})`)
    }
  }
  for (const m of mail) if (m.кому === DIRECTOR && m.статус === 'новое') out.push(`Письмо для директора от ${m.от}: «${m.тема}» (${m.id})`)
  const done = mail.filter((m) => m.от === DIRECTOR && m.кому !== DIRECTOR && m.статус === 'готово').map((m) => `Готово у ${m.кому}: «${m.тема}» (${m.id})`)
  return { ok: out.length === 0, problems: out, done, summary: `Antigravity ${ag ? 'открыт' : 'закрыт'}, работник Codex ${cw ? 'работает' : cw === false ? 'не запущен' : 'не проверен'}, писем в работе: ${mail.filter((m) => m.статус === 'в работе').length}, новых: ${mail.filter((m) => m.статус === 'новое').length}` }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--watch')) {
    // при продлении наблюдения известное не повторяем: готовое и неполадки, которые уже были до старта
    const first = check()
    const seen = new Set([...first.done, ...(process.argv.includes('--quiet-start') ? first.problems.map((p) => p.replace(/\d+/g, '#')) : [])])
    const go = () => {
      const r = check()
      // ключ без чисел: «молчит 20 мин» и «молчит 25 мин» — одна и та же беда
      for (const p of r.problems) { const k = p.replace(/\d+/g, '#'); if (!seen.has(k)) { seen.add(k); console.log('⚠ ' + p) } }
      for (const d of r.done) if (!seen.has(d)) { seen.add(d); console.log('✅ ' + d) }
    }
    // в простое — учёба по специальности (лимиты в отделы.json)
    const learn = () => {
      if (process.argv.includes('--study')) {
        for (const l of giveStudy()) console.log('📖 ' + l.split('\n')[0])
      }
    }
    // кадры — раз в час (git по всем копиям небыстрый); печатаем только предупреждения
    const hr = () => { for (const s of staff()) if (s.startsWith('⚠') && !seen.has(s)) { seen.add(s); console.log('👔 ' + s.slice(2)) } }
    go(); learn(); hr(); setInterval(() => { go(); learn() }, 5 * 60_000); setInterval(hr, 60 * 60_000)
  } else {
    const r = check()
    console.log(r.summary)
    console.log(r.ok ? 'Всё в порядке.' : r.problems.map((p) => '⚠ ' + p).join('\n'))
    console.log('\nКадры:\n' + staff().map((s) => '  ' + s).join('\n'))
  }
}
