// Книги, собранные из лора мира Gleuderoff (весь мир, не только Лора): этнографический атлас народов, гербовник великих домов, хроника гражданской войны
// и путеводитель по землям. Текст берётся из уже написанных записей (описания, свойства, события) — без тайн мастера
// и без новых фактов; от составителя — только короткие вступления. Оформление и иллюстрации — src/renderer/src/books.ts.
// Вызывается в конце scripts/seed-lore.mjs, когда все записи уже собраны.
const strip = (t) => String(t ?? '').replace(/\n*_черновик_\s*$/g, '').replace(/\n*_[^_\n]*черновик[^_\n]*_\s*$/g, '').trim()
const year = (d) => (d == null ? null : Math.floor(d / 500) + 1)

const PEOPLE_GROUPS = [
  ['Глава I. Люди', ['Люди', 'Имперцы', 'Гладры', 'Норды', 'Ярмолы', 'Нарги', 'Дукулиты', 'Гордолы', 'Юты', 'Синти и Рома', 'Момиты', 'Фьяли', 'Зиггауцы', 'Эшландцы', 'Веринцы', 'Беглецы из-за перевалов', 'Цепной народ', 'Кальтранцы', 'Ционы']],
  ['Глава II. Подгорные и лесные народы', ['Дварфы', 'Дварфы доков', 'Гномы', 'Эльфы', 'Высшие эльфы', 'Лесные эльфы', 'Тёмные эльфы', 'Сребролистые', 'Сильва', 'Элеоны', 'Элуины']],
  ['Глава III. Дети тени и огня', ['Далорианцы', 'Тифлинги', 'Демоны', 'Вампиры', 'Скугга', 'Рейг-Зироги', 'Нежить', 'Древние']],
  ['Глава IV. Великаны, звери и диковины', ['Голиафы', 'Орки', 'Северные орки', 'Огры', 'Тролли', 'Ологи', 'Гремлины', 'Драконорождённые', 'Людоящеры', 'Табакси', 'Ааракокры', 'Хуманцацеры', 'Илутсы', 'Мироны', 'Феи']]
]

