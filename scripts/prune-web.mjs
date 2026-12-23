// Лёгкая сборка для телефона: плитки только до z=1 (16384 px) — страница укладывается в лимиты публикации,
// лишние файлы убираются, в копии мира уровень плиток понижается.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'fs'
import sharp from 'sharp'

// Windows не даёт удалить файл, который sharp держит в кэше, — читаем картинки в память и кэш выключаем
sharp.cache(false)

const OUT = process.env.WEB_OUT ?? 'out-web'
const DIR = OUT + '/default-world'
// запас сжатых картинок между сборками: ключ — содержимое исходника и настройки сжатия
const CACHE = (await import('node:path')).join((await import('node:os')).tmpdir(), 'gleuderoff-img-cache')
mkdirSync(CACHE, { recursive: true })
const { createHash } = await import('node:crypto')
async function cached(src, how, make) {
  const f = `${CACHE}/${createHash('sha1').update(how).update(src).digest('hex')}`
  if (existsSync(f)) return readFileSync(f)
  const out = await make(src)
  const tmp = `${f}.${process.pid}`
  writeFileSync(tmp, out); (await import('node:fs')).renameSync(tmp, f)
  return out
}
for (const z of readdirSync(`${DIR}/maps/tiles`)) if (Number(z) > 1) rmSync(`${DIR}/maps/tiles/${z}`, { recursive: true, force: true })
rmSync(`${DIR}/maps/terrain.png`, { force: true })
// плитки открытого моря (почти пустые) на крупном масштабе не нужны: под ними видно превью карты — экономим файлы публикации
const { statSync } = await import('fs')
for (const f of readdirSync(`${DIR}/maps/tiles/1`)) if (statSync(`${DIR}/maps/tiles/1/${f}`).size < 4500) rmSync(`${DIR}/maps/tiles/1/${f}`)
const world = JSON.parse(readFileSync(`${DIR}/world.json`, 'utf8'))
const before = structuredClone(world)
const wm = world.maps.find((m) => m.id === 'world')
if (wm.tiles) wm.tiles.maxZoom = Math.min(wm.tiles.maxZoom, 1)
delete wm.terrainMap
// портреты депутатов: сотни отдельных файлов не влезают в лимит публикации — собираем листами 10×10,
// а в мире пишем «лист#колонка,строка» (PowerView рисует такой портрет фоном с нужным сдвигом)
const DEP = `${DIR}/portraits/dep`
if (existsSync(DEP)) {
  const files = readdirSync(DEP).filter((f) => f.endsWith('.webp')).sort()
  const at = new Map()
  const TW = 120, TH = 144, N = 10
  mkdirSync(`${DIR}/portraits/depsheet`, { recursive: true })
  for (let s = 0; s * N * N < files.length; s++) {
    const part = files.slice(s * N * N, (s + 1) * N * N)
    const tiles = await Promise.all(part.map((f) => sharp(readFileSync(`${DEP}/${f}`)).resize(TW, TH, { fit: 'cover' }).toBuffer()))
    const name = `portraits/depsheet/${String(s).padStart(2, '0')}.webp`
    await sharp({ create: { width: TW * N, height: TH * N, channels: 3, background: '#222' } })
      .composite(tiles.map((input, i) => ({ input, left: (i % N) * TW, top: Math.floor(i / N) * TH })))
      .webp({ quality: 78 })
      .toFile(`${DIR}/${name}`)
    part.forEach((f, i) => at.set(`portraits/dep/${f}`, `${name}#${i % N},${Math.floor(i / N)}`))
  }
  for (const l of world.legislatures ?? []) for (const m of l.members) if (m.image && at.has(m.image)) m.image = at.get(m.image)
  rmSync(DEP, { recursive: true, force: true })
  console.log(`${OUT}: портреты депутатов (${files.length}) собраны в ${Math.ceil(files.length / (N * N))} листов`)
}
// портреты персонажей: листы 5×4 в SVG со встроенной картинкой; в мире — «лист.svg#svgView(viewBox(…))»,
// браузер сам вырезает нужный кусок в обычном <img>, так что интерфейс менять не нужно. Двести файлов → десяток
if (process.env.WEB_FACES === 'files') {
  // приложение игрока: каждый портрет своим файлом. Лист в SVG браузер распаковывает целиком для каждого лица — гигабайты памяти
  const files = readdirSync(`${DIR}/portraits`).filter((f) => f.endsWith('.webp'))
  const small = async (f) => { const p = `${DIR}/portraits/${f}`; writeFileSync(p, await cached(readFileSync(p), 'face320q80', (b) => sharp(b).resize(320, 400, { fit: 'cover', position: 'top', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer())) }
  const left = [...files]
  await Promise.all(Array.from({ length: 6 }, async () => { while (left.length) await small(left.pop()) }))
  console.log(`${OUT}: портреты персонажей (${files.length}) — отдельными файлами 320×400`)
} else {
  const files = readdirSync(`${DIR}/portraits`).filter((f) => f.endsWith('.webp')).sort()
  const at = new Map()
  const TW = 320, TH = 400, C = 5, R = 4
  mkdirSync(`${DIR}/portraits/sheet`, { recursive: true })
  for (let s = 0; s * C * R < files.length; s++) {
    const part = files.slice(s * C * R, (s + 1) * C * R)
    const tiles = await Promise.all(part.map((f) => sharp(readFileSync(`${DIR}/portraits/${f}`)).resize(TW, TH, { fit: 'cover', position: 'top' }).toBuffer()))
    const rows = Math.ceil(part.length / C)
    const img = await sharp({ create: { width: TW * C, height: TH * rows, channels: 3, background: '#222' } })
      .composite(tiles.map((input, i) => ({ input, left: (i % C) * TW, top: Math.floor(i / C) * TH })))
      .webp({ quality: 80 })
      .toBuffer()
    const name = `portraits/sheet/${String(s).padStart(2, '0')}.svg`
    writeFileSync(`${DIR}/${name}`, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${TW * C}" height="${TH * rows}" viewBox="0 0 ${TW * C} ${TH * rows}"><image width="${TW * C}" height="${TH * rows}" xlink:href="data:image/webp;base64,${img.toString('base64')}"/></svg>`)
    part.forEach((f, i) => at.set(`portraits/${f}`, `${name}#svgView(viewBox(${(i % C) * TW},${Math.floor(i / C) * TH},${TW},${TH}))`))
    part.forEach((f) => rmSync(`${DIR}/portraits/${f}`))
  }
  const swap = (o) => {
    if (Array.isArray(o)) o.forEach((v, i) => (typeof v === 'string' && at.has(v) ? (o[i] = at.get(v)) : v && typeof v === 'object' && swap(v)))
    else for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'string' && at.has(v)) o[k] = at.get(v); else if (v && typeof v === 'object') swap(v) }
  }
  swap(world)
  console.log(`${OUT}: портреты персонажей (${files.length}) собраны в ${Math.ceil(files.length / (C * R))} листов`)
}
// планы городов: картинки вдвое меньше (на телефоне хватает), контуры зданий — одним файлом plans.json
{
  const CD = `${DIR}/maps/cities`
  const plans = {}
  const small = []
  const big = []
  for (const m of world.maps.filter((m) => m.kind === 'city')) {
    const slug = m.id.replace(/^map-city-/, '')
    if (m.plan && existsSync(`${DIR}/${m.plan}`)) {
      plans[slug] = JSON.parse(readFileSync(`${DIR}/${m.plan}`, 'utf8'))
      rmSync(`${DIR}/${m.plan}`)
      m.plan = `maps/cities/plans.json#${slug}`
    }
    if (!existsSync(`${DIR}/${m.image}`)) continue
    // деревни, замки и посёлки (меньше 150 зданий) — в листы, их сотни; города — отдельными картинками 2048 px
    if ((plans[slug]?.buildings.length ?? 999) < 150) small.push(m)
    else big.push(async () => writeFileSync(`${DIR}/${m.image}`, await cached(readFileSync(`${DIR}/${m.image}`), 'city2048q80', (b) => sharp(b, { limitInputPixels: false }).resize({ width: 2048 }).webp({ quality: 80 }).toBuffer())))
  }
  // по четыре города сразу: картинки большие, больше четырёх не даём из-за памяти
  await Promise.all(Array.from({ length: 4 }, async () => { while (big.length) await big.pop()() }))
  // листы мелких планов: по 16 картинок шириной 768 px в одном SVG; в мире — «лист.svg#svgView(viewBox(…))»,
  // Leaflet показывает их обычным <img>, браузер сам вырезает нужный кусок
  const TW = 768, PER = 16, COLS = 4
  mkdirSync(`${CD}/sheet`, { recursive: true })
  // контуры зданий мелких планов — общими пачками по 8 листов: у страницы для телефона предел в 512 файлов
  const BUNDLE = 8
  const bundles = {}
  for (let s = 0; s * PER < small.length; s++) {
    const part = small.slice(s * PER, (s + 1) * PER)
    const tiles = await Promise.all(part.map(async (m) => { const data = await cached(readFileSync(`${DIR}/${m.image}`), 'tile' + TW, (b) => sharp(b, { limitInputPixels: false }).resize({ width: TW }).webp({ quality: 92 }).toBuffer()); return { data, h: (await sharp(data).metadata()).height } }))
    const rowH = []
    tiles.forEach((t, i) => (rowH[Math.floor(i / COLS)] = Math.max(rowH[Math.floor(i / COLS)] ?? 0, t.h)))
    const rowY = rowH.map((_, r) => rowH.slice(0, r).reduce((a, b) => a + b, 0))
    const H = rowH.reduce((a, b) => a + b, 0)
    const img = await sharp({ create: { width: TW * COLS, height: H, channels: 3, background: '#3f6f86' } })
      .composite(tiles.map((t, i) => ({ input: t.data, left: (i % COLS) * TW, top: rowY[Math.floor(i / COLS)] })))
      .webp({ quality: 78 }).toBuffer()
    const name = `maps/cities/sheet/${String(s).padStart(2, '0')}.svg`
    writeFileSync(`${DIR}/${name}`, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${TW * COLS}" height="${H}" viewBox="0 0 ${TW * COLS} ${H}"><image width="${TW * COLS}" height="${H}" xlink:href="data:image/webp;base64,${img.toString('base64')}"/></svg>`)
    const bundle = `maps/cities/sheet/plans-${String(Math.floor(s / BUNDLE)).padStart(2, '0')}.json`
    const sheetPlans = (bundles[bundle] ??= {})
    part.forEach((m, i) => {
      rmSync(`${DIR}/${m.image}`)
      m.image = `${name}#svgView(viewBox(${(i % COLS) * TW},${rowY[Math.floor(i / COLS)]},${TW},${tiles[i].h}))`
      // контуры зданий деревни — в маленький файл рядом с листом, а не в общий plans.json
      const slug = m.id.replace(/^map-city-/, '')
      if (plans[slug]) {
        sheetPlans[slug] = plans[slug]
        delete plans[slug]
        m.plan = `${bundle}#${slug}`
      }
    })
  }
  for (const [name, sheetPlans] of Object.entries(bundles)) writeFileSync(`${DIR}/${name}`, JSON.stringify(sheetPlans))
  writeFileSync(`${CD}/plans.json`, JSON.stringify(plans))
  console.log(`${OUT}: планы городов (${Object.keys(plans).length}) — одним файлом; мелкие (${small.length}) — в ${Math.ceil(small.length / PER)} листах, остальные — 2048 px`)
}
// старый путь картинки → место в сжатой сборке: по нему файл обновления (.glu) находит уже установленные картинки
const paths = {}
const pair = (a, b) => {
  if (typeof a === 'string') { if (typeof b === 'string' && a !== b) paths[a] = b }
  else if (a && b && typeof a === 'object' && typeof b === 'object') for (const k of Object.keys(a)) pair(a[k], b[k])
}
pair(before, world)
writeFileSync(`${DIR}/aliases.json`, JSON.stringify({ paths, maxZoom: wm.tiles?.maxZoom }))
// метка сборки: телефон выбрасывает свою сохранённую копию мира, если вышла новая сборка
world.build = Date.now()
writeFileSync(`${DIR}/world.json`, JSON.stringify(world))
console.log(OUT + ': плитки до z=1, мир сжат')

// страница для публикации: без своего <html>/<head> (обёртку добавляет площадка), без CSP Electron
const { unlinkSync } = await import('fs')
for (const f of readdirSync(OUT + '/assets')) if (f.endsWith('.woff')) unlinkSync(`${OUT}/assets/${f}`)
// наборы шрифтов для алфавитов, которых в мире нет (браузер их и не запросит) — меньше файлов в публикации
for (const f of readdirSync(OUT + '/assets')) if (/-(greek|greek-ext|vietnamese|devanagari|math)-\d+-/.test(f)) unlinkSync(`${OUT}/assets/${f}`)
const html = readFileSync(OUT + '/index.html', 'utf8')
const js = html.match(/src="(\.\/assets\/[^"]+\.js)"/)[1]
const css = html.match(/href="(\.\/assets\/[^"]+\.css)"/)[1]
writeFileSync(
  OUT + '/gleuderoff.html',
  `<title>Gleuderoff</title>
<link rel="stylesheet" href="${css}">
<div id="root"></div>
<script type="module" src="${js}"></script>
`
)
console.log(OUT + '/gleuderoff.html готова к публикации')
