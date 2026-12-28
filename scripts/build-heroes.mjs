// Личные страницы героев без страны: раздел «Мой герой» на сайте мира, вход по ссылке …/#g=КОД.
// Данные героя лежат в закрытой базе (люди/*.json), в сборку идут только зашифрованными.
//   node scripts/build-heroes.mjs [папка базы] [файл кодов]
import { createCipheriv, pbkdf2Sync, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { baseHeroes } from './lib/heroes.mjs'
import { calc } from './player/full.mjs'
import { noSecrets } from './player/parts.mjs'
const OUT = 'out-site/geroy/d', w = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
let books
const c = await calc(), domain = (id) => noSecrets(c.domainPack(w, id, (books ??= c.econPack(w).reports)))
const list = await baseHeroes(w, process.argv[2], process.argv[3], domain)
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true })
for (const { code, hero } of list) {
  const text = JSON.stringify(hero), k = pbkdf2Sync(code, 'gleuderoff-geroy', 600000, 48, 'sha256'), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k.subarray(0, 32), iv)
  writeFileSync(join(OUT, k.subarray(32).toString('hex') + '.bin'), Buffer.concat([iv, c.update(gzipSync(text)), c.final(), c.getAuthTag()]))
  console.log(hero.имя, Math.round(text.length / 1024) + ' КБ', 'людей с портретом', hero.люди.filter((l) => l[3]).length)
}
