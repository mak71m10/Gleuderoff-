// Мир v119: девять великих кланов Земель Севера становятся фракциями внутри страны (world.domains).
// Земля берётся из описаний провинций («великий клан …»), войско — из дружин, что уже стоят в мире.
// Доходы с ледунга и мехов, дары конунгу и казна страны поделены между кланами: в сумме выходит ровно то, что в книгах Севера.
//   node scripts/add-domains-north.mjs
import { readFileSync, writeFileSync } from 'node:fs'
const F = 'resources/default-world/world.json', w = JSON.parse(readFileSync(F, 'utf8')), S = '05734278-d', st = w.states.find((s) => s.id === S)
const can = ['Судит своих людей по обычаю', 'Собирает подати со своих херадов и тратит свою казну', 'Держит дружину и водит её сам', 'Строит, торгует и нанимает на своей земле', 'Может вызвать конунга в круг на Альтинге']
const cannot = ['Менять законы Круга', 'Говорить от имени всех Земель Севера', 'Объявлять месть на Альтинге: там она запрещена']
// ключ: корень имени, имя, прозвище, глава, титул, город, цвет, дружина, ледунг, меха, казна
const L = [
  ['hravn', /Хравнинг/, 'Хравнинги', 'Вороны Круга', 'lore-no-svein', 'Хёвдинг', 'Фьялдален', '#6f7f8c', 'Дружина Хравнингов', 45, 10, 620, 'Хранит Каменный круг, Щит Хьяльмара и память законов. Старейшину клана на Альтинге слушают первой.', 'Богатства мало, живёт уважением.'],
  ['sel', /Селинг/, 'Селинги', 'Тюлени', 'lore-no-oddvar', 'Хёвдинг', 'Мюрос', '#3f8fa8', 'Дружина Селингов', 60, 15, 240, 'Много рыбы, ворвани и хороших лодок.', 'Мало людей.'],
  ['gaup', /Гаупинг/, 'Гаупинги', 'Рыси', 'lore-no-e-borge', 'Старейшина', 'Бьёрехольм', '#b07a3c', 'Дружина Гаупингов', 35, 25, 330, 'Из этого клана нынешний конунг. Люди привыкли к войне на границе.', 'Половину земли в 980 году заняли имперские изгнанники.'],
  ['hrut', /Хрутинг/, 'Хрутинги', 'Бараны', 'lore-no-torbjorn', 'Хёвдинг', 'Исфьорд', '#a3a35c', 'Дружина Хрутингов', 20, 10, 340, 'Горные стада и упрямые бойцы.', 'Мало пашни.'],
  ['bjarm', /Бьярмунг/, 'Бьярмунги', 'Медведи', 'lore-no-bjarni', 'Хёвдинг', 'Ётеланд', '#c98a3c', 'Дружина Бьярмунгов', 45, 75, 960, 'Самый богатый и многолюдный клан. Через Ётеланд идёт торг мехом и железом с югом.', 'После мира, который заключил Харальд, клан уважают меньше.'],
  ['hval', /Хвалинг/, 'Хвалинги', 'Киты', 'lore-no-ingvar', 'Хёвдинг', 'Ётфьорд', '#4f86c6', 'Дружина Хвалингов', 100, 15, 460, 'Их корабли ходят дальше всех, до самого Креита.', 'Когда мужчины в море, дома мало защитников.'],
  ['jotun', /Ётунг/, 'Ётунги', 'Великаны', 'lore-no-signy', 'Хёвдинг', 'Вагефелль', '#c4553a', 'Дружина Ётунгов', 15, 5, 150, 'Отсюда выходят «медвежьи рубашки», которые бьются без брони.', 'Бедная горная земля.'],
  ['smid', /Смидинг/, 'Смидинги', 'Кузнецы', 'lore-no-gardi', 'Хёвдинг', 'Сваребю', '#e08a34', 'Дружина Смидингов', 10, 5, 330, 'Свои рудники и лучшие топоры Севера.', 'Земли мало, хлеб покупают.'],
  ['sigr', /Сигрунг/, 'Сигрунги', 'Победные', 'lore-no-hakon', 'Хёвдинг', 'Сигравик', '#b83a3a', 'Дружина Сигрунгов', 120, 0, 350, 'Лучшие налётчики на драккарах.', 'Не пашут: без добычи живут плохо.']
]
const byId = new Map(w.entries.map((e) => [e.id, e])), areas = new Map(w.adminRegions.map((a) => [a.id, a])), P = w.provinces.filter((p) => p.state === S), of = new Map()
for (const p of P) {
  // клан назван в описании; в смешанном хераде решает большинство
  const m = /великий клан (\S+?)\.?$/.exec((p.description ?? '').trim())?.[1] ?? p.description ?? '', k = L.find((l) => l[1].test(m))?.[0]
  if (!k) throw Error('Нет клана у ' + p.name)
  const c = of.get(p.areaId) ?? of.set(p.areaId, {}).get(p.areaId); c[k] = (c[k] ?? 0) + 1
}
const people = (id) => Object.values(areas.get(id).econ.pop).flatMap((r) => Object.values(r)).reduce((a, b) => a + b, 0)
const owner = new Map([...of].map(([a, c]) => [a, Object.entries(c).sort((x, y) => y[1] - x[1])[0][0]])), all = [...owner.keys()].reduce((s, a) => s + people(a), 0)
let left = 405
const list = L.map(([k, , name, motto, leaderId, leaderTitle, town, color, troop, loot, fur, treasury, good, bad], i) => {
  const e = byId.get('lore-no-clan-' + k), own = [...owner].filter(([, o]) => o === k).map(([a]) => ({ id: a, name: areas.get(a).name })), f = st.base.military.formations.find((x) => x.name === troop), seat = P.find((p) => p.name === town)
  if (!byId.has(leaderId) || !f || !seat || !own.some((a) => a.id === seat.areaId)) throw Error('Проверьте клан ' + name)
  const gift = i === L.length - 1 ? left : Math.round(405 * own.reduce((s, a) => s + people(a.id), 0) / all); left -= gift
  const text = e.base.body.split('\n## ')[0].replace(/^##.*\n/, '').trim()
  return {
    id: 'dom-' + k, stateId: S, name, kind: 'Великий клан', motto, about: text, leaderId, leaderTitle, entryId: e.id, color, heraldry: { ...e.base.heraldry }, seat: seat.id, areas: own, can, cannot, formation: f.id,
    econ: { treasury, strengths: [good], troubles: [bad], special: [{ name: 'Добыча ледунга', kind: 'income', amount: loot, text: 'Доля клана от летних походов' }, ...(fur ? [{ name: 'Меха и моржовая кость', kind: 'income', amount: fur, text: 'Везут на торг после Альтинга' }] : []), { name: 'Доля на Альтинг и хускарлов Круга', kind: 'expense', amount: gift, text: 'Каждый клан даёт по числу людей' }] }
  }
})
const sum = (f) => list.reduce((s, d) => s + f(d), 0), sp = (n) => sum((d) => d.econ.special.find((x) => x.name === n)?.amount ?? 0)
if (sp('Добыча ледунга') !== 450 || sp('Меха и моржовая кость') !== 160 || sp('Доля на Альтинг и хускарлов Круга') !== 405 || sum((d) => d.econ.treasury) !== st.base.econ.treasury) throw Error('Части кланов не сходятся с книгами страны')
w.domains = [...(w.domains ?? []).filter((d) => d.stateId !== S), ...list]; w.version = 119
writeFileSync(F, JSON.stringify(w, null, 1))
for (const d of list) console.log(d.name, d.areas.length, d.areas.reduce((s, a) => s + people(a.id), 0), JSON.stringify(d.econ.special.map((x) => x.amount)), d.about.slice(0, 80))
