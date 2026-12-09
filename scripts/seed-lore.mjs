// Наполняет стартовый мир лором из статей (source-lore/*.md) и связанными карточками справочника.
// Повторный запуск безопасен: записи с id «lore-…» заменяются, остальные не трогаются.
// Использование: node scripts/seed-lore.mjs
import { existsSync, readFileSync, writeFileSync } from 'fs'
import gods from './lore/gods.mjs'
import races from './lore/races.mjs'
import monstargs from './lore/monstargs.mjs'
import states from './lore/states.mjs'
import empireLore from './lore/empire.mjs'
import argusLore from './lore/argus.mjs'
import republicLore from './lore/republic.mjs'
import southLore from './lore/south.mjs'
import churchLore from './lore/church.mjs'
import styriaLore from './lore/styria.mjs'
import empireSealsLore from './lore/empire-seals.mjs'
import mangeniumLore from './lore/mangenium.mjs'
import exilesLore from './lore/exiles.mjs'
import northLore from './lore/north.mjs'
import kreitLore from './lore/kreit.mjs'
import farvolLore from './lore/farvol.mjs'
import highlandLore from './lore/highland.mjs'
import cheafaralLore from './lore/cheafaral.mjs'
import crydonLore from './lore/crydon.mjs'
import garefordLore from './lore/gareford.mjs'
import temeriaLore from './lore/temeria.mjs'
import lyriaLore from './lore/lyria.mjs'
import kogalymLore from './lore/kogalym.mjs'
import kulagonLore from './lore/kulagon.mjs'
import elfbornLore from './lore/elfborn.mjs'
import silvlandLore from './lore/silvland.mjs'
import harnmarkLore from './lore/harnmark.mjs'
import kagiaLore from './lore/kagia.mjs'
import redaniaLore from './lore/redania.mjs'
import pavilionLore from './lore/pavilion.mjs'
import tavarvaitLore from './lore/tavarvait.mjs'
import feinokoLore from './lore/feinoko.mjs'
import olekohtLore from './lore/olekoht.mjs'
import uunaashLore from './lore/uunaash.mjs'
import greninswordLore from './lore/greninsword.mjs'
import ntowerLore from './lore/ntower.mjs'
import darkchurchLore from './lore/darkchurch.mjs'
import easttowerLore from './lore/easttower.mjs'
import ondarLore from './lore/ondar.mjs'
import piratesLore from './lore/pirates.mjs'
import wastelandLore from './lore/wasteland.mjs'
import noksvordLore from './lore/noksvord.mjs'
import ordaLore from './lore/orda.mjs'
import jakaLore from './lore/jaka.mjs'
import { applyJakaDetail } from './jaka-detail.mjs'
import yataganLore from './lore/yatagan.mjs'
import { applyYataganDetail } from './yatagan-detail.mjs'
import bezdnaLore from './lore/bezdna.mjs'
import boletariaLore from './lore/boletaria.mjs'
import magnoliaLore from './lore/magnolia.mjs'
import kreccakaLore from './lore/kreccaka.mjs'
import reichLore from './lore/reich.mjs'
import obliviumLore from './lore/oblivium.mjs'
import kayaLore from './lore/kaya.mjs'
import larocheLore from './lore/laroche.mjs'
import lagosaLore from './lore/lagosa.mjs'
import { applyLagosaDetail } from './lagosa-detail.mjs'
import familiesLore from './lore/families.mjs'
import geo from './lore/geo.mjs'

const WORLD = 'resources/default-world/world.json'
const world = JSON.parse(readFileSync(WORLD, 'utf8'))
const YEAR = world.calendar.months.reduce((s, m) => s + m.days, 0)
/** Год эпохи -> дата (номер дня). Отрицательные — до смерти последнего дракона. */
const Y = (year) => (year > 0 ? year - 1 : year) * YEAR
const md = (name) => readFileSync(`source-lore/${name}.md`, 'utf8').trim()

