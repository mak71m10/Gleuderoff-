import { readFile, writeFile, mkdir, copyFile, mkdtemp, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import { countries } from './site-countries.mjs'

// В каталог выпуска попадают только явно перечисленные данные и файлы.
const input = process.argv[2]
if (!input) throw Error('Укажите public.json из scripts/player/export.mjs')
const w = JSON.parse(await readFile(input, 'utf8'))
const map = w.maps?.find(m => m.id === 'world')
if (w.format !== 1 || !map?.provinceMap || w.regions?.length || map.width !== 8192 || map.height !== 4672)
  throw Error('Ожидался снимок формата 1 с провинциями и тайлами 8192×4672 без векторных областей')
const out = process.argv[3] || 'release/site'
await mkdir(out, { recursive: true })
if ((await readdir(out)).length) throw Error('Для сборки нужна пустая папка, укажите её вторым аргументом')
await mkdir('release', { recursive: true })

// Рисуем гербы тем же компонентом, что и редактор. React на телефон не отправляем.
const temp = await mkdtemp('release/heraldry-')
const modulePath = join(temp, 'render.mjs')
await build({
  stdin: { contents: "export { CoatOfArms } from './src/renderer/src/components/Heraldry'", resolveDir: process.cwd() },
  outfile: modulePath, platform: 'node', bundle: true, packages: 'external', format: 'esm', jsx: 'automatic',
  plugins: [{ name: 'omit-editor', setup(b) {
    b.onResolve({ filter: /^\.\/ui$/ }, args => ({ path: args.path, external: true, sideEffects: false }))
  } }]
})
const { CoatOfArms } = await import(pathToFileURL(modulePath))
const pick = (obj, ...keys) => Object.fromEntries(keys.filter(k =>
  ['string', 'number'].includes(typeof obj?.[k])).map(k => [k, obj[k]]))
const dates = o => pick(o, 'from', 'to')
const shields = []
function fields(s) {
  const data = pick(s, 'name', 'government', 'religion', 'color', 'ruler', 'rulerTitle', 'rulerId', 'capitalId', 'overlordId')
  const h = s.heraldry
  if (h) {
    if (![...h.colors, h.emblemColor].every(c => /^#[0-9a-f]{6}$/i.test(c))) throw Error('Неверный цвет герба')
    const svg = renderToStaticMarkup(createElement(CoatOfArms, { heraldry: h, size: 96 }))
    data.shield = shields.push(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')) - 1
  }
  return data
}
const states = w.states.map(s => ({
  id: s.id, ...dates(s), ...fields(s), label: pick(s.label, 'x', 'y', 'size'),
  history: s.history.map(c => ({ date: c.date, patch: fields(c.patch) }))
}))
const portraits = {}
await mkdir(join(out, 'portraits'))
for (const [id, src] of Object.entries(w.portraits)) {
  if (!src.startsWith('data:image/webp;base64,')) throw Error('Ожидался портрет WebP')
  const path = 'portraits/' + Object.keys(portraits).length + '.webp'
  await writeFile(join(out, path), Buffer.from(src.split(',')[1], 'base64'))
  portraits[id] = path
}

// Код провинции = R * 256 + G. Серии одинаковых пикселей вместо декодирования
// полноразмерного PNG в canvas браузера. Каждая пара uint16 LE — длина и код.
const { data, info } = await sharp(Buffer.from(map.provinceMap.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const runs = []
for (let i = 0; i < data.length; i += 4) {
  const id = data[i + 3] < 128 ? 0 : data.readUInt16BE(i)
  if (runs.at(-1) === id && runs.at(-2) < 65535) runs[runs.length - 2]++
  else runs.push(1, id)
}
const bytes = Buffer.alloc(runs.length * 2)
runs.forEach((v, i) => bytes.writeUInt16LE(v, 2 * i))
await writeFile(join(out, 'borders.bin'), bytes)

const cal = w.calendar
const atlas = {
  date: w.date, width: map.width, height: map.height, cols: info.width, rows: info.height,
  calendar: {
    ...pick(cal, 'rangeFrom', 'eraAfterShort', 'eraBeforeShort'),
    months: cal.months.map(m => pick(m, 'name', 'days')), eras: cal.eras.map(e => pick(e, 'from', 'name'))
  },
  states, shields, portraits,
  capitals: Object.fromEntries(Object.entries(w.capitals).map(([id, c]) => [id, { ...dates(c), ...pick(c, 'name') }])),
  provinces: w.provinces.map(p => [p.id, p.x, p.y, p.owners.length ? p.owners.map(([d, id]) => [d, id]) : [[null, p.state]]]),
  relations: w.relations.filter(r => ['war', 'alliance', 'vassal'].includes(r.kind))
    .map(r => pick(r, 'a', 'b', 'kind', 'from', 'to', 'overlord'))
}
await writeFile(join(out, 'atlas.json'), JSON.stringify(atlas))
for (let z = -3; z <= 0; z++) {
  await mkdir(join(out, 'tiles', String(z)), { recursive: true })
  for (let x = 0; x < map.width * 2 ** z / 1024; x++) {
    for (let y = 0; y < map.height * 2 ** z / 1024; y++) {
      const file = 'tiles/' + z + '/' + x + '_' + y + '.webp'
      await copyFile(join('resources/default-world/maps', file), join(out, file))
    }
  }
}
for (const lang of ['cyrillic', 'latin']) {
  await copyFile('node_modules/@fontsource/kurale/files/kurale-' + lang + '-400-normal.woff2', join(out, lang + '.woff2'))
}
await copyFile('node_modules/@fontsource/kurale/LICENSE', join(out, 'kurale-license.txt'))
for (const file of ['index.html', 'style.css']) await copyFile(join('site', file), join(out, file))
await build({ entryPoints: ['site/app.js'], outfile: join(out, 'app.js'), bundle: true, format: 'esm', minify: true })
await countries(out, process.argv[4])
await writeFile(join(out, '.nojekyll'), '')
console.log(out, states.length, 'стран с учётом истории, гербов', shields.length, 'портретов', Object.keys(portraits).length)
