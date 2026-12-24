// Готовая статья одной страницей: текст, листы и картины внутри, чтобы прочесть глазами или скопировать в редактор ВК.
//   node docs/статьи-вк/собрать-страницу.mjs магия <папка живописи> <куда.html>
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
const HERE = path.dirname(fileURLToPath(import.meta.url)), [имя, живопись, out] = process.argv.slice(2)
const img = async (f, w) => `<p><img src="data:image/jpeg;base64,${(await sharp(f).resize({ width: w, withoutEnlargement: true }).jpeg({ quality: 86, chromaSubsampling: '4:4:4' }).toBuffer()).toString('base64')}"/></p>`
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>')
const lines = fs.readFileSync(path.join(HERE, имя + '.md'), 'utf8').split(/\r?\n/), нет = [], html = []; let list = null, листов = 0, картин = 0
const end = () => { if (list) { html.push(`</${list}>`); list = null } }
for (const l of lines) {
  let m
  if ((m = l.match(/^\[(лист|картина) (.+)\]$/))) { end(); const f = m[1] === 'лист' ? path.join(HERE, имя + '-картинки', m[2] + '.png') : ['.png', '.jpg'].map((e) => path.join(живопись, m[2] + e)).find((p) => fs.existsSync(p)); if (f && fs.existsSync(f)) { html.push(await img(f, 1280)); m[1] === 'лист' ? листов++ : картин++ } else нет.push(m[2]); continue }
  if ((m = l.match(/^(#{1,3}) (.+)/))) { end(); html.push(`<h${m[1].length}>${esc(m[2])}</h${m[1].length}>`); continue }
  if ((m = l.match(/^(- |\d+\. )(.+)/))) { const k = m[1] === '- ' ? 'ul' : 'ol'; if (list !== k) { end(); html.push(`<${k}>`); list = k } html.push(`<li>${esc(m[2])}</li>`); continue }
  end(); if ((m = l.match(/^> (.+)/))) { html.push(`<blockquote>${esc(m[1])}</blockquote>`); continue }
  if (l.trim()) html.push(`<p>${esc(l)}</p>`)
}
end()
fs.writeFileSync(out, `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${lines[0].slice(2)}</title><style>body{max-width:760px;margin:24px auto;padding:0 16px;font:18px/1.6 Georgia,serif;color:#222;background:#fff}img{width:100%;border-radius:4px}h1,h2{line-height:1.25}blockquote{margin:12px 0;padding:10px 18px;border-left:4px solid #b8964f;background:#faf6ec}</style><body>${html.join('\n')}</body></html>`)
console.log(`${имя}: листов ${листов}, картин ${картин}, ${(fs.statSync(out).size / 1e6).toFixed(1)} МБ; не хватает: ${нет.join(', ') || 'ничего'}`)
