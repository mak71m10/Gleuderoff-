const sharp=require('E:/Проект Gleuderoff/node_modules/sharp'),fs=require('fs');const O='site-pages/start/';
(async()=>{const w=JSON.parse(fs.readFileSync('resources/default-world/world.json','utf8'));const S=new Map(w.states.map(s=>[s.id,s.base]));const emp='be9b309a-e';
const own=p=>p.owners?.length?p.owners.filter(o=>o[0]==null||o[0]<=505000).pop()?.[1]:p.state;const O2=new Map(w.provinces.map(p=>[p.id,own(p)]));
const W=2560,H=1460;const pr=await sharp('resources/default-world/maps/provinces.png').raw().toBuffer();const at=(x,y)=>{const X=Math.min(4095,Math.floor(x*4096/W)),Y=Math.min(2335,Math.floor(y*2336/H)),i=(Y*4096+X)*4;return pr[i]*256+pr[i+1]};
const b=await sharp('resources/default-world/maps/base.webp').resize(W,H,{fit:'fill'}).removeAlpha().raw().toBuffer();
const id=new Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)id[y*W+x]=O2.get(at(x,y))||'';
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,s=id[i],k=i*3;if(!s)continue;const c=S.get(s)?.color||'#777';const n=parseInt(c.slice(1,7),16),rgb=[n>>16,n>>8&255,n&255];const edge=(x+2<W&&id[i+2]!==s)||(y+2<H&&id[i+2*W]!==s);for(let j=0;j<3;j++){let v=b[k+j]*.62+rgb[j]*.38*(.45+b[k+j]/255);if(edge)v*=.35;b[k+j]=Math.min(255,v)}}
await sharp(b,{raw:{width:W,height:H,channels:3}}).webp({quality:82}).toFile(O+'map.webp');
const w2=640,h2=365,D=new Float32Array(w2*h2).fill(1e9);for(let y=0;y<h2;y++)for(let x=0;x<w2;x++)if(id[Math.floor(y*4)*W+x*4]===emp)D[y*w2+x]=0;
const r=(i,j,c)=>{if(D[j]+c<D[i])D[i]=D[j]+c};for(let y=0;y<h2;y++)for(let x=0;x<w2;x++){const i=y*w2+x;if(x)r(i,i-1,1);if(y)r(i,i-w2,1);if(x&&y)r(i,i-w2-1,1.41);if(y&&x<w2-1)r(i,i-w2+1,1.41)}
for(let y=h2-1;y>=0;y--)for(let x=w2-1;x>=0;x--){const i=y*w2+x;if(x<w2-1)r(i,i+1,1);if(y<h2-1)r(i,i+w2,1);if(x<w2-1&&y<h2-1)r(i,i+w2+1,1.41);if(x&&y<h2-1)r(i,i+w2-1,1.41)}
const mx=D.reduce((a,v)=>Math.max(a,v),0);const g=Buffer.alloc(w2*h2);for(let i=0;i<g.length;i++)g[i]=Math.round(Math.sqrt(D[i]/mx)*255);
await sharp(g,{raw:{width:w2,height:h2,channels:1}}).blur(1.2).png().toFile(O+'order.png');console.log('ok',mx)})()
