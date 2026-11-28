// Учёба в свободное время: кто простаивает, получает урок по своему отделу и пишет конспект в docs/офис/знания/.
//   node scripts/office/study.mjs          — раздать уроки простаивающим (вызывает check.mjs --watch)
//   node scripts/office/study.mjs --dry    — только показать, кому что досталось бы
// Лимиты и темы — docs/офис/отделы.json («учёба» и «темы» у отделов).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { allMail, BOX } from './mail.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const KNOW = path.join(ROOT, 'docs', 'офис', 'знания')
const MAILJS = path.join(ROOT, 'scripts', 'office', 'mail.mjs')

const slug = (s) => s.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 50)
const today = () => new Date().toISOString().slice(0, 10)

function lastActivity(who, mail) {
  const now = Date.now()
  let t = 0
  for (const m of mail) if (m.кому === who) { try { t = Math.max(t, fs.statSync(path.join(BOX, m.id + '.md')).mtimeMs) } catch { /* нет */ } }
  if (who === 'Gemini') {
    try {
      const id = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/офис/antigravity.json'), 'utf8')).разговор
      for (const ext of ['.db', '.db-wal']) { try { t = Math.max(t, fs.statSync(path.join(os.homedir(), '.gemini/antigravity/conversations', id + ext)).mtimeMs) } catch { /* нет */ } }
    } catch { /* нет моста */ }
  }
  if (who === 'Claude') {
    const P = path.join(os.homedir(), '.claude', 'projects')
    // сессии стран (worktree); главная сессия не считается — она говорит с автором
    try {
      for (const d of fs.readdirSync(P).filter((x) => /Gleuderoff.*worktrees/i.test(x))) {
        for (const f of fs.readdirSync(path.join(P, d))) t = Math.max(t, fs.statSync(path.join(P, d, f)).mtimeMs)
      }
    } catch { /* нет */ }
  }
  return t ? (now - t) / 60000 : Infinity
}

export function planStudy() {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/офис/отделы.json'), 'utf8'))
  const st = cfg.учёба || {}
  const mail = allMail()
  const out = []
  for (const who of ['Gemini', 'Codex', 'Claude']) {
    const limit = st.в_день?.[who] ?? 0
    if (!limit) continue
    if (mail.some((m) => m.кому === who && m.статус !== 'готово')) continue // есть работа
    const studiedToday = mail.filter((m) => m.кому === who && /^Учёба/.test(m.тема) && (m.время || '').startsWith(today())).length
    if (studiedToday >= limit) continue
    if (lastActivity(who, mail) < (st.простой_мин ?? 25)) continue
    // тема: первая неизученная из отделов этого помощника, по кругу между отделами
    const done = new Set(mail.filter((m) => /^Учёба/.test(m.тема)).map((m) => m.тема.replace(/^Учёба:\s*/, '')))
    const depts = cfg.отделы.filter((d) => d.кто.includes(who) && d.темы?.length)
    const pool = []
    for (let i = 0; i < 10; i++) for (const d of depts) if (d.темы[i] && !done.has(d.темы[i])) pool.push({ d, topic: d.темы[i] })
    if (!pool.length) continue
    out.push({ who, ...pool[0] })
  }
  return out
}

function lesson(who, d, topic) {
  const n = fs.existsSync(path.join(KNOW, d.id)) ? fs.readdirSync(path.join(KNOW, d.id)).length + 1 : 1
  const file = `docs/офис/знания/${d.id}/${String(n).padStart(2, '0')}-${slug(topic)}.md`
  const text = [
    `Свободное время — учёба по специальности отдела «${d.название}» (${d.задача}).`,
    `Тема: ${topic}`,
    '',
    'Как учиться:',
    '1. Найди, как это устроено: поиск в интернете, если он у тебя есть; иначе — свои знания и код проекта. Ищи настоящие примеры и референсы.',
    '2. Напиши конспект на одну страницу:',
    '   - суть — 5–10 пунктов;',
    '   - референсы — 3–5 (игры, книги, статьи, исторические примеры; ссылки, если есть);',
    '   - как применить в Gleuderoff — 3 конкретных предложения (какие файлы, экраны, механики).',
    `Конспект: ${file}`,
    '3. Допиши одну строку в docs/офис/уроки.md: главный вывод → как применять. Подпишись.',
    '4. Файлы проекта, кроме конспекта и уроков, не меняй. Это учёба, не работа.',
    '5. Ответь на письмо тремя главными выводами.'
  ].join('\n')
  const r = spawnSync(process.execPath, [MAILJS, 'send', 'Claude', who, `Учёба: ${topic}`, text], { encoding: 'utf8' })
  return (r.stdout + r.stderr).trim()
}

export function giveStudy(dry = false) {
  const plan = planStudy()
  return plan.map((p) => dry ? `${p.who} ← ${p.d.название}: ${p.topic}` : `${p.who} ← ${p.topic}\n${lesson(p.who, p.d, p.topic)}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = giveStudy(process.argv.includes('--dry'))
  console.log(r.length ? r.join('\n') : 'Все заняты или уже учились сегодня.')
}
