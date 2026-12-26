// node scripts/portraits-hq/рисовать.mjs <минут> [id,id…] [сид] — рисует недостающие в E:/AI-data/portraits-new/out (вне проекта).
// Готовые не трогает; перерисовать — передать id и новый сид. Потом смотреть глазами и ставить командой поставить.mjs.
import fs from 'node:fs'
import sharp from 'sharp'
import { draw } from './hf.mjs'
import * as D from './описания.mjs'
const OUT = 'E:/AI-data/portraits-new/out/', [min = 9, only = '', seed = 11] = process.argv.slice(2)
fs.mkdirSync(OUT, { recursive: true })
const extra = fs.existsSync(new URL('./люди.json', import.meta.url)) ? JSON.parse(fs.readFileSync(new URL('./люди.json', import.meta.url), 'utf8')) : {}
const ALL = { ...Object.fromEntries(Object.entries(D.rulers).map(([k, v]) => [k, D.STYLE + v])), ...Object.fromEntries(Object.entries(D.peoples).map(([k, v]) => [k, D.PSTYLE + v])), ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, D.STYLE + v])) }
const ids = only ? only.split(',') : Object.keys(ALL)
const q = ids.filter((i) => ALL[i] && (only || !fs.existsSync(OUT + i + '.webp'))), END = Date.now() + min * 60e3
console.log('в очереди', q.length)
let ok = 0
await Promise.all(['zimage', 'zimage2'].map(async (s) => {
  let bad = 0
  while (q.length && Date.now() < END && bad < 3) {
    const id = q.shift()
    try {
      const b = await draw(s, ALL[id] + '. No text, no frame, no signature.', { seed: +seed, timeout: 120000 })
      await sharp(b).resize(640, 800, { fit: 'cover', position: 'top' }).webp({ quality: 88 }).toFile(OUT + id + '.webp'); ok++; bad = 0
    } catch (e) { q.push(id); bad++; console.log('✗', s, id, e.message.slice(0, 260)); await new Promise((r) => setTimeout(r, 5000)) }
  }
  console.log(s, bad >= 3 ? 'остановлен' : 'закончил')
}))
console.log('нарисовано', ok, 'осталось', q.length)
