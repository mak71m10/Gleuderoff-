import { oathStones, oathStonesName } from '../src/renderer/src/city3d/humanSouthSites.ts'
import { bowlRadius, caveMouths, uglukNames, uglukStyles } from '../src/renderer/src/city3d/ugluk.ts'
// Карты городов. Одной командой: node scripts/city-maps.mjs gen [slug …] — по карте рельефа смотрит, где у
// города вода, генератор Watabou в скрытом окне (scripts/city-gen.cjs) строит план и кладёт его
// в source-maps/cities/<slug>.json; затем план → наша карта в стиле
// Gleuderoff (maps/cities/<slug>.webp), контуры зданий для приложения (maps/cities/<slug>.plan.json),
// карта города в world.maps, примечательные здания — метками на ней. Параметры городов — lore/cities.mjs.
import { checkPlan, densityOf, keepsDensity } from './city-check.mjs'
import { applyDense } from './lib/city-profiles.mjs'
import organic from './city-organic.mjs'
import sharp from 'sharp'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'
import { CITY_MAPS, ORGANIC } from './lore/cities.mjs'
import { autoCities } from './lore/cities-auto.mjs'
import { extractTerrainPatch } from './lib/world-terrain.mjs'
import { applyCustomCountries, customStates } from './lib/city-custom-countries.mjs'

const defaultWorld = 'resources/default-world/world.json'
const WORLD = process.env.CITY_WORLD_INPUT ?? defaultWorld
const worldOutput = process.env.CITY_WORLD_OUTPUT ?? WORLD
if (process.env.CITY_WORLD_INPUT && process.env.NO_WORLD !== '1' &&
    [WORLD, defaultWorld].some((file) => resolve(file) === resolve(worldOutput))) {
  throw new Error('Для внешнего источника укажите отдельный CITY_WORLD_OUTPUT или NO_WORLD=1')
}
const OUT = 'resources/default-world/maps/cities'
const world = JSON.parse(readFileSync(WORLD, 'utf8'))
const worldMap = world.maps.find((m) => m.kind === 'world')
// города, описанные вручную (cities.mjs), и все остальные города, городки, порты и кастры — по описаниям из мира
const new13 = process.env.CITY_NEW_13 === '1'
if (new13 && process.env.NO_WORLD !== '1') throw Error('Регистрация через city-new-13.mjs')
const CITIES = new13 ? (await import('./lib/city-new-13.mjs')).newCities(world) : [...CITY_MAPS, ...(await autoCities(world, CITY_MAPS, customStates))]
if (!new13) await applyCustomCountries(world, CITIES, ORGANIC)
// 680 (хутора Хравнингов) идёт в world.json раньше 739 (столица lore-no-ting), поэтому слаги у autoCities меняются местами
const tvCap = CITIES.find((c) => c.place === 'lore-no-ting' && c.slug === 'tingvell2')
const tv680 = CITIES.find((c) => !c.place && c.province === 'Тингвёлль' && c.slug === 'tingvell')
if (tvCap && tv680) { tvCap.slug = 'tingvell'; tv680.slug = 'tingvell2' }
for (const c of CITIES) if (!new13 && ORGANIC[c.slug]) Object.assign(c, { custom: 'city-organic.mjs', grow: ORGANIC[c.slug] })
// авто-города с grow из карты мира (lore/city-grow.mjs) строит тот же органический генератор, а не Watabou
for (const c of CITIES) if (c.auto && c.grow && !c.custom) c.custom = 'city-organic.mjs'
applyDense(world, CITIES)
// эталонный спецплан столицы Высокогорного Княжества
for (const c of CITIES) if (c.slug === 'himmelskrants') c.custom = 'himmelskrants-plan.mjs'
const stateArg = process.argv.find((arg) => arg.startsWith('--state='))
const country = stateArg?.slice('--state='.length)
// После регистрации не заменять Весланд и Ибн-Ир старыми автопланами.
const registered = !new13 && world.places.some(p => p.id === 'lore-al-capital' && p.innerMapId === 'map-city-luchelella')
const reserved = registered ? (await import('./lib/city-new-13.mjs')).citySlugs : new Set()
const selected = CITIES.filter(c => (!stateArg || c.state === country) && !reserved.has(c.slug))
if (process.argv.slice(2).some(s => reserved.has(s))) throw Error('Перестроить через city-new-13.mjs --generate')
if (stateArg && !selected.length) throw new Error(`Нет городов государства «${country}»`)
// проба типа без правки мира: GROW_TEST='{"slug":{"type":"cross",…}}' — пишет только план и svg, без картинки и world.json
const GROW_TEST = process.env.GROW_TEST ? JSON.parse(process.env.GROW_TEST) : null
if (GROW_TEST) for (const c of CITIES) if (GROW_TEST[c.slug]) Object.assign(c, { custom: 'city-organic.mjs', grow: GROW_TEST[c.slug] })
// список заданий для scripts/city-gen.cjs — файлом: сотни деревень не влезают в командную строку Windows
const listFile = (items) => {
  const f = join(tmpdir(), `gleuderoff-cities-${process.pid}.json`)
  writeFileSync(f, JSON.stringify(items))
  return `--list=${f}`
}
const seedOf = (s) => ([...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) % 2000000000) + 1

/** Где город на карте мира: поселение провинции или место-столица */
const anchor = (c) => {
  if (new13) return { x: c.x, y: c.y }
  const ps = c.provId != null ? world.provinces.filter((x) => x.id === c.provId) : world.provinces.filter((x) => x.name === c.province)
  if (c.place) {
    const pl = world.places.find((x) => x.id === c.place)
    if (pl) {
      const p = ps.length > 1 ? ps.reduce((a, b) => (Math.hypot(b.x - pl.x, b.y - pl.y) < Math.hypot(a.x - pl.x, a.y - pl.y) ? b : a)) : ps[0]
      return { p, x: pl.x, y: pl.y, place: pl }
    }
  }
  const p = ps[0]
  if (p?.settlement) return { p, x: p.settlement.x, y: p.settlement.y }
  // поселения в провинции нет (например, после новой карты 0.44.3) — ищем место, у которого это внутренняя карта
  const pl = world.places.find((x) => x.mapId === 'world' && x.innerMapId === `map-city-${c.slug}`)
  if (pl) return { p, x: pl.x, y: pl.y, place: pl }
  if (p) console.log(`  ${c.name}: в провинции «${c.province}» нет поселения — план собран по центру провинции`)
  return p ? { p, x: p.x, y: p.y } : null
}

/** Сторона моря по карте рельефа (альфа = суша): угол генератора sea — доля π против часовой от востока */
async function seaOf(x, y) {
  const img = sharp('resources/default-world/maps/terrain.png')
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true })
  const k = info.width / worldMap.width
  let sx = 0
  let sy = 0
  let n = 0
  for (let r = 4; r <= 40; r += 4)
    for (let a = 0; a < 360; a += 10) {
      const px = Math.round((x + r * Math.cos((a * Math.PI) / 180)) * k)
      const py = Math.round((y + r * Math.sin((a * Math.PI) / 180)) * k)
      if (data[(py * info.width + px) * info.channels + 3] < 128) (sx += Math.cos((a * Math.PI) / 180), (sy += Math.sin((a * Math.PI) / 180)), n++)
    }
  if (!n) return null
  const up = (-Math.atan2(sy, sx) * 180) / Math.PI // в генераторе ось y смотрит вверх
  return +((((up + 360) % 360) / 180).toFixed(2))
}

