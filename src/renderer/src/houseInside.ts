// @ts-nocheck
// Дом изнутри: этажи, жильцы и комнаты. Перенесено из генератора городов (house.js). Всё выводится из самого дома, поэтому ответ всегда один.
const rng = (seed) => { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0), h / 4294967296) }
const { max, min, abs, round, floor, hypot } = Math
const NAMES = {
  west: ['Альбрехт Грета Конрад Марта Отто Ильза Вернер Хельга Петер Анна Йохан Берта', 'Краус Мельник Фогт Штейн Бауэр Вебер Рот Линден'],
  north: ['Бьорн Сигрид Эйнар Астрид Торстен Фрейдис Ульф Ингрид Хальвар Руна', 'Снорр Гримсон Хавн Скальд Рок Ульвар'],
  east: ['Богдан Дарина Мирон Злата Остап Весна Лука Марьяна Савва Любава', 'Коваль Гончар Мельник Бондарь Ветров Лозняк'],
  south: ['Марко Лючия Энцо Бьянка Рафаэль Инес Паоло Кармела Диего Роза', 'Монти Коста Ферро Вега Лоренц Сальви'],
  desert: ['Карим Лейла Юсуф Самира Рашид Зейна Тарик Амина Фарид Надира', 'аль-Хасир ибн-Рафи аль-Басир бен-Дауд'],
  far: ['Лян Мэй Хиро Юки Цзинь Аяме Кэндзи Сора Вэй Лань', 'Ямада Чжоу Танака Линь Мори Хэ'],
  elf: ['Аэлир Нимуэ Таэлон Силмэ Лориан Эвейла Фаэнор Илиэль', 'из Тихой Листвы из Белых Ветвей из Лунной Рощи'],
  dark: ['Мортен Вельда Казимир Ирма Ноктар Селена Виктор Мирелла', 'Крейц Вороний Тенев Граф Зольт'],
  dwarf: ['Торин Хильда Балин Дагна Гимрод Бруна Дурган Фрея', 'Железнобород Камнелом Молотов Гранитный'],
  orc: ['Грош Урга Могак Зурга Краг Шарна Дурз Ильга', 'Клык Хребет Рваный Тяжёлый Бык']
}
// дело семьи → что стоит на первом этаже
const TRADES = [
  ['пекарь', 'Пекарня', ['oven', 'table', 'sacks', 'counter']], ['сапожник', 'Мастерская', ['bench', 'shelf', 'chest', 'table']], ['портной', 'Мастерская', ['table', 'shelf', 'chest', 'bench']],
  ['ткачиха', 'Ткацкая', ['loom', 'loom', 'chest', 'shelf']], ['бондарь', 'Мастерская', ['bench', 'barrels', 'barrels', 'table']], ['плотник', 'Мастерская', ['bench', 'bench', 'shelf', 'table']],
  ['гончар', 'Гончарня', ['oven', 'bench', 'shelf', 'shelf']], ['травница', 'Лавка трав', ['counter', 'shelf', 'shelf', 'table']], ['писарь', 'Контора', ['desk', 'shelf', 'desk', 'chest']],
  ['торговец тканями', 'Лавка', ['counter', 'shelf', 'shelf', 'chest']], ['мясник', 'Лавка', ['counter', 'bench', 'barrels', 'shelf']], ['свечник', 'Мастерская', ['bench', 'oven', 'shelf', 'counter']], ['хозяин харчевни', 'Харчевня', ['table', 'table', 'table', 'counter', 'barrels']]
]
const PLAIN = ['грузчик', 'каменщик', 'возчик', 'прачка', 'стражник', 'подёнщик', 'рыбак', 'водонос', 'фонарщик']
const ROOMS = {
  cathedral: [['Зал молитвы', ['altar', 'benches', 'benches', 'benches']], ['Ризница', ['chest', 'shelf']], ['Келья', ['bed', 'desk']], ['Колокольная', ['chest']], ['Книжная', ['shelf', 'shelf', 'desk']]],
  townhall: [['Зал совета', ['longtable', 'benches']], ['Казна', ['chest', 'chest', 'desk']], ['Архив', ['shelf', 'shelf', 'shelf']], ['Писарская', ['desk', 'desk', 'shelf']], ['Приёмная', ['benches', 'desk']], ['Кабинет головы', ['desk', 'shelf', 'chest']]],
  castle: [['Большой зал', ['longtable', 'longtable', 'hearth', 'benches']], ['Кухня', ['oven', 'table', 'barrels']], ['Оружейная', ['shelf', 'shelf', 'chest']], ['Караульная', ['bed', 'bed', 'table']], ['Покои хозяев', ['bed', 'chest', 'hearth', 'desk']], ['Кладовая', ['barrels', 'sacks', 'barrels']], ['Часовня', ['altar', 'benches']], ['Гостевая', ['bed', 'chest', 'table']]],
  bank: [['Меняльный зал', ['counter', 'counter', 'benches']], ['Хранилище', ['chest', 'chest', 'chest']], ['Счётная', ['desk', 'desk', 'shelf']], ['Кабинет', ['desk', 'hearth', 'shelf']]],
  academy: [['Зал лекций', ['desk', 'benches', 'benches', 'benches']], ['Книгохранилище', ['shelf', 'shelf', 'shelf', 'desk']], ['Опытная', ['table', 'oven', 'shelf']], ['Комната учеников', ['bed', 'bed', 'desk']], ['Кабинет наставника', ['desk', 'shelf', 'hearth']]],
  fort: [['Казарма', ['bed', 'bed', 'bed', 'bed', 'chest']], ['Оружейная', ['shelf', 'shelf', 'chest']], ['Столовая', ['longtable', 'hearth']], ['Комната сотника', ['bed', 'desk', 'chest']], ['Карцер', ['bench']]],
  inn: [['Общий зал', ['counter', 'table', 'table', 'table', 'hearth']], ['Кухня', ['oven', 'table', 'barrels']], ['Кладовая', ['barrels', 'barrels', 'sacks']], ['Комната для гостей', ['bed', 'chest']], ['Комната для гостей', ['bed', 'bed', 'table']]],
  smithy: [['Горн', ['oven', 'bench', 'barrels']], ['Лавка', ['counter', 'shelf']], ['Жилая', ['bed', 'table', 'hearth']]],
  farm: [['Горница', ['hearth', 'table', 'benches']], ['Спальня', ['bed', 'bed', 'chest']], ['Кладовая', ['sacks', 'barrels', 'shelf']], ['Сени', ['bench']]],
  barn: [['Ток', ['sacks']], ['Сеновал', ['hay', 'hay', 'hay']], ['Закром', ['sacks', 'sacks']]], granary: [['Закром', ['sacks', 'sacks', 'sacks']], ['Весовая', ['desk', 'sacks']]],
  cowshed: [['Стойла', ['stall', 'stall', 'stall', 'stall']], ['Доильная', ['barrels', 'bench']], ['Сенник', ['hay', 'hay']]], pigsty: [['Загон', ['stall', 'stall', 'stall']], ['Кормовая', ['sacks', 'barrels']]],
  mill: [['Помольная', ['millstone', 'sacks', 'sacks']]], watermill: [['Помольная', ['millstone', 'sacks', 'sacks']], ['Комната мельника', ['bed', 'table', 'hearth']]],
  sawmill: [['Пильный навес', ['bench', 'bench', 'bench']], ['Сушильня', ['shelf', 'shelf']]], tannery: [['Чаны', ['barrels', 'barrels', 'barrels', 'barrels']], ['Сушильня', ['shelf', 'shelf']], ['Контора', ['desk', 'chest']]],
  mine: [['Ствол', ['millstone', 'bench']], ['Сортировка', ['sacks', 'table']]], warehouse: [['Склад', ['barrels', 'sacks', 'barrels', 'chest', 'chest']], ['Склад', ['sacks', 'sacks', 'barrels']], ['Контора', ['desk', 'shelf']]],
  market: [['Ряды', ['counter', 'counter', 'counter', 'counter']], ['Весовая', ['desk', 'sacks']]], factory: [['Цех', ['bench', 'bench', 'loom', 'loom']], ['Склад', ['chest', 'sacks', 'barrels']], ['Контора', ['desk', 'shelf']]],
  palace: [['Тронный зал', ['altar', 'benches', 'benches']], ['Бальный зал', ['hearth', 'benches']], ['Покои', ['bed', 'chest', 'hearth', 'desk']], ['Кабинет', ['desk', 'shelf', 'shelf']], ['Кухня', ['oven', 'table', 'barrels']], ['Комната слуг', ['bed', 'bed', 'chest']], ['Гостиная', ['table', 'hearth', 'benches']]],
  darktower: [['Лаборатория', ['table', 'oven', 'shelf', 'shelf']], ['Книгохранилище', ['shelf', 'shelf', 'desk']], ['Спальня мага', ['bed', 'chest', 'desk']], ['Обзорная', ['desk']]],
  longhouse: [['Зал с очагом', ['longtable', 'hearth', 'benches', 'benches']], ['Спальные лавки', ['bed', 'bed', 'bed']], ['Кладовая', ['barrels', 'sacks']]]
}
ROOMS.whitecitadel = ROOMS.ring = ROOMS.burg = ROOMS.rampart = ROOMS.spire = ROOMS.castle; ROOMS.arena = [['Раздевальня', ['benches', 'chest']], ['Оружейная', ['shelf', 'chest']], ['Лечебная', ['bed', 'bed', 'table']]]
ROOMS.lighthouse = [['Комната смотрителя', ['bed', 'table', 'chest']], ['Склад масла', ['barrels', 'barrels']]]; ROOMS.belltower = [['Комната часовщика', ['bench', 'shelf', 'bed']], ['Механизм', ['millstone', 'bench']]]
ROOMS.worldtree = [['Дупло', ['benches', 'hearth', 'chest']], ['Мастерская певцов', ['table', 'shelf']], ['Кладовая семян', ['shelf', 'sacks']]]
ROOMS.skytower = ROOMS.starspire = ROOMS.pagoda = [['Зал', ['altar', 'benches', 'benches']], ['Книгохранилище', ['shelf', 'shelf', 'desk']], ['Покои', ['bed', 'chest', 'desk']], ['Караульная', ['table', 'chest']]]
ROOMS.greatdome = ROOMS.ziggurat = [['Большой зал', ['altar', 'benches', 'benches', 'benches']], ['Придел', ['altar', 'benches']], ['Сокровищница', ['chest', 'chest']], ['Комната хранителя', ['bed', 'desk']]]
ROOMS.kinghall = ROOMS.meadhall = [['Чертог', ['longtable', 'hearth', 'benches', 'benches']], ['Оружейная', ['shelf', 'chest']], ['Погреб', ['barrels', 'barrels', 'sacks']], ['Покои', ['bed', 'chest']]]
ROOMS.clockwork = [['Машинный зал', ['millstone', 'millstone', 'bench']], ['Мастерская', ['bench', 'shelf', 'table']], ['Комната мастера', ['bed', 'desk']]]
ROOMS.compasslight = ROOMS.claylantern = ROOMS.bellloggia = ROOMS.skytower; ROOMS.beaconabbey = ROOMS.brazierchurch = ROOMS.astraldome = ROOMS.greatdome; ROOMS.basaltkeep = ROOMS.castle; ROOMS.throneportico = ROOMS.shieldhall = ROOMS.timbercrown = ROOMS.kinghall
ROOMS.sevenarches = [['Караульная', ['table', 'benches', 'chest']], ['Комната писаря', ['desk', 'shelf']]]; ROOMS.vaultclock = [['Зал менял', ['desk', 'desk', 'benches']], ['Хранилище', ['chest', 'chest', 'chest']], ['Комната часовщика', ['bench', 'shelf', 'bed']]]
ROOMS.shipyard = [['Стапель', ['bench', 'bench', 'bench', 'barrels']], ['Парусная', ['loom', 'shelf']], ['Контора', ['desk', 'shelf']]]

