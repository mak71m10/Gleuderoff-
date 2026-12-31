import { buildSync } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const engine = buildSync({
  stdin: { contents: ['econCalc','economy','turn','market','commerce','tradeRules'].map(x => 'export * from "./src/renderer/src/'+x+'"').join('\n'), resolveDir: process.cwd() },
  bundle:true, platform:'node', format:'cjs', write:false
})
const mod = {}
new Function('module','require',engine.outputFiles[0].text)(mod,null)
const api = mod.exports
const world = JSON.parse(readFileSync('resources/default-world/world.json','utf8'))
{
  const start = api.nextTurn(world)
  const w = { ...world, vpi: { lastTurn: start } }
  const date = api.nextTurn(w)
  w.vpiLog = [
    { date: date - 1, state: 'А', public: 'Уже закрыто' },
    { date, state: 'Б', public: 'Вести', reply: 'Личное', verdict: 'Мастеру' },
    { date: date + 2, state: 'А', public: 'Вторая' },
    { date, state: 'А', public: ' Первая ' },
    { date, state: 'В', public: ' ', order: 'Приказ' }
  ]
  assert.equal(api.turnBulletin(w), 'А\nПервая\nВторая\n\nБ\nВести')
  assert.equal(api.turnBulletin({ ...w, vpiLog: [] }), '')
}
const d = world.vpi?.date ?? world.calendar.present
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const baseline = Array.from({length:5},(_,i)=>Object.fromEntries([...api.worldReports(world,d+100*i)].map(([id,r])=>[id,digest(r)])))
console.log('Стран по месяцам',baseline.map(m=>Object.keys(m).length))
const ref = 'scripts/econ-market-baseline.json'
if(process.argv.includes('--record')) writeFileSync(ref,JSON.stringify(baseline,null,2)+'\n')
else assert.deepEqual(baseline,JSON.parse(readFileSync(ref,'utf8')))


