// Последний шаг лора Одзукавы перед книгами. Импорт для проверки в памяти, прямой запуск для директора.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NAME, STATE_ID, ORGAN_ID, OZUKAWA_PEOPLE, RULES, addOzukawaFamilyLinks, ozukawaLore } from './lore/ozukawa.mjs'

const worldFile = new URL('../resources/default-world/world.json', import.meta.url)
const loreDir = new URL('../resources/default-world/', import.meta.url)
const capitalId = 'lore-oz-capital'

const settlements = {
  1011: 'Юнока сушит рыбу на ветру и чинит сменные флажки для варутамурской башни. При тумане лодки держатся ближе к каменным садкам.',
  1020: 'Варутамура — столица и внешний порт. За каменной стеной стоят двенадцать имперских складов и старый сухой въезд. Над причалом возвышается восточная мерная башня.',
  1042: 'В Хики волов запрягают в дворы, где строгают мачтовый лес. Рыночную площадку держат свободной для обоза береговой стражи.',
  1043: 'Мокаяма — ремесленное селение на подходе к Варутамуре. По цвету свежего покрытия на узких мостках узнают, какие лодки ещё нельзя спускать.',
  1052: 'В Матамияме отбирают прямые стволы для сигнального яруса. Старые столбы пускают на опоры настилов над галечным берегом.',
  1058: 'Островная Минадзима режет деревянные фигуры для часов. Готовые куклы ждут переправы на верхней полке лодочного сарая.',
  1070: 'В Синокиоке зимуют воловьи упряжки таможни. Известковые метки на воротах показывают, кто выполнил бесплатную смену обоза.',
  1119: 'Мокояма держит закрытые сушильни лака. Рыбаки везут оттуда покрытые лаком рукояти в Накокагаву.',
  1126: 'Лодки Накокагавы ночуют на галечных выкладках. Сеть здесь меряют по ширине двух связанных ладоней и сушат на низких козлах.',
  1140: 'Симисато поставляет кровельную дрань и деревянные мерные рейки. Старый навес у тракта стал местом сбора караула.',
  1164: 'Сококихара — руины имперского сигнального форта. На цоколе одной башни держится стена с пустыми гнёздами балок, а надломленный причал оголяется при отливе.',
  1171: 'Сэкора хранит запасные вёсла в длинном сарае над линией прибоя. После шторма здесь собираются семьи лодочников.',
  1180: 'Над бухтой Мотатасато коптят рыбу и сушат заготовки для древков. К наружному причалу ведёт лестница с широкими каменными ступенями.',
  1191: 'Киками плетёт линь из двух сортов пеньки. Лодочники Фурунасато узнают его по синей нити вдоль всей скрутки.',
  1207: 'На Рисорадзиме пасут скот за низкими каменными стенами. При большой воде рыбаки переносят лодки на верхний выгон.',
  1245: 'Фурунасато — лоцманский порт и западная мерная башня. У цоколя висит открытая доска замеров. За сушильнями сетей действует Дом тихого огня.',
  1253: 'Юкорумура хранит в сухих дворах лес для мелкого судового ремонта. Весной брёвна идут к причалу по настилу, который разбирают после последнего спуска.',
  1296: 'В Ханатамуре чинят сети в длинных сараях без стен. Зарубки на дверных косяках отмечают уровни воды прошлых штормов.',
  1314: 'Сакиока кормит лоцманские экипажи и выставляет телеги для береговой стражи. Зимой у общей печи принимают жалобы на плату за ремонт упряжи.',
  1363: 'Ханокияма вытёсывает камень для башенных цоколей. Грубые заготовки спускают к Комигаве на полозьях, а мелкие идут на грузила.',
  1364: 'Комигава — порт судоремонта и часовых мастеров. На наклонном стапеле меняют кили, а за рядами мастерских у воды проверяют ход медных поплавков.',
  1368: 'Ронососато вырубает низкие каменные ступени. В мастерских различают камень для приливных рисок и слабый камень для стен огородов.',
  1400: 'В Сами пекари меняют сухари на свежую рыбу. Часовщики заказывают здесь чистую воду для долгих испытаний латуни.',
  1415: 'Ханамура держит лодки под открытыми навесами. Береговая стража берёт у рыбаков доски для ремонта настила сигнального поста.',
}

const positions = [
  [112, '', 'Лоцманские дома', 'Самоуправление внутренних гаваней'],
  [152, '', 'Имперская служба', 'Управление внешним рейдом'],
  [977, '', 'Островные мастера', 'Переходное управление гаваней'],
  [980, 'gen', 'Гэн Хаяси', 'Держатель часов'],
  [988, 'chiyo', 'Тиё Сэки', 'Держательница часов'],
  [997, 'shigeru', 'Сигэру Такэути', 'Держатель часов'],
  [1007, 'rena', 'Рэна Мори', 'Держательница часов'],
]

