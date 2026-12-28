import type { Entry, Place, Province, WorldData } from '../types'
import { existsAt, resolve } from '../temporal'

export const kinds = {
  field: 'Полевой бой', siege: 'Осада', ford: 'Переправа', ambush: 'Засада', sea: 'На море',
  snow: 'Метель', city: 'В городе', execution: 'Казнь', strike: 'Стачка', gathering: 'Событие', duel: 'Поединок'
}
export type Kind = keyof typeof kinds
type Source = { place?: Place; events: Entry[]; date: number; title: string }

const stages: Record<Kind, string[]> = {
  field: ['Построение', 'Сближение рядов', 'Схватка', 'После боя'],
  siege: ['Перед стенами', 'Подход к стене', 'Приступ', 'У пролома'],
  ford: ['На двух берегах', 'Вход в воду', 'Схватка на переправе', 'На дальнем берегу'],
  ambush: ['На марше', 'Скрытые позиции', 'Удар по колонне', 'Отход'],
  sea: ['На горизонте', 'Сближение кораблей', 'Бой на воде', 'После боя'],
  snow: ['Строй в метели', 'Сближение в снегу', 'Схватка', 'После боя'],
  city: ['Перед столкновением', 'На улицах', 'Бегство', 'После столкновения'],
  execution: ['Сбор на площади', 'Оцепление', 'Казнь', 'Площадь пустеет'],
  strike: ['Сбор', 'Работа остановлена', 'Стачка', 'Участники расходятся'],
  gathering: ['В начале', 'Сбор', 'Ход событий', 'В конце'],
  duel: ['Перед поединком', 'Сближение', 'Поединок', 'После поединка']
}

// Разные названия в рассказах соседей и на карте. Общая война не заменяет отдельные бои.
const aliases: Record<string, string> = {
  'lore-kg-ev-977-3': 'lore-kg-estate', 'lore-kf-ev-977-4': 'lore-kf-flood-977',
  'lore-kc-ev-977-5': 'lore-kc-church', 'lore-kr-ev-988-6': 'lore-gf-visheim',
  'lore-gf-ev-988-6': 'lore-gf-visheim', 'lore-gf-ev-994-3': 'lore-gf-pass',
  'lore-zk-ev-998': 'lore-zk-fire-998', 'lore-ln-ev-998': 'lore-ln-circle-998',
  'lore-zo-ev-999': 'lore-zo-ostyar-999', 'lore-gt-ev-1002': 'lore-gt-revolt-1002',
  'lore-nr-ev-1003': 'lore-nr-seals-1003', 'lore-az-ev-1003': 'lore-az-storm',
  'lore-df-ev-1003': 'lore-df-night', 'lore-ug-ev-1004': 'lore-ug-ransom',
  'lore-obl-ev-1004-2': 'lore-obl-word', 'lore-jk-ev-1004-5': 'lore-jk-battle-zakhjaran-1004',
  'lore-bt-ev-1008-4': 'lore-bt-gris', 'lore-rh-ev-1008-4': 'lore-bt-gris',
  'lore-dr-ev-1010': 'lore-dr-raid', 'lore-ch-bouvezeon-ev-burn': 'lore-ch-burn-2486',
  'lore-ex-ev-raid-996': 'lore-ch-raid996', 'lore-ex-ev-raid-1010': 'lore-ch-raid1010',
  'lore-ex-ev-raid-993': 'lore-no-blizzard', 'lore-el-ev-467-3': 'lore-cr-whitesails',
  'lore-yo-ev-1002': 'lore-yo-pass', 'lore-jk-ev-149-4': 'lore-battle-nalla-cathedral',
  'lore-zs-ev-998': 'lore-zs-battle-998', 'lore-zy-ev-1008-9': 'lore-zy-convoy',
  'lore-tm-ev-977-7': 'lore-tm-brukburn', 'lore-rd-ev-962-3': 'lore-rd-962',
  'lore-pi-ev-1002-5': 'lore-cr-tilhaven', 'lore-lg-ev-896-7': 'lore-lg-battle-pier-896',
  'lore-sv-ev-1001-4': 'lore-sv-raid', 'lore-or-ev-1001': 'lore-sv-raid',
  'lore-al-ev-1003': 'lore-al-granary', 'lore-yt-ev-1009-2': 'lore-yt-battle-elminwald-1009'
}

