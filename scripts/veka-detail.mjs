import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NAME, STATE_ID, ORGAN_ID, PERSONS, ROUTES, RULES, linkFamilies, vekaLore } from './lore/veka.mjs'

const worldFile = new URL('../resources/default-world/world.json', import.meta.url)
const capitalId = 'lore-gv-capital'
const settlements = {
  3895: 'Зониндорф отдаёт смолистые жерди для настилов. Готовые связки хранят под кровлей у школьной лампы.',
  3911: 'Росталь вьёт поручни из двух цветов пеньки. Износ виден издалека, когда показалась вторая прядь.',
  3920: 'Остенгард выставляет летних дозорных. У заставы стоят два низких навеса для смен и вьюков.',
  3939: 'Обербрук вырос у моста. После осадки под пролётом висит отвес, а у кладки стоят запасные стропила.',
  3957: 'Унтерербург держит общий западный узел. У развилки на Корфельд висит доска Руты с двумя створками.',
  3975: 'Дальенберг — столица у монастыря Красной Кровли. Белые гостевые террасы ведут к красному залу путевых книг.',
  3979: 'Бадштадт стирает шерстяные покрывала. Над низким купальным двором служительница сушит рукавицы.',
  3983: 'Корфельд принимает соль с западного тракта. Гостевой двор обращён к дороге, соляные склады стоят за ним.',
  3994: 'Эльмхайм строгает дверные щепки. Проводники покупают здесь бирки, которые удобно читать на морозе.',
  4016: 'Амервейлер собирает ячмень для монастырских кухонь. На двух нижних террасах зерно веют у стен от ветра.',
  4026: 'Хольцштейн содержит приют обходного хода. Открытый навес ведёт к низкой печи и длинной лежанке.',
  4038: 'Норенлаге разводит вьючных животных на продуваемых выпасах. Стены загонов делают с карманами для сена.',
  4039: 'Герталь встречает восточную смену. Провожатые привязывают сухие расписки под навесом над лестницей.',
  4043: 'Орберг обжигает глиняные подставки для ламп. Готовые формы ставят на камни вдоль печного двора.',
  4049: 'Ройинбах хранит лекарственные травы на речных террасах. Между домами поднимают разборные настилы.',
  4074: 'Коринталь снабжает заставы овсом. Весовой камень стоит в нижней нише амбара, куда можно завести вьюк.',
  4079: 'Веденберг держит дозор над подъёмом к Коренбургу. Один светильник отмечает дорогу к ночлегу.',
  4085: 'Дорнельгард режет кожаные ремни и скобы для упряжи. Свой знак мастера вдавливают у крайнего отверстия.',
  4094: 'Коренбург — восточный город и гарнизон. Шерсть торгуют под навесом между монастырским двором и воротами.',
  4098: 'Лининфельд расселён по террасам над водой. У мельницы высокий помост принимает груз при разливе.',
  4117: 'Кирхельбург чинит дорожные лампы. Нижний дом под лестницей оставляет сухие поленья поздней смене.',
}

const rulers = [[980, 'ada'], [989, 'ulrich'], [998, 'marta'], [1007, 'irma']]
const rulerPatch = (key) => {
  const [, ruler, gender] = PERSONS.find(([id]) => id === key)
  return { ruler, rulerId: 'lore-gv-' + key, rulerTitle: gender.gender === 'Женский' ? 'Настоятельница-устьевая' : 'Настоятель-устьевой' }
}

const sites = [
  [capitalId, 'Дальенберг', 'capital', 3975, 980, 0, 0, settlements[3975]],
  ['lore-gv-roof-site', 'Красная Кровля', 'landmark', 3975, 164, 8, -8, 'Ступенчатый монастырь с красным залом над белыми террасами.'],
  ['lore-gv-fork', 'Западная развилка', 'landmark', 3957, 980, 0, -6, settlements[3957]],
  ['lore-gv-bridge', 'Мост Обербрука', 'landmark', 3939, 977.4, 6, 8, settlements[3939]],
  ['lore-gv-shelter-site', 'Длинная лежанка', 'landmark', 4026, 998, 2, -6, settlements[4026]],
  ['lore-gv-east-gate', 'Восточные ворота', 'landmark', 4094, 980, 5, 6, settlements[4094]],
]