export async function genUrls() {
  const out = []
  for (const c of selected.filter((c) => !c.custom)) {
    const a = anchor(c)
    if (!a) continue
    const sea = c.gen.coast ? (c.sea ?? (await seaOf(a.x, a.y)) ?? 0) : 0
    const q = new URLSearchParams({ seed: String(c.seed ?? seedOf(c.slug)), ...Object.fromEntries(Object.entries(c.gen).map(([k, v]) => [k, String(v)])), sea: String(sea), export: 'json' })
    out.push({ slug: c.slug, query: String(q) })
  }
  return out
}

if (process.argv[2] === 'urls') {
  for (const u of await genUrls()) console.log(`http://127.0.0.1:5310/gen?name=${u.slug}&${u.query}`)
  process.exit(0)
}

// gen [slug …]: планы от генератора Watabou в скрытом окне Electron (scripts/city-gen.cjs), затем отрисовка;
// без списка — только города, у которых плана ещё нет (готовые не трогаются)
let generated = []
if (process.argv[2] === 'gen') {
  const want = process.argv.slice(3).filter((a) => a !== 'force' && a !== stateArg)
  const jobs = (await genUrls()).filter((u) => (want.length ? want.includes(u.slug) : !existsSync(`source-maps/cities/${u.slug}.json`)))
  generated = jobs.map((u) => u.slug)
  const { execFileSync } = await import('child_process')
  const electron = (await import('electron')).default
  execFileSync(electron, ['scripts/city-gen.cjs', listFile(jobs.map((u) => `${u.slug}=${u.query}`))], { stdio: 'inherit' })
}

// ================= рендер плана =================
const W = 2048 // логическая ширина карты города (картинка — вдвое больше)
const PX = 2
const rnd = (seed) => () => (seed = (Math.imul(seed, 48271) >>> 0) % 2147483647) / 2147483647
const area = (r) => Math.abs(r.reduce((s, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return s + x * v - u * y }, 0) / 2)
const centroid = (r) => { let x = 0, y = 0; for (const p of r) (x += p[0]), (y += p[1]); return [x / r.length, y / r.length] }
const inside = ([x, y], r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c } return c }
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')
// мосты для планов без своих мостов (Watabou): где дорога проходит над рекой — прямой пролёт с заездом на берег
const segD = ([px, py], [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - t * dx, py - ay - t * dy) }
const autoBridges = (roads, rivers, s) => {
  const out = [], wet = (p) => rivers.some((q) => q.r.some((a, i) => i && segD(p, q.r[i - 1], a) < q.w / 2))
  for (const q of roads) {
    const pts = []
    q.r.forEach((p, i) => { if (!i) return pts.push(p); const a = q.r[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / (1.5 * s))); for (let k = 1; k <= n; k++) pts.push([a[0] + ((p[0] - a[0]) * k) / n, a[1] + ((p[1] - a[1]) * k) / n]) })
    for (let i = 0; i < pts.length; i++) {
      if (!wet(pts[i])) continue
      let j = i
      while (j + 1 < pts.length && wet(pts[j + 1])) j++
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ex = 5 * s
      out.push({ r: [[a[0] - (dx / L) * ex, a[1] - (dy / L) * ex], [b[0] + (dx / L) * ex, b[1] + (dy / L) * ex]], w: q.w + 1.5 * s })
      i = j
    }
  }
  return out
}

// облик построек в 3D-виде (src/renderer/src/city3d.ts) по государству
const styleOf = (state) =>
  state === 'Графство Штирия' ? 'styria'
    : state === 'Имперские Изгнанники' ? 'exile'
    : state === 'Земли Севера' ? 'norse'
    : state === 'Креит' ? 'viking'
    : state === 'Церковь Тьмы' ? 'dctm'
    : state === 'Великая Восточная Башня' ? 'etow'
    : state === "О'Ндар Хаэль" ? 'ondr'
    : state === 'Пираты' ? 'pirt'
    : state === 'Пустошь Наллы' ? 'nall'
    : state === 'Республика Шеша' ? 'she'
    : state === 'Вуфинская Республика' ? 'vuf'
    : state === 'Тоскана' ? 'tos'
    : state === 'Кальтранская Республика' ? 'kalt'
    : state === 'Архиепископия Окрупия' ? 'okr'
    : state === 'Архиепархия Бувезеона' ? 'buv'
    : state === 'Архиепархия Луправена' ? 'lup'
    : state === 'Архиепархия Ошоморида' ? 'osh'
    : state === 'Джака' ? 'jaka'
    : state === 'Ятаган' ? 'yatagan'
    : state === 'Ноксворд' ? 'noks'
    : state === 'Орда' ? 'orda'
    : state === 'Одзукава' || state === 'Берега Одзукавы' ? 'odzukava'
    : state === 'Горы Века' || state === 'Монастырские долины Гор Века' ? 'veka'
    : state === 'Дзань Цинь' ? 'dzan'
    : state === 'Святая церковь' || String(state).startsWith('Архиепархия') ? 'church'
    : state === 'Корона Аргус' ? 'argus' : 'empire'