export interface House { kind: string; name: string; L: number; W: number; floors: number; folk: { name: string; role: string }[]; trade: unknown; seed: string }
/** имена и порядки в доме — по главному народу города */
const PEOPLE = { nords: 'north', skugga: 'dark', vampires: 'dark', 'dark-elves': 'dark', 'high-elves': 'elf', 'wood-elves': 'elf', eluins: 'elf', sylva: 'elf', dwarves: 'dwarf', gnomes: 'dwarf', gordols: 'dwarf', orcs: 'orc', ogres: 'orc', goblins: 'orc', trolls: 'orc', goliaths: 'north', nargi: 'desert', dukulites: 'desert', tabaxi: 'desert', yarmoly: 'desert', gladry: 'south', roma: 'south' }
/** чем занято здание, видно по его имени на плане */
const KIND = [[/храм|собор|церк|часовн|святилищ|пламенник/i, 'cathedral'], [/хоф|чертог/i, 'meadhall'], [/ратуш|палат[аы]|комендатур|адмиралт/i, 'townhall'], [/замок|цитадел|твердын/i, 'castle'], [/дворец|палаццо/i, 'palace'], [/казарм|гарнизон|застав|пограничн/i, 'fort'], [/меняль|банк|казнач/i, 'bank'], [/академ|школа|книгохран/i, 'academy'], [/постоял|трактир|таверн|приют|караван/i, 'inn'], [/кузниц|горн/i, 'smithy'], [/хутор|ферм/i, 'farm'], [/амбар/i, 'barn'], [/коровник|конюшн/i, 'cowshed'], [/свинарник/i, 'pigsty'], [/ветрян|^мельниц/i, 'mill'], [/водяная/i, 'watermill'], [/лесопил/i, 'sawmill'], [/кожевн/i, 'tannery'], [/рудник|шахт/i, 'mine'], [/склад|пакгауз/i, 'warehouse'], [/крытый|рын|торг/i, 'market'], [/верф/i, 'shipyard'], [/маяк/i, 'lighthouse'], [/пивовар|винн|печи|бумажн|мануфактур/i, 'factory'], [/арен/i, 'arena']]
const NONE = /кладбищ|каменоломн|площад|колодец|вход|ворота|круг|гнездо/i
export const kindOf = (name: string): string | null => (NONE.test(name) ? null : KIND.find(([re]) => re.test(name))?.[1] ?? '')

