// Свежие города проекта (планы, картинки, места внутри) → в копию мира, из которой собирается сайт.
//   node scripts/site-cities.mjs   затем   node scripts/site-refresh.mjs, build-world-site.mjs   и   … publish
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { packCities } from './lib/pack-cities.mjs'
sharp.cache(false)
const M = join(tmpdir(), 'gleuderoff-player-master.json'), SRC = 'resources/default-world', OUT = 'out-player/default-world', NEW = 'out-player/cities-new', CACHE = join(tmpdir(), 'gleuderoff-img-cache')
mkdirSync(CACHE, { recursive: true })
const cached = async (src, how, make) => { const f = join(CACHE, createHash('sha1').update(how).update(src).digest('hex')); if (existsSync(f)) return readFileSync(f); const out = await make(src); writeFileSync(f + '.' + process.pid, out); renameSync(f + '.' + process.pid, f); return out }
const own = JSON.parse(readFileSync(SRC + '/world.json', 'utf8')), copy = JSON.parse(readFileSync(M, 'utf8'))
// собираем рядом и подменяем только готовое
rmSync(NEW, { recursive: true, force: true }); mkdirSync(NEW + '/maps/cities', { recursive: true })
await packCities({ world: own, src: SRC, out: NEW, cached })
const maps = new Map(own.maps.map((m) => [m.id, m])), places = new Map(own.places.map((p) => [p.id, p])), provs = new Map(own.provinces.map((p) => [p.id, p]))
let n = 0
for (const m of copy.maps) { const q = m.kind === 'city' && maps.get(m.id); if (q) { Object.assign(m, { image: q.image, plan: q.plan, width: q.width, height: q.height }); n++ } }
for (const p of copy.places) { const q = places.get(p.id); if (q && q.mapId === p.mapId && (p.mapId.startsWith('map-city-') || p.innerMapId)) { p.x = q.x; p.y = q.y; if (q.building === undefined) delete p.building; else p.building = q.building } }
for (const p of copy.provinces) { const q = provs.get(p.id); if (q?.cityMapId) p.cityMapId = q.cityMapId }
const lost = own.maps.filter((m) => m.kind === 'city' && !existsSync(NEW + '/' + m.image.split('#')[0]))
if (lost.length) throw Error('Нет картинок: ' + lost.slice(0, 8).map((m) => m.id))
rmSync(OUT + '/maps/cities', { recursive: true, force: true }); renameSync(NEW + '/maps/cities', OUT + '/maps/cities'); rmSync(NEW, { recursive: true, force: true })
writeFileSync(M, JSON.stringify(copy))
console.log('городов обновлено', n, 'файлов', readdirSync(OUT + '/maps/cities', { recursive: true }).length)
