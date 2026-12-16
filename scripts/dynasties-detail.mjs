// Династические древа: достраивает родословные государств (правящие дома, ветви, браки, дети, бастарды, изгнанники).
// Шаг конвейера перед books (после secret-detail, armies-detail). Идемпотентен: люди и дома заменяются по id.
// Данные — scripts/lore/dyn-*.mjs (каждый файл: export const BLOCKS = [...]); формат — docs/мастерская/7-родословные.md, раздел «Шаг dynasties-detail».
//   node scripts/dynasties-detail.mjs                      — применить к world.json и записать
//   node scripts/dynasties-detail.mjs --check [файл…]      — проверить, ничего не записывая (файлы: dyn-redania.mjs …; без списка — все)
//   node scripts/dynasties-detail.mjs --brief "Страна"     — справка для автора данных: правители, люди, хроника, связи
//   node scripts/dynasties-detail.mjs --report             — таблица «страна → дом → поколения → люди»
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { look } from './lore/families.mjs'

const worldFile = new URL('../resources/default-world/world.json', import.meta.url)
/** версия мира: 103 — династические древа (101 — тайные земли, 102 — армии; 104 и 105 — другие сессии) */
export const VERSION = 103
const HU = 'Человек (имперец)'
const PREFIX = 'lore-dy-'
export const SPOUSE_KEYS = ['spouse', 'spouse2', 'spouse3']

/** Блок данных: { tag, state?, dyn, race?, seat?, houses?, people, patch?, founders?, elected?, heirless?, note? }
 *  tag      — метка страны (как в tags у персонажей);
 *  state    — id страны (для проверки правителей и подсчёта); у страны без state блок считается «знатными семьями»;
 *  dyn      — id главного дома без lore- (ему принадлежат люди без явного дома);
 *  houses   — новые дома: [id без lore-, название, титул, краткая суть, текст];
 *  people   — кортежи [ключ, имя, пол m|f, родился, умер|null, отец, мать, супруг|[супруги], должность, текст, образ, дом, тайна, раса, внешность];
 *  patch    — связи существующих: [['@id', {father, mother, spouse, spouse2, dynasty, text, title, to}]];
 *  gaps     — для долгоживущих рас: { minParent:15, maxMother:46, maxFather:70, adult:16, spouseDiff:28 } (переопределяются);
 *  founders — существующие люди, которые основатели дома (без родителей в мире): ['@id'];
 *  elected  — true: престол выборный/нет наследника по закону (тест наследника пропускается);
 *  Ссылки: 'ключ' — человек из данных, '@id' — существующий в мире (id без lore-), null — нет. */
export function loadBlocks(files) {
  const dir = new URL('./lore/', import.meta.url)
  const names = files?.length ? files : readdirSync(dir).filter((f) => /^dyn-.*\.mjs$/.test(f)).sort()
  return Promise.all(names.map(async (f) => {
    const mod = await import(pathToFileURL(fileURLToPath(new URL(f, dir))).href)
    return (mod.BLOCKS ?? []).map((b) => ({ ...b, file: f }))
  })).then((all) => all.flat())
}

const refId = (ref) => (ref == null ? null : typeof ref !== 'string' ? ref : ref.startsWith('@') ? 'lore-' + ref.slice(1) : PREFIX + ref)
const asList = (v) => (v == null ? [] : Array.isArray(v) ? v : [v])
const stripDot = (s) => s.split(/(?<=[.!?])\s/)[0].replace(/\.$/, '') + '.'

