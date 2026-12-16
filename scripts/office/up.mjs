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
  { name: 'портреты AMD', re: /--gpu amd/, args: ['scripts/free-images.mjs', '--local', '--kinds', 'character', '--gpu', 'amd'], env: { SD_PORT: '7861', FAST_PROMPT: '1' }, log: 'fi-auto-amd' },
  { name: 'портреты Intel', re: /--gpu intel/, args: ['scripts/free-images.mjs', '--local', '--kinds', 'character', '--part', '3/4', '--gpu', 'intel'], env: { SD_PORT: '7862', SD_BACKEND: 'diffusion=vulkan1,te=cpu,vae=vulkan1', FAST_PROMPT: '1' }, log: 'fi-auto-intel' },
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