const replaceById = (old, next) => {
  const ids = new Set(next.map((row) => row.id))
  return (old ?? []).filter((row) => !ids.has(row.id)).concat(next)
}

export function applyVekaDetail(world) {
  const state = world.states.find((s) => s.id === STATE_ID)
  if (!state) throw new Error(NAME + ': нет страны в базе')
  const provinces = world.provinces.filter((p) => p.owners?.at(-1)?.[1] === state.id)
  const byId = new Map(provinces.map((p) => [p.id, p]))
  for (const id of Object.keys(settlements)) {
    if (!byId.get(Number(id))?.settlement) throw new Error(NAME + ': нет поселения ' + id)
  }
  for (const route of ROUTES) {
    for (let i = 1; i < route.posts.length; i++) {
      if (!byId.get(route.posts[i - 1]).neighbors.includes(route.posts[i])) throw new Error('Несмежные посты: ' + route.name)
    }
  }

  const yearDays = world.calendar.months.reduce((sum, month) => sum + month.days, 0)
  const Y = (year) => Math.round((year - 1) * yearDays)
  const images = new Map(world.entries.map((entry) => [entry.id, entry.base.image]))
  const entries = []
  vekaLore({ Y, E(key, kind, name, { from = null, to = null, links = {}, ...fields }) {
    const id = 'lore-' + key
    const portrait = 'portraits/' + key + '.webp'
    const image = images.get(id) || (kind === 'character' && existsSync(new URL('../resources/default-world/' + portrait, import.meta.url)) ? portrait : '')
    entries.push({ id, kind, from, to, history: [], base: {
      name, image, title: '', summary: '', body: '', tags: [], props: {}, ...fields,
      links: Object.fromEntries(Object.entries(links).map(([relation, target]) => [relation, 'lore-' + target])),
    } })
  } })
  linkFamilies(entries)
  world.entries = replaceById(world.entries, entries)

  Object.assign(state.base, {
    fullName: 'Монастырские долины Гор Века', motto: 'Пока открыта дверь', capitalId, ...rulerPatch('irma'),
    government: 'Обет дороги', ideology: 'Полномочие по принятой смене и открытому приюту',
    religion: 'Дом Света, монастырский обряд открытой двери', religionId: 'lore-house-light',
    culture: 'Горцы, потомки имперских переселенцев и долинных пастухов',
    languages: 'Долинные говоры имперского языка', population: provinces.reduce((sum, p) => sum + (p.pop ?? 0), 0).toLocaleString('ru-RU'),
    army: 'Перевальная стража. Два легиона охраняют монастырские дворы и подходы к перевалам.',
    economy: 'Соль, шерсть, ремни, ячмень и зимняя проводка. Зерно довозят со златайских рынков. Пошлину делят дежурные посты, расчётная монета — талер.',
    laws: RULES.join('\n\n'),
    description: 'В белых гостевых террасах Дальенберга сушат рукавицы, над ними светятся окна Красной Кровли. Показывая путнику запись, дежурный знает, где тот будет спать на следующую ночь. Сейчас соль ждёт у западной развилки: обходу недостаёт проводника.',
    diplomacy: 'Соляной путь и платная зимняя проводка в Ноксворд; шерсть и ремни в Лангинат; зерно со златайских рынков.',
    secret: 'Соляной фактор Вольф удержал часть мостового леса. Он надеется, что обход забудет собственные ограничения и отдаст ему сбор в погашение кредита. Если Обербрук простоит ещё три зимы, Ротманы смогут скупить почти все зимние наймы.',
    heraldry: { layout: 'bicolor-h', colors: ['#752f33', '#eee1c5'], emblem: 'openDoor', emblemColor: '#614426' },
  })
  const history = [
    { id: 'lore-gv-reign-valleys', date: Y(42), patch: { ruler: 'Старшие зимовий', rulerId: '', rulerTitle: 'Долинные общины', government: 'Долинный обычай' } },
    { id: 'lore-gv-reign-imperial', date: Y(151), patch: { ruler: 'Имперская путевая служба', rulerId: '', rulerTitle: 'Служба мерных столбов', government: 'Имперский надзор за пошлиной' } },
    { id: 'lore-gv-reign-relief', date: Y(976.2), patch: { ruler: 'Дежурные приютов', rulerId: '', rulerTitle: 'Временная опека', government: 'Долинные книги' } },
    ...rulers.map(([year, key]) => ({ id: 'lore-gv-reign-' + year, date: Y(year), patch: { ...rulerPatch(key), government: 'Обет дороги' } })),
  ]
  state.history = replaceById(state.history, history)
  state.factions = [
    { id: 'lore-gv-side-altar', name: 'Красная Кровля', leader: 'Ирма Эренвальд', ideology: 'Открытый реестр', influence: 40, description: 'Настоятели первого двора и мостовщики требуют публиковать фактическое число мест.' },
    { id: 'lore-gv-side-factors', name: 'Соляной двор', leader: 'Вольф Ротман', ideology: 'Выгода непрерывной торговли', influence: 34, description: 'Купцы Ротманов платят за зимний наём и хотят перенести пошлину на обход.' },
    { id: 'lore-gv-side-spare', name: 'Братство двух смен', leader: 'Рута Фальк', ideology: 'Спасение по праву приюта', influence: 26, description: 'Проводники и приюты Штайнеров требуют не смешивать ночлег и платный переход.' },
  ]
  const garrisons = {
    f1: ['Когорта первого двора', 3975, 'aksel'], f2: ['I легион «Красная Кровля»', 3975, 'aksel'],
    f3: ['Когорта восточных ворот', 4094, 'ralf'], f4: ['II легион «Коренбургский»', 4094, 'ralf'],
    f5: ['Когорта соляной дороги', 3983, 'sigrid'],
  }
  for (const formation of state.base.military?.formations ?? []) {
    const spec = garrisons[formation.id]
    if (!spec) continue
    const [name, base, commander] = spec
    Object.assign(formation, { name, base, cmd: { ...formation.cmd, name: rulerPatch(commander).ruler, entryId: 'lore-gv-' + commander } })
  }
  for (const [id, description] of Object.entries(settlements)) byId.get(Number(id)).description = description

  const oldPlaces = new Map((world.places ?? []).map((p) => [p.id, p]))
  const places = sites.map(([id, name, type, province, year, dx, dy, description]) => {
    const p = byId.get(province)
    const innerMapId = oldPlaces.get(id)?.innerMapId ?? (id === capitalId ? p.cityMapId : undefined)
    return {
      id, mapId: 'world', x: p.settlement.x + dx, y: p.settlement.y + dy, from: Y(year), to: null, history: [],
      ...(innerMapId ? { innerMapId } : {}),
      base: { name, type, stateId: state.id, description, population: id === capitalId ? String(p.pop) : '', ruler: '', image: '' },
    }
  })
  world.places = replaceById(world.places, places)

  const marches = [
    ['977', 'Дальенбергский хлебный обоз (977)', ROUTES[0].posts, 977.4],
    ['998', 'Караул запасного хода (998)', ROUTES[1].posts, 998.02],
  ].map(([key, name, stops, year]) => ({
    id: 'lore-army-gv-' + key, name, mapId: 'world', stateId: state.id, color: '#b75858',
    waypoints: stops.map((province, index) => {
      const { x, y } = byId.get(province).settlement
      return { x, y, date: Y(year) + 2 * index }
    }),
  }))
  world.armies = replaceById(world.armies, marches)
  world.version = Math.max(world.version ?? 1, 83)
  return { entries: entries.length, settlements: provinces.length, places: places.length, marches: marches.length, organ: ORGAN_ID }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const world = JSON.parse(readFileSync(worldFile, 'utf8'))
  const result = applyVekaDetail(world)
  writeFileSync(worldFile, JSON.stringify(world))
  console.log(NAME + ':', result)
}
