// Учебники истории: по одному на каждый континент и по тому на крупный регион Лоры и Лизы.
// Материал берётся из хроник стран (docs/лор/хроники/*.md, раздел «История»), а где хроники нет — из записи «Хроника» в мире;
// таблицы лет — из записей-событий. Тайны не берутся: блоки «Тайна», «на самом деле» и «для мастера» отбрасываются.
import { existsSync, readFileSync } from 'fs'

const CH = 'docs/лор/хроники'
const year = (d) => Math.floor(d / 500) + 1
const EPOCHS = [
  { n: 0, title: 'Тёмные века', span: 'до 1 г.', lo: -1e9, hi: 0 },
  { n: 1, title: 'Первая эпоха', span: '1–150', lo: 1, hi: 149 },
  { n: 2, title: 'Вторая (Имперская) эпоха', span: '150–980', lo: 150, hi: 979 },
  { n: 3, title: 'Третья эпоха', span: '980–1010', lo: 980, hi: 1e9 }
]
const epochOfYear = (y) => (y < 1 ? 0 : y < 150 ? 1 : y < 980 ? 2 : 3)
const epochOfHeading = (h) => (/тёмн|темн/i.test(h) ? 0 : /перв/i.test(h) ? 1 : /втор|имперск/i.test(h) ? 2 : /трет/i.test(h) ? 3 : null)

const SECRET = /^\*\*(Тайна|Тайное|Для мастера|Мастер)|на самом деле|для мастера|мастеру:|\bсекрет[:\s]/i
const KEYS = /войн|битв|присяг|основ|договор|восстани|пад[аеё]|коронац|объедин|чума|вторжен|переворот|реформ|осад|поход|раскол|революц|мятеж|союз|династи|конституц|брак|гибел|смерть|умира|строит|открыт|закон|указ|орден/i
const STRIP = (t) => String(t ?? '').replace(/\n*_[^_\n]*черновик[^_\n]*_\s*$/g, '').trim()

function clip(t, max) {
  t = t.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  const dot = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '), cut.lastIndexOf('; '))
  if (dot > max * 0.5) return cut.slice(0, dot + 1)
  return cut.slice(0, cut.lastIndexOf(' ')) + '…'
}

