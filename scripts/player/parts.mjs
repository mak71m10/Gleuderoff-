// Мир игрока из полного мира: общая часть и закрытые части стран. Ни файлов, ни картинок: код общий для сборки приложения
// (full.mjs), файла обновления (src/main/updateBuild.ts) и сайта. calc — расчёты редактора (intel-calc.ts), faces — id героев статей.
import { countryData } from './countries.mjs'
import { secretFilter } from './secrets.mjs'
import { playerBooks } from './books.mjs'

const STATE_OPEN = ['name', 'fullName', 'color', 'flag', 'motto', 'ruler', 'rulerTitle', 'rulerId', 'regency', 'government', 'ideology',
  'religion', 'religionId', 'capitalId', 'population', 'culture', 'languages', 'description', 'dynastyId', 'overlordId', 'diplomacy', 'heraldry']
// закрытые поля, которые интерфейс ждёт всегда, — пустыми
const CLOSED = { army: '', navy: '', economy: '', treasury: '', laws: '', stability: 0, customFields: [] }
// склад чужого человека (качества, слабость) не отдаём: видны только примета и афиша (роль, фраза). Свои люди приходят целиком в закрытом блоке
const ENTRY_BASE = ['name', 'title', 'summary', 'body', 'image', 'tags', 'links', 'heraldry', 'props', 'stateId', 'advisors', 'council', 'omen', 'poster', 'act']

const keep = (o, keys) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => keys.includes(k)))
const openHistory = (h, keys) => (h ?? []).map((c) => ({ ...c, patch: keep(c.patch, keys) })).filter((c) => Object.keys(c.patch).length)
// тайны убираем везде, где бы они ни лежали
export function noSecrets(o) {
  if (Array.isArray(o)) return o.map(noSecrets)
  if (!o || typeof o !== 'object') return o
  // Совет Покровов: игрокам известно только число, которое приносит Печатник
  if (o.knowers && o.dawns) o = { ...o, knowers: [], years: o.years.map((y) => ({ ...y, real: y.official, who: [] })), gods: o.gods.map(({ cover, holder, ...g }) => g) }
  return Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'secret' && k !== 'masterNote').map(([k, v]) => [k, noSecrets(v)]))
}

/** Кто кому известен. open — знают все; own(id) — знает эта страна сверх общего.
 *  Всем: правители (нынешние и прошлые), их дома и супруги, главы сил и собраний, герои статей, боги, народы, веры и события.
 *  Стране: свои люди, дома и ведомства; соседи и союзники — двор правителя; встреченные по игре (`world.known[страна]`, действие ВПИ `meet`). */
export function knownEntries(w, faces = []) {
  const P = w.vpi?.date ?? w.calendar.present
  const byId = new Map(w.entries.map((e) => [e.id, e])), byName = new Map(w.entries.filter((e) => e.kind === 'character').map((e) => [e.base.name, e]))
  const open = new Set(w.entries.filter((e) => ['god', 'people', 'religion', 'event'].includes(e.kind)).map((e) => e.id))
  const put = (set, id) => { const e = byId.get(id); if (e && e.kind !== 'note') set.add(e.id) }
  const court = (set, id) => { const e = byId.get(id); if (!e) return; put(set, id); for (const k of ['dynasty', 'spouse', 'father', 'mother']) put(set, e.base.links?.[k]) }
  const courts = new Map()
  for (const s of w.states) {
    for (const x of [s.base, ...(s.history ?? []).filter((h) => h.date <= P).map((h) => h.patch)]) { court(open, x.rulerId); put(open, x.dynastyId) }
    for (const f of s.factions ?? []) put(open, byId.has(f.leader) ? f.leader : byName.get(f.leader)?.id)
  }
  for (const l of w.legislatures ?? []) { put(open, l.entryId); for (const m of l.members) if (m.entryId && (m.from == null || m.from <= P)) put(open, m.entryId) }
  // органы власти со своим экраном видны всем: на них держится вкладка «Власть»
  for (const e of w.entries) if (e.kind === 'organization' && (/орган/i.test(e.base.props?.type ?? '') || e.powerScreen)) put(open, e.id)
  for (const e of w.entries) if (e.kind === 'dynasty' && open.has(e.id)) put(open, e.base.links?.founder)
  for (const e of w.entries) if (e.open) put(open, e.id) // о чём говорят на площадях
  for (const id of faces) put(open, id) // герои статей
  for (const d of w.domains ?? []) { put(open, d.leaderId); put(open, d.entryId) } // главы кланов и домов известны соседям
  // двор: живые родичи правителя и люди при должности
  const alive = (e) => (e.from == null || e.from <= P) && (e.to == null || e.to > P)
  for (const s of w.states) {
    const set = new Set(), ruler = byId.get(s.base.rulerId), house = s.base.dynastyId || ruler?.base.links?.dynasty
    for (const e of w.entries) if (e.kind === 'character' && alive(e) && ((house && e.base.links?.dynasty === house) || ((e.base.tags ?? []).includes(s.base.name) && e.base.props?.occupation && !/тайн|шпион|лазутч/i.test(e.base.props.occupation + e.base.title)))) set.add(e.id)
    courts.set(s.id, set)
  }
  const friends = new Map(w.states.map((s) => [s.id, new Set()]))
  for (const r of w.relations ?? []) { const [a, b] = [r.a ?? r.from ?? r.states?.[0], r.b ?? r.to ?? r.states?.[1]]; if (friends.has(a) && friends.has(b)) { friends.get(a).add(b); friends.get(b).add(a) } }
  const own = (id) => { const set = new Set(); for (const f of friends.get(id) ?? []) for (const x of courts.get(f)) set.add(x); for (const x of w.known?.[id] ?? []) put(set, x); return [...set].filter((x) => !open.has(x)) }
  return { open, own }
}