export function applyDynastiesDetail(world, blocks) {
  const yearDays = world.calendar.months.reduce((sum, month) => sum + month.days, 0)
  const Y = (year) => Math.round((year - 1) * yearDays)
  const byId = new Map(world.entries.map((e) => [e.id, e]))
  const stats = { people: 0, houses: 0, patched: 0 }
  const created = new Map() // id → { entry, block }
  const warnings = []

  // ---------- дома ----------
  const houseEntries = []
  for (const b of blocks) {
    for (const [id, name, title, summary, body, extra] of b.houses ?? []) {
      houseEntries.push({
        id: 'lore-' + id, kind: 'dynasty', from: extra?.from != null ? Y(extra.from) : null, to: null, history: [],
        base: { name, title, image: '', summary, body, tags: [b.tag, 'родословная'], props: { seat: extra?.seat ?? b.seat ?? '' }, links: {}, ...(extra?.heraldry ? { heraldry: extra.heraldry } : {}) },
      })
    }
  }
  const houseIds = new Set(houseEntries.map((h) => h.id))
  world.entries = [...world.entries.filter((e) => !houseIds.has(e.id)), ...houseEntries]
  stats.houses = houseEntries.length

  // ---------- люди ----------
  const people = []
  for (const b of blocks) {
    for (const p of b.people ?? []) {
      const [key, name, g, born, died, father, mother, spouse, title, text, role, house, secret, race, ownLook] = p
      const id = PREFIX + key
      if (created.has(id)) { warnings.push(`${b.file}: повтор ключа ${key}`); continue }
      const age = (died ?? 1010) - born
      const links = {}
      const dy = house ? (house.startsWith('@') ? 'lore-' + house.slice(1) : 'lore-' + house) : b.dyn ? 'lore-' + b.dyn : null
      if (dy) links.dynasty = dy
      if (father) links.father = refId(father)
      if (mother) links.mother = refId(mother)
      asList(spouse).forEach((s, i) => { links[SPOUSE_KEYS[i] ?? 'spouse3'] = refId(s) })
      const portrait = `portraits/dy-${key}.webp`
      const entry = {
        id, kind: 'character', from: Y(born), to: died ? Y(died) : null, history: [],
        base: {
          name, image: existsSync(new URL('../resources/default-world/' + portrait, import.meta.url)) ? portrait : '',
          title, summary: stripDot(text), body: text, tags: [b.tag, 'родословная'],
          props: { race: race ?? b.race ?? HU, gender: g === 'f' ? 'Женский' : 'Мужской', occupation: title.split(',')[0].replace(/ \(.*\)/, ''), look: ownLook ?? look(g, age, role ?? 'folk', 'dy-' + key), ...(b.seat ? { residence: b.seat } : {}) },
          links, ...(secret ? { secret } : {}),
        },
      }
      created.set(id, { entry, block: b })
      people.push(entry)
    }
  }
  world.entries = [...world.entries.filter((e) => !created.has(e.id)), ...people]
  stats.people = people.length
  const all = new Map(world.entries.map((e) => [e.id, e]))

  // ---------- правки существующих ----------
  for (const b of blocks) {
    for (const [ref, ch] of b.patch ?? []) {
      const t = all.get(refId(ref))
      if (!t) { warnings.push(`${b.file}: patch: нет записи ${ref}`); continue }
      t.base.links ??= {}
      for (const [k, v] of Object.entries(ch)) {
        if (k === 'text') { t.base.body = v; t.base.summary = stripDot(v) }
        else if (k === 'title') t.base.title = v
        else if (k === 'secret') t.base.secret = v
        else if (k === 'to') t.to = v == null ? null : Y(v)
        else if (k === 'from') t.from = Y(v)
        else if (k === 'dynasty') t.base.links.dynasty = v.startsWith('@') ? 'lore-' + v.slice(1) : 'lore-' + v
        else if (k === 'spouse' || k === 'spouse2' || k === 'spouse3') t.base.links[k] = refId(v)
        else t.base.links[k] = refId(v) // father | mother
      }
      stats.patched++
    }
    for (const ref of b.founders ?? []) {
      const t = all.get(refId(ref))
      if (!t) { warnings.push(`${b.file}: founders: нет записи ${ref}`); continue }
      t.base.props = { ...(t.base.props ?? {}), founder: 'Основатель дома' }
    }
  }
  // основатели среди своих людей: у кого нет родителей и стоит пометка в тексте, отмечаем явно
  for (const { entry, block } of created.values()) {
    if (block.founderKeys?.includes(entry.id.slice(PREFIX.length))) entry.base.props.founder = 'Основатель дома'
  }

  // ---------- симметрия браков ----------
  const spousesOf = (e) => SPOUSE_KEYS.map((k) => e.base.links?.[k]).filter(Boolean)
  for (const e of world.entries) {
    if (e.kind !== 'character') continue
    for (const sid of spousesOf(e)) {
      const s = all.get(sid)
      if (!s || !created.has(e.id) && !created.has(sid)) continue
      if (s.kind !== 'character') continue
      s.base.links ??= {}
      if (spousesOf(s).includes(e.id)) continue
      const free = SPOUSE_KEYS.find((k) => !s.base.links[k])
      if (free) s.base.links[free] = e.id
      else warnings.push(`у ${s.base.name} (${s.id}) больше трёх браков, не вписан ${e.base.name}`)
    }
  }

  // ---------- дом правящей страны ----------
  for (const b of blocks) {
    if (!b.state || !b.dyn) continue
    const state = world.states.find((s) => s.id === b.state)
    if (!state) { warnings.push(`${b.file}: нет страны ${b.state}`); continue }
    if (!state.base.dynastyId) state.base.dynastyId = 'lore-' + b.dyn
  }
  world.version = Math.max(world.version ?? 1, VERSION)
  return { ...stats, warnings }
}

