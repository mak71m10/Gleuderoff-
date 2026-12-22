// Сверка планов городов с картой мира: река, берег, горы. Правду берём только с карты.
//   node scripts/city-truth.mjs            — отчёт
//   node scripts/city-truth.mjs list       — слаги, которые надо перестроить (для city-maps.mjs)
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { loadGrowMaps, riverVec, waterNear } from './lore/city-grow.mjs'
import { sampleTerrain, loadWorldTerrain } from './lib/world-terrain.mjs'

export const RIVER_AT = 8, COAST_AT = 14 // единицы карты (400 м): метка города стоит на реке / на берегу
/** что вокруг точки на карте мира */
export async function truthAt(x, y) {
  const maps = truthAt.maps ??= await loadGrowMaps(), t = await loadWorldTerrain()
  const h = [0, 60, 120, 180, 240, 300].map((a) => sampleTerrain(t, x + 8 * Math.cos(a * Math.PI / 180), y + 8 * Math.sin(a * Math.PI / 180)).h), c = sampleTerrain(t, x, y)
  const drop = Math.max(...h, c.h) - Math.min(...h, c.h)
  return { river: riverVec(maps, x, y, RIVER_AT), coast: waterNear(maps, x, y, COAST_AT), far: !waterNear(maps, x, y, 28), cls: c.cls, h: c.h, drop,
    // горы — горный или снежный край; холмы — холмистый край или заметный склон
    rocky: c.cls === 4 || c.cls === 5, hills: c.cls === 3 || drop > 22 }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const w = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8')), maps = new Map(w.maps.map((m) => [m.id, m])), names = new Map(w.states.map((s) => [s.id, s.base.name]))
  const seen = new Set(), bad = { 'река на карте, в плане нет': [], 'река в плане, на карте нет': [], 'берег на карте, в плане воды нет': [], 'море в плане, на карте нет': [], 'горы на карте, план равнинный': [], 'план горный, на карте равнина': [] }
  const points = [...w.places.filter((p) => p.mapId === 'world' && p.innerMapId).map((p) => [p.base.name, p.innerMapId, p.x, p.y, p.base.type, p.base.stateId]),
    ...w.provinces.filter((p) => p.cityMapId && p.settlement).map((p) => [p.name, p.cityMapId, p.settlement.x, p.settlement.y, p.settlement.type, p.owners.at(-1)?.[1]])]
  for (const [name, id, x, y, type, st] of points) {
    const m = maps.get(id)
    if (seen.has(id) || !m?.plan || !existsSync('resources/default-world/' + m.plan)) continue
    seen.add(id)
    const S = JSON.parse(readFileSync('resources/default-world/' + m.plan, 'utf8')).scene, T = await truthAt(x, y)
    const slug = m.plan.split('/').pop().replace('.plan.json', ''), row = { slug, name, type, state: names.get(st), style: S.style, T }
    const river = S.rivers?.length > 0, sea = S.water?.length > 0
    if (T.river && !river && !sea) bad['река на карте, в плане нет'].push(row)
    if (river && !(await truthRiver(x, y, 20))) bad['река в плане, на карте нет'].push(row)
    if (T.coast && !sea) bad['берег на карте, в плане воды нет'].push(row)
    if (sea && T.far) bad['море в плане, на карте нет'].push(row)
    if (T.rocky && !S.rocky) bad['горы на карте, план равнинный'].push(row)
    if (S.rocky && !T.rocky && !T.hills) bad['план горный, на карте равнина'].push(row)
  }
  if (process.argv[2] === 'list') console.log([...new Set(Object.values(bad).flat().map((r) => r.slug))].join(' '))
  else { console.log('планов', seen.size); for (const [k, v] of Object.entries(bad)) console.log(`\n${k}: ${v.length}\n  ` + v.slice(0, 14).map((r) => `${r.name} (${r.type}, ${r.state}${r.T.river ? ', ' + r.T.river.near : ''})`).join('\n  ')); const t = {}; for (const [k, v] of Object.entries(bad)) for (const r of v) { t[r.type] ??= 0; t[r.type]++ } console.log(t) }
}
async function truthRiver(x, y, R) { return riverVec(truthAt.maps, x, y, R) }
