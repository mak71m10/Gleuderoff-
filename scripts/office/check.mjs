// РџСЂРѕРІРµСЂРєР° РѕС„РёСЃР°: РІСЃРµ Р»Рё СЂР°Р±РѕС‚Р°СЋС‚ Рё РЅРµ Р·Р°СЃС‚СЂСЏР»Рѕ Р»Рё С‡С‚Рѕ-С‚Рѕ.
//   node scripts/office/check.mjs           вЂ” РѕС‚С‡С‘С‚ РѕРґРёРЅ СЂР°Р·
//   node scripts/office/check.mjs --watch   вЂ” РїСЂРѕРІРµСЂСЏС‚СЊ СЂР°Р· РІ 5 РјРёРЅСѓС‚ Рё РїРµС‡Р°С‚Р°С‚СЊ С‚РѕР»СЊРєРѕ РЅРѕРІС‹Рµ РЅРµРїРѕР»Р°РґРєРё (РґР»СЏ РЅР°Р±Р»СЋРґРµРЅРёСЏ Claude)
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
  for (const ext of ['.db', '.db-wal']) { try { t = Math.max(t, fs.statSync(path.join(AG, 'conversations', id + ext)).mtimeMs) } catch { /* РЅРµС‚ */ } }
  return t ? Date.now() - t : Infinity
}

// РљР°РґСЂС‹: РѕС†РµРЅРєР° СЂР°Р±РѕС‚С‹ Рё РєР°РЅРґРёРґР°С‚С‹ РЅР° СѓРІРѕР»СЊРЅРµРЅРёРµ (СЃРј. docs/РѕС„РёСЃ/РєР°РґСЂС‹.md)
export function staff() {
  const out = []
  const mail = allMail()
  for (const who of ['Gemini', 'Codex', 'Qwen']) { // DeepSeek СѓРІРѕР»РµРЅ 04.12.2026
    const done = mail.filter((m) => m.РєРѕРјСѓ === who && m.СЃС‚Р°С‚СѓСЃ === 'РіРѕС‚РѕРІРѕ' && !/^РЈС‡С‘Р±Р°/.test(m.С‚РµРјР°))
    const failed = done.filter((m) => { const a = m.body.split('### РћС‚РІРµС‚').at(-1) || ''; return /РќРµ РїРѕР»СѓС‡РёР»РѕСЃСЊ/.test(a) && !/usage limit|Р»РёРјРёС‚ РїРѕРґРїРёСЃРєРё/i.test(a) })
    out.push(`${who}: СЃРґРµР»Р°РЅРѕ ${done.length - failed.length}, РїСЂРѕРІР°Р»РµРЅРѕ ${failed.length}`)
    const last2 = done.slice(-2)
    if (last2.length === 2 && last2.every((m) => failed.includes(m))) out.push(`вљ  ${who}: РґРІР° РїСЂРѕРІР°Р»Р° РїРѕРґСЂСЏРґ вЂ” СЂР°Р·РѕР±СЂР°С‚СЊСЃСЏ (РєР°РґСЂС‹.md, Рї. 3)`)
  }
  // СЃРµСЃСЃРёРё Claude: РєРѕРїРёСЏ РїСЂРѕРµРєС‚Р° Р±РµР· РЅРµСЃРґР°РЅРЅРѕР№ СЂР°Р±РѕС‚С‹ Рё Р±РµР· РґРµР»Р° Р±РѕР»СЊС€Рµ СЃСѓС‚РѕРє вЂ” РєР°РЅРґРёРґР°С‚ РЅР° СѓРІРѕР»СЊРЅРµРЅРёРµ
  const WT = path.join(ROOT, '.claude', 'worktrees')
  const P = path.join(os.homedir(), '.claude', 'projects')
  let wts = []
  try { wts = fs.readdirSync(WT) } catch { /* РЅРµС‚ РєРѕРїРёР№ */ }
  for (const w of wts) {
    const dir = path.join(WT, w)
    let branch = '', ahead = 0, dirty = 0
    try {
      branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd: dir, encoding: 'utf8' }).trim()
      ahead = Number(execSync(`git rev-list --count main..${branch}`, { cwd: dir, encoding: 'utf8' }).trim())
      dirty = execSync('git status --short --untracked-files=no', { cwd: dir, encoding: 'utf8' }).split('\n').filter(Boolean).length
    } catch { continue }
    if (branch === 'HEAD') continue // РєРѕРїРёСЏ СѓР¶Рµ СѓРІРѕР»РµРЅРЅРѕР№ СЃРµСЃСЃРёРё, РµС‘ СѓР±РёСЂР°РµС‚ РїСЂРёР»РѕР¶РµРЅРёРµ
    let last = 0
    try {
      const pd = fs.readdirSync(P).find((d) => d.endsWith('worktrees-' + w))
      if (pd) for (const f of fs.readdirSync(path.join(P, pd))) last = Math.max(last, fs.statSync(path.join(P, pd, f)).mtimeMs)
    } catch { /* РЅРµС‚ Р¶СѓСЂРЅР°Р»Р° */ }
    const idleH = last ? Math.round((Date.now() - last) / 3600_000) : null
    if (idleH !== null && idleH >= 24 && ahead === 0 && dirty === 0) out.push(`вљ  РљР°РЅРґРёРґР°С‚ РЅР° СѓРІРѕР»СЊРЅРµРЅРёРµ: СЃРµСЃСЃРёСЏ ${w} вЂ” Р±РµР· РґРµР»Р° ${idleH} С‡, РІСЃСЏ СЂР°Р±РѕС‚Р° РІ main`)
    else if (idleH !== null && idleH >= 24 && ahead > 0) out.push(`РЎРµСЃСЃРёСЏ ${w}: Р±РµР· РґРµР»Р° ${idleH} С‡, РЅРѕ ${ahead} РєРѕРјРјРёС‚РѕРІ РЅРµ СЃР»РёС‚Рѕ вЂ” СЃРЅР°С‡Р°Р»Р° СЃР»РёС‚СЊ РёР»Рё СЂРµС€РёС‚СЊ`)
  }
  return out
}

