// Отправить обновление во все приложения по сети (ветка obnovleniya на GitHub, бесплатно).
//   node scripts/push-update.mjs --world <файл.glu>     мир (файл собирает scripts/update.mjs)
//   node scripts/push-update.mjs --app [--note "…"]     программа игрока и мастера: собирается из последнего коммита
//   --repo <адрес или папка>  другое место раздачи (проверка). Запасную копию на сайт кладёт scripts/publish-site.mjs
// Ключ подписи: E:/AI-data/gleuderoff-update-key.pem (или GLEUD_UPDATE_KEY). Без него приложения ничего не примут.
// Если менялись окно Electron, Android или main/preload, подними SHELL в src/renderer/src/update/shell.ts: тогда попросим установщик.
import { build } from 'esbuild'
import { execSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
const args = process.argv.slice(2), flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined }
const file = 'node_modules/.cache/update-push.mjs'; mkdirSync('node_modules/.cache', { recursive: true })
await build({ entryPoints: ['src/main/updatePush.ts'], bundle: true, platform: 'node', format: 'esm', outfile: file, logLevel: 'warning' })
const { pushUpdate, appRelease, makeKey } = await import(pathToFileURL(file).href)
const key = process.env.GLEUD_UPDATE_KEY ?? 'E:/AI-data/gleuderoff-update-key.pem'
if (args.includes('--key')) { console.log(await makeKey(key)); process.exit() }
const expect = /'([\w+/=]{80,})'/.exec(readFileSync('src/renderer/src/update/key.ts', 'utf8'))[1]
const shell = Number(/SHELL = (\d+)/.exec(readFileSync('src/renderer/src/update/shell.ts', 'utf8'))[1])
const o = { key, expect, repo: flag('--repo') }, tmp = []
if (flag('--world')) o.world = new Uint8Array(readFileSync(flag('--world')))
if (args.includes('--app')) {
  if (!process.env.GLEUD_BUILD && execSync('git status --porcelain -- src', { encoding: 'utf8' }).trim()) throw Error('В src есть незакоммиченное: сначала коммит, иначе метка сборки обманет приложения')
  for (const [who, env] of [['player', { VITE_PLAYER: '1' }], ['master', {}]]) {
    const dir = mkdtempSync(join(tmpdir(), 'gl-app-')); tmp.push(dir)
    execSync(`npx vite build --config vite.web.config.ts --outDir "${dir}" --emptyOutDir --logLevel warn`, { stdio: 'inherit', env: { ...process.env, VITE_NO_PUBLIC: '1', ...env } })
    for (const f of readdirSync(join(dir, 'assets'))) if (f.endsWith('.woff') || /-(greek|greek-ext|vietnamese|devanagari|math)-\d+-/.test(f)) rmSync(join(dir, 'assets', f))
    o[who] = await appRelease(dir, shell, flag('--note') ?? '')
  }
}
if (!o.world && !o.player) throw Error('Что отправить? --world <файл.glu> или --app')
const r = await pushUpdate(o)
for (const d of tmp) rmSync(d, { recursive: true, force: true })
console.log(`отправлено: новых файлов ${r.files}, ${(r.size / 1048576).toFixed(1)} МБ`)
