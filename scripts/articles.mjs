// Статьи о государствах: src/renderer/src/articles/<id страны>.md — их показывает карточка страны и сайт.
//   node scripts/articles.mjs import            — перенести готовые статьи ВК (vk/ только читаем)
//   node scripts/articles.mjs write [потоков]   — дописать недостающие через Codex по открытым сведениям о стране
//   node scripts/articles.mjs check             — проверить все статьи
// Тайн в выжимке нет: она собрана из страниц сайта, где предложения о тайном уже вырезаны.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { countries } from './site-countries.mjs'

const ROOT = 'resources/default-world', DIR = 'src/renderer/src/articles', TMP = join(process.env.TEMP ?? '.', 'gleuderoff-articles')
mkdirSync(DIR, { recursive: true }); mkdirSync(TMP, { recursive: true })
const w = JSON.parse(readFileSync(ROOT + '/world.json', 'utf8'))
const byName = new Map(w.entries.filter((e) => e.kind === 'character').map((e) => [e.base.name, e]))
const byId = new Map(w.entries.map((e) => [e.id, e]))
const plain = (h) => String(h ?? '').replace(/<\/(p|li|h3)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim()

/** ошибки статьи; people — кого можно показать портретом */
export function problems(text) {
  const bad = [], body = text.replace(/^---[\s\S]*?\n---\n/, '')
  if (!/^---\ntitle: .+\nsubtitle: .+\ncountry: .+\n(date: .+\n)?---\n/.test(text)) bad.push('шапка')
  if (body.length < 3500) bad.push('коротко: ' + body.length)
  for (const [, id] of body.matchAll(/portrait:([\w-]+)/g)) if (!byId.get(id)?.base.image) bad.push('нет портрета ' + id)
  if ((body.match(/\]\(portrait:/g) ?? []).length < 2) bad.push('мало портретов')
  if (/## Вопрос|#Gleuderoff|на самом деле|🔒/i.test(body)) bad.push('служебное или тайна')
  if (/[a-z]{4,}/i.test(body.replace(/\]\([^)]*\)/g, ''))) bad.push('латиница')
  return bad
}

async function importVk() {
  mkdirSync(DIR + '/img', { recursive: true })
  const list = readdirSync('vk/статьи-стран').filter((f) => /^\d{4}.*\.md$/.test(f)).map((f) => ['vk/статьи-стран', f])
  list.push(['vk/articles/monstarg-emperors', 'article.md'])
  for (const [dir, f] of list) {
    const raw = readFileSync(join(dir, f), 'utf8').replace(/\r/g, ''), head = raw.match(/^---\n([\s\S]*?)\n---\n/)
    const meta = Object.fromEntries(head[1].split('\n').map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]))
    const country = f === 'article.md' ? 'Империя' : meta.country, s = w.states.find((x) => x.base.name === country)
    let body = raw.slice(head[0].length).split(/\n## Вопрос[^\n]*\n|\n---\n/)[0].trim(), n = 0
    for (const [all, , src] of [...body.matchAll(/!\[([^\]]*)\]\(((?!portrait:)[^)]+)\)/g)]) {
      if (!existsSync(join(dir, src))) { body = body.replace(all, ''); continue }
      const to = `img/${s.id}-${++n}.webp`
      await sharp(join(dir, src)).resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 80 }).toFile(join(DIR, to))
      body = body.replace(all, all.replace(src, to))
    }
    writeFileSync(`${DIR}/${s.id}.md`, `---\ntitle: ${meta.title}\nsubtitle: ${meta.subtitle ?? ''}\ncountry: ${country}\n---\n${body.replace(/\n{3,}/g, '\n\n')}\n`)
    console.log('перенесена', country)
  }
}

function dossier(p) {
  const face = (name) => { const e = byName.get(name); return e?.base.image ? ` [портрет: ${e.id}]` : '' }
  const cut = (t, n) => { t = plain(t); return t.length > n ? t.slice(0, t.lastIndexOf('.', n) + 1) : t }
  return [
    `# ${p.name} (${p.fullName})`, p.motto && 'Девиз: ' + p.motto, p.facts.map(([k, v]) => `${k}: ${v}`).join('\n'), cut(p.about, 2500),
    `## Власть\n${p.power.form}. ${p.power.idea}\nПравитель: ${p.power.ruler.name}, ${p.power.ruler.title}${face(p.power.ruler.name)}. ${p.power.ruler.about}`,
    p.power.bodies.map((b) => `Орган: ${b.name}. ${b.about}`).join('\n'), p.power.guide && [p.power.guide.authority, ...p.power.guide.steps, p.power.guide.example].join('\n'),
    cut(p.power.text, 5000), '## Силы\n' + p.power.forces.map((f) => `${f.name} (${f.leader}${face(f.leader)}): ${f.about}`).join('\n'),
    p.dynasty && `## Династия\n${p.dynasty.name}. ${p.dynasty.about}`, '## Правители\n' + p.rulers.map((r) => `${r.year}: ${r.name}, ${r.title}${face(r.name)}`).join('\n'),
    '## События\n' + p.events.slice(-28).map((e) => `${e.year}: ${e.name}. ${cut(e.about, 380)}`).join('\n'), '## Люди сегодня\n' + p.people.map((x) => `${x.name}, ${x.title}${face(x.name)}: ${cut(x.about, 350)}`).join('\n')
  ].filter(Boolean).join('\n\n')
}

