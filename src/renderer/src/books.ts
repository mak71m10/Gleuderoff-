// Книги мира как настоящие книги: оформление каждой книги (обложка, бумага, буквицы, шрифты) и иллюстрации.
// Иллюстрации рисует scripts/book-art.mjs по подсказкам ниже — в resources/default-world/books/<файл>.
import type { Entry, WorldData, WorldState } from './types'

export interface BookIllustration {
  /** перед каким заголовком (часть текста) — или 'title' для фронтисписа */
  at: string
  file: string
  caption: string
  /** подсказка для нейросети (scripts/book-art.mjs) */
  prompt: string
}

export interface BookTheme {
  key: string
  /** надпись над названием на титуле и на корешке */
  kind: string
  /** выходные данные на титуле */
  imprint: string
  cover: [string, string]
  coverInk: string
  emblem: string
  ornament: string
  illustrations: BookIllustration[]
}

const ART = 'medieval illuminated manuscript illustration, ink and watercolor on aged parchment, gold leaf accents, fine linework, decorative border'

export const BOOK_THEMES: Record<string, BookTheme> = {
  'lore-book-history': {
    key: 'textbook', kind: 'Общеимперский учебник', imprint: 'Хауссер · Имперская типография · для школ и академий Империи',
    cover: ['#6b1418', '#3a0b0d'], coverInk: '#e2c27a', emblem: 'dragon', ornament: '❦',
    illustrations: [
      { at: 'Глава I:', file: 'history-1.webp', caption: 'Дварфы Империи гор и норды Севера.', prompt: 'dwarves in heavy armor and tall northmen meeting in snowy mountains, banners, fortress' },
      { at: 'Северная бойня', file: 'history-2.webp', caption: 'Северная бойня у крепости Ул-гхайм.', prompt: 'dwarf army storming an orc fortress in a snowy valley, battle, smoke' },
      { at: 'Джакаста I', file: 'history-3.webp', caption: 'Джакаста I над горящей столицей пустынь.', prompt: 'desert king standing on top of a great dark cathedral above a burning desert city at night' },
      { at: 'Глава III:', file: 'history-4.webp', caption: 'Огненный Дракон у стен.', prompt: 'medieval army with dragon banners besieging a burning walled city at night' },
      { at: 'Глава IV:', file: 'history-5.webp', caption: 'Верховный совет в Хауссере.', prompt: 'great medieval council hall with hundreds of nobles and generals on tiered benches' }
    ]
  },
  'lore-book-monstargs': {
    key: 'chronicle', kind: 'Имперская летопись', imprint: 'Список, одобренный цензурой Верховного совета · Хауссер',
    cover: ['#1a1414', '#0b0808'], coverInk: '#c9a45c', emblem: 'dragon', ornament: '✠',
    illustrations: [
      { at: 'title', file: 'monstargs-0.webp', caption: 'Тейбер I Монстарг Великий.', prompt: 'stern bearded warlord emperor on a throne with a black dragon banner, crown, dark crimson' },
      { at: 'Глава I', file: 'monstargs-1.webp', caption: 'Коронация: Святой папа нарекает Тейбера Монстаргом.', prompt: 'coronation of a warrior king by a pope in a cathedral, golden light' },
      { at: 'Глава II', file: 'monstargs-2.webp', caption: 'Годы застоя.', prompt: 'old emperor in a dim library among scrolls, quiet palace' },
      { at: 'Глава III', file: 'monstargs-3.webp', caption: 'Падение: гражданская война.', prompt: 'imperial palace burning, armies fighting on a bridge, civil war' }
    ]
  },
  'lore-book-magic': {
    key: 'grimoire', kind: 'Гримуар второго архимага', imprint: 'Северная Башня · для посвящённых Кругов',
    cover: ['#1d2340', '#0c0f1f'], coverInk: '#9fb8ff', emblem: 'star', ornament: '✦',
    illustrations: [
      { at: 'Глава II', file: 'magic-1.webp', caption: 'Течение маны.', prompt: 'mage in robes channeling glowing blue mana streams from the ground into his hands, runes' },
      { at: 'Глава III', file: 'magic-2.webp', caption: 'Руны Факур.', prompt: 'magic circle with arcane runes drawn on stone floor, glowing, diagram' },
      { at: 'Глава IV', file: 'magic-3.webp', caption: 'Четыре Круга.', prompt: 'four mages of earth water air and fire standing in a circle, elemental symbols' }
    ]
  },
  'lore-book-light': {
    key: 'holy', kind: 'Священное писание Дома Света', imprint: 'Список с Садры, хранимой в Сантарее · благословлено Святым папой',
    cover: ['#efe6cf', '#cdbb8e'], coverInk: '#8a6a1f', emblem: 'sun-eye', ornament: '☩',
    illustrations: [
      { at: 'Глава I', file: 'light-1.webp', caption: 'Сначала был свет.', prompt: 'divine rays of golden light breaking through clouds over the world, angels' },
      { at: 'Глава III', file: 'light-2.webp', caption: 'Слуги господа.', prompt: 'saints and priests in white and gold kneeling before radiant light in a cathedral' }
    ]
  },
  'lore-book-dark': {
    key: 'darkness', kind: 'Писание Дома Тьмы', imprint: 'Список с манускрипта, писанного до смерти последнего дракона',
    cover: ['#141018', '#050307'], coverInk: '#b9b2c9', emblem: 'moon', ornament: '☾',
    illustrations: [
      { at: 'Глава I', file: 'dark-1.webp', caption: 'Матерь Налла.', prompt: 'veiled dark goddess mother in black robes with a crescent moon, stars, dark temple of black marble' },
      { at: 'Глава III', file: 'dark-2.webp', caption: 'Эпоха противостояния.', prompt: 'armies of light and shadow facing each other under an eclipse' }
    ]
  },
  'lore-book-chaos': {
    key: 'forbidden', kind: 'Запретное писание', imprint: 'Список с утраченного оригинала · переписчик неизвестен · хранить под замком',
    cover: ['#2a0a0c', '#0a0203'], coverInk: '#d14a3a', emblem: 'skull', ornament: '⛧',
    illustrations: [
      { at: 'Глава I', file: 'chaos-1.webp', caption: 'Первый мир.', prompt: 'swirling void of chaos with a giant eye and broken stars, eldritch, dark red' }
    ]
  },
  'lore-book-requiem': {
    key: 'almanac', kind: 'Имперский альманах', imprint: 'Ново-Имперский календарь, учреждённый в 500 г.',
    cover: ['#24394a', '#101c26'], coverInk: '#e2d3a8', emblem: 'sun-eye', ornament: '✺',
    illustrations: [
      { at: 'title', file: 'requiem-0.webp', caption: 'Колесо пяти месяцев.', prompt: 'astronomical calendar wheel with five segments, sun and moons, zodiac-like symbols' }
    ]
  },
  'lore-ag-oath': {
    key: 'law', kind: 'Акты Сената Короны', imprint: 'Норерштадт · Палата Короны · заверено хранителем печати',
    cover: ['#26354f', '#121a28'], coverInk: '#dcdde4', emblem: 'crown', ornament: '♛',
    illustrations: [{ at: 'title', file: 'oath-0.webp', caption: 'Клятва на рубиновом кольце.', prompt: 'nobleman kneeling with his hand on a gold ring with a ruby held by a king, blue banners with a silver crown' }]
  },
  'lore-ag-chain-law': {
    key: 'law', kind: 'Уложения Сената Короны', imprint: 'Норерштадт · Палата Короны · список для Цепного суда',
    cover: ['#3a3a40', '#18181c'], coverInk: '#c9c9cf', emblem: 'chain', ornament: '⛓',
    illustrations: [{ at: 'title', file: 'chainlaw-0.webp', caption: 'Цепной рынок Ландвейлера.', prompt: 'medieval market under stone arcades, merchants with ledgers, chains and iron rings on a table, crowd' }]
  }
}