// Короткие подписи к манёврам из открытых описаний. Номера потерь остаются в хронике.
const accounts: Record<string,string[]> = {
  'lore-battle-magpie-ford': ['Граф встречает войско у брода','Ферн ведёт пехоту в воду','Тейбер переводит резерв выше по течению','Удар в тыл Ливенхольма'],
  'lore-battle-wolf-gorge': ['Авангард на марше','Вход в Волчье ущелье','Горцы сбрасывают камни','Отход уцелевших'],
  'lore-battle-talfields': ['Три армии на Тальских полях','Атака союзников','Пехота Тейбера отступает','Удар тяжёлой конницы в центр'],
  'lore-battle-roivenburg': ['Ворота закрыты','Тейбер перекрывает дороги','Огонь с четырёх сторон','К утру остаются стены и пепел'],
  'lore-battle-castersfeld': ['Кастерфельд в осаде','Княгиня ждёт сорок дней','Адельгунда открывает ворота','Тейбер входит в город'],
  'lore-battle-ag-dalgard': ['Отказ от клятвы','Цвингер окружает крепость','Сто сорок два дня блокады','Ульрих выходит с ключами'],
  'lore-battle-crown-bridge': ['Легион идёт за депутатами','Гвардия встречает легион','Бой на Мосту Короны','Столица разделена надвое'],
  'lore-battle-rp-kirchdorf': ['Перед стенами','Ополчение подвозит телеги с сеном','Защитники поджигают сено','Гарнизон сдаётся'],
  'lore-ch-battle-corina': ['Последние мастерские коммуны','Орден у стен Корины','Клинок Света у Ткацких ворот','На девятый день Корина падает'],
  'lore-cr-tilhaven': ['Двенадцать кораблей конвоя','Тридцать пиратских кораблей','Эскадра отбивает нападение','Пираты отступают'],
  'lore-no-blizzard': ['Ледяной поход Ставки','Ледунг Ульфа встречает поход','Схватка в метели','Ульф побеждает и получает рану'],
  'lore-rp-strike-5': ['После мостовых выборов','Докеры бросают работу','Гавань стоит сорок дней','Губернатор Шлисс снят'],
  'lore-rp-strike-7': ['Ткачи Тиррита','Марта Линд останавливает мануфактуры','Забастовка ткачей','Закон о десятичасовом дне']
}
const regions: Record<string,string> = {
  'lore-north-massacre':'Крепость Ул-гхайм', 'lore-southern-war':'Юг Лоры', 'lore-civil-war':'Империя'
}

const clean = (s = '') => s.replace(/\*+/g, '').replace(/(\d)[—–](\d)/g,'$1 по $2').replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').trim()
const key = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/\s*\(?\d{3,4}\s*г?\.?\)?$/, '').trim()
function sources(world: WorldData) {
  const rows: Source[] = world.places.filter(p => p.mapId === 'world' && p.from != null &&
    ['battle', 'gallows', 'strike'].includes(p.base.type)).map(place => ({
    place, title: place.base.name, date: place.from!, events: []
  }))
  for (const e of world.entries) {
    if (e.kind !== 'event' || e.from == null) continue
    const { name, summary, body, props } = e.base
    const date = Math.round(e.from)
    const match = rows.find(r => r.place && (r.place.id === e.id || r.place.id === aliases[e.id])) ??
      rows.find(r => Math.abs(r.date - date) <= (r.place ? 250 : 20) && key(r.title) === key(name))
    if (match) match.events.push(e)
    else if (/^(война|битва|осада|штурм|мятеж|резня|казнь|забастовка|поединок|набег|восстание|бунт)/i.test(props?.type ?? '') ||
      /(?:^|\s)(битв|бойн|бой |резн[яи]|осад|штурм|мятеж|стачк|забастовк|засад)/i.test(name) ||
      /(?:^|\s)(битв[ауеы]|бойн[яюие]|резн[яиюе]|осад[ауые]|штурм|мятеж)/i.test(summary + ' ' + body))
      rows.push({ title: name, date, events: [e] })
  }
  return rows.sort((a,b) => a.date - b.date)
}