function entryWriter(world, records) {
  const existing = new Map(world.entries.map((entry) => [entry.id, entry]))
  return (key, kind, name, { from = null, to = null, links = {}, ...fields }) => {
    const id = `lore-${key}`
    const portrait = `portraits/${key}.webp`
    const image = existing.get(id)?.base.image || (existsSync(new URL(portrait, loreDir)) ? portrait : '')
    records.push({
      id, kind, from, to, history: [],
      base: {
        name, title: '', image, summary: '', body: '', tags: [], props: {}, ...fields,
        links: Object.fromEntries(Object.entries(links).map(([relation, target]) => [
          relation, target.startsWith('lore-') ? target : `lore-${target}`,
        ])),
      },
    })
  }
}

function applyMilitary(st) {
  const military = st.base.military
  if (!military) return
  const posts = [
    ['f1', 'I сотня «Башенная»', 1020, 'ryo'],
    ['f2', 'Караульный полк створов', 1020, 'emi'],
    ['f3', 'II сотня «Лоцманская»', 1245, 'aya'],
    ['f4', 'III сотня «Стапельная»', 1364, 'ren'],
  ]
  const assign = (rows, specs) => {
    for (const [id, name, base, person] of specs) {
      const row = rows?.find((x) => x.id === id)
      if (!row) continue
      const [, commander] = OZUKAWA_PEOPLE.find(([key]) => key === person)
      Object.assign(row, { name, base, cmd: { ...row.cmd, name: commander, trait: row.cmd?.trait ?? '', entryId: `lore-oz-${person}` } })
    }
  }
  assign(military.formations, posts)
  assign(military.navy?.fleets, [['n1', 'Береговая стража Варутамуры', 1020, 'nami']])
  assign(military.navy?.squadrons, [['s1', 'Дозор внешнего буя', 1020, 'nami']])
}

