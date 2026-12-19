// Мир для полного приложения игрока (интерфейс редактора, только просмотр).
// node scripts/player/full.mjs <world.json> <папка default-world сборки> <коды.json>
// В world.json — общий мир: всё, что видно любому игроку (карта, города и их 3D, правители, лор).
// В private/<id>.bin — закрытая часть страны (GCB1, ключ — код страны): казна, армия, законы, тайны, механики.
import { createHmac, pbkdf2Sync, randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { encrypt, codesFrom } from './export.mjs'
import { countryData } from './world.mjs'

const STATE_OPEN = ['name', 'fullName', 'color', 'flag', 'motto', 'ruler', 'rulerTitle', 'rulerId', 'government', 'ideology',
  'religion', 'religionId', 'capitalId', 'population', 'culture', 'languages', 'description', 'dynastyId', 'overlordId', 'diplomacy', 'heraldry']
// закрытые поля, которые интерфейс ждёт всегда, — пустыми
const CLOSED = { army: '', navy: '', economy: '', treasury: '', laws: '', stability: 0, customFields: [] }
const ENTRY_OPEN = ['name', 'title', 'summary', 'body', 'image', 'tags', 'links', 'heraldry', 'props', 'stateId']
const keep = (o, keys) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => keys.includes(k)))
const openHistory = (h, keys) => (h ?? []).map((c) => ({ ...c, patch: keep(c.patch, keys) })).filter((c) => Object.keys(c.patch).length)
// тайны убираем везде, где бы они ни лежали
function noSecrets(o) {
  if (Array.isArray(o)) return o.map(noSecrets)
  if (!o || typeof o !== 'object') return o
  return Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'secret' && k !== 'masterNote').map(([k, v]) => [k, noSecrets(v)]))
}

export async function playerWorld(path, out, codesPath) {
  const w = JSON.parse(await readFile(path, 'utf8'))
  const codes = await codesFrom(codesPath)
  const countries = countryData(w)
  const pub = {
    ...w,
    states: w.states.map((s) => ({ ...s, base: { ...CLOSED, ...keep(s.base, STATE_OPEN) }, history: openHistory(s.history, STATE_OPEN), factions: [] })),
    entries: w.entries.filter((e) => e.kind !== 'note').map((e) => ({ ...e, base: keep(e.base, ENTRY_OPEN), history: openHistory(e.history, ENTRY_OPEN) })),
    places: w.places,
    provinces: (w.provinces ?? []).map(({ econ, ...p }) => p),
    adminRegions: [], armies: [], legislatures: [], vpiLog: [], orders: [],
    market: w.market ? { ...w.market, trades: [] } : undefined,
    player: true
  }
  const open = noSecrets(pub)
  await rm(join(out, 'private'), { recursive: true, force: true })
  await mkdir(join(out, 'private'), { recursive: true })
  // указатель «код → страна» без перебора: PBKDF2 с отдельной солью, как в лёгком приложении
  const salt = randomBytes(16)
  const ids = {}
  for (const [id, c] of countries) {
    const code = codes[id]
    if (typeof code !== 'string' || !code.trim()) throw Error('Нет кода страны ' + id)
    ids[pbkdf2Sync(code, salt, 600000, 32, 'sha256').toString('base64')] = id
    await writeFile(join(out, 'private', id + '.bin'), encrypt(id, JSON.stringify(c), code))
  }
  await writeFile(join(out, 'directory.json'), JSON.stringify({ salt: salt.toString('base64'), ids }))
  open.build = Date.now()
  open.revision = createHmac('sha256', salt).update(String(open.build)).digest('hex').slice(0, 16)
  await writeFile(join(out, 'world.json'), JSON.stringify(open))
  console.log('мир игрока:', Math.round(JSON.stringify(open).length / 1e6), 'МБ общего, стран под кодом:', countries.size)
}

import { fileURLToPath } from 'node:url'
if (process.argv[1] && fileURLToPath(import.meta.url) === (await import('node:path')).resolve(process.argv[1])) await playerWorld(...process.argv.slice(2))
