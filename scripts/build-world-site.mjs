// Открытый сайт мира: приложение игрока для просмотра, без входа по коду и без закрытых данных стран.
//   node scripts/build-world-site.mjs            → out-site/ (нужна прошлая полная сборка out-player)
//   node scripts/build-world-site.mjs publish    → выложить out-site на GitHub Pages (ветка gh-pages, одним коммитом без истории)
import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { playerWorld } from './player/full.mjs'

const OUT = 'out-site', FROM = 'out-player/default-world', MASTER = join(tmpdir(), 'gleuderoff-player-master.json')
const files = (d) => readdirSync(d, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name))

if (process.argv[2] !== 'publish') {
  if (!existsSync(FROM) || !existsSync(MASTER)) throw Error('Сначала полная сборка игрока: scripts/build-player-full.mjs')
  // части прошлых сборок живут на сайте ещё трое суток: у кого страница открыта, тот не получит пустой экран
  const KEEP = join(tmpdir(), 'gleuderoff-site-assets'); mkdirSync(KEEP, { recursive: true })
  if (existsSync(`${OUT}/assets`)) for (const f of readdirSync(`${OUT}/assets`)) if (/\.(js|css)$/.test(f) && !existsSync(join(KEEP, f))) cpSync(`${OUT}/assets/${f}`, join(KEEP, f))
  execSync(`npx vite build --config vite.web.config.ts --outDir ../../${OUT} --emptyOutDir`, { stdio: 'inherit', env: { ...process.env, VITE_PLAYER: '1', VITE_SITE: '1', VITE_NO_PUBLIC: '1' } })
  cpSync(FROM, `${OUT}/default-world`, { recursive: true, filter: (p) => !/[\\/](private|articles|directory\.json|aliases\.json|world\.json)$/.test(p) })
  const w = await playerWorld(MASTER, `${OUT}/default-world`, null)
  // портреты тех, о ком на сайте не говорят, не выкладываем
  const text = JSON.stringify(w)
  let gone = 0
  for (const f of readdirSync(`${OUT}/default-world/portraits`)) if (f.endsWith('.webp') && !text.includes('portraits/' + f)) { rmSync(`${OUT}/default-world/portraits/${f}`); gone++ }
  cpSync("resources/default-world/portraits/ИСТОЧНИКИ.txt", `${OUT}/default-world/portraits/sources.txt`) // авторы и лицензии чужих артов
  for (const f of readdirSync(`${OUT}/assets`)) if (f.endsWith('.woff') || /-(greek|greek-ext|vietnamese|devanagari|math)-\d+-/.test(f)) rmSync(`${OUT}/assets/${f}`)
  for (const f of readdirSync(KEEP)) { const p = join(KEEP, f); if (Date.now() - statSync(p).mtimeMs > 3 * 864e5) rmSync(p); else if (!existsSync(`${OUT}/assets/${f}`)) cpSync(p, `${OUT}/assets/${f}`) }
  const html = readFileSync(`${OUT}/index.html`, 'utf8').replace(/<title>.*?<\/title>/, '<title>Gleuderoff — карта и страны мира</title>\n    <meta name="description" content="Мир Gleuderoff: карта, государства, города и летопись.">')
  writeFileSync(`${OUT}/index.html`, html); writeFileSync(`${OUT}/404.html`, html); writeFileSync(`${OUT}/.nojekyll`, '')
  cpSync('site-pages', OUT, { recursive: true }) // отдельные страницы: start/ — горящая карта к старту игры
  // последняя проверка перед выкладкой
  const all = files(OUT), bad = all.filter((f) => /private|directory\.json|codes/i.test(f)), secret = JSON.parse(readFileSync(MASTER, 'utf8'))
  if (bad.length) throw Error('Лишние файлы: ' + bad.slice(0, 5))
  const leaks = [...secret.entries, ...secret.states].filter((e) => { const t = JSON.stringify(String(e.base.secret ?? '')).slice(1, 61); return t.length > 40 && text.includes(t) })
  if (leaks.length) throw Error('Тайны на сайте: ' + leaks.map((e) => e.base.name))
  for (const k of ['treasury":"', '"econ":{', '"military":{', '"known":{']) if (new RegExp(k.endsWith('"') ? k + '[^"]' : k).test(text)) throw Error('Закрытые поля на сайте: ' + k)
  const big = all.filter((f) => statSync(f).size > 95e6); if (big.length) throw Error('Слишком большие файлы: ' + big)
  console.log(`сайт: ${all.length} файлов, ${Math.round(all.reduce((s, f) => s + statSync(f).size, 0) / 1048576)} МБ, убрано чужих портретов ${gone}`)
} else {
  const url = execSync('git remote get-url origin', { encoding: 'utf8' }).trim(), git = mkdtempSync(join(tmpdir(), 'gl-pages-'))
  const run = (c) => execSync(c, { stdio: 'inherit', env: { ...process.env, GIT_DIR: git, GIT_WORK_TREE: resolve(OUT) } })
  run('git init -q'); run('git config core.autocrlf false'); run('git config core.looseCompression 0'); run('git config pack.compression 1'); run('git config http.postBuffer 1048576000'); run('git checkout -q --orphan gh-pages'); run('git add -A .')
  run('git -c user.name=Gleuderoff -c user.email=gleuderoff@users.noreply.github.com commit -q -m "Сайт мира"'); run(`git push -f "${url}" gh-pages`)
  rmSync(git, { recursive: true, force: true })
}
