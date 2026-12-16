// Планы городов «по умолчанию»: для каждого города, городка, порта и кастры легиона, которых нет в cities.mjs,
// параметры генератора Watabou и примечательные места выводятся из самого мира — типа поселения, местности,
// реки и моря рядом (карта рельефа) и описания провинции (губернатор, родовое гнездо, кастра, почтовая станция…).
// Придумано по поручению автора (02.11.2026), тег «черновик». Особые города — вручную в cities.mjs, они главнее.
import sharp from 'sharp'
import { SOUTH } from './south.mjs'
import { CLANS as FV_CLANS, HOUSES as FV_HOUSES, SURFACE as FV_SURFACE, fvRace } from './farvol.mjs'
import { hlRace } from './highland.mjs'
import { growFor, loadGrowMaps, waterNear } from './city-grow.mjs'
import { settlementProfiles } from '../lib/city-new-13.mjs'
import { settlementPlan } from './city-settlements.mjs'

const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' }
export const slugOf = (name) => [...name.toLowerCase()].map((c) => TR[c] ?? (/[a-z0-9]/.test(c) ? c : '')).join('')
const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)
const pickN = (list, n, seed) => {
  const a = [...list]
  let h = seed
  for (let i = a.length - 1; i > 0; i--) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const j = h % (i + 1); [a[i], a[j]] = [a[j], a[i]] }
  return a.slice(0, n)
}