export function check() {
  const out = []
  const now = Date.now()
  const mail = allMail()
  // РґРёСЃРє C: вЂ” РЅР° РЅС‘Рј РІСЂРµРјРµРЅРЅС‹Рµ С„Р°Р№Р»С‹ РІСЃРµС… РЅРµР№СЂРѕСЃРµС‚РµР№; РїСЂРё РЅСѓР»Рµ РІСЃС‚Р°СЋС‚ РІСЃРµ СЃРµСЃСЃРёРё СЂР°Р·РѕРј
  try { const s = fs.statfsSync(os.homedir()); const gb = (s.bavail * s.bsize) / 2 ** 30; if (gb < 3) out.push(`РќР° РґРёСЃРєРµ C: РѕСЃС‚Р°Р»РѕСЃСЊ ${gb.toFixed(1)} Р“Р‘ вЂ” СЃРµСЃСЃРёРё СЃРєРѕСЂРѕ РІСЃС‚Р°РЅСѓС‚, РЅСѓР¶РЅРѕ РѕСЃРІРѕР±РѕРґРёС‚СЊ РјРµСЃС‚Рѕ`) } catch { /* РЅРµС‚ statfs */ }
  const ag = antigravityOpen()
  const waitingGemini = mail.filter((m) => m.РєРѕРјСѓ === 'Gemini' && m.СЃС‚Р°С‚СѓСЃ !== 'РіРѕС‚РѕРІРѕ')
  if (!ag && waitingGemini.length) out.push(`Antigravity Р·Р°РєСЂС‹С‚, Р° Gemini Р¶РґСѓС‚ РїРёСЃСЊРјР°: ${waitingGemini.length}. РћС‚РєСЂРѕР№ Antigravity, РїРѕС‚РѕРј: node scripts/office/antigravity.mjs pending`)
  const codexMail = mail.filter((m) => m.РєРѕРјСѓ === 'Codex' && m.СЃС‚Р°С‚СѓСЃ !== 'РіРѕС‚РѕРІРѕ')
  for (const [worker, command] of [['Qwen', 'qwen queue'], ['Groq', 'groq queue'], ['Cerebras', 'cerebras queue'], ['GeminiAPI', 'gemini queue'], ['OpenRouter', 'openrouter queue'], ['FreeLLM', 'freellm queue']]) {
    const pending = mail.filter((m) => m.РєРѕРјСѓ === worker && m.СЃС‚Р°С‚СѓСЃ !== 'РіРѕС‚РѕРІРѕ')
    if (!pending.length) continue
    let status = ''
    try { status = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/РѕС„РёСЃ/СЃС‚Р°С‚СѓСЃ.json'), 'utf8'))[worker]?.СЃРєР°Р·Р°Р» } catch { /* СЃС‚Р°С‚СѓСЃ РµС‰С‘ РЅРµ Р·Р°РїРёСЃР°РЅ */ }
    out.push(`${worker}: РІ РѕС‡РµСЂРµРґРё ${pending.length}. ${status || `РЎРѕСЃС‚РѕСЏРЅРёРµ: node scripts/office/deepseek.mjs ${command}`}`)
  }
  const cw = codexWorker()
  if (cw === false && codexMail.length) out.push(`Р Р°Р±РѕС‚РЅРёРє Codex РЅРµ Р·Р°РїСѓС‰РµРЅ, Р° Codex Р¶РґСѓС‚ РїРёСЃСЊРјР°: ${codexMail.length}. Р—Р°РїСѓСЃС‚Рё: node scripts/office/worker.mjs codex`)
  let office = ''
  try { office = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/РѕС„РёСЃ/antigravity.json'), 'utf8')).СЂР°Р·РіРѕРІРѕСЂ } catch { /* РЅРµС‚ */ }
  for (const m of mail) {
    if (m.СЃС‚Р°С‚СѓСЃ !== 'РІ СЂР°Р±РѕС‚Рµ') continue
    const age = now - fs.statSync(path.join(BOX, m.id + '.md')).mtimeMs
    if (m.РєРѕРјСѓ === 'Gemini' && office) {
      const quiet = convAge(office)
      if (quiet > 15 * 60_000 && age > 15 * 60_000) out.push(`Gemini РјРѕР»С‡РёС‚ ${min(quiet)} РјРёРЅ РїРѕ РїРёСЃСЊРјСѓ В«${m.С‚РµРјР°}В» (${m.id}) вЂ” РІРѕР·РјРѕР¶РЅРѕ, Р¶РґС‘С‚ СЂР°Р·СЂРµС€РµРЅРёСЏ РІ Antigravity РёР»Рё Р·Р°СЃС‚СЂСЏР»`)
    } else if (m.РєРѕРјСѓ === 'Codex') {
      if (age > 60 * 60_000) out.push(`Codex РґРµР»Р°РµС‚ РїРёСЃСЊРјРѕ В«${m.С‚РµРјР°}В» СѓР¶Рµ ${min(age)} РјРёРЅ (${m.id})`)
    }
  }
  for (const m of mail) if (m.РєРѕРјСѓ === DIRECTOR && m.СЃС‚Р°С‚СѓСЃ === 'РЅРѕРІРѕРµ') out.push(`РџРёСЃСЊРјРѕ РґР»СЏ РґРёСЂРµРєС‚РѕСЂР° РѕС‚ ${m.РѕС‚}: В«${m.С‚РµРјР°}В» (${m.id})`)
  const done = mail.filter((m) => m.РѕС‚ === DIRECTOR && m.РєРѕРјСѓ !== DIRECTOR && m.СЃС‚Р°С‚СѓСЃ === 'РіРѕС‚РѕРІРѕ').map((m) => `Р“РѕС‚РѕРІРѕ Сѓ ${m.РєРѕРјСѓ}: В«${m.С‚РµРјР°}В» (${m.id})`)
  return { ok: out.length === 0, problems: out, done, summary: `Antigravity ${ag ? 'РѕС‚РєСЂС‹С‚' : 'Р·Р°РєСЂС‹С‚'}, СЂР°Р±РѕС‚РЅРёРє Codex ${cw ? 'СЂР°Р±РѕС‚Р°РµС‚' : cw === false ? 'РЅРµ Р·Р°РїСѓС‰РµРЅ' : 'РЅРµ РїСЂРѕРІРµСЂРµРЅ'}, РїРёСЃРµРј РІ СЂР°Р±РѕС‚Рµ: ${mail.filter((m) => m.СЃС‚Р°С‚СѓСЃ === 'РІ СЂР°Р±РѕС‚Рµ').length}, РЅРѕРІС‹С…: ${mail.filter((m) => m.СЃС‚Р°С‚СѓСЃ === 'РЅРѕРІРѕРµ').length}` }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--watch')) {
    // РїСЂРё РїСЂРѕРґР»РµРЅРёРё РЅР°Р±Р»СЋРґРµРЅРёСЏ РёР·РІРµСЃС‚РЅРѕРµ РЅРµ РїРѕРІС‚РѕСЂСЏРµРј: РіРѕС‚РѕРІРѕРµ Рё РЅРµРїРѕР»Р°РґРєРё, РєРѕС‚РѕСЂС‹Рµ СѓР¶Рµ Р±С‹Р»Рё РґРѕ СЃС‚Р°СЂС‚Р°
    const first = check()
    const seen = new Set([...first.done, ...(process.argv.includes('--quiet-start') ? first.problems.map((p) => p.replace(/\d+/g, '#')) : [])])
    const go = () => {
      const r = check()
      // РєР»СЋС‡ Р±РµР· С‡РёСЃРµР»: В«РјРѕР»С‡РёС‚ 20 РјРёРЅВ» Рё В«РјРѕР»С‡РёС‚ 25 РјРёРЅВ» вЂ” РѕРґРЅР° Рё С‚Р° Р¶Рµ Р±РµРґР°
      for (const p of r.problems) { const k = p.replace(/\d+/g, '#'); if (!seen.has(k)) { seen.add(k); console.log('вљ  ' + p) } }
      for (const d of r.done) if (!seen.has(d)) { seen.add(d); console.log('вњ… ' + d) }
    }
    // РІ РїСЂРѕСЃС‚РѕРµ вЂ” СѓС‡С‘Р±Р° РїРѕ СЃРїРµС†РёР°Р»СЊРЅРѕСЃС‚Рё (Р»РёРјРёС‚С‹ РІ РѕС‚РґРµР»С‹.json)
    const learn = () => {
      if (process.argv.includes('--study')) {
        for (const l of giveStudy()) console.log('рџ“– ' + l.split('\n')[0])
      }
    }
    // РєР°РґСЂС‹ вЂ” СЂР°Р· РІ С‡Р°СЃ (git РїРѕ РІСЃРµРј РєРѕРїРёСЏРј РЅРµР±С‹СЃС‚СЂС‹Р№); РїРµС‡Р°С‚Р°РµРј С‚РѕР»СЊРєРѕ РїСЂРµРґСѓРїСЂРµР¶РґРµРЅРёСЏ
    const hr = () => { for (const s of staff()) if (s.startsWith('вљ ') && !seen.has(s)) { seen.add(s); console.log('рџ‘” ' + s.slice(2)) } }
    go(); learn(); hr(); setInterval(() => { go(); learn() }, 5 * 60_000); setInterval(hr, 60 * 60_000)
  } else {
    const r = check()
    console.log(r.summary)
    console.log(r.ok ? 'Р’СЃС‘ РІ РїРѕСЂСЏРґРєРµ.' : r.problems.map((p) => 'вљ  ' + p).join('\n'))
    console.log('\nРљР°РґСЂС‹:\n' + staff().map((s) => '  ' + s).join('\n'))
  }
}
