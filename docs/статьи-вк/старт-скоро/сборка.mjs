// Картинка к посту «Старт уже скоро»: карта мира золотом на бордовом и путь до запуска.
import { render, fileUrl } from '../../../scripts/vk-render.mjs'
import sharp from 'sharp'
import path from 'node:path'
import os from 'node:os'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const DIR = path.dirname(fileURLToPath(import.meta.url)), M = path.resolve(DIR, '../../../resources/default-world')
const W = 1600, H = 1930, BG = '#39161c', GOLD = '#dcc48a', LINE = '#b8964f', INK = '#f8f1e4', SOFT = '#d8c6b4'
// карта: суша по странам, границы золотом
const world = JSON.parse(readFileSync(M + '/world.json', 'utf8'))
const { data, info } = await sharp(M + '/maps/provinces.png').raw().toBuffer({ resolveWithObject: true })
const st = new Map(), ids = [...new Set(world.provinces.map((p) => p.state))]
world.provinces.forEach((p) => st.set(p.id, ids.indexOf(p.state)))
const w = info.width, h = info.height, S = new Int16Array(w * h).fill(-1)
for (let i = 0; i < w * h; i++) if (data[i * 4 + 3]) S[i] = st.get(data[i * 4] * 256 + data[i * 4 + 1]) ?? 999
const out = Buffer.alloc(w * h * 4)
for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
  const i = y * w + x, a = S[i]; let coast = false, edge = false
  for (const d of [2, -2, 2 * w, -2 * w]) { const b = S[i + d]; if (b !== a) { if (a < 0 || b < 0) coast = true; else edge = true } }
  if (a < 0 && !coast) continue
  const k = a < 0 ? 0 : ((a * 37) % 11) / 11
  const c = coast ? [232, 208, 146, 255] : edge ? [190, 156, 84, 235] : [104 + k * 62, 48 + k * 44, 44 + k * 22, 255]
  c.forEach((v, j) => (out[i * 4 + j] = v))
}
const map = path.join(os.tmpdir(), 'gl-start-map.png')
await sharp(out, { raw: { width: w, height: h, channels: 4 } }).trim().resize({ width: 1440 }).png().toFile(map)
const mm = await sharp(map).metadata(); console.log('карта', mm.width, mm.height, 'стран', ids.length)
const F = (q, f) => `@font-face{font-family:'LatoWeb';font-weight:${q};src:url('${fileUrl('C:/Windows/Fonts/' + f + '.ttf')}')}`
const t = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.s ?? 28}" fill="${o.c ?? INK}" text-anchor="middle" font-weight="${o.w ?? 400}" ${o.serif ? 'style="font-family:Georgia,serif"' : ''} ${o.ls ? `letter-spacing="${o.ls}"` : ''}>${s}</text>`
const medal = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${LINE}" stroke-width="3"/><path d="M${x} ${y - r * 0.68}L${x + r * 0.52} ${y}L${x} ${y + r * 0.68}L${x - r * 0.52} ${y}z" fill="none" stroke="${LINE}" stroke-width="1.8"/><text x="${x}" y="${y + r * 0.27}" font-size="${r * 0.8}" font-weight="700" fill="${GOLD}" text-anchor="middle" style="font-family:Georgia,serif">G</text>`
const mapY = 385, Y = 1520, X = [250, 617, 983, 1350]
const check = (x) => `<circle cx="${x}" cy="${Y}" r="62" fill="${GOLD}"/><path d="M${x - 26} ${Y + 2}l18 19 34-40" fill="none" stroke="${BG}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`
const quill = (x) => `<circle cx="${x}" cy="${Y}" r="92" fill="url(#glow)"/><circle cx="${x}" cy="${Y}" r="62" fill="${BG}" stroke="${GOLD}" stroke-width="5"/><g transform="translate(${x - 33} ${Y - 34}) scale(2.8)" fill="none" stroke="${GOLD}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 3C13 3 7 8 6 16l-3 5M6 16c7 1 14-3 15-13M8 13l6-4M11 21h10"/></g>`
const crown = (x) => `<circle cx="${x}" cy="${Y}" r="62" fill="${BG}" stroke="${GOLD}" stroke-width="3" stroke-dasharray="9 9"/><path transform="translate(${x - 34} ${Y - 33}) scale(2.8)" d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" fill="none" stroke="${GOLD}" stroke-width="1.7" stroke-linejoin="round"/>`
const cap = (x, a, b, c) => t(x, Y + 118, a, { s: 32, w: 700, serif: 1 }) + t(x, Y + 158, b, { s: 25, c: SOFT }) + (c ? t(x, Y + 190, c, { s: 25, c: SOFT }) : '')
const html = `<!doctype html><meta charset="utf-8"><style>${F(400, 'LatoWeb-Regular')}${F(700, 'LatoWeb-Bold')}*{margin:0;padding:0}body{width:${W}px;height:${H}px;background:${BG};overflow:hidden}svg{display:block;font-family:LatoWeb,sans-serif}</style><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><radialGradient id="glow"><stop offset=".5" stop-color="${GOLD}" stop-opacity=".45"/><stop offset="1" stop-color="${GOLD}" stop-opacity="0"/></radialGradient><radialGradient id="bg" cy=".45"><stop offset="0" stop-color="#54222a"/><stop offset="1" stop-color="${BG}"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/><rect x="22" y="22" width="${W - 44}" height="${H - 44}" fill="none" stroke="${GOLD}" stroke-width="2.6"/><rect x="38" y="38" width="${W - 76}" height="${H - 76}" fill="none" stroke="${LINE}" stroke-opacity=".55" stroke-width="1.4"/>
${medal(800, 118, 50)}${t(800, 222, 'GLEUDEROFF', { s: 40, w: 700, c: GOLD, ls: 10 })}${t(800, 335, 'СТАРТ УЖЕ СКОРО', { s: 104, w: 700, serif: 1, ls: 3 })}
<image href="${fileUrl(map)}" x="80" y="${mapY}" width="1440" height="${mm.height}"/>
<path d="M${X[0]} ${Y}H${X[2]}" stroke="${GOLD}" stroke-width="5"/><path d="M${X[2]} ${Y}H${X[3]}" stroke="${GOLD}" stroke-width="4" stroke-dasharray="4 14" stroke-linecap="round"/>
${check(X[0])}${check(X[1])}${quill(X[2])}${crown(X[3])}
${cap(X[0], 'Мир готов', 'карта, города,', 'летопись')}${cap(X[1], '94 страны', 'у каждой своя', 'власть и история')}${cap(X[2], 'Ваши анкеты', 'мы сейчас здесь')}${cap(X[3], 'Старт', 'сразу после', 'первых анкет')}
<path d="M520 1766H1080" stroke="${LINE}"/>${t(800, 1828, 'Выбирайте страну и пишите анкету правителя', { s: 34, c: GOLD })}</svg>`
await render(html, W, H, path.join(DIR, 'старт-скоро.png'))
