// Экономика и армии 94 государств: аудит 15.12.2026. Шаг конвейера после armies-detail. Идемпотентен.
//  1. Орочьи заготовки у людей и скугга (Рифлердер, Незерия, Княжества Гротта) заменены своими; Углук — монета «кусок».
//  2. Реестр войска приведён к правилу «до 5 % населения» (или к числу из лора, если оно выше); текст `army` сверен.
//  3. Пустые тексты казны и флота, долги в econ.debts, одинаковые казны разведены.
//  4. Мёртвые командиры формаций заменены живыми людьми страны; армиям ≥1003 г. без имени командира добавлен командир.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BASIC } from './lore/military.mjs'

const worldFile = new URL('../resources/default-world/world.json', import.meta.url)
export const VERSION = 105
const NOW = 504500 // середина 1010 г., в днях
const hash = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)
const feudal = Object.fromEntries(BASIC.feudal.map((t) => [t.id, t]))
const tpl = (id, name, arm, parts, kit = []) => ({ id, name, arm, parts, kit, note: '' })

// ---------- 1. люди и скугга вместо орочьих заготовок ----------
const NAMES = {
  rf: { first: ['Брандт', 'Освин', 'Гюнтер', 'Тадей', 'Арнульф', 'Ганс', 'Вернер', 'Эйлерт', 'Харальд', 'Лоренц', 'Мартин', 'Йорис'], last: ['Норец', 'Камнеруб', 'Речной', 'Серый', 'Мернер', 'Горец', 'Лодочник', 'Пастух', 'Железная Рука', 'Тихий'] },
  nz: { first: ['Вередер', 'Умекон', 'Регенальд', 'Сайяд', 'Эгберт', 'Хильдебранд', 'Лиутгар', 'Вальдемар', 'Тибо', 'Ансельм', 'Кунрад', 'Бертрам'], last: ['из Вередера', 'из Умекона', 'Хлебный', 'Лесной', 'Светлый', 'Стенолом', 'Школьный', 'Красильщик'] },
  gr: { first: ['Ильвар', 'Саркис', 'Нэйвиль', 'Таэрон', 'Вэлиссар', 'Кирэль', 'Мордэн', 'Айлис', 'Сорвен', 'Дрейвис', 'Ксарин', 'Эльхор'], last: ['Чёрный Ключ', 'Тихая Нога', 'Глубинный', 'Каменный Коготь', 'Серый Плащ', 'Ночной', 'Привратник', 'Грибной'] },
}
const REWRITE = {
  'Рифлердер': {
    names: NAMES.rf,
    races: ['Горцы Морика', 'Поречане Натора', 'Мернеры', 'Пастухи Серых холмов'],
    coin: { name: 'мернерский грош', perMark: 0.9 },
    estates: { feeders: 'поречане и пастухи', makers: 'мернерские менялы и кузнецы Морика', rulers: 'дом Норец и старейшины', servants: 'хранители камней присяги', unfree: 'должники Мернера' },
    threshold: 36,
    troubles: ['Четыре камня — четыре оговорки: указ против оговорки даёт камню трещину.', 'Хлеба Серых холмов хватает на год, дальше — торг с орочьими соседями.'],
    strengths: ['Речной торг и меняльные лавки Мернера.', 'Железо и кузницы Морика.', 'Рыба Натора.'],
    special: [
      { name: 'Пошлина Мернера', kind: 'income', amount: 260, text: 'Речной торг и меняльные лавки Мернера' },
      { name: 'Жалованье гвардии', kind: 'expense', amount: 180, text: 'Пятьсот гвардейцев Рифлердера на жалованье' },
    ],
    ladder: { company: 'сотня', battalion: 'хоругвь камня', regiment: 'полк камня', corps: 'ополчение четырёх камней', army: 'королевская рать' },
    law: { name: 'Присяга камней', levy: 0.04, standing: 0.008, nobles: true, mercs: false, unfree: false, orders: false, text: 'Король зовёт гвардию сам; ополчение собирается, только когда целы все четыре камня присяги — каждый народ приводит свою тысячу.' },
    graft: { rate: 0.03, who: 'интенданты и старшины камней, что придерживают жалованье', through: 'кормовые' },
    templates: [feudal.spearmen, feudal.swordsmen, feudal.bowmen, feudal.sergeants, feudal.halberdiers, feudal.levy],
    map: { fists: ['spearmen', 'levy', 'spearmen', 'bowmen'], wolfriders: ['sergeants'], trolls: ['halberdiers'] }, guard: 'swordsmen',
    tax: 'человеческие', navy: ['Береговая стража Мернера', 'Речные баржи'],
  },
  'Незерия': {
    names: NAMES.nz,
    races: ['Люди замка Вередер', 'Люди замка Умекон', 'Люди замка Регенальд', 'Люди замка Сайяд'],
    coin: { name: 'замковый грош', perMark: 0.9 },
    estates: { feeders: 'хлебопашцы замков', makers: 'красильщики, садовники, смолокуры', rulers: 'король и кастеляны', servants: 'жрецы Дома Света и школьные', unfree: 'пришлые батраки' },
    threshold: 32,
    troubles: ['Своего хлеба мало: Хлебная книга держит счёт каждому мешку.', 'Орочьи кланы вокруг: войско не воюет без хлеба и обоза.'],
    strengths: ['Ткани, красители, кедровая смола и мёд.', 'Школа и храм Дома Света в каждом селе.'],
    special: [],
    ladder: { company: 'отряд', battalion: 'замковая стража', regiment: 'замковый полк', corps: 'сбор четырёх замков', army: 'рать короля' },
    law: { name: 'Сбор по Хлебной книге', levy: 0.04, standing: 0.008, nobles: true, mercs: false, unfree: false, orders: true, text: 'Каждый замок держит свой отряд за хлеб из Хлебной книги; без обоза войско за стены не выходит.' },
    graft: { rate: 0.02, who: 'кастеляны, что пишут в Хлебную книгу лишний мешок', through: 'кормовые' },
    templates: [feudal.spearmen, feudal.bowmen, feudal.swordsmen, feudal.sergeants, feudal.levy],
    map: { fists: ['spearmen', 'levy', 'swordsmen', 'bowmen'], wolfriders: ['sergeants'], trolls: ['spearmen'] }, guard: 'swordsmen',
    tax: 'обычные', navy: ['Рыбацкая стража Сайяда', 'Рыбацкие лодки'],
  },
  'Княжества Гротта': {
    names: NAMES.gr,
    races: ['Скугга', 'Дроу', 'Скугга', 'Люди Юты'],
    coin: { name: 'серебряный кружок', perMark: 0.8 },
    estates: { feeders: 'грибники и пастухи', makers: 'литейщики чёрного камня', rulers: 'высшие скугга', servants: 'Привратницы', unfree: 'пленные верхнего мира' },
    threshold: 38,
    troubles: ['Хлеба нет: грибы и сушёная рыба не кормят войско долго.', 'Три ключа: один отказ — и войско стоит.'],
    strengths: ['Руда, уголь и чёрный камень.', 'Тоннели вместо дорог: подземная стража неуязвима для набега.'],
    special: [],
    ladder: { company: 'стая', battalion: 'дозор ключа', regiment: 'тоннельная когорта', corps: 'воинство ключей', army: 'тьма Гротта' },
    law: { name: 'Три ключа', levy: 0.05, standing: 0.01, nobles: true, mercs: false, unfree: false, orders: true, text: 'Князь, Мать Привратниц и эльфийский советник держат по ключу: войско выходит, только когда повёрнуты все три.' },
    graft: { rate: 0.02, who: 'хранители ключей, что берут плату за проход', through: 'кормовые' },
    templates: [
      feudal.spearmen,
      tpl('tunnelguard', 'Подземная стража', 'line', { weapon: 'spear', armor: 'mail', shield: 'round', training: 'veteran', formation: 'shieldwall', banner: 'house', train: 'light' }, ['horns']),
      tpl('clawscouts', 'Когтистые разведчики', 'scouts', { weapon: 'javelin', armor: 'hide', training: 'trained', formation: 'skirmish', banner: 'company', train: 'light' }),
      ...BASIC.dark,
    ],
    map: { fists: ['tunnelguard', 'spearmen', 'darkguard'], wolfriders: ['clawscouts'], trolls: ['tunnelguard'] }, guard: 'darkguard',
    tax: 'обычные', navy: ['Ночные лодки Юты', 'Ночные лодки'],
  },
}