const entries = []
const E = (id, kind, name, f = {}) => {
  entries.push({
    id: `lore-${id}`,
    kind,
    base: {
      name,
      title: f.title ?? '',
      // портрет, если уже написан (scripts/portraits.mjs)
      image: existsSync(`resources/default-world/portraits/${id}.webp`) ? `portraits/${id}.webp` : '',
      summary: f.summary ?? '',
      body: f.body ?? '',
      tags: f.tags ?? [],
      props: f.props ?? {},
      links: Object.fromEntries(Object.entries(f.links ?? {}).map(([k, v]) => [k, v.startsWith('lore-') || !v ? v : `lore-${v}`])),
      ...(f.secret ? { secret: f.secret } : {}),
      ...(f.heraldry ? { heraldry: f.heraldry } : {}),
      ...(f.council ? { council: f.council } : {}),
      ...(f.advisors ? { advisors: f.advisors } : {}),
      ...(f.stavka ? { stavka: f.stavka } : {}),
      ...(f.ting ? { ting: f.ting } : {}),
      ...(f.brood ? { brood: f.brood } : {}),
      ...(f.vault ? { vault: f.vault } : {}),
      ...(f.heights ? { heights: f.heights } : {}),
      ...(f.urn ? { urn: f.urn } : {}),
      ...(f.fleet ? { fleet: f.fleet } : {}),
      ...(f.lantern ? { lantern: f.lantern } : {}),
      ...(f.razryad ? { razryad: f.razryad } : {}),
      ...(f.threshold ? { threshold: f.threshold } : {}),
      ...(f.ash ? { ash: f.ash } : {}),
      ...(f.chalice ? { chalice: f.chalice } : {}),
      ...(f.belt ? { belt: f.belt } : {}),
      ...(f.sentence ? { sentence: f.sentence } : {}),
      ...(f.silence ? { silence: f.silence } : {}),
      ...(f.ledger ? { ledger: f.ledger } : {}),
      ...(f.keys ? { keys: f.keys } : {}),
      ...(f.wall ? { wall: f.wall } : {}),
      ...(f.cart ? { cart: f.cart } : {}),
      ...(f.ford ? { ford: f.ford } : {}),
      ...(f.willow ? { willow: f.willow } : {}),
      ...(f.auction ? { auction: f.auction } : {}),
      ...(f.ridge ? { ridge: f.ridge } : {}),
      ...(f.pledge ? { pledge: f.pledge } : {}),
      ...(f.reserve ? { reserve: f.reserve } : {}),
      ...(f.star ? { star: f.star } : {}),
      ...(f.bans ? { bans: f.bans } : {}),
      ...(f.knots ? { knots: f.knots } : {}),
      ...(f.smoke ? { smoke: f.smoke } : {}),
      ...(f.ice ? { ice: f.ice } : {}),
      ...(f.tower ? { tower: f.tower } : {}),
      ...(f.descent ? { descent: f.descent } : {}),
      ...(f.veils ? { veils: f.veils } : {}),
      ...(f.sky ? { sky: f.sky } : {}),
      ...(f.threads ? { threads: f.threads } : {}),
      ...(f.hoard ? { hoard: f.hoard } : {}),
      ...(f.oases ? { oases: f.oases } : {}),
      ...(f.mandate ? { mandate: f.mandate } : {}),
      ...(f.dryMeasure ? { dryMeasure: f.dryMeasure } : {}),
      ...(f.khutba ? { khutba: f.khutba } : {}),
      ...(f.stipend ? { stipend: f.stipend } : {}),
      ...(f.consignment ? { consignment: f.consignment } : {}),
      ...(f.quietStores ? { quietStores: f.quietStores } : {}),
      ...(f.bloodNote ? { bloodNote: f.bloodNote } : {}),
      ...(f.seals ? { seals: f.seals } : {})
    },
    history: [],
    from: f.from ?? null,
    to: f.to ?? null
  })
}