// книги, собранные из лора (scripts/lore/books.mjs)
Object.assign(BOOK_THEMES, {
  'lore-book-peoples': {
    key: 'atlas', kind: 'Этнографический атлас', imprint: 'Хауссер · Посольская канцелярия · для писцов и послов',
    cover: ['#3a4a2a', '#1a2412'], coverInk: '#e2d3a0', emblem: 'book', ornament: '❦',
    illustrations: [
      { at: 'title', file: 'peoples-0.webp', caption: 'Ярмарка, на которой встречаются все народы мира.', prompt: 'busy medieval fantasy market square with dwarves, elves, orcs, cat-folk, humans and horned tieflings trading, banners, stalls' },
      { at: 'Глава I', file: 'peoples-1.webp', caption: 'Имперцы и гладры на улицах Хауссера.', prompt: 'crowd of medieval townsfolk, merchants, guards and peasants on a cobbled street of a timber-framed northern european city' },
      { at: 'Глава II', file: 'peoples-2.webp', caption: 'Дварфийская кузня под горой.', prompt: 'bearded dwarves forging weapons in a great underground hall carved in stone, glowing forges, elven visitor watching' },
      { at: 'Глава III', file: 'peoples-3.webp', caption: 'Дети тени: тифлинг и вампир в ночном переулке.', prompt: 'horned red-skinned tiefling and a pale vampire noble in a dark moonlit alley of a gothic city, lanterns' },
      { at: 'Глава IV', file: 'peoples-4.webp', caption: 'Орочий стан и огры у костра.', prompt: 'green-skinned orc warriors with tusks and a huge ogre sitting around a campfire near hide tents, mountains' }
    ]
  },
  'lore-book-houses': {
    key: 'armorial', kind: 'Гербовник', imprint: 'Хауссер · Палата гербов Верховного совета',
    cover: ['#4a1414', '#220808'], coverInk: '#e2c27a', emblem: 'crown', ornament: '⚜',
    illustrations: [
      { at: 'title', file: 'houses-0.webp', caption: 'Знамёна великих домов в зале совета.', prompt: 'great medieval hall hung with many heraldic banners and coats of arms, shields on walls, long table' },
      { at: 'Дом Аргус', file: 'houses-1.webp', caption: 'Аргенфельс — гнездо Аргусов.', prompt: 'mountain castle on a cliff above a city with blue and silver banners, snowy peaks' },
      { at: 'Дом Штирийский', file: 'houses-2.webp', caption: 'Чёрный замок Корбрука.', prompt: 'black gothic castle on a rock under a crescent moon, dark slate roofs, purple banners, night' },
      { at: 'Дом Орнибуций', file: 'houses-3.webp', caption: 'Ключник у ворот Мангена.', prompt: 'old steward holding a large iron key before closed city gates, armored conqueror approaching, brown and gold banners' }
    ]
  },
  'lore-book-war': {
    key: 'chronicle', kind: 'Хроника', imprint: 'Составлено по летописям Империи, Республики, Короны и Церкви',
    cover: ['#2a1a14', '#120a06'], coverInk: '#d9a45c', emblem: 'dragon', ornament: '✠',
    illustrations: [
      { at: 'title', file: 'war-0.webp', caption: 'Бойня на Мосту Короны.', prompt: 'soldiers fighting on a great stone bridge in front of a burning imperial palace, smoke, banners with black dragon' },
      { at: '976 год', file: 'war-1.webp', caption: 'Вороньё поле.', prompt: 'two medieval armies clashing on an open field, cavalry charge, ravens circling in a grey sky' },
      { at: '978 год', file: 'war-2.webp', caption: 'Ночь Ножниц.', prompt: 'revolutionary militia with torches arresting nobles in a city square at night, gallows, tense crowd' },
      { at: '980 год', file: 'war-3.webp', caption: 'Переговоры в Чёрной комнате.', prompt: 'dark chamber with black walls, candlelit table, generals and a young emperor negotiating, documents and seals' }
    ]
  },
  'lore-book-lands': {
    key: 'guide', kind: 'Путеводитель', imprint: 'Для путешественников, купцов и послов · издание 1010 года',
    cover: ['#1f3a4a', '#0e1c24'], coverInk: '#e2d3a8', emblem: 'star', ornament: '✺',
    illustrations: [
      { at: 'title', file: 'lands-0.webp', caption: 'Карта мира из посольской канцелярии.', prompt: 'old hand-drawn fantasy map of a continent on parchment with compass rose, sea monsters and ships' },
      { at: 'Великие державы', file: 'lands-1.webp', caption: 'Хауссер, столица Империи.', prompt: 'panorama of a great walled medieval capital city on a river with cathedral spires and a palace, travelers on the road' },
      { at: 'Прочие земли', file: 'lands-2.webp', caption: 'Корабли у дальних берегов.', prompt: 'merchant sailing ships approaching an exotic coastal city with domes and palm trees, sunset' }
    ]
  }
} satisfies Record<string, BookTheme>)