function rewriteState(st, cfg) {
  const b = st.base, m = b.military, e = b.econ
  const pick = (arr, key) => arr[hash(key) % arr.length]
  const person = (key) => `${pick(cfg.names.first, key + 'a')} ${pick(cfg.names.last, key + 'b')}`
  e.coin = cfg.coin
  e.estates = cfg.estates
  e.threshold = cfg.threshold
  e.troubles = cfg.troubles
  e.strengths = cfg.strengths
  e.special = cfg.special
  e.taxes = Object.fromEntries(Object.keys(cfg.estates).map((k) => [k, 'обычные']))
  m.ladder = cfg.ladder
  m.law = { ...cfg.law, level: m.law?.level ?? 'мир' }
  m.templates = cfg.templates.map((t) => structuredClone(t))
  m.graft = cfg.graft
  const guardFormation = new Set(m.formations.filter((f) => /Гвардия|Стража ворот|Подземная/.test(f.name)).flatMap((f) => f.companies))
  m.companies.forEach((c, i) => {
    const old = c.t
    const options = cfg.map[old] ?? cfg.map.fists
    c.t = guardFormation.has(c.id) ? cfg.guard : options[i % options.length]
    c.race = cfg.races[hash(c.area) % cfg.races.length]
    c.cmd = { ...c.cmd, name: person(st.id + c.id) }
    c.traits = (c.traits ?? []).filter((t) => !['rivals', 'foragers'].includes(t) || old !== 'trolls')
  })
  for (const f of m.formations) if (f.cmd && !f.cmd.entryId) f.cmd = { ...f.cmd, name: person(st.id + f.id) }
  if (m.navy) {
    for (const fl of m.navy.fleets ?? []) if (fl.cmd) fl.cmd = { ...fl.cmd, name: person(st.id + fl.id) }
    for (const q of m.navy.squadrons ?? []) if (q.cmd) q.cmd = { ...q.cmd, name: person(st.id + q.id) }
  }
}

