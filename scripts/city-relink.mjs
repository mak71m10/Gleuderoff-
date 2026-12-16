// После перегенерации планов: метки на картах городов (world.places с mapId map-city-<slug>) встают на новые здания.
// Меняются только x, y и building — названия и описания не трогаются. Формат world.json сохраняется (отступ 1, CRLF).
//   node scripts/city-relink.mjs slug…   (city-maps перед этим запускается с NO_WORLD=1)
// Место, названное в плане (plan.landmarks), берёт своё здание. Прочие (мельница, школа, почта…) — подходящее
// свободное: ратуша и храм — на участок доминанты, торговое и портовое — к площади и воде, ремесло — к окраине.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'fs'

const WORLD = 'resources/default-world/world.json'
const slugs = process.argv.slice(2)
const world = JSON.parse(readFileSync(WORLD, 'utf8'))
let moved = 0, picked = 0
const flat = (b) => { const r = []; for (let k = 2; k + 1 < b.length; k += 2) r.push([b[k], b[k + 1]]); if (r.length > 1 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1]) r.pop(); return r }
const mid = (r) => [0, 1].map((a) => r.reduce((s, p) => s + p[a], 0) / r.length)
const round1 = (v) => +v.toFixed(1)

for (const slug of slugs) {
  const file = `resources/default-world/maps/cities/${slug}.plan.json`
  if (!existsSync(file)) continue
  const plan = JSON.parse(readFileSync(file, 'utf8')), S = plan.scene
  const centres = plan.buildings.map((b) => mid(flat(b)))
  const sq = S.squares?.[0] ? mid(flat([0, 0, ...S.squares[0]])) : mid(centres)
  const taken = new Set([...(plan.landmarks ?? []).map((l) => l.b), ...(S.sites ?? []).map((s) => s.b)])
  const siteOf = (kind) => (S.sites ?? []).find((s) => s.kind === kind && !s.name)
  const places = world.places.filter((p) => p.mapId === `map-city-${slug}`)
  const wet = [...(S.water ?? []).flatMap((f) => flat([0, 0, ...f])), ...(S.rivers ?? []).flatMap((q) => flat([0, 0, ...q.r]))]
  const free = () => plan.buildings.map((b, i) => i).filter((i) => !taken.has(i) && !plan.buildings[i][1])
  const nearest = (to, key = 1) => free().sort((a, b) => (Math.hypot(centres[a][0] - to[0], centres[a][1] - to[1]) - Math.hypot(centres[b][0] - to[0], centres[b][1] - to[1])) * key)[0]
  const farthest = () => { const f = free().sort((a, b) => Math.hypot(centres[b][0] - sq[0], centres[b][1] - sq[1]) - Math.hypot(centres[a][0] - sq[0], centres[a][1] - sq[1])); return f[Math.floor(f.length * 0.2)] ?? f[0] }
  const onWater = () => { if (!wet.length) return farthest(); const f = free(); let best = null, bd = 1e9; for (const i of f) { const d = Math.min(...wet.map((w) => Math.hypot(w[0] - centres[i][0], w[1] - centres[i][1]))); if (d < bd) { bd = d; best = i } } return best }
  for (const place of places) {
    const mark = (plan.landmarks ?? []).find((l) => l.name === place.base.name)
    let b = mark?.b
    if (b == null && place.building != null) {
      const n = place.base.name
      const site = /ратуш/i.test(n) ? siteOf('townhall') : /храм|собор|церк|мечет/i.test(n) ? siteOf('cathedral') : null
      b = site && !taken.has(site.b) ? site.b : /верф|причал|порт|пристан|лодочн/i.test(n) ? onWater() : /мельниц|склад|пивовар|кузн|мастерск|амбар|скотн/i.test(n) ? farthest() : nearest(sq)
      if (b != null) { taken.add(b); picked++ }
    }
    if (b != null) { const [x, y] = centres[b]; Object.assign(place, { x: round1(x), y: round1(y), building: b }); moved++ }
    else if (place.id.startsWith(`city-${slug}-`) && S.squares?.[0]) Object.assign(place, { x: round1(sq[0]), y: round1(sq[1]) })
  }
}
const tmp = `${WORLD}.${process.pid}.tmp`
writeFileSync(tmp, JSON.stringify(world, null, 1).replace(/\n/g, '\r\n'))
renameSync(tmp, WORLD)
console.log(`метки переставлены: ${moved}, из них подобрано здание по смыслу: ${picked}`)
