// Проверка значков в интерфейсе, SVG-схемах и HTML книг без запуска Electron.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { build } from 'esbuild'
import sharp from 'sharp'

const root = 'src/renderer/src/'
const { outputFiles } = await build({
  entryPoints: [root + 'components/Herald.tsx'], bundle: true, write: false, format: 'esm',
  platform: 'browser', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }
})
const { emblemUrl, markedHtml, markedText } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))
const marks = new Set()
for (const file of readdirSync(root, { recursive: true })) {
  if (!/\.(css|tsx?)$/.test(file) || file.endsWith('Herald.tsx')) continue
  const source = readFileSync(root + file, 'utf8')
  for (const [symbol] of source.matchAll(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF⬛]/gu)) {
    if ('✓✕'.includes(symbol)) continue
    assert(file.endsWith('.ts'), 'Значок в разметке ' + file + ' — ' + symbol)
    marks.add(symbol)
  }
}
for (const mark of [...'🤝⚔👑⚖⚠🔒🗝📜⚓🔔🔥⛔🛞✝⚭☝🕯']) marks.add(mark)
for (const mark of marks) {
  const url = emblemUrl(mark)
  assert(markedHtml(mark + '\uFE0F').includes(url), mark)
  assert.equal(typeof markedText(mark)[1], 'object', mark)
  const svg = Buffer.from(decodeURIComponent(url.split(',')[1]))
  for (const size of [14, 16]) {
    const { data } = await sharp(svg).resize(size, size).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    assert(data.some((v, i) => i % 4 === 3 && v > 150), 'Пустой знак ' + mark)
  }
}
assert.equal(markedText('‹ › − + ✓ ✕'), '‹ › − + ✓ ✕')
assert.match(markedHtml('<b data-name="⚔">⚔️</b>'), /^<b data-name="⚔"><img .*><\/b>$/)
console.log('Проверено символов при 14 и 16 px —', marks.size)
