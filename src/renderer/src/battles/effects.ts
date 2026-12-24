import * as T from 'three'
import type { Heraldry } from '../types'

/** Дым, огонь, пыль, стрелы и знамёна боя */
export function createPuffs(scene: T.Scene, max: number, glow: boolean) {
  const quad = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry()
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv)
  const spot = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4), dye = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4)
  spot.setUsage(T.DynamicDrawUsage); dye.setUsage(T.DynamicDrawUsage)
  g.setAttribute('aSpot', spot); g.setAttribute('aDye', dye)
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: glow ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: `attribute vec4 aSpot, aDye; varying vec2 vUv; varying vec4 vDye; varying float vSeed;
      void main(){ vUv = uv; vDye = aDye; vSeed = fract(aSpot.x * 3.17 + aSpot.z * 1.31 + float(gl_InstanceID) * .618);
        float a = ${glow ? '(vSeed - .5) * .5' : 'vSeed * 6.28'}; vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * aSpot.w * ${glow ? 'vec2(.62, 1.25)' : 'vec2(1.)'};
        gl_Position = projectionMatrix * (viewMatrix * vec4(aSpot.xyz, 1.) + vec4(p, 0., 0.)); }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vDye; varying float vSeed;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
      void main(){ vec2 q = vUv - .5; float r = length(q) * 2.; float k = n(vUv * 4. + vSeed * 40.) * .62 + n(vUv * 9. + vSeed * 17.) * .38;
        ${glow ? 'float y = vUv.y; float w = 1. - smoothstep(.12, .5, abs(q.x) * (1. + y * 1.4)); float a = w * smoothstep(0., .16, y) * (1. - smoothstep(.35, 1., y + (k - .5) * .5));' : 'float a = smoothstep(1., .15, r + (k - .5) * .9);'}
        a *= vDye.a; if (a < .004) discard; gl_FragColor = vec4(vDye.rgb * (.72 + k * .5), a);
        #include <colorspace_fragment>
      }`
  })
  const m = new T.Mesh(g, mat)
  m.frustumCulled = false; m.renderOrder = glow ? 6 : 5
  scene.add(m)
  let n = 0
  return {
    start() { n = 0 },
    add(x: number, y: number, z: number, size: number, r: number, gr: number, b: number, a: number) { if (n >= max || a <= 0) return; spot.setXYZW(n, x, y, z, size); dye.setXYZW(n++, r, gr, b, a) },
    end() { g.instanceCount = n; m.visible = n > 0; spot.needsUpdate = dye.needsUpdate = true },
    dispose() { scene.remove(m); g.dispose(); quad.dispose(); mat.dispose() }
  }
}
export type Puffs = ReturnType<typeof createPuffs>

/** Знамя с настоящим гербом стороны: древко несёт боец, полотнище полощется */
export function createBanner(scene: T.Scene, heraldry: Heraldry | undefined, color: string, max = 6) {
  const pole = new T.InstancedMesh(new T.CylinderGeometry(0.022, 0.028, 3.5, 7).translate(0, 1.75, 0), new T.MeshStandardMaterial({ color: '#6b4a2e', roughness: 0.8 }), max)
  const g = new T.PlaneGeometry(1.75, 1.15, 16, 6).translate(0.9, 2.86, 0), time = { value: 0 }
  const dye = new T.MeshStandardMaterial({ color, side: T.DoubleSide, roughness: 0.85 })
  dye.onBeforeCompile = (s) => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', 'vec3 transformed = position; { float w = position.x * .16; transformed.z += w * sin(position.x * 4.2 - uT * 5.5 + position.y * .9); transformed.y -= position.x * position.x * .05; }') }
  dye.customProgramCacheKey = () => 'знамя'
  const cloth = new T.InstancedMesh(g, dye, max)
  let dead = false
  if (heraldry) void import('../city3d/flagImage').then(async ({ flagImage }) => { const i = await flagImage(heraldry); if (!i || dead) return; dye.map = new T.Texture(i); dye.map.colorSpace = T.SRGBColorSpace; dye.map.needsUpdate = true; dye.color.set('#fff'); dye.needsUpdate = true }).catch(() => undefined)
  for (const m of [pole, cloth]) { m.castShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m) }
  const o = new T.Object3D()
  return {
    show(list: { x: number; y: number; z: number; lean: number; a: number }[], t: number) {
      time.value = t
      pole.count = cloth.count = Math.min(max, list.length)
      list.slice(0, max).forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.set(q.lean, q.a, 0, 'YXZ'); o.updateMatrix(); pole.setMatrixAt(i, o.matrix); cloth.setMatrixAt(i, o.matrix) })
      pole.instanceMatrix.needsUpdate = cloth.instanceMatrix.needsUpdate = true
    },
    dispose() { dead = true; dye.map?.dispose(); for (const m of [pole, cloth]) { scene.remove(m); m.dispose(); m.geometry.dispose(); (m.material as T.Material).dispose() } }
  }
}

/** Общая окраска вершин для собранных вручную моделей */
export function dyed(g: T.BufferGeometry, hex: string): T.BufferGeometry {
  const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new T.BufferAttribute(a, 3))
  if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2))
  return g
}

/** Тело из колец вдоль оси z: гладкое, с общими нормалями. [z, y, полуширина, полувысота] */
export function hoops(rings: [number, number, number, number][], n: number, hex: string, x = 0): T.BufferGeometry {
  const p: number[] = [], idx: number[] = []
  for (const [z, y, w, h] of rings) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; p.push(x + Math.sin(a) * w, y + Math.cos(a) * h, z) }
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n); idx.push(a, a + n, b, b, a + n, b + n) }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals()
  return dyed(g, hex)
}
