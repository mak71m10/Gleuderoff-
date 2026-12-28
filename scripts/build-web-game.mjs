// Версия игрока для браузера (айфон, чужой компьютер): out-site/igra/, вход по коду страны, как в приложении.
//   node scripts/build-web-game.mjs <коды.json>     после scripts/build-world-site.mjs, до publish
// Карты и книги берутся у самого сайта. Закрытые части стран лежат шифром GCB1, как в приложении.
import { execSync } from 'node:child_process'
import { cpSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { playerWorld } from './player/full.mjs'

const codes = process.argv[2], OUT = 'out-site/igra', FROM = 'out-player/default-world', MASTER = join(tmpdir(), 'gleuderoff-player-master.json')
if (!codes) throw Error('Нужен файл кодов стран')
if (!existsSync('out-site/index.html') || !existsSync(FROM)) throw Error('Сначала сборка игрока и сайта')
execSync(`npx vite build --config vite.web.config.ts --outDir ../../${OUT} --emptyOutDir`, { stdio: 'inherit', env: { ...process.env, VITE_PLAYER: '1', VITE_WEB_GAME: '1', VITE_NO_PUBLIC: '1' } })
mkdirSync(`${OUT}/default-world`, { recursive: true })
mkdirSync(`${OUT}/default-world/portraits`)
for (const f of readdirSync(`${FROM}/portraits`)) if (/\.(webp|png|jpe?g|svg)$/.test(f)) linkSync(`${FROM}/portraits/${f}`, `${OUT}/default-world/portraits/${f}`) // ссылка вместо копии: быстро и без лишнего места
if (existsSync(`${FROM}/assets`)) cpSync(`${FROM}/assets`, `${OUT}/default-world/assets`, { recursive: true }) // флаги стран
cpSync(`${FROM}/aliases.json`, `${OUT}/default-world/aliases.json`)
await playerWorld(MASTER, `${OUT}/default-world`, codes)
for (const f of readdirSync(`${OUT}/assets`)) if (f.endsWith('.woff') || /-(greek|greek-ext|vietnamese|devanagari|math)-\d+-/.test(f)) rmSync(`${OUT}/assets/${f}`)
writeFileSync(`${OUT}/index.html`, readFileSync(`${OUT}/index.html`, 'utf8').replace(/<title>.*?<\/title>/, '<title>Gleuderoff: игра</title>\n    <meta name="robots" content="noindex" />\n    <meta name="apple-mobile-web-app-capable" content="yes" />\n    <meta name="apple-mobile-web-app-title" content="Gleuderoff" />'))
// проверка: ни кодов, ни тайн открытым текстом
const files = (d) => readdirSync(d, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name))
const open = files(OUT).filter((f) => /\.(js|css|json|html)$/.test(f)).map((f) => readFileSync(f, 'utf8'))
const secret = JSON.parse(readFileSync(MASTER, 'utf8'))
if (Object.values(JSON.parse(readFileSync(codes, 'utf8'))).some((c) => open.some((t) => t.includes(c)))) throw Error('Код страны открытым текстом')
if (open.some((t) => /"secret":"[^"]/.test(t))) throw Error('Поле тайны в открытом файле')
const world = readFileSync(`${OUT}/default-world/world.json`, 'utf8')
const leaks = [...secret.entries, ...secret.states].filter((e) => { const t = JSON.stringify(String(e.base.secret ?? '')).slice(1, 61); return t.length > 40 && world.includes(t) })
if (leaks.length) throw Error('Тайны в открытом мире: ' + leaks.map((e) => e.base.name))
const size = (d) => Math.round(files(d).reduce((s, f) => s + statSync(f).size, 0) / 1048576)
console.log(`игра в браузере: ${size(OUT)} МБ, сайт вместе с ней ${size('out-site')} МБ (предел GitHub Pages 1024)`)
if (size('out-site') > 1000) throw Error('Сайт больше предела GitHub Pages')
