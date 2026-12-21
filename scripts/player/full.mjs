// Мир для полного приложения игрока (интерфейс редактора, только просмотр).
// node scripts/player/full.mjs <world.json> <папка default-world сборки> <коды.json>
// В world.json — общий мир: всё, что видно любому игроку (карта, города и их 3D, правители, лор).
// В private/<id>.bin — закрытая часть страны (GCB1, ключ — код страны): казна, армия, законы, тайны и разведка о других странах.
// Парламенты, механики власти и силы (без долей) открыты всем; доли сил, казну и войско чужих видно только через разведку.
import { createHmac, pbkdf2Sync, randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { encrypt, codesFrom } from './export.mjs'
import { countryData } from './world.mjs'

const STATE_OPEN = ['name', 'fullName', 'color', 'flag', 'motto', 'ruler', 'rulerTitle', 'rulerId', 'government', 'ideology',
  'religion', 'religionId', 'capitalId', 'population', 'culture', 'languages', 'description', 'dynastyId', 'overlordId', 'diplomacy', 'heraldry']
// закрытые поля, которые интерфейс ждёт всегда, — пустыми
const CLOSED = { army: '', navy: '', economy: '', treasury: '', laws: '', stability: 0, customFields: [] }
const ENTRY_BASE = ['name', 'title', 'summary', 'body', 'image', 'tags', 'links', 'heraldry', 'props', 'stateId', 'advisors', 'council']

// разведка и поля механик власти — из кода редактора (TS), собранного esbuild-ом
async function calc() {
  const file = join(tmpdir(), 'gleuderoff-intel-calc.mjs')
  await build({ entryPoints: [fileURLToPath(new URL('./intel-calc.ts', import.meta.url))], bundle: true, platform: 'node', format: 'esm', outfile: file, logLevel: 'warning' })
  return import(pathToFileURL(file).href + '?' + Date.now())
}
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
  const { truth, intelFor, POWER_KEYS, econPack } = await calc()
  const ENTRY_OPEN = [...ENTRY_BASE, ...POWER_KEYS]
  const overPath = new URL('../../docs/игрок/разведка.json', import.meta.url)
  const override = existsSync(overPath) ? JSON.parse(await readFile(overPath, 'utf8')) : undefined
  const t = truth(w)
  const econ = econPack(w)
  const pub = {
    ...w,
    states: w.states.map((s) => ({ ...s, base: { ...CLOSED, ...keep(s.base, STATE_OPEN) }, history: openHistory(s.history, STATE_OPEN), factions: (s.factions ?? []).map(({ influence, ...x }) => ({ ...x, influence: 0 })) })),
    entries: w.entries.filter((e) => e.kind !== 'note').map((e) => ({ ...e, base: keep(e.base, ENTRY_OPEN), history: openHistory(e.history, ENTRY_OPEN) })),
    places: w.places,
    provinces: (w.provinces ?? []).map(({ econ, ...p }) => p),
    adminRegions: [], armies: [], vpiLog: [], orders: [], intel: [],
    market: w.market ? { ...w.market, trades: [] } : undefined,
    marketReports: econ.market,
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
    await writeFile(join(out, 'private', id + '.bin'), encrypt(id, JSON.stringify({ ...c, intel: intelFor(w, t, id, override), reports: econ.reports[id] ?? {} }), code))
  }
  await writeFile(join(out, 'directory.json'), JSON.stringify({ salt: salt.toString('base64'), ids }))
  open.build = Date.now()
  open.revision = createHmac('sha256', salt).update(String(open.build)).digest('hex').slice(0, 16)
  await writeFile(join(out, 'world.json'), JSON.stringify(open))
  console.log('мир игрока:', Math.round(JSON.stringify(open).length / 1e6), 'МБ общего, стран под кодом:', countries.size)
}

import { fileURLToPath } from 'node:url'
if (process.argv[1] && fileURLToPath(import.meta.url) === (await import('node:path')).resolve(process.argv[1])) await playerWorld(...process.argv.slice(2))
