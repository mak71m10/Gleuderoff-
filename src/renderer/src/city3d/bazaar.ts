import * as T from 'three'
import { Bucket } from '../city3d'

type Stock = 'bread' | 'fish' | 'bolts' | 'wine' | 'metal' | 'fruit' | 'herbs' | 'timber' | 'salt'
const localStock: Record<string, Stock> = {
  fish: 'fish', salt: 'salt', furs: 'bolts', grain: 'bread', wood: 'timber',
  reagents: 'herbs', iron: 'metal', silver: 'metal', luxury: 'bolts',
  copper: 'metal', wine: 'wine'
}
const exportsByName: [RegExp, Stock][] = [
  [/хлеб|зерн|пшениц|мук/, 'bread'], [/рыб|улов|морепродукт/, 'fish'],
  [/ткан|ш[её]лк|шерст|кож|мех|сукн/, 'bolts'], [/вин[оа]|виноград|пив/, 'wine'],
  [/желез|рудник|мед[ьи]|серебр|стал[ьи]|литейн/, 'metal'], [/фрукт|финик|плод|яблок|сад[ыо]/, 'fruit'],
  [/пряно|трав|зель|реагент|ча[йя]/, 'herbs'], [/древес|лес|бр[её]вн/, 'timber'], [/сол[ьи]/, 'salt']
]
export function marketStock(good = '', economy = ''): Stock[] {
  const stock = new Set<Stock>()
  if (Object.hasOwn(localStock, good)) stock.add(localStock[good])
  for (const [pattern, type] of exportsByName) if (pattern.test(economy.toLowerCase())) stock.add(type)
  if (stock.size < 2) { stock.add('bread'); stock.add('fruit') }
  return [...stock]
}

// На вогнутой площади центр кольца иногда попадает внутрь ратуши.
// Идём от длинных рёбер внутрь площади, продавец стоит со стороны края.
export function* stallRows(r: [number,number][], area: number): Generator<[number,number,number,number]> {
  const edges = r.map(([x,z],i) => {
    const [u,v] = r[(i+1)%r.length]
    const len = Math.hypot(u-x,v-z)
    return { x,z,len, tx:(u-x)/(len || 1), tz:(v-z)/(len || 1) }
  }).filter(e => e.len >= 5).sort((a,b) => b.len-a.len)
  for (const offset of [2.4,4.7,7.8]) for (const {x,z,len,tx,tz} of edges) {
    const dx = tz*Math.sign(area), dz = -tx*Math.sign(area)
    const n = Math.min(7,Math.floor((len-1)/3.85))
    for (let j = 0; j < n; j++) {
      const along = len/2 + (j-(n-1)/2)*3.85
      yield [x+tx*along-dx*offset,z+tz*along-dz*offset,dx,dz]
    }
  }
}