export function applyOzukawaDetail(world) {
  const st = world.states.find((s) => s.id === STATE_ID)
  if (!st) throw new Error(`${NAME}: страна ${STATE_ID} отсутствует`)
  const byId = new Map(world.provinces.filter((p) => p.owners?.at(-1)?.[1] === st.id).map((p) => [p.id, p]))
  const missing = Object.keys(settlements).filter((id) => !byId.get(Number(id))?.settlement)
  if (missing.length) throw new Error(`${NAME}: отсутствуют поселения ${missing.join(', ')}`)
  const yearLength = world.calendar.months.reduce((sum, month) => sum + month.days, 0)
  const Y = (year) => Math.round((year - 1) * yearLength)
  const records = []
  ozukawaLore({ E: entryWriter(world, records), Y })
  addOzukawaFamilyLinks(records)
  const entryIds = new Set(records.map((entry) => entry.id))
  world.entries = world.entries.filter((entry) => !entryIds.has(entry.id)).concat(records)

  Object.assign(st.base, {
    fullName: 'Берега Одзукавы',
    motto: 'Два сигнала, один проход',
    capitalId,
    ruler: 'Рэна Мори',
    rulerTitle: 'Держательница часов',
    rulerId: 'lore-oz-rena',
    government: 'Служба двух башен',
    ideology: 'Полномочия на внешний рейд по независимой сверке',
    religion: 'Дом Света и обряды береговых общин',
    religionId: 'lore-house-light',
    culture: 'Юты',
    languages: 'Ютский, имперский в торговых книгах',
    population: [...byId.values()].reduce((sum, p) => sum + (p.pop ?? 0), 0).toLocaleString('ru-RU'),
    army: 'Караульный полк створов. Три сотни охраняют Варутамуру, Фурунасато и Комигаву.',
    navy: 'Береговая стража Варутамуры. Три сторожевых судна держат внешний буй и спасательную вахту.',
    economy: 'Рыболовство, лак, мелкая механика и судоремонт. Внешняя пошлина поступает только в подтверждённые окна рейда. Расчётная монета — мон.',
    laws: RULES.join('\n\n'),
    diplomacy: 'Договор о проводке с Ятаганом (991). Цинь поставляет сигнальный порох. Заморские суда ожидают пропуска у внешнего буя.',
    description: 'В Варутамуре торговые тюки стоят за воротами бывшего имперского периметра. В Фурунасато рыбак может выйти в свою бухту даже при закрытом внешнем рейде. Общую пошлину и право проводки открывает запись двух башен на три прилива.',
    secret: 'Вырезка из Сококихары связывает мнимое спасение имперского груза с нынешними держателями складов. Их новый подряд разошлёт обеим башням одну готовую таблицу и позволит убрать независимый замер.',
    heraldry: { layout: 'bicolor-h', colors: ['#244457', '#e0cfac'], emblem: 'tower', emblemColor: '#a77541' },
  })
  const datedHistory = positions.map(([year, id, ruler, rulerTitle]) => ({
    id: `lore-oz-reign-${year}`,
    date: Y(year),
    patch: { ruler, rulerTitle, rulerId: id ? `lore-oz-${id}` : '', government: year < 980 ? rulerTitle : 'Служба двух башен' },
  }))
  st.history = (st.history ?? []).filter((row) => !row.id.startsWith('lore-oz-reign-')).concat(datedHistory)
  st.factions = [
    { id: 'lore-oz-side-towers', name: 'Две башни', leader: 'Рэна Мори', ideology: 'Независимые замеры', influence: 40, description: 'Хаяси и Мори ведут отдельные журналы и защищают право двух подтверждений.' },
    { id: 'lore-oz-side-perimeter', name: 'Складской периметр', leader: 'Нобутада Такэути', ideology: 'Предсказуемый рейд', influence: 34, description: 'Факторы хотят держать грузовые окна открытыми и продвигают общий резервный бак.' },
    { id: 'lore-oz-side-pilots', name: 'Лоцманские дома', leader: 'Ая Сэки', ideology: 'Безопасная проводка', influence: 26, description: 'Сэки и Каваи требуют сохранить Мокрый створ и открытые результаты замеров.' },
  ]
  for (const [id, description] of Object.entries(settlements)) byId.get(Number(id)).description = description
  applyMilitary(st)

  const places = [
    [capitalId, 'Варутамура', 'capital', 1020, 980, 0, 0, settlements[1020]],
    ['lore-oz-warehouse-ring', 'Складской периметр', 'landmark', 1020, 160, -9, -9, 'Двенадцать складов между каменной стеной и причалом. В стене остались сухие ворота с имперской отметкой уровня воды.'],
    ['lore-oz-east-tower', 'Восточная мерная башня', 'landmark', 1020, 977, 9, -9, 'Часы Варутамуры. Мерный бак стоит на нижнем ярусе, верхняя площадка отвечает за сигнальный огонь.'],
    ['lore-oz-west-tower', 'Западная мерная башня', 'landmark', 1245, 977, -7, -7, 'Действующие часы Фурунасато. Сменные доски с тремя рисками открыты со стороны причала.'],
    ['lore-oz-sokokihara', 'Форт Сококихары', 'ruins', 1164, 976.4, 0, 0, settlements[1164]],
    ['lore-oz-last-signal', 'Последний огонь (976)', 'battle', 1164, 976.4, 8, 9, 'Два из трёх судов погибли после раннего сигнала форта.'],
    ['lore-oz-stapel', 'Комигавский стапель', 'landmark', 1364, 1007, -7, -4, settlements[1364]],
  ]
  const placeIds = new Set(places.map(([id]) => id))
  const oldPlaces = new Map((world.places ?? []).filter((p) => placeIds.has(p.id)).map((p) => [p.id, p]))
  const newPlaces = places.map(([id, name, type, provinceId, from, dx, dy, description]) => {
    const p = byId.get(provinceId)
    const { x, y } = p.settlement
    const innerMapId = oldPlaces.get(id)?.innerMapId ?? (id === capitalId ? p.cityMapId : undefined)
    return {
      id, mapId: 'world', x: x + dx, y: y + dy,
      ...(innerMapId ? { innerMapId } : {}),
      from: Y(from), to: null, history: [],
      base: { name, type, stateId: st.id, description, population: id === capitalId ? String(p.pop ?? '') : '', ruler: '', image: '' },
    }
  })
  world.places = (world.places ?? []).filter((p) => !placeIds.has(p.id)).concat(newPlaces)
  const routes = [
    ['976', 'Марш на Складские ворота (976)', [[1011, 976.41], [1020, 976.44], [1043, 976.47]]],
    ['1004', 'Смена караулов Глухого рейда (1004)', [[1126, 1004.2], [1140, 1004.22], [1171, 1004.24], [1245, 1004.26]]],
  ]
  const newArmies = routes.map(([key, name, stops]) => {
    const waypoints = stops.map(([province, year]) => {
      const { x, y } = byId.get(province).settlement
      return { x, y, date: Y(year) }
    })
    return { id: `lore-army-oz-${key}`, name, mapId: 'world', stateId: st.id, color: '#667f89', waypoints }
  })
  const armyIds = new Set(newArmies.map((army) => army.id))
  world.armies = (world.armies ?? []).filter((army) => !armyIds.has(army.id)).concat(newArmies)
  world.version = Math.max(world.version ?? 1, 82)
  return { entries: records.length, settlements: Object.keys(settlements).length, places: places.length, routes: routes.length, organ: ORGAN_ID }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const world = JSON.parse(readFileSync(worldFile, 'utf8'))
  const result = applyOzukawaDetail(world)
  writeFileSync(worldFile, JSON.stringify(world))
  console.log(`${NAME}:`, result)
}