// Новые правила: каждое на своей копии мира, чтобы одно не мешало другому
if (world.market?.direct) world.market.direct = [] // живые договоры игры проверкам правил не нужны
const month = 100
const fresh = () => { api.invalidateEconomy(); return structuredClone(world) }
const by = (w,name) => w.states.find(s => s.base.name === name)
const turns = (w,n) => { for (let i=0;i<n;i++) { api.applyTurn(w,api.turnPreview(w)) } }
const act = (w,st,a) => api.commerceAction(w,st,api.nextTurn(w),a)
const fails = (f,re) => assert.throws(f,re)
const reps0 = api.worldReports(world,d)
const names = [...reps0.keys()].map(id => world.states.find(s => s.id === id)).filter(s => s.base.name !== 'Семья Каяя')
const free = (st,g) => api.sellable(world,st.id,g,d)
const seller = names.filter(s => free(s,'iron') > 50).sort((a,b) => free(b,'iron')-free(a,'iron'))[0].base.name
const buyer = names.filter(s => s.base.name !== seller && reps0.get(s.id).treasury > 20000 && !api.route(world,s.id,by(world,seller).id,d).closed)[0].base.name
{ // заявка: выше порога не исполняется, при выгодной цене исполняется в пределах излишка и денег, комиссия 4 %
  const w = fresh(), a = by(w,buyer)
  act(w,a,{type:'limit',good:'iron',qty:50,price:0.01,months:3}); turns(w,1)
  assert.equal(a.base.econ.commerce.moves?.length ?? 0,0)
  act(w,a,{type:'limit',good:'iron',qty:50,price:9000,months:3}); turns(w,1)
  const m = a.base.econ.commerce.moves[0]
  assert.equal(m.qty,50); assert.equal(m.amount,-Math.round(50*api.marketAt(w,m.date).price.iron*1.04))
  turns(w,2); assert.equal(a.base.econ.commerce.moves.reduce((n,x)=>n+x.qty,0),50,'лишнего не покупает')
}
{ // откат месяца возвращает склад и сделки
  const w = fresh(), a = by(w,buyer)
  act(w,a,{type:'limit',good:'iron',qty:50,price:9000,months:3}); turns(w,1); api.undoTurn(w)
  assert.equal(a.base.econ.commerce.moves.length,0); assert.equal(w.market.trades?.length ?? 0,world.market?.trades?.length ?? 0)
}
{ // прямой договор: ждёт согласия, без комиссии, рвётся эмбарго и сам не оживает
  const w = fresh(), a = by(w,buyer), b = by(w,seller)
  act(w,a,{type:'supply',other:seller,good:'iron',qty:20,price:10,months:12}); turns(w,1)
  assert.equal(a.base.econ.commerce?.moves?.length ?? 0,0)
  const c = w.market.direct[0]
  fails(() => act(w,a,{type:'acceptSupply',id:c.id}),/Нет действующего/)
  act(w,b,{type:'acceptSupply',id:c.id}); turns(w,1)
  const pct = api.route(w,a.id,b.id,d).pct, got = a.base.econ.commerce.moves[0]
  assert.equal(got.qty,20); assert.equal(got.amount,-Math.round(200*(1+pct/100)))
  assert.equal(b.base.econ.commerce.moves[0].amount,Math.round(200*(1-pct/100)))
  act(w,a,{type:'embargo',other:seller,closed:true}); act(w,a,{type:'embargo',other:seller,closed:false}); turns(w,1)
  assert.equal(a.base.econ.commerce.moves.length,1,'после эмбарго договор мёртв')
}
{ // пошлина: доход появляется, мастера довольны, кормильцы нет; больше 100 % не бывает
  const w = fresh(), t = api.nextTurn(w)
  const st = names.map(s => by(w,s.base.name)).find(s => { const q = structuredClone(world); api.invalidateEconomy(); const x = by(q,s.base.name); act(q,x,{type:'tariff',good:'cloth',side:'in',rate:20}); return api.worldReports(q,t).get(x.id).income.some(l => l.name.startsWith('Ввоз') && l.amount > 0) })
  api.invalidateEconomy()
  const before = api.worldReports(w,t).get(st.id)
  fails(() => act(w,st,{type:'tariff',good:'cloth',side:'in',rate:101}),/Пошлина/)
  act(w,st,{type:'tariff',good:'cloth',side:'in',rate:20})
  const after = api.worldReports(w,t).get(st.id), line = after.income.find(l => l.name.startsWith('Ввоз'))
  if (before.content.makers < 98) assert.equal(after.content.makers,before.content.makers+2)
  console.log('пошлина',st.base.name,line.amount,line.note)
}
{ // предприятие: казна платит сразу, доход после стройки, второй раз на то же место нельзя
  const w = fresh(), a = by(w,buyer), t = api.nextTurn(w), b = api.works.find(b => api.sites(w,a.id,t,b).length)
  const site = api.sites(w,a.id,t,b)[0], cash = api.treasuryAt(w,a,t)
  act(w,a,{type:'build',building:b.name,province:site.id})
  assert.equal(api.treasuryAt(w,a,t),cash-b.cost)
  const rent = when => api.worldReports(w,when).get(a.id).income.some(l => l.name === 'Аренда · '+b.name)
  assert.equal(rent(t),false); assert.equal(rent(t+(b.months+1)*month),true)
  fails(() => act(w,a,{type:'build',building:b.name,province:site.id}),/свободная/)
  fails(() => act(w,a,{type:'build',building:'дворец',province:site.id}),/Неизвестная/)
}
{ // склад: рыба портится на 35 % в месяц, железо лежит вечно, продать больше запаса нельзя
  const w = fresh(), b = by(w,seller), t = api.nextTurn(w)
  act(w,b,{type:'store',good:'iron',qty:40}); turns(w,2)
  assert.equal(api.stockOf(b.base.econ,'iron',w.calendar.present+1000),40)
  const f = names.map(s => by(w,s.base.name)).find(s => api.sellable(w,s.id,'fish',api.nextTurn(w)) >= 100)
  act(w,f,{type:'store',good:'fish',qty:100}); turns(w,1)
  assert.equal(api.stockOf(f.base.econ,'fish',w.calendar.present+1000),65)
  fails(() => act(w,b,{type:'warehouse',good:'iron',qty:-41}),/Недостаточно/)
}
{ // чужая страна и плохие числа
  const w = fresh(), a = by(w,buyer)
  for (const qty of [0,1.5,NaN,'5',1e9]) fails(() => act(w,a,{type:'limit',good:'iron',qty,price:5,months:1}),/целое/)
  fails(() => act(w,a,{type:'limit',good:'mithril',qty:1,price:5,months:1}),/товар/)
  fails(() => act(w,a,{type:'supply',other:buyer,good:'iron',qty:1,price:5,months:1}),/другую/)
}
console.log('OK: заявки, договоры, пошлины, предприятия, склад, эмбарго; покупатель',buyer,'· продавец',seller)
