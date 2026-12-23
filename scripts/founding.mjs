// Год основания каждого города и места на суше. Мир v113.
//   node --max-old-space-size=8192 --import ./scripts/lib/safe-write.mjs scripts/founding.mjs [--dry]
// Правила: прямая дата из лора главнее всего; дальше ни один город не моложе первого упоминания о себе
// (событие, хроника, место на карте, житель); остальное: волна заселения от старых городов к глуши.
import fs from 'node:fs'
import sharp from 'sharp'

const FILE = 'resources/default-world/world.json', YEAR = 500, dry = process.argv.includes('--dry')
const w = JSON.parse(fs.readFileSync(FILE, 'utf8'))
const day = (year) => (year > 0 ? year - 1 : year) * YEAR
const NOW = w.calendar.present
const world = w.maps.find((m) => m.kind === 'world')
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
const rnd = (s) => { let h = hash(s); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

// ---------- места, оказавшиеся в море ----------
const { data, info } = await sharp('resources/default-world/' + world.provinceMap).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const kx = info.width / world.width, ky = info.height / world.height
const provAt = (x, y) => {
  const X = Math.floor(x * kx), Y = Math.floor(y * ky)
  if (X < 0 || Y < 0 || X >= info.width || Y >= info.height) return 0
  const i = (Y * info.width + X) * 4
  return data[i + 3] < 128 ? 0 : data[i] * 256 + data[i + 1]
}
// этим положено быть в воде: морские бои, рейды, отмели, скала в лиге от берега, камень Стены
const AFLOAT = new Set(['lore-lg-battle-convoy-1008', 'lore-cr-roads', 'lore-cr-tilhaven', 'lore-el-stone-10', 'lore-uu-raid996', 'lore-gs-raid996', 'lore-gs-wreck', 'lore-od-reef', 'lore-oz-last-signal', 'lore-pi-shoal', 'lore-az-rock'])
const ashore = (x, y, pad) => { for (let a = 0; a < 8; a++) if (!provAt(x + pad * Math.cos(a * 0.785), y + pad * Math.sin(a * 0.785))) return false; return provAt(x, y) > 0 }
const toLand = (x, y, pad) => {
  if (ashore(x, y, pad)) return null
  for (const p of [pad, pad / 2, 1]) for (let d = 1; d < 70; d++) for (let a = 0; a < 32; a++) {
    const X = x + d * Math.cos(a / 5.093), Y = y + d * Math.sin(a / 5.093)
    if (ashore(X, Y, p)) return [Math.round(X * 10) / 10, Math.round(Y * 10) / 10]
  }
  return null
}
let moved = 0, settled = 0
for (const p of w.places) if (p.mapId === world.id && !AFLOAT.has(p.id) && !provAt(p.x, p.y)) { const q = toLand(p.x, p.y, 3); if (q) { [p.x, p.y] = q; moved++ } }
// поселения у самой кромки отступают от воды; дальше своей провинции не уходят
for (const p of w.provinces) {
  const s = p.settlement
  if (!s || ['port', 'fishing', 'grandport'].includes(s.type)) continue
  const q = toLand(s.x, s.y, 5)
  if (q && provAt(...q) === p.id && Math.hypot(q[0] - s.x, q[1] - s.y) < 12) { [s.x, s.y] = q; settled++ }
}

// ---------- первое упоминание ----------
const towns = w.provinces.filter((p) => p.settlement)
const stem = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/[аеиоуыэюяйь]+$/, '')
const byStem = new Map()
for (const p of towns) if (!/\s/.test(p.name) && p.name.length >= 5) { const k = stem(p.name); if (k.length >= 4) (byStem.get(k) ?? byStem.set(k, []).get(k)).push(p) }
const cap = new Map() // id провинции → [день, откуда]
const note = (p, date, why) => { if (date != null && (!cap.has(p.id) || cap.get(p.id)[0] > date)) cap.set(p.id, [date, why]) }
const named = (text) => {
  const out = new Set()
  for (const [word] of text.matchAll(/[А-ЯЁ][а-яё'-]{3,}/g)) {
    const t = word.toLowerCase().replace(/ё/g, 'е')
    for (let n = t.length; n >= Math.max(4, t.length - 4); n--) for (const p of byStem.get(t.slice(0, n)) ?? []) out.add(p)
  }
  return out
}
const text = (o) => [o.base?.name, o.base?.summary, o.base?.body, o.base?.description].filter(Boolean).join('\n')
for (const e of w.entries) {
  const t = text(e)
  if (e.kind === 'event' && e.from != null) for (const p of named(t)) note(p, e.from, e.base.name)
  // житель: город стоял хотя бы к его тридцати годам или к смерти
  else if (e.kind === 'character' && e.from != null) for (const p of named((e.base.summary ?? '').slice(0, 400))) note(p, Math.min(e.to ?? Infinity, e.from + 30 * YEAR), e.base.name)
}
// строки хроник: «- **606 г.** ...»
const chron = (t) => { for (const line of t.split('\n')) { const m = line.match(/\*\*[^*\d]{0,12}(\d{1,4})\s*г\./); if (m && +m[1] <= 1010) for (const p of named(line)) note(p, day(+m[1]), line.slice(0, 80)) } }
for (const o of [...w.states, ...w.entries]) chron(text(o))
const byMap = new Map(towns.filter((p) => p.cityMapId).map((p) => [p.cityMapId, p]))
for (const pl of w.places) {
  const p = pl.mapId === world.id ? byMap.get(pl.innerMapId) : byMap.get(pl.mapId)
  if (p && pl.from != null) note(p, pl.from, pl.base.name)
  if (pl.mapId === world.id && pl.from != null) { const q = towns.find((t) => t.id === provAt(pl.x, pl.y)); if (q && Math.hypot(q.settlement.x - pl.x, q.settlement.y - pl.y) < 14 && pl.base.type !== 'landmark') note(q, pl.from, pl.base.name) }
}

// ---------- прямые даты лора ----------
const EXACT = { 'Луксолия': 606, 'Солия': 606 }

// ---------- волна заселения ----------
const capitals = new Set(w.places.filter((p) => p.base.type === 'capital').flatMap((p) => [p.innerMapId, w.provinces.find((q) => q.id === provAt(p.x, p.y))?.cityMapId]).filter(Boolean))
const old = /древн|старейш|испокон|незапамятн|до начала эпохи|тысяч[аиу] лет/i, young = /недавно (основан|постав|вырос)|нов(ый|ая|ое) (посёлок|деревня|хутор|поселение)|переселенц/i
const span = { city: [-300, 520], port: [-160, 640], town: [-80, 780], castle: [60, 780], temple: [-180, 760], tower: [120, 860], ruins: [-600, -120] }
const year = new Map()
const seat = (p) => capitals.has(p.cityMapId)
const clampCap = (p, y) => { const c = cap.get(p.id); return c ? Math.min(y, Math.floor(c[0] / YEAR) - 4 - Math.floor(rnd(p.id + 'c') * 60)) : y }
for (const p of towns) {
  const t = p.settlement.type, r = rnd(p.id + p.name)
  if (EXACT[p.name]) { year.set(p.id, EXACT[p.name]); continue }
  const s = seat(p) ? [-420, -30] : span[t]
  if (!s) continue
  let y = s[0] + (s[1] - s[0]) * Math.pow(r, t === 'city' ? 1.25 : 1)
  if (old.test(p.description ?? '')) y = Math.min(y, -40 - r * 260)
  year.set(p.id, clampCap(p, Math.round(y)))
}
const cores = towns.filter((p) => year.has(p.id) && p.settlement.type !== 'ruins')
for (const p of towns) {
  if (year.has(p.id)) continue
  // деревня появляется вслед за ближним городом или замком: чем дальше и суровее, тем позже
  let best = Infinity
  for (const c of cores) { const d = Math.hypot(c.x - p.x, c.y - p.y), y = year.get(c.id) + d * 1.5; if (y < best) best = y }
  const r = rnd(p.name + p.id), hard = { 4: 90, 5: 150, 6: 110, 2: 40 }[p.terrain] ?? 0
  let y = Math.max(best, -260) + 15 + hard * (0.4 + r) - Math.log(1 - 0.985 * rnd(p.id + 'v')) * 330
  if (old.test(p.description ?? '')) y = Math.min(y, 40 + r * 120)
  if (young.test(p.description ?? '')) y = Math.max(y, 930 + r * 55)
  if (y > 985) y = 640 + r * 345
  year.set(p.id, clampCap(p, Math.round(y)))
}
let n = 0
const maps = new Map(w.maps.map((m) => [m.id, m]))
for (const p of towns) {
  let y = year.get(p.id)
  if (y === 0) y = 1
  p.settlement.founded = day(y) + (y === EXACT[p.name] ? 0 : Math.floor(rnd(p.id + 'd') * YEAR))
  if (p.cityMapId && maps.has(p.cityMapId)) { maps.get(p.cityMapId).founded = p.settlement.founded; n++ }
}
// планы мест, у которых нет своей провинции: место с датой появляется в эту дату, без даты стоит с древности
for (const pl of w.places) { const m = maps.get(pl.innerMapId); if (m && m.founded == null && pl.mapId === world.id) { m.founded = pl.from != null ? pl.from - Math.floor(rnd(pl.id) * 80) * YEAR : day(-60 - Math.floor(rnd(pl.id) * 200)); n++ } }

// карты без метки на карте мира (Аурхафен, Ул-гхайм…): по одноимённой провинции или с древности
for (const m of w.maps) if (m.kind === 'city' && m.founded == null) {
  const same = towns.find((p) => p.name === m.name.replace(/ — план города$/, ''))
  m.founded = same?.settlement.founded ?? day(-60 - Math.floor(rnd(m.id) * 200)); n++
}

// ---------- проверка ----------
const bad = towns.filter((p) => cap.has(p.id) && p.settlement.founded > cap.get(p.id)[0])
const hist = {}
for (const p of towns) { const y = Math.floor(p.settlement.founded / YEAR), k = y < 0 ? 'до смерти дракона' : `${Math.floor(y / 100) * 100}`.padStart(4); hist[k] = (hist[k] ?? 0) + 1 }
console.log('карт с датой', n, 'без даты', w.maps.filter((m) => m.kind === 'city' && m.founded == null).length, '| с упоминанием в лоре', cap.size, '| моложе своего упоминания', bad.length)
console.log('мест вынесено на берег', moved, '| поселений отодвинуто от воды', settled, '| в море без причины', w.places.filter((p) => p.mapId === world.id && !AFLOAT.has(p.id) && !provAt(p.x, p.y)).length)
console.log(hist)
for (const name of ['Хаусслер', 'Дальау', 'Луксолия', 'Верендорф', 'Ятаган', 'Снахауг', 'Кирхберг']) { const p = towns.find((q) => q.name === name); if (p) console.log(name, p.settlement.type, Math.floor(p.settlement.founded / YEAR) + 1, cap.get(p.id)?.[1] ?? '') }
if (bad.length || w.maps.some((m) => m.founded > NOW)) { console.error('ОШИБКА в датах'); process.exit(1) }
if (!dry) { w.version = Math.max(w.version ?? 0, 113); fs.writeFileSync(FILE, JSON.stringify(w, null, 1)); console.log('записано, версия', w.version) }
