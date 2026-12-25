// Картинки через открытую сеть AI Horde: без ключа и регистрации, очередь ~20–30 мин, наружу уходит только текст описания.
// node scripts/horde-images.mjs <описания.json> <папка вне проекта> "Flux.1-Schnell fp8 (Compact)"|"Z-Image-Turbo" <id,id|all> <метка>
// Потом посмотреть глазами и только удачные свести к 384×480 webp в portraits/. До 55 минут.
import fs from 'node:fs'
const [,, pf, out, model, idsArg, tag] = process.argv
const P = JSON.parse(fs.readFileSync(pf,'utf8')), ids = idsArg==='all' ? Object.keys(P) : idsArg.split(',').map(x=>'lore-'+x)
const H = {'Content-Type':'application/json', apikey:'0000000000', 'Client-Agent':'image-script:1:none'}
const API='https://aihorde.net/api/v2/generate/', sleep=ms=>new Promise(r=>setTimeout(r,ms)), END=Date.now()+55*60e3
const short=model.replace(/[^a-z0-9]/gi,'').slice(0,5)
let gate=Promise.resolve(); const slot=()=>{const p=gate;gate=gate.then(()=>sleep(1500));return p} // один запрос в 1,5 с
const call=async(u,o={})=>{await slot();const r=await fetch(API+u,{headers:H,signal:AbortSignal.timeout(60000),...o});return {s:r.status,j:await r.json().catch(()=>({}))}}
async function one(id){
  const f=`${out}/${id.replace('lore-','')}.${short}.${tag}.webp`; if(fs.existsSync(f)) return
  for(let a=0;a<4&&Date.now()<END;a++){
    let job,why=''
    while(!job&&Date.now()<END){
      const {s,j}=await call('async',{method:'POST',body:JSON.stringify({prompt:P[id],params:{width:512,height:640,steps:/z-image/i.test(model)?8:4,cfg_scale:1,sampler_name:'k_euler',n:1},models:[model],nsfw:false,censor_nsfw:true,r2:false,slow_workers:true,shared:false})}).catch(e=>({s:0,j:{message:e.message}}))
      if(j.id) job=j.id; else { if(s&&s!==429&&s<500){console.log(id,s,JSON.stringify(j).slice(0,200));return} await sleep(30000+Math.random()*20000)}
    }
    const t0=Date.now()
    while(job&&Date.now()<END){
      await sleep(45000)
      const {s,j:c}=await call('check/'+job).catch(()=>({s:0,j:{}}))
      if(s===404){why='заявка истекла';break} if(c.faulted){why='сбой';break}
      if(c.done){const {j:g0}=await call('status/'+job); const g=g0.generations?.[0]
        if(g?.img&&!g.censored){fs.writeFileSync(f,Buffer.from(g.img,'base64'));console.log('✓',id,short,((Date.now()-t0)/1000|0)+'с');return}
        why='скрыто фильтром';break}
    }
    console.log(id,short,why||'время вышло')
  }
}
await Promise.all(ids.map(id=>one(id).catch(e=>console.log(id,e.message))))
console.log(short,'готово')
