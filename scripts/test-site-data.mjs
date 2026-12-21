import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'
import { join, relative } from 'node:path'
import sharp from 'sharp'
import { decode, snapshot, changes } from '../site/model.mjs'

const [input, dir = 'release/site'] = process.argv.slice(2)
if (!input) throw Error('Укажите public.json из сборки')
const read = file => readFile(join(dir, file))
const source = JSON.parse(await readFile(input, 'utf8'))
const w = JSON.parse(await read('atlas.json'))
assert.equal(w.date, source.date)
assert.equal(w.states.length, source.states.length)
assert.equal(w.provinces.length, source.provinces.length)
const files = await readdir(dir, { recursive: true, withFileTypes: true })
const allowed = /^(index\.html|app\.js|style\.css|atlas\.json|borders\.bin|\.nojekyll|kurale-license\.txt|(latin|cyrillic)\.woff2|portraits\/\d+\.webp|countries\.json|countries\/[a-z0-9-]+\.json|faces\/\d+\.webp|tiles\/(-[123]|0)\/\d+_\d+\.webp)$/
let bytes = 0
for (const file of files) {
  assert.ok(!file.isSymbolicLink())
  if (file.isDirectory()) continue
  const path = join(file.parentPath, file.name)
  assert.match(relative(dir, path).replaceAll('\\', '/'), allowed)
  bytes += (await stat(path)).size
}
JSON.parse(await read('atlas.json'), (key, value) => {
  assert.doesNotMatch(key, /^(events|economy|treasury|gold|market|army|armies|secret|secrets|private|codes|vpiLog|legislatures|orders)$/i)
  return value
})
for (const [id, file] of Object.entries(w.portraits)) {
  assert.deepEqual(await read(file), Buffer.from(source.portraits[id].split(',')[1], 'base64'))
}
const runs = await read('borders.bin')
const ids = decode(runs.buffer.slice(runs.byteOffset, runs.byteOffset + runs.length), w.cols * w.rows)
const png = Buffer.from(source.maps.find(m => m.id === 'world').provinceMap.split(',')[1], 'base64')
const rgba = await sharp(png).ensureAlpha().raw().toBuffer()
assert.equal(rgba.length, 4 * ids.length)
for (let i = 0; i < ids.length; i++) {
  const num = rgba[4 * i + 3] < 128 ? 0 : rgba.readUInt16BE(i * 4)
  if (ids[i] !== num) throw Error('Различие в пикселе ' + i)
}
const days = changes(w, -50000)
const now = snapshot(w, w.date)
for (const s of now.states.values()) {
  assert.ok(w.shields[s.shield]?.startsWith('<svg'))
  assert.ok(s.land.length)
  for (const [other, relation] of s.links) {
    const reverse = { 'Сюзерен': 'Вассал', 'Вассал': 'Сюзерен' }[relation] || relation
    assert.equal(other.links.get(s), reverse)
  }
}
for (const date of [-50000, 0, 1000, 62800, 487225, 488500, 503000, w.date]) {
  const { states, owners } = snapshot(w, date)
  for (const p of source.provinces) {
    const next = p.owners.length ? p.owners.findLast(([d]) => d == null || d <= date)?.[1] : p.state
    assert.equal(owners[p.id], states.get(next))
  }
  console.log(date, states.size, 'стран, без действующего владельца', source.provinces.length - owners.filter(Boolean).length)
}
console.log(bytes, 'байт, пикселей', ids.length, 'дат', days.length, 'портретов', Object.keys(w.portraits).length)
