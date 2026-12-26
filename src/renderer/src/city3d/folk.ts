import * as T from 'three'
import binUrl from '../assets/folk/folk.bin?url'
import skinUrl from '../assets/folk/skin.webp'
import hairUrl from '../assets/folk/hair.webp'
import eyesUrl from '../assets/folk/eyes.webp'
import { shapeFolk, FOLK_BONES, type FolkShape } from './folkShape'
import type { Look } from './wardrobe'
import { Cloth } from './cloth'

/** Краски и сборка жителей на экране; фигуры считает folkShape.ts в отдельном потоке */
export interface FolkKit { skin: T.Material; hair: T.Material; cloth: T.Material; dispose: () => void }
let loading: Promise<FolkKit> | null = null, kit: FolkKit | null = null
export const folkKit = (): FolkKit | null => kit

const image = async (url: string): Promise<HTMLImageElement> => { const i = new Image(); i.src = url; await i.decode(); return i }
export function loadFolk(): Promise<FolkKit> {
  return (loading ??= (async () => {
    const [skin, hair, eyes] = await Promise.all([image(skinUrl), image(hairUrl), image(eyesUrl)])
    const small = window.matchMedia('(pointer: coarse)').matches ? 0.5 : 1
    const sheet = document.createElement('canvas')
    sheet.width = 2048 * small
    sheet.height = 2560 * small
    const g = sheet.getContext('2d')!
    g.drawImage(skin, 0, 0, 2048 * small, 2048 * small)
    g.drawImage(eyes, 0, 2048 * small, 2048 * small, 512 * small)
    const tex = (s: TexImageSource, srgb = true): T.Texture => {
      const t = new T.CanvasTexture(s as HTMLCanvasElement)
      t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace
      t.anisotropy = 4
      t.flipY = false
      return t
    }
    const hc = document.createElement('canvas')
    hc.width = hc.height = 2048 * small
    hc.getContext('2d')!.drawImage(hair, 0, 0, hc.width, hc.height)
    const weave = tex(weaveNormal(), false)
    weave.wrapS = weave.wrapT = T.RepeatWrapping
    const skinT = tex(sheet), hairT = tex(hc)
    kit = {
      skin: new T.MeshStandardMaterial({ map: skinT, vertexColors: true, roughness: 0.62, metalness: 0 }),
      hair: new T.MeshStandardMaterial({ map: hairT, vertexColors: true, roughness: 0.55, metalness: 0, alphaTest: 0.42, side: T.DoubleSide }),
      cloth: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, normalMap: weave, normalScale: new T.Vector2(0.22, 0.22), side: T.DoubleSide }),
      dispose() { for (const m of [this.skin, this.hair, this.cloth]) m.dispose(); skinT.dispose(); hairT.dispose(); weave.dispose() }
    }
    return kit
  })())
}

/** Полотно: переплетение нитей и мягкие заломы */
function weaveNormal(): HTMLCanvasElement {
  const n = 256, c = document.createElement('canvas'), h = new Float32Array(n * n)
  c.width = c.height = n
  const w = (v: number): number => (v * 2 * Math.PI) / n
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const over = ((x >> 2) + (y >> 2)) & 1
    h[y * n + x] = (over ? Math.sin(w(x * 32)) ** 2 : Math.sin(w(y * 32)) ** 2) * 0.32
      + 1.5 * Math.sin(w(x * 2) + 1.7 * Math.sin(w(y))) * Math.sin(w(y * 1) + 0.9 * Math.sin(w(x * 3))) + 0.8 * Math.sin(w(x * 3 + y * 2) + Math.sin(w(y * 2)))
  }
  const g = c.getContext('2d')!, d = g.createImageData(n, n), at = (x: number, y: number): number => h[((y + n) % n) * n + ((x + n) % n)]
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = at(x - 1, y) - at(x + 1, y), dy = at(x, y - 1) - at(x, y + 1), l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4
    d.data[i] = 128 + (dx / l) * 127; d.data[i + 1] = 128 + (dy / l) * 127; d.data[i + 2] = 128 + 127 / l; d.data[i + 3] = 255
  }
  g.putImageData(d, 0, 0)
  return c
}


