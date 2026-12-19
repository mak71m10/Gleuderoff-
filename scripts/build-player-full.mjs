// Полное приложение игрока: интерфейс редактора (карта, 3D-города, карточки) в режиме просмотра.
// Общий мир виден всем, своя страна — по коду мастера. Править мир нельзя.
// node scripts/build-player-full.mjs <коды.json> [--fast]  → out-player/ (дальше: упаковка для ПК и Android)
// --fast: только код и мир, картинки — от прошлой полной сборки
import { execSync } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { playerWorld } from './player/full.mjs'

const codes = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? process.env.PLAYER_CODES
if (!codes) throw Error('Нужен файл кодов стран (вне репозитория): node scripts/build-player-full.mjs <коды.json>')
const fast = process.argv.includes('--fast')
const OUT = 'out-player'
// мир мастера после сжатия картинок — вне папки выпуска, чтобы игрок его не получил
const MASTER = join(tmpdir(), 'gleuderoff-player-master.json')
const run = (cmd, env = {}) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } })
if (fast) {
  if (!existsSync(MASTER) || !existsSync(OUT)) throw Error('Для --fast нужна прошлая полная сборка')
  const tmp = mkdtempSync(join(tmpdir(), 'gp-'))
  run(`npx vite build --config vite.web.config.ts --outDir "${tmp}" --emptyOutDir`, { VITE_PLAYER: '1' })
  rmSync(`${OUT}/assets`, { recursive: true, force: true })
  cpSync(`${tmp}/assets`, `${OUT}/assets`, { recursive: true })
  copyFileSync(`${tmp}/index.html`, `${OUT}/index.html`)
  for (const f of readdirSync(`${OUT}/assets`)) if (f.endsWith('.woff') || /-(greek|greek-ext|vietnamese|devanagari|math)-\d+-/.test(f)) rmSync(`${OUT}/assets/${f}`)
  rmSync(tmp, { recursive: true, force: true })
} else {
  run(`npx vite build --config vite.web.config.ts --outDir ../../${OUT} --emptyOutDir`, { VITE_PLAYER: '1' })
  run('node scripts/prune-web.mjs', { WEB_OUT: OUT })
  copyFileSync(`${OUT}/default-world/world.json`, MASTER)
}
await playerWorld(MASTER, `${OUT}/default-world`, codes)
console.log('готово:', OUT)
