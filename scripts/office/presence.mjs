// Кто из работников офиса сейчас в сети. Общая часть для переназначения писем (router.mjs) и живой сводки (server.mjs).
// Источники: docs/офис/смены.json (кто ушёл и до какого времени, кто кого заменяет) и docs/офис/статус.json (что пишут сами работники).
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const SHIFTS = path.join(ROOT, 'docs/офис/смены.json')
const STATUS = path.join(ROOT, 'docs/офис/статус.json')
const read = (p, d) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')) } catch { return d } }

// процесс работника жив? (node scripts/office/<скрипт> <аргумент>)
let procCache = { t: 0, list: '' }
function processes() {
  if (Date.now() - procCache.t < 60_000) return procCache.list
  try {
    procCache.list = execSync('powershell -NoProfile -c "Get-CimInstance Win32_Process -Filter \\"name=\'node.exe\' or name=\'powershell.exe\'\\" | % CommandLine"', { encoding: 'utf8', timeout: 20_000, windowsHide: true })
  } catch { procCache.list = '' }
  procCache.t = Date.now()
  return procCache.list
}

export function shifts() { return read(SHIFTS, { работники: {} }).работники || {} }

/** { имя: { online: bool, why: 'причина', subs: ['замена', ...], role } } */
export function presence() {
  const cfg = shifts(), st = read(STATUS, {}), now = Date.now(), procs = processes()
  const out = {}
  for (const [who, c] of Object.entries(cfg)) {
    const s = st[who] || {}
    const said = String(s.сказал || '')
    const age = s.время ? (now - Date.parse(s.время.endsWith('Z') ? s.время : s.время + '+02:00')) / 3600_000 : Infinity
    let online = true, why = s.состояние || 'нет вестей'
    if (c['нет до'] && Date.parse(c['нет до']) > now) { online = false; why = `нет до ${c['нет до'].replace('T', ' ').slice(0, 16)}${c.причина ? ' — ' + c.причина : ''}` }
    else if (c.процесс && procs && !procs.includes(c.процесс)) { online = false; why = 'процесс не запущен' }
    else if (/лимит подписки|квот|Нет ключа|Ключ API отклонён|средств/i.test(said) && age < 12) { online = false; why = said.slice(0, 90) }
    else if (s.состояние === 'ждёт автора' && /пауз/.test(s.делаю || '') && age > 1) { online = false; why = 'очередь на паузе: ' + said.slice(0, 70) }
    out[who] = { online, why, subs: c.замена || [], role: c.роль || '', busy: s.состояние === 'работает', doing: s.делаю || '', task: s.задача || '' }
  }
  return out
}
