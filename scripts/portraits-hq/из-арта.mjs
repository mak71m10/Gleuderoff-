// Готовый арт на прозрачном фоне → портрет 640×800 на тёплом холсте: node …/из-арта.mjs id=файл[@приближение[@сдвигX]] …
// Источник — папка E:/AI-data/portraits-new/арты/wesnoth (Battle for Wesnoth, GPL v2+). Авторство: scripts/portraits-hq/источники.json
import fs from 'node:fs'
import sharp from 'sharp'
const R = 'E:/AI-data/portraits-new/', SF = new URL('./источники.json', import.meta.url), src = fs.existsSync(SF) ? JSON.parse(fs.readFileSync(SF)) : {}
for (const a of process.argv.slice(2)) {
  const [id, r] = a.split('='), [file, z = 1.25, dx = 0] = r.split('@'), W = 640, H = 800
  const t = await sharp(fs.existsSync(`${R}арты/wesnoth/${file}.webp`) ? `${R}арты/wesnoth/${file}.webp` : `${R}арты/wesnoth/${file}.png`).ensureAlpha().trim({ threshold: 8 }).png().toBuffer({ resolveWithObject: true })
  const k = Math.min((W * z) / t.info.width, (H * 0.9 * z) / t.info.height), w = Math.round(t.info.width * k), h = Math.round(t.info.height * k)
  const big = await sharp(t.data).resize(w, h, { kernel: 'lanczos3' }).png().toBuffer(), cw = Math.min(w, W), ch = Math.min(h, H - 50), left = Math.max(0, Math.min(w - cw, Math.round((w - cw) / 2 + +dx * w)))
  const fg = await sharp(big).extract({ left, top: 0, width: cw, height: ch }).png().toBuffer(), y = Math.max(50, H - ch)
  const bg = Buffer.from(`<svg width="${W}" height="${H}"><defs><radialGradient id="g" cx=".5" cy=".36" r=".8"><stop offset="0" stop-color="#b59a6c"/><stop offset=".5" stop-color="#6d5a41"/><stop offset="1" stop-color="#1f1812"/></radialGradient><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".006 .02" numOctaves="4" seed="${id.length}"/><feColorMatrix values="0 0 0 0 .2 0 0 0 0 .14 0 0 0 0 .08 0 0 0 1.1 -.35"/></filter></defs><rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="100%" filter="url(#n)"/></svg>`)
  await sharp(bg).composite([{ input: fg, left: Math.round((W - cw) / 2), top: y }]).webp({ quality: 90 }).toFile(`${R}out/${id}.арт.webp`)
  src[id] = { из: 'Battle for Wesnoth', файл: file, лицензия: 'GPL v2+', ссылка: 'https://www.wesnoth.org/' }; console.log('✓', id)
}
fs.writeFileSync(SF, JSON.stringify(src, null, 1))
