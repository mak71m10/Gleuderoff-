// Карточка персонажа v112: у каждого живого человека свои черты со своими названиями (1–10), сильная сторона, слабость, примета;
// у правителей ещё личная шкала, козырь, след в стране, предыстория, тайна и путь (scripts/data/герои/*.txt, написаны вручную).
// Качества выводятся из дела, возраста, народа и описания; слова — scripts/data/склад-людей.json (пишет sheet-write.mjs).
// Правила — docs/склад-персонажа.md. Шаг конвейера перед books. Идемпотентен.
//   node --import ./scripts/lib/safe-write.mjs scripts/sheet-detail.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const VERSION = 112
const worldFile = new URL('../resources/default-world/world.json', import.meta.url), wordsFile = new URL('./data/склад-людей.json', import.meta.url)
const hash = (s) => { let x = 2166136261; for (const c of s) { x ^= c.codePointAt(0); x = Math.imul(x, 16777619) } x ^= x >>> 13; x = Math.imul(x, 1540483477); return (x ^ x >>> 15) >>> 0 }
const rnd = (id, k) => hash(k + '|' + id) / 2 ** 32

// порядок: тело, рука, ум, слово, воля. Слева — по делу (должность, звание), вес 1; ниже — по облику и нраву, вес 0,6
const WORK = [
  [/воин|рыцар|паладин|копейщ|мечник|сотник|центурион|наёмни|гвард|страж|боец|дружинн|хёвдинг|кулак/i, [1.2, 1.2, 0, 0, 0.3]],
  [/маршал|генерал|полковник|легат|капитан|командир|командор|комендант|адмирал|кастелян/i, [0.6, 0.8, 0.5, 0.4, 0.9]],
  [/кузнец|каменщик|рудокоп|литейщ|грузч|носильщ|докер|плотник|пахар|лесоруб/i, [1.3, 1, 0, 0, 0.2]],
  [/мастер|резчик|ткач|швея|ювелир|оружейн|строител|механик|корабел|гончар|переплётч/i, [0, 1.5, 0.5, 0, 0.2]],
  [/лучни|охотни|егер|следопыт|разведчи|вор|контрабанд|лазутчи/i, [0.6, 1.4, 0.4, 0, 0]],
  [/писец|писар|счётчи|казнач|судь|магистр|учён|летопис|архив|секретар|канцлер|землемер|переписчи|ректор/i, [-0.3, 0, 1.7, 0.3, 0.2]],
  [/лекар|целител|повитух|аптекар|знахар/i, [0, 1, 1.2, 0.2, 0.3]],
  [/(?<![а-яё])маг(?![а-яё])|магесса|чароде|колдун|волшебни|ведун/i, [-0.2, 0.3, 1.2, 0, 1.3]],
  [/посол|посланни|купец|купчих|торгов|консул|трактирщи|депутат|глашата|сват|переводчи/i, [0, 0, 0.6, 1.7, 0]],
  [/король|королев|император|импрератриц|князь|княгин|герцог|хан|шейх|султан|вождь|глава|губернатор|граф|барон|консул|протектор|староста|старейшин|старшин/i, [0, 0, 0.4, 1.1, 0.9]],
  [/папа|архиепископ|епископ|настоятел|приор|аббат|жрец|жриц|монах|проповедни|послушни|инквизитор/i, [-0.2, 0, 0.6, 0.8, 1.2]],
  [/моряк|рыбак|рыбачк|лоцман|паромщ|боцман|пират/i, [0.8, 0.9, 0, 0, 0.3]],
  [/вдова|хранител|мать/i, [0, 0, 0.3, 0.3, 0.9]],
  [/актёр|певец|певиц|музыкант|танцовщи|шут/i, [0.3, 0.9, 0, 1.2, 0]]
]
const LOOK = [
  [/рослый|рослая|широкоплеч|могуч|громадн|огромн|силач|крепк|жилист|массивн/i, [1, 0.2, 0, 0, 0]],
  [/худой|худая|сутул|хилый|хилая|болезнен|хром|одышк|хруп|кашля|слеп/i, [-1, 0, 0.2, 0, 0.2]],
  [/ловк|быстр|проворн|меткий|метк/i, [0.2, 1, 0, 0, 0]],
  [/умён|умна|начитан|считает в уме|расчётлив|проницательн|наблюдательн|помнит/i, [0, 0, 1, 0, 0]],
  [/красноречив|убежда|обаят|смешлив|шутит|голос|льст|уговор/i, [0, 0, 0, 1, 0]],
  [/молчалив|заика|угрюм|нелюдим|застенчив/i, [0, 0, 0.2, -1, 0.2]],
  [/упрям|твёрд|непреклонн|суров|железн|выдерж|строг/i, [0, 0, 0, 0, 1]],
  [/пьёт|пьян|трус|боязлив|нерешител|мягк|ленив/i, [0, 0, 0, 0.1, -1]]
]
const RACE = [[/полуорк/i, [0.6, 0, 0, 0, 0.2]], [/орк/i, [0.8, 0, -0.2, 0, 0.2]], [/тролл|(?<![а-яё])огр|голиаф/i, [2, 0, -1, -0.5, 0]], [/дварф/i, [0.6, 0.4, 0, -0.2, 0.4]], [/гном/i, [-0.5, 0.6, 0.6, 0, 0]], [/гоблин/i, [-0.6, 0.8, 0, 0.2, 0]], [/эльф|сильва|элеон|элуин/i, [-0.2, 0.6, 0.3, 0, 0.2]], [/скугга/i, [0.2, 0.3, 0.2, -0.3, 0.5]]]
const LONG = /эльф|дварф|гном|сильва|элеон|элуин|момит|скугга|илутс|ладэс|дракон|тролл/i

