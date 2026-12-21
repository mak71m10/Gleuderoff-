// Страницы стран для сайта: статья, система власти, история, люди. Только открытое: без тайн, казны, войска, долей сил.
// Тексты статей — vk/статьи-стран/*.md (читаем, не меняем); раздел «Вопрос», теги и промты картинок отрезаются.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { powerGuides } from '../src/renderer/src/components/powerGuides.ts'
import { toParts } from '../src/renderer/src/calendar.ts'

const ROOT = 'resources/default-world'
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
// предложения, которые прямо говорят о скрытом, на открытый сайт не идут
const HIDDEN = /(^|[^а-яё])(тайно|втайне|на самом деле|никто не знает, что|мало кто знает, что)(?![а-яё])/i
// и предложения, которые пересказывают тайну этой же страны (записи `secret`): сверяем по редким общим словам
const stems = (t) => new Set((String(t).toLowerCase().match(/[а-яё]{4,}/g) ?? []).map((x) => x.slice(0, 6)))
const sentences = (t) => String(t ?? '').split(/(?<=[.!?;»])\s+|\n/).filter((x) => x.length > 30)
let secrets = [], rare = new Map(), total = 0, cut = 0
const tells = (x) => {
  if (x.length < 25 || !secrets.length) return false
  const q = stems(x), w = (k) => Math.log(total / (rare.get(k) ?? total))
  return secrets.some((s) => { let v = 0, n = 0; for (const k of q) if (s.has(k)) { v += w(k); n++ } return n >= 4 && v / Math.min(60, [...s].reduce((a, k) => a + w(k), 0)) > 0.36 })
}
const open = (t) => String(t ?? '').split('\n').map((l) => l.split(/(?<=[.!?…»;])\s+(?=[А-ЯЁа-яё«*—-])/).filter((x) => { const bad = HIDDEN.test(x) || tells(x); if (bad) cut++; return !bad }).join(' ')).join('\n').trim().replace(/;$/, '.')
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' }
const slugOf = (s) => [...s.toLowerCase()].map((c) => TR[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Markdown наших статей → HTML. picture(адрес) возвращает путь картинки или null — тогда картинки нет */
async function html(md, picture) {
  const out = []
  for (const block of md.replace(/\r/g, '').split(/\n{2,}/)) {
    const b = block.trim()
    let m
    if (!b || /^-{3,}$/.test(b) || /^#\S/.test(b)) continue
    if ((m = b.match(/^!\[([^\]]*)\]\(([^)]+)\)$/))) {
      const src = await picture?.(m[2])
      if (src) out.push(`<figure class="${m[2].startsWith('portrait:') ? 'face' : 'wide'}"><img src="${src}" alt="${esc(m[1])}" loading="lazy"><figcaption>${inline(m[1])}</figcaption></figure>`)
    } else if (b.startsWith('>>')) out.push(`<p class="pull">${inline(b.replace(/^>>\s?/gm, ' ').trim())}</p>`)
    else if (b.startsWith('>')) out.push(`<blockquote>${inline(b.replace(/^>\s?/gm, '').trim())}</blockquote>`)
    else {
      let list = []
      let para = []
      const flush = () => { if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`); if (list.length) out.push(`<ul>${list.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>`); para = []; list = [] }
      for (const line of b.split('\n')) {
        if ((m = line.match(/^#{1,4}\s+(.*)/))) { flush(); out.push(`<h3>${inline(m[1])}</h3>`) }
        else if ((m = line.match(/^\s*(?:[-•]|\d+\.)\s+(.*)/))) { if (para.length) flush(); list.push(m[1]) }
        else if (line.trim()) { if (list.length) flush(); para.push(line.trim()) }
      }
      flush()
    }
  }
  return out.join('\n')
}

async function articles() {
  const found = new Map()
  const add = async (file, country) => {
    const raw = (await readFile(file, 'utf8')).replace(/\r/g, '')
    const head = raw.match(/^---\n([\s\S]*?)\n---\n/)
    if (!head) throw Error('Нет шапки статьи: ' + file)
    const meta = Object.fromEntries(head[1].split('\n').map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]))
    // последний раздел — вопрос читателям ВК; всё после него служебное
    const text = raw.slice(head[0].length)
    const body = text.split(/\n## Вопрос[^\n]*\n|\n---\n/)[0].trim()
    if (/\n## Картинки|#Gleuderoff/.test(body)) throw Error('В статье осталось служебное: ' + file)
    const name = country ?? meta.country
    ;(found.get(name) ?? found.set(name, []).get(name)).push({ title: meta.title, subtitle: meta.subtitle ?? '', body, dir: file.slice(0, file.lastIndexOf('/')) })
  }
  const dir = 'vk/статьи-стран'
  if (existsSync(dir)) for (const f of (await readdir(dir)).sort()) if (/^\d{4}-\d\d-\d\d-.*\.md$/.test(f)) await add(`${dir}/${f}`)
  if (existsSync('vk/articles/monstarg-emperors/article.md')) await add('vk/articles/monstarg-emperors/article.md', 'Империя')
  return found
}

export async function countries(out, worldPath = ROOT + '/world.json') {
  const w = JSON.parse(await readFile(worldPath, 'utf8'))
  const P = w.vpi?.date ?? w.calendar.present
  const now = (x) => (x.from == null || x.from <= P) && (x.to == null || x.to > P)
  const byId = new Map(w.entries.map((e) => [e.id, e]))
  const year = (d) => toParts(w.calendar, d).year
  const texts = await articles()
  const areas = new Map((w.adminRegions ?? []).map((a) => [a.id, a]))
  const continent = (p) => { let a = areas.get(p.areaId); while (a && a.level !== 'continent') a = areas.get(a.parentId); return a?.name ?? 'Острова' }
  const land = {}
  for (const p of w.provinces) { const o = [...(p.owners ?? [])].reverse().find(([d]) => d == null || d <= P)?.[1]; if (o) { const c = (land[o] ??= {}); c[continent(p)] = (c[continent(p)] ?? 0) + 1 } }

  await mkdir(join(out, 'countries'), { recursive: true })
  await mkdir(join(out, 'faces'), { recursive: true })
  const done = new Map(), jobs = []
  // портрет один раз на размер; рисуем пачкой в конце
  const face = (id, big = false) => {
    const img = byId.get(id)?.base.image
    if (!img || !existsSync(join(ROOT, img))) return null
    const key = img + big
    if (!done.has(key)) {
      const path = `faces/${done.size}.webp`
      done.set(key, path)
      jobs.push(() => sharp(join(ROOT, img)).resize(big ? 520 : 176, big ? 650 : 176, { fit: 'cover', position: 'top', withoutEnlargement: true }).webp({ quality: 78 }).toFile(join(out, path)))
    }
    return done.get(key)
  }
  const hidden = [...w.entries, ...w.states].filter((e) => e.base.secret).map((e) => ({ e, list: sentences(e.base.secret).map(stems) }))
  for (const h of hidden) for (const s of h.list) { total++; for (const k of s) rare.set(k, (rare.get(k) ?? 0) + 1) }
  const index = [], live = w.states.filter((s) => now(s) && land[s.id])
  for (const s of live) {
    // поля страны на сегодня: правитель и строй могли смениться
    const b = { ...s.base }
    for (const c of [...(s.history ?? [])].sort((x, y) => x.date - y.date)) if (c.date <= P) Object.assign(b, c.patch)
    secrets = hidden.filter(({ e }) => e.base.tags?.includes(b.name) || e.base.name === b.name).flatMap((h) => h.list)
    const own = w.entries.filter((e) => e.base.tags?.includes(b.name) || e.stateId === s.id)
    const orgs = own.filter((e) => e.kind === 'organization' && now(e))
    const organ = orgs.find((e) => Object.keys(powerGuides).some((k) => e.base[k]))
    const guide = organ && powerGuides[Object.keys(powerGuides).find((k) => organ.base[k])]
    const place = w.places.find((p) => p.id === b.capitalId)?.base.name
    const mine = texts.get(b.name) ?? []
    const written = []
    for (const a of mine) {
      written.push({
        title: a.title, subtitle: a.subtitle,
        html: await html(a.body, async (src) => {
          if (src.startsWith('portrait:')) return face(src.slice(9), true)
          const file = `${a.dir}/${src}`
          if (!/^img\/[^/]+\.(png|jpe?g|webp)$/.test(src) || !existsSync(file)) return null
          const path = `faces/${done.size}.webp`
          done.set(file, path)
          jobs.push(() => sharp(file).resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 80 }).toFile(join(out, path)))
          return path
        })
      })
    }
    const halls = w.legislatures.filter((l) => l.stateId === s.id && now(l)).slice(0, 4).map((l) => {
      const n = {}
      for (const m of l.members) if (now(m)) n[m.faction] = (n[m.faction] ?? 0) + 1
      return { name: l.name, chair: l.chairTitle ?? '', about: open(l.description), factions: l.factions.filter((f) => n[f.id]).map((f) => ({ name: f.name, color: f.color, n: n[f.id], idea: open(f.ideology) })) }
    }).filter((h) => h.factions.length)
    const person = (id, title) => { const e = byId.get(id); return e && { name: e.base.name, title: title || e.base.props?.occupation || e.base.title || '', about: open(e.base.summary), face: face(id) } }
    const said = JSON.stringify([mine.map((a) => a.body), organ?.base.body, s.factions])
    const people = own.filter((e) => e.kind === 'character' && now(e) && e.id !== b.rulerId && e.base.summary && !HIDDEN.test(e.base.summary))
      .map((e) => ({ e, score: (said.includes(e.id) || said.includes(e.base.name.split(' ')[0] + ' ' + (e.base.name.split(' ')[1] ?? '')) ? 1000 : 0) + (e.base.props?.occupation || e.base.title ? 100 : 0) + Math.min(90, e.base.summary.length / 2) }))
      .sort((x, y) => y.score - x.score).slice(0, 12).map(({ e }) => person(e.id))
    const rulers = (s.history ?? []).filter((c) => (c.patch.ruler || c.patch.rulerId) && c.date <= P).sort((x, y) => x.date - y.date)
      .map((c) => ({ year: year(c.date), name: c.patch.ruler || byId.get(c.patch.rulerId)?.base.name, title: c.patch.rulerTitle ?? '', face: c.patch.rulerId ? face(c.patch.rulerId) : null })).filter((r, i, a) => r.name && r.name !== a[i - 1]?.name)
    // события ранней Империи в базе без меток стран: узнаём их по тексту
    const early = b.name === 'Империя' ? w.entries.filter((e) => e.kind === 'event' && !e.base.tags?.length && /импери|императ|верховн\S+ совет|монстарг/i.test(e.base.name + ' ' + e.base.summary)) : []
    const events = [...own, ...early].filter((e) => e.kind === 'event' && e.from != null && e.from <= P).sort((x, y) => x.from - y.from)
      .map((e) => ({ year: year(e.from), name: e.base.name, about: open(e.base.summary) })).filter((e) => !HIDDEN.test(e.name) && !tells(e.name))
    const dynasty = byId.get(b.dynastyId)
    const slug = slugOf(b.name)
    const page = {
      id: s.id, name: b.name, fullName: b.fullName || '', motto: String(b.motto || '').replace(/^[«"]|[»"]$/g, ''),
      facts: [['Правитель', b.ruler], ['Столица', place], ['Население', b.population], ['Вера', b.religion], ['Народ', b.culture], ['Языки', b.languages]]
        .map(([k, v]) => [k, open(v)]).filter(([, v]) => v),
      about: await html(open(b.description)), articles: written,
      power: {
        form: open(b.government), idea: open(b.ideology), ruler: person(b.rulerId, b.rulerTitle) ?? { name: b.ruler, title: b.rulerTitle || 'Правитель', about: '', face: null },
        bodies: [...halls.map((h) => ({ name: h.name, about: h.chair })), ...orgs.filter((e) => /орган/i.test(e.base.props?.type ?? '') || e === organ).filter((e) => !halls.some((h) => h.name === e.base.name)).map((e) => ({ name: e.base.name, about: open(e.base.summary || e.base.title) }))].slice(0, 6),
        forces: (s.factions ?? []).map((f) => ({ name: f.name, leader: byId.get(f.leader)?.base.name ?? f.leader ?? '', about: open(f.ideology || f.description) })).filter((f) => !HIDDEN.test(f.name)),
        guide: guide ? { authority: open(guide.authority), steps: guide.steps.map(open).filter(Boolean), example: open(guide.example) } : null,
        text: organ ? await html(open(organ.base.body)) : '', halls
      },
      dynasty: dynasty ? { name: dynasty.base.name, about: open(dynasty.base.summary || dynasty.base.body?.split('\n')[0]) } : null,
      rulers, events, people
    }
    await writeFile(join(out, 'countries', slug + '.json'), JSON.stringify(page))
    const lead = written[0]?.subtitle || open(guide?.authority) || open(b.description).split(/(?<=[.!?])\s/)[0]
    index.push({ id: s.id, slug, name: b.name, land: Object.entries(land[s.id]).sort((x, y) => y[1] - x[1])[0][0], size: Object.values(land[s.id]).reduce((x, y) => x + y, 0), lead: lead.replace(/\*/g, ''), article: written.length })
  }
  for (const name of texts.keys()) if (!live.some((s) => s.base.name === name)) throw Error('Статья без страны: ' + name)
  await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await jobs.pop()() }))
  await writeFile(join(out, 'countries.json'), JSON.stringify(index.sort((a, b) => b.size - a.size)))
  // последняя проверка: ни одна тайна мира не попала в файлы дословно
  const all = (await Promise.all(index.map((c) => readFile(join(out, 'countries', c.slug + '.json'), 'utf8')))).join('\n')
  const leaks = [...w.entries, ...w.states].filter((e) => { const t = String(e.base.secret ?? '').replace(/["\\\n]/g, '').slice(0, 60); return t.length > 30 && all.includes(t) })
  if (leaks.length) throw Error('Тайны в страницах: ' + leaks.map((e) => e.base.name).join(', '))
  console.log('страниц стран', index.length, 'со статьями', index.filter((c) => c.article).length, 'портретов', done.size, 'убрано предложений о тайнах', cut)
}