// ---------- статьи и книги ----------
E('book-requiem', 'note', 'Реквием — Имперский календарь', { title: 'Календарь', summary: 'Год 500 дней: 5 месяцев по 100 дней, неделя 5 дней. Создан в 500 г. Первой эпохи.', body: md('Реквием'), tags: ['календарь', 'Дом света'] })
E('book-magic', 'note', 'Книга Магии', { title: 'Гримуар второго архимага', summary: 'Дака, мана, руны Факур и Круги магии.', body: md('Книга Магии'), tags: ['магия', 'книга'] })
E('book-chaos', 'note', 'Книга Хаоса', { title: 'Запретное писание Дома Хаоса', summary: 'Написана на древнем, никогда не переводилась на общий.', body: md('Книга Хаоса'), tags: ['хаос', 'книга', 'запретное'] })
E('book-light', 'note', 'Садра — Книга Света', { title: 'Священная книга Дома света', summary: 'Хранится в столице Святой церкви.', body: md('Книга Света'), tags: ['свет', 'книга'] })
E('book-dark', 'note', 'Книга Тьмы', { title: 'Писание Дома тьмы', summary: 'Написана до смерти последнего дракона, известна фрагментами.', body: md('Книга Тьмы'), tags: ['тьма', 'книга'] })
E('book-monstargs', 'note', 'Книга Монстаргов', { title: 'Имперская летопись (с цензурой)', summary: 'История династии от Тейбера I до Чёрной комнаты.', body: md('Монстарги'), tags: ['история', 'Монстарги', 'книга'] })
E('book-history', 'note', 'История Лоры', { title: 'Общеимперский учебник истории', summary: 'История Центрального континента Лоры в Первую эпоху.', body: md('История Лоры'), tags: ['история', 'Лора'] })

// ---------- дома (религии) и боги ----------
E('house-light', 'religion', 'Дом Света', {
  title: 'Церковь, Святая церковь',
  summary: 'Вера в верховного бога Орамея. 95% населения Империи верит в церковь.',
  props: { type: 'Пантеон светлых богов', head: 'Святой папа', center: 'Столица Святой церкви', followers: 'Империя, север и центр Лоры', tenets: 'Свет рождён от эмоций — счастья и надежды. Пока существует вера и надежда на светлое будущее, существует и свет. Цель служащих — очистить мир от скверны и создать идеальное общество света. Сильнейшие жрецы и колдуны восходят на небеса полубогами.', rites: 'Праздники и службы в Ячори; серые одеяния и запрет сладкого и вина в Фраул; белые одеяния в Алпрас; пост в Лаций; траур в Драгос.' },
  body: 'Общины, поклонявшиеся светлым богам, объединил под единым управлением Церкви [[Тейбер I Монстарг Великий]]. Позже церковь отделилась от государства и полностью обеспечивает себя, но поддерживает императора. Священное писание — [[Садра — Книга Света]]. Круг Света подчиняется церкви.',
  links: { founder: 'teyber-1' },
  tags: ['свет']
})
E('house-dark', 'religion', 'Дом Тьмы', {
  title: 'Церковь Тьмы',
  summary: 'Вера в Матерь Наллу. Сильна на юге Лоры, у дукулитов и в Королевстве пустынь.',
  props: { type: 'Пантеон тёмных богов', center: 'Великий храм Наллы на юге Лоры (ныне руины из тёмного мрамора)', followers: 'Юг Лоры, дукулиты', tenets: 'Налла создавала расы, давала им свободу и омывала их своей кровью. Тьма создала тело разумных существ. Тьма есть всегда и есть везде.', rites: 'Драгос — месяц ликования и активных обрядов.' },
  body: 'Писание — [[Книга Тьмы]]. Великий храм тьмы на юге стал одной из причин Великой южной войны; Церковь тьмы была уничтожена Дагерфордом, а Собор имени Наллы взорвали культисты Хаоса. С тех пор тьма в стагнации, но обещает подняться.',
  tags: ['тьма']
})
E('house-chaos', 'religion', 'Дом Хаоса', {
  title: 'Братья Хаоса',
  summary: 'Учение Зинкамера — высший грех во всех остальных домах.',
  props: { type: 'Запретный культ', tenets: 'Пустота и Хаос, вечный и незыблемый, в гармонии с порядком. Свобода от власти «осквернённых» богов.' },
  body: 'Писание — [[Книга Хаоса]], написанная на древнем. Боги хаоса проиграли войну богов, их «братьев взяли в бездну». Культисты Хаоса уничтожили Собор имени Наллы во время Великой южной войны. Сведения о Круге Хаоса утеряны.',
  tags: ['хаос', 'запретное']
})
E('rostvald', 'character', 'Дракон Роствальд', {
  title: 'Главный монстр, сравнимый по силе с богами',
  summary: 'Упоминается в Книге Хаоса (на древнем языке).',
  props: { race: 'Дракон' },
  tags: ['дракон', 'тайна']
})

