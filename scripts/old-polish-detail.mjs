// Доработка старых стран (Республика, южные республики, Святая церковь, архиепархии), шаг конвейера после south-church-detail.
// Идемпотентен: свои записи (ch-feasts, ch-feast-*, ch-ev-feast-*, south-union) пересоздаёт, а законы и тайны выставляет заново.
// Запуск: node scripts/old-polish-detail.mjs
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { LAWS, archLaws, ARCH_LAWS, SECRETS, PEOPLE, EVENTS, feastsData, POLISH_VERSION } from './lore/old-polish.mjs'

const WORLD = 'resources/default-world/world.json'
const world = JSON.parse(readFileSync(WORLD, 'utf8'))
const YEAR = world.calendar.months.reduce((s, m) => s + m.days, 0)
const Y = (year) => (year > 0 ? year - 1 : year) * YEAR
const TAG = 'Святая церковь'

const stateOf = (name) => world.states.find((s) => s.base.name === name)
for (const [name, rules] of Object.entries(LAWS)) {
  const s = stateOf(name)
  if (!s) throw new Error('нет страны ' + name)
  s.base.laws = rules.join('\n\n')
}
for (const name of Object.keys(ARCH_LAWS)) {
  const s = stateOf(name)
  if (!s) throw new Error('нет страны ' + name)
  s.base.laws = archLaws(name).join('\n\n')
}
for (const [name, secret] of Object.entries(SECRETS)) stateOf(name).base.secret = secret

const portrait = (key) => (existsSync(`resources/default-world/portraits/${key}.webp`) ? `portraits/${key}.webp` : '')
const mine = (id) => id.startsWith('lore-ch-feast') || id.startsWith('lore-ch-ev-feast') || id === 'lore-south-union' || id.startsWith('lore-ch-alms') || id.startsWith('lore-ch-garden-preacher') || id.startsWith('lore-ch-envoy') || id.startsWith('lore-ch-scroll-reader')
const old = new Map(world.entries.filter((e) => mine(e.id)).map((e) => [e.id, e]))
world.entries = world.entries.filter((e) => !mine(e.id))
const add = (key, kind, name, { from = null, to = null, links = {}, ...base }) => {
  const id = 'lore-' + key
  world.entries.push({ id, kind, from, to, history: [], base: { name, image: old.get(id)?.base.image || portrait(key), title: '', summary: '', body: '', tags: [], props: {}, links, ...base } })
}

// ---------- Святцы ----------
const data = feastsData(Y)
add('ch-feasts', 'organization', 'Святцы Сантареи и Раздел дней', {
  from: Y(160), tags: [TAG, 'законы'], links: { leader: 'lore-pope-now', keeper: 'lore-ch-vitanolia' },
  title: 'Год в пятьсот дней, поделённый между богами Света',
  summary: 'Каждый день года отдан одному из восьми покровителей; раз в пять лет папа вносит новый раздел, а Совет отвечает «да» или «нет».',
  props: { type: 'Государственный орган', headquarters: 'Великий храм Сантареи', leader: 'Святой отец Целестин VI', members: '8 покровителей, около 40 мест Совета' },
  body: '## Одеяло\nСлова автора: сколько богов Света — столько фракций, и каждый тянет одеяло на своего бога. Одеяло — это год. Пятьсот дней, и в каждый паломники несут дары тому, чей это день.\n\n## Раздел\nРаз в пять лет папа вносит новый раздел дней. С Устава советов (1001) решения папы действуют только с согласия Совета — но Раздел дней вносит один папа, и Совет может ответить лишь «да» или «нет».\n\n## Меры\n' + data.rules.map((r) => `- ${r}`).join('\n') + '\n\n## 1010 год\nПапе почти девяносто. Камерленго считает голоса на будущий конклав, Сад Аматерасу получает тридцать дней — и его алтарь замолчит.',
  secret: 'Раздел 1010 г. писал не папа и не Кандид, а Агнесса Сакрео по просьбе брата-камерленго. Целестин подписал, не читая сумму: на Саду он, по сути, закрыл голос, который мог бы пойти за соперником. А три сотни листов старейшин, собранных Ионой Маненто, всё ещё лежат у Маненины.',
  feasts: data
})
const P = (key, name, gender, born, title, text, secret) => add(key, 'character', name, {
  from: Y(born), tags: [TAG], title, summary: text.split('. ')[0] + '.', body: text, secret,
  props: { race: 'Человек (островитянин)', gender, occupation: title.split(',')[0] }, links: { religion: 'lore-house-light' }
})
for (const [key, name, gender, born, title, text, secret] of PEOPLE) P(key, name, gender, born, title, text, secret)
for (const [key, name, from, to, text, type] of EVENTS) add('ch-ev-' + key, 'event', name, { from: Y(from), to: to ? Y(to) : null, summary: text, props: { type }, tags: [TAG, 'святцы'] })

// ---------- Союз республик ----------
add('south-union', 'organization', 'Союз республик (Сиенеронский договор)', {
  from: Y(978.3), tags: ['Республика', 'южные республики'], links: { state: 'lore-rp-ev-south' },
  title: 'Экономический, торговый и политический союз Республики и юга',
  summary: 'Тиррит, Тоскана, Вуфин, Шеша и Кальтрания — не вассалы, а союзники с одним гражданством и без пошлин.',
  props: { type: 'Союз государств', members: 'Республика, Тоскана, Вуфинская Республика, Республика Шеша, Кальтранская Республика' },
  body: '## Что это\nРеспублика отпустила юг не из щедрости: внутри неё было слишком много бед, чтобы держать эти земли силой. Остались союзники, отстаивающие одну цель.\n\n## Правила\n- Гражданин любой республики — гражданин всей республиканской территории.\n- Таможенных сборов между республиками нет.\n- Власть Совета рабочих и крестьян доходит и сюда: в каждой южной республике свои малые комитеты, полностью подчинённые основному.\n- Везде процветает коррупция; Ночь Ножниц на юге была минимальной, поэтому здесь остались имперские фракции и настроения.\n\n## Кто за что\n- **Тоскана** — банки: держит долги половины пост-Империи, и Республика — её главный должник.\n- **Вуфин** — объединяет осколки республик и мечтает о первом месте.\n- **Шеша** — армия и церковный голос; торгует трюмами, на которые закрывают глаза.\n- **Кальтрания** — вольные роты и школы.',
  secret: 'Тиррит держит Союз не ради юга, а ради казны: без беспошлинной торговли с Акелатой и Сиенероне Республика не сведёт бюджета. Южане это знают и вежливо не напоминают, пока им это выгодно.'
})

world.version = Math.max(world.version ?? 1, POLISH_VERSION)
writeFileSync(WORLD, JSON.stringify(world, null, 1), 'utf8')
console.log('old-polish: законов', Object.keys(LAWS).length + Object.keys(ARCH_LAWS).length, '; записей', world.entries.filter((e) => mine(e.id)).length)
