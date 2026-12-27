// планы городов: картинки вдвое меньше (на телефоне хватает), контуры зданий — одним файлом plans.json
// Общая часть полной сборки (prune-web.mjs) и обновления сайта (site-cities.mjs).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

/** world — копия мира, её записи карт переписываются на новые места; src — откуда картинки и планы, out — куда (могут совпадать: тогда исходники убираются) */
export async function packCities({ world, src, out, cached }) {
  const own = src === out
  const plans = {}
  const small = []
  const big = []
  for (const m of world.maps.filter((m) => m.kind === 'city')) {
    const slug = m.id.replace(/^map-city-/, '')
    if (m.plan && existsSync(`${src}/${m.plan}`)) {
      plans[slug] = JSON.parse(readFileSync(`${src}/${m.plan}`, 'utf8'))
      if (own) rmSync(`${src}/${m.plan}`)
      m.plan = `maps/cities/plans.json#${slug}`
    }
    if (!existsSync(`${src}/${m.image}`)) continue
    // деревни, замки и посёлки (меньше 150 зданий) — в листы, их сотни; города — отдельными картинками 2048 px
    if ((plans[slug]?.buildings.length ?? 999) < 150) small.push(m)
    else big.push(async () => { const b = readFileSync(`${src}/${m.image}`); if ((await sharp(b).metadata()).width > 2048) writeFileSync(`${out}/${m.image}`, await cached(b, 'city2048q80', (b) => sharp(b, { limitInputPixels: false }).resize({ width: 2048 }).webp({ quality: 80 }).toBuffer())); else if (!own) writeFileSync(`${out}/${m.image}`, b) })
  }
  // по четыре города сразу: картинки большие, больше четырёх не даём из-за памяти
  await Promise.all(Array.from({ length: 4 }, async () => { while (big.length) await big.pop()() }))
  // листы мелких планов: по 16 картинок шириной 768 px в одном SVG; в мире — «лист.svg#svgView(viewBox(…))»,
  // Leaflet показывает их обычным <img>, браузер сам вырезает нужный кусок
  const TW = 768, PER = 16, COLS = 4
  mkdirSync(`${out}/maps/cities/sheet`, { recursive: true })
  // контуры зданий мелких планов — общими пачками по 8 листов: у страницы для телефона предел в 512 файлов
  const BUNDLE = 8
  const bundles = {}
  for (let s = 0; s * PER < small.length; s++) {
    const part = small.slice(s * PER, (s + 1) * PER)
    const tiles = await Promise.all(part.map(async (m) => { const data = await cached(readFileSync(`${src}/${m.image}`), 'tile' + TW, (b) => sharp(b, { limitInputPixels: false }).resize({ width: TW }).webp({ quality: 92 }).toBuffer()); return { data, h: (await sharp(data).metadata()).height } }))
    const rowH = []
    tiles.forEach((t, i) => (rowH[Math.floor(i / COLS)] = Math.max(rowH[Math.floor(i / COLS)] ?? 0, t.h)))
    const rowY = rowH.map((_, r) => rowH.slice(0, r).reduce((a, b) => a + b, 0))
    const H = rowH.reduce((a, b) => a + b, 0)
    const img = await sharp({ create: { width: TW * COLS, height: H, channels: 3, background: '#3f6f86' } })
      .composite(tiles.map((t, i) => ({ input: t.data, left: (i % COLS) * TW, top: rowY[Math.floor(i / COLS)] })))
      .webp({ quality: 78 }).toBuffer()
    const name = `maps/cities/sheet/${String(s).padStart(2, '0')}.svg`
    writeFileSync(`${out}/${name}`, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${TW * COLS}" height="${H}" viewBox="0 0 ${TW * COLS} ${H}"><image width="${TW * COLS}" height="${H}" xlink:href="data:image/webp;base64,${img.toString('base64')}"/></svg>`)
    const bundle = `maps/cities/sheet/plans-${String(Math.floor(s / BUNDLE)).padStart(2, '0')}.json`
    const sheetPlans = (bundles[bundle] ??= {})
    part.forEach((m, i) => {
      if (own) rmSync(`${src}/${m.image}`)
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
  for (const [name, sheetPlans] of Object.entries(bundles)) writeFileSync(`${out}/${name}`, JSON.stringify(sheetPlans))
  writeFileSync(`${out}/maps/cities/plans.json`, JSON.stringify(plans))
  console.log(`${out}: планы городов (${Object.keys(plans).length}) — одним файлом; мелкие (${small.length}) — в ${Math.ceil(small.length / PER)} листах, остальные — 2048 px`)
}