// ---------- династия Монстарг ----------
E('monstarg', 'dynasty', 'Монстарг', {
  title: 'Императорская династия (изначально — Дагерфорд)',
  summary: 'Имя дано Святым папой при коронации Тейбера I. Носители Драконьей крови.',
  props: { seat: 'Хауссер, Дистрикт Альфа', motto: '' },
  links: { founder: 'teyber-1' },
  from: Y(150),
  body: 'Ныне императорская семья лишена власти и живёт в Дистрикте Альфа под охраной Императорских стражей — фактически в заточении. Подробно — [[Книга Монстаргов]].',
  tags: ['Монстарги']
})
E('jakasta', 'character', 'Джакаста I', {
  title: 'Вождь Джака, король пустынь',
  summary: 'Объединил шейхов и ханов юга, построил Великий храм Наллы.',
  props: { race: 'Человек (дукулит?)', gender: 'Мужской' },
  links: { religion: 'house-dark' },
  to: Y(150),
  body: 'Объявил войну Дагерфорду словами «Да победит сильнейший» — в месяц Драгос. Когда культисты Хаоса взорвали Собор Наллы, бросил трон; глядя с вершины собора на горящую столицу, спрыгнул и разбился. Тейбер приказал построить ему мемориал и присутствовал на похоронах.',
  tags: ['юг', 'тьма']
})

// ---------- организации ----------
const org = (id, name, f) => E(id, 'organization', name, { ...f, tags: f.tags ?? [] })
org('circle-elements', 'Круг Стихий', { title: 'Школа магии четырёх стихий', summary: 'Земля, Вода, Воздух, Огонь. Труден в освоении, требует разделять Даку по элементу.', props: { type: 'Круг магии' }, tags: ['магия'] })
org('circle-light', 'Круг Света', { title: 'Школа магии света', summary: 'В основном колдуны, заключившие контракт с богами. Подчиняется церкви.', props: { type: 'Круг магии' }, links: { religion: 'house-light' }, tags: ['магия', 'свет'] })
org('circle-dark', 'Круг Тьмы', { title: 'Школа магии тьмы', summary: 'Магия на эмоциях; жертвоприношения не обязательны, но адептам приходится скрываться.', props: { type: 'Круг магии' }, links: { religion: 'house-dark' }, tags: ['магия', 'тьма'] })
org('circle-chaos', 'Круг Хаоса', { title: 'Школа магии хаоса', summary: '×Информация утеряна×', props: { type: 'Круг магии' }, links: { religion: 'house-chaos' }, tags: ['магия', 'хаос'] })
org('archmages', 'Общество архимагов', { title: 'Девять архимагов', summary: 'Возглавляла Сандра Огненная. Давило на императора Роберта, требуя реформ.', props: { type: 'Общество магов', leader: 'Сандра Дагерфорд', members: '9' }, tags: ['магия'] })
org('imperial-guard', 'Императорские стражи', { title: 'Элита среди элит', summary: 'Из поколения в поколение охраняют Монстаргов в Дистрикте Альфа.', props: { type: 'Гвардия', headquarters: 'Хауссер, Дистрикт Альфа' }, tags: ['Империя', 'Монстарги'] })
org('sng', 'Сообщество независимых гномов', { title: 'СНГ', summary: 'Подпольное движение гномов против дварфской иерархии; уничтожено с помощью Дагерфорда.', props: { type: 'Революционное движение' }, tags: ['гномы', 'север'] })