const DRY = ['Старый город', 'Рыночный конец', 'Кожевенная слобода', 'Ремесленный конец', 'Соборная сторона', 'Верхний город', 'Гончарная слобода', 'Кузнечный конец', 'Ткацкий двор', 'Новый город', 'Пивоварный конец', 'Солдатская слобода', 'Монетный двор', 'Конная слобода', 'Свечной конец', 'Бочарный двор']
const WET = ['Рыбный конец', 'Причалы', 'Набережная', 'Мельничный берег', 'Лодочная слобода', 'Портовый двор', 'Канатный берег']
const MINE = ['Рудничная слобода', 'Литейный двор', 'Плавильни']
// юг: испано-итальянский колорит и кальтранцы
const SOUTH_DRY = ['Пьяцца', 'Борго', 'Контрада Оливы', 'Санта-Лучия', 'Борго-Нуово', 'Аркады', 'Сан-Микеле', 'Ла-Лонха', 'Контрада дель Пьяно', 'Виноградная сторона', 'Кожевенная контрада', 'Сан-Бартоло', 'Монастырская сторона', 'Верхний Борго']
const SOUTH_WET = ['Марина', 'Порто-Веккьо', 'Рыбачья контрада', 'Ривьера']
const KALT_DRY = ['Дом рот', 'Школьный конец', 'Кузни', 'Конные дворы', 'Клановая слобода', 'Старый очаг', 'Оружейный ряд', 'Верхнее селение']
const KALT_WET = ['Рыбачий берег', 'Причалы клана']
// Святая церковь и архиепархии: латинский колорит
const CHURCH_DRY = ['Соборная гора', 'Виа Сакра', 'Квартал паломников', 'Двор ордена', 'Монастырская сторона', 'Ступени', 'Сад Аматерасу', 'Госпитальный двор', 'Квартал писцов', 'Колокольная сторона', 'Старые кельи']
const CHURCH_WET = ['Пристань паломников', 'Молы Звёздной стражи', 'Рыбачий берег']
// белый мрамор и светлый камень Святого архипелага
export const MARBLE = ['#d9d3c5', '#cfc7b6', '#e3ddd0', '#c6bda8', '#d4cdbd']
const CHURCH_STATES = ['Святая церковь', 'Архиепархия Луправена', 'Архиепархия Ошоморида', 'Архиепископия Окрупия', 'Архиепархия Бувезеона']
const SOUTH_STATES = { 'Тоскана': 'tos', 'Вуфинская Республика': 'vuf', 'Республика Шеша': 'she', 'Кальтранская Республика': 'kal' }
// Штирия: нищие сланцевые городки и Ночной рынок
const STYRIA_DRY = ['Немой конец', 'Долговой ряд', 'Свечной ряд', 'Кожевенная яма', 'Висельный спуск', 'Нищая слобода', 'Рудничная яма', 'Воровской двор', 'Верхняя слобода', 'Сажевый конец', 'Угольный двор', 'Вексельный ряд']
const STYRIA_WET = ['Мутный берег', 'Мельничная яма']
// Имперские изгнанники: нордские городки под имперскими комендатурами
const EXILE_DRY = ['Казарменный конец', 'Плац', 'Обозный двор', 'Оружейный ряд', 'Солдатская слобода', 'Вдовья слобода', 'Конюшенный двор', 'Северный вал', 'Нордская слобода', 'Сторожевой конец', 'Слобода хоругвей', 'Кузнечный двор']
const EXILE_WET = ['Ладейный берег', 'Причал набегов']
// Земли Севера: длинные дома кланов, торг, тинговый холм, курганы
const NORSE_DRY = ['Длинные дома', 'Торг', 'Кузнечный конец', 'Скотный двор', 'Тинговый холм', 'Курганный конец', 'Бондов конец', 'Ткацкий двор', 'Дружинный двор', 'Смоляной конец', 'Медоварня', 'Сенной конец']
const NORSE_WET = ['Корабельный берег', 'Сушильни сетей', 'Китовый причал']
// генератор Watabou зависает на некоторых зёрнах — им другое зерно
// Север Лоры: у каждой страны своя форма деревень (layout из city-organic.mjs)
const NORTH_VILLAGE = {
  'Олекохт': (p, type) => (p.terrain === 1 && type !== 'fishing' ? 'farmsteads' : 'glade'),
  'Уунааш': (p, type) => (type === 'fishing' ? 'fishing' : 'cluster'),
  'Объединённые Берега Гренинсворда': (p, type) => (p.terrain >= 5 && !p.coastal ? 'terrace' : 'fishing'),
  'Северная Башня': () => 'terrace',
  'Братство Бездны': (p, type) => (type === 'fishing' ? 'fishing' : 'round'),
}
// открытые городки без стен (мирные долины Олекохта, хлебный и лесной полисы залива) — у остальных стена и слободы за воротами
export const NORTH_NO_WALL = new Set(['Аэрина', 'Элва', 'Мэис', 'Лумэина', 'Виэурит', 'Росдорф', 'Саренто', 'Онершайм'])
function tuneNorth(sn, p, type, g, seaGrow, gmaps) {
  if (NORTH_VILLAGE[sn] && ['city', 'town', 'port', 'castle'].includes(type)) return { ...g, outside: NORTH_NO_WALL.has(p.name) ? Math.max(g.outside ?? 0, 0.3) : Math.max(g.outside ?? 0, type === 'castle' ? 0.25 : 0.3), ...(NORTH_NO_WALL.has(p.name) && type === 'town' ? { walls: 0 } : {}) }
  const pick = NORTH_VILLAGE[sn]
  if (!pick || !['village', 'fishing'].includes(type)) return g
  let layout = { 'Эльмерберг': 'scatter', 'Веренрит': 'street', 'Гербах': 'street' }[p.name] ?? pick(p, type)
  // рыбацкая — только у воды: раньше вся прибрежная провинция получала берег в плане, даже в 40 ед. от моря
  if (layout === 'fishing' && gmaps && p.settlement && !waterNear(gmaps, p.settlement.x, p.settlement.y)) layout = 'cluster'
  // у воды ось — береговая линия: берём из роста «рыбацкого» села
  return { ...g, layout, ...(layout === 'fishing' && seaGrow?.axis != null ? { axis: seaGrow.axis } : {}) }
}
const RESEED = { hafeos: 7, holtservald: 5 }
// Креит: не города, а деревянные гарды за частоколом; кузни, хлева, бараки трэлей, плавильни, драккарные берега
const KREIT_DRY = ['Длинные дома', 'Кузни', 'Хлева', 'Дружинный двор', 'Курганы', 'Бондов конец', 'Трэльи бараки', 'Смоляной конец', 'Медоварня', 'Сенной двор', 'Столб долга', 'Плавильни']
const KREIT_WET = ['Драккарный берег', 'Сушильни рыбы', 'Солеварня']
const KREIT_SEATS = { 'Хейдегард': 'Фростэтта', 'Гунехауг': 'Гунэтта', 'Эйдфелль': 'Хрутэтта', 'Гунахольм': 'Хейдэтта', 'Хрутнес': 'Фьялэтта', 'Эйдвар': 'Эйдэтта' }
const NORSE_SEATS = { 'Фьялдален': 'Хравнингов', 'Мюрос': 'Селингов', 'Бьёрехольм': 'Гаупингов', 'Исфьорд': 'Хрутингов', 'Ётеланд': 'Бьярмунгов', 'Ётфьорд': 'Хвалингов', 'Вагефелль': 'Ётунгов', 'Сваребю': 'Смидингов', 'Сигравик': 'Сигрунгов' }
export const SLATE = ['#3f3d44', '#4a4650', '#38363e', '#524d55', '#45424a']
const SLAVE = ['Невольничий двор', 'Цепная слобода']
// Фарвольская лига: подгорные чертоги, каменные твердыни дварфов, гномьи долины, усадьбы Поверхности
const FV_DEEP_DRY = ['Верхний ярус', 'Нижний ярус', 'Кузни', 'Чертог старейшин', 'Рудный двор', 'Насосный чертог', 'Ламповый ряд', 'Столбовой зал', 'Казармы Дозора', 'Шахтный спуск', 'Грибные гроты', 'Стена павших']
const FV_DWARF_DRY = ['Кузнечный двор', 'Рудный двор', 'Каменный ряд', 'Старый чертог', 'Плавильни', 'Шахтный спуск', 'Щитовой двор', 'Двор долга', 'Горн Магнуса', 'Рудомойни', 'Камнетёсный двор']
const FV_GNOME_DRY = ['Шестерёнчатый ряд', 'Часовая площадь', 'Медный конец', 'Мельничный двор', 'Террасы', 'Ламповый конец', 'Пружинная слобода', 'Конторский ряд', 'Сырный двор', 'Насосная', 'Стекольный двор']
const FV_HUMAN_DRY = ['Баронский двор', 'Привратная ярмарка', 'Конюшенный двор', 'Церковная сторона', 'Гномья слобода', 'Возчицкий двор', 'Хлебный ряд', 'Старый город']
const FV_WET = { deep: ['Подземное озеро', 'Водяные колёса'], dwarf: ['Рудомойни', 'Плотина'], gnome: ['Мельничный берег', 'Колёсный ручей'], human: ['Мельничный берег', 'Брод'] }
export const FV_STYLE = { deep: 'deep', dwarf: 'dwarf', gnome: 'gnome', human: 'fvhuman' }
// Высокогорное Княжество: города на вершинах, замки Горной стражи, рудничные деревни и гномьи долины Подошвы
const HL_DRY = {
  kranz: ['Венец', 'Карниз', 'Солнечная галерея', 'Террасы', 'Ступенчатая улица', 'Храмовый подъём', 'Двор Ключников', 'Рыцарский ряд', 'Снежный край', 'Белый ряд', 'Ветреный угол', 'Верхняя станция'],
  alpine: ['Замковый двор', 'Конюшенный двор', 'Стражный ряд', 'Нижний двор', 'Сыроварня', 'Часовня', 'Камнепадная сторона', 'Пастуший конец'],
  dwarf: ['Отвалы', 'Рудомойни', 'Штольня', 'Двор подати', 'Горн Магнуса', 'Барачный ряд', 'Каменный ряд', 'Нижняя станция', 'Шахтный спуск', 'Долговой двор', 'Кузни'],
  gnome: ['Колёсный двор', 'Медный конец', 'Мельничный двор', 'Террасы', 'Станционный ряд', 'Сырный двор', 'Канатная слобода', 'Пасечный конец']
}
const HL_WET = { kranz: ['Снеговой пруд', 'Цистерна'], alpine: ['Мельничный берег', 'Брод'], dwarf: ['Рудомойни', 'Плотина'], gnome: ['Мельничный берег', 'Колёсный ручей'] }
const HL_STYLE = { kranz: 'kranz', alpine: 'alpine', dwarf: 'dwarf', gnome: 'gnome' }
// Республика Чеафарал: города и городки — имперские фахверки под нордскими крышами (chea), замки и деревни — нордские (norse)
const CH_DRY = ['Соляная площадь', 'Счётный ряд', 'Гербовая сторона', 'Ткацкая улица', 'Дом судов', 'Хоругвенный двор', 'Обозный двор', 'Рыбный ряд', 'Рассольный конец', 'Старый тракт', 'Сход-двор', 'Меховой ряд']
const CH_WET = ['Рассольный ручей', 'Мельничный берег']
// Крайдонианская Лига: береговые города, порты и рудничные посёлки внутри страны
const CR_DRY = ['Набережная', 'Верфь', 'Канатный двор', 'Рыбный рынок', 'Лоцманский ряд', 'Адмиральский квартал', 'Склады', 'Маячный мыс', 'Рейдовая сторона', 'Соляной двор', 'Парусная', 'Вымпельный ряд']
const CR_WET = ['Гавань', 'Свайный квартал', 'Вымпельный причал']
const GF_DRY = ['Ратушная площадь', 'Серебряный ряд', 'Сплавной причал', 'Кузнечный ряд', 'Купеческие дворы', 'Казармы Кольцевого войска', 'Часовенный холм', 'Лесной двор', 'Нижний рынок', 'Тесовый ряд', 'Каменный мост', 'Дубовый ряд']
const GF_VILLAGE_DRY = ['Часовня Пламени', 'Мельница', 'Хутора', 'Пастбище', 'Лесной двор', 'Сыроварня', 'Околица', 'Сенокос']
const GF_WET = ['Сплавной берег', 'Запань', 'Мельничный пруд']
const HM_DRY = ['Ратушная площадь', 'Рыночная площадь', 'Церковь Дома Света', 'Купеческие ряды', 'Кузнечный ряд', 'Казармы ополчения', 'Хлебные амбары', 'Дом гильдий', 'Каменный мост', 'Нижняя дорога', 'Сукновальни', 'Постоялый двор']
const HM_VILLAGE_DRY = ['Церковь', 'Мельница', 'Кузница', 'Околица', 'Колодец', 'Сенокос', 'Хутора', 'Корчма']
const OBL_DRY = ['Двор молчания', 'Кельи', 'Некрополь', 'Ворота мёртвых', 'Звёздная часовня', 'Свечной двор', 'Дом могильщиков', 'Саванная мастерская']
const KY_DRY = ['Большой банк', 'Конторский ряд', 'Мраморная набережная', 'Меняльный двор', 'Склады соли', 'Вексельная палата', 'Виллы конторщиков', 'Рыбный рынок', 'Стража Купола', 'Карточный дом']
const LRS_DRY = ['Дом Лозы', 'Виноградная улица', 'Винные погреба', 'Гавань', 'Рыбная лестница', 'Часовня Аматерасу', 'Контора Каяя', 'Масличный двор', 'Площадь сбора винограда']
const RH_DRY = ['Пустой трон', 'Общий котёл', 'Двор писарей', 'Камеры', 'Свалка костей', 'Вышка ловчих', 'Сломанная церковь', 'Шкурный двор', 'Пустые дома', 'Плац надзирателей']
const RH_VILLAGE_DRY = ['Котёл', 'Пустые дворы', 'Засыпанный колодец', 'Шкуры на заборе', 'Сломанная мельница', 'Стоянка охоты']
const RH_WET = ['Разбитая пристань', 'Ручей']
const KC_DRY = ['Терем Матерей', 'Княжий двор', 'Медовый торг', 'Воскобойня', 'Угольный двор', 'Бортницкий конец', 'Пепелище церкви', 'Часовня Святой Пряхи', 'Конюшни дружины', 'Ткацкий конец']
const KC_VILLAGE_DRY = ['Пасека', 'Угольные ямы', 'Борти', 'Изба старшей Матери', 'Часовня Пряхи', 'Сенокос', 'Колодец', 'Медоварня']
const KC_WET = ['Мельничный пруд', 'Рыбацкий причал', 'Мостки']
const MN_DRY = ['Верхний город', 'Нижний город', 'Шпиль Наллы', 'Сады магнолий', 'Двор Тихих клинков', 'Лаковые мастерские', 'Пекарни нижнего города', 'Дом подати', 'Сумеречный колокол', 'Гостиный двор Республики', 'Белые ступени']
const MN_VILLAGE_DRY = ['Шпиль Наллы', 'Доска подати', 'Магнолии у поста', 'Пасеки', 'Пустые дворы', 'Корчма', 'Колодец', 'Пашня']
const MN_WET = ['Остров Союза', 'Причалы нижнего города', 'Мост Двух Берегов']
const BT_DRY = ['Площадь Пепла', 'Соборная площадь', 'Храм Огня', 'Рыцарский ряд', 'Суконные ряды', 'Угольный двор', 'Улица Латников', 'Инквизиторский переулок', 'Королевские конюшни', 'Хлебные амбары', 'Мясные ряды', 'Пламенник']
const BT_VILLAGE_DRY = ['Пламенник', 'Межевой камень', 'Кузница', 'Угольная яма', 'Мельница', 'Корчма', 'Делянки', 'Храм Огня']
const BT_WET = ['Мельничный пруд', 'Речная пристань', 'Сукновальня']
const HM_WET = ['Речная пристань', 'Рыбацкий причал', 'Мельничный пруд']
const OL_DRY = ['Арена Ясного дня', 'Храмовая скала', 'Дом Нити', 'Площадь фургонов', 'Кузни Кайтеды', 'Тёплые дома', 'Меховой ряд', 'Рыбный ряд', 'Срубы Леннина', 'Стрельбище', 'Хлебный ряд валлинов', 'Роща Тулакрола']
const OL_VILLAGE_DRY = ['Тулакрол у околицы', 'Коптильня', 'Срубы', 'Амбар на сваях', 'Псарня', 'Выгон', 'Колодец', 'Лучная поляна']
const OL_WET = ['Сиговая пристань', 'Лодочные сараи', 'Сетевые вешала']
const UU_DRY = ['Стена Ключей', 'Палата Ворот', 'Меняльный ряд', 'Лекарская улица', 'Школа писцов', 'Суконный ряд', 'Ювелирный ряд', 'Храм Дома Света', 'Двор Ключников', 'Горшечный ряд', 'Новый посад', 'Хлебные амбары']
const UU_VILLAGE_DRY = ['Храмовая часовня', 'Колодец', 'Поленницы', 'Мельница', 'Кузница', 'Околица', 'Хутора', 'Овчарня']
const UU_WET = ['Каменный мол', 'Рыбацкий причал', 'Смоляной двор']
const GS_DRY = ['Дом союза', 'Рынок под арками', 'Арсенал', 'Канатный двор', 'Площадь Стяга', 'Храм Дома Света', 'Сельдяной ряд', 'Дом консула', 'Лоцманская слобода', 'Зерновые амбары', 'Стрельбище', 'Смоляные склады']
const GS_VILLAGE_DRY = ['Часовня с дельфином', 'Сетевые колья', 'Коптильня', 'Колодец для всех', 'Лодочные катки', 'Околица', 'Сушильня', 'Козий выгон']
const NT_DRY = ['Площадь Испытаний', 'Нижняя библиотека', 'Кузня ордена', 'Рынок под Башней', 'Дом Хранителя', 'Школа учеников', 'Казармы серых плащей', 'Склады хлеба', 'Лекарский двор', 'Маячная лестница', 'Каменные ступени', 'Рыбный ряд']
const NT_VILLAGE_DRY = ['Плац', 'Стрельбище', 'Казарма', 'Кузня', 'Колодец', 'Сигнальная башня', 'Конюшня', 'Склад']
const BZ_DRY = ['Чёрные ворота', 'Склады чёрного камня', 'Площадь Жребия', 'Дом Хозяина', 'Паромный двор', 'Кузня клетей', 'Дом старшины', 'Храм Дома Света', 'Рыбный ряд', 'Ступени', 'Нижний рынок', 'Овчарня']
const BZ_VILLAGE_DRY = ['Колодец деревни', 'Пороги с камешками', 'Амбар', 'Овчарня', 'Околица', 'Сушильня', 'Коптильня', 'Огороды']
const BZ_WET = ['Каменная пристань', 'Паромная пристань', 'Рыбацкий причал']
const NT_WET = ['Каменный мол', 'Маячный причал', 'Рыбацкая пристань']
const GS_WET = ['Верфь', 'Гавань', 'Мол с колоколом', 'Сельдяной причал', 'Лоцманская пристань']
const TM_DRY = ['Ратушная площадь', 'Пивной ряд', 'Мельничный ряд', 'Сплавной причал', 'Кузнечный ряд', 'Рынок просящих', 'Дубовый ряд', 'Конюшенный двор', 'Хмельные склады', 'Нижний мост', 'Дом Привратников', 'Колокольная улица']
const TM_VILLAGE_DRY = ['Часовня Порога', 'Мельница', 'Хутора', 'Пастбище', 'Лесной двор', 'Пивоварня', 'Околица', 'Сенокос']
const TM_WET = ['Сплавной берег', 'Запань', 'Мельничный пруд']
const LY_DRY = ['Форум', 'Колоннада', 'Рынок вина', 'Мраморный двор', 'Казармы когорты', 'Терраса Имён', 'Дом Имён', 'Нижний форум', 'Каменотёсный ряд', 'Винные погреба', 'Акведук', 'Храмовый холм']
const LY_VILLAGE_DRY = ['Часовня Имён', 'Терраса', 'Мраморный карьер', 'Пастбище', 'Старая работа', 'Колодец', 'Околица', 'Давильня']
const LY_WET = ['Акведук', 'Купальни', 'Мельничный ручей']
const KJ_DRY = ['Площадь торгов', 'Караван-сарай', 'Меняльные ряды', 'Гвардейская слобода', 'Мулий рынок', 'Колодезный двор', 'Ряд погонщиков', 'Капелла', 'Каменщицкий конец', 'Дом взноса', 'Таможенный ряд', 'Шорники']
const KJ_VILLAGE_DRY = ['Колодец', 'Загоны', 'Арка у въезда', 'Постоялый двор', 'Смолокурня', 'Ячменный клин', 'Околица', 'Двор отставного гвардейца']
const RD_DRY = ['Предмостье', 'Мостовая будка', 'Мельничный ряд', 'Паромный конец', 'Рынок у моста', 'Красильни', 'Склады', 'Соборная площадь', 'Канатный двор', 'Мытный двор', 'Лодочные сараи', 'Пропускная']
const RD_VILLAGE_DRY = ['Мостки', 'Мельница', 'Заливной луг', 'Паромная будка', 'Околица', 'Сенокос', 'Часовня', 'Запруда']
const RD_WET = ['Набережная', 'Паромные мостки', 'Мельничная запруда']
const PV_DRY = ['Нотный двор', 'Галерея', 'Сад Окон', 'Консульский двор', 'Площадь свечей', 'Беседки', 'Рынок даров', 'Казармы Патруля', 'Книжный ряд', 'Лютневый ряд', 'Хранилище', 'Тихая аллея']
const PV_VILLAGE_DRY = ['Консульская будка', 'Колодец', 'Лесная тропа', 'Мельница', 'Околица', 'Сенокос', 'Часовня', 'Беседка']
const PV_WET = ['Набережная', 'Мельничный пруд', 'Сухое русло']
const TW_DRY = ['Стрельбище', 'Палата Паёв', 'Хвойный ряд', 'Смолокурня', 'Ярус плотников', 'Дом старейшин', 'Тисовая аллея', 'Лесной двор', 'Рынок хлеба', 'Копейщицкие казармы', 'Клеймённый двор', 'Тропа охотников']
const TW_VILLAGE_DRY = ['Смолокурня', 'Стрельбище', 'Родник', 'Околица', 'Лесной пай', 'Хлебный амбар', 'Часовня', 'Тисовая рощица']
const TW_WET = ['Причал барж', 'Мельничный пруд', 'Лесной ручей']
const FN_DRY = ['Площадь Гряды', 'Ступени камня', 'Рыбный ряд', 'Дом старейшин', 'Рисовые фонари', 'Волокуши', 'Каменотёсный ряд', 'Хранилище рыбы', 'Тропа возчиков', 'Дом сетей', 'Площадь Камней', 'Склон лиц']
const FN_VILLAGE_DRY = ['Камень двора', 'Каменные ступени', 'Сушилка рыбы', 'Тропа', 'Околица', 'Ручей', 'Фонарный столб', 'Колодец']
const FN_WET = ['Рыбные запруды', 'Горный ручей', 'Причал сетей']
const KJ_WET = ['Водопой', 'Мельничный пруд', 'Сухое русло']
const KG_DRY = ['Сходная площадь', 'Хмельной ряд', 'Кузнечный ряд', 'Мельничный двор', 'Учильня', 'Общий Котёл', 'Дубовая улица', 'Возовой двор', 'Рыбный ряд', 'Колёсная мастерская', 'Бирочный ряд', 'Огороды']
const KG_VILLAGE_DRY = ['Сходный камень', 'Общий колодец', 'Хмельник', 'Мельница', 'Выгон', 'Околица', 'Общий котёл', 'Огороды']
const KG_WET = ['Запруда', 'Мельничный ручей', 'Брод']
const EL_DRY = ['Площадь Ивы', 'Серебряный ряд', 'Роща Песни', 'Дом Песни', 'Лучный двор', 'Ряд резчиков', 'Светлая аллея', 'Двор обетов', 'Ряд ткачей', 'Лунный сад', 'Серая слобода', 'Кольцо старых дубов']
const EL_VILLAGE_DRY = ['Малая роща', 'Кольцо камней', 'Дом обетов', 'Пасека', 'Лесной двор', 'Серая слобода', 'Тропа духов', 'Поляна']
const SV_DRY = ['Площадь Матери', 'Ряд сборщиков', 'Ягодный ряд', 'Роща корней', 'Дом Урожаев', 'Ряд плетельщиков', 'Яблоневая аллея', 'Двор Счётчиков', 'Медовый ряд', 'Лунный сад', 'Серая слобода', 'Круг старых буков']
const SV_VILLAGE_DRY = ['Малая роща', 'Ягодник', 'Пасека', 'Лесной двор', 'Помосты', 'Родниковый круг', 'Тропа корней', 'Поляна']
const EL_WET = ['Ивовый берег', 'Лунная заводь', 'Белые мостки']
const CR_MINE_DRY = ['Бараки', 'Отвалы', 'Штольня', 'Склад руды', 'Лесопилка', 'Смолокурня', 'Старший двор', 'Мулья дорога']