// ============================================================ проверки
const yr = (world, day) => (day == null ? null : Math.floor(day / world.calendar.months.reduce((s, m) => s + m.days, 0)) + 1)
const FORBIDDEN_OPEN = /(^|[^а-яё])(тайн|секрет|на самом деле|подмен[её]н|в действительности)/i

export function validate(world, blocks, { partial = false } = {}) {
  const problems = []
  const bad = (m) => problems.push(m)
  const E = new Map(world.entries.map((e) => [e.id, e]))
  const chars = world.entries.filter((e) => e.kind === 'character')
  const born = (e) => yr(world, e.from)
  const died = (e) => (e.to == null ? null : yr(world, e.to))
  const ctx = (e) => `${e.base.name} (${e.id.replace('lore-', '')}, ${born(e)}–${died(e) ?? ''})`
  const mine = new Set(blocks.flatMap((b) => (b.people ?? []).map((p) => PREFIX + p[0])))
  const blockOf = new Map()
  for (const b of blocks) for (const p of b.people ?? []) blockOf.set(PREFIX + p[0], b)
  const DEF_GAPS = { minParent: 15, maxMother: 46, maxFather: 70, adult: 16, spouseDiff: 28 }
  for (const b of blocks) for (const [r] of b.patch ?? []) if (!blockOf.has(refId(r))) blockOf.set(refId(r), b) // у существующих — пределы блока, который их правит
  const gapsOf = (e) => ({ ...DEF_GAPS, ...(blockOf.get(e.id)?.gaps ?? {}) })
  const touched = new Set([...mine, ...blocks.flatMap((b) => (b.patch ?? []).map(([r]) => refId(r)))])

  // ссылки ведут на людей
  for (const e of chars) {
    if (!touched.has(e.id) && !blocks.some((b) => (b.founders ?? []).some((f) => refId(f) === e.id))) continue
    for (const [k, v] of Object.entries(e.base.links ?? {})) {
      if (!['father', 'mother', 'spouse', 'spouse2', 'spouse3', 'dynasty'].includes(k)) continue
      const t = E.get(v)
      if (!t) { if (!(partial && /dy-xm/.test(v))) bad(`${ctx(e)}: ${k} → нет записи ${v}`); continue }
      if (k === 'dynasty' ? t.kind !== 'dynasty' : t.kind !== 'character') bad(`${ctx(e)}: ${k} ведёт на ${t.kind}`)
      if (k === 'father' && t.base.props?.gender === 'Женский') bad(`${ctx(e)}: отец — женщина ${t.base.name}`)
      if (k === 'mother' && t.base.props?.gender === 'Мужской') bad(`${ctx(e)}: мать — мужчина ${t.base.name}`)
    }
  }
  // имена
  const names = new Map()
  for (const e of chars) { const list = names.get(e.base.name) ?? []; list.push(e.id); names.set(e.base.name, list) }
  for (const id of mine) { const e = E.get(id); if (e && (names.get(e.base.name)?.length ?? 0) > 1) bad(`повтор имени «${e.base.name}»: ${names.get(e.base.name).join(', ')}`) }
  // возраст и браки
  for (const e of chars) {
    if (!touched.has(e.id)) continue
    const b = born(e), d = died(e)
    if (b == null) { bad(`${ctx(e)}: нет года рождения`); continue }
    if (d != null && d < b) bad(`${ctx(e)}: умер раньше рождения`)
    if (d != null && d > 1010) bad(`${ctx(e)}: умер после 1010`)
    if (b > 1010) bad(`${ctx(e)}: родился после 1010`)
    const G = gapsOf(e)
    for (const [k, minAge, maxAge] of [['father', G.minParent, G.maxFather], ['mother', G.minParent, G.maxMother]]) {
      const p = E.get(e.base.links?.[k]); if (!p) continue
      const pb = born(p), pd = died(p)
      if (pb == null) continue
      if (b - pb < minAge) bad(`${ctx(e)}: ${k === 'father' ? 'отец' : 'мать'} ${ctx(p)} старше всего на ${b - pb}`)
      if (b - pb > maxAge) bad(`${ctx(e)}: ${k === 'father' ? 'отец' : 'мать'} ${ctx(p)} старше на ${b - pb} — слишком много`)
      if (pd != null && k === 'mother' && b > pd) bad(`${ctx(e)}: рождён после смерти матери ${ctx(p)}`)
      if (pd != null && k === 'father' && b > pd + 1) bad(`${ctx(e)}: рождён позже чем через год после смерти отца ${ctx(p)}`)
    }
    for (const k of SPOUSE_KEYS) {
      const s = E.get(e.base.links?.[k]); if (!s) continue
      const sb = born(s), sd = died(s)
      if (sb == null) continue
      const from = Math.max(b, sb) + G.adult, to = Math.min(d ?? 1010, sd ?? 1010)
      if (from > to) bad(`${ctx(e)} и ${ctx(s)}: нет общих лет, когда оба старше ${G.adult} (брак невозможен)`)
      if (Math.abs(b - sb) > G.spouseDiff) bad(`${ctx(e)} и ${ctx(s)}: разница в возрасте ${Math.abs(b - sb)}`)
      if (!spouseBack(s, e.id)) bad(`${ctx(e)}: супруг ${ctx(s)} не ссылается обратно`)
    }
    // дети в браке: оба родителя в одном браке
    const f = E.get(e.base.links?.father), m = E.get(e.base.links?.mother)
    if (f && m && mine.has(e.id)) {
      const fs = spousesOfLinks(f)
      if (!fs.includes(m.id)) bad(`${ctx(e)}: отец ${f.base.name} и мать ${m.base.name} не в браке (нет ссылки супруга)`)
    }
    // откровенные тайны в открытом тексте
    if (mine.has(e.id) && FORBIDDEN_OPEN.test(e.base.body ?? '')) bad(`${ctx(e)}: в открытом тексте тайна/секрет (должно быть в secret)`)
    if (mine.has(e.id) && (e.base.body ?? '').length < 70) bad(`${ctx(e)}: текст короче 70 знаков`)
    if (mine.has(e.id) && !(e.base.title ?? '').trim()) bad(`${ctx(e)}: нет должности`)
  }
  function spouseBack(s, id) { return spousesOfLinks(s).includes(id) }
  function spousesOfLinks(e) { return SPOUSE_KEYS.map((k) => e.base.links?.[k]).filter(Boolean) }

  // циклы по предкам
  for (const e of chars) {
    if (!touched.has(e.id)) continue
    let cur = [e.id]; const seen = new Set()
    for (let i = 0; i < 60 && cur.length; i++) {
      const next = []
      for (const id of cur) { const x = E.get(id); for (const k of ['father', 'mother']) { const p = x?.base.links?.[k]; if (p) { if (p === e.id) bad(`${ctx(e)}: сам себе предок`); if (!seen.has(p)) { seen.add(p); next.push(p) } } } }
      cur = next
    }
  }

  // правители
  const founders = new Set(blocks.flatMap((b) => (b.founders ?? []).map(refId)))
  for (const b of blocks) {
    if (!b.state) continue
    const st = world.states.find((s) => s.id === b.state)
    if (!st) { bad(`${b.file}: нет страны ${b.state}`); continue }
    const rulerIds = new Set([st.base.rulerId, ...(st.history ?? []).map((h) => h.patch?.rulerId)].filter(Boolean))
    for (const rid of rulerIds) {
      const r = E.get(rid)
      if (!r) { bad(`${b.tag}: правитель ${rid} — нет записи`); continue }
      const fnd = r.base.props?.founder || founders.has(rid) || (b.founderKeys ?? []).some((k) => PREFIX + k === rid)
      if (!r.base.links?.father && !r.base.links?.mother && !fnd) bad(`${b.tag}: правитель ${ctx(r)} без родителей и без пометки основателя`)
    }
    const cur = E.get(st.base.rulerId)
    if (cur && cur.to == null && !b.elected) {
      const kids = chars.filter((c) => c.to == null && (c.base.links?.father === cur.id || c.base.links?.mother === cur.id))
      const heirs = chars.filter((c) => c.to == null && /наследник|наследниц|преемник|регент/i.test(c.base.title ?? '') && c.base.links?.dynasty && c.base.links.dynasty === cur.base.links?.dynasty)
      if (!kids.length && !heirs.length) bad(`${b.tag}: у живого правителя ${ctx(cur)} нет ни живых детей, ни наследника (title с «наследник»)`)
    }
  }
  // связи правителей с человеком из history вне блока не проверяем
  return problems
}