// ---------- хроники ----------
const ev = (id, name, from, to, f) => E(id, 'event', name, { from: from === null ? null : Y(from), to: to === null ? null : Y(to), ...f })
ev('migration', 'Великое переселение народов', 1, null, { summary: 'Начало Первой эпохи; люди объединяются в княжества. Дата условная.', props: { type: 'Эпоха' } })
ev('birth-teyber', 'Рождение Тейбера Ферна', 100, null, { summary: 'Сын генерала Ансельма Ферна, будущий Тейбер I Огненный Дракон.', props: { type: 'Рождение' } })
ev('academy', 'Тейбер поступает в Академию Копья', 116, null, { summary: 'Военная академия Дагерфорда; через два года — знаменосец действующей армии.', props: { type: 'Биография' } })
ev('regency', 'Тейбер — регент Дагерфорда', 122, null, { summary: 'Старый князь Ансгар II прикован к постели и доверяет власть одному Тейберу.', props: { type: 'Политика' } })
ev('coup', 'Ночь Пепла', 123.75, null, { summary: 'В ночь после похорон Ансгара II регент Тейбер вырезает его братьев Ульфа и Ортвина и дядю Ротгера вместе с семьями. Дом Аскенов пресёкся; армия, знать и казна признают Тейбера единственным правителем.', props: { type: 'Переворот' }, body: 'Имперская летопись (Книга Монстаргов) рассказывает об этом как о перевороте юного генерала и казни всей знати вместе с правителем. Летопись прошла цензуру; здесь — то, как было на самом деле.' })
ev('dagerford', 'Основание Королевства Дагерфорд', 130, null, { summary: 'После падения Штайнгарда весь центр Лоры — под рукой Тейбера; регент коронуется королём.', props: { type: 'Основание государства' } })
ev('northern-lights', '«Северное сияние»: присяга дварфов и нордов', 131, 138, { summary: 'Дварфы и гномы присягают с автономией; норды — после поединка лидеров. Годы примерные.', props: { type: 'Дипломатия' } })
ev('southern-war', 'Великая южная война', 140, 150, { summary: 'Дагерфорд против Королевства пустынь; миллионы погибших. Годы примерные.', props: { type: 'Война', participants: 'Королевство Дагерфорд, эльфы — Королевство пустынь', outcome: 'Разорение юга, уничтожение Церкви тьмы, смерть Джакасты I.' } })
ev('cathedral', 'Уничтожение Собора имени Наллы', 149, null, { summary: 'Культисты Хаоса взорвали себя магией Хаоса. Год примерный.', props: { type: 'Теракт' } })
ev('empire', 'Провозглашение Империи', 150, null, { summary: 'Коронация, Святой папа нарекает Тейбера Монстаргом.', props: { type: 'Основание государства' } })
ev('teyber-vanish', 'Исчезновение Тейбера I', 170, null, { summary: 'В 70 лет уехал из замка на последнюю охоту.', props: { type: 'Исчезновение' } })
ev('requiem', 'Создание календаря Реквием', 500, null, { summary: 'Ново-Имперский календарь, ныне — Имперский.', props: { type: 'Реформа' } })
ev('north-massacre', 'Северная бойня', 95, 96, { summary: 'Дварфы Империи гор стирают с лица земли северных орков у крепости Ул-гхайм.', props: { type: 'Война / геноцид' }, secret: 'Имперский учебник относит её примерно к 200 г., но это ошибка: к 130-м годам север уже присягнул Тейберу. Каноном выбран 95 г. (решение автора доверено составителю).' })
ev('council-coup', 'Самосозыв Верховного совета', 975.4, null, { summary: 'Совет без санкции объявил о снижении прав монарха до парламентской монархии. Начало распада Империи.', props: { type: 'Переворот' } })
ev('civil-war', 'Гражданская война в Империи', 975, 980, { summary: 'Восстания регионов, республики, сепаратисты и анархисты; Империя теряет около 80% земель. Затем война совета против монархистов.', props: { type: 'Война', participants: 'Совет и генералитет — монархисты; восставшие регионы', outcome: 'Победа совета, распад Империи, начало Третьей эпохи.' } })
ev('black-room', 'Переговоры в Чёрной комнате', 980, null, { summary: 'Тейбер II признаёт власть Верховного совета; перемирие (30 лет назад от 1010 г.).', props: { type: 'Переговоры' } })
ev('lutsiy-reign', 'Возвращение абсолютной власти Люцием', 940, null, { summary: 'Люций Кровавый при поддержке армии возвращает самодержавие; показательные казни.', props: { type: 'Переворот' } })