export function houseOf(o: { id: string; index: number; ring: number[]; metre: number; race?: string; name?: string; orc?: boolean }): House {
  // стороны дома вдоль самой длинной стены
  const p = []; for (let i = 0; i + 1 < o.ring.length; i += 2) p.push([o.ring[i], o.ring[i + 1]])
  let best = 0, a = 0
  p.forEach((q, i) => { const n = p[(i + 1) % p.length], l = hypot(n[0] - q[0], n[1] - q[1]); if (l > best) { best = l; a = Math.atan2(n[1] - q[1], n[0] - q[0]) } })
  const span = (x, y) => { const v = p.map((q) => q[0] * x + q[1] * y); return (max(...v) - min(...v)) / o.metre }
  const s = [span(Math.cos(a), Math.sin(a)), span(-Math.sin(a), Math.cos(a))], L = max(4, min(70, max(...s))), W = max(3.5, min(60, min(...s)))
  const r = rng(`house${o.id}${o.index}`), pick = (x) => x[floor(r() * x.length)], who = PEOPLE[o.race] ?? 'west', kind = o.name ? kindOf(o.name) ?? '' : ''
  const [first, last] = NAMES[who], sur = pick(who === 'elf' ? last.split(/ (?=из )/) : last.split(' ')), name = () => pick(first.split(' '))
  const low = ['farm', 'barn', 'cowshed', 'pigsty', 'smithy', 'sawmill', 'warehouse', 'market', 'shipyard', 'meadhall'].includes(kind), floors = low || who === 'orc' ? 1 : kind ? 2 + (L * W > 500 ? 1 : 0) : L * W < 45 ? 1 : r() < 0.7 ? 2 : 3
  const n = kind || o.name ? 0 : max(1, min(9, round((L * W * floors) / 46 + r() * 2))), trade = n && L * W > 45 && r() < 0.5 ? pick(TRADES) : null, job = trade?.[0] ?? pick(PLAIN)
  const folk = Array.from({ length: n }, (_, k) => ({ name: name(), role: !k ? job : k === 1 ? 'в браке с хозяином дома' : k < 5 ? pick(['ребёнок', 'подросток', 'младенец', 'ребёнок']) : pick(['дед', 'бабка', 'подмастерье', 'жилец']) }))
  return { kind, name: o.name ?? `Дом семьи ${sur}`, L, W, floors, folk, trade, seed: `${o.id}${o.index}` }
}