function renderCity(c, J, terrain = null) {
  const f = (id) => J.features.find((x) => x.id === id)
  const vals = f('values')
  // генератор: ось y вверх; у нас — вниз
  const flip = (r) => r.map(([x, y]) => [x, -y])
  const polys = (id) => (f(id)?.coordinates ?? []).map((p) => flip(p[0]))
  const geoms = (id) => f(id)?.geometries ?? []
  const buildings = polys('buildings')
  const prisms = polys('prisms')
  const all = [...buildings.map((r) => ({ r, special: false })), ...prisms.map((r) => ({ r, special: true }))]
  // рамка: здания и стены с запасом под поля и лес
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
  const grow = (r) => { for (const [x, y] of r) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y)) }
  all.forEach((b) => grow(b.r))
  geoms('walls').forEach((g) => grow(flip(g.coordinates[0])))
  // у приморского города в кадр попадает ближайший берег, даже если дома стоят поодаль
  const cx0 = (x0 + x1) / 2, cy0 = (y0 + y1) / 2, rad = Math.max(x1 - x0, y1 - y0) / 2
  for (const w of polys('water')) {
    const near = w.filter(([x, y]) => Math.hypot(x - cx0, y - cy0) < rad * 1.9)
    if (near.length) grow(near)
  }
  const pad = Math.max(x1 - x0, y1 - y0) * (c.grow?.harborHeadland ? 0.17 : 0.22)
  x0 -= pad; x1 += pad; y0 -= pad; y1 += pad
  const existingMap = !new13 && process.env.NO_WORLD === '1' ? world.maps.find((m) => m.id === `map-city-${c.slug}`) : null
  if (existingMap?.height && existingMap?.width) {
    const wantRatio = existingMap.height / existingMap.width
    const spanX = x1 - x0, spanY = y1 - y0
    if (spanY / spanX < wantRatio) {
      const dy = (spanX * wantRatio - spanY) / 2
      y0 -= dy; y1 += dy
    } else if (spanY / spanX > wantRatio) {
      const dx = (spanY / wantRatio - spanX) / 2
      x0 -= dx; x1 += dx
    }
  }
  const s = W / (x1 - x0)
  const H = Math.round((y1 - y0) * s)
  const T = ([x, y]) => [+((x - x0) * s).toFixed(1), +((y - y0) * s).toFixed(1)]
  const P = (r) => r.map(T)
  const d = (r, close = true) => 'M' + r.map(([x, y]) => `${x} ${y}`).join('L') + (close ? 'Z' : '')
  const R = rnd(seedOf(c.slug) + 11)

  const earth = P(flip(f('earth').coordinates[0]))
  const water = polys('water').map(P)
  const fields = polys('fields').map(P)
  const greens = polys('greens').map(P)
  const squares = polys('squares').map(P)
  const B = all.map((b) => ({ ...b, r: P(b.r) }))
  const walls = geoms('walls').map((g) => ({ r: P(flip(g.coordinates[0])), w: (g.width ?? vals.wallThickness) * s }))
  const roads = geoms('roads').map((g) => ({ r: P(flip(g.coordinates)), w: (g.width ?? vals.roadWidth) * s }))
  const rivers = geoms('rivers').map((g) => ({ r: P(flip(g.coordinates)), w: (g.width ?? vals.riverWidth) * s }))
  const planks = geoms('planks').map((g) => ({ r: P(flip(g.coordinates)), w: (g.width ?? 4) * s }))
  const bridges = f('bridges') ? geoms('bridges').map((g) => ({ r: P(flip(g.coordinates)), w: (g.width ?? 6) * s })) : autoBridges(roads, rivers, s)
  // у своих планов (Хауссер) кварталы приходят уже с русским именем, цветом крыш и подложки
  const districts = geoms('districts').map((g) => ({ r: P(flip(g.coordinates[0])), en: g.name, name: g.ru, roof: g.roof, fill: g.fill }))
  // какая стена что значит: из двух меньшая — цитадель; если одна — по параметрам города
  const wallSorted = [...walls].sort((a, b) => area(b.r) - area(a.r))
  // denseTown уточняет gen при построении. При повторной привязке берём
  // фактические кольца из исходника: внешняя стена (если есть), затем цитадель.
  const town = f('town')
  const citadel = town?.dense && town.walls != null ? wallSorted[town.walls] ?? null
    : c.gen?.citadel ? (c.gen?.walls ? wallSorted[1] : wallSorted[0]) ?? null : null
  // квартал внутри цитадели получает своё имя, остальные — по убыванию площади
  // «водные» названия (с «~») — кварталам, ближайшим к реке или морю, прочие — по убыванию площади
  districts.sort((a, b) => area(b.r) - area(a.r))
  const wet = [...water, ...rivers.map((q) => q.r)]
  const wdist = (q) => (wet.length ? Math.min(...q.r.flatMap((p) => wet.flatMap((r) => r.map((w) => Math.hypot(w[0] - p[0], w[1] - p[1]))))) : 1e9)
  const open = districts.filter((q) => !(citadel && inside(centroid(q.r), citadel.r)))
  districts.filter((q) => !open.includes(q)).forEach((q) => (q.name ??= c.citadelName ?? 'Цитадель'))
  const wetNames = c.districts.filter((n) => n.startsWith('~')).map((n) => n.slice(1))
  const dryNames = c.districts.filter((n) => !n.startsWith('~'))
  const byWet = [...open].sort((a, b) => wdist(a) - wdist(b))
  // «водные» имена — только кварталам, что выходят к воде (иначе «Причалы» оказываются посреди города)
  for (const q of byWet.filter((q) => !q.name && wdist(q) < 20).slice(0, wet.length ? wetNames.length : 0)) q.name = wetNames.shift()
  let k = 0
  for (const q of open) if (!q.name) q.name = dryNames.shift() ?? `Слобода ${++k}`

  // занятые клетки — чтобы лес и камни не лезли на дома, поля, дороги и воду
  const G = 10
  const gw = Math.ceil(W / G), gh = Math.ceil(H / G)
  const busy = new Uint8Array(gw * gh)
  const mark = (r, padC = 0) => {
    let a = 1e9, b = -1e9, e = 1e9, g = -1e9
    for (const [x, y] of r) (a = Math.min(a, x)), (b = Math.max(b, x)), (e = Math.min(e, y)), (g = Math.max(g, y))
    for (let gy = Math.max(0, Math.floor(e / G) - padC); gy <= Math.min(gh - 1, Math.floor(g / G) + padC); gy++)
      for (let gx = Math.max(0, Math.floor(a / G) - padC); gx <= Math.min(gw - 1, Math.floor(b / G) + padC); gx++) busy[gy * gw + gx] = 1
  }
  B.forEach((b) => mark(b.r, 1)); fields.forEach((r) => mark(r)); squares.forEach((r) => mark(r)); districts.forEach((q) => mark(q.r)); walls.forEach((w) => mark(w.r, 2))
  const markLine = (r, wd) => {
    for (let i = 1; i < r.length; i++) {
      const [ax, ay] = r[i - 1], [bx, by] = r[i]
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) / (G / 2))
      for (let k = 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n, y = ay + ((by - ay) * k) / n
        const rr = Math.ceil(wd / G / 2) + 1
        for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
          const gx = Math.floor(x / G) + dx, gy = Math.floor(y / G) + dy
          if (gx >= 0 && gy >= 0 && gx < gw && gy < gh) busy[gy * gw + gx] = 1
        }
      }
    }
  }
  roads.forEach((q) => markLine(q.r, q.w)); rivers.forEach((q) => markLine(q.r, q.w)); planks.forEach((q) => markLine(q.r, q.w))
  const free = (x, y) => { const gx = Math.floor(x / G), gy = Math.floor(y / G); return gx >= 0 && gy >= 0 && gx < gw && gy < gh && !busy[gy * gw + gx] && inside([x, y], earth) && !water.some((w) => inside([x, y], w)) }

  // местность вокруг: лес гуще к краям, в горах — камни
  const land = c.land ?? (c.rocky ? '#b3ab93' : c.hills ? '#bdb487' : '#b8b58c')
  // данные рельефа карты мира для 2D-отмывки и 3D (координаты центра плана -> центр патча terrain)
  let reliefSvg = ''
  if (terrain) {
    const gN = terrain.gridN
    const mPerPx = 1 / Math.max(0.1, s) // грубо, но для фона карты мира: центр города = (wx, wy)
    // строим мелкую сетку высот в пределах кадра W x H для отмывки и изолиний
    const RN = 32, RM = Math.max(16, Math.round((RN * H) / W))
    const hSample = (px, py) => {
      // смещение в метрах от центра кадра -> в единицы мира (mPerWorld = 400)
      const dxW = ((px - W / 2) * mPerPx) / terrain.mPerWorld
      const dyW = ((py - H / 2) * mPerPx) / terrain.mPerWorld
      const u = (dxW / terrain.stepW) + (gN - 1) / 2
      const v = (dyW / terrain.stepW) + (gN - 1) / 2
      const i = Math.max(0, Math.min(gN - 2, Math.floor(u)))
      const j = Math.max(0, Math.min(gN - 2, Math.floor(v)))
      const fu = Math.max(0, Math.min(1, u - i)), fv = Math.max(0, Math.min(1, v - j))
      const h00 = terrain.h[j * gN + i], h10 = terrain.h[j * gN + i + 1]
      const h01 = terrain.h[(j + 1) * gN + i], h11 = terrain.h[(j + 1) * gN + i + 1]
      return (h00 * (1 - fu) + h10 * fu) * (1 - fv) + (h01 * (1 - fu) + h11 * fu) * fv
    }
    const gridH = new Float32Array((RN + 1) * (RM + 1))
    let hMin = 1e9, hMax = -1e9
    for (let j = 0; j <= RM; j++) for (let i = 0; i <= RN; i++) {
      const val = hSample((i / RN) * W, (j / RM) * H)
      gridH[j * (RN + 1) + i] = val
      if (val < hMin) hMin = val
      if (val > hMax) hMax = val
    }
    if (hMax - hMin > 1.5) {
      const cw = W / RN, ch = H / RM
      const shades = []
      // северо-западное освещение склонов
      for (let j = 0; j < RM; j++) for (let i = 0; i < RN; i++) {
        const hL = gridH[j * (RN + 1) + i], hR = gridH[j * (RN + 1) + i + 1]
        const hT = gridH[j * (RN + 1) + i], hB = gridH[(j + 1) * (RN + 1) + i]
        const slope = ((hL - hR) + (hT - hB)) * 0.5
        if (Math.abs(slope) > 0.25) {
          const op = Math.min(0.24, Math.abs(slope) * 0.015).toFixed(3)
          const col = slope > 0 ? '#fff7e0' : '#3d3326'
          shades.push(`<rect x="${(i * cw).toFixed(1)}" y="${(j * ch).toFixed(1)}" width="${(cw + 0.5).toFixed(1)}" height="${(ch + 0.5).toFixed(1)}" fill="${col}" opacity="${op}"/>`)
        }
      }
      // горизонтали (изолинии)
      const stepH = Math.max(4, Math.round((hMax - hMin) / 10))
      const contours = []
      const l0 = Math.ceil(hMin / stepH) * stepH
      for (let lvl = l0; lvl < hMax; lvl += stepH) {
        for (let j = 0; j < RM; j++) for (let i = 0; i < RN; i++) {
          const v0 = gridH[j * (RN + 1) + i], v1 = gridH[j * (RN + 1) + i + 1]
          const v2 = gridH[(j + 1) * (RN + 1) + i + 1], v3 = gridH[(j + 1) * (RN + 1) + i]
          const pts = []
          const edge = (a, b, x0, y0, x1, y1) => { if ((a < lvl) !== (b < lvl)) { const t = (lvl - a) / (b - a); pts.push([x0 + t * (x1 - x0), y0 + t * (y1 - y0)]) } }
          const x = i * cw, y = j * ch
          edge(v0, v1, x, y, x + cw, y)
          edge(v1, v2, x + cw, y, x + cw, y + ch)
          edge(v2, v3, x + cw, y + ch, x, y + ch)
          edge(v3, v0, x, y + ch, x, y)
          if (pts.length >= 2) contours.push(`M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}L${pts[1][0].toFixed(1)} ${pts[1][1].toFixed(1)}`)
        }
      }
      reliefSvg = `<g opacity="0.85">${shades.join('')}</g><path d="${contours.join('')}" fill="none" stroke="#6d5d46" stroke-width="1.2" opacity="0.32"/>`
    }
  }
  // спецслои Химмельскранца (ярусы-террасы, скала вершины, Ступени и канаты Ворота)
  const kz = f('kranz')
  let kranzData = null, kranzBgSvg = '', kranzFgSvg = ''
  if (kz) {
    const peakP = P(flip(kz.peak.poly))
    const peakC = T([kz.peak.cx, -kz.peak.cy])
    const terraces = kz.terraces.map((t) => ({ name: t.name, h: t.h, r: P(flip(t.poly)) }))
    const lifts = kz.lifts.map((l) => ({ name: l.name, main: !!l.main, top: T([l.top[0], -l.top[1]]), bot: T([l.bot[0], -l.bot[1]]) }))
    const stairsPts = P(flip(kz.stairs.pts))
    const stairsGates = kz.stairs.gates.map(([x, y, a]) => [...T([x, -y]), -a])
    kranzData = {
      peak: { cx: peakC[0], cy: peakC[1], r: +(kz.peak.r * s).toFixed(1), h: kz.peak.h, poly: peakP.flat() },
      terraces: terraces.map((t) => ({ name: t.name, h: t.h, r: t.r.flat() })),
      lifts,
      stairs: { pts: stairsPts.flat(), gates: stairsGates }
    }
    // отмывка и подпорные стены террас (снизу вверх: Террасы -> Карниз -> Венец -> Пик)
    const tCols = ['#c2b89e', '#cfc5ac', '#dcd3bc']
    const revT = [...terraces].reverse()
    kranzBgSvg += revT.map((t, idx) => `<path d="${d(t.r)}" fill="${tCols[idx % tCols.length]}" stroke="#5a4e3f" stroke-width="${(3.2 + idx * 0.8).toFixed(1)}"/>`).join('')
    // штрихи обрыва по краю внешней платформы (Террасы)
    const outer = terraces[terraces.length - 1].r
    const cliffTicks = []
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i], b = outer[(i + 1) % outer.length]
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1
      const nx = dy / L, ny = -dx / L // наружу
      for (let t = 0.25; t < 0.9; t += 0.35) {
        const x = a[0] + dx * t, y = a[1] + dy * t, len = (i % 2 ? 18 : 11)
        cliffTicks.push(`M${x.toFixed(1)} ${y.toFixed(1)}L${(x + nx * len).toFixed(1)} ${(y + ny * len).toFixed(1)}`)
      }
    }
    kranzBgSvg += `<path d="${cliffTicks.join('')}" stroke="#5f5344" stroke-width="1.5" opacity="0.55"/>`
    // скальный пик вершины Химмельсхорна
    kranzBgSvg += `<path d="${d(peakP)}" fill="#d8d2c5" stroke="#4a4035" stroke-width="3.2"/>`
    // Ступени: поперечные ступеньки по трассе и 7 ворот
    const stepLines = []
    for (let i = 1; i < stairsPts.length; i++) {
      const [ax, ay] = stairsPts[i - 1], [bx, by] = stairsPts[i], L = Math.hypot(bx - ax, by - ay) || 1
      const nx = -(by - ay) / L * 4.5, ny = (bx - ax) / L * 4.5
      for (let q = 3; q < L - 2; q += 4.5) {
        const x = ax + ((bx - ax) * q) / L, y = ay + ((by - ay) * q) / L
        stepLines.push(`M${(x - nx).toFixed(1)} ${(y - ny).toFixed(1)}L${(x + nx).toFixed(1)} ${(y + ny).toFixed(1)}`)
      }
    }
    kranzFgSvg += `<path d="${stepLines.join('')}" stroke="#594a38" stroke-width="1.3" opacity="0.75"/>`
    kranzFgSvg += stairsGates.map(([gx, gy]) => `<circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="4.5" fill="#4f4336" stroke="#efe4c6" stroke-width="1.2"/>`).join('')
    // Канатные дороги Ворота и станции
    for (const l of lifts) {
      kranzFgSvg += `<line x1="${l.top[0].toFixed(1)}" y1="${l.top[1].toFixed(1)}" x2="${l.bot[0].toFixed(1)}" y2="${l.bot[1].toFixed(1)}" stroke="#2d261e" stroke-width="${l.main ? 2.6 : 1.8}" stroke-dasharray="8 5"/>`
      kranzFgSvg += `<rect x="${(l.top[0] - 6).toFixed(1)}" y="${(l.top[1] - 6).toFixed(1)}" width="12" height="12" fill="#7a4c2e" stroke="#221b14" stroke-width="1.4"/>`
      kranzFgSvg += `<rect x="${(l.bot[0] - 5).toFixed(1)}" y="${(l.bot[1] - 5).toFixed(1)}" width="10" height="10" fill="#5c4632" stroke="#221b14" stroke-width="1.2"/>`
    }
  }
  const trees = []
  const rocks = []
  const forest = c.forest ?? 0.1
  for (let i = 0; i < 9000; i++) {
    const x = R() * W, y = R() * H
    if (!free(x, y)) continue
    const edge = 1 - Math.min(x, y, W - x, H - y) / (Math.min(W, H) * 0.5)
    if (R() < forest * (0.3 + edge * 2)) trees.push([x, y, 5 + R() * 6])
    else if ((c.rocky || c.hills) && R() < (c.rocky ? 0.1 : 0.05)) rocks.push([x, y, 5 + R() * 8])
  }

  const roof = c.roof ?? ['#8f5e48', '#9a6a4f', '#865640', '#a07258', '#7d5a46']
  // крыши — по цвету квартала, если он задан (Хауссер), иначе общие
  const dOf = (b) => { const ce = centroid(b.r); return districts.findIndex((q) => inside(ce, q.r)) }
  B.forEach((b) => (b.d = dOf(b)))
  const bAttr = (b, i) => {
    if (c.ruins) return 'fill="#5c6266" stroke="#2c3135" stroke-width="1.4" stroke-dasharray="4 3"'
    if (b.special) return 'fill="#7b3b33" stroke="#e8cd8e" stroke-width="1.6"'
    const pal = districts[b.d]?.roof ?? roof
    return `fill="${pal[(i * 7) % pal.length]}" stroke="#3a2a20" stroke-width="0.8"`
  }
  const towers = (w) => w.r.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${(vals.towerRadius * s).toFixed(1)}" fill="#3b342d" stroke="#1c1814" stroke-width="1"/>`).join('')
  const text = (x, y, t, size, fill = '#2e2318', extra = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" stroke="#efe4c6" stroke-width="${(size / 5).toFixed(1)}" paint-order="stroke" stroke-linejoin="round" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" ${extra}>${esc(t)}</text>`
  const ang = [0, 45, 90, 135]

  // примечательные здания по правилам из lore/cities.mjs (считаем до SVG, чтобы руины без кварталов могли подписать их на 2D-плане)
  const used = new Set()
  const ce = centroid(B.flatMap((b) => b.r))
  const info = B.map((b, i) => ({ i, c: centroid(b.r), a: area(b.r), special: b.special, d: districts[b.d]?.name }))
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  const biggest = (list) => list.reduce((a, b) => (b.a > a.a ? b : a), list[0])
  const minDist = (pt, rings) => Math.min(...rings.flatMap((r) => r.map((q) => dist(q, pt))))
  const pick = (rule) => {
    // in:Квартал — самое большое обычное здание квартала; castle:Квартал — самое большое особое
    const [kind, dn] = rule.split(':')
    if (dn) return biggest(info.filter((b) => !used.has(b.i) && b.d === dn && b.special === (kind === 'castle')))
    const pool = info.filter((b) => !used.has(b.i) && !b.special)
    const by = (fn, n) => [...pool].sort((a, b) => fn(a) - fn(b)).slice(0, n)
    if (rule === 'temple') return info.find((b) => b.special && !used.has(b.i)) ?? biggest(by((b) => dist(b.c, ce), 10))
    if (rule === 'plaza' && squares.length) return biggest(by((b) => dist(b.c, centroid(squares[0])), 12))
    if (rule === 'citadel' && citadel) { const inC = pool.filter((b) => inside(b.c, citadel.r)); if (inC.length) return biggest(inC) }
    if (rule === 'water' && water.length) return biggest(by((b) => minDist(b.c, water), 25))
    if (rule === 'shore' && water.length) return by((b) => minDist(b.c, water), 3)[0]
    if (rule === 'river' && rivers.length) return biggest(by((b) => minDist(b.c, rivers.map((q) => q.r)), 15))
    if (rule === 'gate' && roads.length) return biggest(by((b) => dist(b.c, roads[0].r[0]), 10))
    if (rule === 'edge') return biggest(by((b) => -dist(b.c, ce), Math.max(10, pool.length >> 3)))
    if (rule === 'center') return biggest(by((b) => dist(b.c, ce), 20))
    // ring — на кольце вокруг середины (города на вершинах: середину занимает скала с дворцом)
    if (rule === 'ring') { const far = Math.max(...pool.map((b) => dist(b.c, ce))); const r = pool.filter((b) => dist(b.c, ce) > far * 0.32 && dist(b.c, ce) < far * 0.6); if (r.length) return biggest(r) }
    return biggest(pool)
  }
  const marks = []
  for (const [name, type, rule, txt] of c.landmarks) {
    if (['plaza2', 'parade', 'oath-square'].includes(rule)) {
      const square = rule === 'parade' ? squares.at(-1) : squares[0]
      if (!square) continue
      const [x, y] = centroid(square)
      const offset = rule === 'plaza2' ? 12 : 0
      marks.push({ name, type, x: +(x + offset).toFixed(1), y: +(y + offset).toFixed(1), b: -1, text: txt })
      continue
    }
    // свой генератор (city-organic) сам говорит, какое здание под это место
    const fx = f('landmarks')?.items?.find((x) => x.name === name)
    if (rule === 'plaza-house' && fx && squares.length) {
      // Ближайший жилой дом с учётом разноса меток П8. Саму площадь и застройку не меняем.
      const square = centroid(squares[0])
      const others = f('landmarks').items.filter((x) => x !== fx).map((x) => info[x.b]).filter(Boolean)
      // Два пикселя запаса на округление контуров обоих домов в plan.json.
      const houses = info.filter((b) => !b.special && !used.has(b.i) &&
        others.every((o) => dist(b.c, o.c) >= W * 0.12 + 2))
      houses.sort((a, b) => dist(a.c, square) - dist(b.c, square))
      if (houses.length) fx.b = houses[0].i
    }
    const b = fx && info[fx.b] && !used.has(fx.b) ? info[fx.b] : pick(rule)
    if (!b) continue
    used.add(b.i)
    marks.push({ name, type, x: +b.c[0].toFixed(1), y: +b.c[1].toFixed(1), b: b.i, text: txt })
  }

  const oathMark = c.style === 'riflerder' && marks.find((m) => m.name === oathStonesName)
  const oathSvg = oathMark ? oathStones.map((stone) => {
    const x = oathMark.x + stone.x * s, y = oathMark.y + stone.z * s
    const size = (stone.split ? 2 : 1.65) * s
    return `<rect x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" fill="${stone.color}" stroke="#342e2a" stroke-width="1"/>`
  }).join('') : ''
  const px = c.px ?? PX
  const isUgluk = Object.hasOwn(uglukStyles, c.style)
  const bowlMark = isUgluk && marks.find((m) => m.name === uglukNames.bowl)
  const bowlSvg = bowlMark ? (() => {
    const r = bowlRadius(B[bowlMark.b].r.slice(0, -1))
    return `<circle cx="${bowlMark.x}" cy="${bowlMark.y}" r="${r}" fill="#40352d" stroke="#332d29" stroke-width="${s * 2.6}"/><circle cx="${bowlMark.x}" cy="${bowlMark.y}" r="${r}" fill="none" stroke="#8d7e6a" stroke-width="${s * 2}" stroke-dasharray="1 ${s * 3.19}"/>`
  })() : ''
  const caveMarks = new Map(isUgluk ? marks.filter((m) => caveMouths[m.name]).map((m) => [m.b, m]) : [])
  const caveSvg = [...caveMarks.values()].map((m) => {
    const [a, b, q] = B[m.b].r
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]), width = Math.hypot(q[0] - b[0], q[1] - b[1])
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI
    const count = caveMouths[m.name], step = length / count
    const front = width * 0.37
    const mouths = Array.from({ length: count }, (_, i) => {
      const x = step * (i + 0.5) - length / 2
      return `<path d="M${x - step * 0.22} ${front}a${step * 0.22} ${width * 0.26} 0 0 1 ${step * 0.44} 0Z" fill="#322821" stroke="#ada089" stroke-width="2"/>`
    }).join('')
    return `<g transform="translate(${m.x} ${m.y}) rotate(${angle})"><path d="M${-length * 0.5} ${front}L${-length * 0.43} ${-width * 0.25}L${-length * 0.25} ${-width * 0.48}L${length * 0.14} ${-width * 0.37}L${length * 0.34} ${-width * 0.48}L${length * 0.49} ${-width * 0.17}L${length * 0.5} ${front}Z" fill="#7a6c58" stroke="#594d3d" stroke-width="2"/>${mouths}</g>`
  }).join('')
  const uglukMarksSvg = isUgluk ? marks.map((m) => {
    const top = Math.min(...B[m.b].r.map(([, y]) => y))
    return text(m.x, m === bowlMark ? m.y + 9 : top - 13, m.name, 24, '#30231a', 'font-weight="bold"')
  }).join('') : ''
  const ruinsMarksSvg = c.ruins && !districts.length && !isUgluk
    ? marks.map((m) => {
        const b = B[m.b]
        const minY = b ? Math.min(...b.r.map(([, y]) => y)) : m.y - 20
        const tx = Math.max(280, Math.min(W - 280, m.x))
        const ty = Math.max(145, Math.min(H - 50, minY - 26))
        return text(tx.toFixed(1), ty.toFixed(1), m.name.toUpperCase(), '34', '#2a1d12', 'letter-spacing="3" font-weight="bold" opacity="0.92"')
      }).join('')
    : ''
  // белая цитадель сверху: ярусы, ряды домов на террасах, парадная лестница к югу и дворец (модель — city3d/citadel.ts)
  const keep = c.custom === 'hausser-plan.mjs' ? B.filter((b) => b.special).sort((p, q) => area(q.r) - area(p.r))[0] : null
  let keepSvg = ''
  if (keep) {
    const xs = keep.r.map(([x]) => x), ys = keep.r.map(([, y]) => y)
    const kx = (Math.min(...xs) + Math.max(...xs)) / 2, ky = (Math.min(...ys) + Math.max(...ys)) / 2, kr = (Math.max(...xs) - Math.min(...xs)) / 2 + 1
    const pt = (r, a) => `${(kx + Math.cos(a) * r).toFixed(1)} ${(ky + Math.sin(a) * r).toFixed(1)}`
    const T = [1, 0.84, 0.69, 0.55, 0.42, 0.31]
    T.forEach((t, i) => {
      keepSvg += `<circle cx="${kx}" cy="${ky}" r="${(kr * t).toFixed(1)}" fill="${i % 2 ? '#f3f0e6' : '#e4dfd0'}" stroke="#8d8676" stroke-width="2"/>`
      if (i < T.length - 1) for (let a = 0.24; a < 6.04; a += 0.1 / t) { const b = a + 0.075 / t, r0 = kr * (T[i + 1] + 0.02), r1 = r0 + kr * 0.055, q = Math.PI / 2; keepSvg += `<path d="M${pt(r0, q + a)}L${pt(r1, q + a)}L${pt(r1, q + b)}L${pt(r0, q + b)}Z" fill="#5f7389" stroke="#37465a" stroke-width="0.7"/>` }
      for (let j = 0; j < [14, 12, 10, 8, 8, 6][i]; j++) keepSvg += `<circle cx="${pt(kr * t, Math.PI / 2 + ((j + 0.5) / [14, 12, 10, 8, 8, 6][i]) * 6.283).replace(' ', '" cy="')}" r="${(kr * 0.032).toFixed(1)}" fill="#50647c" stroke="#2f3c4e" stroke-width="0.8"/>`
    })
    const sw = kr * 0.115
    keepSvg += `<rect x="${(kx - sw).toFixed(1)}" y="${(ky + kr * 0.29).toFixed(1)}" width="${(sw * 2).toFixed(1)}" height="${(kr * 0.91).toFixed(1)}" fill="#faf8f1" stroke="#8d8676" stroke-width="1.4"/>`
    for (let q = 0; q < 22; q++) { const y = (ky + kr * (0.33 + q * 0.039)).toFixed(1); keepSvg += `<path d="M${(kx - sw).toFixed(1)} ${y}H${(kx + sw).toFixed(1)}" stroke="#b9b2a0" stroke-width="0.8"/>` }
    const oct = (r, fill) => `<path d="M${Array.from({ length: 8 }, (_, i) => pt(r, (i + 0.5) * Math.PI / 4)).join('L')}Z" fill="${fill}" stroke="#37465a" stroke-width="1.4"/>`
    keepSvg += oct(kr * 0.2, '#5f7389') + oct(kr * 0.12, '#74889d') + oct(kr * 0.05, '#cfae5a')
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * px}" height="${H * px}" viewBox="0 0 ${W} ${H}">
<defs>
  ${ang.map((a) => `<pattern id="furrow${a}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(${a})"><rect width="7" height="7" fill="#b9b06e"/><line x1="0" y1="0" x2="0" y2="7" stroke="#9e9558" stroke-width="2.2"/></pattern>`).join('')}
  <pattern id="vines" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><rect width="9" height="9" fill="#8f9a5a"/><circle cx="4.5" cy="4.5" r="2" fill="#5f6e3a"/></pattern>