const RULES = `Ты пишешь статьи о государствах мира Gleuderoff (сейчас 1010 год, Третья эпоха) для игроков ролевой игры. Файлы не открывай и команды не запускай: всё нужное ниже. Верни только тексты статей.

Как писать:
- Летописец, который знает мир изнутри: спокойно, конкретно, с сухой иронией. Рассказ, а не справка.
- Первая фраза: сцена, человек с именем, число или вещь. Не «В мире…», не «Здесь…».
- Из статьи должно быть ясно: что за страна и где, как в ней устроена власть (подробно и на живом примере), кто правит и чего хочет, какие силы спорят, главные события, с кем соседствует, чем живёт сейчас. Последний раздел о 1010 годе.
- 5000–8000 знаков, 4–6 разделов «## Заголовок». Заголовки образные и точные.
- Только факты из выжимки. Не выдумывай имён, дат, чисел, причин. Чего нет, о том молчи. Казну и численность войск не называй.
- Портреты: 3–5 на статью, отдельной строкой: ![Имя, кто это](portrait:идентификатор). Только идентификаторы из пометок [портрет: …] этой же страны, рядом с абзацем об этом человеке. Правитель обязательно, если у него есть портрет.
- Оценки заменяй поступками. Без «не просто X, а Y», «именно здесь», «так началась», троек прилагательных, риторических вопросов, «является», «таким образом», эмодзи, хештегов и латиницы. Тире не больше одного на абзац. Длина фраз разная.
- Не обращайся к читателю и не заканчивай вопросом.

Формат каждой статьи строго:
=== идентификатор страны
---
title: заголовок до 70 знаков
subtitle: одна-две фразы, о чём страна
country: название страны
---
текст`

function codex(prompt, out) {
  return new Promise((ok) => {
    const js = join(process.env.APPDATA, 'npm/node_modules/@openai/codex/bin/codex.js')
    const p = spawn(process.execPath, [js, 'exec', '-m', 'gpt-6.3-astra', '-c', 'model_reasoning_effort=medium', '--sandbox', 'read-only', '--skip-git-repo-check', '-C', TMP, '-o', out], { stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true })
    let err = ''; p.stderr.on('data', (d) => { err = (err + d).slice(-3000) }); p.stdin.end(prompt)
    p.on('close', (code) => ok({ code, err, text: code === 0 && existsSync(out) ? readFileSync(out, 'utf8').replace(/\r/g, '') : '' }))
  })
}

async function write(threads) {
  const site = join(TMP, 'site'); mkdirSync(site, { recursive: true })
  await countries(site)
  const index = JSON.parse(readFileSync(site + '/countries.json', 'utf8')).filter((c) => !existsSync(`${DIR}/${c.id}.md`))
  const sample = readFileSync(`${DIR}/${w.states.find((s) => s.base.name === 'Королевство Темерия').id}.md`, 'utf8').slice(0, 5000)
  const batches = []; while (index.length) batches.push(index.splice(0, 3))
  console.log('осталось пачек', batches.length)
  let stop = false, n = 0
  await Promise.all(Array.from({ length: threads }, async () => {
    while (batches.length && !stop) {
      const b = batches.shift(), k = ++n
      const { code, err, text } = await codex([RULES, 'Образец голоса (чужая страна, факты не брать):\n' + sample, ...b.map((c) => `=== ВЫЖИМКА ${c.id}\n` + dossier(JSON.parse(readFileSync(`${site}/countries/${c.slug}.json`, 'utf8'))))].join('\n\n'), join(TMP, `ответ-${k}.md`))
      if (code !== 0) { console.log('сбой', code, err.slice(-400)); if (/limit/i.test(err)) stop = true; continue }
      for (const part of text.split(/^=== /m).slice(1)) {
        const id = part.slice(0, part.indexOf('\n')).trim(), body = part.slice(part.indexOf('\n') + 1).trim() + '\n', c = b.find((x) => x.id === id)
        if (!c) { console.log('чужой id', id); continue }
        const bad = problems(body)
        if (bad.length) { writeFileSync(join(TMP, `брак-${id}.md`), body); console.log('✗', c.name, bad.join('; ')); continue }
        writeFileSync(`${DIR}/${id}.md`, body); console.log('✓', c.name, body.length)
      }
    }
  }))
  console.log(stop ? 'остановлено: лимит' : 'готово')
}

const [cmd, arg] = process.argv.slice(2)
if (cmd === 'import') await importVk()
if (cmd === 'write') await write(+arg || 3)
if (cmd === 'check') { let n = 0; for (const f of readdirSync(DIR).filter((x) => x.endsWith('.md'))) { n++; const bad = problems(readFileSync(`${DIR}/${f}`, 'utf8')); if (bad.length) console.log(f, bad.join('; ')) } console.log('статей', n) }