// ---------- виды документов ----------
export type DocKind = 'book' | 'textbook' | 'codex' | 'chronicle' | 'prayer' | 'decree' | 'letter' | 'treaty' | 'gazette'

export const DOC_LABEL: Record<DocKind, string> = {
  book: 'Книга', textbook: 'Учебник', codex: 'Кодекс законов', chronicle: 'Летопись', prayer: 'Молитвенник', decree: 'Грамота / указ', letter: 'Письмо', treaty: 'Договор', gazette: 'Вестник'
}
/** Какое слово на кнопке «Открыть …» */
export const DOC_OPEN: Record<DocKind, string> = {
  book: 'Открыть книгу', textbook: 'Открыть учебник', codex: 'Открыть кодекс', chronicle: 'Открыть летопись', prayer: 'Открыть молитвенник', decree: 'Развернуть грамоту', letter: 'Прочесть письмо', treaty: 'Развернуть договор', gazette: 'Открыть лист'
}
const KINDS_OK = new Set<string>(Object.keys(DOC_LABEL))
/** Вид документа записи: поле props.doc (учебник, кодекс, грамота, письмо, договор, летопись, молитвенник); без него — обычная книга. */
export const docKind = (e: Entry): DocKind => {
  const k = e.base.props?.doc
  return k && KINDS_OK.has(k) ? (k as DocKind) : 'book'
}
/** Листы без перелистывания: один свиток или лист */
export const isSheet = (k: DocKind): boolean => k === 'decree' || k === 'letter' || k === 'treaty' || k === 'gazette'

