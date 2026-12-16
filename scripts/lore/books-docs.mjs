// Документы мира: по кодексу на каждое государство (из его законов), указы правителей, договоры между державами (из relations)
// и несколько писем и грамот с тайнами (тайны — в поле secret, видны только мастеру). Вид документа — props.doc:
// codex / decree / letter / treaty; рисует их src/renderer/src/components/BookReader.tsx и DocSheet.tsx.
const year = (d) => Math.floor(d / 500) + 1
const clean = (t) => String(t ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim()
const clip = (t, max) => {
  t = clean(t)
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  const dot = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '))
  return dot > max * 0.5 ? cut.slice(0, dot + 1) : cut.slice(0, cut.lastIndexOf(' ')) + '…'
}
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const short = (t) => clean(String(t ?? '').split(/[;(]/)[0]).replace(/[,\s]+$/, '')
const sign = (who, role) => `${clean(who).replace(/;/g, ',')}|${clean(role).replace(/;/g, ',')}`

function parseLaws(text) {
  const lines = String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
  const items = lines.length >= 2 ? lines : String(text ?? '').split(/(?<=[.!?])\s+/).map((l) => l.trim()).filter(Boolean)
  return items.slice(0, 14).map((l) => {
    const m = /^\*\*(.+?)\*\*\s*[—–-]?\s*(.*)$/.exec(l.replace(/^[-•]\s*/, ''))
    return m ? { title: m[1].replace(/[.:]$/, ''), text: cap(m[2] || m[1]) } : { title: '', text: cap(l.replace(/^[-•]\s*/, '')) }
  })
}

const MONARCH = /монарх|корол|княж|князь|император|империя|ярл|султан|эмир|хан\b|владык|шейх|тиран|вождь|держава|царь|магистр|сёгун|сегун/i
const REPUBLIC = /республик|лига|союз|общин|коммун|полис|олигарх|совет|круг|собран/i
const CHURCH = /церк|теократ|архиеп|орден|башн|коллег|патриарх|папа/i

export default function docs({ E, entries, world }) {
  const states = world.states.filter((s) => !String(s.id).startsWith('hist-') && s.base.laws)
  const byId = new Map(world.entries.map((e) => [e.id, e]))
  const stateById = new Map(world.states.map((s) => [s.id, s]))
  const capital = (s) => byId.get(s.base.capitalId)?.base.name ?? ''
  let nCodex = 0
  let nDecree = 0

  for (const s of states) {
    const b = s.base
    const laws = parseLaws(b.laws)
    if (!laws.length) continue
    const g = `${b.government} ${b.name}`
    const word = CHURCH.test(b.government) ? 'Устав' : REPUBLIC.test(b.government) && !MONARCH.test(b.rulerTitle ?? '') ? 'Статут' : MONARCH.test(g) ? 'Уложение' : 'Кодекс'
    const parts = []
    parts.push(
      `${word} государства «${b.name}» ${word === 'Уложение' ? 'записано' : 'записан'} писцами, чтобы закон не зависел от памяти. Здесь собрано то, что в стране считают правом: как устроена власть и каковы главные установления.`,
      '# Часть I. Основа власти',
      `Статья 1. **О власти.** ${cap(clean(b.government))}.`
    )
    if (b.ideology) parts.push(`Статья 2. **О духе закона.** ${cap(clean(b.ideology))}.`)
    if (b.rulerTitle || b.ruler) parts.push(`Статья ${b.ideology ? 3 : 2}. **О правителе.** ${short(b.ruler && b.rulerTitle && !b.ruler.includes(b.rulerTitle) ? `${b.rulerTitle} — ${b.ruler}` : b.ruler || b.rulerTitle)}.`)
    parts.push('# Часть II. Установления')
    let n = 10
    for (const l of laws) {
      parts.push(`Статья ${n}. ${l.title ? `**${l.title}.** ` : ''}${clean(l.text)}`)
      n += 1
    }
    if (b.motto) parts.push('***', `> ${clean(b.motto)}`)
    if (b.ruler) parts.push(`~ ${short(b.ruler)} | ${clean(b.name)}`)
    E(`doc-law-${s.id}`, 'note', `${word}: ${b.name}`, {
      title: b.fullName && b.fullName !== b.name ? b.fullName : clean(b.government).slice(0, 80),
      summary: `${laws.length} установлений: как здесь устроена власть и что запрещено, дозволено и обязательно.`,
      body: parts.join('\n\n'),
      tags: ['документы', 'законы', b.name],
      props: { doc: 'codex', color: /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : '', state: b.name }
    })
    nCodex += 1

    // указ правителя — по первому самому «говорящему» закону
    const decreeLaw = laws.find((l) => l.title && l.text.length > 60) ?? laws[0]
    if (b.ruler && decreeLaw) {
      const head = decreeLaw.title ? `О праве «${decreeLaw.title}»` : 'О законе государства'
      const kind = /ярл|вождь|хан\b|шейх|султан/i.test(b.rulerTitle ?? '') ? 'Слово' : MONARCH.test(g) ? 'Указ' : 'Грамота'
      const body = [
        `Всем, кто живёт под рукой государства «${b.name}», и всем, кто торгует, воюет и странствует вблизи его границ: пусть знают, что установлено и подтверждено.`,
        `${decreeLaw.title ? `**${decreeLaw.title}.** ` : ''}${clean(decreeLaw.text)}`,
        b.ideology ? `Так велит дух нашего закона: ${clean(b.ideology).replace(/\.$/, '')}.` : '',
        'Кто нарушит это установление, ответит по нашему праву; кто исполнит — не будет в обиде. Прочесть при сходе, на торгу и у ворот; список повесить на видном месте.'
      ].filter(Boolean)
      E(`doc-decree-${s.id}`, 'note', `${kind}: ${b.name} — ${head.charAt(0).toLowerCase() + head.slice(1)}`, {
        title: short(b.ruler).slice(0, 90),
        summary: `${kind} государства «${b.name}»: подтверждение закона «${decreeLaw.title || 'о порядке'}».`,
        body: body.join('\n\n'),
        tags: ['документы', 'указы', b.name],
        props: { doc: 'decree', color: /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : '', state: b.name, place: capital(s), date: 'в год 1010', signs: sign(short(b.ruler), b.name), seal: b.name, kindLabel: kind === 'Слово' ? 'Слово правителя' : kind === 'Указ' ? 'Указ' : 'Грамота' }
      })
      nDecree += 1
    }
  }

  // ---------- договоры между державами ----------
  const CLAUSE = {
    tribute: ['О дани', (a, b) => `Младшая сторона вносит старшей дань в оговорённые сроки и в оговорённой мере: государство «${b}» платит в казну государства «${a}». Недоимка не прощается, но и не влечёт кары сверх меры, пока старшая сторона держит слово.`],
    trade: ['О торговле', () => 'Купцы обеих сторон ходят по дорогам и в гавани друг друга, платят пошлину по равной мере и не терпят поборов сверх неё. Весы и меры сверяются при сходе торговых старост.'],
    passage: ['О проходе', () => 'Караваны, посольства и паломники проходят беспошлинно по главным дорогам; войска — только по особому согласию, и с уведомлением заранее.'],
    debt: ['О долге', () => 'Задолженность одной стороны перед другой признана и разложена на сроки. Пока долг платится, должник не облагается новой данью, а кредитор не вправе занимать его заставы.']
  }
  const lead = {
    alliance: ['Договор о союзе', 'Стороны обещают не воевать друг с другом, помогать друг другу в беде и не заключать мира с общим врагом без согласия другой стороны.'],
    vassal: ['Договор о подчинении', 'Младшая сторона признаёт верховенство старшей, старшая — обязуется защищать младшую и не вмешиваться в её внутренние дела сверх уговора.'],
    trade: ['Торговый договор', 'Стороны признают выгоду обоюдной торговли и берут на себя обязанность оберегать её.'],
    war: ['Мирный договор', 'Стороны прекращают боевые действия и принимают условия мира.'],
    hostile: ['Договор о перемирии', 'Стороны, не доверяя друг другу, всё же желают избежать кровопролития и принимают условия перемирия.']
  }
  const rels = world.relations.filter((r) => r.treaties?.length && ['alliance', 'vassal', 'trade'].includes(r.kind))
  const chosen = [...rels.filter((r) => r.kind === 'vassal'), ...rels.filter((r) => r.kind === 'alliance'), ...rels.filter((r) => r.kind === 'trade').slice(0, 5)].slice(0, 18)
  let nTreaty = 0
  for (const r of chosen) {
    const A = stateById.get(r.kind === 'vassal' ? r.overlord ?? r.a : r.a)
    const B = stateById.get(r.kind === 'vassal' ? (A?.id === r.a ? r.b : r.a) : r.b)
    if (!A || !B || String(A.id).startsWith('hist-') || String(B.id).startsWith('hist-')) continue
    const [name, preamble] = lead[r.kind]
    const parts = [
      `Стороны: государство «${A.base.name}»${A.base.ruler ? ` (от него — ${short(A.base.ruler)})` : ''} и государство «${B.base.name}»${B.base.ruler ? ` (от него — ${short(B.base.ruler)})` : ''}. Они заключили настоящий договор и скрепили его печатями.`,
      '# Условия',
      `Статья 1. **О предмете договора.** ${preamble}`
    ]
    let n = 2
    for (const t of r.treaties) {
      const c = CLAUSE[t]
      if (!c) continue
      parts.push(`Статья ${n}. **${c[0]}.** ${c[1](A.base.name, B.base.name)}`)
      n += 1
    }
    parts.push(`Статья ${n}. **О споре.** Спор по этому договору разбирают послы обеих сторон; пока спор не разобран, ни одна сторона не берётся за оружие.`)
    parts.push(`Статья ${n + 1}. **О сроке.** Договор действует, пока обе стороны держат слово, и может быть расторгнут лишь по уведомлению, поданному заранее и в открытой грамоте.`)
    const note = String(r.note ?? '').split('\n').map((x) => x.trim()).filter(Boolean)
    if (note.length) parts.push('# Заметка писца', ...note.slice(0, 2).map((x) => clip(x, 320)))
    const y = r.from != null ? year(r.from) : 1007
    E(`doc-treaty-${r.id}`, 'note', `${name}: ${A.base.name} и ${B.base.name}`, {
      title: `Заключён в ${y} г.`,
      summary: `${name} между государствами «${A.base.name}» и «${B.base.name}»: ${r.treaties.map((t) => CLAUSE[t]?.[0]?.toLowerCase().replace('о ', '')).filter(Boolean).join(', ')}.`,
      body: parts.join('\n\n'),
      tags: ['документы', 'договоры', A.base.name, B.base.name],
      props: {
        doc: 'treaty', color: /^#[0-9a-f]{6}$/i.test(A.base.color) ? A.base.color : '', state: A.base.name, state2: B.base.name, place: capital(A) || capital(B), date: `${y} г.`,
        signs: [sign(short(A.base.ruler) || 'Посол', A.base.name), sign(short(B.base.ruler) || 'Посол', B.base.name)].join(';')
      }
    })
    nTreaty += 1
  }

  // ---------- письма и грамоты с тайнами ----------
  const S = (name) => states.find((x) => x.base.name === name) ?? world.states.find((x) => x.base.name === name)
  const secrets = [
    {
      id: 'letter-black-room', doc: 'letter', state: 'Империя', name: 'Письмо архивариуса о Чёрной комнате', title: 'Эмиль Хёльдерн — в канцелярию совета', from: 'Эмиль Хёльдерн, архивариус Верховного совета', to: 'Великому канцлеру', place: 'Хауссер', date: '1009 г.',
      summary: 'Архивариус просит усилить охрану архива, где лежат протоколы переговоров 980 года.',
      body: ['Господин канцлер, пишу кратко: в архиве совета всё в порядке, протоколы переговоров в Чёрной комнате сшиты, описаны и лежат под вашей печатью.', 'Прошу об одном — оставить при мне двух стражников, что стоят теперь у дверей хранилища. Переписчики болтливы, а у тех, кто помнит те дни, много друзей и ещё больше врагов.', 'С почтением, ваш слуга.'],
      signs: 'Эмиль Хёльдерн|Архивариус совета', seal: 'Совет',
      secret: 'В Чёрной комнате переговоры вели втроём: государь, канцлер и маршал Штайнер. Четвёртым был писец службы безопасности, чья запись не вошла ни в один протокол. Эмиль Хёльдерн знает, где она лежит, и потому живёт под охраной.'
    },
    {
      id: 'decree-argus-ring', doc: 'decree', state: 'Корона Аргус', name: 'Грамота Ирмфрида о трёх княжествах', title: 'Ирмфрид Тихий Договор', place: 'Альтхольм', date: '128 г.',
      summary: 'Ирмфрид получает от Тейбера три княжества без войны, а род — титул наместника.',
      body: ['Мы, Ирмфрид, принявший от Тейбера три княжества без войны, объявляем: кольцо с каплей крови и серебряная Корона гор приняты нами в знак клятвы, принесённой роду, а не только государству.', 'Три княжества переходят под нашу руку целиком; кто придёт на их землю с оружием, придёт против нас. Пусть знают это знатные и простые.', 'Писано в год Вальдека, при свидетелях.'],
      signs: 'Ирмфрид Тихий Договор|Наместник', seal: 'Аргус',
      secret: 'Кроме трёх княжеств Ирмфрид выговорил четвёртое условие, не записанное нигде: пока кольцо на руке Аргуса, ни один Монстарг не спросит, сколько у рода рабов.'
    },
    {
      id: 'letter-plague-books', doc: 'letter', state: 'Империя', name: 'Письмо лекаря двора о чумных книгах', title: 'Лекарский двор Хёльдернов', from: 'Старший лекарь двора', to: 'Комиссару округа', place: 'Крепость над ущельем', date: '1008 г.',
      summary: 'Лекарь сообщает, что чумные книги 749 года переплетены заново и сданы на хранение.',
      body: ['Господин комиссар, книги мёртвых по округам за 749 год переплетены заново и сданы в хранилище. Листы пронумерованы, корешки подписаны.', 'Если кто спросит, отвечайте: списки тех лет читаются трудно и в суде ничего не доказывают. Мы свой долг исполнили, остальное — дело памяти.', 'Остаюсь вашим слугой.'],
      signs: 'Старший лекарь|Лекарский двор Хёльдернов', seal: 'Лекарский двор',
      secret: 'В чумных книгах 749 г. один лист вырван, а на корешке остался номер селения; лекари двора знают, какого, и не называют: списки тех лет читаются теперь как обвинение комиссару.'
    },
    {
      id: 'letter-valdek-shrine', doc: 'letter', state: 'Корона Аргус', name: 'Опись обители Вальдека', title: 'Письмо настоятеля комиссару', from: 'Настоятель обители', to: 'Комиссару казны', place: 'Вальдек', date: '958 г.',
      summary: 'Настоятель сообщает, что рака с серебром в сохранности и ждёт описи.',
      body: ['Господин комиссар, рака с серебром цела и стоит на прежнем месте. Опись вам перешлём по весне, когда сойдёт снег с перевала.', 'Братия молится о вас и о казне; просим не присылать людей до оттепели — дороги в горах нехороши, а кельи тесны.'],
      signs: 'Настоятель|Обитель Вальдека', seal: 'Вальдек',
      secret: 'В 958 г. раку с серебром увезли от комиссара в пещерные кельи Вальдека, а вернули легче на треть.'
    },
    {
      id: 'letter-magnolia-cup', doc: 'letter', state: 'Магнолия', name: 'Письмо жриц Наэрат', title: 'О хранительнице тайника', from: 'Жрицы Наэрат', to: 'Роду Оттектов', place: 'Веринландия', date: '900 г.',
      summary: 'Жрицы сообщают о смерти Лаэс, хранившей тайник.',
      body: ['Роду Оттектов от жриц Наэрат. Лаэс, хранившая тайник, умерла. Погребение — по обычаю жриц, без чужих.', 'Просим не посылать за вещами и бумагами покойной: они у нас. Тайна остаётся у жриц, пока жива хотя бы одна из нас.'],
      signs: 'Старшая жрица|Жрицы Наэрат', seal: 'Наэрат',
      secret: 'Тайна Чаши остаётся у жриц Наэрат; Лаэс хранила тайник, и после её смерти знание перешло к жрицам, а не к роду.'
    }
  ]
  for (const d of secrets) {
    const s = S(d.state)
    E(d.id, 'note', d.name, {
      title: d.title, summary: d.summary, body: d.body.join('\n\n'), tags: ['документы', d.doc === 'decree' ? 'грамоты' : 'письма', d.state], secret: d.secret,
      props: { doc: d.doc, color: s && /^#[0-9a-f]{6}$/i.test(s.base.color) ? s.base.color : '', state: d.state, place: d.place, date: d.date, signs: d.signs, seal: d.seal, ...(d.from ? { from: d.from, to: d.to } : {}) }
    })
  }
  // ---------- вид у уже написанных книг: летописи и молитвенники (оформление остаётся своё, меняются надписи и кнопка) ----------
  let nChron = 0
  let nPrayer = 0
  for (const e of world.entries) {
    if (e.kind !== 'note' || !e.base.body) continue
    const doc = /^lore-[a-z]+-chronicle$/.test(e.id) || ['lore-book-monstargs', 'lore-book-war'].includes(e.id) ? 'chronicle' : ['lore-book-light', 'lore-book-dark'].includes(e.id) ? 'prayer' : null
    if (!doc) continue
    e.base.props = { ...(e.base.props ?? {}), doc }
    if (doc === 'chronicle') nChron += 1
    else nPrayer += 1
  }
  return { nCodex, nDecree, nTreaty, nLetters: secrets.length, nChron, nPrayer }
}