function classify(source: Source, text: string): Kind {
  const p = source.place?.base
  const head = source.title + ' ' + (p?.description.match(/^\*\*([^*]+)\*\*/)?.[1] ?? '') + ' ' + (source.events[0]?.base.props?.type ?? '')
  if (/книга резни|альтинг|голодный год|сорванный поход|слово остиария|двойной ров/i.test(source.title)) return 'gathering'
  if (/тирритское восстание|грисинталя/i.test(source.title) && /вырез|убит|восстание/i.test(text)) return 'city'
  if (p?.type === 'gallows' || /казн[ьи]/i.test(head)) return 'execution'
  if (p?.type === 'strike' || /стачк|забастов/i.test(head)) return 'strike'
  if (/поединок/i.test(head)) return 'duel'
  if (/бойн|резня|сожж|сожг|давка|площад|бунт|камер|магнолий|усадьб|пожар ютэсии|сгоревшая церковь|розаградский пожар|снова горит/i.test(head) && !/конво|барок/i.test(head)) return 'city'
  if (/осад|штурм|приступа|осажда/i.test(head) || /три приступа|штурмуя|осад[ауые] /i.test(text)) return 'siege'
  if (/метел|метель|вьюг|пург/i.test(text)) return 'snow'
  if (/брод[ауе]?(\s|[.,]|$)|переправ|воду по пояс/i.test(head + ' ' + text.slice(0,200))) return 'ford'
  if (/парус|рифовый|морские псы|драккар|корабл|эскадр[аыуе]|лодк|барок|конво|шторм|судов|морск[ао].{0,6}бой/i.test(text)) return 'sea'
  if (/ущель|чаще|засад|из леса|в лесу|внезапн/i.test(head) || /из засады|в чаще|с обоих склонов/i.test(text)) return 'ambush'
  if (/сожг|сжига|вырез|городск.{1,5}восстан|мятеж|бойня|резня/i.test(text)) return 'city'
  if (/экзамен|лихорадка|обвал|пустые хутора|зимний переход|слово остиария|лук ольхи|двойной ров|книга резни|без боя|запрет торговли/i.test(source.title) ||
    /^(Политика|Выборы|Основание|Закон|Договор|Открытие|Кризис|Власть)$/.test(source.events[0]?.base.props?.type ?? '') && !p) return 'gathering'
  return 'field'
}

function nearest(place: Place, provinces: Province[]) {
  let best: Province | undefined
  let distance = Infinity
  for (const p of provinces) {
    const d = Math.min((p.x-place.x)**2 + (p.y-place.y)**2,
      p.settlement ? (p.settlement.x-place.x)**2 + (p.settlement.y-place.y)**2 : Infinity)
    if (d < distance) { best = p; distance = d }
  }
  return best
}

