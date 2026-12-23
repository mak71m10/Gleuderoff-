// Тест: карточки героев. На сайт и чужим идут только афиши, а правитель со своей тайной всегда доходит до своей страны.
//   node --max-old-space-size=8192 scripts/test-heroes-open.mjs
import fs from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { build } from 'esbuild'
import { playerParts } from './player/parts.mjs'
const w=JSON.parse(fs.readFileSync('resources/default-world/world.json','utf8'))
await build({entryPoints:['scripts/player/intel-calc.ts'],bundle:true,format:'esm',platform:'node',outfile:join(tmpdir(),'gl-calc.mjs'),logLevel:'error'})
const calc=await import(pathToFileURL(join(tmpdir(),'gl-calc.mjs')).href)
const site=playerParts(structuredClone(w),{site:true,calc}).open, s=JSON.stringify(site.entries)
const kr=w.entries.find(e=>e.id==='lore-kr-ingeborg'),o=site.entries.find(e=>e.id===kr.id)
console.log('сайт: карточек',(s.match(/"sheet":/g)??[]).length,'афиш с ролью',site.entries.filter(e=>e.base.poster?.role).length,'тайн',(s.match(/"(secret|mystery|hook)":/g)??[]).length,Object.keys(o.base).join(','))
const full=playerParts(structuredClone(w),{calc}),b=full.blocks.get(w.states.find(x=>x.base.name==='Креит').id)
const own=b.entries.find(e=>e.id===kr.id),alien=b.entries.filter(e=>e.base.sheet&&!(e.base.tags??[]).includes('Креит')).map(e=>e.base.name)
console.log('Креит: своя карточка',!!own?.base.sheet?.hero,'тайна видна хозяину',!!own?.base.secret,'чужих карточек',alien.length,alien.slice(0,5))
let miss=[];for(const st of w.states.filter(x=>x.to==null)){const e=full.blocks.get(st.id)?.entries.find(e=>e.id===st.base.rulerId);if(st.base.rulerId&&!e?.base.sheet?.hero)miss.push(st.base.name)}
console.log('правитель не доходит до своей страны:',miss.join(', ')||'нет')
process.exit(/"(sheet|secret|mystery|hook)":/.test(s)||alien.length||miss.length?1:0)