/** Хроника страны из md: список { epoch, lead, text, year } */
const cache = new Map()
function chronicleOf(name, noteBody) {
  if (cache.has(name)) return cache.get(name)
  const items = []
  const file = `${CH}/${name}.md`
  if (existsSync(file)) {
    const src = readFileSync(file, 'utf8').replace(/\r/g, '')
    const a = src.indexOf('## 2. История')
    if (a >= 0) {
      const rest = src.slice(a + 13)
      const b = rest.search(/\n## /)
      const lines = (b >= 0 ? rest.slice(0, b) : rest).split('\n')
      let ep = null
      let cur = null
      const push = () => {
        if (cur) items.push(cur)
        cur = null
      }
      for (const raw of lines) {
        const l = raw.trimEnd()
        if (/^###\s/.test(l)) {
          push()
          const e = epochOfHeading(l)
          if (e != null) ep = e
          continue
        }
        if (!l.trim()) {
          push()
          continue
        }
        if (/^- /.test(l)) {
          push()
          cur = { epoch: ep, raw: l.slice(2) }
        } else if (cur && /^\s+/.test(raw)) cur.raw += ' ' + l.trim()
        else if (cur) cur.raw += ' ' + l.trim()
        else cur = { epoch: ep, raw: l.trim() }
      }
      push()
    }
  } else if (noteBody) {
    for (const m of STRIP(noteBody).matchAll(/^## (-?\d+)\s*[·.\-—]\s*(.+)\n([\s\S]*?)(?=\n## |\s*$)/gm)) items.push({ epoch: epochOfYear(Number(m[1])), raw: `**${m[1]} г. ${m[2].trim()}.** ${m[3].trim()}` })
  }
  const out = []
  for (const it of items) {
    const raw = it.raw.trim()
    if (SECRET.test(raw) || raw.length < 40) continue
    const lm = /^\*\*(.+?)\*\*\s*(.*)$/.exec(raw)
    const lead = lm ? lm[1].replace(/\.$/, '') : ''
    const text = lm ? lm[2] : raw
    const ym = /(?:^|[^\d])(\d{1,4})\s*(?:г\.|г\b|год|[–-]\d)/.exec(lead) ?? /^(\d{1,4})\b/.exec(lead)
    const y = ym ? Number(ym[1]) : null
    const epoch = it.epoch ?? (y != null ? epochOfYear(y) : 2)
    out.push({ epoch, lead, text: text.replace(/\*\*/g, '').replace(/\[\[([^\]|]+)\|?[^\]]*\]\]/g, '$1'), year: y, order: out.length })
  }
  cache.set(name, out)
  return out
}

function pick(items, k, max) {
  const scored = items.map((it, i) => ({
    it,
    i,
    s: (it.year != null ? 3 : 0) + (KEYS.test(it.lead + ' ' + it.text) ? 2 : 0) + (it.text.length > 90 ? 1 : 0) + (/\*\*/.test(it.lead) ? 0 : 0) - i * 0.001
  }))
  scored.sort((a, b) => b.s - a.s)
  return scored.slice(0, k).sort((a, b) => a.i - b.i).map((x) => x.it)
}
const itemLine = (it, max) => {
  const body = clip(it.text, max)
  return it.lead ? `**${it.lead}.** ${body}` : body
}

const BIG_EVENT = /Война|Битва|Основание государства|Переворот|Революция|Распад|Объединение|Договор|Присяга|Конституция|Осада|Восстание|Святой поход|Реформа|Раскол|Мятеж|Отделение|Расширение|Эпоха|Резня|Набег|Бедствие|Кризис|Открытие|Закон|Устав|Выборы|Дипломатия/

export default function history({ E, entries, world }) {
  // ---- справочник: государство → континент, префиксы записей
  const ar = new Map(world.adminRegions.map((a) => [a.id, a]))
  const up = (id, lvl) => {
    let a = ar.get(id)
    while (a && a.level !== lvl) a = ar.get(a.parentId)
    return a?.name
  }
  const votes = {}
  for (const p of world.provinces) if (p.state) ((votes[p.state] ??= {})[up(p.areaId, 'continent')] = (votes[p.state][up(p.areaId, 'continent')] ?? 0) + 1)
  const states = world.states.filter((s) => !String(s.id).startsWith('hist-') && votes[s.id])
  const cont = new Map(states.map((s) => [s.id, Object.entries(votes[s.id]).sort((a, b) => b[1] - a[1])[0][0]]))
  const prefix = new Map()
  for (const s of states) for (const k of [s.base.rulerId, s.base.capitalId]) {
    const m = /^lore-([a-z]+)-/.exec(k || '')
    if (m && !prefix.has(m[1])) prefix.set(m[1], s)
  }
  const byId = new Map(world.entries.map((e) => [e.id, e]))
  const stateOfEvent = (e) => {
    const m = /^lore-([a-z]+)-/.exec(e.id)
    return m ? prefix.get(m[1]) : undefined
  }
  const noteOf = (s) => {
    for (const [p, st] of prefix) if (st === s && byId.has(`lore-${p}-chronicle`)) return byId.get(`lore-${p}-chronicle`).base.body
    return ''
  }
  const events = world.entries.filter((e) => e.kind === 'event' && e.from != null && e.base.summary)

  const plural = (n) => (n % 100 >= 11 && n % 100 <= 14 ? 'государств' : n % 10 === 1 ? 'государство' : n % 10 >= 2 && n % 10 <= 4 ? 'государства' : 'государств')
  const clipCell = (t, n) => clip(String(t ?? '').replace(/\|/g, '/').replace(/\*\*/g, ''), n)
  const firstClause = (t) => clipCell(String(t ?? '').split(/[:;—(]/)[0], 60)

  /**
   * Один учебник.
   * opts: id, name, title, tags, color, groups: [[подзаголовок, [имена стран]]], k: [тёмные, первая, вторая, третья], max, evPer
   */
  function textbook(opts) {
    const { id, groups, k, max = 260 } = opts
    const all = groups.flatMap(([, names]) => names.map((n) => states.find((s) => s.base.name === n)).filter(Boolean))
    if (!all.length) return
    const set = new Set(all.map((s) => s.id))
    const parts = []
    const names = all.map((s) => s.base.name)
    parts.push(
      `# Предисловие`,
      `${opts.preface} Всего здесь ${all.length} ${plural(all.length)}. Каждая глава посвящена одной эпохе и ведёт читателя по странам; таблицы в конце глав помогут запомнить главные годы.`,
      `@arms ${names.slice(0, 12).join(', ')}`,
      `::: Как читать этот учебник | Названия стран, правителей и народов в тексте — ссылки: коснитесь слова, и откроется его запись в мире. Эпохи считаются от смерти последнего дракона.`
    )
    // ---- глава I
    parts.push(`# Глава I. Земля и государства`)
    parts.push(opts.land)
    parts.push(`| Государство | Правление | Правитель |`, `|---|---|---|`)
    for (const s of all) parts.push(`| [[${s.base.name}]] | ${firstClause(s.base.government) || '—'} | ${clipCell(s.base.ruler, 54) || '—'} |`)
    // ---- главы по эпохам
    const roman = ['II', 'III', 'IV', 'V']
    const notes = [
      'Счёт лет идёт от смерти последнего дракона. Всё, что было раньше, имперская наука зовёт Тёмными веками: письменных записей почти не осталось, и о них рассказывают камень, дерево и устные предания.',
      'Первая эпоха — время становления: роды складываются в государства, строятся первые города и крепости. На Лоре эпоха заканчивается объединением земель Тейбером Монстаргом и провозглашением Империи в 150 году.',
      'Вторая эпоха — Имперская: пять с лишним столетий, когда Хауссер задавал меру монет, законов и веры. Она кончается гражданской войной 975–980 годов и распадом Империи.',
      'Третья эпоха — после распада Империи. Осколки живут по своим законам, старые счёты вскрываются, а новые державы только учатся стоять без императорской печати.'
    ]
    const usedAside = new Set()
    for (const ep of EPOCHS) {
      parts.push(`# Глава ${roman[ep.n]}. ${ep.title} (${ep.span})`, notes[ep.n])
      let asideDone = false
      const chosenForAside = []
      for (const [gname, gnames] of groups) {
        const gs = gnames.map((n) => states.find((s) => s.base.name === n)).filter(Boolean)
        const blocks = []
        for (const s of gs) {
          const its = chronicleOf(s.base.name, noteOf(s)).filter((i) => i.epoch === ep.n)
          if (!its.length) continue
          const top = pick(its, k[ep.n], max)
          blocks.push(`## [[${s.base.name}]]`, ...top.map((it) => `- ${itemLine(it, max)}`))
          for (const it of its) if (!top.includes(it) && it.year != null && it.text.length > 70 && KEYS.test(it.lead + it.text) && !usedAside.has(it)) chosenForAside.push({ s, it })
        }
        if (blocks.length) {
          if (groups.length > 1) parts.push(`#### ${gname}`)
          parts.push(...blocks)
        }
      }
      if (chosenForAside.length) {
        const c = chosenForAside[(ep.n * 7 + all.length) % chosenForAside.length]
        usedAside.add(c.it)
        parts.splice(parts.findIndex((x) => x === `# Глава ${roman[ep.n]}. ${ep.title} (${ep.span})`) + 2, 0, `::: Это интересно | ${c.s.base.name}: ${clip(c.it.lead ? c.it.lead + '. ' + c.it.text : c.it.text, 230)}`)
        asideDone = true
      }
      // хронологическая таблица эпохи
      const evs = events
        .filter((e) => {
          const y = year(e.from)
          if (y < ep.lo || y > ep.hi) return false
          const s = stateOfEvent(e)
          return s ? set.has(s.id) : opts.global === true
        })
        .map((e) => ({ e, y: year(e.from), score: (BIG_EVENT.test(e.base.props?.type ?? '') ? 3 : 0) + (e.base.summary.length > 80 ? 1 : 0) }))
        .sort((a, b) => b.score - a.score || a.y - b.y)
        .slice(0, opts.evPer ?? 14)
        .sort((a, b) => a.y - b.y)
      if (evs.length) {
        parts.push(`#### Хронология: ${ep.title}`, `| Год | Событие | Страна |`, `|---|---|---|`)
        for (const x of evs) parts.push(`| ${x.y} | **${clipCell(x.e.base.name, 60)}.** ${clipCell(x.e.base.summary, 150)} | ${stateOfEvent(x.e)?.base.name ?? '—'} |`)
      }
      void asideDone
    }
    // ---- итог 1010
    parts.push(`# Глава VI. Мир на 1010 год`, `К концу рассматриваемого времени картина такова. Правители, веры и девизы государств, о которых шла речь, собраны ниже.`)
    parts.push(`| Государство | Вера | Девиз |`, `|---|---|---|`)
    for (const s of all) parts.push(`| [[${s.base.name}]] | ${firstClause(s.base.religion) || '—'} | ${clipCell(s.base.motto, 60) || '—'} |`)
    // ---- вопросы
    parts.push(`# Вопросы и задания`)
    const qs = []
    const withRuler = all.filter((s) => s.base.ruler)
    const withCap = all.filter((s) => s.base.capitalId && byId.get(s.base.capitalId))
    if (withRuler.length) qs.push(`Назовите нынешнего правителя государства «${withRuler[0].base.name}» и форму его власти.`)
    if (withCap.length > 1) qs.push(`Какие города служат столицами государств «${withCap[0].base.name}» и «${withCap[1].base.name}»?`)
    qs.push('Чем Первая эпоха отличается от Второй: что объединяло земли при Империи, а что их разделяло?')
    qs.push('Какие события 975–980 годов изменили карту континента и почему?')
    qs.push(`Выберите одно государство из этого тома и перескажите его историю по эпохам.`)
    const ev0 = events.find((e) => set.has(stateOfEvent(e)?.id) && year(e.from) > 900)
    if (ev0) qs.push(`Расскажите, что произошло в ${year(ev0.from)} году («${ev0.base.name}») и к чему это привело.`)
    parts.push(...qs.map((q, i) => `${i + 1}. ${q}`))
    parts.push('***', `~ Составители учебника | Школа писцов при Посольской канцелярии`)
    E(id, 'note', opts.name, {
      title: opts.title,
      summary: `${all.length} государств, четыре эпохи, хронологические таблицы и вопросы для повторения.`,
      body: parts.join('\n\n'),
      tags: ['книги', 'учебник', 'история', ...(opts.tags ?? [])],
      props: { doc: 'textbook', color: opts.color, kindLabel: opts.kindLabel ?? 'Учебник истории', imprint: opts.imprint ?? 'Хауссер · Школа писцов · для школ и академий' }
    })
    return all.length
  }

  const stat = (list) => {
    const names = list.map((n) => states.find((s) => s.base.name === n)).filter(Boolean)
    return names.length
  }
  void stat
  const made = {}

  // ----- Лора: полный учебник (старый рассказ школьной истории + земли по регионам)
  const loraGroups = [
    ['Империя и её осколки', ['Империя', 'Корона Аргус', 'Графство Мангениум', 'Графство Штирия', 'Республика', 'Кальтранская Республика', 'Имперские Изгнанники']],
    ['Север и запад', ['Креит', 'Земли Севера', 'Княжества Гарефорда', 'Братство Бездны', 'Уунааш', 'Олекохт', 'Объединённые Берега Гренинсворда', 'Фарвольская лига', 'Высокогорное Княжество', 'Северная Башня']],
    ['Срединные земли и торговые державы', ['Княжество Харнмарк', 'Таварвайт', 'Протекторат Лирия', 'Крайдонианская Лига', 'Республика Чеафарал', 'Кулагон', 'Королевство Темерия', 'Когалым', 'Королевство Редания', 'Павильон Грёз', 'Империя Кагия', 'Вуфинская Республика', 'Республика Шеша']],
    ['Юг: церкви, тёмные дома и вольные города', ['Рейх', 'Фейноко', 'Семья Каяя', 'Королевство Болетария', 'Обливиум Каэлорум', 'Архиепархия Луправена', 'Архиепархия Ошоморида', 'Архиепископия Окрупия', 'Архиепархия Бувезеона', 'Ла Роше', 'Тоскана', 'Магнолия', 'Династия Креццака']]
  ]
  const loraRest = states.filter((s) => cont.get(s.id) === 'Лора' && !loraGroups.some(([, l]) => l.includes(s.base.name))).map((s) => s.base.name)
  if (loraRest.length) loraGroups[2][1].push(...loraRest)

  const lora = entries.find((e) => e.id === 'lore-book-history')
  let loreText = ''
  try {
    loreText = readFileSync('source-lore/История Лоры.md', 'utf8').trim()
  } catch {
    loreText = lora?.base.body ?? ''
  }
  const loraNames = loraGroups.flatMap(([, l]) => l)
  textbook({
    id: 'book-history',
    name: 'История Лоры',
    title: 'Общеимперский учебник: от Тёмных веков до 1010 года',
    color: '#8e1b1b',
    groups: loraGroups,
    k: [1, 2, 2, 3],
    max: 230,
    evPer: 16,
    global: true,
    preface: 'Этот учебник рассказывает об основном континенте мира — Лоре: о том, как складывались её земли, как Тейбер Монстарг собрал их в Империю, как Империя распалась и что осталось на её месте. Сначала идёт школьный рассказ имперской науки, затем — по эпохам — история каждого государства.',
    land: 'Лора — самый населённый континент мира. Здесь лежат Империя и её бывшие вассалы, северные кланы, торговые республики и церковные земли юга. В учебнике государства сгруппированы по четырём краям: Империя и её осколки, Север и запад, Срединные земли и Юг.'
  })
  // школьный рассказ ставится перед главами: берём готовый текст и вставляем в начало (после предисловия)
  {
    const cur = world.entries.find((e) => e.id === 'lore-book-history')
    const head = '# Школьный рассказ имперской науки\n\n' + loreText.replace(/^# /gm, '## ')
    const idx = cur.base.body.indexOf('# Глава I. Земля и государства')
    cur.base.body = cur.base.body.slice(0, idx) + head + '\n\n' + cur.base.body.slice(idx)
    made.lora = loraNames.length
  }

  // ----- региональные тома Лоры (подробнее)
  const regionSlugs = ['empire', 'northwest', 'middle', 'south']
  loraGroups.forEach(([gname, list], i) => {
    textbook({
      id: `book-history-lora-${regionSlugs[i]}`,
      name: `История Лоры: ${gname}`,
      title: `Подробный том по краю «${gname}»`,
      color: ['#7a1f1f', '#2d4f6b', '#5d4a1f', '#4a2f5d'][i],
      groups: [[gname, list]],
      k: [2, 4, 5, 6],
      max: 320,
      evPer: 22,
      kindLabel: 'Региональный учебник',
      preface: `Это региональный том общеимперского учебника истории Лоры: край «${gname}». Здесь события описаны подробнее, чем в общем учебнике.`,
      land: `Край «${gname}» — одна из четырёх частей Лоры. Ниже перечислены его государства и их правители.`
    })
  })

  // ----- прочие континенты
  const CONT = {
    'Восходные острова': { slug: 'east', color: '#1f6b4a', name: 'История Восходных островов', preface: 'Этот учебник рассказывает о Восходных островах — зелёных землях за морем, где живут эльфы всех домов и родов.', land: 'Восходные острова покрыты сельвой и кущами: Мэорская, Ауреильская, Тиенская, Аурелаская сельвы и Сиарские кущи. Здесь лежат государства лесных, тёмных и учёных эльфов.' },
    'Эльза': { slug: 'elza', color: '#3f5a2a', name: 'История Эльзы', preface: 'Этот учебник рассказывает об Эльзе — степном и лесном континенте орочьих кланов и нескольких человеческих держав среди них.', land: 'Эльза делится на семь степных краёв: Урзагские, Угрукские, Таргокские, Грургские, Ругхагские, Ругхукские и Хрулские степи. Кланы, королевства и союзы здесь живут тесно, и граница между ними — это межа, колодец или монета.' },
    'Закатные острова': { slug: 'west', color: '#245a78', name: 'История Закатных островов', preface: 'Этот учебник рассказывает о Закатных островах — западных землях Яны, Лагосы, Одзукавы и Ятагана.', land: 'Закатные острова — архипелаг на западе мира: Ёталанд, Целельмарка и Гранская марка. Здесь соседствуют островные вольности годи, торговые уставы и сёгунаты.' },
    'Святой архипелаг': { slug: 'holy', color: '#7a6a2a', name: 'История Святого архипелага', preface: 'Этот учебник рассказывает о Святом архипелаге — землях Святой церкви и пиратских кланов.', land: 'Святой архипелаг состоит из Орерской и Маненской провинций. На севере правит Святой престол, на юге — кланы, у которых вместо короля карта.' },
    'Земли Тьмы': { slug: 'dark', color: '#3a2a52', name: 'История Земель Тьмы', preface: 'Этот учебник рассказывает о Землях Тьмы — руинах Королевства пустынь и тайной церкви Дома Тьмы.', land: 'Земли Тьмы — Мглские и Пепоские руины. Здесь некогда стояло Королевство пустынь Джакасты, а ныне лежит Пустошь Наллы и действует Церковь Тьмы.' }
  }
  for (const [cn, c] of Object.entries(CONT)) {
    const list = states.filter((s) => cont.get(s.id) === cn).map((s) => s.base.name)
    if (cn === 'Эльза') {
      const humans = ['Алые Королевства', 'Империя Йота', 'Незерия', 'Рифлердер']
      textbook({ id: `book-history-${c.slug}`, name: c.name, title: 'Учебник истории континента', color: c.color, groups: [['Людские державы', list.filter((n) => humans.includes(n))], ['Орочьи кланы и скугги', list.filter((n) => !humans.includes(n))]], k: [1, 3, 3, 4], evPer: 14, preface: c.preface, land: c.land })
    } else textbook({ id: `book-history-${c.slug}`, name: c.name, title: 'Учебник истории континента', color: c.color, groups: [[cn, list]], k: [1, 3, 3, 4], evPer: 14, preface: c.preface, land: c.land })
  }
  // Лиза: общий том и три региональных
  const lizaList = states.filter((s) => cont.get(s.id) === 'Лиза').map((s) => s.base.name)
  const lizaGroups = [
    ['Златайские земли', ['Союз Северных Златайских Полисов', 'Златайское Княжество', 'Лангинат', 'Златайская Гетманщина', 'Дэодэсия', 'Содружество Златайских Общин', 'Орден Порядка', 'Углук']],
    ['Пустыни и базары', ['Кросчжас', 'Анастар', 'Офир', 'Эль-Амур', 'Джака']],
    ['Горы, торговые дворы и тайные общества', ['Королевство Норонадо', 'Дресфент', 'Симионы', 'Гидра', 'Хамелига', 'Ноксворд', 'Горы Века', 'Дзань Цинь', 'Кростфорд', 'Южная Башня']]
  ]
  const lizaRest = lizaList.filter((n) => !lizaGroups.some(([, l]) => l.includes(n)))
  if (lizaRest.length) lizaGroups[2][1].push(...lizaRest)
  const lizaPreface = 'Этот учебник рассказывает о Лизе — южном континенте пустынь, торговых дворов и полисов.'
  textbook({ id: 'book-history-liza', name: 'История Лизы', title: 'Учебник истории континента', color: '#a8651c', groups: lizaGroups, k: [1, 2, 3, 3], max: 230, evPer: 14, preface: lizaPreface, land: 'Лиза — южный континент: Даманские, Касманские и Тальхабские пески, полесья и провинции Дорнельландия, Акиния, Ведрейх. В учебнике государства разделены на три края: Златайские земли, Пустыни и базары, Горы и торговые дворы.' })
  const slugs = ['zlatai', 'desert', 'mountain']
  lizaGroups.forEach(([gname, list], i) =>
    textbook({ id: `book-history-liza-${slugs[i]}`, name: `История Лизы: ${gname}`, title: `Подробный том по краю «${gname}»`, color: ['#8a6a1c', '#b5792a', '#5a4a38'][i], groups: [[gname, list]], k: [2, 4, 5, 6], max: 320, evPer: 22, kindLabel: 'Региональный учебник', preface: `Это региональный том учебника истории Лизы: край «${gname}».`, land: `Край «${gname}» — часть Лизы. Ниже перечислены его государства и их правители.` })
  )
}
