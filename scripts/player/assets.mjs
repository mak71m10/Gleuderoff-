// Публичные ресурсы игрока. Не копируем каталоги мира целиком.
import { createHash, pbkdf2Sync, randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { gzipSync } from 'node:zlib'
import sharp from 'sharp'
import { codesFrom, prepare, changedBlocks, pack } from './export.mjs'
import { install } from '../../src/renderer/src/player/updates.ts'

const key = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 32)
const json = async file => JSON.parse(await readFile(file, 'utf8'))
const rings = list => (list ?? []).map(r => r.map(Math.round))
const lines = list => (list ?? []).map(({ r, w }) => [Math.round(w) || 3, ...r.map(Math.round)])

// Оставляем только геометрию, без подписей, жителей и метаданных местности.
function geometry({ buildings, scene }) {
  return {
    houses: rings(buildings.map(b => b.slice(2))), water: rings(scene.water),
    greens: rings(scene.greens), squares: rings(scene.squares), roads: lines(scene.roads),
    walls: lines(scene.walls), rivers: lines(scene.rivers)
  }
}

export async function assets(out, source, codesFile, originals) {
  const root = dirname(source)
  const codes = await codesFrom(codesFile)
  const after = await prepare(source, codes)
  const { bytes } = await pack(null, after, [], changedBlocks(null, after, codes))
  await install(undefined, new Blob([bytes]))
  const salt = randomBytes(32)
  const ids = {}
  for (const id of after.payloads.keys()) {
    ids[pbkdf2Sync(codes[id], salt, 600000, 32, 'sha256').toString('base64')] = id
  }
  await mkdir(join(out, 'thumb'), { recursive: true })
  await mkdir(join(out, 'plans'), { recursive: true })
  await writeFile(join(out, 'start.gup'), bytes)
  await writeFile(join(out, 'directory.json'), JSON.stringify({ salt: salt.toString('base64'), ids }))
  const world = await json(source)
  const portraits = {}, cities = {}
  if (originals) await mkdir(originals, { recursive: true })
  for (const entry of world.entries.filter(e => e.kind === 'character')) {
    const path = entry.base.image
    if (!path || !/^portraits\/[\w.-]+\.(webp|png|jpe?g)$/i.test(path)) continue
    const full = await readFile(join(root, path))
    const name = key(full) + '.webp'
    portraits[key(entry.id)] = name
    await sharp(full).rotate().resize(150, 150, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 72 }).toFile(join(out, 'thumb', name))
    if (originals) await writeFile(join(originals, name), path.endsWith('.webp') ? full : await sharp(full).webp().toBuffer())
  }
  console.log('Миниатюр', Object.keys(portraits).length)
  const capitals = new Set(Object.keys(after.public.capitals))
  const plans = world.maps.filter(m => m.kind === 'city' && m.plan)
  for (const [i, map] of plans.entries()) {
    if (!/^maps\/cities\/[\w.-]+\.plan\.json$/.test(map.plan)) throw Error('Путь плана')
    const plan = geometry(await json(join(root, map.plan)))
    cities[key(map.id)] = i
    if (capitals.has(map.placeId)) cities[key(map.placeId)] = i
    await writeFile(join(out, 'plans', i + '.bin'), gzipSync(JSON.stringify(plan)))
  }
  console.log('Планов', plans.length)
  await writeFile(join(out, 'media.json'), JSON.stringify({ portraits, cities }))
}
