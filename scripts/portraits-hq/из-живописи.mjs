// Старинный портрет (CC0) → 640×800: node …/из-живописи.mjs id=файл[@x,y,w] … — x,y,w: доли картины (левый край, верх, ширина кадра 4:5)
import fs from 'node:fs'
import sharp from 'sharp'
const R = 'E:/AI-data/portraits-new/', SF = new URL('./источники.json', import.meta.url), src = JSON.parse(fs.readFileSync(SF)), L = Object.assign({}, ...['список.json', 'список-nga.json'].map((f) => JSON.parse(fs.readFileSync(R + 'арты/музеи/' + f))))
for (const a of process.argv.slice(2)) {
  const [id, r] = a.split('='), [k, c = '0.03,0.02,0.94'] = r.split('@'), f = `${R}арты/музеи/${k}.jpg`, m = await sharp(f).metadata(), [x, y, w] = c.split(',').map(Number)
  let W = Math.round(m.width * w), H = Math.round(W * 1.25); if (H > m.height * (1 - y)) { H = Math.floor(m.height * (1 - y)); W = Math.round(H / 1.25) }
  const left = Math.min(m.width - W, Math.round(m.width * x + (m.width * w - W) / 2)), top = Math.round(m.height * y)
  await sharp(f).extract({ left: Math.max(0, left), top, width: W, height: H }).resize(640, 800, { kernel: 'lanczos3' }).modulate({ brightness: 1.08 }).webp({ quality: 90 }).toFile(`${R}out/${id}.webp`)
  src[id] = { из: L[k].из || 'Cleveland Museum of Art', файл: k, картина: L[k].t, автор: L[k].a, год: L[k].y, лицензия: L[k].из ? 'общественное достояние' : 'CC0', ссылка: L[k].u }; console.log('✓', id, W, '|', L[k].t, '|', L[k].a)
}
fs.writeFileSync(SF, JSON.stringify(src, null, 1))