// ---------- портной в отдельном потоке ----------
const bytes = (): Promise<ArrayBuffer> => new Promise((ok, no) => {
  // XHR, а не fetch: в приложении страница открыта с диска
  const x = new XMLHttpRequest()
  x.open('GET', new URL(binUrl, document.baseURI).href)
  x.responseType = 'arraybuffer'
  x.onload = () => (x.response ? ok(x.response as ArrayBuffer) : no(new Error('нет folk.bin')))
  x.onerror = () => no(new Error('нет folk.bin'))
  x.send()
})
type Job = (s: FolkShape | null) => void
let tailor: Promise<(l: Look, fine: boolean, done: Job) => void> | null = null
export function folkTailor(): Promise<(l: Look, fine: boolean, done: Job) => void> {
  return (tailor ??= (async () => {
    const buf = await bytes(), jobs = new Map<number, [Look, boolean, Job]>()
    let n = 0, w: Worker | null = null
    const here = (l: Look, fine: boolean, done: Job): void => { setTimeout(() => done(shapeFolk(l, fine, buf)), 0) }
    const fail = (): void => { w?.terminate(); w = null; for (const [l, f, d] of jobs.values()) here(l, f, d); jobs.clear() }
    try {
      w = new Worker(new URL('./folkWorker.ts', import.meta.url), { type: 'module' })
      w.onerror = fail
      w.onmessage = (e: MessageEvent<{ id: number; shape: FolkShape | null }>) => { const j = jobs.get(e.data.id); jobs.delete(e.data.id); j?.[2](e.data.shape) }
      w.postMessage({ buf })
    } catch { w = null }
    return (l, fine, done) => { if (!w) return here(l, fine, done); jobs.set(++n, [l, fine, done]); w.postMessage({ id: n, look: l, fine }) }
  })())
}

export interface Folk { mesh: T.SkinnedMesh; bones: Record<string, T.Bone>; J: Record<string, number[]>; hipY: number; height: number; fine: boolean; tris: number; cloths: Cloth[]; legR: number }
export function wearFolk(f: FolkShape, k: FolkKit): Folk {
  const { J, hipY, height } = f, geo = new T.BufferGeometry(), set = (n: string, a: T.TypedArray, w: number, norm = false): void => { geo.setAttribute(n, new T.BufferAttribute(a, w, norm)) }
  set('position', f.pos, 3); set('normal', f.nor, 3); set('uv', f.uv, 2); set('color', f.col, 3); set('skinIndex', f.si, 4); set('skinWeight', f.sw, 4, true)
  geo.setIndex(new T.BufferAttribute(f.idx, 1))
  for (const g of f.groups) geo.addGroup(...g)
  const mesh = new T.SkinnedMesh(geo, [k.skin, k.hair, k.cloth]), bones: Record<string, T.Bone> = {}
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, height / 2, 0), height * 0.8)
  const spot: Record<string, number[]> = { trunk: [0, hipY, 0], neck: J.neck, armL: J.shoulderL, foreL: J.elbowL, armR: J.shoulderR, foreR: J.elbowR, hipL: J.hipL, kneeL: J.kneeL, footL: J.ankleL, hipR: J.hipR, kneeR: J.kneeR, footR: J.ankleR }
  const parent: Record<string, string> = { neck: 'trunk', armL: 'trunk', armR: 'trunk', foreL: 'armL', foreR: 'armR', kneeL: 'hipL', kneeR: 'hipR', footL: 'kneeL', footR: 'kneeR' }
  for (const n of FOLK_BONES) { const b = (bones[n] = new T.Bone()), p = parent[n], o = p ? spot[p] : [0, 0, 0]; b.position.set(spot[n][0] - o[0], spot[n][1] - o[1], spot[n][2] - o[2]); (p ? bones[p] : mesh).add(b) }
  const free = new T.Bone(); mesh.add(free)
  mesh.updateMatrixWorld(true)
  mesh.bind(new T.Skeleton([...FOLK_BONES.map((n) => bones[n]), free]))
  const cloths = f.sheets.map((s) => { const c = new Cloth(s, f.hull); c.pivot = hipY; return c })
  mesh.castShadow = false // тень прохожего рисует city3dLife: общая карта теней неподвижна
  mesh.receiveShadow = true
  mesh.name = f.fine ? 'Житель вблизи' : 'Житель на улице'
  if (f.spear) {
    const spear = new T.Group()
    const paint = (g: T.BufferGeometry, hex: string): T.Mesh => { const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); const m = new T.Mesh(g, k.cloth); m.castShadow = true; return m }
    const pole = paint(new T.CylinderGeometry(0.014, 0.016, 2.1, 8), '#5a3f2a'), tip = paint(new T.ConeGeometry(0.028, 0.24, 4), '#b8c0c6')
    tip.scale.z = 0.35
    tip.position.y = 1.16
    spear.add(pole, tip)
    bones.foreL.add(spear)
    spear.position.set(J.wristL[0] - J.elbowL[0], J.wristL[1] - J.elbowL[1] - 0.075, J.wristL[2] - J.elbowL[2] + 0.02)
    spear.rotation.x = 1.22
  }
  return { mesh, bones, J, hipY, height, fine: f.fine, tris: f.idx.length / 3, cloths, legR: f.hull.leg[0] }
}
export function freeFolk(f: Folk): void { f.mesh.removeFromParent(); f.mesh.geometry.dispose(); f.mesh.skeleton.dispose(); f.mesh.traverse((o) => { if (o !== f.mesh && (o as T.Mesh).isMesh && !o.userData.shared) (o as T.Mesh).geometry.dispose() }) }
