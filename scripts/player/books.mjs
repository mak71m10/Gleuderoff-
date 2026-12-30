// Книги, уставы и договоры для игроков и сайта. Общие видят все, книги своей страны — только её правитель,
// запретное и найденные письма — никто, пока мастер не внесёт их в world.known[страна].
import { HIDDEN, secretFilter } from './secrets.mjs'

/** тайные общества и ордена: их уставы и летописи чужим не показываем */
const CLOSED_LANDS = ['Гидра', 'Дресфент', 'Хамелига', 'Церковь Тьмы', 'Братство Бездны']
/** общества, которые на виду выглядят обычными городками: путеводитель пишет о них только видимое */
const MASKED = ['Гидра', 'Дресфент', 'Хамелига']
const MASK_WORD = /Гидр[аыуе]|Дресфент|Хамелиг|Литейн\S+ лож/
/** книга редка или запрещена: свободно её не прочесть */
const RARE = new Set(['lore-book-chaos', 'lore-book-dark'])

export const isBook = (e) => e.kind === 'note' && !!e.base.body?.trim()
/** кому открыта книга: all — всем, own — своей стране, none — только по решению мастера */
export function access(e) {
  if (RARE.has(e.id) || e.base.props?.doc === 'letter' || /^lore-(letter|decree)-/.test(e.id)) return 'none'
  const tags = e.base.tags ?? []
  if (e.base.secret || /-how$|-note-/.test(e.id) || tags.some((t) => CLOSED_LANDS.includes(t))) return 'own'
  return 'all'
}

const LATER = /^(?:-\s*)?\*\*\s*10[1-9]\d(?!\d)|^\|\s*\**10[1-9]\d(?!\d)/ // события игры ещё не случились
const split = (t) => t.split(/(?<=[.!?…»;])(?<!\s(?:г|гг|ок|св|ст|н|э)\.)\s+(?=[А-ЯЁа-яё«*—-])/)
/** пустые заголовки и таблицы без строк, которые остались после чистки */
export function tidy(text) {
  const lines = text.split('\n'), level = (l) => /^(#+)\s/.exec(l ?? '')?.[1].length ?? 0
  for (let i = lines.length - 1; i >= 0; i--) {
    let j = i + 1
    while (j < lines.length && !lines[j].trim()) j++
    if (/^\|[\s:|-]+\|$/.test(lines[i].trim()) && !/^\|/.test(lines[j] ?? '')) { lines.splice(i - 1, 2); i-- } else if (level(lines[i]) && (j >= lines.length || (level(lines[j]) && level(lines[j]) <= level(lines[i])))) lines.splice(i, 1)
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** известный всем текст книги; said — то, что и так написано в открытых записях мира */
function cleaner(w, said, events) {
  const { tells } = secretFilter(w), lands = w.states.map((s) => s.base.name)
  const line = (l, names, history) => {
    if (history && LATER.test(l.trim())) return null
    let x = l.replace(/\s*\((?:Тайна|По тайному)[^)]*\)/g, '').replace(/\s*Тайна:.*?(?=\s\|\s|$)/, '')
    const row = /^\s*(-\s|\|)/.test(x), list = /^\s*\|\s*\[\[/.test(x)
    const bad = (s) => HIDDEN.test(s) || (!list && tells(s, names) && !said.includes(s.replace(/[*[\]]/g, '').trim()))
    if (row) {
      // событие остаётся, уходит только выдающая фраза; если кроме даты и названия ничего не осталось, уходит и строка
      const cells = x.trim().startsWith('|') ? x.split(' | ') : [x]
      // первая фраза называет само событие: общеизвестное остаётся, о прочем не пишем вовсе
      const famous = events.has(/\*\*(?:[^*]*? — )?([^*]+?)\.?\*\*/.exec(x)?.[1])
      let first = true, lost = false
      const kept = cells.map((c) => split(c).filter((s) => {
        const head = first && /[а-яё]{4}/i.test(s.replace(/\*\*.*?\*\*/, ''))
        if (head) first = false
        if (!bad(s) || (head && famous && !HIDDEN.test(s))) return true
        if (head) lost = true
        return false
      }).join(' '))
      if (lost) return null
      if (kept.join('') === cells.join('')) return x
      return kept.some((c) => c.replace(/\*\*.*?\*\*|\[\[.*?\]\]|^\s*-/g, '').trim().length > 40) ? kept.join(' | ') : null
    }
    return split(x).filter((s) => !bad(s)).join(' ')
  }
  return (e) => {
    const book = /^lore-book/.test(e.id), law = /^lore-doc-/.test(e.id), names = book ? lands : e.base.tags ?? []
    if (law) return e.base.body // закон, указ и договор читают вслух на площади
    let body = e.base.body
    const chapter = (s) => MASKED.includes(/^## (.+)/.exec(s)?.[1].replace(/[[\]]/g, '').trim())
    const parts = book ? body.split(/(?=^#{1,2} )/m) : [body]
    if (e.id === 'lore-book-lands') body = parts.map((s) => chapter(s) ? s.replace(/; тайно .*/g, '').replace(/ на виду/g, '').replace(/\s*(На самом деле|На деле).*/g, '') : s).join('')
    else if (book) body = parts.filter((s) => !chapter(s)).join('').split('\n').filter((l) => !MASK_WORD.test(l) || /^\|\s*\[\[|^@arms/.test(l)).join('\n').replace(/ на виду(?= |)/g, '')
    return tidy(body.split('\n').map((l) => line(l, names, book || e.base.props?.doc === 'chronicle')).filter((l) => l !== null).join('\n'))
  }
}

const FIELDS = ['name', 'title', 'summary', 'body', 'image', 'tags', 'props', 'links']
// название тома не должно само выдавать, что в горах есть тайные общества
const plain = (x) => typeof x === 'string' ? x.replaceAll('Горы, торговые дворы и тайные общества', 'Горы и торговые дворы') : x
const bare = (e, body) => ({ id: e.id, kind: e.kind, from: e.from, to: e.to, history: [], base: { ...Object.fromEntries(FIELDS.map((k) => [k, plain(e.base[k])])), body } })

/** { open — книги для всех, own(id, свои) — книги страны сверх общих } */
export function playerBooks(w, openEntries) {
  const said = openEntries.map((e) => `${e.base.summary ?? ''}\n${e.base.body ?? ''}`).join('\n').replace(/[*[\]]/g, '')
  const events = new Set(openEntries.filter((e) => e.kind === 'event').map((e) => e.base.name))
  const clean = cleaner(w, said, events), books = w.entries.filter(isBook)
  const open = books.filter((e) => access(e) === 'all').map((e) => bare(e, plain(clean(e)))).filter((e) => e.base.body)
  const own = (id, entries) => {
    const given = new Set(w.known?.[id] ?? [])
    return books.filter((e) => given.has(e.id) || (access(e) === 'own' && entries.some((x) => x.id === e.id))).map((e) => bare(e, e.base.body))
  }
  return { open, own }
}