export function traits(e, date, ruler) {
  const b = e.base, work = [b.title, b.props?.occupation].join(' '), look = [b.summary, b.body, b.props?.look, b.props?.personality].join(' '), race = b.props?.race ?? ''
  // чужая должность («жена капитана», «дочь консула») — не своё дело
  const kin = /^\s*(жена|дочь|сын|мать|отец|сестра|брат|вдова|муж|внук|внучка|племянни|младш|старш(ий|ая) (сын|дочь|брат|сестра)|невест|наследни|малолетн)/i.test(b.title ?? '')
  const v = [0, 1, 2, 3, 4].map((i) => 2 + (rnd(e.id, 'к' + i) - 0.5) * 1.5)
  const add = (m, k) => m.forEach((x, i) => { v[i] += x * k })
  for (const [re, m] of WORK) if (re.test(work)) add(m, kin ? 0.35 : 1)
  for (const [re, m] of LOOK) if (re.test(look)) add(m, 0.6)
  for (const [re, m] of RACE) if (re.test(race)) { add(m, 1); break }
  if (ruler) add([0, 0, 0.6, 0.9, 0.9], 1)
  const age = e.from == null ? 35 : Math.floor((date - e.from) / 500)
  if (!LONG.test(race) && age > 62) add([-1, -0.3, 0.3, 0.2, 0.4], Math.min(1.6, (age - 52) / 15))
  let t = v.map((x) => Math.max(1, Math.min(5, Math.round(x))))
  if (age < 7) return t.map((x, i) => (i === 4 || i === 3 ? Math.min(2, x) : 1))
  if (age < 13) return t.map((x) => Math.min(2, x))
  if (age < 17) t = t.map((x) => Math.min(3, x))
  const by = v.map((x, i) => i).sort((a, c) => v[c] - v[a])
  // пятёрка редка и бывает одна; четвёрок не больше двух; у всякого взрослого есть и сила, и слабое место
  by.forEach((i, n) => { if (t[i] === 5 && (n > 0 || v[i] < 5)) t[i] = 4; if (t[i] >= 4 && n > 1) t[i] = 3 })
  if (Math.max(...t) < 3) t[by[0]] = 3
  if (Math.min(...t) > 2) t[by[4]] = 2
  return t
}

// слова, написанные вручную (правители, люди Кругов): главнее тех, что пишут модели
const OWN = JSON.parse(readFileSync(new URL('./data/склад-свои.json', import.meta.url), 'utf8'))

