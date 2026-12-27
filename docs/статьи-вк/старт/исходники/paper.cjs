const sharp=require('E:/Проект Gleuderoff/node_modules/sharp'),fs=require('fs');const S='E:/Temp/claude/s/623646846014/scratchpad/';
(async()=>{const w=JSON.parse(fs.readFileSync('resources/default-world/world.json','utf8'));const St=new Map(w.states.map(s=>[s.id,s.base]));
const own=p=>p.owners?.length?p.owners.filter(o=>o[0]==null||o[0]<=505000).pop()?.[1]:p.state;const O2=new Map(w.provinces.map(p=>[p.id,own(p)||'?']));
const W=2560,H=1460,N=W*H;const pr=await sharp('resources/default-world/maps/provinces.png').raw().toBuffer();
const b=await sharp('resources/default-world/maps/base.webp').resize(W,H,{fit:'fill'}).greyscale().raw().toBuffer();const soft=await sharp(b,{raw:{width:W,height:H,channels:1}}).blur(14).greyscale().raw().toBuffer();
const id=new Array(N);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=((y*2336/H|0)*4096+(x*4096/W|0))*4;id[y*W+x]=O2.get(pr[i]*256+pr[i+1])||''}
// расстояние воды до берега
const D=new Float32Array(N);for(let i=0;i<N;i++)D[i]=id[i]?0:1e6;const r=(i,j,c)=>{if(D[j]+c<D[i])D[i]=D[j]+c};
for(let y=1;y<H;y++)for(let x=1;x<W-1;x++){const i=y*W+x;r(i,i-1,1);r(i,i-W,1);r(i,i-W-1,1.41);r(i,i-W+1,1.41)}for(let y=H-2;y>=0;y--)for(let x=W-2;x>0;x--){const i=y*W+x;r(i,i+1,1);r(i,i+W,1);r(i,i+W+1,1.41);r(i,i+W-1,1.41)}
const g=[];for(let i=0;i<65536;i++)g.push(Math.random());const h=(x,y)=>g[((x&255)+(y&255)*256)];const n=(x,y)=>{const X=Math.floor(x),Y=Math.floor(y);let a=x-X,c=y-Y;a=a*a*(3-2*a);c=c*c*(3-2*c);return (h(X,Y)*(1-a)+h(X+1,Y)*a)*(1-c)+(h(X,Y+1)*(1-a)+h(X+1,Y+1)*a)*c};const fb=(x,y)=>n(x,y)*.5+n(x*2+9,y*2)*.25+n(x*4,y*4+5)*.13+n(x*8,y*8)*.07+n(x*16,y*16)*.05;
const o=Buffer.alloc(N*3);const folds=[[W/4,0],[W/2,0],[W*3/4,0]],fh=[H/3,H*2/3];
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,s=id[i];const st=fb(x/260,y/260),gr=h(x,y)-.5,fib=n(x/2,y/26)-.5;let R=226,G=199,B=149;const tone=.80+st*.38+gr*.055+fib*.05;
 if(s){const c=St.get(s)?.color||'#997';const v=parseInt(c.slice(1,7),16);let cr=v>>16,cg=v>>8&255,cb=v&255;const mx=Math.max(cr,cg,cb,1);const k=.42*(.75+.5*fb(x/40+50,y/40));R*=1-k+k*(.25+.75*cr/mx);G*=1-k+k*(.25+.75*cg/mx);B*=1-k+k*(.25+.75*cb/mx);
  const rel=Math.max(-1,Math.min(1,(b[i]-soft[i])/42));const q=rel<0?1+rel*.55:1+rel*.16;R*=q;G*=q*(rel<0?.985:1);B*=q*(rel<0?.95:1);
  let e=9;for(let d=1;d<=5&&e===9;d++)for(const[a,z]of[[d,0],[-d,0],[0,d],[0,-d]]){const j=i+a+z*W;if(j>=0&&j<N&&id[j]!==s&&id[j]){e=d;break}}if(e<=1){R=70;G=36;B=18}else if(e<9){const t=.62+e*.07;R*=t;G*=t*.97;B*=t*.93}
 }else{const d=D[i];R*=.95;G*=.915;B*=.86;if(d<=2.2){R=52;G=27;B=13}else for(const[p,a]of[[7,.55],[13,.4],[20,.27],[28,.16]])if(Math.abs(d-p-(n(x/9,y/9)-.5)*1.4)<1){R*=1-a;G*=1-a*.95;B*=1-a*.85}}
 let cr=0;for(const f of folds){const d=x-f[0]-(n(y/60,f[0])-.5)*7;cr+=Math.abs(d)<1.3?-.22:Math.abs(d)<12?(d>0?.075:-.075)*(1-Math.abs(d)/12):0}for(const f of fh){const d=y-f-(n(x/60,f)-.5)*7;cr+=Math.abs(d)<1.3?-.22:Math.abs(d)<12?(d>0?.075:-.075)*(1-Math.abs(d)/12):0}
 const ed=Math.min(x,y,W-x,H-y)/150,bu=.52+.48*Math.min(1,ed+st*.35);const stain=st>.66?1-(st-.66)*1.3:1;const m=(tone+cr)*stain;o[i*3]=Math.min(255,R*m*(.3+.7*bu));o[i*3+1]=Math.min(255,G*m*bu);o[i*3+2]=Math.min(255,B*m*bu*bu)}
await sharp(o,{raw:{width:W,height:H,channels:3}}).png({compressionLevel:2}).toFile(S+'paper.png');
const L=[];const by={};for(const p of w.provinces){const s=own(p);if(!St.has(s))continue;(by[s]??=[]).push(p)}for(const s in by){const a=by[s];if(a.length<40)continue;const xs=a.map(p=>p.x).sort((p,q)=>p-q),ys=a.map(p=>p.y).sort((p,q)=>p-q);L.push({t:St.get(s).name,x:(xs[0]+xs.at(-1))/2*W/8192,y:ys[ys.length>>1]*H/4672,w:(xs.at(-1)-xs[0])*W/8192,n:a.length})}
fs.writeFileSync(S+'labels.json',JSON.stringify(L));console.log(L.length)})()