</defs>
<rect width="${W}" height="${H}" fill="#3f6f86"/>
<path d="${d(earth)}" fill="${land}"/>
${reliefSvg}
${kranzBgSvg}
${water.map((r) => `<path d="${d(r)}" fill="#3f6f86" stroke="#9fc2cc" stroke-width="5" stroke-opacity="0.6"/><path d="${d(r)}" fill="none" stroke="#2c5367" stroke-width="16" stroke-opacity="0.25" stroke-dasharray="2 14"/>`).join('')}
${fields.map((r, i) => `<path d="${d(r)}" fill="url(#furrow${ang[i % 4]})" stroke="#8a8150" stroke-width="1.2"/>`).join('')}
${greens.map((r) => `<path d="${d(r)}" fill="${c.slug === 'erin' ? 'url(#vines)' : '#7f9156'}" stroke="#5c6b3c" stroke-width="1"/>`).join('')}
${rocks.map(([x, y, r]) => `<path d="M${(x - r).toFixed(1)} ${(y + r * 0.5).toFixed(1)}L${x.toFixed(1)} ${(y - r * 0.7).toFixed(1)}L${(x + r).toFixed(1)} ${(y + r * 0.5).toFixed(1)}Z" fill="#8f877a" stroke="#5a544c" stroke-width="1"/>`).join('')}
${rivers.map((q) => `<path d="${d(q.r, false)}" fill="none" stroke="#9fc2cc" stroke-width="${(q.w + 6).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.7"/><path d="${d(q.r, false)}" fill="none" stroke="#3f6f86" stroke-width="${q.w.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
${roads.map((q) => `<path d="${d(q.r, false)}" fill="none" stroke="#8a7a58" stroke-width="${(q.w + 3).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d(q.r, false)}" fill="none" stroke="#ddd2b0" stroke-width="${q.w.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
${districts.map((q) => q.fill === 'none' ? '' : `<path d="${d(q.r)}" fill="${q.fill ?? '#d6c9a2'}" fill-opacity="${q.fill ? 0.85 : 0.55}"/>`).join('')}
${squares.map((r) => `<path d="${d(r)}" fill="#e6dcbc" stroke="#a8966c" stroke-width="1.4"/>`).join('')}
${rivers.map((q) => `<path d="${d(q.r, false)}" fill="none" stroke="#3f6f86" stroke-width="${q.w.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
${planks.map((q) => `<path d="${d(q.r, false)}" fill="none" stroke="${c.grow?.harborHeadland && q.w / s >= 8 ? '#a59174' : '#6b4f33'}" stroke-width="${Math.max(3, q.w).toFixed(1)}" stroke-linecap="butt"${c.grow?.harborHeadland ? ' stroke-linejoin="round"' : ''}/>`).join('')}
${bridges.map((q) => `<path d="${d(q.r, false)}" fill="none" stroke="#4a4038" stroke-width="${(q.w + 3).toFixed(1)}" stroke-linecap="butt"/><path d="${d(q.r, false)}" fill="none" stroke="#b8ad94" stroke-width="${q.w.toFixed(1)}" stroke-linecap="butt"/>`).join('')}
<g opacity="0.3" transform="translate(2.5 2.5)">${B.map((b, i) => i === bowlMark?.b || caveMarks.has(i) ? '' : `<path d="${d(b.r)}" fill="#1c140e"/>`).join('')}</g>
${B.map((b, i) => i === bowlMark?.b || caveMarks.has(i) ? '' : `<path d="${d(b.r)}" ${bAttr(b, i)}/>`).join('')}
${bowlSvg}
${keepSvg}
${caveSvg}
${walls.map((w) => `<path d="${d(w.r)}" fill="none" stroke="#3b342d" stroke-width="${w.w.toFixed(1)}" stroke-linejoin="round"/>${towers(w)}`).join('')}
${kranzFgSvg}
${trees.map(([x, y, r]) => `<circle cx="${(x + 2).toFixed(1)}" cy="${(y + 2).toFixed(1)}" r="${r.toFixed(1)}" fill="#1f2a14" opacity="0.35"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#4f6b34" stroke="#2c3d1c" stroke-width="1"/>`).join('')}
${districts.map((q) => { const [x, y] = centroid(q.r); if (x < 90 || x > W - 90 || y < 105 || y > H - 35 || [...caveMarks.keys()].some((i) => inside([x, y], B[i].r))) return ''; const sz = Math.max(13, Math.min(32, Math.sqrt(area(q.r)) / 11)); return text(x.toFixed(1), y.toFixed(1), q.name.toUpperCase(), sz.toFixed(1), '#3a2a1c', `letter-spacing="${(sz / 6).toFixed(1)}" font-weight="bold" opacity="0.85"`) }).join('')}
${oathSvg}
${uglukMarksSvg}
${ruinsMarksSvg}
${text(W / 2, 64, c.name, 58, '#2a1d12', 'font-weight="bold" letter-spacing="6"')}
${c.subtitle ? text(W / 2, 102, c.subtitle.toUpperCase(), 24, '#3a2a1c', 'font-weight="bold" letter-spacing="4"') : ''}
<g transform="translate(${W - 90} ${H - 100})"><circle r="44" fill="#efe4c6" opacity="0.6"/><path d="M0 -40L9 0L0 40L-9 0Z" fill="#3a2a1c"/><path d="M0 -40L9 0L-9 0Z" fill="#a8323a"/><path d="M-40 0L0 7L40 0L0 -7Z" fill="#3a2a1c" opacity="0.6"/>${text(0, -50, 'С', 22, '#2a1d12', 'font-weight="bold"')}</g>
</svg>`

  // здания для приложения: [квартал, особое, x,y,x,y…]
  // крупный органический город (меньше 1.5 px на метр): целый пиксель — до 0.4 м сдвига, и дом у дороги
  // наезжает на неё; там пишем с десятой долей пикселя, остальные планы — как раньше, целыми
  const rd = c.custom === 'hausser-plan.mjs' || c.custom === 'city-organic.mjs' && (s < 1.5 || town?.dense) ? (v) => Math.round(v * 10) / 10 : Math.round
  const plan = {
    w: W, h: H,
    districts: districts.map((q) => { const [x, y] = centroid(q.r); return { name: q.name, x: +x.toFixed(1), y: +y.toFixed(1) } }),
    buildings: B.map((b) => [b.d, b.special ? 1 : 0, ...b.r.flat().map(rd)]),
    // для 3D-вида: всё, кроме зданий, плоскими списками x,y… (деревья и камни рисует сам 3D по forest/hills/rocky)
    scene: (() => {
      const fl = (r) => r.flat().map(rd)
      const line = (q) => ({ r: fl(q.r), w: +q.w.toFixed(1) })
      return {
        s: +s.toFixed(4), ...(vals.generator === 'gleuderoff-organic' ? { metric: true } : {}), style: c.style ?? styleOf(c.state), forest: c.forest ?? 0.1, ...(c.hills ? { hills: 1 } : {}), ...(c.rocky ? { rocky: 1 } : {}), ...(c.ruins ? { ruins: 1 } : {}),
        tower: +(vals.towerRadius ?? 7.6).toFixed(1), ...(c.roof ? { roof: c.roof } : {}), droof: districts.map((q) => q.roof ?? null), citadel: citadel ? walls.indexOf(citadel) : -1,
        dist: districts.map((q) => fl(q.r)), water: water.map(fl), fields: fields.map(fl), greens: greens.map(fl), squares: squares.map(fl),
        walls: walls.map(line), roads: roads.map(line), rivers: rivers.map(line), planks: planks.map(line), bridges: bridges.map(line),
        // линия стены, ворота и места доминант (docs/города/план-формат.md)
        ...(town ? {
          ...(town.dense ? { dense: 1, scale: town.scale, pattern: town.pattern, lots: town.lots, country: c.state } : {}),
          outline: fl(P(flip(town.outline))),
          gates: town.gates.map((g) => { const [x, y] = T(flip([g.p])[0]); return { x, y, dx: g.dir[0], dy: -g.dir[1], w: +(g.w * s).toFixed(1), main: g.main } }),
          ...(town.sites ? { sites: town.sites.map(({ r, p, front, L, W, ...q }) => { const [x, y] = T(flip([p])[0]); return { ...q, r: fl(P(flip(r))), x, y, fx: front[0], fy: -front[1], L: +(L * s).toFixed(1), W: +(W * s).toFixed(1) } }) } : {})
        } : {}),
        // контур суши — для моря в 3D (если суша не на весь кадр, см. scripts/city-earth.mjs)
        earth: fl(earth),
        ...(terrain ? { terrain } : {}),
        ...(kranzData ? { kranz: kranzData } : {})
      }
    })()
  }

  return { svg, plan, H, marks }
}

mkdirSync(OUT, { recursive: true })
// Проверяем план после округления и выбора рамки. Если двор замкнулся или метки
// слиплись, подбираем новое зерно с теми же страной и типом. У плотных городов
// дополнительно проверяем число зданий и застройку внутри городского контура.
function planOrganic(c, terrain) {
  const file = OUT + '/' + c.slug + '.plan.json'
  const baseline = c.grow?.dense && existsSync(file) ? densityOf(JSON.parse(readFileSync(file, 'utf8'))) : null
  let first
  for (let attempt = 0; attempt < (baseline ? 24 : 6); attempt++) {
    const grow = { ...c.grow }
    if (attempt) {
      grow.seed = (grow.seed ?? '') + '/layout/' + attempt
      if (baseline) {
        grow.spreadSites = true
        // Сохраняем подбор вытянутости и при необходимости добавляем запас домов.
        grow.houses = Math.max(grow.houses ?? 0, baseline.count) + Math.floor(attempt / 4) * 3
      } else grow.stretch = Math.min(2.4, (grow.stretch ?? 1.65) + attempt * .12)
    }
    const cfg = { ...c, grow }
    const source = organic(cfg)
    const result = renderCity(cfg, source, terrain)
    const { plan, marks } = result
    plan.landmarks = marks.filter(m => m.b >= 0).map(({ b, name }) => ({ b, name }))
    const enough = !baseline || keepsDensity(baseline, densityOf(plan))
    const check = enough ? checkPlan(c.slug, plan) : { ok: false, line: c.slug + ' застройка реже сохранённого плана' }
    const candidate = { ...result, source, check }
    if (check.ok || !plan.scene.dense) return candidate
    first ??= candidate
  }
  return first
}

// Проверка без перезаписи исходников, растров, планов и мира.
// node scripts/city-maps.mjs --check-organic [slug …] [--state=…]
if (process.argv[2] === '--check-organic') {
  const want = process.argv.slice(3).filter(a => a !== stateArg)
  const cities = selected.filter(c => c.custom === 'city-organic.mjs' && (!want.length || want.includes(c.slug)))
  let ok = 0
  for (const c of cities) {
    const { check } = planOrganic(c, null)
    console.log(check.line)
    if (check.ok) ok++
  }
  console.log('Проверено органических планов', ok, 'из', cities.length)
  process.exit(cities.length && ok === cities.length && want.every(slug => cities.some(c => c.slug === slug)) ? 0 : 1)
}

const made = []
const toRender = []
// Без аргументов — все города; --state=Имя или slug … ограничивают выборку; force обновляет картинку.
const only = process.argv[2] === 'gen' ? generated : process.argv.slice(2).filter((a) => a !== 'force' && a !== stateArg)
const FORCE = process.argv.includes('force') || process.argv[2] === 'gen'
for (const c of selected) {
  if (only.length && !only.includes(c.slug)) continue
  const src = `source-maps/cities/${c.slug}.json`
  const anc = anchor(c)
  const terrain = anc ? await extractTerrainPatch(anc.x, anc.y, worldMap.width) : null
  // свой план вместо генератора Watabou (Хауссер): собирается скриптом из c.custom при каждом запуске
  let generatedPlan
  // RELINK=1: план и картинка уже есть — только вписать в мир, свой план не пересобирать
  const relink = process.env.RELINK === '1' && existsSync(src) && existsSync(`${OUT}/${c.slug}.webp`)
  if (c.custom && !relink) {
    if (!anc) { console.log(`${c.name}: нет места на карте — пропущен`); continue }
    const sea = c.custom === 'city-organic.mjs' ? undefined : c.sea ?? (await seaOf(anc.x, anc.y))
    if (c.custom === 'city-organic.mjs') {
      generatedPlan = planOrganic(c, terrain)
      if (!generatedPlan.check.ok) throw Error(generatedPlan.check.line)
    }
    const J = generatedPlan?.source ?? (await import(`./${c.custom}`)).default(c, sea, terrain)
    const old = existsSync(src) ? readFileSync(src, 'utf8') : ''
    if (JSON.stringify(J) !== old) writeFileSync(src, JSON.stringify(J))
  }
  if (!existsSync(src)) {
    console.log(`${c.name}: нет плана ${src} — сначала сгенерируйте (urls)`)
    continue
  }
  const { svg, plan, H, marks } = generatedPlan ?? renderCity(c, JSON.parse(readFileSync(src, 'utf8')), terrain)
  writeFileSync(`source-maps/cities/${c.slug}.svg`, svg)
  // картинку перерисовываем, только если план новее неё (или просили явно)
  const img = `${OUT}/${c.slug}.webp`
  const fresh = existsSync(img) && statSync(img).size > 0 && statSync(img).mtimeMs > statSync(src).mtimeMs
  if (fresh && !FORCE) {
    plan.landmarks = marks.filter((m) => m.b >= 0).map((m) => ({ b: m.b, name: m.name }))
    writeFileSync(`${OUT}/${c.slug}.plan.json`, JSON.stringify(plan))
    made.push({ c, H, marks })
    console.log(`${c.name}: картинка свежая, только план и метки`)
    continue
  }
  toRender.push({ c, H })
  plan.landmarks = marks.filter((m) => m.b >= 0).map((m) => ({ b: m.b, name: m.name }))
  writeFileSync(`${OUT}/${c.slug}.plan.json`, JSON.stringify(plan))
  made.push({ c, H, marks })
  console.log(`${c.name}: ${plan.buildings.length} зданий, ${plan.districts.length} кварталов, ${marks.length} примечательных мест`)
}

if (GROW_TEST) process.exit(0)

// SVG → PNG движком Chromium (scripts/city-gen.cjs; librsvg в sharp рисовал одну карту до 2,5 минут), затем
// бумажная фактура: мелкий шум, растянутый на всю карту и наложенный умножением
if (toRender.length) {
  const { execFileSync } = await import('child_process')
  const electron = (await import('electron')).default
  execFileSync(electron, ['scripts/city-gen.cjs', listFile(toRender.map(({ c }) => `--render=source-maps/cities/${c.slug}.svg`))], { stdio: 'inherit' })
  const paperCache = new Map()
  const getPaper = async (pw, ph) => {
    const key = `${pw}x${ph}`
    if (paperCache.has(key)) return paperCache.get(key)
    const nw = 256, nh = Math.max(16, Math.round((256 * ph) / pw))
    const R2 = rnd(101 + ph)
    const noise = Buffer.alloc(nw * nh * 3)
    for (let i = 0; i < nw * nh; i++) { const v = 215 + Math.round(R2() * 40); noise[i * 3] = v; noise[i * 3 + 1] = v - 6; noise[i * 3 + 2] = v - 18 }
    const buf = await sharp(noise, { raw: { width: nw, height: nh, channels: 3 } }).resize(pw, ph, { kernel: 'cubic' }).blur(3).png().toBuffer()
    paperCache.set(key, buf)
    return buf
  }
  const CONC = 6
  for (let i = 0; i < toRender.length; i += CONC) {
    await Promise.all(toRender.slice(i, i + CONC).map(async ({ c, H }) => {
      const pw = W * (c.px ?? PX), ph = H * (c.px ?? PX)
      const paper = await getPaper(pw, ph)
      await sharp(`source-maps/cities/${c.slug}.png`, { limitInputPixels: false }).composite([{ input: paper, blend: 'multiply' }]).webp({ quality: c.px === 1 ? 76 : 84 }).toFile(`${OUT}/${c.slug}.webp`)
      rmSync(`source-maps/cities/${c.slug}.png`)
    }))
  }
}

if (process.env.NO_WORLD === '1') {
  console.log('NO_WORLD (world.json не изменён):', made.map((m) => `${m.c.slug}:${W}x${m.H}`).join(', '))
  process.exit(0)
}

// ---- в мир: карта города, метки примечательных зданий, ссылка из места или провинции ----
for (const { c, H, marks } of made) {
  const state = world.states.find((s) => s.base.name === (c.state ?? 'Республика'))
  const id = `map-city-${c.slug}`
  const a = anchor(c)
  if (!a) continue
  const def = { id, name: `${c.name} — план города`, kind: 'city', image: `maps/cities/${c.slug}.webp`, width: W, height: H, plan: `maps/cities/${c.slug}.plan.json` }
  if (a.place) def.placeId = a.place.id
  const i = world.maps.findIndex((m) => m.id === id)
  if (i >= 0) world.maps[i] = def
  else world.maps.push(def)
  if (a.place) a.place.innerMapId = id
  if (a.p) a.p.cityMapId = id
  world.places = world.places.filter((p) => !p.id.startsWith(`city-${c.slug}-`))
  marks.forEach((m, k) =>
    world.places.push({
      id: `city-${c.slug}-${k}`, mapId: id, x: m.x, y: m.y, ...(m.b >= 0 ? { building: m.b } : {}),
      base: { name: m.name, type: m.type, stateId: state?.id ?? '', population: '', ruler: '', description: process.env.CITY_WORLD_OUTPUT ? m.text : `${m.text}${m.text ? '\n\n' : ''}_черновик_`, image: '' },
      history: [], from: null, to: null
    })
  )
}
// на Windows читающие процессы (vite/офис) могут кратко блокировать world.json — пишем через tmp и renameSync
const jsonStr = JSON.stringify(world)
const tmpWorld = `${worldOutput}.${process.pid}.tmp`
writeFileSync(tmpWorld, jsonStr)
for (let attempt = 0; attempt < 8; attempt++) {
  try { renameSync(tmpWorld, worldOutput); break }
  catch (err) {
    if (attempt === 7) { rmSync(tmpWorld, { force: true }); throw err }
    await new Promise((r) => setTimeout(r, 150))
  }
}
console.log('Карты городов в мире:', made.map((m) => m.c.name).join(', '))