export interface Site { x: number; y: number; z: number; a: number; color?: string }
export interface StallSite extends Site { stock: Stock }
const oak = '#744128', rim = '#c28a4f', iron = '#393338', linen = '#ffe5ae'
function stall(b: Bucket): void {
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) b.box(s * 1.24, -.25, t * .46, .09, 2.64, .09, oak)
    b.box(s * 1.24, 2.29, -.17, .1, .09, 2.25, rim)
  }
  b.box(0, -.26, 0, 2.46, 1.07, .88, oak)
  b.box(0, .8, 0, 2.72, .09, 1.08, rim)
  for (const h of [.09, .65]) b.box(0, h, .45, 2.45, .08, .04, rim)
  for (const z of [-1.22, .9]) b.box(0, 2.29, z, 2.93, .078, .08, oak)
}
// Полотнища разделены по цвету, одна геометрия на все рынки.
function awning(b: Bucket, stripe: number): void {
  for (let i = stripe; i < 9; i += 2) {
    const x = (i - 4.5) * .34, u = x + .34
    for (const [z, y, v, h] of [[-1.29,2.38,-.16,2.77],[-.16,2.77,.99,2.38],[.99,2.38,1,2.22]]) {
      b.quad([x,y,z],[x,h,v],[u,h,v],[u,y,z], '#ffffff')
    }
    b.tri([x,2.22,1],[x+.17,2.105,1.01],[u,2.22,1], '#ffffff')
  }
}
function stockModel(b: Bucket, stock: Stock): void {
  for (let i = -1; i <= 1; i++) {
    const x = .75 * i
    for (const s of [-1,1]) {
      b.box(x,.89,s*.39,.71,.12,.04,rim)
      b.box(x+s*.335,.89,0,.04,.155,.75,oak)
    }
    if (stock === 'bolts' || stock === 'timber' || stock === 'metal') {
      for (let j = 0; j < 4; j++) {
        const color = stock === 'bolts' ? ['#387988','#af4234','#dfae50','#5d4667'][j] : stock === 'timber' ? rim : ['#7d7a76','#a96841','#dbcfb6'][i+1]
        b.box(x,.89+j*.101,0,.55,.102,.63,color,j*.075)
        if (stock === 'timber' && j === 0) for (const side of [-1,1]) b.box(x+side*.176,.89,.316,.044,.41,.031,oak)
        if (stock === 'bolts') b.box(x,.902+j*.101,.29,.49,.06,.105,linen,j*.075)
      }
    } else if (stock === 'wine' || stock === 'herbs') {
      for (const s of [-1,1]) for (const t of [-1,1]) {
        const c = ['#904437','#c07444','#446764'][i+1], u = x+s*.15, v = t*.17
        b.cyl(u,.89,v,.109,.21,7,c,.146)
        b.cyl(u,1.1,v,.146,.11,7,c,.075)
        b.cyl(u,1.21,v,.072,.113,7,linen,.081)
        if (stock === 'herbs') for (const k of [-1,0,1]) b.cyl(u+k*.059,1.32,v,.06,.21-Math.abs(k)*.06,4,'#598241',.009)
      }
    } else if (stock === 'fish') {
      for (let j = -1; j <= 1; j++) {
        const v = j*.218
        b.cyl(x,.9,v,.078,.088,7,'#96bbc5',.045)
        b.box(x,.913,v,.4,.064,.139,'#b7d3d8')
        b.tri([x+.13,.942,v],[x+.316,.975,v-.093],[x+.316,.975,v+.093],'#4c7887')
        b.cyl(x-.134,.977,v,.021,.013,5,iron)
      }
    } else {
      const bread = stock === 'bread', c = bread ? '#eaac4b' : stock === 'salt' ? '#e5ddd0' : ['#b52f20','#a6b63c','#ff9d24'][i+1]
      for (let j = 0; j < 10; j++) {
        const u = x + (j < 9 ? j%3-1 : 0)*.196, v = j < 9 ? (Math.floor(j/3)-1)*.201 : 0
        b.cyl(u,j < 9 ? .932 : 1.095,v,.108,.142,6,c,.055)
      }
    }
  }
}
function sign(b: Bucket, tailor: boolean): void {
  b.box(0,.84,.68,.074,.075,1.5,iron)
  b.box(0,.38,.04,.15,.65,.1,iron)
  for (const z of [.48,1.14]) b.box(0,.44,z,.036,.43,.036,iron)
  b.box(0,-.17,.81,.119,.75,.98,oak)
  b.box(0,-.118,.81,.127,.65,.88,'#234144')
  if (tailor) {
    // Катушка и нить у портного.
    b.box(0,.044,.81,.141,.32,.31,'#d58448')
    for (const y of [.013,.36]) b.box(0,y,.81,.148,.046,.48,linen)
    for (let i=0; i<4; i++) b.box(0,.09+i*.07,.81,.15,.026,.325,linen)
    return
  }
  // Золотая кружка на двух сторонах доски.
  b.box(0,.015,.755,.14,.356,.32,'#ecad41')
  b.box(0,.35,.755,.145,.058,.381,linen)
  for (const h of [.073,.26]) b.box(0,h,.99,.14,.035,.16,'#ecad41')
  b.box(0,.073,1.067,.14,.22,.038,'#ecad41')
}
function clothesline(b: Bucket): void {
  for (const s of [-1,1]) b.box(s*2,-.06,.31,.061,.14,.83,oak)
  for (let j = 0; j < 6; j++) {
    const x = (j-3)*2/3, u = x+2/3, h = .046*x*x-.2, k = .046*u*u-.2
    b.quad([x,h,.7],[u,k,.7],[u,k+.027,.7],[x,h+.027,.7],oak)
    const v = h-.64-(j%3)*.153, c = [linen,'#a8b7b2','#bb624b','#f4e3ba'][j%4]
    b.quad([x+.06,h,.7],[x+.09,v,.85],[u-.045,v+.053,.84],[u-.06,k,.7],c)
  }
}
function barrel(b: Bucket): void {
  b.cyl(0,-.09,0,.31,.52,10,oak,.366)
  b.cyl(0,.43,0,.366,.46,10,rim,.31)
  for (const h of [.09,.42,.71]) b.cyl(0,h,0,h === .42 ? .377 : .355,.053,10,iron)
  b.cyl(0,.891,0,.26,.01,10,oak)
}