// ——— свои названия черт для людей без ручной карточки. Все названия — умения: чем выше число, тем лучше
const DOM = 'ТРУСВ'
const NAMES = [
  'Крепкая спина|Долгое дыхание|Лёгкий шаг|Железный желудок|Широкая кость|Медвежья хватка|Быстрые ноги|Живучесть|Твёрдый кулак|Бычья шея|Здоровый сон|Ноша на плечах|Закалка холодом|Дальняя дорога|Крепкая голова в кабаке|Плечо в тесноте|Стойкость к хвори|Тяжёлая рука',
  'Верный глаз|Тонкая работа|Нож в рукаве|Лёгкая рука|Узлы и верёвки|Чувство дерева|Меткий бросок|Ремесло отца|Ловкие пальцы|Твёрдый клинок|Поводья|Игла и нить|Тихий шаг|Чутьё металла|Руки, которые помнят|Быстрый выпад|Вёсла|Замки и щеколды',
  'Счёт в уме|Память на лица|Чтение между строк|Знание дорог|Старые книги|Холодный расчёт|Чутьё на ложь|Цена вещей|Память на обиды|Названия трав|Законы и лазейки|Погода на завтра|Карта в голове|Чужие привычки|Вопрос в точку|Долгая мысль|Слух на сплетни|Трезвый взгляд',
  'Острый язык|Мягкий голос|Застольная шутка|Умение слушать|Торг до последнего|Громкое слово|Доброе имя|Красивая ложь|Песня у костра|Знакомства|Вежливый отказ|Уговор|Рассказ на ночь|Утешение|Команда в шуме|Письмо от руки|Обаяние|Молчание к месту',
  'Упрямство|Спокойствие в беде|Верность|Терпение|Вера|Отвага|Тайна за зубами|Работа до ночи|Отказ от чарки|Гордость|Холодная голова|Привычка к потерям|Последний довод|Ночь без сна|Прощение|Дисциплина|Надежда|Смелость сказать «нет»'
].map((s) => s.split('|'))
/** Четыре–шесть черт: сильные и слабая попадают всегда, чтобы у соседей не было одинаковых карточек */
export function statsOf(e, t, names) {
  const used = new Set(), order = t.map((_, i) => i).sort((a, b) => t[b] - t[a] || rnd(e.id, 'п' + a) - rnd(e.id, 'п' + b))
  const pick = [order[0], order[4], order[1], order[2], ...(rnd(e.id, 'ш') < 0.6 ? [order[3]] : []), ...(rnd(e.id, 'д') < 0.35 ? [order[0]] : [])]
  return pick.map((d, k) => {
    let n = names?.[k]?.[1] === DOM[d] ? names[k][0] : null
    for (let j = 0; !n || used.has(n); j++) n = NAMES[d][hash(`ч${k}.${j}|${e.id}`) % 18]
    used.add(n)
    return [n, DOM[d], Math.max(1, Math.min(10, t[d] * 2 - (rnd(e.id, 'в' + k) < 0.5 ? 1 : 0) - (k === 5 ? 1 : 0)))]
  })
}

const THEMES = [[/воин|рыцар|страж|капитан|легат|генерал|сотник|наёмни|копейщ|командир|маршал/i, 'меч'], [/маг|чароде|колдун|звездоч|дом тьмы|культ/i, 'ночь'], [/жрец|жриц|епископ|монах|настоятел|инквизитор|проповедни|священ/i, 'пламя'], [/купец|торгов|банкир|казнач|менял|сборщик|ростовщ/i, 'монета'], [/моряк|адмирал|лоцман|рыбак|корабел|пират|паром/i, 'волна'], [/кузнец|мастер|каменщ|рудокоп|литейщ|плотник|оружейн|ткач/i, 'молот'], [/шпион|лазутчи|посол|интриг|глашата|вор/i, 'маска'], [/судь|писец|писар|архив|летопис|учён|магистр|канцлер|ректор|лекар/i, 'книга'], [/корол|княз|княгин|граф|герцог|барон|император|хан|шейх|наследн|вождь/i, 'корона']]
const themeOf = (b) => THEMES.find(([re]) => re.test([b.title, b.props?.occupation].join(' ')))?.[1] ?? 'лист'

