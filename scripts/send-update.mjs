// Одной командой: свежий мир уходит во все приложения по сети, новому игроку готово сообщение с кодом.
//   node scripts/send-update.mjs ["<имя героя, его файл или страна>"] [--title "…"] [--note "…"] [--dry] [--repo <папка>] [--to <куда положить сообщение>]
// Герой берётся из закрытой базы (люди/*.json), код придумывается сам. Менялся код программы (src) — программа уходит вместе с миром.
// --dry: собрать и проверить, ничего не отправляя.
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
const args = process.argv.slice(2), flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined }
const who = args[0]?.startsWith('--') ? undefined : args[0], dry = args.includes('--dry'), repo = flag('--repo')
const DATA = 'E:/AI-data/', CODES = DATA + 'gleuderoff-player-codes.json', GLU = `release/Gleuderoff-обновление-${new Date().toISOString().slice(0, 10)}.glu`
const node = (...a) => execFileSync(process.execPath, ['--max-old-space-size=8192', ...a], { stdio: 'inherit' })
const file = 'node_modules/.cache/send-update.mjs'; mkdirSync('node_modules/.cache', { recursive: true })
await build({ stdin: { contents: 'export * from "./src/renderer/src/update/file"; export { importCode, locate } from "./src/renderer/src/player/unlock"; export { HERO } from "./src/renderer/src/heroes"; export { UPDATE_KEY } from "./src/renderer/src/update/key"', resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'esm', outfile: file, logLevel: 'warning' })
const U = await import(pathToFileURL(file).href)

node('scripts/update.mjs', CODES, '--title', flag('--title') ?? 'Обновление мира', '--note', flag('--note') ?? '', '--out', GLU)
const u = await U.openUpdate(new Blob([readFileSync(GLU)]))
let card
if (who) {
  const plain = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/[\s-]+/g, ' ').trim(), heroes = JSON.parse(readFileSync(DATA + 'gleuderoff-heroes.json', 'utf8')), w = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
  const h = heroes.filter((x) => plain(x.id).includes(plain(who)) || plain(x.hero.имя).includes(plain(who))), s = w.states.filter((x) => plain(x.base.name) === plain(who))
  if (h.length + s.length !== 1) throw Error(`«${who}»: нашлось ${h.length + s.length}, нужен ровно один герой или страна`)
  const block = h[0] ? U.HERO + h[0].id : s[0].id, code = h[0]?.code ?? JSON.parse(readFileSync(CODES, 'utf8'))[block], name = h[0]?.hero.имя ?? s[0].base.name
  // тот же путь, что у приложения: код → указатель → закрытый блок
  const key = await U.importCode(code), at = await U.locate(JSON.parse(new TextDecoder().decode(await u.part('dir'))), key)
  if (at !== block) throw Error('Код не открывает ' + name)
  await U.unseal(block, await u.part('c/' + block), key)
  card = join(flag('--to') ?? DATA, `Код ${name}.txt`)
  writeFileSync(card, `${name}\n\nТвой личный код:\n${code}\n\nОткрой приложение Gleuderoff при включённом интернете, нажми «Ввести код» и вставь его. ${h[0] ? 'Откроется твой герой.' : 'Откроется твоя страна.'} Код никому не показывай.\n`)
  console.log('код проверен, сообщение игроку:', card)
}
if (dry) { console.log('ничего не отправлено'); process.exit() }

const RAW = 'https://raw.githubusercontent.com/mak71m10/Gleuderoff-/obnovleniya/latest.json'
const read = async () => { try { const r = await fetch(RAW + '?t=' + Date.now(), { cache: 'no-store' }); return r.ok ? JSON.parse(JSON.parse(await r.text()).body) : null } catch { return null } }
const was = repo ? null : await read(), src = Number(execFileSync('git', ['log', '-1', '--format=%ct', '--', 'src', 'package.json'], { encoding: 'utf8' })) * 1000
const app = !!was?.player && src > was.player.build
node('scripts/push-update.mjs', '--world', GLU, ...(app ? ['--app', '--note', flag('--note') ?? ''] : []), ...(repo ? ['--repo', repo] : []))
if (app) console.log('вместе с миром ушла новая программа')
if (!repo) {
  let ok = false
  for (let i = 0; i < 40 && !(ok = (await read())?.world?.built === u.meta.built); i++) await new Promise((r) => setTimeout(r, 10000))
  console.log(ok ? 'в сети уже свежий мир: код можно отдавать' : 'GitHub ещё показывает прежний мир, обычно это до пяти минут. Код отдавай чуть позже.')
}