// ---------- 2. реестр войска ----------
// имя → [сколько людей в реестре, [что заменить в b.army, чем]]
const REGISTRY = {
  'Рейх': [1050, ['Дневная охота — около 3 000 охотников; копатели Каменного поиска — около 700.', 'Дневная охота — около тысячи лучших охотников из трёх тысяч; копатели Каменного поиска в бой не идут.']],
  "О'Ндар Хаэль": [900],
  'Фейноко': [2250, ['Горная стража — около 2 500', 'Горная стража — около 2 250']],
  'Имперские Изгнанники': [15000],
  'Клан Марф-Одр': [1500, ['около 2 тыс. бойцов', 'около 1 500 бойцов']],
  'Когалым': [5900, ['ополчение — 6 000', 'ополчение — 3 400']],
  'Атьмук': [770, ['около 1 тыс. бойцов', 'около 770 бойцов']],
  'Таварвайт': [3500, ['около 3 000', 'около 1 500'], ['около 4 000', 'около 2 000']],
  'Династия Креццака': [1700, ['ополчение хуторов — около 1 500', 'ополчение хуторов — около 1 300']],
  'Орда': [4490, ['около 5 тыс. бойцов', 'около 4,5 тыс. бойцов']],
  'Пустошь Наллы': [4000],
  'Рогтер-зок': [4500, ['Около 4 800 бойцов', 'Около 4 500 бойцов']],
  'Незерия': [1700, ['около 4 тыс. бойцов', 'около 1 700 бойцов']],
  "Клан Арк'ран": [1700, ['около 3 тыс. бойцов', 'около 1 700 бойцов']],
}

// ---------- 3. тексты, долги, казна ----------
const TREASURY_TEXT = {
  'Королевство Норонадо': 'Казна в Торате: десятина с объявленной цены, пошлина береговой стражи, лиры двора; знать называет цену низко.',
  'Горы Века': 'Казна дежурных постов: пошлина с зимней проводки, соль и шерсть; расчёт в талерах.',
  'Дзань Цинь': 'Казна палаты: серебро с продажи пороха, шёлка и бумаги; хлеб закупается расписками.',
  'Кростфорд': 'Девятая корзина руды хозяину штольни, пошлина с караванов через Линбрук и береговая пошлина Ротрита.',
  'Одзукава': 'Внешняя пошлина — только в подтверждённые окна рейда; доход от лака и судоремонта.',
}
const NAVY_TEXT = { 'Горы Века': 'Нет: моря нет.', 'Архиепархия Луправена': 'Нет: моря нет.' }
const DEBTS = {
  'Королевство Болетария': { to: 'Семья Каяя', sum: 400000, rate: 0.002, due: 1030 },
  'Республика Чеафарал': { to: 'Банки Счётного ряда', sum: 18000, rate: 0.006, due: 1018 },
  'Вуфинская Республика': { to: 'Банки Акелаты', sum: 3000, rate: 0.008, due: 1015 },
}
const TREASURY = { 'Гидра': 280, 'Незерия': 345, 'Эль-Амур': 390, 'Орден Порядка': 475, 'Дрофтарруг': 520, 'Южная Башня': 570, 'Рогтер-зок': 850, 'Одзукава': 1480, 'Протекторат Лирия': 6180 }
const MIL = /маршал|генерал|воевод|командир|капитан|адмирал|полковник|хёвдинг|ярл|стратег|стражи|начальник|десятник|сотник|гетман|атаман|страж|рыцар|полководец|эмир|бек|шейх|комендант/i

