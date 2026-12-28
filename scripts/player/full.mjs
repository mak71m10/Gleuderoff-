// Мир для полного приложения игрока (интерфейс редактора, только просмотр).
// node scripts/player/full.mjs <world.json> <папка default-world сборки> <коды.json>
// В world.json — общий мир: всё, что видно любому игроку (карта, города и их 3D, правители, лор).
// В private/<id>.bin — закрытая часть страны (GCB1, ключ — код страны): казна, армия, законы, тайны и разведка о других странах.
// Парламенты, механики власти и силы (без долей) открыты всем; доли сил, казну и войско чужих видно только через разведку.
import { createHmac, pbkdf2Sync, randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { encrypt, codesFrom } from './export.mjs'
import { playerParts } from './parts.mjs'
import { baseHeroes } from '../lib/heroes.mjs'

// разведка и поля механик власти — из кода редактора (TS), собранного esbuild-ом
export async function calc() {
  const file = join(tmpdir(), 'gleuderoff-intel-calc.mjs')
  await build({ entryPoints: [fileURLToPath(new URL('./intel-calc.ts', import.meta.url))], bundle: true, platform: 'node', format: 'esm', outfile: file, logLevel: 'warning' })
  return import(pathToFileURL(file).href + '?' + Date.now())
}
const ARTICLES = new URL('../../src/renderer/src/articles/', import.meta.url)
/** герои статей: их портреты видны всем */
export const articleFaces = () => !existsSync(ARTICLES) ? [] : readdirSync(ARTICLES).filter((f) => f.endsWith('.md')).flatMap((f) => [...readFileSync(new URL(f, ARTICLES), 'utf8').matchAll(/portrait:([\w-]+)/g)].map((m) => m[1]))

export async function playerWorld(path, out, codesPath, base) {
  const w = JSON.parse(await readFile(path, 'utf8'))
  const site = codesPath === null // открытый сайт: кодов и закрытых блоков нет
  const codes = site ? {} : await codesFrom(codesPath)
  const overPath = new URL('../../docs/игрок/разведка.json', import.meta.url)
  const override = existsSync(overPath) ? JSON.parse(await readFile(overPath, 'utf8')) : undefined
  const { open, blocks, cut, domain } = playerParts(w, { site, calc: await calc(), faces: articleFaces(), override })
  console.log('убрано предложений о тайнах:', cut)
  await rm(join(out, 'private'), { recursive: true, force: true })
  if (site) {
    open.build = Date.now()
    await rm(join(out, 'directory.json'), { force: true })
    await writeFile(join(out, 'world.json'), JSON.stringify(open))
    console.log('мир сайта:', Math.round(JSON.stringify(open).length / 1e6), 'МБ, записей', open.entries.length)
    return open
  }
  await mkdir(join(out, 'private'), { recursive: true })
  // указатель «код → страна» без перебора: PBKDF2 с отдельной солью, как в лёгком приложении
  const salt = randomBytes(16)
  const ids = {}
  for (const [id, c] of blocks) {
    const code = codes[id]
    if (typeof code !== 'string' || !code.trim()) throw Error('Нет кода страны ' + id)
    ids[pbkdf2Sync(code, salt, 600000, 32, 'sha256').toString('base64')] = id
    await writeFile(join(out, 'private', id + '.bin'), encrypt(id, JSON.stringify(c), code))
  }
  // герои без страны: такой же закрытый блок под личный код
  for (const { id, code, hero } of await baseHeroes(w, base, undefined, domain)) {
    ids[pbkdf2Sync(code, salt, 600000, 32, 'sha256').toString('base64')] = 'geroy-' + id
    // имя файла латиницей: см. fileOf в src/renderer/src/player/full.ts
    await writeFile(join(out, 'private', 'geroy-' + Buffer.from(id).toString('hex') + '.bin'), encrypt('geroy-' + id, JSON.stringify({ id: 'geroy-' + id, hero }), code))
  }
  await writeFile(join(out, 'directory.json'), JSON.stringify({ salt: salt.toString('base64'), ids }))
  open.build = Date.now()
  open.revision = createHmac('sha256', salt).update(String(open.build)).digest('hex').slice(0, 16)
  await writeFile(join(out, 'world.json'), JSON.stringify(open))
  console.log('мир игрока:', Math.round(JSON.stringify(open).length / 1e6), 'МБ общего, стран под кодом:', blocks.size)
}

import { fileURLToPath } from 'node:url'
if (process.argv[1] && fileURLToPath(import.meta.url) === (await import('node:path')).resolve(process.argv[1])) await playerWorld(...process.argv.slice(2))
