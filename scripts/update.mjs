// Единый файл обновления для мастера и игроков: node scripts/update.mjs <коды.json> [--world <путь>] [--title "…"] [--note "…"] [--since <коммит или метка>] [--out <файл>]
// Без --world берётся мир проекта; --world — мир мастера (тогда его мир главный). Коды лежат вне репозитория; кода мастера в файле нет — допишется.
// --since: с какого выпуска приложений считать картинки новыми (по умолчанию последняя метка выпуска).
import { build } from 'esbuild'
import { execSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { articleFaces, calc } from './player/full.mjs'
import { noSecrets } from './player/parts.mjs'
const args = process.argv.slice(2), flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined }
const codesPath = args[0]?.startsWith('--') ? undefined : args[0]
if (!codesPath) throw Error('Нужен файл кодов стран: node scripts/update.mjs <коды.json>')
const DEF = 'resources/default-world', src = flag('--world') ?? DEF + '/world.json', dir = dirname(src), own = src !== DEF + '/world.json'
const codes = JSON.parse(readFileSync(codesPath, 'utf8'))
if (!codes['мастер']) { codes['мастер'] = randomBytes(16).toString('base64url'); writeFileSync(codesPath, JSON.stringify(codes, null, 2)); console.log('код мастера дописан в файл кодов, строка «мастер»') }
const since = flag('--since') ?? execSync('git describe --tags --abbrev=0', { encoding: 'utf8' }).trim()
const git = (c) => execSync('git -c core.quotepath=off ' + c, { encoding: 'utf8', maxBuffer: 1 << 27 }).split('\n').filter(Boolean).map((x) => x.slice(DEF.length + 1))
const fresh = new Set([...git(`diff --name-only --diff-filter=AM ${since} -- ${DEF}`), ...git(`ls-files -o --exclude-standard -- ${DEF}`)])
const file = 'node_modules/.cache/update-build.mjs'; mkdirSync('node_modules/.cache', { recursive: true })
await build({ entryPoints: ['src/main/updateBuild.ts'], bundle: true, platform: 'node', format: 'esm', outfile: file, logLevel: 'warning' })
const { buildUpdate } = await import(pathToFileURL(file).href)
const read = async (p) => {
  const f = [join(dir, p), join(DEF, p)].find(existsSync); if (!f) return null
  const b = readFileSync(f)
  return new Uint8Array(/^(portraits|assets)\/.*\.(webp|png|jpe?g)$/i.test(p) && b.length > 120000 ? await sharp(b).resize({ width: 720, withoutEnlargement: true }).toFormat(/png$/i.test(p) ? 'png' : /webp$/i.test(p) ? 'webp' : 'jpeg', { quality: 82 }).toBuffer() : b)
}
const world = JSON.parse(readFileSync(src, 'utf8')), A = 'src/renderer/src/articles/'
const tiles = [...fresh].filter((p) => /^maps\/tiles\/\d+\/\d+_\d+\.webp$/.test(p))
const base = JSON.parse(readFileSync(join(DEF, 'world.json'), 'utf8')), c = await calc()
let books
const heroes = await (await import('./lib/heroes.mjs')).baseHeroes(base, undefined, undefined, (id) => noSecrets(c.domainPack(base, id, (books ??= c.econPack(base).reports))))
const { bytes, info } = await buildUpdate({
  world, codes, heroes, title: flag('--title') ?? 'Обновление мира', note: flag('--note') ?? '', made: own ? 'app' : 'project', faces: articleFaces(), override: existsSync('docs/игрок/разведка.json') ? JSON.parse(readFileSync('docs/игрок/разведка.json', 'utf8')) : undefined,
  articles: Object.fromEntries(readdirSync(A).filter((f) => f.endsWith('.md')).map((f) => [f.slice(0, -3), readFileSync(A + f, 'utf8')])),
  extra: tiles, known: async (p) => existsSync(join(DEF, p)) ? !fresh.has(p) : false, read
})
const out = flag('--out') ?? `release/Gleuderoff-обновление-${new Date().toISOString().slice(0, 10)}.glu`
mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, bytes)
const mb = (n) => (n / 1048576).toFixed(1)
console.log(`${out}: ${mb(info.size)} МБ, стран ${info.countries}, новых картинок с ${since}: ${info.images}; ${Object.entries(info.parts).map(([k, v]) => `${k} ${mb(v)}`).join(', ')} МБ${info.missing.length ? `; нет файлов: ${info.missing.length} (${info.missing.slice(0, 3)})` : ''}`)
if (tiles.length) console.log(`Перерисованных плиток большой карты: ${tiles.length}, они в файле. Их увидят приложения с 0.54.`)