/** Комнаты одного этажа: участок делится пополам, пока комнаты не станут удобными. */
export function roomsOf(h, level) {
  const r = rng(`rooms${h.seed}${level}`), pick = (a) => a[floor(r() * a.length)], w = max(3, h.L - 0.7), d = max(3, h.W - 0.7), set = ROOMS[h.kind]
  const want = set ? max(26, min(130, (w * d) / (set.length + 1))) : level ? 13 : 17, out = [], hall = set && !level
  const split = (x, y, a, b, deep) => {
    const area = a * b, stop = area < want * 1.75 || deep > 5 || max(a, b) < 4.6
    if (stop) return void out.push({ x, y, w: a, d: b })
    const t = hall && !deep ? 0.58 + r() * 0.08 : 0.42 + r() * 0.16
    if (a > b * 1.05 || (abs(a - b) < 1 && r() < 0.5)) { const k = a * t; if (min(k, a - k) < 2.1) return void out.push({ x, y, w: a, d: b }); split(x, y, k, b, deep + 1); split(x + k, y, a - k, b, deep + 1) } else { const k = b * t; if (min(k, b - k) < 2.1) return void out.push({ x, y, w: a, d: b }); split(x, y + (b - k), a, k, deep + 1); split(x, y, a, b - k, deep + 1) }
  }
  // у замка и дворца посередине двор: комнаты стоят вокруг него
  const yard = ['castle', 'ring', 'burg', 'rampart', 'spire', 'whitecitadel', 'palace'].includes(h.kind) && min(w, d) > 22 ? { x: w * 0.3, y: d * 0.3, w: w * 0.4, d: d * 0.4, name: 'Двор', yard: true, stuff: level ? [] : ['barrels', 'hay', 'bench'] } : null
  if (yard) { split(0, yard.y + yard.d, w, d - yard.y - yard.d, 0); split(0, 0, w, yard.y, 1); split(0, yard.y, yard.x, yard.d, 1); split(yard.x + yard.w, yard.y, w - yard.x - yard.w, yard.d, 1); out.push(yard) } else split(0, 0, w, d, 0)
  // вход — посередине фасада; фасад внизу листа
  const entry = out.filter((q) => !q.yard).reduce((a, b) => { const f = (q) => (abs(q.y + q.d - d) < 0.1 ? 0 : 100) + abs(q.x + q.w / 2 - w / 2); return f(b) < f(a) ? b : a })
  const rest = out.filter((q) => q !== entry && !q.yard).sort((a, b) => b.w * b.d - a.w * a.d)
  if (set) { const list = [...set]; if (!level) [entry.name, entry.stuff] = list[0]; else rest.unshift(entry); rest.forEach((q, k) => ([q.name, q.stuff] = level ? list[1 + ((k + level * 2) % max(1, list.length - 1))] ?? list[0] : list[1 + (k % max(1, list.length - 1))] ?? list[0])) } else if (!level) {
    ;[entry.name, entry.stuff] = h.trade ? h.trade.slice(1) : ['Горница', ['table', 'benches', 'hearth']]
    const list = [['Кухня', ['oven', 'table', 'shelf']], ['Кладовая', ['barrels', 'sacks']], h.floors > 1 ? ['Комната подмастерья', ['bed', 'chest']] : ['Спальня', ['bed', 'bed', 'chest']], ['Чулан', ['shelf', 'chest']]]
    if (h.floors < 2) list.splice(1, 0, list.splice(2, 1)[0])
    rest.forEach((q, k) => ([q.name, q.stuff] = list[k % list.length]))
  } else {
    const list = level === 1 ? [['Хозяйская спальня', ['bed', 'chest', 'desk']], ['Детская', ['bed', 'bed', 'chest']], ['Гостиная', ['table', 'hearth', 'shelf']], ['Гардеробная', ['chest', 'shelf']]] : [['Комната жильца', ['bed', 'table']], ['Кладовая', ['sacks', 'chest', 'shelf']], ['Комната жильца', ['bed', 'chest']], ['Сушильня', ['shelf', 'shelf']]]
    rest.unshift(entry); rest.forEach((q, k) => ([q.name, q.stuff] = list[k % list.length]))
  }
  // двери: от входа к каждой комнате есть путь, но лишних проёмов нет
  const doors = [], seen = new Set([entry]), queue = [entry]
  while (queue.length) {
    const a = queue.shift()
    for (const b of out) {
      if (seen.has(b)) continue
      const x0 = max(a.x, b.x), x1 = min(a.x + a.w, b.x + b.w), y0 = max(a.y, b.y), y1 = min(a.y + a.d, b.y + b.d)
      if (abs(x1 - x0) < 0.05 && y1 - y0 > 1.2) doors.push({ x: x0, y: (y0 + y1) / 2, v: 1 }); else if (abs(y1 - y0) < 0.05 && x1 - x0 > 1.2) doors.push({ x: (x0 + x1) / 2, y: y0, v: 0 }); else continue
      seen.add(b); queue.push(b)
    }
  }
  const windows = []
  for (const q of out) {
    const put = (n, f) => { const k = max(1, floor(n / 2.6)); for (let i = 0; i < k; i++) windows.push(f(((i + 0.5) * n) / k)) }
    if (q.y < 0.05) put(q.w, (t) => ({ x: q.x + t, y: 0, v: 0 })); if (abs(q.y + q.d - d) < 0.05) put(q.w, (t) => ({ x: q.x + t, y: d, v: 0 })); if (q.x < 0.05) put(q.d, (t) => ({ x: 0, y: q.y + t, v: 1 })); if (abs(q.x + q.w - w) < 0.05) put(q.d, (t) => ({ x: w, y: q.y + t, v: 1 }))
  }
  const stairs = h.floors > 1 ? { x: 0.15, y: 0.15, w: min(2.6, w * 0.4), d: 1 } : null, front = level ? null : { x: entry.x + entry.w / 2, y: d }
  return { w, d, rooms: out, doors, windows: windows.filter((q) => !front || hypot(q.x - front.x, q.y - front.y) > 1.1), stairs, front }
}
const SIZE = { bed: [1.1, 2], table: [1.5, 0.9], longtable: [4, 1.1], bench: [1.8, 0.6], benches: [2.2, 0.45], counter: [2.2, 0.6], shelf: [1.6, 0.45], chest: [0.9, 0.55], barrels: [1.3, 0.7], sacks: [1.2, 0.8], oven: [1.4, 1.1], hearth: [1.4, 0.6], loom: [1.5, 1.2], desk: [1.3, 0.7], altar: [1.8, 0.8], stall: [1.5, 2], hay: [1.8, 1.4], millstone: [1.7, 1.7] }
function furnish(p, seed) {
  const r = rng('stuff' + seed), out = [], mid = new Set(['table', 'longtable', 'millstone'])
  for (const q of p.rooms) {
    const mine = p.stairs && q.x < 1 && q.y < 1 ? [{ x: p.stairs.x, y: p.stairs.y, w: p.stairs.w, d: p.stairs.d + 0.5 }] : [], clear = p.doors.concat(p.front ? [{ ...p.front, v: 0 }] : [])
    const base = q.stuff ?? [], more = min(4, floor((q.w * q.d) / 34)), stuff = base.concat(...Array.from({ length: q.yard ? 0 : more }, () => base.filter((k) => !['oven', 'hearth', 'altar', 'counter', 'millstone'].includes(k))))
    for (const kind of stuff) {
      let [a, b] = SIZE[kind]; const G = kind === 'table' || kind === 'longtable' ? 0.5 : 0.18
      const spots = mid.has(kind) ? [[q.x + (q.w - a) / 2, q.y + (q.d - b) / 2, 0]] : []
      for (let i = 0; i < 26; i++) { const t = r(), s = floor(r() * 4), turn = s % 2, u = turn ? b : a, v = turn ? a : b; spots.push(s === 0 ? [q.x + G + t * (q.w - u - 2 * G), q.y + G, 0] : s === 1 ? [q.x + q.w - u - G, q.y + G + t * (q.d - v - 2 * G), 1] : s === 2 ? [q.x + G + t * (q.w - u - 2 * G), q.y + q.d - v - G, 0] : [q.x + G, q.y + G + t * (q.d - v - 2 * G), 1]) }
      for (const [x, y, turn] of spots) {
        const u = turn ? b : a, v = turn ? a : b, f = { kind, x, y, w: u, d: v, turn }
        if (u > q.w - 0.3 || v > q.d - 0.3 || x < q.x + 0.1 || y < q.y + 0.1 || x + u > q.x + q.w - 0.1 || y + v > q.y + q.d - 0.1) continue
        if (mine.some((m) => x < m.x + m.w + 0.2 && x + u > m.x - 0.2 && y < m.y + m.d + 0.2 && y + v > m.y - 0.2) || clear.some((c) => c.x > x - 0.6 && c.x < x + u + 0.6 && c.y > y - 0.6 && c.y < y + v + 0.6)) continue
        mine.push(f); out.push(f); break
      }
    }
  }
  return out
}
const draw = (f) => {
  const { x, y, w, d, kind } = f, R = (a, b, c, e, fill, rx = 0.06) => `<rect x="${(x + a).toFixed(2)}" y="${(y + b).toFixed(2)}" width="${c.toFixed(2)}" height="${e.toFixed(2)}" rx="${rx}" fill="${fill}" stroke="#3b2814" stroke-width="0.05"/>`, C = (a, b, r, fill) => `<circle cx="${(x + a).toFixed(2)}" cy="${(y + b).toFixed(2)}" r="${r}" fill="${fill}" stroke="#3b2814" stroke-width="0.05"/>`
  if (kind === 'bed') return R(0, 0, w, d, '#8a5a34') + (f.turn ? R(0.62, 0.08, w - 0.7, d - 0.16, '#a8443a') + R(0.1, 0.16, 0.42, d - 0.32, '#f3ead6') : R(0.08, 0.62, w - 0.16, d - 0.7, '#a8443a') + R(0.16, 0.1, w - 0.32, 0.42, '#f3ead6'))
  if (kind === 'barrels') return C(w * 0.27, d * 0.5, 0.31, '#9a6a3a') + C(w * 0.27, d * 0.5, 0.18, '#7a5028') + C(w * 0.74, d * 0.5, 0.31, '#9a6a3a') + C(w * 0.74, d * 0.5, 0.18, '#7a5028')
  if (kind === 'sacks') return C(w * 0.27, d * 0.35, 0.28, '#d3bd8c') + C(w * 0.7, d * 0.4, 0.3, '#c8b07c') + C(w * 0.45, d * 0.75, 0.27, '#dcc89a')
  if (kind === 'oven') return R(0, 0, w, d, '#8d8579') + C(w / 2, d / 2, 0.36, '#2a1d12') + C(w / 2, d / 2, 0.2, '#e07a34')
  if (kind === 'hearth') return R(0, 0, w, d, '#8d8579') + R(w * 0.2, d * 0.2, w * 0.6, d * 0.6, '#e07a34')
  if (kind === 'table' || kind === 'longtable') { let s = ''; const n = floor((max(w, d) - 0.3) / 0.75); for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * max(w, d); s += w >= d ? C(t, -0.2, 0.16, '#7a5028') + C(t, d + 0.2, 0.16, '#7a5028') : C(-0.2, t, 0.16, '#7a5028') + C(w + 0.2, t, 0.16, '#7a5028') } return s + R(0, 0, w, d, '#b0803f') }
  if (kind === 'shelf') return R(0, 0, w, d, '#7a5028') + (w >= d ? [0.2, 0.4, 0.6, 0.8].map((t) => `<path d="M${x + w * t} ${y}v${d}" stroke="#d8b872" stroke-width="0.05"/>`).join('') : [0.2, 0.4, 0.6, 0.8].map((t) => `<path d="M${x} ${y + d * t}h${w}" stroke="#d8b872" stroke-width="0.05"/>`).join(''))
  if (kind === 'altar') return R(0, 0, w, d, '#e9e0c8') + C(w / 2, d / 2, 0.22, '#d8b04a')
  if (kind === 'stall') return `<path d="M${x} ${y}h${w}M${x} ${y}v${d}M${x + w} ${y}v${d}" stroke="#7a5028" stroke-width="0.12" fill="none"/>` + `<ellipse cx="${x + w / 2}" cy="${y + d / 2}" rx="${min(w, d) * 0.28}" ry="${min(w, d) * 0.42}" fill="#b89a74" stroke="#3b2814" stroke-width="0.05"/>`
  if (kind === 'hay') return R(0, 0, w, d, '#d8b85a', 0.5)
  if (kind === 'millstone') return C(w / 2, d / 2, w / 2, '#a9a297') + C(w / 2, d / 2, 0.2, '#3b2814')
  if (kind === 'loom') return R(0, 0, w, d, '#b0803f') + R(w * 0.15, d * 0.15, w * 0.7, d * 0.7, '#5a7a94')
  if (kind === 'chest') return R(0, 0, w, d, '#8a5a34') + R(w * 0.4, d * 0.35, w * 0.2, d * 0.3, '#d8b04a')
  if (kind === 'desk') return R(0, 0, w, d, '#9a6a3a') + R(w * 0.3, d * 0.2, w * 0.35, d * 0.5, '#f3ead6')
  return R(0, 0, w, d, '#a87a44')
}
/** Готовый рисунок этажа; фасад и вход внизу. */
export function floorPlan(h, level) {
  const p = roomsOf(h, level), M = 1.5, W = p.w + M * 2, H = p.d + M * 2, n = (v) => v.toFixed(2)
  const planks = []; for (let y = 0.4; y < p.d; y += 0.4) planks.push(`M0 ${n(y)}H${n(p.w)}`)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-M} ${-M} ${n(W)} ${n(H)}" font-family="Georgia, serif"><rect x="${-M}" y="${-M}" width="${n(W)}" height="${n(H)}" fill="#e9dcb8"/><rect width="${n(p.w)}" height="${n(p.d)}" fill="${h.kind === 'cathedral' || h.kind === 'castle' ? '#d5cfc0' : '#d9bd8a'}"/><path d="${planks.join('')}" stroke="#8a6a3a" stroke-opacity="0.28" stroke-width="0.03"/>
