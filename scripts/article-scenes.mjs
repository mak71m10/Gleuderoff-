// Большие картинки к статьям о странах: сцены из scripts/data/сцены-статей.txt → src/renderer/src/articles/img/<id>.webp
//   node scripts/article-scenes.mjs [--ids a,b] [--force] [--bright: светлый общий план вместо масляной картины]
// Рисует Pollinations (облако, видеокарта не нужна), одна картинка в 45 с. Готовые пропускает, строку в статью ставит сам.
import fs from 'node:fs'
import sharp from 'sharp'
const DIR = 'src/renderer/src/articles/', LIST = 'scripts/data/сцены-статей.txt'
const only = process.argv.includes('--ids') ? process.argv[process.argv.indexOf('--ids') + 1].split(',') : null, force = process.argv.includes('--force'), bright = process.argv.includes('--bright')
const STYLE = 'Many detailed people in the foreground, sharp focus, rich warm colours, golden hour light, masterpiece in the manner of Repin, Bierstadt and Alma-Tadema, full bleed.'
fs.mkdirSync(DIR + 'img', { recursive: true })
let last = 0
const list = fs.readFileSync(LIST, 'utf8').trim().split(/\r?\n/).map((l) => l.split('|')).filter(([id]) => !only || only.includes(id))
const seedOf = (id) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 11) % 1e9 + (force ? Date.now() % 1000 : 0)
let ok = 0
for (const [n, [id, scene]] of list.entries()) {
  const out = `${DIR}img/${id}.webp`, md = `${DIR}${id}.md`
  if (!fs.existsSync(out) || force) {
    let buf
    for (let i = 0; i < 6 && !buf; i++) {
      await new Promise((r) => setTimeout(r, Math.max(0, last + 46000 - Date.now()))); last = Date.now()
      try {
        const r = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent((bright ? 'Epic medieval fantasy matte painting, wide establishing shot: ' + scene + '. Highly detailed, bright vivid colours, sharp focus, no frame, no modern clothes.' : 'Epic 19th century historical oil painting: ' + scene + '. ' + STYLE))}?width=1216&height=832&model=flux&nologo=true&seed=${seedOf(id) + i}`, { signal: AbortSignal.timeout(180000) })
        if (r.ok && /image/.test(r.headers.get('content-type') ?? '')) buf = Buffer.from(await r.arrayBuffer()); else console.log('  повтор', r.status)
      } catch (e) { console.log('  повтор', e.message) }
    }
    if (!buf) { console.log('✗', id); continue }
    // снизу справа метка сервиса: берём верхние 92 %
    const m = await sharp(buf).metadata()
    await sharp(buf).extract({ left: Math.round(m.width * .025), top: Math.round(m.height * .025), width: Math.round(m.width * .95), height: Math.round(m.height * .895) }).resize(1200, 720, { fit: 'cover' }).webp({ quality: 82 }).toFile(out)
  }
  const t = fs.readFileSync(md, 'utf8'), nl = t.includes('\r\n') ? '\r\n' : '\n'
  if (!t.includes(`(img/${id}.webp)`)) { const e = t.indexOf(`${nl}---${nl}`, 4) + nl.length * 2 + 3; fs.writeFileSync(md, `${t.slice(0, e)}![](img/${id}.webp)${nl}${nl}${t.slice(e).replace(/^\s+/, '')}`) }
  ok++; console.log(`✓ ${n + 1}/${list.length} ${id}`)
}
console.log('готово', ok, 'из', list.length)
