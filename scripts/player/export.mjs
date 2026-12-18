// node scripts/player/export.mjs [world.json] [папка результата] [коды.json]
import { createCipheriv, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { canonical, install, stamp } from '../../src/renderer/src/player/updates.ts'
import { countryData, project } from './world.mjs'

const derive = (password, salt) => pbkdf2Sync(password, salt, 600000, 32, 'sha256')

// GCB1 | соль 16 | IV 12 | gzip(JSON) под AES-256-GCM | метка 16. AAD связывает блок со страной.
export function encrypt(id, json, code) {
  const salt = randomBytes(16), iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', derive(code, salt), iv)
  cipher.setAAD(Buffer.from('GCB1:' + id))
  return Buffer.concat([Buffer.from('GCB1'), salt, iv, cipher.update(gzipSync(json)), cipher.final(), cipher.getAuthTag()])
}

export async function codesFrom(path = 'docs/коды-стран.json') {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch {
    // Не выводим текст SyntaxError с фрагментом файла.
    throw Error('Нет файла кодов или неверный JSON. Нужен объект с кодом для каждого id страны.')
  }
}

export async function prepare(path, codes) {
  const w = JSON.parse(await readFile(path, 'utf8'))
  const countries = countryData(w)
  const ids = [...countries.keys()].sort()
  const used = new Set()
  for (const id of ids) {
    const code = codes?.[id]
    if (typeof code !== 'string' || !code.trim() || used.has(code)) throw Error('Нет уникального кода страны ' + id)
    used.add(code)
  }
  const world = JSON.parse(JSON.stringify(await project(w, dirname(path))))
  // Отпечаток нужен и при двух закрытых ходах за один день. Не публикуем хеш открытого текста казны.
  const key = derive(JSON.stringify([...used]), 'Gleuderoff/GUP1/revision')
  const hmac = createHmac('sha256', key)
  const payloads = new Map()
  for (const id of ids) {
    const json = canonical(countries.get(id))
    hmac.update(json)
    payloads.set(id, json)
  }
  return { public: world, revision: hmac.digest('hex'), payloads }
}

export function changedBlocks(before, after, codes) {
  const blocks = {}
  for (const [id, json] of after.payloads) {
    if (json !== before?.payloads.get(id)) blocks[id] = encrypt(id, json, codes[id]).toString('base64')
  }
  for (const id of before?.payloads.keys() ?? []) if (!after.payloads.has(id)) blocks[id] = null
  return blocks
}

export async function pack(before, after, patch, blocks) {
  const data = {
    format: 'GUP1', base: before ? await stamp(before) : null, target: await stamp(after),
    revision: after.revision, initial: before ? undefined : after.public, patch, blocks
  }
  const bytes = gzipSync(JSON.stringify(data))
  return { data, bytes }
}

export async function publish(folder, name, { data, bytes }) {
  await mkdir(folder, { recursive: true })
  const index = join(folder, 'latest.json')
  let manifest = { start: null, updates: {} }
  try {
    manifest = JSON.parse(await readFile(index, 'utf8'))
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
  if (data.base === null) manifest = { start: name, updates: {} }
  else {
    if (manifest.latest && manifest.latest !== data.base) {
      throw Error('Старый снимок не совпадает с последней сводкой. Проверьте порядок ходов, коды и картинки.')
    }
    manifest.updates[data.base] = name
  }
  manifest.latest = data.target
  await writeFile(join(folder, name), bytes, { flag: 'wx' })
  await writeFile(index, JSON.stringify(manifest, null, 2))
  console.log(name, bytes.length, 'байт, блоков стран:', Object.keys(data.blocks).length)
}

export async function exportWorld(path = 'resources/default-world/world.json', folder = 'player-dist', codesPath) {
  const codes = await codesFrom(codesPath)
  const after = await prepare(path, codes)
  const blocks = changedBlocks(null, after, codes)
  const initial = await pack(null, after, [], blocks)
  await install(undefined, new Blob([initial.bytes]))
  // Только новая папка, чтобы в выпуске не остались старые блоки и посторонние файлы.
  await mkdir(dirname(resolve(folder)), { recursive: true })
  await mkdir(folder)
  await mkdir(join(folder, 'private'))
  await writeFile(join(folder, 'public.json'), JSON.stringify(after.public))
  for (const [id, value] of Object.entries(blocks)) {
    await writeFile(join(folder, 'private', id + '.bin'), Buffer.from(value, 'base64'))
  }
  await publish(folder, 'начало.gup', initial)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await exportWorld(...process.argv.slice(2))
}