/** Поколения: самая длинная цепочка отец/мать → ребёнок в семье (по всем людям, связанным с домами блока) */
export function report(world, blocks) {
  const E = new Map(world.entries.map((e) => [e.id, e]))
  const chars = world.entries.filter((e) => e.kind === 'character')
  const gen = new Map()
  const g = (id, stack = new Set()) => {
    if (gen.has(id)) return gen.get(id)
    if (stack.has(id)) return 1
    stack.add(id)
    const e = E.get(id)
    let v = 1
    for (const k of ['father', 'mother']) { const p = e?.base.links?.[k]; if (p && E.has(p)) v = Math.max(v, g(p, stack) + 1) }
    gen.set(id, v); stack.delete(id); return v
  }
  const rows = []
  for (const b of blocks) {
    const dyns = new Set([b.dyn && 'lore-' + b.dyn, ...(b.houses ?? []).map((h) => 'lore-' + h[0]), ...(b.people ?? []).map((p) => p[11] ? (p[11].startsWith('@') ? 'lore-' + p[11].slice(1) : 'lore-' + p[11]) : null)].filter(Boolean))
    const state = b.state ? world.states.find((s) => s.id === b.state) : null
    if (state?.base.dynastyId) dyns.add(state.base.dynastyId)
    const members = chars.filter((c) => dyns.has(c.base.links?.dynasty))
    const newOnes = members.filter((c) => c.id.startsWith(PREFIX))
    if (!members.length) { rows.push({ file: b.file, tag: b.tag, houses: dyns.size, people: 0, added: 0, gens: 0, years: '', rulers: 0 }); continue }
    // нормируем поколения в рамках блока: от самого старшего предка в блоке
    const ids = new Set(members.map((m) => m.id))
    const local = new Map()
    const lg = (id, stack = new Set()) => {
      if (local.has(id)) return local.get(id)
      if (stack.has(id)) return 1
      stack.add(id)
      const e = E.get(id); let v = 1
      for (const k of ['father', 'mother']) { const p = e?.base.links?.[k]; if (p && ids.has(p)) v = Math.max(v, lg(p, stack) + 1) }
      local.set(id, v); stack.delete(id); return v
    }
    const gens = Math.max(...members.map((m) => lg(m.id)))
    const yrs = members.map((m) => yr(world, m.from)).filter((x) => x != null)
    const rulers = state ? new Set([state.base.rulerId, ...(state.history ?? []).map((h) => h.patch?.rulerId)].filter(Boolean)).size : 0
    rows.push({ file: b.file, tag: b.tag, houses: dyns.size, people: members.length, added: newOnes.length, gens, years: `${Math.min(...yrs)}–${Math.max(...yrs)}`, rulers })
  }
  return rows
}

