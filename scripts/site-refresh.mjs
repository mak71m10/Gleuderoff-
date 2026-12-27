// Свежие записи и портреты проекта → в копию мира, из которой собирается сайт (без часовой полной сборки).
//   node scripts/site-refresh.mjs   затем   node scripts/build-world-site.mjs   и   … publish
// Берёт только новые и изменённые записи: казна, разведка и ходы в копии остаются прежними.
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
const M = join(tmpdir(), 'gleuderoff-player-master.json'), P = 'resources/default-world/portraits/', O = 'out-player/default-world/portraits/'
const own = JSON.parse(fs.readFileSync('resources/default-world/world.json', 'utf8')), copy = JSON.parse(fs.readFileSync(M, 'utf8'))
const at = new Map(copy.entries.map((e, i) => [e.id, i])), plain = (e) => JSON.stringify(e).replace(/portraits\/[^"]*/g, '')
let added = 0, changed = 0, pics = 0
for (const e of own.entries) {
  const i = at.get(e.id)
  if (i === undefined) { copy.entries.push(e); added++ }
  else if (plain(copy.entries[i]) !== plain(e)) { const img = copy.entries[i].base.image; copy.entries[i] = e; if (img?.includes('#')) e.base.image = img; changed++ }
  else if (e.base.image && !copy.entries[i].base.image) { copy.entries[i].base.image = e.base.image; changed++ }
}
// портреты: чего нет в сборке или что в проекте новее
for (const e of copy.entries) {
  const f = /^portraits\/([^#]+\.webp)$/.exec(e.base.image ?? '')?.[1]
  if (!f || !fs.existsSync(P + f)) continue
  const small = async () => (await sharp(P + f).metadata()).width >= 512 && (await sharp(fs.readFileSync(O + f)).metadata()).width < 512 // сборка приложения ужимает, сайту нужен полный размер
  if (fs.existsSync(O + f) && fs.statSync(O + f).mtimeMs >= fs.statSync(P + f).mtimeMs && !(await small())) continue
  // новые портреты 512×640 идут на сайт в полном размере, старые мелкие — как раньше
  const src = fs.readFileSync(P + f), big = (await sharp(src).metadata()).width >= 512
  fs.writeFileSync(O + f, await sharp(src).resize(big ? 512 : 320, big ? 640 : 400, { fit: 'cover', position: 'top' }).webp({ quality: big ? 84 : 80 }).toBuffer()); pics++
}
fs.writeFileSync(M, JSON.stringify(copy))
console.log(`записей новых ${added}, изменённых ${changed}, портретов обновлено ${pics}`)
