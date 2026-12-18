// Поднять весь офис Gleuderoff: что не запущено — запускается отдельным процессом, который переживёт сессию.
//   node scripts/office/up.mjs          — проверить и поднять
//   node scripts/office/up.mjs --dry    — только показать, что работает
// Портреты: AMD (порт 7861) рисует всех людей без портрета, Intel (7862) — свою четверть; промпт из props.look.
import { execSync, spawn } from 'node:child_process'
import { existsSync, openSync } from 'node:fs'

const ROOT = 'E:/Проект Gleuderoff'
const dry = process.argv.includes('--dry')
const ps = JSON.parse(execSync(`powershell -NoProfile -Command "Get-CimInstance Win32_Process | ? { $_.CommandLine } | select ProcessId,Name,CommandLine | ConvertTo-Json -Compress"`, { maxBuffer: 64 << 20 }).toString().replace(/[\u0000-\u001f]/g, " ") || '[]')
const has = (re) => ps.some((p) => re.test(p.CommandLine))

const FREELLM = 'C:/Users/mak71/AppData/Local/Programs/freellmapi-desktop/FreeLLMAPI.exe'
const jobs = [
  { name: 'FreeLLMAPI', re: /FreeLLMAPI\.exe/i, cmd: FREELLM, args: [], exe: true },
  { name: 'сервер офиса', re: /office[\\/]server\.mjs/, args: ['scripts/office/server.mjs'], log: 'office-server' },
  { name: 'диспетчер', re: /office[\\/]router\.mjs/, args: ['scripts/office/router.mjs'], log: 'office-router' },
  { name: 'Codex', re: /office[\\/]worker\.mjs codex/, args: ['scripts/office/worker.mjs', 'codex'], log: 'office-codex' },
  { name: 'FreeLLM', re: /deepseek\.mjs freellm/, args: ['scripts/office/deepseek.mjs', 'freellm', 'loop'], log: 'office-freellm' },
  { name: 'OpenRouter', re: /deepseek\.mjs openrouter/, args: ['scripts/office/deepseek.mjs', 'openrouter', 'loop'], log: 'office-or' },
  { name: 'Gemini', re: /deepseek\.mjs gemini/, args: ['scripts/office/deepseek.mjs', 'gemini', 'loop'], log: 'office-gemini' },
  // 18.12.2026: видеокарты под портреты больше не занимаем (ПК тормозит, качество плохое) — облачный Pollinations
  { name: 'портреты (облако)', re: /free-images\.mjs.*--cloud/, args: ['scripts/free-images.mjs', '--kinds', 'character', '--cloud'], env: { IMG_MODEL: 'pollinations', FAST_PROMPT: '1' }, log: 'portraits-poll' },
]
// ручные очереди портретов (без метки --gpu) занимают видеокарты по счёту: первая — AMD, вторая — Intel
let manual = ps.filter((p) => /free-images\.mjs[^\n]*--local/.test(p.CommandLine) && !/--gpu/.test(p.CommandLine)).length
const out = []
for (const j of jobs) {
  const on = has(j.re) || (/^портреты/.test(j.name) && manual > 0 && manual--)
  if (on) { out.push(`✓ ${j.name}`); continue }
  if (j.exe && !existsSync(j.cmd)) { out.push(`? ${j.name}: нет файла`); continue }
  if (dry) { out.push(`✗ ${j.name} — не запущен`); continue }
  const log = j.log ? openSync(`E:/Temp/${j.log}.log`, 'a') : 'ignore'
  const p = spawn(j.exe ? j.cmd : process.execPath, j.exe ? j.args : j.args, { cwd: ROOT, detached: true, windowsHide: true, stdio: ['ignore', log, log], env: { ...process.env, ...(j.env || {}) } })
  p.unref()
  out.push(`↑ ${j.name} запущен (pid ${p.pid})`)
}
console.log(out.join('\n'))
