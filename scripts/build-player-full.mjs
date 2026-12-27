// Полное приложение игрока: интерфейс редактора (карта, 3D-города, карточки) в режиме просмотра.
// Общий мир виден всем, своя страна — по коду мастера. Править мир нельзя.
// node scripts/build-player-full.mjs <коды.json> [--fast] [--world <путь> | --project]  → out-player/ (дальше: упаковка для ПК и Android)
// Мир — мастера (Документы\Gleuderoff\worlds\gleuderoff\world.json): там приказы ВПИ, казна по ходам, разведка.
// Он должен быть не старее мира проекта (приложение мастера обновляет его при открытии). --project — мир проекта, --world — любой файл.
// --fast: только код, картинки и мир — от прошлой полной сборки того же мира
import { execSync } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { playerWorld } from './player/full.mjs'

const args = process.argv.slice(2)
const flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined }
const codes = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--world') ?? process.env.PLAYER_CODES
if (!codes) throw Error('Нужен файл кодов стран (вне репозитория): node scripts/build-player-full.mjs <коды.json>')
const fast = process.argv.includes('--fast')
const OUT = 'out-player'
// мир мастера после сжатия картинок — вне папки выпуска, чтобы игрок его не получил
const MASTER = join(tmpdir(), 'gleuderoff-player-master.json')
const run = (cmd, env = {}) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } })

// чей мир: мастера (по умолчанию), --world <путь> или --project
const PROJECT = 'resources/default-world/world.json'
function masterWorld() {
  let docs = join(process.env.USERPROFILE ?? '', 'Documents')
  try { docs = execSync('powershell -NoProfile -Command "[Environment]::GetFolderPath(\'MyDocuments\')"', { encoding: 'utf8' }).trim() || docs } catch { /* стандартная папка */ }
  return join(docs, 'Gleuderoff', 'worlds', 'gleuderoff', 'world.json')
}
const SRC = args.includes('--project') ? PROJECT : flag('--world') ?? masterWorld()
if (!existsSync(SRC)) throw Error(`Нет мира мастера: ${SRC}. Откройте приложение мастера или соберите из мира проекта: --project`)
if (SRC !== PROJECT) {
  const version = (f) => JSON.parse(readFileSync(f, 'utf8')).version ?? 0
  const have = version(SRC), need = version(PROJECT)
  if (have < need) throw Error(`Мир мастера версии ${have}, а мир проекта — ${need}: в нём нет новых стран, городов и правок. Откройте приложение мастера (оно обновит мир), сохраните и соберите снова. Или --project — мир проекта без ходов ВПИ.`)
}
const SRC_MARK = MASTER + '.src'
const srcStamp = `${SRC}|${statSync(SRC).mtimeMs}`
console.log('мир для игроков:', SRC)
if (fast) {
  if (!existsSync(MASTER) || !existsSync(OUT)) throw Error('Для --fast нужна прошлая полная сборка')
  if (!existsSync(SRC_MARK) || readFileSync(SRC_MARK, 'utf8') !== srcStamp) throw Error('Мир изменился с прошлой полной сборки (или собран из другого файла) — нужна полная сборка без --fast')
  const tmp = mkdtempSync(join(tmpdir(), 'gp-'))
  run(`npx vite build --config vite.web.config.ts --outDir "${tmp}" --emptyOutDir`, { VITE_PLAYER: '1' })
  rmSync(`${OUT}/assets`, { recursive: true, force: true })
  cpSync(`${tmp}/assets`, `${OUT}/assets`, { recursive: true })
  for (const f of ['index.html', 'build.json']) copyFileSync(`${tmp}/${f}`, `${OUT}/${f}`)
  for (const f of readdirSync(`${OUT}/assets`)) if (f.endsWith('.woff') || /-(greek|greek-ext|vietnamese|devanagari|math)-\d+-/.test(f)) rmSync(`${OUT}/assets/${f}`)
  rmSync(tmp, { recursive: true, force: true })
} else {
  run(`npx vite build --config vite.web.config.ts --outDir ../../${OUT} --emptyOutDir`, { VITE_PLAYER: '1' })
  if (SRC !== PROJECT) {
    copyFileSync(SRC, `${OUT}/default-world/world.json`) // мир — мастера, картинки — из проекта
    // портреты и книги, которые мастер добавил сам, — докладываем (свои файлы проекта не трогаем)
    for (const d of ['portraits', 'books', 'assets']) if (existsSync(join(dirname(SRC), d))) cpSync(join(dirname(SRC), d), `${OUT}/default-world/${d}`, { recursive: true, force: false })
  }
  run('node scripts/prune-web.mjs', { WEB_OUT: OUT, WEB_FACES: 'files' })
  copyFileSync(`${OUT}/default-world/world.json`, MASTER)
  writeFileSync(SRC_MARK, srcStamp)
}
await playerWorld(MASTER, `${OUT}/default-world`, codes)
console.log('готово:', OUT)