function build(world: WorldData, row: Source, cities:Map<string,Province>, plans:Map<string,string|undefined>) {
  const { place, events, date } = row
  const id = place?.id ?? events[0].id
  const event = events[0]?.base
  const desc = place?.base.description || ''
  const narrative = desc.replace(/^\*\*[^*]+\*\*\s*/, '')
  const text = [row.title, narrative, ...events.flatMap(e=>[e.base.summary,e.base.body])].join(' ')
  const kind = classify(row, text)
  const props = event?.props
  const pair = props?.participants || narrative.split('\n')[0].match(/^([^.:]{2,100} (?:—|против) [^.:]{2,100})/)?.[1] ||
    place?.base.ruler?.split(' / ').join(' — ') || ''
  const labels = pair.split(/ (?:—|против|vs) /)
  const provinces = world.provinces ?? []
  const last = row.title.split(' ').at(-1)!
  const named = cities.get(last) ?? cities.get(last.replace(/[ае]$/,'')) ??
    cities.get(last.replace(/[ыие]$/,'а')) ?? cities.get(last.replace(/ии$/,'ия')) ??
    (kind === 'city' || kind === 'strike' ? text.split(/\s+/).map(w=>cities.get(w)).find(Boolean) : undefined)
  const province = named ?? (place ? nearest(place, provinces) : undefined)
  const city = place?.innerMapId ?? province?.cityMapId
  const location = regions[id] || province?.name || props?.location || event?.tags?.join(', ') || row.title
  const side = (i: number) => {
    const name = clean(labels[i])
    const state = world.states.find(s => {
      if (!name || !existsAt(s,date)) return false
      let n = s.base.name, last = -Infinity
      for (const c of s.history) if (c.date <= date && c.date >= last && c.patch.name) {
        n = c.patch.name
        last = c.date
      }
      return n === name || n.endsWith(' ' + name) || name.startsWith(n + ',')
    }) ?? (!i && !name ? world.states.find(s => s.id === place?.base.stateId && existsAt(s,date)) : undefined)
    const f = state && resolve(state,date)
    const troop = f?.military?.templates?.find(t => t.arm === 'line')
    return { name, heraldry: f?.heraldry && f.flag ? { ...f.heraldry, image: f.flag } : f?.heraldry, flag: f?.flag, color: f?.heraldry?.colors[0] || f?.color || (i ? '#b34331' : '#226489'),
      shield: troop?.parts.shield, weapon: troop?.parts.weapon }
  }
  const outcome = clean(props?.outcome || desc.match(/\*\*Итог:\*\*\s*([^*\n]+)/)?.[1])
  const losses = clean(props?.losses || desc.match(/\*\*Потери:\*\*\s*([^\n]+)/)?.[1])
  const peaceful = /без штурма|до мира|не.*взять штурмом|без боя|голодная осада|осаду сняли|город сдан|ни одного выстрела/i.test(text)
  const stagesForBattle = [...stages[kind]]
  if (kind === 'siege' && peaceful) stagesForBattle.splice(2,2,'Блокада', 'Конец осады')
  if (id === 'lore-no-blizzard') labels.splice(0,2,'Ледунг Ульфа','Ледяной поход Ставки')
  if (id === 'lore-cr-tilhaven') labels.splice(0,2,'Конвойная эскадра','Пираты Святого архипелага')
  if (id === 'lore-rp-strike-5') labels.splice(0,2,'Докеры','')
  if (id === 'lore-battle-crown-bridge') labels.splice(0,2,'Императорский легион','Гвардия совета')
  // фраза из хроники вместо имени стороны: на площади просто стража и горожане
  if (labels.some(l => (l ?? '').length > 70 || /казнил|погиб|убил|\d{3}/.test(l ?? '')))
    labels.splice(0,2, ...(kind === 'execution' ? ['Стража','Горожане'] : kind === 'strike' ? ['Стража','Работники'] : ['','']))
  if (accounts[id]) stagesForBattle.splice(0,4,...accounts[id])
  const terrain = /песк|пустын|бархан/i.test(row.title) ? 6 : /лесу|чаще|рощу/i.test(row.title) ? 2 :
    /ущель|перевал/i.test(row.title) ? 4 : /полях|поле/i.test(row.title) ? 1 : province?.terrain || 1
  const notes = [desc,...events.flatMap(e=>[e.base.summary,e.base.body])].map(clean)
  const story = notes.filter((s,i)=>s && !notes.slice(0,i).some(other=>other.includes(s))).join('\n\n')
  return {
    id, date, title: clean(row.title), kind, location: clean(location), placeId: place?.id, eventIds: events.map(e => e.id),
    city, plan: city ? plans.get(city) : undefined, terrain,
    ships: id==='lore-cr-tilhaven' ? [12,30] : undefined,
    coast: !!province?.coastal, river: Object.values(province?.links ?? {}).some(l => l.startsWith('r')),
    snow: kind === 'snow' || terrain === 5 || /снег|зимой|в зиму|зимний|ледяном/i.test(text),
    night: /ноч[ьн]|ночью/i.test(row.title + ' ' + narrative.slice(0,120)) || id==='lore-battle-roivenburg', fog: /туман/i.test(text),
    ladders: !peaceful && !/без лестниц|изнутри/i.test(text),
    fire: /пожар|сожж|сожг|жг[луё]|горел|подож|сжига|костр|пламя|горящ|сгоревш|горит/i.test(text),
    peaceful, outcome, losses, story, sides: [side(0),side(1)], stages: stagesForBattle,
    retreat: /поражение|победа .{1,40}над Дагерфордом/i.test(outcome) || kind === 'ambush' ? 0 : 1
  }
}

export type Battle = ReturnType<typeof build>
export function catalog(world: WorldData) {
  const cities = new Map((world.provinces ?? []).filter(p=>p.name.length>4 && p.cityMapId).map(p=>[p.name,p]))
  const plans = new Map(world.maps.map(m=>[m.id,m.plan]))
  return sources(world).map(row => build(world,row,cities,plans))
}
