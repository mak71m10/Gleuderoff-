// Сайт-газета «Хауссерская сорока»: out-site/soroka/ (последний лист) и out-site/soroka/<номер>/. node scripts/build-soroka.mjs [куда]
// Листы: docs/вестник/листы.json. Вёрстка в тексте листа строками «::»: page, img, info, beasts, ads, end.
import fs from 'node:fs'
import path from 'node:path'
const SRC = 'docs/вестник', OUT = process.argv[2] ?? 'out-site/soroka', SITE = 'https://mak71m10.github.io/Gleuderoff-/soroka/'
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), inl = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/ ([а-яёА-ЯЁ]{1,2}) /g, ' $1\u00a0')
const src = fs.readFileSync('src/renderer/src/components/Magpie.tsx', 'utf8')
const magpie = src.slice(src.indexOf('<svg'), src.indexOf('</svg>') + 6).replace('className="magpie"', 'class="magpie" fill="currentColor"').replaceAll('strokeWidth', 'stroke-width').replaceAll('strokeLinecap', 'stroke-linecap').replaceAll('var(--doc-paper)', '#efe2c6').replace(/=\{([\d.]+)\}/g, '="$1"')
const T = (x, y, t, o = '') => `<text x="${x}" y="${y}" ${o}>${t}</text>`
const mark = (x, y, t, o = {}) => `<g transform="translate(${x} ${y})"><circle r="${o.r ?? 7}" fill="${o.f ?? '#8c1c13'}" stroke="#efe2c6" stroke-width="2.5"/>${T(o.dx ?? 13, o.dy ?? 5, t, `class="halo" text-anchor="${o.a ?? 'start'}" font-size="${o.s ?? 20}"`)}</g>`
const INFO = {
  map() {
    const k = 1500 / 2100, p = (x, y) => [(x - 3560) * k, (y - 640) * k], [a, b] = p(4107, 859), [c, d] = p(4811, 1191), [e, f] = p(4276, 1298), [g, h] = p(4069, 1037)
    const rays = Array.from({ length: 16 }, (_, i) => { const t = i * Math.PI / 8, r = i % 2 ? 44 : 62; return `M${a + 22 * Math.cos(t)} ${b + 22 * Math.sin(t)}L${a + r * Math.cos(t)} ${b + r * Math.sin(t)}` }).join('')
    return `<figure class="info"><svg viewBox="40 30 1100 640"><image href="img/карта-глубь.webp" width="1500" height="886"/><path d="${rays}" stroke="#8c1c13" stroke-width="5" stroke-linecap="round"/><path d="M${a + 60} ${b + 30}C${a + 200} ${b + 60} ${c - 190} ${d - 130} ${c - 26} ${d - 14}" fill="none" stroke="#8c1c13" stroke-width="4" stroke-dasharray="3 13" stroke-linecap="round"/>${T((a + c) / 2 + 30, (b + d) / 2 - 48, '?', 'class="halo big" font-size="84" fill="#8c1c13"')}${mark(a, b, 'Кхаз-Гунд', { r: 15, s: 38, dx: 34, dy: -34 })}${mark(g, h, 'Норг-Бад', { f: '#261b14', s: 30, dx: 18, dy: 10, r: 9 })}${mark(c, d, 'Барак-Дум', { r: 13, s: 38, dx: 22, dy: 14 })}${mark(e, f, 'Корбрук', { f: '#261b14', s: 30, dx: 18, dy: 12, r: 9 })}</svg><figcaption>Между Кхаз-Гундом и Барак-Думом горы и две недели пути. Беда пришла в оба места за одну ночь</figcaption></figure>`
  },
  mine() {
    const row = (y, h, t, s, bad) => `<rect x="150" y="${y}" width="330" height="${h}" fill="${bad ? '#2a1d15' : 'url(#hat)'}" stroke="#261b14" stroke-width="2"/>${T(166, y + h / 2 - 1, t, `font-size="18" font-weight="700" fill="${bad ? '#efe2c6' : '#261b14'}"`)}${T(166, y + h / 2 + 18, s, `font-size="14.5" font-style="italic" fill="${bad ? '#d9c39a' : '#3d2c20'}"`)}`
    const eyes = [[420, 352], [446, 366], [398, 372], [440, 410], [402, 424], [456, 436]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#efe2c6"/><circle cx="${x + 11}" cy="${y + 1}" r="3.4" fill="#efe2c6"/>`).join('')
    return `<figure class="info mine"><svg viewBox="0 0 640 560"><defs><pattern id="hat" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V7" stroke="#261b14" stroke-width=".7" opacity=".22"/></pattern></defs>
<path d="M20 96L92 40L140 74L214 12L286 66L352 26L440 84L520 44L620 104" fill="none" stroke="#261b14" stroke-width="3"/><path d="M214 12L226 52M352 26L340 60M92 40L98 70M520 44L508 78M286 66L280 88" stroke="#261b14" stroke-width="1.6"/>
${row(104, 52, 'Ворота Кхаз-Гунда', 'сюда вывели больше четырёх тысяч')}${row(162, 58, 'Жилые чертоги', 'лампы горят днём и ночью')}${row(226, 58, 'Верхние щиты', 'Дозор стоит здесь, до Алпраса')}
<path d="M150 292H480" stroke="#8c1c13" stroke-width="7" stroke-dasharray="26 6"/>
${row(302, 150, 'Три нижних яруса', 'отданы в ночь на семидесятое', 1)}${eyes}${row(462, 62, 'Слепые штольни', 'печати целы')}
<g fill="none" stroke="#8c1c13" stroke-width="4"><circle cx="440" cy="493" r="15"/><path d="M432 493L438 500L449 486"/></g>
<path d="M600 552C540 530 566 470 530 440C508 420 500 396 482 388" fill="none" stroke="#8c1c13" stroke-width="13" stroke-linecap="round"/><path d="M600 552C540 530 566 470 530 440C508 420 500 396 482 388" fill="none" stroke="#efe2c6" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round"/>
<g font-size="17" font-weight="700" fill="#8c1c13">${T(556, 416, 'Новый')}${T(556, 436, 'ход')}</g><g text-anchor="middle">${T(74, 366, '214', 'font-size="46" class="big" fill="#8c1c13"')}${T(74, 390, 'щитов', 'font-size="16"')}${T(74, 409, 'не вернулось', 'font-size="16"')}</g><path d="M74 270V170M58 188L74 166L90 188" fill="none" stroke="#261b14" stroke-width="3"/>${T(74, 296, 'наверх', 'font-size="16" text-anchor="middle"')}</svg><figcaption>Кхаз-Гунд в разрезе. Чертил дозорный писарь</figcaption></figure>`
  },
  votes() {
    const n = 250, col = 25, d = Array.from({ length: n }, (_, i) => { const x = 14 + (i % col) * 24.4, y = 14 + Math.floor(i / col) * 19, t = i < 134 ? 0 : i < 231 ? 1 : 2; return `<circle cx="${x}" cy="${y}" r="6.8" fill="${['#261b14', '#8c1c13', 'none'][t]}" stroke="${t === 1 ? '#8c1c13' : '#261b14'}" stroke-width="1.6"/>` }).join('')
    return `<figure class="info"><svg viewBox="0 0 612 246">${d}<g font-size="19" font-weight="700">${T(6, 230, 'За 134')}${T(306, 230, 'Против 97', 'fill="#8c1c13" text-anchor="middle"')}${T(606, 230, 'Промолчали 19', 'text-anchor="end"')}</g></svg><figcaption>Верховный совет, 250 кресел. Голоса о вывозе</figcaption></figure>`
  },
  nox() {
    let s = ''; for (let i = 0; i < 37; i++) { const g = Math.floor(i / 5), q = i % 5, x = 14 + g * 76, r = i >= 30; s += q < 4 ? `<path d="M${x + q * 13} ${12 + (i * 7) % 5}L${x + q * 13 + 2} 62" stroke="${r ? '#8c1c13' : '#261b14'}" stroke-width="4" stroke-linecap="round"/>` : `<path d="M${x - 7} 52L${x + 48} 20" stroke="${r ? '#8c1c13' : '#261b14'}" stroke-width="4" stroke-linecap="round"/>` }
    return `<figure class="info"><svg viewBox="0 0 600 100">${s}<g font-size="18" font-weight="700">${T(6, 92, 'Закон даёт тридцать дней')}${T(592, 92, 'лишних семь', 'fill="#8c1c13" text-anchor="end"')}</g></svg><figcaption>Дорога восточного корешка, зарубка за день</figcaption></figure>`
  },
  road() {
    return `<figure class="info"><svg viewBox="0 0 612 150"><path d="M46 96C120 40 170 118 250 82S356 60 398 88" fill="none" stroke="#261b14" stroke-width="4"/><path d="M398 88C450 122 500 60 566 74" fill="none" stroke="#261b14" stroke-width="3" stroke-dasharray="2 11" stroke-linecap="round"/><g fill="#261b14"><circle cx="46" cy="96" r="9"/><circle cx="222" cy="90" r="7"/><circle cx="566" cy="74" r="9"/></g><path d="M382 70L416 106M416 70L382 106" stroke="#8c1c13" stroke-width="7" stroke-linecap="round"/><g font-size="18" font-weight="700" text-anchor="middle">${T(58, 132, 'Тоскана')}${T(222, 132, 'Республика')}${T(398, 138, 'снега', 'fill="#8c1c13"')}${T(556, 112, 'Корбрук')}</g><g class="big" font-size="38" text-anchor="middle">${T(58, 56, '250')}${T(222, 56, '250')}${T(398, 48, '?', 'fill="#8c1c13"')}${T(556, 48, '0')}</g></svg><figcaption>Сколько марок было в сундуке по дороге</figcaption></figure>`
  },
  world() {
    const k = 1700 / 8192, H = [3839 * k, 2716 * k], P = [['Штирия', 4276, 1298, -16, -8, 'end'], ['Кхаз-Гунд', 4107, 859, -16, -4, 'end'], ['Барак-Дум', 4811, 1191, 16, 4], ['Север', 5127, 769, 18, 4], ['Изгнанники', 6019, 527, 16, -10], ['Мангениум', 2927, 1837, -16, 8, 'end'], ['Темерия', 5328, 1819, 16, 8], ['Тоскана', 5225, 2553, 18, 14], ['Эльфборн', 6329, 2457, 18, 10], ["О'Ндар Хаэль", 7047, 1855, 22, -22, 'end'], ['Одзукава', 1733, 1193, -4, -20, 'middle'], ['Офир', 2141, 3173, 18, 8], ['Горы Века и Ноксворд', 2230, 4205, 20, 12], ['Пустошь Наллы', 3873, 4047, 18, 8], ['Острова', 3391, 3847, -14, -14, 'end']]
    return `<figure class="info"><svg viewBox="200 10 1310 930"><image href="img/карта-мир.webp" width="1700" height="970"/>${P.map(([, x, y]) => { const a = x * k, b = y * k, mx = (a + H[0]) / 2, my = (b + H[1]) / 2 - Math.abs(a - H[0]) * .14 - 14; return `<path d="M${a} ${b}Q${mx} ${my} ${H[0]} ${H[1]}" fill="none" stroke="#8c1c13" stroke-width="2.6" stroke-dasharray="9 7" opacity=".75"/>` }).join('')}${P.map(([t, x, y, dx, dy, a]) => mark(x * k, y * k, t, { dx, dy: dy + 6, a, r: 8, s: 30 })).join('')}<circle cx="${H[0]}" cy="${H[1]}" r="17" fill="#261b14" stroke="#efe2c6" stroke-width="3"/>${T(H[0] + 28, H[1] + 34, 'Хауссер', 'class="halo big" font-size="44"')}</svg><figcaption>Возчики шли к нам от двух дней до двух месяцев</figcaption></figure>`
  },
}
const BEASTS = [['camne', 'Камнегрыз', 'Грызёт камень, ход оставляет гладкий. Своды за ним не держатся.'], ['hunter', 'Слепой охотник', 'Идёт на свет и на стук. Прикрой лампу, обмотай сапоги войлоком. Копьё отнял у дозорного.'], ['swarm', 'Тихий рой', 'Тысячи лап, ни звука. Щит поперёк штольни и горящее масло.'], ['breaker', 'Обвальщик', 'С чертог величиной. За пятьсот лет видели трижды. В этот раз пока не видели.']]
const IMGS = new Set()
const pic = (n) => { IMGS.add(n); return `img/${n}.webp` }
const parse = (md, meta) => {
  const pages = []; let cur = null, buf = [], ads = null
  const add = (h) => { if (ads) ads.push(h); else cur?.html.push(h) }
  const flush = () => { const t = buf.join(' ').trim(); buf = []; if (t && cur) add(ads ? `<div class="ad">${inl(t)}</div>` : `<p${cur.first ? ' class="first"' : ''}>${inl(t)}</p>`), cur.first = false }
  const close = () => { if (ads) { const h = ads; ads = null; add(`<div class="ads">${h.join('')}</div>`) } }
  for (const l of md.replace(/\r/g, '').split('\n')) {
    if (l.startsWith('::')) { flush(); const [cmd, ...r] = l.slice(2).trim().split(' '), rest = r.join(' ')
      if (cmd === 'page') { close(); cur = { cls: rest, html: [], first: false, title: '' }; pages.push(cur) }
      else if (cmd === 'img') { const [n, cap] = rest.split('|').map((s) => s.trim()); add(`<figure class="pic ${n}"><img src="${pic(n)}" alt="${esc(cap)}" ${n === 'gates' ? 'width="1300" height="867"' : 'width="760" height="757"'} loading="${pages.length < 3 ? 'eager' : 'lazy'}"><figcaption>${inl(cap)}</figcaption></figure>`) }
      else if (cmd === 'info') add(INFO[rest]()), ['map', 'world'].includes(rest) && IMGS.add(rest === 'map' ? 'карта-глубь' : 'карта-мир')
      else if (cmd === 'beasts') add(`<div class="beasts">${BEASTS.map(([n, t, d]) => `<figure><img src="${pic(n)}" alt="" width="752" height="498"><figcaption><b>${t}</b>${d}</figcaption></figure>`).join('')}</div>`)
      else if (cmd === 'ads') ads = []; else if (cmd === 'end') { close(); add(`<div class="end">${magpie}</div>`) }
    } else if (l.startsWith('## ')) { flush(); const t = l.slice(3); cur.title ||= t; add(`<h2>${inl(t)}</h2>`); cur.first = true } else if (!l.trim()) flush(); else buf.push(l) }
  flush(); close()
  const head = `<header class="mast"><div class="mrow"><span>Лист ${meta.n}</span><span>Хауссер, почтовый двор</span><span>1 Фраула 1010 года</span></div><h1>Хауссерская<br>сорока</h1>${magpie}<div class="mrow b"><span>Вести со всей Лоры</span><span>Писано от руки</span><span>Прочёл, отдай соседу</span></div></header>`
  if (pages.length % 2) pages.push({ cls: 'back', html: [`<div class="end">${magpie}</div>`], title: '' })
  return pages.map((p, i) => ({ title: p.title, html: `<div class="in ${p.cls}">${i ? `<div class="run"><span>${i % 2 ? i + 1 : ''}</span><em>Хауссерская сорока</em><span>${i % 2 ? '' : i + 1}</span></div>` : head}<div class="txt">${p.html.join('')}</div></div>` }))
}
const issues = JSON.parse(fs.readFileSync(`${SRC}/листы.json`, 'utf8')), css = fs.readFileSync('scripts/soroka-site/soroka.css', 'utf8'), js = fs.readFileSync('scripts/soroka-site/soroka.js', 'utf8')
const page = (is, base, all) => {
  const P = parse(fs.readFileSync(`${SRC}/${is.file}`, 'utf8'), is), url = SITE + is.n + '/'
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><base href="${base}"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>«Хауссерская сорока», лист ${is.n}</title><meta name="description" content="${is.about}"><meta name="theme-color" content="#17100b"><meta property="og:type" content="article"><meta property="og:title" content="«Хауссерская сорока», лист ${is.n}"><meta property="og:description" content="${is.about}"><meta property="og:image" content="${SITE}img/cover.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="675"><meta property="og:url" content="${url}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="img/icon.svg"><style>${css}</style></head><body>
<div id="desk"><div id="book" aria-live="polite">${P.map((p, i) => `<section class="page" data-i="${i}" data-t="${esc(p.title)}">${p.html}</section>`).join('')}</div></div>
<button class="turn prev" aria-label="Назад"><svg viewBox="0 0 24 24"><path d="M15 4L7 12L15 20"/></svg></button><button class="turn next" aria-label="Дальше"><svg viewBox="0 0 24 24"><path d="M9 4L17 12L9 20"/></svg></button>
<nav id="bar"><button id="snd" aria-pressed="false" aria-label="Музыка"><svg viewBox="0 0 24 24"><path d="M9 18V5L19 3V16"/><circle cx="6.5" cy="18" r="2.6"/><circle cx="16.5" cy="16" r="2.6"/><path class="off" d="M3 3L21 21"/></svg></button><span id="num"></span>${all.length > 1 ? `<select id="arc" aria-label="Другой лист">${all.map((a) => `<option value="${a.n}"${a.n === is.n ? ' selected' : ''}>Лист ${a.n}, ${a.when}</option>`).join('')}</select>` : ''}</nav>
<div id="hello"><div class="card"><div class="wax">${magpie}</div><h1>Хауссерская<br>сорока</h1><p>Лист ${is.n}. ${is.when} года</p><button id="open">Открыть лист</button><small>С музыкой. Выключить можно внизу.</small></div></div>
<script>${js}</script></body></html>`
}
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(path.join(OUT, 'img'), { recursive: true }); fs.mkdirSync(path.join(OUT, 'f'), { recursive: true })
for (const is of issues) { fs.mkdirSync(path.join(OUT, String(is.n)), { recursive: true }); fs.writeFileSync(path.join(OUT, String(is.n), 'index.html'), page(is, '../', issues)) }
fs.writeFileSync(path.join(OUT, 'index.html'), page(issues.at(-1), './', issues))
for (const n of IMGS) { const f = `${SRC}/рисунки/${n}.webp`; if (fs.existsSync(f)) fs.copyFileSync(f, path.join(OUT, 'img', n + '.webp')); else console.log('нет рисунка', n) }
if (fs.existsSync(`${SRC}/рисунки/cover.jpg`)) fs.copyFileSync(`${SRC}/рисунки/cover.jpg`, path.join(OUT, 'img/cover.jpg'))
fs.copyFileSync(`${SRC}/рисунки/мелодия.mp3`, path.join(OUT, 'img/melody.mp3'))
fs.writeFileSync(path.join(OUT, 'img/icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#efe2c6"/><g transform="translate(3 16) scale(.265)" color="#261b14">${magpie.replace('<svg', '<svg width="220" height="120"')}</g></svg>`)
for (const [f, w] of [['old-standard-tt', '400-normal'], ['old-standard-tt', '400-italic'], ['old-standard-tt', '700-normal'], ['ruslan-display', '400-normal']]) for (const s of ['latin', 'cyrillic']) fs.copyFileSync(`node_modules/@fontsource/${f}/files/${f}-${s}-${w}.woff2`, path.join(OUT, 'f', `${f}-${s}-${w}.woff2`))
console.log('сорока готова:', OUT, issues.length, 'лист')
