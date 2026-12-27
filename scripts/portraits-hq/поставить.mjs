// node scripts/portraits-hq/поставить.mjs id,id… — ставит ПРОСМОТРЕННЫЕ портреты из E:/AI-data/portraits-new/out в мир (512×640).
// Прежний файл один раз сохраняется в E:/AI-data/portraits-new/before. Имя файла берётся из base.image, world.json не меняется.
import fs from 'node:fs'
import sharp from 'sharp'
import { clean, power } from './сетка.mjs'
const load = async (f, step) => { const b = fs.readFileSync(f); return await power(b) > .25 ? clean(b, step) : b } // сетку Z-Image убираем
const R = 'E:/AI-data/portraits-new/', D = 'resources/default-world/', w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')), E = new Map(w.entries.map((e) => [e.id, e]))
fs.mkdirSync(R + 'before', { recursive: true })
for (const a of process.argv[2].split(',')) {
  if (a.startsWith('art-')) { // картинка к статье страны
    const to = `src/renderer/src/articles/img/${a.slice(4)}.webp`, b = `${R}before/${a}.webp`; if (!fs.existsSync(R + 'out/' + a + '.webp') || !fs.existsSync(to)) { console.log('пропуск', a); continue }
    if (!fs.existsSync(b)) fs.copyFileSync(to, b)
    await sharp(await load(`${R}out/${a}.webp`, 1200 / 1152 * 4)).webp({ quality: 84 }).toFile(to); console.log('✓', a); continue
  }
  const [id, src = id] = a.split('='), img = E.get('lore-' + id)?.base.image
  if (!img || /^el-(illendel|serelin|ninel|karmel|liren|meriel|valandil|gaelion|aeglos)$/.test(id) || !fs.existsSync(`${R}out/${src}.webp`)) { console.log('пропуск', id); continue }
  const bak = `${R}before/${id}.webp`; if (!fs.existsSync(bak) && fs.existsSync(D + img)) fs.copyFileSync(D + img, bak)
  await sharp(await load(`${R}out/${src}.webp`, 3.125)).resize(512, 640, { fit: 'cover', position: 'top' }).webp({ quality: 87 }).toFile(D + img); console.log('✓', id)
}