export function applyEconDetail(world) {
  const live = world.states.filter((s) => !s.to)
  const byName = new Map(live.map((s) => [s.base.name, s]))
  const log = { переписано: [], реестр: [], тексты: 0, командиры: 0, армии: 0, мимо: [] }

  for (const [name, cfg] of Object.entries(REWRITE)) {
    const st = byName.get(name)
    if (!st) { log.мимо.push(name); continue }
    rewriteState(st, cfg)
    log.переписано.push(name)
  }
  const ug = byName.get('Углук')
  if (ug) ug.base.econ.coin = { name: 'кусок', perMark: 0.3 }

  for (const [name, [target, ...repl]] of Object.entries(REGISTRY)) {
    const st = byName.get(name)
    if (!st) { log.мимо.push(name); continue }
    const cs = st.base.military.companies
    const total = cs.reduce((a, c) => a + c.men, 0)
    const f = target / total
    for (const c of cs) c.men = Math.max(8, Math.round(c.men * f))
    for (const [from, to] of repl) {
      if (st.base.army.includes(from)) st.base.army = st.base.army.replace(from, to)
      else if (!st.base.army.includes(to)) log.мимо.push(`${name}: нет «${from.slice(0, 30)}»`)
    }
    log.реестр.push(`${name}: ${total}→${cs.reduce((a, c) => a + c.men, 0)}`)
  }

  for (const [name, text] of Object.entries(TREASURY_TEXT)) { const s = byName.get(name); if (s && !s.base.treasury.trim()) { s.base.treasury = text; log.тексты++ } }
  for (const [name, text] of Object.entries(NAVY_TEXT)) { const s = byName.get(name); if (s && !s.base.navy.trim()) { s.base.navy = text; log.тексты++ } }
  for (const [name, d] of Object.entries(DEBTS)) {
    const s = byName.get(name)
    if (s && !s.base.econ.debts.some((x) => x.to === d.to)) { s.base.econ.debts.push({ ...d }); log.тексты++ }
  }
  for (const [name, v] of Object.entries(TREASURY)) { const s = byName.get(name); if (s) s.base.econ.treasury = v }

  // ---------- 4. командиры ----------
  const chars = world.entries.filter((e) => e.kind === 'character')
  const entryById = new Map(world.entries.map((e) => [e.id, e]))
  const alive = (e) => (e.from ?? 0) <= NOW - 8000 && (e.to == null || e.to > NOW)
  const candidates = (st) => chars.filter((c) => alive(c) && (c.base.tags ?? []).includes(st.base.name) && MIL.test(`${c.base.title ?? ''} ${c.base.props?.occupation ?? ''}`))
  for (const st of live) {
    const m = st.base.military
    for (const f of m.formations ?? []) {
      const id = f.cmd?.entryId
      if (!id) continue
      const e = entryById.get(id)
      if (e && (e.to == null || e.to > NOW)) continue
      const pool = candidates(st).filter((c) => c.id !== id)
      if (!pool.length) { log.мимо.push(`${st.base.name}: нет замены командиру ${f.name}`); continue }
      const c = pool[hash(st.id + f.id) % pool.length]
      f.cmd = { ...f.cmd, entryId: c.id, name: c.base.name.replace(/\s*[«(].*$/, '') }
      log.командиры++
    }
  }
  const stateById = new Map(world.states.map((s) => [s.id, s]))
  for (const a of world.armies) {
    const st = stateById.get(a.stateId)
    if (!st || st.to) continue
    const year = Math.floor(a.waypoints[0].date / 500) + 1
    if (year < 1003 || / — [А-ЯЁ][а-яё]+ [А-ЯЁ]/.test(a.name)) continue
    const own = chars.filter((c) => (c.base.tags ?? []).includes(st.base.name))
    const named = own.some((c) => c.base.name.split(/[\s«»]+/).some((t, i) => t.length > 3 && i < 2 && new RegExp(`(^|[\\s(«])${t.slice(0, Math.max(4, t.length - 2))}`).test(a.name)))
    if (named) continue
    const pool = candidates(st)
    if (!pool.length) continue
    const c = pool[hash(a.id) % pool.length]
    a.name = `${a.name} — ${c.base.name.replace(/\s*[«(].*$/, '')}`
    log.армии++
  }

  world.version = Math.max(world.version ?? 1, VERSION)
  return log
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const world = JSON.parse(readFileSync(worldFile, 'utf8'))
  const log = applyEconDetail(world)
  writeFileSync(worldFile, JSON.stringify(world))
  console.log('Экономика и армии:', JSON.stringify(log, null, 1))
}