/** Факты из описания провинции → примечательные места [название, тип метки, правило, текст] */
function landmarksFrom(name, type, text, state) {
  const L = []
  const sentence = (re) => (text.match(new RegExp(`[^.]*${re}[^.]*\\.`)) ?? [''])[0].trim()
  const house = text.match(/родовое гнездо Дома ([А-ЯЁ][а-яё]+)/)
  const castra = text.match(/кастра ([IVX]+ [^,]+?), военный город/)
  const nest = !house && text.match(/гнездо ((?:баронов|рода|Дома) [А-ЯЁ][а-яё]+|[А-ЯЁ][а-яё]+ Аргусов)/)
  if (house) L.push([`Замок Дома ${house[1]}`, 'castle', 'citadel', sentence('родовое гнездо')])
  if (nest) L.push([`Гнездо ${nest[1]}`, 'castle', 'citadel', sentence('гнездо')])
  if (castra) L.push([`Кастра ${castra[1]}`, 'castle', 'citadel', sentence('кастра')])
  const gov = text.match(/[Гг]убернатор(?: —)? ([А-ЯЁ][а-яё]+ [А-ЯЁ][а-яё]+)/)
  if (gov) L.push(['Дом губернатора', 'landmark', 'center', sentence('[Гг]убернатор')])
  if (/ратуш|магистрат/.test(text) || type === 'city') L.push([`Ратуша ${name}`, 'assembly', 'plaza', sentence('ратуш|магистрат')])
  if (state !== 'Графство Штирия' || /[Чч]асовн|[Хх]рам|собор/.test(text)) L.push([/заколочен/.test(text) ? 'Заколоченная часовня' : `Храм ${name}`, 'temple', 'temple', state === 'Графство Штирия' ? sentence('[Чч]асовн|[Хх]рам|собор') : ''])
  if (type === 'port') L.push([/портовый мастер/.test(text) ? 'Контора портового мастера' : 'Гавань', 'landmark', 'water', sentence('[Гг]аван|порт')])
  if (/склады Зальтмаров/.test(text)) L.push(['Склады Зальтмаров', 'landmark', type === 'port' ? 'water' : 'gate', sentence('Зальтмаров')])
  if (/почтовая станция/.test(text)) L.push(['Почтовая станция', 'landmark', 'gate', 'Почтовая станция на имперском тракте.'])
  if (/мельница/.test(text)) L.push(['Мельница', 'landmark', 'river', sentence('мельниц')])
  if (/пивоварн/.test(text)) L.push(['Пивоварня', 'landmark', 'big', sentence('пивоварн')])
  if (/сторожевая вышка/.test(text)) L.push(['Старая сторожевая вышка', 'tower', 'edge', sentence('вышка')])
  if (/торг|рынок|ярмар/.test(text) && !L.some((l) => l[2] === 'plaza')) L.push(['Рыночная площадь', 'landmark', 'plaza', sentence('торг|рынок|ярмар')])
  if (/верфи|верфь/.test(text)) L.push(['Верфи', 'landmark', 'water', sentence('верф')])
  if (/Подеста/.test(text)) L.push(['Дом подесты', 'landmark', 'center', sentence('Подеста')])
  if (/Комендант/.test(text)) L.push(['Комендатура полка', 'castle', 'center', sentence('Комендант')])
  if (/Старейшина клана/.test(text)) L.push(['Дом старейшины', 'landmark', 'center', sentence('Старейшина')])
  if (/школа|школу|Школьный/.test(text)) L.push(['Школа', 'landmark', 'big', sentence('школ')])
  if (/фонтан/.test(text)) L.push(['Фонтан с дельфинами', 'landmark', 'plaza2', sentence('фонтан')])
  if (/Колокольня/.test(text)) L.push(['Колокольня', 'tower', 'center', sentence('Колокольня')])
  if (/трюмах/.test(text)) L.push(['Склады у пристани', 'landmark', 'water', sentence('трюм')])
  // Штирия
  if (/Кастелян/.test(text)) L.push(['Дом кастеляна', 'castle', 'citadel', sentence('Кастелян')])
  if (/мытарь/.test(text)) L.push(['Дом мытаря', 'landmark', 'center', sentence('мытарь')])
  if (/контора Вексельного дома/.test(text)) L.push(['Контора Вексельного дома', 'landmark', 'big', sentence('Вексельного дома')])
  if (/виселица/.test(text)) L.push(['Виселица', 'landmark', 'gate', sentence('виселица')])
  if (/синюю свечу/.test(text)) L.push(['Дом с синей свечой', 'landmark', 'edge', sentence('синюю свечу')])
  if (/ночью — всем/.test(text)) L.push(['Ночные ряды', 'landmark', 'plaza', sentence('ночью — всем')])
  // Святая церковь
  if (/епископ-пастырь/.test(text)) L.push(['Палата епископа-пастыря', 'assembly', 'plaza', sentence('епископ-пастырь')])
  if (/Командор Святого ордена/.test(text)) L.push(['Дом Святого ордена', 'castle', 'citadel', sentence('Командор')])
  if (/кюре/.test(text)) L.push(['Дом кюре', 'landmark', 'center', sentence('кюре')])
  if (/госпиталь Ордена Чаши/.test(text)) L.push(['Госпиталь Ордена Чаши', 'landmark', 'big', sentence('госпиталь')])
  if (/мощи святого/.test(text)) L.push(['Часовня с мощами', 'temple', 'temple', sentence('мощи')])
  if (/статуя Орамея/.test(text)) L.push(['Статуя Орамея', 'landmark', 'plaza2', sentence('статуя')])
  return L.slice(0, 7)
}

const LORE_STATES = new Set(['Империя', 'Корона Аргус', 'Республика', 'Графство Штирия', 'Графство Мангениум', 'Имперские Изгнанники', 'Земли Севера', 'Креит', 'Фарвольская лига', 'Высокогорное Княжество', 'Республика Чеафарал', 'Крайдонианская Лига', 'Княжества Гарефорда', 'Королевство Темерия', 'Протекторат Лирия', 'Когалым', 'Эльфборн', 'Сильвленд', 'Княжество Харнмарк', 'Империя Кагия', 'Королевство Редания', 'Павильон Грёз', 'Таварвайт', 'Фейноко', 'Олекохт', 'Уунааш', 'Объединённые Берега Гренинсворда', 'Северная Башня', 'Братство Бездны', 'Королевство Болетария', 'Магнолия', 'Династия Креццака', 'Рейх', 'Обливиум Каэлорум', 'Семья Каяя', 'Ла Роше'])
function EXTRA_STATES(world) {
  const names = world.states.map((s) => s.base.name).filter((n) => !LORE_STATES.has(n) && !SOUTH_STATES[n] && !CHURCH_STATES.includes(n))
  return names
}