const DEFAULT_THEME: BookTheme = {
  key: 'manuscript', kind: 'Рукопись', imprint: '', cover: ['#4a3420', '#24180c'], coverInk: '#e2c27a', emblem: 'book', ornament: '❧', illustrations: []
}
const KIND_THEME: Record<Exclude<DocKind, 'book' | 'decree' | 'letter' | 'treaty' | 'gazette'>, Partial<BookTheme>> = {
  textbook: { key: 'textbook', kind: 'Учебник истории', imprint: 'Хауссер · Имперская типография · для школ и академий', cover: ['#6b1418', '#3a0b0d'], coverInk: '#e2c27a', emblem: 'book', ornament: '❦' },
  codex: { key: 'law', kind: 'Кодекс законов', imprint: 'Список с подлинника · заверено хранителем печати', cover: ['#26354f', '#121a28'], coverInk: '#dcdde4', emblem: 'crown', ornament: '§' },
  chronicle: { key: 'chronicle', kind: 'Летопись', imprint: 'Писано по годам, как было', cover: ['#2a1a14', '#120a06'], coverInk: '#d9a45c', emblem: 'dragon', ornament: '✠' },
  prayer: { key: 'holy', kind: 'Молитвенник', imprint: 'Для чтения в храме и дома', cover: ['#efe6cf', '#cdbb8e'], coverInk: '#8a6a1f', emblem: 'sun-eye', ornament: '☩' }
}
const shade = (hex: string, k: number): string => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return hex
  const n = parseInt(m[1], 16)
  const c = (v: number): string => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0')
  return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`
}

export const bookTheme = (e: Entry): BookTheme => {
  const fixed = BOOK_THEMES[e.id]
  if (fixed) return fixed
  const k = docKind(e)
  const base = k === 'book' || k === 'decree' || k === 'letter' || k === 'treaty' || k === 'gazette' ? DEFAULT_THEME : { ...DEFAULT_THEME, ...KIND_THEME[k] }
  const color = e.base.props?.color
  const t: BookTheme = { ...base }
  if (color && /^#[0-9a-f]{6}$/i.test(color)) {
    t.cover = [shade(color, 0.62), shade(color, 0.3)]
    t.coverInk = '#ecd9a4'
  }
  if (e.base.props?.kindLabel) t.kind = e.base.props.kindLabel
  if (e.base.props?.imprint) t.imprint = e.base.props.imprint
  return t
}
export const BOOK_ART_STYLE = ART

// ---------- markdown → блоки страниц ----------
export interface BookBlock {
  kind: 'h1' | 'h2' | 'h3' | 'p' | 'ul' | 'ol' | 'img' | 'quote' | 'table' | 'aside' | 'arms' | 'orn' | 'sig'
  html: string
  /** абзац, который продолжается со следующей страницы */
  text?: string
  /** свой класс абзаца (статьи кодекса) */
  cls?: string
  /** строки списка или таблицы — их можно разнести по страницам */
  items?: string[]
  head?: string
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
export const inlineMd = (s: string): string =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*\w])\*([^*\n]+?)\*(?![*\w])/g, '$1<i>$2</i>')
    .replace(/\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]/g, (_m, n: string, t?: string) => `<span class="bk-link" data-name="${n}">${t ?? n}</span>`)

const ARTICLE = /^(Статья|Ст\.|§)\s*[\dIVXLC]+[.:)]?/

export interface BlockCtx {
  assetUrl: (p: string) => string
  /** гербы стран по названиям — готовая разметка плашки */
  arms?: (names: string[]) => string
  codex?: boolean
}

const tableHtml = (head: string, rows: string[]): string => `<table class="bk-table">${head ? `<thead>${head}</thead>` : ''}<tbody>${rows.join('')}</tbody></table>`
const cells = (line: string, tag: 'td' | 'th'): string =>
  `<tr>${line.replace(/^\||\|$/g, '').split('|').map((c) => `<${tag}>${inlineMd(c.trim())}</${tag}>`).join('')}</tr>`

/** Подпись иллюстрации привязана к заголовку: «Глава I» не должна цепляться к «Глава II». */
const headingHas = (heading: string, at: string): boolean => {
  const i = heading.indexOf(at)
  if (i < 0) return false
  const before = heading[i - 1]
  const after = heading[i + at.length]
  const wordCh = /[A-Za-zА-Яа-яЁё0-9]/
  return !(before && wordCh.test(before)) && !(after && wordCh.test(after) && /[IVXА-Яа-я0-9]/.test(after) && /[IVX0-9]$/.test(at))
}

export function toBlocks(body: string, theme: BookTheme, ctx: BlockCtx): BookBlock[] {
  const out: BookBlock[] = []
  const illus = (heading: string): void => {
    for (const il of theme.illustrations)
      if (il.at !== 'title' && headingHas(heading, il.at))
        out.push({ kind: 'img', html: `<figure class="bk-figure"><img src="${ctx.assetUrl(`books/${il.file}`)}" alt=""><figcaption>${esc(il.caption)}</figcaption></figure>` })
  }
  let list: { kind: 'ul' | 'ol'; items: string[] } | null = null
  let table: { head: string; rows: string[] } | null = null
  const flush = (): void => {
    if (list) out.push({ kind: list.kind, html: '', items: list.items.map((i) => `<li>${inlineMd(i)}</li>`), head: list.kind })
    list = null
    if (table) out.push({ kind: 'table', html: '', head: table.head, items: table.rows })
    table = null
  }
  const lines = body.replace(/\r/g, '').split('\n')
  for (let n = 0; n < lines.length; n++) {
    const t = lines[n].trim()
    if (t.startsWith('|')) {
      if (list) flush()
      if (/^\|[\s:|-]+\|?$/.test(t)) continue
      if (!table) {
        const sep = /^\|[\s:|-]+\|?$/.test((lines[n + 1] ?? '').trim())
        table = { head: sep ? cells(t, 'th') : '', rows: [] }
        if (sep) continue
      }
      table.rows.push(cells(t, 'td'))
      continue
    }
    const ul = /^[-*•] (.*)/.exec(t)
    const ol = /^\d+[.)] (.*)/.exec(t)
    if (ul || ol) {
      if (table) flush()
      const kind = ul ? 'ul' : 'ol'
      if (list && list.kind !== kind) flush()
      list ??= { kind, items: [] }
      list.items.push((ul ?? ol)![1])
      continue
    }
    flush()
    if (!t) continue
    if (t.startsWith('# ')) {
      out.push({ kind: 'h1', html: `<h1>${inlineMd(t.slice(2))}</h1>` })
      illus(t.slice(2))
    } else if (t.startsWith('#### ')) out.push({ kind: 'h3', html: `<h3>${inlineMd(t.slice(5))}</h3>` })
    else if (t.startsWith('## ') || t.startsWith('### ')) {
      const h = t.replace(/^#+ /, '')
      out.push({ kind: 'h2', html: `<h2>${inlineMd(h)}</h2>` })
      illus(h)
    } else if (t.startsWith('> ')) out.push({ kind: 'quote', html: `<blockquote>${inlineMd(t.slice(2))}</blockquote>` })
    else if (t.startsWith('::: ')) {
      // врезка: «::: Это интересно | текст»
      const [title, ...rest] = t.slice(4).split('|')
      out.push({ kind: 'aside', html: `<aside class="bk-aside"><b>${inlineMd(title.trim())}</b>${rest.length ? `<span>${inlineMd(rest.join('|').trim())}</span>` : ''}</aside>` })
    } else if (t.startsWith('@arms ')) {
      const names = t.slice(6).split(',').map((x) => x.trim()).filter(Boolean)
      const html = ctx.arms?.(names)
      if (html) out.push({ kind: 'arms', html })
    } else if (/^(\*{3,}|-{3,}|_{3,})$/.test(t)) out.push({ kind: 'orn', html: `<div class="bk-divider">${esc(theme.ornament)}</div>` })
    else if (t.startsWith('~ ')) {
      const [who, role] = t.slice(2).split('|')
      out.push({ kind: 'sig', html: `<div class="bk-sig"><i>${inlineMd(who.trim())}</i>${role ? `<span>${inlineMd(role.trim())}</span>` : ''}</div>` })
    } else if (ctx.codex && ARTICLE.test(t)) {
      const m = /^((?:Статья|Ст\.|§)\s*[\dIVXLC]+[.:)]?)\s*(.*)$/.exec(t)!
      out.push({ kind: 'p', html: '', text: `**${m[1]}** ${m[2]}`, cls: 'bk-art' })
    } else out.push({ kind: 'p', html: '', text: t })
  }
  flush()
  return out
}

/** Блоки как есть, одним куском — для листов (указ, письмо, договор) без разбивки на страницы. */
export function blocksHtml(blocks: BookBlock[]): string {
  let first = true
  return blocks
    .map((b) => {
      if (b.kind === 'p') {
        const c = b.cls ?? (first ? 'doc-initial' : '')
        first = false
        return `<p class="${c}">${inlineMd(b.text ?? '')}</p>`
      }
      if (b.kind === 'ul' || b.kind === 'ol') return `<${b.kind}>${(b.items ?? []).join('')}</${b.kind}>`
      if (b.kind === 'table') return tableHtml(b.head ?? '', b.items ?? [])
      return b.html
    })
    .join('')
}

export { tableHtml }

/** Что открывать по ссылке [[Имя]] в тексте: точное имя, затем похожее по началу (падежи: «Орамею» → «Орамей»). Запись важнее государства. */
export function findLinkTarget(world: WorldData, raw: string): { entry?: Entry; state?: WorldState } {
  const name = raw.toLowerCase()
  const stem = name.slice(0, Math.max(4, name.length - 2))
  const exactE = world.entries.find((x) => x.base.name.toLowerCase() === name)
  if (exactE) return { entry: exactE }
  const exactS = world.states.find((x) => x.base.name.toLowerCase() === name)
  if (exactS) return { state: exactS }
  const softE = world.entries.find((x) => x.base.name.toLowerCase().startsWith(stem))
  if (softE) return { entry: softE }
  const softS = world.states.find((x) => x.base.name.toLowerCase().startsWith(stem))
  return softS ? { state: softS } : {}
}