// ---------- модули: боги, расы, династия, государства ----------
gods({ E, Y })
races({ E, Y })
const reigns = monstargs({ E, Y, entries })

world.entries = [...world.entries.filter((e) => !e.id.startsWith('lore-')), ...entries]
world.version = 81
states({ world, Y, reigns })
empireLore({ E, Y, world })
empireSealsLore({ E, Y, world })
argusLore({ E, Y, world })
republicLore({ E, Y, world })
southLore({ E, Y, world })
churchLore({ E, Y, world })
styriaLore({ E, Y, world })
mangeniumLore({ E, Y, world })
exilesLore({ E, Y, world })
northLore({ E, Y, world })
kreitLore({ E, Y, world })
farvolLore({ E, Y, world })
highlandLore({ E, Y, world })
cheafaralLore({ E, Y, world })
crydonLore({ E, Y, world })
garefordLore({ E, Y, world })
temeriaLore({ E, Y, world })
lyriaLore({ E, Y, world })
kogalymLore({ E, Y, world })
kulagonLore({ E, Y, world })
elfbornLore({ E, Y, world })
silvlandLore({ E, Y, world })
harnmarkLore({ E, Y, world })
kagiaLore({ E, Y, world })
redaniaLore({ E, Y, world })
pavilionLore({ E, Y, world })
tavarvaitLore({ E, Y, world })
feinokoLore({ E, Y, world })
olekohtLore({ E, Y, world })
uunaashLore({ E, Y, world })
greninswordLore({ E, Y, world })
ntowerLore({ E, Y, world })
bezdnaLore({ E, Y, world })
boletariaLore({ E, Y, world })
magnoliaLore({ E, Y, world })
kreccakaLore({ E, Y, world })
reichLore({ E, Y, world })
obliviumLore({ E, Y, world })
kayaLore({ E, Y, world })
larocheLore({ E, Y, world })
darkchurchLore({ E, Y, world })
easttowerLore({ E, Y, world })
ondarLore({ E, Y, world })
piratesLore({ E, Y, world })
wastelandLore({ E, Y, world })
noksvordLore({ E, Y, world })
ordaLore({ E, Y, world })
jakaLore({ E, Y, world })
yataganLore({ E, Y, world })
lagosaLore({ E, Y, world })
familiesLore({ E, Y, entries })
world.entries = [...world.entries.filter((e) => !e.id.startsWith('lore-')), ...entries]
geo({ world })
applyJakaDetail(world, Y)
applyYataganDetail(world, Y)
applyLagosaDetail(world, Y)

// Календарь: настоящее время лора и эпохи
Object.assign(world.calendar, {
  present: Y(1010),
  weekdays: ['Перса', 'Дуэна', 'Тресса', 'Кварта', 'Квинна'],
  rangeFrom: -100,
  rangeTo: 1100,
  eras: [
    { name: 'Тёмные века', from: -100000 },
    { name: 'Первая эпоха', from: 1 },
    { name: 'Вторая (Имперская) эпоха', from: 150 },
    { name: 'Третья эпоха', from: 980 }
  ]
})

// Хауссер — столица Империи (точка у подписи «Империя», её можно перетащить)
const empire = world.states.find((s) => s.base.name === 'Империя')
world.places = world.places.filter((p) => p.id !== 'lore-haussler')
if (empire?.label) {
  world.places.push({
    id: 'lore-haussler',
    mapId: 'world',
    x: Math.round(empire.label.x + 260),
    y: Math.round(empire.label.y + 260),
    base: { name: 'Хауссер', type: 'capital', stateId: empire.id, population: '', ruler: 'Верховный совет', description: md('Хауссер'), image: '' },
    history: [],
    from: null,
    to: null
  })
  empire.base.capitalId = 'lore-haussler'
}

writeFileSync(WORLD, JSON.stringify(world, null, 1))
console.log(`Записей лора: ${entries.length}`)