// Формы деревень юга (22.11.2026): у каждой страны своя — см. шапку city-organic.mjs
const YUG_FORM = { 'Королевство Болетария': 'farmsteads', 'Магнолия': 'glade', 'Династия Креццака': 'cluster', 'Рейх': 'round', 'Обливиум Каэлорум': 'scatter', 'Семья Каяя': 'terrace', 'Ла Роше': 'terrace' }
const YUG_HOUSES = { orenlage: 39 }
const yugForm = (grow, { sn, type, seed, coast, slug }) => {
  if (YUG_HOUSES[slug]) grow = { ...grow, houses: YUG_HOUSES[slug] }
  if (sn === 'Семья Каяя' && grow.type === 'hill' && grow.houses > 1000) return { type: 'port', houses: grow.houses, outside: 0.35, axis: grow.axis, roads: 2 }
  if (YUG_FORM[sn] && ['river', 'road', 'cross', 'port'].includes(grow.type) && grow.houses < 150) return { ...grow, walls: 0 } // городок без стен
  if (!YUG_FORM[sn] || grow.type !== 'village') return grow
  const sea = type === 'fishing' || (coast && seed % 3 === 0)
  const layout = sea && ['Семья Каяя', 'Ла Роше', 'Королевство Болетария', 'Магнолия'].includes(sn) ? 'fishing' : YUG_FORM[sn]
  return { ...grow, layout }
}
export async function autoCities(world, handmade, customStates = new Set()) {
  const wm = world.maps.find((m) => m.kind === 'world')
  const { data, info } = await sharp('resources/default-world/maps/terrain.png').raw().toBuffer({ resolveWithObject: true })
  const k = info.width / wm.width
  const gmaps = await loadGrowMaps(wm.width) // река, дороги, море для авто-grow органических планов (city-grow.mjs)
  const px = (x, y) => (Math.round(y * k) * info.width + Math.round(x * k)) * info.channels
  const nearRiver = (x, y) => {
    for (let r = 0; r <= 8; r += 2) for (let a = 0; a < 360; a += 30) { const i = px(x + r * Math.cos((a * Math.PI) / 180), y + r * Math.sin((a * Math.PI) / 180)); if (data[i + 2] > 128 && data[i + 3] >= 128) return true }
    return false
  }
  const nearSea = (x, y) => {
    for (let r = 4; r <= 40; r += 4) for (let a = 0; a < 360; a += 15) if (data[px(x + r * Math.cos((a * Math.PI) / 180), y + r * Math.sin((a * Math.PI) / 180)) + 3] < 128) return true
    return false
  }
  const taken = new Set(handmade.map((c) => c.province).filter(Boolean))
  const takenSlugs = new Set(handmade.map((c) => c.slug))
  const out = []
  const autoSlugs = new Set()
  const profiles = settlementProfiles(world)
  const pending = []
  // столицы из лора первыми: при одинаковых именах провинций (два «Тингвёлля») главное имя плана достаётся столице
  const capSpots = world.places.filter((x) => /^lore-.*-(capital|ting)$/.test(x.id))
  const isCap = (p) => p.settlement && capSpots.some((x) => Math.hypot(x.x - p.settlement.x, x.y - p.settlement.y) < 6)
  const provsOrdered = [...world.provinces].sort((p, q) => isCap(q) - isCap(p))
  for (const sn of ['Империя', 'Корона Аргус', 'Республика', ...Object.keys(SOUTH_STATES), ...CHURCH_STATES, 'Графство Штирия', 'Графство Мангениум', 'Имперские Изгнанники', 'Земли Севера', 'Креит', 'Фарвольская лига', 'Высокогорное Княжество', 'Республика Чеафарал', 'Крайдонианская Лига', 'Княжества Гарефорда', 'Королевство Темерия', 'Протекторат Лирия', 'Когалым', 'Эльфборн', 'Сильвленд', 'Княжество Харнмарк', 'Империя Кагия', 'Королевство Редания', 'Павильон Грёз', 'Таварвайт', 'Фейноко', 'Олекохт', 'Уунааш', 'Объединённые Берега Гренинсворда', 'Северная Башня', 'Братство Бездны', 'Королевство Болетария', 'Магнолия', 'Династия Креццака', 'Рейх', 'Обливиум Каэлорум', 'Семья Каяя', 'Ла Роше', ...EXTRA_STATES(world)]) {
    const st = world.states.find((s) => s.base.name === sn)
    const extraState = !LORE_STATES.has(sn) && !SOUTH_STATES[sn] && !CHURCH_STATES.includes(sn)
    for (const p of provsOrdered) {
      const s = p.settlement
      if (!s || p.owners?.at(-1)?.[1] !== st.id || taken.has(p.name)) continue
      // Сначала выдаём имена прежним планам. Стойбища и авторские планы
      // отдельных стран строит applyCustomCountries, поселения №60 — city-new-13.
      if (s.type === 'ruins' || (extraState && s.type !== 'city')) {
        if (!customStates.has(sn) && !profiles.get(sn)?.reserved.has(p.id)) pending.push([p, sn])
        continue
      }
      const text = p.description ?? ''
      const castra = /кастра [IVX]+/.test(text)
      const south = SOUTH_STATES[sn]
      let slug = slugOf(p.name)
      if (takenSlugs.has(slug)) continue
      // «Драм-Кар» и «Драмкар» дают один и тот же slug — второму добавляем 2
      if (autoSlugs.has(slug)) slug += '2'
      autoSlugs.add(slug)
      const seed = hash(slug)
      const type = castra ? 'castra' : s.type
      const sty = sn === 'Графство Штирия'
      const man = sn === 'Графство Мангениум'
      const ex = sn === 'Имперские Изгнанники'
      const no = sn === 'Земли Севера'
      const kr = sn === 'Креит'
      const fv = sn === 'Фарвольская лига'
      const hl = sn === 'Высокогорное Княжество'
      const ch = sn === 'Республика Чеафарал'
      const cr = sn === 'Крайдонианская Лига'
      const gf = sn === 'Княжества Гарефорда'
      const hm = sn === 'Княжество Харнмарк'
      const ol = sn === 'Олекохт'
      const uu = sn === 'Уунааш'
      const gs = sn === 'Объединённые Берега Гренинсворда'
      const nt = sn === 'Северная Башня'
      const bz = sn === 'Братство Бездны'
      const bt = sn === 'Королевство Болетария'
      const mn = sn === 'Магнолия'
      const kc = sn === 'Династия Креццака'
      const rh = sn === 'Рейх'
      const obl = sn === 'Обливиум Каэлорум'
      const ky = sn === 'Семья Каяя'
      const lrs = sn === 'Ла Роше'
      const tm = sn === 'Королевство Темерия'
      const ly = sn === 'Протекторат Лирия'
      const kj = sn === 'Империя Кагия'
      const fn = sn === 'Фейноко'
      const tw = sn === 'Таварвайт'
      const pv = sn === 'Павильон Грёз'
      const rd = sn === 'Королевство Редания'
      const kg = sn === 'Когалым'
      const el0 = sn === 'Эльфборн'
      const sv = sn === 'Сильвленд'
      const el = el0 || sv
      const hr = hl ? hlRace(p.name, s.type, p.terrain) : null
      const fvLand = fv ? world.adminRegions.find((a) => a.id === world.adminRegions.find((b) => b.id === p.areaId)?.parentId)?.name ?? '' : ''
      const fr = fv ? fvRace(p.name, s.type, fvLand) : null
      const fvClan = fv ? FV_CLANS.find((c) => c[2] === p.name) : null
      const fvHouse = fv ? FV_HOUSES.find((c) => c[2] === p.name) : null
      const fvNoble = fv ? FV_SURFACE.find((c) => c[2] === p.name) : null
      const seatOf = no ? NORSE_SEATS[p.name] : kr ? KREIT_SEATS[p.name] : null
      const mine = kr && /рудничный борг|Сердце Жилы/.test(text)
      const capital = (bz && world.places.find((x) => x.id === 'lore-bz-capital' && x.base.name === 'Колодец' && p.name === 'Дальберг')) || (nt && world.places.find((x) => x.id === 'lore-nt-capital' && x.base.name === p.name)) || (gs && world.places.find((x) => x.id === 'lore-gs-capital' && x.base.name === p.name)) || (uu && world.places.find((x) => x.id === 'lore-uu-capital' && x.base.name === p.name)) || (ol && world.places.find((x) => x.id === 'lore-ol-capital' && x.base.name === p.name)) || (sv && world.places.find((x) => x.id === 'lore-sv-capital' && x.base.name === p.name)) || (el0 && world.places.find((x) => x.id === 'lore-el-capital' && x.base.name === p.name)) || (kg &&world.places.find((x) => x.id === 'lore-kg-capital' && x.base.name === p.name)) || (rd && world.places.find((x) => x.id === 'lore-rd-capital' && x.base.name === p.name)) || (pv && world.places.find((x) => x.id === 'lore-pv-capital' && x.base.name === p.name)) || (tw && world.places.find((x) => x.id === 'lore-tw-capital' && x.base.name === p.name)) || (fn && world.places.find((x) => x.id === 'lore-fn-capital' && x.base.name === p.name)) || (kj && world.places.find((x) => x.id === 'lore-kj-capital' && x.base.name === p.name)) || (ly && world.places.find((x) => x.id === 'lore-ly-capital' && x.base.name === p.name)) || (tm && world.places.find((x) => x.id === 'lore-tm-capital' && x.base.name === p.name)) || (gf && world.places.find((x) => x.id === 'lore-gf-capital' && x.base.name === p.name)) || (hm && world.places.find((x) => x.id === 'lore-hm-capital' && x.base.name === p.name)) || (bt && world.places.find((x) => x.id === 'lore-bt-capital' && x.base.name === p.name)) || (mn && world.places.find((x) => x.id === 'lore-mn-capital' && x.base.name === p.name)) || (kc && world.places.find((x) => x.id === 'lore-kc-capital' && x.base.name === p.name)) || (rh && world.places.find((x) => x.id === 'lore-rh-capital' && x.base.name === p.name)) || (obl && world.places.find((x) => x.id === 'lore-obl-capital' && x.base.name === p.name)) || (ky && world.places.find((x) => x.id === 'lore-ky-capital' && x.base.name === p.name)) || (lrs && world.places.find((x) => x.id === 'lore-lrs-capital' && x.base.name === p.name)) || (cr && world.places.find((x) => x.id === 'lore-cr-capital' && x.base.name === p.name)) || (ch && world.places.find((x) => x.id === 'lore-ch-capital' && x.base.name === p.name)) || (hl && world.places.find((x) => x.id === 'lore-hl-capital' && x.base.name === p.name)) || (south && world.places.find((x) => x.id === `lore-${south}-capital` && x.base.name === p.name)) || (sty && world.places.find((x) => x.id === 'lore-sty-capital' && x.base.name === p.name)) || (man && world.places.find((x) => x.id === 'lore-man-capital' && x.base.name === p.name)) || (ex && world.places.find((x) => x.id === 'lore-ex-capital' && x.base.name === p.name)) || (no && world.places.find((x) => x.id === 'lore-no-ting' && x.base.name === p.name && Math.hypot(x.x - s.x, x.y - s.y) < 6)) || (kr && world.places.find((x) => x.id === 'lore-kr-capital' && x.base.name === p.name)) || (fv && world.places.find((x) => x.id === 'lore-fv-capital' && x.base.name === p.name))
      const coast = (type === 'port' || p.coastal) && nearSea(s.x, s.y)
      const river = nearRiver(s.x, s.y)
      const nest = /гнездо/.test(text)
      const size = bz ? (capital ? 20 : { port: 14, fishing: 5 }[type] ?? 5 + (seed % 3)) : nt ? (capital ? 22 : { city: 16, port: 12 }[type] ?? 6) : gs ? (capital ? 22 : { city: 16, port: 14, town: 12, castle: 7, fishing: 5 }[type] ?? 5 + (seed % 3)) : uu ? (capital ? 22 : { city: 16, port: 13, town: 11, castle: 7, temple: 8, tower: 6, fishing: 5 }[type] ?? 5 + (seed % 3)) : ol ? (capital ? 22 : { city: 16, town: 11, temple: 8, castle: 7, fishing: 5 }[type] ?? 5 + (seed % 3)) : el ? (capital ? 22 : { city: 16, port: 12, town: 11, castle: 7, temple: 8, tower: 6 }[type] ?? 5 + (seed % 3)) : cr ?(capital ? 22 : { city: 16, port: 11, town: 9, castle: 7, fishing: 4 }[type] ?? (p.coastal ? 5 : 4 + (seed % 3))) : kg ? (capital ? 20 : { city: 15, town: 11 }[type] ?? 5 + (seed % 3)) : rd ? (capital ? 22 : { city: 16, town: 12, castle: 8 }[type] ?? 5 + (seed % 3)) : pv ? (capital ? 22 : { city: 16, town: 12, castle: 8 }[type] ?? 5 + (seed % 3)) : tw ? (capital ? 22 : { city: 16, town: 12, castle: 8, port: 14 }[type] ?? 5 + (seed % 3)) : fn ? (capital ? 22 : { city: 16, town: 12, castle: 8 }[type] ?? 5 + (seed % 3)) : kj ? (capital ? 22 : { city: 16, town: 12, castle: 8 }[type] ?? 5 + (seed % 3)) : ly ? (capital ? 22 : { city: 16, town: 11, castle: 8, tower: 6 }[type] ?? 5 + (seed % 3)) : tm ? (capital ? 22 : { city: 16, town: 11, castle: 7, tower: 6, temple: 9 }[type] ?? 5 + (seed % 3)) : obl ? (capital ? 10 : { tower: 6, temple: 8 }[type] ?? 4 + (seed % 2)) : ky ? (capital ? 18 : 4 + (seed % 2)) : lrs ? (capital ? 16 : { port: 12 }[type] ?? 4 + (seed % 3)) : rh ? (capital ? 11 : { town: 8, castle: 9 }[type] ?? 4) : kc ? (capital ? 12 : { town: 9 }[type] ?? 4 + (seed % 3)) : mn ? (capital ? 20 : { city: 15, port: 12, town: 10 }[type] ?? 4 + (seed % 3)) : bt ? (capital ? 22 : { city: 16, town: 11, castle: 7, tower: 6 }[type] ?? 5 + (seed % 3)) : hm ? (capital ? 22 : { city: 16, port: 14, town: 11, castle: 7, fishing: 5 }[type] ?? 5 + (seed % 3)) : gf ? (capital ? 22 : { city: 16, port: 14, town: 11, castle: 7, fishing: 5 }[type] ?? 5 + (seed % 3)) : ch ? (capital ? 20 : { city: 14, town: 10, castle: 7 }[type] ?? 5 + (seed % 3)) : hl ? (capital ? 22 : hr === 'kranz' ? { town: 13, castle: 9 }[type] ?? 10 : hr === 'alpine' ? 6 : hr === 'gnome' ? { town: 12, village: 5 + (seed % 3) }[type] ?? 6 : { town: 13, temple: 8, village: 5 + (seed % 3) }[type] ?? 6) : fv ? (capital ? 26 : fr === 'deep' ? { town: 14, castle: 9, village: 7 + (seed % 3) }[type] ?? 8 : fr === 'gnome' ? { town: 12, temple: 9, village: 6 + (seed % 3) }[type] ?? 7 : fr === 'human' ? { town: 13, castle: 7 }[type] ?? 7 : { town: 15, castle: 7, tower: 5, village: 6 + (seed % 3) }[type] ?? 6) : kr ? (capital ? 18 : { town: 9 + (seed % 6), port: 10 + (seed % 6), castle: 6, temple: 8, village: 6 + (seed % 3), fishing: 5 + (seed % 2), tower: 5 }[type]) : capital ? 22 + (seed % 8) : { city: 30 + (seed % 7), town: 10 + (seed % 9), port: 14 + (seed % 8), castra: 8 + (seed % 3), village: 7 + (seed % 3), fishing: 6 + (seed % 2), temple: 10, castle: 7, tower: 5 }[type]
      const gen = {
        size, walls: NORTH_NO_WALL.has(p.name) && type === 'town' && NORTH_VILLAGE[sn] ? 0 : fr === 'deep' || fr === 'gnome' || hr === 'kranz' || hr === 'dwarf' || hr === 'gnome' ? 0 : hr === 'alpine' ? 1 : capital ? 1 : ['village', 'fishing'].includes(type) ? 0 : type === 'town' ? (/стен/.test(text) || nest || seed % 3 === 0 ? 1 : 0) : 1,
        citadel: hr === 'kranz' ? 0 : capital || castra || nest || type === 'city' || type === 'castle' || (kr && seatOf) ? 1 : 0, plaza: ['village', 'fishing'].includes(type) ? 0 : 1, temple: type === 'castra' || (kr && !capital && type !== 'temple') ? 0 : 1, river: river ? 1 : 0,
        coast: coast ? 1 : 0, shantytown: !kr && !fv && !hl && (type === 'city' || capital) ? 1 : 0, greens: south ? (seed % 2) : seed % 4 === 0 ? 1 : 0
      }
      const extra = [...(/рудник|копи/.test(text) ? MINE : []), ...(sn === 'Корона Аргус' && /раб|невольн/.test(text) ? SLAVE : [])]
      const kalt = south === 'kal'
      const holy = CHURCH_STATES.includes(sn)
      const dry = bz ? (['city', 'port', 'town'].includes(type) ? pickN(BZ_DRY, 11, seed) : pickN(BZ_VILLAGE_DRY, 8, seed)) : nt ? (['city', 'port', 'town'].includes(type) ? pickN(NT_DRY, 11, seed) : pickN(NT_VILLAGE_DRY, 8, seed)) : gs ? (['city', 'port', 'town'].includes(type) ? pickN(GS_DRY, 11, seed) : pickN(GS_VILLAGE_DRY, 8, seed)) : uu ? (['city', 'port', 'town'].includes(type) ? pickN(UU_DRY, 11, seed) : pickN(UU_VILLAGE_DRY, 8, seed)) : ol ? (['city', 'town'].includes(type) ? pickN(OL_DRY, 11, seed) : pickN(OL_VILLAGE_DRY, 8, seed)) : el ? (['city', 'port', 'town'].includes(type) ? pickN(sv ? SV_DRY : EL_DRY, 11, seed) : pickN(sv ? SV_VILLAGE_DRY : EL_VILLAGE_DRY, 8, seed)) : cr ?(p.coastal || ['city', 'port', 'town', 'castle'].includes(type) ? pickN(CR_DRY, 11, seed) : pickN(CR_MINE_DRY, 8, seed)) : kg ? (['city', 'town'].includes(type) ? pickN(KG_DRY, 11, seed) : pickN(KG_VILLAGE_DRY, 8, seed)) : rd ? (['city', 'town', 'castle', 'port'].includes(type) ? pickN(RD_DRY, 11, seed) : pickN(RD_VILLAGE_DRY, 8, seed)) : pv ? (['city', 'town', 'castle', 'port'].includes(type) ? pickN(PV_DRY, 11, seed) : pickN(PV_VILLAGE_DRY, 8, seed)) : tw ? (['city', 'town', 'castle', 'port'].includes(type) ? pickN(TW_DRY, 11, seed) : pickN(TW_VILLAGE_DRY, 8, seed)) : fn ? (['city', 'town', 'castle', 'port'].includes(type) ? pickN(FN_DRY, 11, seed) : pickN(FN_VILLAGE_DRY, 8, seed)) : kj ? (['city', 'town', 'castle'].includes(type) ? pickN(KJ_DRY, 11, seed) : pickN(KJ_VILLAGE_DRY, 8, seed)) : ly ? (['city', 'town'].includes(type) ? pickN(LY_DRY, 11, seed) : pickN(LY_VILLAGE_DRY, 8, seed)) : tm ? (['city', 'town'].includes(type) ? pickN(TM_DRY, 11, seed) : pickN(TM_VILLAGE_DRY, 8, seed)) : obl ? pickN(OBL_DRY, 6, seed) : ky ? pickN(KY_DRY, ['city', 'port', 'town'].includes(type) ? 10 : 5, seed) : lrs ? pickN(LRS_DRY, ['city', 'port', 'town'].includes(type) ? 9 : 5, seed) : rh ? (['city', 'port', 'town', 'castle'].includes(type) ? pickN(RH_DRY, 9, seed) : pickN(RH_VILLAGE_DRY, 6, seed)) : kc ? (['city', 'port', 'town'].includes(type) ? pickN(KC_DRY, 10, seed) : pickN(KC_VILLAGE_DRY, 8, seed)) : mn ? (['city', 'port', 'town'].includes(type) ? pickN(MN_DRY, 11, seed) : pickN(MN_VILLAGE_DRY, 8, seed)) : bt ? (['city', 'port', 'town'].includes(type) ? pickN(BT_DRY, 11, seed) : pickN(BT_VILLAGE_DRY, 8, seed)) : hm ? (['city', 'port', 'town'].includes(type) ? pickN(HM_DRY, 11, seed) : pickN(HM_VILLAGE_DRY, 8, seed)) : gf ? (['city', 'port', 'town'].includes(type) ? pickN(GF_DRY, 11, seed) : pickN(GF_VILLAGE_DRY, 8, seed)) : ch ? (['city', 'town'].includes(type) ? pickN(CH_DRY, 11, seed) : pickN(NORSE_DRY, 10, seed)) : hl ? pickN(HL_DRY[hr], 11, seed) : fv ? pickN({ deep: FV_DEEP_DRY, dwarf: FV_DWARF_DRY, gnome: FV_GNOME_DRY, human: FV_HUMAN_DRY }[fr], 11, seed) : kr ? pickN(KREIT_DRY, 11, seed) : no ? pickN(NORSE_DRY, 11, seed) : ex ? pickN(EXILE_DRY, 11, seed) : sty ? pickN(STYRIA_DRY, 11, seed) : holy ? pickN(CHURCH_DRY, 11, seed) : south ? pickN(kalt ? KALT_DRY : SOUTH_DRY, 12, seed) : [...extra.slice(0, 1), ...pickN(DRY, 12, seed)]
      const wet = coast || river ? pickN(bz ? BZ_WET : nt ? NT_WET : gs ? GS_WET : uu ? UU_WET : ol ? OL_WET : el ? EL_WET : cr ? CR_WET : kg ? KG_WET : rd ? RD_WET : pv ? PV_WET : tw ? TW_WET : fn ? FN_WET : kj ? KJ_WET : ly ? LY_WET : tm ? TM_WET : rh ? RH_WET : kc ? KC_WET : mn ? MN_WET : bt ? BT_WET : hm ? HM_WET : gf ? GF_WET : ch ? CH_WET : hl ? HL_WET[hr] : fv ? FV_WET[fr] : kr ? KREIT_WET : no ? NORSE_WET : ex ? EXILE_WET : sty ? STYRIA_WET : holy ? CHURCH_WET : south ? (kalt ? KALT_WET : SOUTH_WET) : WET, coast ? (south ? 2 : 3) : 2, seed + 1).map((n) => `~${n}`) : []
      out.push({
        slug, name: p.name, province: p.name, state: sn, auto: true, grow: tuneNorth(sn, p, type, yugForm(growFor(gmaps, { x: capital ? capital.x : s.x, y: capital ? capital.y : s.y, type: ky && capital ? 'port' : type }, { capital: !!capital && !kc && !rh && !obl, text, terrain: p.terrain, coastal: p.coastal, seed }).grow, { sn, type, seed, coast: p.coastal, slug }), growFor(gmaps, { x: s.x, y: s.y, type: 'fishing' }, { capital: false, text, terrain: p.terrain, coastal: p.coastal, seed }).grow, gmaps), ...(fv ? { style: FV_STYLE[fr] } : {}), ...(hl ? { style: HL_STYLE[hr] } : {}), ...(ch ? { style: ['city', 'town'].includes(type) ? 'chea' : 'norse' } : {}), ...(cr ? { style: 'cray' } : {}), ...(gf ? { style: 'garef' } : {}), ...(hm ? { style: 'harn' } : {}), ...(ol ? { style: 'olek' } : {}), ...(uu ? { style: 'uuna' } : {}), ...(gs ? { style: 'gren' } : {}), ...(nt ? { style: 'ntow' } : {}), ...(bz ? { style: 'bezd' } : {}), ...(bt ? { style: 'bolet' } : {}), ...(mn ? { style: 'mgn' } : {}), ...(kc ? { style: 'krec' } : {}), ...(rh ? { style: 'reich' } : {}), ...(obl ? { style: 'oblv' } : {}), ...(ky ? { style: 'kaya' } : {}), ...(lrs ? { style: 'lrsv' } : {}), ...(tm ? { style: 'temer' } : {}), ...(rd ? { style: 'redan' } : {}), ...(pv ? { style: 'pavil' } : {}), ...(tw ? { style: 'tavar' } : {}), ...(fn ? { style: 'momit' } : {}), ...(kj ? { style: 'kagia' } : {}), ...(ly ? { style: 'lyria' } : {}), ...(kg ? { style: 'kogal' } : {}), ...(el ? { style: sv ? 'silva' : 'elf' } : {}),...(RESEED[slug] ? { seed: seed + RESEED[slug] } : {}), ...(holy ? { roof: MARBLE } : {}), ...(sty ? { roof: SLATE } : {}), ...(['village', 'fishing', 'castle', 'temple'].includes(type) ? { px: 1 } : {}), ...(capital ? { place: capital.id } : {}),
        forest: fr === 'deep' ? 0 : p.terrain === 2 ? 0.25 : 0.1, hills: p.terrain === 3 || undefined, rocky: p.terrain >= 4 || undefined,
        citadelName: bz ? (capital ? 'Чёрные ворота Колодца' : 'Дом старосты') : nt ? (capital ? 'Башня Магистра' : 'Казарма серых плащей') : gs ? (capital ? 'Дом союза' : type === 'castle' ? 'Береговая крепость' : ['city', 'port', 'town'].includes(type) ? 'Дом консула' : 'Дом старосты') : uu ? (capital ? 'Палата Ворот' : type === 'castle' ? 'Замок Ливен' : type === 'temple' ? 'Храм Дома Света' : type === 'tower' ? 'Дымовая башня' : ['city', 'port', 'town'].includes(type) ? 'Дом владетеля' : 'Дом старосты') : ol ? (capital ? 'Дом Эрэдама' : type === 'temple' ? 'Храм Элу' : ['city', 'town'].includes(type) ? 'Дом держателя сферы' : 'Дом старосты') : sv ? (capital ? 'Чертог Урожаев' : ['castle', 'tower'].includes(type) ? 'Застава Круга' : type === 'temple' ? 'Дом Матери' : 'Дом Опекуна') : el ? (capital ? 'Чертог Стража Корня' : ['castle', 'tower'].includes(type) ? 'Замок Каранора' : type === 'temple' ? 'Дом Света' : 'Дом старейшины') : cr ?(capital ? 'Адмиралтейство' : type === 'castle' ? 'Береговая цитадель' : ['city', 'port'].includes(type) ? 'Дом капитана порта' : 'Дом старшины') : kg ? (capital ? 'Сходная изба' : ['city', 'town'].includes(type) ? 'Дом десятского' : 'Дом старосты') : rd ? (capital ? 'Замок Реденов' : p.name === 'Грюнингард' ? 'Замок Мостовой стражи' : type === 'castle' ? 'Замок речной стражи' : ['city', 'town'].includes(type) ? 'Мытный дом' : 'Дом старосты') : pv ? (capital ? 'Дом Хранителя' : ['city', 'town'].includes(type) ? 'Консульский двор' : 'Дом старосты') : tw ? (capital ? 'Дворец из шестисот стволов' : type === 'port' ? 'Дом портового клейма' : ['city', 'town'].includes(type) ? 'Дом старейшин' : 'Дом старосты') : fn ? (capital ? 'Дом государя' : ['city', 'town'].includes(type) ? 'Дом вождя' : 'Дом старосты') : kj ? (capital ? 'Дом префекта у Семи ворот' : p.name === 'Верельвейлер' ? 'Замок Кагиев' : type === 'castle' ? 'Замок фогта' : ['city', 'town'].includes(type) ? 'Дом фогта' : 'Дом старосты') : ly ? (capital ? 'Дворец Герцога-Протектора' : ['castle', 'tower'].includes(type) ? 'Горная застава' : ['city', 'town'].includes(type) ? 'Дом Имён' : 'Дом старосты') : tm ? (capital ? 'Дом Порога' : p.name === 'Висинау' ? 'Дом Порога Ордена' : ['castle', 'tower'].includes(type) ? 'Застава Дружины Порога' : ['city', 'town'].includes(type) ? 'Дом хозяина' : 'Дом старосты') : obl ? (capital ? 'Аббатство Пиеция' : 'Приорат') : ky ? (capital ? 'Палаццо Каяя' : 'Вилла') : lrs ? (capital ? 'Дом Лозы' : 'Дом старшей сестры') : rh ? (capital ? 'Сожжённая комендатура' : p.name === 'Вальталь' ? 'Тюрьма Вальталь' : 'Вышка надзирателей') : kc ? (capital ? 'Княжий двор' : 'Изба старшей Матери') : mn ? (capital ? 'Дворец Двух Берегов' : p.name === 'Гливин' ? 'Двор Тихих клинков' : p.name === 'Фастинат' ? 'Великий Шпиль Наллы' : ['city', 'port', 'town'].includes(type) ? 'Дом господина' : 'Дом старосты') : bt ? (capital ? 'Королевский замок Бельфор' : p.name === 'Бал-Фойен' ? 'Замок Ордена Грифона' : p.name === 'Балфиера' ? 'Угольная палата Хальвейнов' : ['castle', 'tower'].includes(type) ? 'Башня Ордена Грифона' : ['city', 'town'].includes(type) ? 'Бургомистрат' : 'Дом старосты') : hm ? (capital ? 'Княжеский дворец' : p.name === 'Эшенхольм' ? 'Замок Эшенхольм' : type === 'castle' ? 'Замок' : ['city', 'port', 'town'].includes(type) ? 'Ратуша' : 'Дом старосты') : gf ? (capital ? 'Дворец Светоча' : p.name === 'Кирхберг' ? 'Собор Пламени' : type === 'castle' ? 'Замок Кольцевого войска' : ['city', 'port', 'town'].includes(type) ? 'Дворец князя' : 'Дом старосты') : ch ? (capital ? 'Соляная палата' : p.name === 'Гримбю' ? 'Дом Ротенфальк' : type === 'castle' ? 'Замок хоругви' : 'Дом старосты') : hl ? (capital ? 'Дворец Адлерхорнов' : p.name === 'Шнеевахт' ? 'Замок Шнееберг' : hr === 'kranz' ? 'Замок на вершине' : hr === 'alpine' ? 'Замок Горной стражи' : 'Дом бургграфа') : fv ? (capital ? 'Железный чертог' : fvClan ? `Чертог ${fvClan[1].replace('Клан ', 'клана ')}` : fvHouse ? fvHouse[1] : fvNoble ? `Замок ${fvNoble[1].replace('Дом ', 'Дома ')}` : fr === 'deep' ? 'Чертог старейшины' : fr === 'dwarf' ? 'Каменная твердыня' : fr === 'human' ? 'Баронский замок' : 'Дом старосты') : kr ? (capital ? 'Длинный дом Мальмгримов' : seatOf ? `Длинный дом ${seatOf}` : mine ? 'Рудничный борг' : type === 'castle' ? 'Борг' : 'Длинный дом хёвдинга') : no ? (capital ? 'Каменный круг' : seatOf ? `Длинный дом ${seatOf}` : type === 'castle' ? 'Борг' : 'Дом хёвдинга') : ex ? (capital ? 'Цитадель Ставки' : castra ? 'Кастра Последней клятвы' : type === 'castle' ? 'Имперская твердыня' : 'Комендатура') : man ? (capital ? 'Графский дворец' : p.name === 'Граднец' ? 'Цитадель Граднеца' : 'Замок кастеляна') : sty ? (capital ? 'Чёрный замок' : 'Замок кастеляна') : holy ? 'Соборный двор' : castra ? 'Кастра' : nest ? 'Замковая гора' : south ? (kalt ? 'Дом капитанов' : capital ? 'Палаццо' : 'Кастелло') : 'Замок',
        gen, districts: [...wet.slice(0, 1), ...dry.slice(0, 2), ...wet.slice(1), ...dry.slice(2)],
        landmarks: [
          ...(sv && capital ? [['Мать Нэнадор', 'landmark', 'plaza', 'Великая Мать месяца Ячори: ствол в шесть обхватов, крона выше башен. У её корней — Шнуровой столб: пять шнуров Опекунов, на них узлы-запреты.'], ['Чертог Урожаев', 'assembly', 'center', 'Здесь считают оброк плодами, а в Тихий лес собирается Совет Опекунов.'], ['Зал Корневого Ряда', 'castle', 'citadel', 'Под корнями Матери: Ряд сильвы говорит совет, а голос принадлежит Опекуну.']] : []),
          ...(sv && !capital && ['city', 'town'].includes(type) ? [['Малый отросток', 'landmark', 'plaza', 'Отросток Матери и Шнуровой столб: здесь Опекун вяжет запреты при трёх свидетелях.'], ['Дом Урожаев', 'assembly', 'center', 'Здесь считают оброк плодами.']] : []),
          ...(bz && capital ? [['Чёрные ворота', 'castle', 'citadel', 'Вход в Колодец: цепь и караул братьев.'], ['Площадь Жребия', 'landmark', 'plaza', 'Здесь выстраиваются родители перед Спуском.'], ['Склады чёрного камня', 'assembly', 'center', 'Чёрный базальт, что идёт к кузнецам Империи.']] : []),
          ...(nt && capital ? [['Площадь Испытаний', 'landmark', 'plaza', 'Здесь вывешивают баллы Великого испытания.'], ['Нижняя библиотека', 'assembly', 'center', 'Три зала у подножия Башни.'], ['Башня Магистра', 'castle', 'citadel', 'Двенадцать ярусов-кафедр; верхний — Магистр и Хранитель Ключа.']] : []),
          ...(gs && capital ? [['Дом союза', 'assembly', 'center', 'Казна, арсенал и архив союза — при любом держателе Стяга.'], ['Арсенал', 'castle', 'citadel', 'Метательные машины плавучих крепостей.'], ['Храм Дома Света', 'temple', 'temple', 'Белый храм над гаванью.']] : []),
          ...(gs && !capital && ['city', 'port', 'town'].includes(type) ? [['Дом консула', 'assembly', 'center', 'Здесь держат Стяг, когда приходит очередь полиса.'], ['Храм Дома Света', 'temple', 'temple', 'Храм с каменным дельфином у входа.']] : []),
          ...(uu && capital ? [['Палата Ворот', 'assembly', 'center', 'Здесь хранится Книга Дымов и собирается Совет Ворот.'], ['Храм Дома Света', 'temple', 'temple', 'Свеча Дороги горит здесь в День Ворот.'], ['Двор Ключников', 'castle', 'citadel', 'Стража Ворот и сборщики дымовой подати.']] : []),
          ...(uu && !capital && ['city', 'port', 'town'].includes(type) ? [['Дом владетеля', 'assembly', 'center', 'Сюда в День Ворот приносят горшки с углями.'], ['Храм Дома Света', 'temple', 'temple', 'Каменный храм с высокой трубой-колокольней.']] : []),
          ...(ol && capital ? [['Дом Эрэдама', 'castle', 'citadel', 'Бревенчатые палаты рода Тэйдэр; девять сфер-глаз стоят в зале на подставках.'], ['Белый храм Элу', 'temple', 'temple', 'Храм на скале над городом, у входа — старый Тулакрол Казни.'], ['Дом Нити', 'assembly', 'center', 'Сюда жрецы Кайри приносят узлы нерешённых жалоб.']] : []),
          ...(ol && !capital && ['city', 'town'].includes(type) ? [['Храм Элу', 'temple', 'temple', 'Белёный храм с Тулакролом во дворе.'], ['Площадь фургонов', 'landmark', 'plaza', 'Здесь ставят шатёр труппа, когда приезжает.']] : []),
          ...(ol && ['village', 'fishing'].includes(type) ? [['Тулакрол', 'landmark', 'plaza', 'Молодое дерево с вечнокрасными лепестками у околицы.']] : []),
          ...(el0 && capital ? [['Серебряная Ива', 'landmark', 'plaza', 'Живая Ива с двенадцатью ветвями Домов: пока зелены пять, мандат Стража Корня законен.'], ['Чертог Счётчиков', 'assembly', 'center', 'Здесь жрецы Дома Света в Ночь Листопада решают, какая ветвь засохла.'], ['Храм Света', 'temple', 'temple', 'Главный храм Дома Света; здесь хранится Книга Побегов.'], ['Казармы Каранора', 'castle', 'citadel', 'Хранители Стены отчаяния и армия Стража Корня.']] : []),
          ...(el0 && !capital && ['city', 'port', 'town'].includes(type) ? [['Малая Ива', 'landmark', 'plaza', 'Побег Серебряной Ивы: у него приносят обеты и считают знаки года.'], ['Дом Песни', 'assembly', 'center', 'Здесь поют Корневую песнь и собирается совет старейшин.']] : []),
          ...(el0 && type === 'castle' ? [['Замок Каранора', 'castle', 'citadel', 'Застава хранителей Стены.']] : []),
          ...(capital && sty ? [['Чёрный замок', 'castle', 'citadel', 'Здесь живёт граф Конрад и заседает Ночной совет.'], ['Немая палата', 'assembly', 'center', 'Канцелярия его сиятельства: сюда не заходят по своей воле.'], ['Вексельный дом', 'landmark', 'big', 'Банк Штирии — прикрытие Ночного рынка.'], ['Ночной рынок', 'landmark', 'plaza', 'Ночной ряд: при свечах и в масках.']] : []),
          ...(no && capital ? [['Каменный круг', 'assembly', 'center', 'Девять камней Седых и Щит Хьяльмара: здесь выбирают конунга и бьются за него.'], ['Скала закона', 'landmark', 'edge', 'Отсюда законоговоритель говорит треть неписаных законов севера.'], ['Длинный дом хускарлов', 'castle', 'citadel', 'Дружина Круга, которая держит тингмир.']] : []),
          ...(kg && capital ? [['Сходная изба', 'assembly', 'center', 'Здесь раз в год собираются шестьдесят Достойных.'], ['Сходный камень', 'landmark', 'plaza', 'Камень, с которого говорят; протёрт ступнями.'], ['Хранилище Бирок', 'landmark', 'big', 'Половины всех слов о Достойных.'], ['Суд Села', 'landmark', 'edge', 'Суд под старым дубом.'], ['Общий Котёл', 'landmark', 'water', 'Хлеб и похлёбка для всех.']] : []),
          ...(kg && p.name === 'Мёльн' ? [['Кузницы Мёльна', 'landmark', 'big', 'Копья для Дружины, без платы.'], ['Сходная изба', 'assembly', 'center', 'Дом городского Схода.']] : []),
          ...(kg && p.name === 'Хмельнц' ? [['Хмельные склады', 'landmark', 'big', 'Хмель на три границы.'], ['Сходная изба', 'assembly', 'center', 'Дом городского Схода.']] : []),
          ...(kg && p.name === 'Нюнех' ? [['Дозор Нюнеха', 'tower', 'edge', 'Сигнальные столбы на границе с Республикой.'], ['Сходная изба', 'assembly', 'center', 'Дом городского Схода.']] : []),
          ...(kg && !capital && !['Мёльн', 'Хмельнц', 'Нюнех'].includes(p.name) && type === 'town' ? [['Сходная изба', 'assembly', 'center', 'Дом местного Схода.']] : []),
          ...(rd && capital ? [['Замок Реденов', 'castle', 'citadel', 'Белая башня короля над Королевским мостом.'], ['Звёздный собор', 'temple', 'temple', 'Купол открыт к небу: здесь ведут Звёздную книгу.'], ['Дом Клятвы', 'assembly', 'center', 'Пять раз в год король клянётся здесь пятерым Мостовым.'], ['Мельница Мюльнеров', 'landmark', 'water', 'Мельница на быке Королевского моста.'], ['Пропускная будка', 'landmark', 'gate', 'Белые пропуска для нелюдей.']] : []),
          ...(rd && p.name === 'Нойбрюк' ? [['Мост в девять пролётов', 'landmark', 'river', 'Имперский каменный мост 420 г.'], ['Колокол Паромного братства', 'assembly', 'center', 'Звонит, когда закрывают мост.'], ['Склады Ланц', 'landmark', 'big', 'Весы на цепях и три языка.']] : []),
          ...(rd && p.name === 'Оксенау' ? [['Бычий брод', 'landmark', 'water', 'Мелкий брод и плотина.'], ['Красильни', 'landmark', 'edge', 'Синие ручьи от вайды.']] : []),
          ...(rd && p.name === 'Грюнингард' ? [['Палата белых пропусков', 'assembly', 'center', 'Наследница Мостовой инквизиции.'], ['Башня слепого магистра', 'tower', 'edge', 'Здесь живёт Ульрих Кляйн.']] : []),
          ...(pv && capital ? [['Сонное Хранилище', 'landmark', 'plaza', 'Низкое здание с двумя замками: золотой запас Павильона.'], ['Дом Хранителя', 'assembly', 'center', 'Здесь Натен Россо Сен объявляет Грёзы.'], ['Нотный двор', 'landmark', 'big', 'Школа музыки и склад посольских даров.'], ['Казармы Патруля', 'castle', 'citadel', 'Конные дозоры Павильона.'], ['Храм Света', 'temple', 'temple', 'Семь свечей — семь окон.']] : []),
          ...(pv && !capital && ['city', 'town'].includes(type) ? [['Консульский двор', 'assembly', 'center', 'Здесь консул принимает купцов под защиту Павильона.']] : []),
          ...(tw && capital ? [['Палата Паёв', 'assembly', 'center', 'Здесь лежит Лесная книга на сто паёв.'], ['Дворец из шестисот стволов', 'castle', 'citadel', 'Самый высокий дом Таварвайта.'], ['Лесной храм', 'temple', 'temple', 'Дом Света из тисовых брёвен.'], ['Контора Каяя', 'landmark', 'big', 'Расписки на заложенные паи.']] : []),
          ...(tw && p.name === 'Брукельрит' ? [['Хлебный причал', 'landmark', 'water', 'Сюда идут баржи из Харнмарка.'], ['Склады смолы', 'landmark', 'big', 'Смола и дёготь на Каяя.']] : []),
          ...(tw && !capital && ['city', 'town'].includes(type) && p.name !== 'Брукельрит' ? [['Дом старейшин', 'assembly', 'center', 'Здесь читают выписку из Лесной книги.']] : []),
          ...(fn && capital ? [['Гряда Великанов', 'landmark', 'plaza', 'Девять ниш в скале: по камню от каждого племени.'], ['Дом государя', 'castle', 'citadel', 'Здесь живёт Минамото-но-Исо.'], ['Зал четырёх старейшин', 'assembly', 'center', 'Четыре кресла, четыре веера.'], ['Дом Хранителя', 'landmark', 'big', 'Босой Хранитель касается камней палочкой.']] : []),
          ...(fn && !capital && ['city', 'town'].includes(type) ? [['Дом вождя', 'assembly', 'center', 'Здесь вождь племени слушает весть с Гряды.']] : []),
          ...(kj && capital ? [['Семь ворот', 'landmark', 'plaza', 'Имперская таможня с семью арками: здесь продают трон и считают взносы.'], ['Ценовая палата', 'assembly', 'center', 'Меняльная контора Векслеров: залоги и Ценовая книга.'], ['Капелла Ворот', 'temple', 'temple', 'На стене — свинцовые бирки с ценой каждого императора.'], ['Казармы Багряной гвардии', 'castle', 'citadel', 'Полторы тысячи копий в багряных плащах.'], ['Контора Каяя', 'landmark', 'big', 'Расписки трёх императоров.']] : []),
          ...(kj && p.name === 'Штайнеррит' ? [['Ворота Торга', 'landmark', 'plaza', 'Отмар поставил их в 1009 г. выше городской стены.'], ['Каменоломни Штайнов', 'landmark', 'edge', 'Ступени серых карьеров; в залоге у Каяя.']] : []),
          ...(kj && p.name === 'Верельвейлер' ? [['Замок Кагиев', 'castle', 'citadel', 'Здесь живёт Гай Кагий; в погребе собираются «Сыновья Легата».'], ['Меняльные ряды', 'landmark', 'plaza', 'Лавки Векслеров и дом Дитмара Ланга.']] : []),
          ...(ly && capital ? [['Дворец Герцога-Протектора', 'assembly', 'center', 'Здесь живёт Гай VII Юний Темпест и принимаются решения Сбора.'], ['Стена Трёх Тысяч', 'landmark', 'plaza', 'Мраморная Стена с тремя тысячами табличек; обратная сторона закрыта кладкой.'], ['Храм Имён', 'temple', 'temple', 'Здесь зажигают и гасят таблички.'], ['Суд Чести', 'assembly', 'big', 'Цензоры, что вычёркивают Имена.'], ['Казармы Когорты', 'castle', 'citadel', 'Три тысячи красных плащей.']] : []),
          ...(ly && p.name === 'Айзанх' ? [['Дом Сервилиев', 'landmark', 'big', 'Торговый дворец вписанных откупщиков.'], ['Винный рынок', 'landmark', 'plaza', 'Рынок Помпониев и Сервилиев.']] : []),
          ...(ly && p.name === 'Медиволанум' ? [['Поле Тишины', 'landmark', 'plaza', 'Место резни дворфов; в День Тишины здесь никто не говорит.'], ['Храм Памяти', 'temple', 'temple', 'Культ Имён и тишина.']] : []),
          ...(ly && !capital && !['Айзанх', 'Медиволанум'].includes(p.name) && ['city', 'town', 'castle'].includes(type) ? [['Дом Имён', 'landmark', 'plaza', 'Стена с табличками местных родов.'], ['Старая кладка', 'landmark', 'big', 'Дворфийский фундамент крепости.']] : []),
          ...(tm && capital ? [['Дом Порога', 'assembly', 'center', 'Здесь заседает Совет Пяти Ключей и лежит Книга Крова.'], ['Дверь Фольтеста', 'landmark', 'big', 'Дубовая дверь первого приюта, без замка.'], ['Очаг Крова', 'landmark', 'plaza', 'Зал с открытой дверью и печной башней: здесь всегда накрыт стол просящим.'], ['Дружинный двор', 'castle', 'citadel', 'Казармы Дружины Порога.']] : []),
          ...(tm && p.name === 'Дориан' ? [['Очаг Дориана', 'landmark', 'plaza', 'Зал дома Дориан с топором на воротах.'], ['Ярмарочный двор', 'landmark', 'big', 'Три ярмарки в год: лес, соль, хмель.']] : []),
          ...(tm && p.name === 'Бренна' ? [['Ратуша с цепью', 'assembly', 'center', 'На ратуше висит порванная цепь дома Бренна.'], ['Очаг Бренны', 'landmark', 'plaza', 'Зал, дверь которого не открыта королю.'], ['Кузницы Бренны', 'landmark', 'edge', 'Тёмные дома кузнецов, потомков кандальных.']] : []),
          ...(tm && p.name === 'Висинау' ? [['Храм Висинау', 'temple', 'temple', 'Ворота без створок и приюты на каждом углу.']] : []),
          ...(tm && !capital && !['Дориан', 'Бренна', 'Висинау'].includes(p.name) && ['city', 'town'].includes(type) ? [['Очаг Крова', 'landmark', 'plaza', 'Печная башня и открытая дверь: здесь дают кров.'], ['Дом хозяина', 'landmark', 'big', 'Резиденция хозяина этих земель.']] : []),
          ...(gf && capital ? [['Дворец Светоча', 'assembly', 'center', 'Здесь висит Светоч, и страна правится отсюда, пока фонарь в Орхайме.'], ['Пфандхаус Хельмбрехт', 'landmark', 'big', 'Банк, что берёт в залог очереди на Светоч.'], ['Причалы Орхайма', 'landmark', 'water', 'Единственный порт Княжеств.'], ['Светочная башня', 'tower', 'plaza', 'Фонарная башня над площадью: огонь видно с моря.']] : []),
          ...(gf && p.name === 'Кирхберг' ? [['Собор Пламени', 'temple', 'temple', 'Здесь горит алтарное Пламя, от которого зажигают Светоч.'], ['Цепная канцелярия', 'assembly', 'center', 'Хартия Светоча, Цепная книга залогов, свечи отвода.'], ['Дом Хранителей', 'landmark', 'big', 'Серые рясы с золотым пламенем.']] : []),
          ...(gf && p.name === 'Зигштейн' ? [['Светочная башня Ульриха', 'tower', 'plaza', 'Поставлена Пламенником ещё при первом круге.'], ['Казармы копейщиков', 'castle', 'citadel', 'Лучшие копья Кольцевого войска.']] : []),
          ...(gf && p.name === 'Корерберг' ? [['Затопленная шахта', 'landmark', 'big', 'Главную шахту залило в 1005 г.'], ['Плавильни Корера', 'landmark', 'edge', 'Дымы над городом.']] : []),
          ...(gf && p.name === 'Ландштадт' ? [['Белая башня Ландштадта', 'tower', 'plaza', 'Знак дома Ландштадт и монополии на соль.'], ['Купеческие дворы', 'landmark', 'big', 'Караваны Фарвола, Гренинсворда и Орхайма.']] : []),
          ...(gf && !capital && !['Кирхберг', 'Зигштейн', 'Корерберг', 'Ландштадт'].includes(p.name) && ['city', 'port', 'town'].includes(type) ? [['Светочная башня', 'tower', 'plaza', 'Огонь здесь зажигают в Ночь Передачи.'], ['Дом князя', 'landmark', 'big', 'Резиденция князя этого округа.']] : []),
          ...(hm && capital ? [['Разрядная палата', 'assembly', 'center', 'Здесь хранится Разрядная книга и раз в год сидит суд о местах; над дверью шесть шестов со знамёнами Домов.'], ['Белая башня Харнов', 'tower', 'plaza', 'Башня княжеского Дома над красной черепицей.'], ['Ратуша Ройвенов', 'landmark', 'big', 'Бывшая ратуша князей Ройвена; в ней теперь заседает Совет Пяти Домов.'], ['Причал Орельберга', 'landmark', 'water', 'Речная пристань столицы.']] : []),
          ...(hm && !capital && ['city', 'port', 'town'].includes(type) ? [['Родовой замок', 'castle', 'citadel', 'Гнездо Дома; на башне знамя, и все знают, на какой ступени книги стоит его хозяин.'], ['Церковь Дома Света', 'temple', 'temple', 'Белая церковь с шатровой колокольней.']] : []),
          ...(obl && capital ? [['Аббатство', 'temple', 'center', 'Двор без звука и келья аббата под медной звездой.'], ['Ворота некрополя', 'landmark', 'edge', 'Спуск в девять ярусов галерей.']] : []),
          ...(ky && capital ? [['Большой банк', 'assembly', 'center', 'Золотой купол: подвалы казны и стол Ночи Карт.'], ['Палаццо Каяя', 'castle', 'citadel', 'Личная резиденция семьи.'], ['Меняльный двор', 'landmark', 'water', 'Векселя всего континента.']] : []),
          ...(lrs && capital ? [['Дом Лозы', 'temple', 'center', 'Мать-обитель Сестёр Лозы под виноградной перголой.'], ['Контора Каяя', 'assembly', 'water', 'Золотой ключ на набережной.']] : []),
          ...(rh && capital ? [['Пустой трон', 'landmark', 'center', 'Каменный трон Императора под открытым небом.'], ['Двор писарей', 'assembly', 'plaza', 'Здесь читают Книгу Сроков.']] : []),
          ...(rh && p.name === 'Вальталь' ? [['Тюрьма Вальталь', 'castle', 'citadel', 'Три кольца стен и вскрытые камеры.']] : []),
          ...(kc && capital ? [['Терем Матерей', 'assembly', 'center', 'Пять ярусов галерей: Матери по старшинству, наверху — покрывало и Пояс.'], ['Княжий двор', 'castle', 'citadel', 'Двор князя Мешко у торга.'], ['Пепелище церкви', 'temple', 'temple', 'Церковь, сгоревшая с книгами в 977 г.']] : []),
          ...(kc && type === 'village' ? [['Изба старшей Матери', 'landmark', 'center', 'Лучшее место у печи — самой старой.']] : []),
          ...(mn && capital ? [['Дворец Двух Берегов', 'castle', 'citadel', 'Дом Оттект на западном берегу: светлый камень, лиловые крыши-рога.'], ['Шпиль Наллы', 'temple', 'center', 'Витой чёрный шпиль из камней снесённого храма Света.'], ['Плита Клятвы', 'landmark', 'water', 'Обсидиановая плита Тридцати Трёх на острове Союза.']] : []),
          ...(mn && !capital && ['city', 'port', 'town'].includes(type) ? [['Шпиль Наллы', 'temple', 'temple', 'Чёрный шпиль с лиловым огнём.'], ['Дом подати', 'assembly', 'plaza', 'Здесь Полутени принимают Тёмную подать.']] : []),
          ...(mn && type === 'village' ? [['Шпиль Наллы', 'temple', 'temple', 'Малый шпиль на месте церкви Света.']] : []),
          ...(bt && capital ? [['Огненный собор', 'temple', 'center', 'Чаша Вечного Огня под куполом и Галерея Предков: тридцать статуй королей, три — лицом к стене.'], ['Королевский замок', 'castle', 'citadel', 'Замок Белморов: красный огонь на белом над воротами, оранжево-синий стяг с грифоном на башне.'], ['Чёрное крыло Инквизиции', 'assembly', 'plaza', 'Палата Сверки и тюрьма Инквизиции; здесь заседает Пепельный суд.']] : []),
          ...(bt && !capital && p.name === 'Бал-Фойен' ? [['Замок Ордена Грифона', 'castle', 'citadel', 'Казармы и кузни лат Ордена Грифона.'], ['Ристалище', 'landmark', 'edge', 'Турнир идёт каждый месяц.'], ['Храм Огня', 'temple', 'temple', 'Здесь в 977 г. уцелела лампада, от которой зажгли Вечный Огонь.']] : []),
          ...(bt && !capital && p.name === 'Балфиера' ? [['Угольная палата Хальвейнов', 'assembly', 'plaza', 'Контора угольной монополии: каждый мешок помечен чёрным комом.'], ['Суконный двор', 'landmark', 'ring', 'Цеховая палата суконщиков.'], ['Храм Огня', 'temple', 'temple', 'Каменный храм с Пламенником.']] : []),
          ...(bt && !capital && type === 'town' ? [['Храм Огня', 'temple', 'temple', 'Каменный храм с жаровней на башне.'], ['Пост Инквизиции', 'assembly', 'plaza', 'Три брата в чёрных плащах и золотых полумасках.']] : []),
          ...(bt && type === 'village' ? [['Пламенник', 'temple', 'temple', 'Каменный столб с жаровней: на закате здесь объявляют Час Очага.']] : []),
          ...(hm && type === 'village' ? [['Церковь Дома Света', 'temple', 'temple', 'Белая церковь с шатровой колокольней.']] : []),
          ...(gf && ['village'].includes(type) ? [['Часовня Пламени', 'temple', 'temple', 'Медный фонарик над дверью.']] : []),
          ...(cr && capital ? [['Адмиралтейство', 'assembly', 'center', 'Штаб флота: пол-карта побережья, список выслуги, зал Коллегии Флагов.'], ['Дом Вымпелов', 'landmark', 'big', 'Зал пятисот знамён великих семей.'], ['Маячный Собор', 'temple', 'temple', 'Главный храм Церкви Маяка с неугасимым огнём Дома Света.'], ['Большой док', 'landmark', 'water', 'Сухой док Мадлен ван Хофдейк: здесь строят линейные корабли.'], ['Рейдовая башня', 'tower', 'edge', 'С неё видно весь рейд, где избирают Верховного адмирала.']] : []),
          ...(cr && !capital && ['city', 'port', 'town'].includes(type) ? [['Верфь', 'landmark', 'water', 'Здесь строят и чинят корабли Лиги.'], ['Маяк', 'tower', 'edge', 'Огонь Лаэнтара Маячника: зажигают каждый вечер.'], ['Канатный двор', 'landmark', 'big', 'Пеньковые канаты и паруса для флота.']] : []),
          ...(cr && type === 'village' && !p.coastal ? [['Вход в штольню', 'landmark', 'big', 'Рудник: добыча уходит вниз к берегу.']] : []),
          ...(ch && capital ? [['Соляная палата', 'assembly', 'center', 'Здесь заседает Совет Двадцати; медная урна, двадцать кресел и меч Ингвара на столе.'], ['Счётный ряд', 'landmark', 'big', 'Улица банков: Счётный дом Ланца, «Тихий час» Мёрков, менялы.'], ['Банк «Тихий час»', 'landmark', 'plaza', 'Самые дешёвые ссуды на севере; свет в окнах горит за полночь.'], ['Вход в Исагардские копи', 'landmark', 'edge', 'Соляные штольни под городом.'], ['Казармы Исагардской хоругви', 'landmark', 'gate', 'Штаб генерала Ингвара Стального.']] : []),
          ...(ch && p.name === 'Гримбю' ? [['Дом судов', 'assembly', 'center', 'Здесь соляным судьёй служил Эйнар Свеннсон.'], ['Штаб Гримбюской хоругви', 'landmark', 'gate', 'Казармы, конюшни, плац.']] : []),
          ...(ch && p.name === 'Хафаторп' ? [['Весы Брекке', 'landmark', 'plaza', 'Огромные весы, на которых взвешивают шкуры перед караваном.']] : []),
          ...(ch && p.name === 'Тролехольм' ? [['Трактир «Белый шар»', 'landmark', 'plaza', 'После каждой урны первому, кто назовёт протектора, ставят выпивку.']] : []),
          ...(hl && capital ? [['Дворец Адлерхорнов', 'castle', 'ring', 'Двор князя Максимилиана; его очаг — на самой вершине, выше Храма.'], ['Храм на Вершине', 'temple', 'ring', 'Огонь Дома Света и Вечерний колокол.'], ['Солнечная галерея', 'assembly', 'ring', 'Здесь заседает Совет Венца и голосуют высотой.'], ['Верхняя станция Ворота', 'landmark', 'edge', 'Колёса и ключи Великого Ворота; Ключники Шнеебергов.'], ['Ступени', 'landmark', 'gate', 'Две тысячи ступеней вниз, семь ворот.']] : []),
          ...(hl && p.name === 'Вайсхорн' ? [['Белый Ворот', 'landmark', 'edge', 'Мраморные глыбы с Белой стены.'], ['Башня заложников', 'tower', 'ring', 'Здесь держат подгорников, взятых в 1002 г.']] : []),
          ...(hl && p.name === 'Шнеевахт' ? [['Склад канатов', 'landmark', 'big', 'Запасные канаты и колёса Великого Ворота.']] : []),
          ...(hl && p.name === 'Ул-Зум' ? [['Колокол жалобы', 'landmark', 'plaza', 'Раз в год здесь можно ударить в колокол — и с Венца спустится судья.'], ['Двор Тальмаров', 'landmark', 'big', 'Опущенный дом живёт здесь с 1004 г.'], ['Нижняя станция', 'landmark', 'edge', 'Отсюда руда уходит наверх Великим Воротом.']] : []),
          ...(hl && p.name === 'Грунзум' ? [['Колёсные мастерские', 'landmark', 'big', 'Здесь куют оси и канаты для Ворота.'], ['Дом Братства Ворота', 'assembly', 'center', 'Старшина Квирин Шпуле.']] : []),
          ...(hl && p.name === 'Грун-Зум' ? [['Горн Нижнего света', 'temple', 'temple', 'Главный храм Магнуса у подгорников.']] : []),
          ...(fv && capital ? [['Железный чертог', 'castle', 'citadel', 'Дворец рода Железных: здесь живёт Первый Молот Гилдартс.'], ['Зал Свода', 'assembly', 'center', 'Шестьдесят одно каменное кресло Совета Свода.'], ['Нижние врата', 'landmark', 'edge', 'За ними — Глубь; здесь стоит Глубинный Дозор.'], ['Стена павших', 'landmark', 'plaza', 'Имена воинов Дозора, павших у Нижних врат и в Чёрном Своде.'], ['Палата Печатей', 'landmark', 'big', 'Здесь записывают каждое изобретение лиги и хранят печати машин.']] : []),
          ...(fv && p.name === 'Азг-Кар' ? [['Наковальня Магнуса', 'temple', 'temple', 'Святыня лиги: на ней куют Железный молот.'], ['Великие горны Азга', 'landmark', 'big', 'Сотни горнов клана Азг.']] : []),
          ...(fv && p.name === 'Хаэ-Бад' ? [['Фьяльские ворота', 'landmark', 'gate', 'Главные ворота лиги: дальше — только с привратной грамотой.'], ['Контора Тиббальдов', 'landmark', 'big', 'Весы, грамоты и пошлины.'], ['Ярмарка', 'landmark', 'plaza', 'Серебро, сталь и гномьи часы.']] : []),
          ...(fv && p.name === 'Барак-Ази' ? [['Привратный горн', 'temple', 'temple', 'Храм Магнуса у Гарефордских ворот: горновые благословляют караваны.'], ['Гарефордские ворота', 'landmark', 'gate', 'Лес, рыба и кожи Гарефорда.']] : []),
          ...(fv && p.name === 'Кхаз-Адор' ? [['Зонгауские ворота', 'landmark', 'gate', 'Хлеб, соль, вино. Пошлина — Скамье Поверхности.']] : []),
          ...(fv && p.name === 'Грондгунд' ? [['Большой насос', 'landmark', 'big', 'Машина Ниммо Брасселя; без неё Гронд утонет за неделю.']] : []),
          ...(fv && p.name === 'Кхаз-Гунд' ? [['Спуск в Слепые штольни', 'landmark', 'edge', 'Запечатан Хельгой Дургн в 1010 г.'], ['Дом Красной лампы', 'assembly', 'center', 'Здесь собирается братство рудокопов.']] : []),
          ...(fv && fvClan && !capital ? [[`Чертог ${fvClan[1].replace('Клан ', 'клана ')}`, 'castle', 'citadel', 'Родовой чертог одного из Семи Щитов.']] : []),
          ...(fv && fvHouse ? [[fvHouse[1], 'castle', 'big', 'Усадьба одной из Пяти Шестерён: дом, мастерские, контора.']] : []),
          ...(kr && capital ? [['Длинный дом Мальмгримов', 'castle', 'citadel', 'Серебряный престол: здесь живёт ярл над Жилами и пирует Серебряный хирд.'], ['Волчий дом', 'landmark', 'big', 'Здесь вместе растут наречённые дети ярла — будущие враги.'], ['Серебряная казна', 'landmark', 'edge', 'Казна в скале под охраной хирда; ключи у матери ярла.'], ['Плавильни', 'landmark', 'big', 'Здесь серебро жилы становится креитской маркой.']] : []),
          ...(kr && seatOf ? [[`Длинный дом ${seatOf}`, 'castle', 'citadel', 'Пиршественный зал хёвдинга: сердце этта, его дружина и его жильные жёны.']] : []),
          ...(kr && p.name === 'Гримстад' ? [['Вход в Сердце Жилы', 'landmark', 'big', 'Самая богатая серебряная штольня континента. Ниже всех — Тихая штольня.'], ['Бараки трэлей', 'landmark', 'edge', 'Здесь спят те, кого отдали жиле.']] : []),
          ...(kr && mine && p.name !== 'Гримстад' ? [['Вход в штольню', 'landmark', 'big', 'Серебряная штольня, где работают трэли.']] : []),
          ...(kr && p.name === 'Кьярдален' ? [['Дом Слушающих', 'temple', 'temple', 'Хоф шаманов жилы на древних руинах; под ним — Подгорный престол.']] : []),
          ...(kr && p.name === 'Эйдфелль' ? [['Драккары Морских псов', 'landmark', 'water', 'Двенадцать драккаров Аслака Морского Пса.']] : []),
          ...(kr && p.name === 'Гунахольм' ? [['Солёный тинг', 'assembly', 'center', 'Тинг южных фьордов; в Жатву здесь не действует тингмир.']] : []),
          ...(no && seatOf ? [[`Длинный дом ${seatOf}`, 'castle', 'citadel', 'Пиршественный зал хёвдинга и сердце великого клана.']] : []),
          ...(no && p.name === 'Ётеланд' ? [['Меховой торг', 'landmark', 'big', 'Меха, железо и лес уходят отсюда на юг.']] : []),
          ...(no && p.name === 'Сигравик' ? [['Верфи ледунга', 'landmark', 'water', 'Здесь строят драккары для всех кланов.']] : []),
          ...(no && p.name === 'Ётфьорд' ? [['Китовый причал', 'landmark', 'water', 'Отсюда драккары Китов уходят на восток.']] : []),
          ...(no && p.name === 'Вагефелль' ? [['Курганы конунгов', 'landmark', 'edge', 'Ладейные курганы Торвальда и Ульфа.']] : []),
          ...(no && p.name === 'Сваребю' ? [['Вход в Гарские копи', 'landmark', 'big', 'Штольни Империи гор; в нижних живут дварфы.']] : []),
          ...(ex && capital ? [['Зал Пустого трона', 'assembly', 'center', 'Здесь собирается Сабельная ставка перед троном, на который никто не садится.'], ['Цитадель Ставки', 'castle', 'citadel', 'Казармы Ледяной гвардии и покои местоблюстителя.'], ['Знаменная вышка Люция', 'tower', 'edge', 'На ней поднимают чёрного дракона на алом в день Смотра сабель.'], ['Казармы Ледяной гвардии', 'landmark', 'big', 'Белые плащи поверх алых мундиров.']] : []),
          ...(ex && p.name === 'Бругард' ? [['Оружейные склады Ледяного арсенала', 'landmark', 'big', 'Мечи, щиты и арбалеты старых имперских складов, вырубленных в скале.'], ['Имперская башня', 'tower', 'edge', 'Над ярусами горного города.']] : []),
          ...(ex && p.name === 'Гримланд' ? [['Склады Двора добычи', 'landmark', 'water', 'Сюда свозят всё, что взято в набегах.'], ['Верфи набегов', 'landmark', 'water', 'Здесь строят и чинят набеговые корабли.']] : []),
          ...(ex && type === 'castle' ? [['Имперская твердыня', 'castle', 'citadel', 'Старая крепость Империи, занятая изгнанниками в 980 г.'], ['Казармы гарнизона', 'landmark', 'big', 'Гарнизон Ставки.']] : []),
          ...(man && p.name === 'Ним' ? [['Дом принятых', 'assembly', 'center', 'Сюда едут те, кому нельзя жить в Республике и не хочется жить при совете.']] : []),
          ...(man && p.name === 'Нарни' ? [['Амбары Нарни', 'landmark', 'big', 'Запасы зерна, которыми кормятся все принятые графства.']] : []),
          ...(man && p.name === 'Граднец' ? [['Цитадель Граднеца', 'castle', 'citadel', 'Штаб Графской стражи и капитан Север Орнибуций.'], ['Казармы Графской стражи', 'landmark', 'edge', 'Устав и выучка здесь взяты у старых легионов.'], ['Склады Граднеца', 'landmark', 'big', 'На бумаге здесь хранится соль и овечья шерсть.']] : []),
          ...(capital && man ? [['Графский дворец', 'castle', 'citadel', 'Здесь живёт граф Жан Наний и заседает Совет Десяти.'], ['Мангенский собор', 'temple', 'temple', 'Построен при Гийоме Постном; здесь Лавиния Орнибуция приняла первых беженцев.'], ['Вторая канцелярия', 'landmark', 'center', 'На вывеске архив; о том, что внутри, не спрашивают.']] : []),
          ...(capital && !sty && !man && !ex && !no && !kr && !fv && !hl && !ch && !cr && !gf && !hm && !ol && !uu && !gs && !nt && !bz && !bt && !mn && !kc && !rh && !obl && !ky && !lrs && !tm && !ly && !kj && !fn && !tw && !pv && !rd && !kg && !el ? (() => { const r = SOUTH.find((x) => x.key === south); return [[r.hall.split(',')[0], 'assembly', 'citadel', `Здесь заседает ${r.chamber} и живёт ${r.rulerTitle.toLowerCase()}.`]] })() : []),
          ...landmarksFrom(p.name, type, text, sn).filter((l) => !(el && (/^Ратуша/.test(l[0]) || (capital && l[2] === 'temple')))).map((l) => (el && l[2] === 'temple' ? ['Храм Света', l[1], l[2], 'Храм Дома Света: здесь Счётчики Листвы записывают знаки года.'] : l)).filter((l) => !((fv || (hl && hr !== 'alpine')) && /^Ратуша/.test(l[0])) && !(hl && hr === 'kranz' && (l[2] === 'center' || (capital && l[2] === 'temple'))) && !(kr && (l[2] === 'temple' || /^Ратуша/.test(l[0])) && p.name === 'Кьярдален')).map((l) => ((fv || (hl && (hr === 'dwarf' || hr === 'gnome'))) && l[2] === 'temple' ? ['Горн Магнуса', l[1], l[2], 'Кузнечный храм Магнуса: горновые благословляют сталь и машины.'] : (no || kr) && l[2] === 'temple' ? ['Хоф', l[1], l[2], 'Капище предков: столбы богов, жертвенный огонь, пиршественный зал.'] : (no || kr) && /^Ратуша/.test(l[0]) ? ['Тинговый дом', l[1], l[2], 'Здесь собирается местный тинг бондов и решает споры.'] : south && l[2] === 'temple' ? [kalt ? 'Храм клана' : `Церковь ${pickN(['Сан-Микеле', 'Санта-Лучия', 'Сан-Бартоло', 'Санта-Агна', 'Сан-Доменико', 'Санта-Клара'], 1, seed)[0]}`, l[1], l[2], l[3]] : l))
        ].slice(0, 7)
      })
    }
  }
  const owners = new Map(world.provinces.filter(p => p.cityMapId).map(p => [p.cityMapId, p.id]))
  const used = new Set([...takenSlugs, ...autoSlugs])
  for (const [p, sn] of pending) {
    const base = slugOf(p.name)
    const owner = owners.get('map-city-' + base)
    const slug = used.has(base) || (owner != null && owner !== p.id) ? base + '-p' + p.id : base
    if (p.cityMapId && p.cityMapId !== 'map-city-' + slug) continue
    used.add(slug)
    const seed = hash(slug)
    const { grow } = growFor(gmaps, p.settlement, { text: p.description, terrain: p.terrain, coastal: p.coastal, seed })
    out.push(settlementPlan(p, sn, slug, grow, profiles.get(sn)))
  }
  return out
}
