// Мир для полного приложения игрока (интерфейс редактора, только просмотр).
// node scripts/player/full.mjs <world.json> <папка default-world сборки> <коды.json>
// В world.json — общий мир: всё, что видно любому игроку (карта, города и их 3D, правители, лор).
// В private/<id>.bin — закрытая часть страны (GCB1, ключ — код страны): казна, армия, законы, тайны и разведка о других странах.
// Парламенты, механики власти и силы (без долей) открыты всем; доли сил, казну и войско чужих видно только через разведку.
import { createHmac, pbkdf2Sync, randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { encrypt, codesFrom } from './export.mjs'
import { countryData } from './world.mjs'
import { secretFilter } from './secrets.mjs'

const STATE_OPEN = ['name', 'fullName', 'color', 'flag', 'motto', 'ruler', 'rulerTitle', 'rulerId', 'government', 'ideology',
  'religion', 'religionId', 'capitalId', 'population', 'culture', 'languages', 'description', 'dynastyId', 'overlordId', 'diplomacy', 'heraldry']
// закрытые поля, которые интерфейс ждёт всегда, — пустыми
const CLOSED = { army: '', navy: '', economy: '', treasury: '', laws: '', stability: 0, customFields: [] }
const ENTRY_BASE = ['name', 'title', 'summary', 'body', 'image', 'tags', 'links', 'heraldry', 'props', 'stateId', 'advisors', 'council']

// разведка и поля механик власти — из кода редактора (TS), собранного esbuild-ом
async function calc() {
  const file = join(tmpdir(), 'gleuderoff-intel-calc.mjs')
  await build({ entryPoints: [fileURLToPath(new URL('./intel-calc.ts', import.meta.url))], bundle: true, platform: 'node', format: 'esm', outfile: file, logLevel: 'warning' })
  return import(pathToFileURL(file).href + '?' + Date.now())
}
const keep = (o, keys) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => keys.includes(k)))
const openHistory = (h, keys) => (h ?? []).map((c) => ({ ...c, patch: keep(c.patch, keys) })).filter((c) => Object.keys(c.patch).length)
// тайны убираем везде, где бы они ни лежали
function noSecrets(o) {
  if (Array.isArray(o)) return o.map(noSecrets)
  if (!o || typeof o !== 'object') return o
  // Совет Покровов: игрокам известно только число, которое приносит Печатник
  if (o.knowers && o.dawns) o = { ...o, knowers: [], years: o.years.map((y) => ({ ...y, real: y.official, who: [] })), gods: o.gods.map(({ cover, holder, ...g }) => g) }
  return Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'secret' && k !== 'masterNote').map(([k, v]) => [k, noSecrets(v)]))
}

const ARTICLES = new URL('../../src/renderer/src/articles/', import.meta.url)

/** Кто кому известен. open — знают все; own(id) — знает эта страна сверх общего.
 *  Всем: правители (нынешние и прошлые), их дома и супруги, главы сил и собраний, герои статей, боги, народы, веры и события.
 *  Стране: свои люди, дома и ведомства; соседи и союзники — двор правителя; встреченные по игре (`world.known[страна]`, действие ВПИ `meet`). */
export function knownEntries(w) {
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
  if (existsSync(ARTICLES)) for (const f of readdirSync(ARTICLES)) if (f.endsWith('.md')) for (const [, id] of readFileSync(new URL(f, ARTICLES), 'utf8').matchAll(/portrait:([\w-]+)/g)) put(open, id)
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

export async function playerWorld(path, out, codesPath) {
  const w = JSON.parse(await readFile(path, 'utf8'))
  const site = codesPath === null // открытый сайт: кодов и закрытых блоков нет
  const codes = site ? {} : await codesFrom(codesPath)
  const countries = countryData(w)
  const { truth, intelFor, POWER_KEYS, econPack } = await calc()
  const ENTRY_OPEN = [...ENTRY_BASE, ...POWER_KEYS]
  for (const e of w.entries) if (POWER_KEYS.some((k) => e.base[k])) e.powerScreen = true
  const known = knownEntries(w)
  const openEntry = ({ powerScreen, ...e }) => ({ ...e, base: keep(e.base, ENTRY_OPEN), history: openHistory(e.history, ENTRY_OPEN) })
  const byId = new Map(w.entries.map((e) => [e.id, e]))
  const overPath = new URL('../../docs/игрок/разведка.json', import.meta.url)
  const override = existsSync(overPath) ? JSON.parse(await readFile(overPath, 'utf8')) : undefined
  const t = truth(w)
  const econ = econPack(w)
  const pub = {
    ...w,
    states: w.states.map((s) => ({ ...s, base: { ...CLOSED, ...keep(s.base, STATE_OPEN) }, history: openHistory(s.history, STATE_OPEN), factions: (s.factions ?? []).map(({ influence, ...x }) => ({ ...x, influence: 0 })) })),
    entries: w.entries.filter((e) => known.open.has(e.id)).map(openEntry),
    known: undefined,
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
  const nameOf = new Map(w.states.map((s) => [s.id, s.base.name]))
  for (const l of open.legislatures ?? []) { const n = [nameOf.get(l.stateId)]; wash(l, n); l.factions.forEach((f) => wash(f, n)) }
  console.log('убрано предложений о тайнах:', count())
  await rm(join(out, 'private'), { recursive: true, force: true })
  if (site) {
    open.build = Date.now()
    await rm(join(out, 'directory.json'), { force: true })
    await writeFile(join(out, 'world.json'), JSON.stringify(open))
    console.log('мир сайта:', Math.round(JSON.stringify(open).length / 1e6), 'МБ, записей', open.entries.length)
    return open
  }
  await mkdir(join(out, 'private'), { recursive: true })
  // указатель «код → страна» без перебора: PBKDF2 с отдельной солью, как в лёгком приложении
  const salt = randomBytes(16)
  const ids = {}
  for (const [id, c] of countries) {
    const code = codes[id]
    if (typeof code !== 'string' || !code.trim()) throw Error('Нет кода страны ' + id)
    ids[pbkdf2Sync(code, salt, 600000, 32, 'sha256').toString('base64')] = id
    await writeFile(join(out, 'private', id + '.bin'), encrypt(id, JSON.stringify({ ...c, entries: [...c.entries.map(({ powerScreen, ...e }) => e), ...noSecrets(known.own(id).filter((x) => !c.entries.some((e) => e.id === x)).map((x) => openEntry(byId.get(x))))], intel: intelFor(w, t, id, override), reports: econ.reports[id] ?? {}, inventions: (w.techTree?.nodes ?? []).filter((n) => n.graft && c.state.base.tech?.tree?.[n.id]) }), code))
  }
  await writeFile(join(out, 'directory.json'), JSON.stringify({ salt: salt.toString('base64'), ids }))
  open.build = Date.now()
  open.revision = createHmac('sha256', salt).update(String(open.build)).digest('hex').slice(0, 16)
  await writeFile(join(out, 'world.json'), JSON.stringify(open))
  console.log('мир игрока:', Math.round(JSON.stringify(open).length / 1e6), 'МБ общего, стран под кодом:', countries.size)
}

import { fileURLToPath } from 'node:url'
if (process.argv[1] && fileURLToPath(import.meta.url) === (await import('node:path')).resolve(process.argv[1])) await playerWorld(...process.argv.slice(2))