/** Вожак с пометкой «(тайно)» игрокам не назван: ни в партии, ни на скамье совета. Нужен до любой другой чистки */
const COVERT = /\s*\(тайно\)/i
export function hideCovert(w) {
  for (const s of w.states) for (const f of s.factions ?? []) if (COVERT.test(f.leader)) f.leader = 'не назван'
  for (const l of w.legislatures ?? []) for (const f of l.factions ?? []) for (const x of f.party?.leaders ?? []) if (COVERT.test(x[2])) {
    for (const m of l.members ?? []) if (m.faction === f.id && x[3] && m.entryId === x[3]) Object.assign(m, { name: 'Неизвестный депутат', entryId: '', title: '', origin: '' })
    x[2] = 'имя неизвестно'; x[3] = ''
  }
  return w
}

/** { open — общий мир, blocks — id страны → объект закрытого блока, cut — сколько выдающих предложений убрано } */
export function playerParts(w, { site = false, calc, faces = [], override } = {}) {
  hideCovert(w)
  const countries = countryData(w)
  const { truth, intelFor, POWER_KEYS, econPack } = calc
  const ENTRY_OPEN = [...ENTRY_BASE, ...POWER_KEYS]
  for (const e of w.entries) if (POWER_KEYS.some((k) => e.base[k])) e.powerScreen = true
  const known = knownEntries(w, faces)
  const openEntry = ({ powerScreen, ...e }) => ({ ...e, base: keep(e.base, ENTRY_OPEN), history: openHistory(e.history, ENTRY_OPEN) })
  const byId = new Map(w.entries.map((e) => [e.id, e]))
  const t = truth(w)
  const econ = econPack(w)
  const pub = {
    ...w,
    states: w.states.map((s) => ({ ...s, base: { ...CLOSED, ...keep(s.base, STATE_OPEN) }, history: openHistory(s.history, STATE_OPEN), factions: (s.factions ?? []).map(({ influence, ...x }) => ({ ...x, influence: 0 })) })),
    entries: w.entries.filter((e) => known.open.has(e.id)).map(openEntry),
    known: undefined,
    // герои игроков с их тайнами и кодами: каждому только своя запись, отдельным закрытым блоком
    heroes: undefined,
    // фракции внутри стран: всем видно, кто это и где; казна и войско только её главе
    domains: (w.domains ?? []).map(({ econ, formation, ...d }) => d),
    // изобретения других стран — их дело: общими остаются только знания из лора
    techTree: w.techTree && { ...w.techTree, nodes: w.techTree.nodes.filter((n) => !n.graft) },
    places: w.places,
    provinces: (w.provinces ?? []).map(({ econ, ...p }) => p),
    adminRegions: [], armies: [], orders: [], intel: [],
    // Явный список полей. Даже своей стране не передаём приказ, заголовок и заметки мастера.
    vpiLog: site ? [] : (w.vpiLog ?? []).filter(o => typeof o.public === 'string' && o.public.trim())
      .map(({ id, date, state, public: line }) => ({ id, date, state, public: line })),
    market: w.market ? { shocks: w.market.shocks, trades: [] } : undefined,
    marketReports: econ.market,
    player: true
  }
  const open = noSecrets(pub)
  // тексты, которые проговариваются о тайнах своей страны, чистим; своей стране её тексты придут целиком в закрытом блоке
  const { clean, count } = secretFilter(w)
  const TEXT = ['title', 'summary', 'body', 'description', 'government', 'ideology', 'culture', 'motto', 'population']
  const wash = (o, names) => { for (const k of TEXT) if (o?.[k]) o[k] = clean(o[k], names); for (const k of Object.keys(o?.props ?? {})) o.props[k] = clean(o.props[k], names) }
  for (const s of open.states) { const n = [s.base.name]; wash(s.base, n); s.history.forEach((h) => wash(h.patch, n)); s.factions.forEach((f) => wash(f, n)) }
  for (const e of open.entries) { const n = [...(e.base.tags ?? []), e.base.name]; wash(e.base, n); e.history.forEach((h) => wash(h.patch, n)) }
  // книги чистятся своим правилом: в учебнике выбрасывается вся строка о тайне, а не обрывок
  const books = playerBooks(w, open.entries)
  open.entries.push(...books.open)
  const nameOf = new Map(w.states.map((s) => [s.id, s.base.name]))
  for (const l of open.legislatures ?? []) { const n = [nameOf.get(l.stateId)]; wash(l, n); l.factions.forEach((f) => wash(f, n)) }
  const blocks = site ? new Map() : new Map([...countries].map(([id, c]) => [id, { ...c, entries: [...c.entries.filter((e) => e.kind !== 'note').map(({ powerScreen, ...e }) => e), ...books.own(id, c.entries), ...noSecrets(known.own(id).filter((x) => !c.entries.some((e) => e.id === x)).map((x) => openEntry(byId.get(x))))], intel: intelFor(w, t, id, override), reports: econ.reports[id] ?? {}, inventions: (w.techTree?.nodes ?? []).filter((n) => n.graft && c.state.base.tech?.tree?.[n.id]) }]))
  // правитель знает свои кланы и дома: какое войско чьё, но не чужие кошельки
  for (const [id, c] of blocks) c.domains = noSecrets((w.domains ?? []).filter((d) => d.stateId === id).map(({ econ, ...d }) => d))
  // заметки мастера не видит даже своя страна
  for (const [id, c] of blocks) blocks.set(id, JSON.parse(JSON.stringify(c, (k, v) => (k === 'masterNote' ? undefined : v))))
  return { open, blocks, cut: count(), domain: (id) => noSecrets(calc.domainPack(w, id, econ.reports)) }
}