// ============================================================ справка для авторов данных
function brief(world, name) {
  const E = new Map(world.entries.map((e) => [e.id, e]))
  const state = world.states.find((s) => s.base.name === name || s.id.startsWith(name))
  if (!state) { console.log('нет страны', name, '\nесть:', world.states.map((s) => s.base.name).join('; ')); return }
  const y = (d) => yr(world, d)
  const line = (e) => `${e.id.replace('lore-', '')} | ${e.base.name} | ${y(e.from)}–${y(e.to) ?? ''} | ${e.base.props?.gender?.[0] ?? '?'} | ${e.base.title ?? ''} | отец:${(e.base.links?.father ?? '').replace('lore-', '')} мать:${(e.base.links?.mother ?? '').replace('lore-', '')} супр:${SPOUSE_KEYS.map((k) => (e.base.links?.[k] ?? '').replace('lore-', '')).filter(Boolean).join(',')} дом:${(e.base.links?.dynasty ?? '').replace('lore-', '')}`
  console.log(`# ${state.base.name} (id ${state.id}) | ${state.base.government}\nправитель: ${state.base.ruler} [${state.base.rulerId}]; дом страны: ${state.base.dynastyId ?? '—'}; метка: ${(E.get(state.base.rulerId)?.base.tags ?? []).join('/')}`)
  console.log('\n## Правители (history)')
  for (const h of state.history ?? []) if (h.patch?.rulerId) { const r = E.get(h.patch.rulerId); console.log(`${y(h.date)}: ${h.patch.ruler ?? h.patch.rulerTitle} → ${r ? line(r) : h.patch.rulerId + ' (НЕТ ЗАПИСИ)'}`) }
  const tag = (E.get(state.base.rulerId)?.base.tags ?? [])[0] ?? state.base.name
  const people = world.entries.filter((e) => e.kind === 'character' && (e.base.tags ?? []).includes(state.base.name))
  const dyns = new Set(people.map((p) => p.base.links?.dynasty).filter(Boolean)); if (state.base.dynastyId) dyns.add(state.base.dynastyId)
  console.log('\n## Дома страны (' + dyns.size + ')')
  for (const d of dyns) { const de = E.get(d); console.log(`${d.replace('lore-', '')} | ${de?.base.name ?? '??'} | ${(de?.base.summary ?? '').slice(0, 120)}`) }
  console.log('\n## Люди с меткой «' + state.base.name + '» (' + people.length + ')')
  for (const p of people.sort((a, b) => (a.from ?? 0) - (b.from ?? 0))) console.log(line(p))
  console.log('\n## Связи государства')
  const S = new Map(world.states.map((s) => [s.id, s.base.name]))
  for (const r of world.relations ?? []) if (r.a === state.id || r.b === state.id) console.log(`${r.kind} ${r.base}: ${S.get(r.a === state.id ? r.b : r.a)} — ${(r.note ?? '').split('\n')[0].slice(0, 140)}`)
  const chron = `docs/лор/хроники/${state.base.name}.md`
  console.log('\n## Хроника:', existsSync(new URL('../' + chron, import.meta.url)) ? chron : 'нет файла')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const world = JSON.parse(readFileSync(worldFile, 'utf8'))
  if (args[0] === '--brief') { brief(world, args.slice(1).join(' ')); process.exit(0) }
  const check = args[0] === '--check' || args[0] === '--report'
  const files = check ? args.slice(1).filter((f) => !f.startsWith('--')) : []
  const blocks = await loadBlocks(files)
  const result = applyDynastiesDetail(world, blocks)
  for (const w of result.warnings) console.log('⚠', w)
  const problems = validate(world, blocks, { partial: files.length > 0 })
  if (args[0] === '--report' || check) {
    const rows = report(world, blocks)
    const pad = (s, n) => String(s).padEnd(n)
    for (const r of rows) console.log(`${pad(r.tag, 36)} домов ${pad(r.houses, 3)} людей ${pad(r.people, 4)} (+${pad(r.added, 4)}) поколений ${pad(r.gens, 3)} годы ${pad(r.years, 10)} правителей ${r.rulers}`)
  }
  if (check) {
    for (const p of problems) console.log('✗', p)
    console.log(problems.length || result.warnings.length ? `✗ проблем: ${problems.length}, предупреждений: ${result.warnings.length}` : `OK: домов ${result.houses}, людей ${result.people}, правок ${result.patched}`)
    process.exit(problems.length || result.warnings.length ? 1 : 0)
  }
  writeFileSync(worldFile, JSON.stringify(world))
  console.log('Династические древа:', { houses: result.houses, people: result.people, patched: result.patched })
  if (problems.length) { for (const p of problems.slice(0, 40)) console.log('✗', p); console.log(`✗ проблем: ${problems.length} (см. scripts/test-dynasties.mjs)`) }
}