export default function books({ E, entries, world }) {
  const lore = (kind) => entries.filter((e) => e.kind === kind)

  // ---------- Народы Лоры ----------
  {
    const people = lore('people')
    const byName = new Map(people.map((e) => [e.base.name, e]))
    const used = new Set()
    const card = (e) => {
      used.add(e.base.name)
      const p = e.base.props ?? {}
      const lines = [`## ${e.base.name}`]
      if (e.base.title) lines.push(`*${e.base.title}*`)
      if (e.base.summary) lines.push(e.base.summary)
      if (p.stats) lines.push(`**Сложение.** ${p.stats}`)
      if (p.features) lines.push(`**Приметы.** ${p.features}`)
      const body = strip(e.base.body)
      if (body && body !== e.base.summary) lines.push(body.replace(/^#+ /gm, '**').replace(/^(\*\*[^*\n]+)$/gm, '$1**'))
      return lines.join('\n\n')
    }
    const parts = ['Этот атлас составлен для писцов, послов и купцов, которым по долгу службы приходится иметь дело со всеми народами мира — от Лоры до Лизы, Эльзы и островов. Здесь собрано то, что известно о каждом народе: каков он с виду, чем живёт и где его искать. Писцы старались не прибавлять ничего от себя.']
    for (const [title, names] of PEOPLE_GROUPS) {
      const list = names.map((n) => byName.get(n)).filter(Boolean)
      if (!list.length) continue
      parts.push(`# ${title}`, ...list.map(card))
    }
    const rest = people.filter((e) => !used.has(e.base.name))
    if (rest.length) parts.push('# Глава V. Прочие народы', ...rest.map(card))
    E('book-peoples', 'note', 'Народы Gleuderoff', {
      title: 'Этнографический атлас для писцов и послов', summary: `Все ${people.length} народов, о которых знают в мире: облик, обычаи, места обитания.`,
      body: parts.join('\n\n'), tags: ['книги', 'народы']
    })
  }

  // ---------- Гербовник великих домов ----------
  {
    const houses = lore('dynasty').filter((e) => e.base.tags.includes('Великие дома'))
    const parts = ['Великие дома Империи — опора трона и его соперники. В этом гербовнике для каждого дома записаны щит, девиз, чью сторону он держал в гражданской войне и что о нём говорят. Порядок — тот, в каком дома записаны в списках Верховного совета.', '# Гербы и девизы']
    for (const h of houses) {
      const p = h.base.props ?? {}
      const lines = [`## ${h.base.name}`]
      if (h.base.title) lines.push(`*${h.base.title}*`)
      if (p.arms && !/\*\*Герб\.\*\*/.test(h.base.body ?? '')) lines.push(`**Герб.** ${p.arms}`)
      if (p.motto && !/\*\*Девиз\.\*\*/.test(h.base.body ?? '')) lines.push(`**Девиз.** ${p.motto}`)
      if (p.side) lines.push(`**В войну 975–980 гг.** ${p.side}`)
      lines.push(strip(h.base.body).replace(/^## /gm, '**').replace(/^(\*\*[^*\n]+)$/gm, '$1.**'))
      parts.push(lines.join('\n\n'))
    }
    // великие кланы Севера — отдельной главой: у них не дома, а кланы, и в войну 975–980 гг. они восставали против всех
    const clanCard = (h) => [`## ${h.base.name}`, h.base.title ? `*${h.base.title}*` : '', `**Герб.** ${h.base.props?.arms ?? ''}`, strip(h.base.body).replace(/^## /gm, '**').replace(/^(\*\*[^*\n]+)$/gm, '$1.**')].filter(Boolean).join('\n\n')
    const clans = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Земли Севера'))
    if (clans.length) {
      parts.push('# Великие кланы Севера', 'На севере нет великих домов: есть девять великих кланов, и каждый держит свою землю и свой город. Их щиты — северный крест на поле цвета клана.')
      for (const h of clans) parts.push(clanCard(h))
    }
    // этты Креита — своей главой: один правящий род и шесть родов, чьи дочери идут в жильные жёны ярла
    const etts = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Креит'))
    if (etts.length) {
      parts.push('# Род Мальмгримов и этты Креита', 'В Креите правит один род — Мальмгримы, хозяева серебряной жилы. Шесть великих эттов держат земли и отдают ярлу своих дочерей. Их щиты — косой крест, как скрещённые доски на щипце длинного дома.')
      for (const h of etts) parts.push(clanCard(h))
    }
    // Фарвольская лига — род Железных, Семь Щитов дварфов, Пять Шестерён гномов и пять гербов Поверхности
    const fv = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Фарвольская лига'))
    if (fv.length) {
      parts.push('# Род Железных, Семь Щитов и Пять Шестерён', 'В горах Фарвольской лиги правит гномий род Железных. Под ним — семь великих кланов дварфов (Семь Щитов: щит на стропиле), пять торговых домов гномов (Пять Шестерён: шестерня на перевязи) и три дома имперской знати Поверхности.')
      for (const h of fv) parts.push(clanCard(h))
    }
    // Высокогорное Княжество — дом Адлерхорн и дома Венца; у каждого — высота очага
    const hl = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Высокогорное Княжество'))
    if (hl.length) {
      parts.push('# Адлерхорны и дома Венца', 'В Высокогорном Княжестве правит дом Адлерхорн, бывшие маркграфы Высоты. Ранг дома здесь — высота, на которой горит его очаг: на вершине — князь, ниже — Венец, Карниз и Террасы. Щиты домов Венца — стропило, как скат крыши; правящий дом — лазурь и серебро с орлом.')
      for (const h of hl) parts.push(clanCard(h))
    }
    // Республика Чеафарал — дома, чьи представители сидят в Совете Двадцати
    const ch = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Республика Чеафарал'))
    if (ch.length) {
      parts.push('# Дома Республики Чеафарал', 'В Республике Чеафарал нет правящей династии: протектора выбирают шарами в Соляной урне. Но дома решают, чьи шары будут белыми. Гербам принадлежат Ротенфальки, Эйдсвольды и Хальвинги; Соли — Вальгрены и Брекке; Счёту — Ланцы и Мёрки. Хоругви — без домов: их полковников выбирают копья.')
      for (const h of ch) parts.push(clanCard(h))
    }
    // Крайдонианская Лига — дома, чьи вымпелы стоят во главе Рейда
    const cr = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Крайдонианская Лига'))
    if (cr.length) {
      parts.push('# Адмиралтейские дома Лиги', 'В Крайдонианской Лиге пятьсот великих семей, каждая держит вымпел — право командовать одним кораблём флота. Здесь семь главных домов, чьи представители сидят в Коллегии Флагов и решают, за кого на Рейде встанут колонны. Герб Лиги — корабль на синем поле; гербы домов — щит под вымпелом.')
      for (const h of cr) parts.push(clanCard(h))
    }
    // Княжества Гарефорда — дома Круга Светоча
    const gf = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Княжества Гарефорда'))
    if (gf.length) {
      parts.push('# Дома Круга Светоча', 'В Княжествах Гарефорда нет короля: страной правит тот, кто носит Светоч — фонарь со Святым Пламенем. Десять княжеств по очереди держат его по три года; здесь восемь домов, чьи очереди, залоги и отводы записаны в Цепной книге. Герб страны — золотое пламя на тёмно-зелёном поле, гербы домов — щит под Светочем.')
      for (const h of gf) parts.push(clanCard(h))
    }
    // Королевство Темерия — Очаги, что открывают дверь королю
    const tm = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Королевство Темерия'))
    if (tm.length) {
      parts.push('# Очаги Темерии', 'В Королевстве Темерия корону даёт не кровь, а открытая дверь: наследник семь дней идёт по семи Очагам, и каждый дом открывает ему дверь или закрывает её. Здесь королевский дом и семь Очагов — потомки тех, кого при Империи принимали под кров. Герб страны — корона на тёмно-зелёном поле, гербы домов — щит под открытой дверью.')
      for (const h of tm) parts.push(clanCard(h))
    }
    // Протекторат Лирия — Имена, что держат Стену
    const ly = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Протекторат Лирия'))
    if (ly.length) {
      parts.push('# Дома Стены Трёх Тысяч', 'В Протекторате Лирия власть держат Имена: три тысячи табличек на мраморной Стене, тридцать Сотен по сто, и каждая Сотня подаёт на Сборе один голос. Здесь дом Темпестов и дома, что держат Сотни: Старые Имена, Вписанные, Рудные и Хранители. Герб страны — золотой орёл на тёмно-красном поле, гербы домов — щит под Стеной.')
      for (const h of ly) parts.push(clanCard(h))
    }
    // Когалым — Дворы, что тянут Воз
    const kg = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Когалым'))
    if (kg.length) {
      parts.push('# Дворы Когалыма', 'В Когалыме нет ни князей, ни помещиков: страной правит Сельский сбор — шестьдесят Достойных, что тянут общий Воз. Здесь Дворы — семьи, чьи старшие носят бирки Достойных, и бывший дом помещиков фон Грюнау, убитый Республикой в 977 г. Герб страны — золотое колесо на тёмно-зелёном поле, гербы Дворов — щит под Возом.')
      for (const h of kg) parts.push(clanCard(h))
    }
    // Империя Кагия — дома, что ставят на трон
    const kj = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Империя Кагия'))
    if (kj.length) {
      parts.push('# Дома Семи ворот', 'В Империи Кагия трон не наследуют, а покупают: раз в семь лет у Семи ворот Целведеля Багряная гвардия продаёт его тому, кто пообещает больше марок на копьё. Здесь дома, что ставили на торгах, и дома, что дают им в долг.')
      for (const h of kj) parts.push(clanCard(h))
    }
    // Королевство Редания — дома пяти переправ
    const rdh = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Королевство Редания'))
    if (rdh.length) {
      parts.push('# Дома пяти переправ', 'В Королевстве Редания король клянётся пятерым Мостовым — выборным от пяти великих переправ, а раз в девять лет они смотрят в небо, и падающая звезда над тремя мостами ведёт короля на Звёздный суд. Здесь королевский дом и дома, что держат мосты.')
      for (const h of rdh) parts.push(clanCard(h))
    }
    // Павильон Грёз — дома золотого запаса
    const pvh = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Павильон Грёз'))
    if (pvh.length) {
      parts.push('# Дома Павильона', 'В Павильоне Грёз решение стоит слитков: Хранитель тратит золотой запас на Грёзы, а второй ключ держит Ревизор Дэодэсии. Здесь дом Хранителя, дом ревизоров и дома, что пишут цены в Книге Окон.')
      for (const h of pvh) parts.push(clanCard(h))
    }
    // Таварвайт — дома лесных паёв
    const twh = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Таварвайт'))
    if (twh.length) {
      parts.push('# Дома ста паёв', 'В Таварвайте лес поделён на сто паёв, и король лесных эльфов единовластен, пока держит пятьдесят один. Здесь королевский дом и дома, что держат стрелы, копья и топоры.')
      for (const h of twh) parts.push(clanCard(h))
    }
    // Фейноко — дома девяти камней
    const fnh = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Фейноко'))
    if (fnh.length) {
      parts.push('# Роды Гряды', 'В Фейноко венец государя стоит, пока на Гряде в Фейне не меньше шести камней из девяти. Здесь род Минамото и род, что считает камни.')
      for (const h of fnh) parts.push(clanCard(h))
    }
    // Лагоса — дома перевоза
    const lgh = lore('dynasty').filter((e) => e.base.tags.includes('кланы') && e.base.tags.includes('Лагоса'))
    if (lgh.length) {
      parts.push('# Дома перевоза Лагосы', 'В Лагосе мандат не наследуют: правит тот, кто сам проведёт партию зерна. Здесь дом ключей откупщика, пристанский клан, мельники, артель, капитаны, управители амбаров и кондотьеры.')
      for (const h of lgh) parts.push(`## ${h.base.name}\n\n${strip(h.base.body).replace(/^## .*\n/, '')}`)
    }
    E('book-houses', 'note', 'Гербовник великих домов', {
      title: 'Щиты, девизы и судьбы великих домов Империи', summary: `${houses.length} великих домов, ${clans.length} кланов Севера, ${etts.length} родов Креита ${fv.length} родов Фарвольской лиги и ${hl.length} домов Высокогорного Княжества ${ch.length} домов Республики Чеафарал и ${cr.length} адмиралтейских домов Лиги: гербы, девизы, сторона в гражданской войне.`,
      body: parts.join('\n\n'), tags: ['книги', 'Великие дома']
    })
  }

  // ---------- Хроника гражданской войны ----------
  {
    const evs = lore('event').filter((e) => e.from != null && year(e.from) >= 975 && year(e.from) <= 980).sort((a, b) => a.from - b.from)
    // одно и то же событие бывает записано дважды (как событие страны и как битва) — берём то, где больше текста
    const best = new Map()
    for (const e of evs) {
      const cur = best.get(e.base.name)
      const len = (x) => (x.base.body ?? '').length + (x.base.summary ?? '').length
      if (!cur || len(e) > len(cur)) best.set(e.base.name, e)
    }
    const list = [...best.values()].sort((a, b) => a.from - b.from)
    const parts = ['Пять лет, за которые Империя потеряла четыре пятых своих земель. Составитель собрал по годам то, что записано в летописях Империи, Республики, Короны Аргус, Святой церкви и графств; где летописи расходятся, приведено то, что известно наверняка.']
    let y = 0
    for (const e of list) {
      const ey = year(e.from)
      if (ey !== y) {
        y = ey
        parts.push(`# ${y} год`)
      }
      const p = e.base.props ?? {}
      const lines = [`## ${e.base.name}`]
      const meta = [p.type, p.participants, p.outcome].filter(Boolean).join(' · ')
      if (meta) lines.push(`*${meta}*`)
      const body = strip(e.base.body)
      lines.push(body || e.base.summary || '')
      parts.push(lines.filter(Boolean).join('\n\n'))
    }
    E('book-war', 'note', 'Хроника гражданской войны 975–980', {
      title: 'Пять лет распада Империи — по годам и событиям', summary: `${list.length} событий от самосозыва Верховного совета до Чёрной комнаты.`,
      body: parts.join('\n\n'), tags: ['книги', 'война']
    })
  }

  // ---------- Земли Лоры: путеводитель ----------
  {
    const states = world.states.filter((s) => !String(s.id).startsWith('hist-') && strip(s.base.description))
    const parts = ['Путеводитель для тех, кто впервые пускается в дорогу: какие государства лежат на континентах и островах мира, кто ими правит и чего там ждать. Сведения записаны так, как их рассказывают на постоялых дворах и в посольских канцеляриях.']
    const order = ['Империя', 'Корона Аргус', 'Графство Мангениум', 'Графство Штирия', 'Республика', 'Святая церковь']
    states.sort((a, b) => ((order.indexOf(a.base.name) + 1 || 99) - (order.indexOf(b.base.name) + 1 || 99)) || a.base.name.localeCompare(b.base.name, 'ru'))
    parts.push('# Великие державы')
    let split = false
    for (const s of states) {
      if (!split && !order.includes(s.base.name)) {
        parts.push('# Прочие земли')
        split = true
      }
      const b = s.base
      const lines = [`## ${b.name}`]
      if (b.fullName && b.fullName !== b.name) lines.push(`*${b.fullName}*`)
      const facts = [b.government && `**Правление.** ${b.government}`, b.ruler && `**Правитель.** ${b.ruler}`, b.population && `**Население.** ${b.population}`, b.religion && `**Вера.** ${b.religion}`, b.motto && `**Девиз.** ${b.motto}`].filter(Boolean)
      lines.push(...facts)
      lines.push(strip(b.description))
      parts.push(lines.join('\n\n'))
    }
    E('book-lands', 'note', 'Земли Gleuderoff', {
      title: 'Путеводитель по государствам мира для путешественников и послов', summary: `${states.length} государств и земель: правление, правители, вера и нравы.`,
      body: parts.join('\n\n'), tags: ['книги', 'география']
    })
  }
}