/** Ручные карточки: формат описан в docs/склад-персонажа.md */
export function readHeroes() {
  const out = {}
  for (const f of ['1', '2']) for (const card of readFileSync(new URL(`./data/герои/${f}.txt`, import.meta.url), 'utf8').replace(/\r\n/g, '\n').split(/^# /m).slice(1)) {
    const [head, quote, ...rest] = card.trim().split('\n'), [id, theme, role, hard, play] = head.split(' | ')
    const f = Object.fromEntries(rest.map((l) => { const i = l.indexOf(': '); return [l.slice(0, i), l.slice(i + 2).trim()] }))
    const need = ['Черты', 'Шкала', 'След', 'Козырь', 'Было', 'Путь', 'Крючок']
    const miss = need.filter((k) => !f[k]); if (miss.length || !play || !quote.startsWith('« ')) throw new Error(`${id}: нет ${miss} ${play ? '' : 'роли'}`)
    const stats = f['Черты'].split('; ').map((s) => { const m = s.match(/^(.+) ([ТРУСВ]) (\d+)$/); if (!m) throw new Error(`${id}: черта ${s}`); return [m[1], m[2], +m[3]] })
    const m = f['Шкала'].split(' | '), a = f['Козырь'].split(' | '), p = f['Путь'].split(' → ')
    if (m.length !== 6 || a.length !== 2 || p.length !== 2) throw new Error(`${id}: шкала, козырь или путь`)
    out[id] = { poster: { theme, role, hard: +hard, play, quote: `«${quote.slice(2).replace(/»$/, '')}»` }, stats, secret: f['Тайна'],
      hero: { meter: { name: m[0], now: +m[1], max: +m[2], how: m[3], full: m[4], care: m[5] }, trace: f['След'], ace: a, was: f['Было'], path: p[0].split('; '), reward: p[1], hook: f['Крючок'] } }
  }
  return out
}

// биографии, где модель оставила служебные пометки, будущие смерти и ошибки возраста
const FUTURE = /-(hjorleiv|irena|sebastiano|rM-liz|alessio|bagra|brogash|tomaso|marcello|alk-bia2)$/
const FIX = {
  'lore-nx-elin': [/\s*Служит в доме уже более[^.]*\./, ''], 'lore-gi-benedetto': [/Сорокалетний сын/, 'Сын'],
  'lore-kl-jasper': [/, когда ему было всего одиннадцать лет/, ''], 'lore-al-tomaso': [/ был известен/, ' известен']
}
export function cleanBody(id, s) {
  if (!s) return s
  let t = s.replace(/^\s*имя:.*\n+\s*текст биографии:\s*/i, '').replace(/\s*\[данные[^\]]*\]/gi, '').replace(/\s*\(допущено:[^)]*\)/gi, '').replace(/銀ную/g, 'серебряную')
  if (FUTURE.test(id)) t = t.split(/(?<=[.!?»])\s+/).filter((x) => !/(?<!\d)10(1[1-9]|[2-9]\d)(?!\d)/.test(x)).join(' ')
  return FIX[id] ? t.replace(...FIX[id]) : t
}

export function applySheets(world, words) {
  const P = world.calendar.present, rulers = new Set(world.states.map((s) => s.base.rulerId)), n = { людей: 0, 'со словами': 0, 'ручных карточек': 0 }, H = readHeroes()
  for (const id of Object.keys(H)) if (!world.entries.some((e) => e.id === id)) throw new Error('нет в мире: ' + id)
  for (const e of world.entries) if (e.kind === 'character') { e.base.body = cleanBody(e.id, e.base.body); e.base.summary = cleanBody(e.id, e.base.summary) }
  for (const e of world.entries) {
    if (e.kind !== 'character' || (e.to != null && e.to <= P)) continue
    const m = words[e.id], w = OWN[e.id] ?? m, h = H[e.id], t = traits(e, P, rulers.has(e.id))
    // у ручной карточки качества для броска берутся из её черт
    if (h) for (const [i, d] of [...DOM].entries()) { const v = h.stats.filter((s) => s[1] === d).map((s) => s[2]); if (v.length) t[i] = Math.ceil(Math.max(...v) / 2) }
    e.base.sheet = { t, stats: h?.stats ?? statsOf(e, t, m?.stats), ...(w ? { edge: w.edge, flaw: w.flaw } : {}), ...(h ? { hero: h.hero } : m?.ace ? { hero: { ace: m.ace, was: m.was, ...(e.base.secret ? {} : { mystery: m.mystery }) } } : {}) }
    if (h?.secret) e.base.secret = h.secret
    e.base.poster = h?.poster ?? { theme: themeOf(e.base), ...(m?.quote ? { quote: `«${m.quote}»` } : {}) }
    if (w) { e.base.omen = w.omen; n['со словами']++ }
    if (h) n['ручных карточек']++
    n.людей++
  }
  world.version = Math.max(world.version ?? 1, VERSION)
  return n
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const world = JSON.parse(readFileSync(worldFile, 'utf8')), words = existsSync(wordsFile) ? JSON.parse(readFileSync(wordsFile, 'utf8')) : {}
  console.log('Склад персонажей:', applySheets(world, words))
  writeFileSync(worldFile, JSON.stringify(world, null, 1))
}
