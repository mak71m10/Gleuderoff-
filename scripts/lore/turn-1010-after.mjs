// Последствия вердиктов Ячори 1010, которые идут из месяца в месяц, и цена беды под Кхаз-Гундом. Повторный запуск безопасен.
import fs from 'node:fs'
const F = 'resources/default-world/world.json', w = JSON.parse(fs.readFileSync(F, 'utf8')), S = (n) => w.states.find((s) => s.base.name === n)
const home = (s) => { const c = w.places.find((p) => p.id === s.base.capitalId), own = w.provinces.filter((p) => p.owners.at(-1)[1] === s.id); return own.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0].id }
const put = (n, v) => { const s = S(n), e = s.base.econ; e.ventures = [...(e.ventures ?? []).filter((x) => x.id !== v.id), v] }
const monthly = (n, id, what, does, income, end) => put(n, { id, kind: 'project', date: 504500, what, province: home(S(n)), cost: 0, span: 1, does, income, ...(end && { end }) })
const mood = (n, id, role, delta, what, end) => put(n, { id, kind: 'mood', date: 504600, role, delta, what, end })
monthly('Империя', 'v1010-status-back', 'Возврат десятой части открытым хозяйствам', 'по закону о фискальном статусе, около 1200 марок открытых податей', -120)
monthly('Святая церковь', 'v1010-status-church', 'Доля с закрытых хозяйств Империи', 'тридцать марок из ста по имперскому закону', 39)
monthly('Графство Мангениум', 'v1010-man-dues', 'Сборы после проверки податей', 'казнокрадов нет, сборы полнее', 20)
monthly('Графство Мангениум', 'v1010-man-paper', 'Мастер бумаги', 'мастер из Короны Аргус, до 60 Алпраса', -5, 504800)
monthly('Графство Мангениум', 'v1010-man-guard', 'Стража и учёт', 'жалованье сверх обычного', -10)
const imp = S('Империя').id; w.market.bans = (w.market.bans ?? []).filter((b) => !(b.goods && b.a === imp))
for (const n of ['Республика', 'Тоскана', 'Кальтранская Республика', 'Вуфинская Республика']) w.market.bans.push({ a: imp, b: S(n).id, from: 504600, goods: ['wood', 'wine', 'coal'] })
// беда под Кхаз-Гундом: самые глубокие шахты лиги стоят
const why = 'Твари под Кхаз-Гундом: нижние шахты стоят'
w.market.shocks = [...(w.market.shocks ?? []).filter((x) => !x.id.startsWith('deep-')), ...[['iron', 1.18], ['copper', 1.15], ['silver', 1.06]].map(([good, mult]) => ({ id: 'deep-' + good, good, mult, from: 504600, to: 504900, note: why }))]
monthly('Фарвольская лига', 'v1010-deep-watch', 'Щиты, масло и хлеб для Дозора', 'осада нижних ярусов Кхаз-Гунда и четыре тысячи беженцев', -420, 505000)
mood('Фарвольская лига', 'v1010-deep-m1', 'makers', -6, 'нижние шахты Кхаз-Гунда стоят', 505000); mood('Фарвольская лига', 'v1010-deep-m2', 'feeders', -5, 'рудокопы с семьями остались без крова', 505000)
mood('Высокогорное Княжество', 'v1010-deep-m3', 'feeders', -4, 'опустел Барак-Дум', 504900)
fs.writeFileSync(F, JSON.stringify(w, null, 1)); console.log('последствия внесены')
