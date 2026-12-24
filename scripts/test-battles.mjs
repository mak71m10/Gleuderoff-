import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildSync } from 'esbuild'

const code = buildSync({
  stdin: { contents: "export * from './catalog'; export * from './script'; export * from './place'; export {planAt,growthOf} from '../growth'", resolveDir: 'src/renderer/src/battles' },
  bundle: true, write: false, format: 'cjs'
}).outputFiles[0].text
const mod = {}
new Function('module',code)(mod)
const { catalog, frame, water, kinds, placeOf, inTown, ringOf, planAt, growthOf } = mod.exports
const json = readFileSync('resources/default-world/world.json','utf8')
const world = JSON.parse(json)
const all = catalog(world)
const places = world.places.filter(p => p.mapId==='world' && ['battle','gallows','strike'].includes(p.base.type))
const events = world.entries.filter(e => e.kind==='event' && e.from!=null && /^(Битва|Война)$/.test(e.base.props.type))
assert.equal(new Set(all.map(b=>b.id)).size,all.length)
const links=all.flatMap(b=>b.eventIds)
assert.equal(new Set(links).size,links.length,'Одно событие попало в несколько реконструкций')
for (const p of places) assert.equal(all.filter(b=>b.placeId===p.id).length,1,p.id)
for (const e of events) assert.equal(all.filter(b=>b.eventIds.includes(e.id)).length,1,e.id)
for (const k of Object.keys(kinds)) assert(all.some(b=>b.kind===k),k)
// Подменяем все тайны. Любая зависимость текста или сценария от них изменит результат.
const hidden = new Set()
const poisoned = JSON.parse(json,(k,v)=>{
  if (k!=='secret') return v
  if (typeof v==='string' && v.trim().length>20) hidden.add(v.trim())
  return 'ЗАПРЕТНЫЙ ТЕКСТ'
})
const serialized = JSON.stringify(all)
assert.equal(serialized===JSON.stringify(catalog(poisoned)),true,'Каталог зависит от тайн')
for (const s of hidden) assert(!serialized.includes(s),'В каталог попала тайна')
for(const b of all) {
  assert(b.location && Number.isFinite(b.date) && b.title && b.stages.length>=3,b.id)
  assert.notEqual(b.location,b.title,b.id)
  assert(b.stages.every(s=>s && !/[—–]/.test(s)),b.id)
  for(const mobile of [false,true]) {
    const sample = frame(b,.63,mobile)
    const fallen = new Map()
    for(let i=0;i<=40;i++) {
      const f=frame(b,i/40,mobile)
      assert(f.units.length && b.stages[f.stage])
      for(const u of f.units) {
        assert(Math.abs(u.x)<=44 && Math.abs(u.z)<=22,b.id)
        assert(['sea','ford'].includes(b.kind) || !water(b,u.x,u.z),b.id)
        if(fallen.has(u.index)) {
          const prev=fallen.get(u.index)
          assert(u.down===1 && u.x===prev.x && u.z===prev.z && u.dir===prev.dir,b.id)
        } else if(u.down===1) fallen.set(u.index,u)
        if(b.kind==='strike' || b.kind==='execution' || b.peaceful && b.kind==='siege') assert(!u.down && !f.shots.length)
      }
    }
    assert.deepEqual(frame(b,.63,mobile),sample)
  }
}
// Место боя: город того года или местность. Люди стоят на улицах, а не внутри домов.
const ppm = plan => {
  const { scene } = plan
  if (scene.ppm) return scene.ppm
  if (scene.metric && scene.s > 0) return scene.s
  const areas = plan.buildings.map(b => { let n=0; for (let i=2;i<b.length;i+=2) { const j=i+2<b.length?i+2:2; n+=b[i]*b[j+1]-b[j]*b[i+1] } return Math.abs(n/2) }).sort((x,y)=>x-y)
  return Math.max(.6,Math.min(Math.sqrt((areas[areas.length>>1]||300)/62),12))
}
const within = (x,y,r) => {
  let c=false
  for (let i=0,j=r.length-1;i<r.length;j=i++) if (r[i][1]>y!==r[j][1]>y && x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0]) c=!c
  return c
}
let towns=0
for (const b of all) {
  const full = b.plan && JSON.parse(readFileSync('resources/default-world/'+b.plan,'utf8'))
  const plan = full && planAt(full,growthOf(world,b.city,b.date),b.city,26)
  const place = placeOf(b,plan,ppm,plan?.scene?.style)
  assert.equal(place.real,inTown(b) && !!plan,b.id)
  if (place.real) towns++
  const near = place.plan.buildings.map(r=>ringOf(r,place.k,2)).filter(r=>r.length>2 && Math.hypot(r[0][0]-place.center[0],r[0][1]-place.center[1])<160)
  let inside=0, count=0
  for (const t of [0,.3,.6,1]) for (const u of frame(b,t,false,place).units) {
    const p=place.at(u.x,u.z)
    assert(Number.isFinite(p.x+p.z+p.a),b.id)
    count++
    if (b.kind!=='sea' && near.some(r=>within(p.x,p.z,r))) inside++
  }
  assert(inside<=count*.06,b.id+' внутри домов '+inside+' из '+count)
  if (b.kind==='siege') assert(place.wall,b.id+' без стены')
}
assert(towns>80)
const ford=all.find(b=>b.id==='lore-battle-magpie-ford')
assert(ford.eventIds.includes(ford.placeId) && ford.kind==='ford' && ford.sides[0].heraldry)
assert.equal(ford.sides[1].color,world.states.find(s=>s.base.name==='Графство Ливенхольм').base.color)
assert(all.find(b=>b.id==='lore-battle-castersfeld').peaceful)
assert.equal(frame(ford,.5).units.length,336)
const convoy=all.find(b=>b.id==='lore-cr-tilhaven')
assert.equal(convoy.eventIds.length,2)
assert.equal(all.find(b=>b.title==='Резня в Терии').location,'Терия')
assert.equal(all.find(b=>b.title==='Прорыв осады Вызимы').location,'Вызима')
assert.deepEqual([0,1].map(side=>frame(convoy,.5).units.filter(u=>u.side===side).length),[12,30])
assert(!all.find(b=>b.id==='lore-battle-talfields').snow)
assert(!all.find(b=>b.id==='lore-battle-rp-kirchdorf').ladders)
console.log('Проверено', all.length,'реконструкций,',places.length,'мест,',all.flatMap(b=>b.eventIds).length,'событий. Два размера, 41 момент, перемотка и тайны. Настоящих городов: '+towns)