export function bazaar(scene: T.Scene, mobile: boolean, stalls: StallSite[], signs: Site[], lines: Site[], barrels: Site[]) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const groups: { mesh: T.InstancedMesh; sites: Site[]; limit: number; goods: boolean; tint: boolean }[] = []
  function batch(name: string, sites: Site[], range: number, draw: (b: Bucket) => void, tint = false, goods = false) {
    if (!sites.length) return
    const bucket = new Bucket()
    draw(bucket)
    const mesh = new T.InstancedMesh(bucket.geometry()!, mat, sites.length)
    mesh.name = name
    mesh.castShadow = !goods
    mesh.frustumCulled = false
    mesh.count = 0
    scene.add(mesh)
    groups.push({ mesh, sites, limit: (range * (mobile ? .66 : 1)) ** 2, goods, tint })
  }
  batch('Прилавки', stalls, 380, stall)
  batch('Навесы', stalls, 380, b => awning(b, 0), true)
  batch('Полосы навесов', stalls.map(s => ({ ...s, color: linen })), 380, b => awning(b, 1), true)
  for (const stock of new Set(stalls.map(s => s.stock))) {
    batch('Товар ' + stock, stalls.filter(s => s.stock === stock), 69, b => stockModel(b, stock), false, true)
  }
  batch('Кружки', signs.filter((_,i) => i%2), 95, b => sign(b,false))
  batch('Катушки', signs.filter((_,i) => !(i%2)), 95, b => sign(b,true))
  batch('Бельё', lines, 95, clothesline)
  batch('Бочки', barrels, 57, barrel)
  const last = new T.Vector3(Infinity,0,0), m = new T.Matrix4(), color = new T.Color()
  let closed = false
  return {
    update(camera: T.Vector3, night: number) {
      if (camera.distanceToSquared(last) < 4 && closed === (night > .55)) return false
      last.copy(camera)
      closed = night > .55
      let dirty = false
      for (const { mesh, sites, limit, goods, tint } of groups) {
        let n = 0
        if (!goods || !closed) for (const s of sites) {
          if ((s.x-camera.x)**2 + (s.y-camera.y)**2 + (s.z-camera.z)**2 > limit) continue
          mesh.setMatrixAt(n, m.makeRotationY(s.a).setPosition(s.x,s.y,s.z))
          if (tint) mesh.setColorAt(n, color.set(s.color!))
          n++
        }
        if (mesh.count !== n && mesh.castShadow) dirty = true
        mesh.count = n
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
      return dirty
    },
    dispose() {
      for (const { mesh } of groups) { scene.remove(mesh); mesh.geometry.dispose(); mesh.dispose() }
      mat.dispose()
    }
  }
}