${p.rooms.filter((q) => q.yard).map((q) => `<rect x="${n(q.x)}" y="${n(q.y)}" width="${n(q.w)}" height="${n(q.d)}" fill="#a9b07a"/>`).join('')}
${furnish(p, h.seed + level).map(draw).join('')}
${p.stairs ? `<rect x="${p.stairs.x}" y="${p.stairs.y}" width="${n(p.stairs.w)}" height="${p.stairs.d}" fill="#c9a56a" stroke="#3b2814" stroke-width="0.06"/>${Array.from({ length: 8 }, (_, i) => `<path d="M${n(p.stairs.x + (p.stairs.w * (i + 1)) / 9)} ${p.stairs.y}v${p.stairs.d}" stroke="#3b2814" stroke-width="0.05"/>`).join('')}` : ''}
<path d="${p.rooms.map((q) => `M${n(q.x)} ${n(q.y)}h${n(q.w)}v${n(q.d)}h${n(-q.w)}Z`).join('')}" fill="none" stroke="#3b2814" stroke-width="0.16"/><rect x="-0.17" y="-0.17" width="${n(p.w + 0.34)}" height="${n(p.d + 0.34)}" fill="none" stroke="#2a1d12" stroke-width="0.38"/>
${p.doors.map((q) => (q.v ? `<rect x="${n(q.x - 0.13)}" y="${n(q.y - 0.45)}" width="0.26" height="0.9" fill="#d9bd8a"/><path d="M${n(q.x)} ${n(q.y - 0.45)}h0.85" stroke="#7a4a24" stroke-width="0.09"/>` : `<rect x="${n(q.x - 0.45)}" y="${n(q.y - 0.13)}" width="0.9" height="0.26" fill="#d9bd8a"/><path d="M${n(q.x - 0.45)} ${n(q.y)}v-0.85" stroke="#7a4a24" stroke-width="0.09"/>`)).join('')}
${p.windows.map((q) => (q.v ? `<rect x="${n(q.x + (q.x ? 0.02 : -0.32))}" y="${n(q.y - 0.5)}" width="0.3" height="1" fill="#a9d3df" stroke="#2a1d12" stroke-width="0.05"/>` : `<rect x="${n(q.x - 0.5)}" y="${n(q.y + (q.y ? 0.02 : -0.32))}" width="1" height="0.3" fill="#a9d3df" stroke="#2a1d12" stroke-width="0.05"/>`)).join('')}
${p.front ? `<rect x="${n(p.front.x - 0.6)}" y="${n(p.front.y - 0.05)}" width="1.2" height="0.5" fill="#d9bd8a"/><path d="M${n(p.front.x - 0.6)} ${n(p.front.y + 0.2)}v-1.1" stroke="#7a4a24" stroke-width="0.12"/><path d="M${n(p.front.x)} ${n(p.front.y + 1.25)}l-0.3 0.3h0.6zM${n(p.front.x)} ${n(p.front.y + 1.25)}l-0.35 0.1h0.7z" fill="#a8323a" transform="rotate(0)"/>` : ''}
${p.rooms.map((q) => { const s = min(0.62, (q.w - 0.4) / (q.name.length * 0.55)); return `<text x="${n(q.x + q.w / 2)}" y="${n(q.y + q.d / 2 + s * 0.35)}" font-size="${n(s)}" text-anchor="middle" fill="#2a1d12" stroke="#f0e3bf" stroke-width="${n(s / 4.5)}" paint-order="stroke" stroke-linejoin="round">${q.name}</text>` }).join('')}</svg>`
}
