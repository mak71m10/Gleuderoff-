import * as THREE from 'three'

/**
 * Трава отдельными травинками. Корень берёт цвет прямо с холста земли, поэтому нижнего края у кустика не видно,
 * а к границе круга травинки плавно становятся ниже и сливаются с землёй: место, где трава кончается, не читается.
 * На дороге, мостовой и пашне земля не зелёная, и травинка там не вырастает.
 */
export interface Meadow {
  scene: THREE.Scene
  disposable: { dispose: () => void }[]
  mobile: boolean
  wind: { value: number }
  /** холст земли и его угол с размером в метрах */
  soil: THREE.Texture
  origin: [number, number]
  extent: [number, number]
  grain: THREE.Texture
  /** высота земли там, где может расти трава, иначе -1 */
  at: (x: number, z: number) => number
  height: (x: number, z: number) => number
}
const random = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

export function meadow({ scene, disposable, mobile, wind, soil, origin, extent, grain, at, height }: Meadow): { tick: (eye: THREE.Vector3) => void } {
  const ring = (step: number, reach: number, blades: number, segments: number, wide: number, flowers: number, seed: number): ((eye: THREE.Vector3) => void) => {
    const r = random(seed), root: number[] = [], blade: number[] = [], extra: number[] = [], index: number[] = []
    const vertex = (x: number, z: number, side: number, t: number, a: number, h: number, bloom: number, tone: number): number => { root.push(x, 0, z); blade.push(side, t, a, h); extra.push(bloom, tone); return root.length / 3 - 1 }
    for (let i = 0; i < blades; i++) {
      // травинки растут кучками: треть собрана у трёх середин
      const c = i % 3, x = c ? Math.cos(c * 2.4) * 0.26 + (r() - 0.5) * 0.34 : r() - 0.5, z = c ? Math.sin(c * 2.4) * 0.26 + (r() - 0.5) * 0.34 : r() - 0.5, a = r() * 6.283, h = r(), tone = r()
      let left = vertex(x, z, -1, 0, a, h, 0, tone), right = vertex(x, z, 1, 0, a, h, 0, tone)
      for (let s = 1; s < segments; s++) { const t = s / segments, p = vertex(x, z, -1, t, a, h, 0, tone), q = vertex(x, z, 1, t, a, h, 0, tone); index.push(left, right, q, left, q, p); left = p; right = q }
      index.push(left, right, vertex(x, z, 0, 1, a, h, 0, tone))
    }
    for (let i = 0; i < flowers; i++) {
      const x = r() - 0.5, z = r() - 0.5, a = r() * 6.283, h = 0.75 + r() * 0.3, v = [[-0.87, 0.75], [0, -0.25], [0.87, 0.75], [-0.87, 0.2], [0.87, 0.2], [0, 1.2]].map(([s, t]) => vertex(x, z, s, t, a, h, 1, i / flowers))
      index.push(...v)
    }
    const N = Math.ceil((reach * 2) / step), spot = new Float32Array(N * N * 4), tilt = new Float32Array(N * N * 2), geo = new THREE.InstancedBufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(root, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(root.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    geo.setAttribute('aBlade', new THREE.Float32BufferAttribute(blade, 4)); geo.setAttribute('aExtra', new THREE.Float32BufferAttribute(extra, 2)); geo.setIndex(index)
    const spots = new THREE.InstancedBufferAttribute(spot, 4), tilts = new THREE.InstancedBufferAttribute(tilt, 2)
    spots.setUsage(THREE.DynamicDrawUsage); tilts.setUsage(THREE.DynamicDrawUsage)
    geo.setAttribute('aSpot', spots); geo.setAttribute('aTilt', tilts); geo.instanceCount = N * N
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true })
    geo.setAttribute('color', new THREE.Float32BufferAttribute(root.map(() => 1), 3))
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uWind: wind, uSoil: { value: soil }, uSoilGrain: { value: grain }, uOrigin: { value: new THREE.Vector2(...origin) }, uExtent: { value: new THREE.Vector2(...extent) } })
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 aBlade, aSpot; attribute vec2 aExtra, aTilt;
          uniform float uWind; uniform sampler2D uSoil, uSoilGrain; uniform vec2 uOrigin, uExtent;`)
        .replace('#include <color_vertex>', `
          float spin = aSpot.w * 6.283, cs = cos(spin), sn = sin(spin), patchSize = ${(step * 1.25).toFixed(3)};
          vec2 off = vec2(position.x * cs - position.z * sn, position.x * sn + position.z * cs) * patchSize;
          vec3 world = vec3(aSpot.x + off.x, aSpot.y + dot(aTilt, off), aSpot.z + off.y);
          vec2 sv = (world.xz - uOrigin) / uExtent;
          vec4 soil = textureLod(uSoil, vec2(sv.x, 1.0 - sv.y), 0.0);
          float away = distance(cameraPosition, world), reach = ${reach.toFixed(1)};
          float grow = step(0.0, aSpot.w) * smoothstep(0.012, 0.05, soil.g - soil.r) * smoothstep(0.96, 0.995, soil.a) * (1.0 - smoothstep(reach * 0.45, reach * 0.94, away));
          // высокий луг и стриженые прогалины
          float lush = textureLod(uSoilGrain, world.xz * 0.0063, 3.0).r * 0.5 + textureLod(uSoilGrain, world.xz * 0.021 + 0.3, 2.0).r * 0.5;
          float tall = mix(0.13, 0.54, smoothstep(0.42, 0.58, lush)) * (0.45 + 0.85 * aBlade.w * aBlade.w + 0.25 * aSpot.w);
          float t = aBlade.y, bend = t * t, bloom = aExtra.x;
          vec3 look = normalize(cameraPosition - world), across = normalize(vec3(look.z, 0.0, -look.x) + 0.55 * vec3(cos(aBlade.z), 0.0, sin(aBlade.z)));
          float gust = sin(uWind * 1.3 + world.x * 0.11 + world.z * 0.07) + 0.4 * sin(uWind * 3.1 + world.x * 0.6 + aBlade.z);
          vec3 lean = vec3(cos(aBlade.z + spin), 0.0, sin(aBlade.z + spin)) * (0.25 + 0.5 * aExtra.y) * tall + vec3(0.16, 0.0, 0.1) * gust * tall;
          float width = ${wide.toFixed(3)} * (1.0 - t * 0.75) * (1.0 + away * 0.018);
          float m1 = texture2D(uSoilGrain, world.xz * 0.0021 + 0.13).r * 0.6 + texture2D(uSoilGrain, world.xz * 0.0063).r * 0.4, m2 = texture2D(uSoilGrain, world.xz * 0.017 + 0.4).r;
          float dry = smoothstep(0.44, 0.6, m1 * 0.75 + m2 * 0.25);
          vec3 base = soil.rgb * mix(vec3(0.88, 0.92, 0.96), vec3(1.36, 1.02, 0.9), dry) * (0.86 + 0.3 * m2) * 0.93;
          vec3 tip = base * mix(vec3(1.32, 1.3, 0.95), vec3(1.75, 1.5, 1.0), step(0.86, aExtra.y)) * (0.86 + 0.3 * aExtra.y);
          vColor.xyz = mix(base * 0.86, mix(tip, base, smoothstep(reach * 0.35, reach * 0.9, away)), smoothstep(0.0, 0.8, t));
          if (bloom > 0.5) {
            float bed = smoothstep(0.55, 0.6, textureLod(uSoilGrain, world.xz * 0.034 + 0.6, 1.0).r);
            grow *= bed; tall = max(tall, 0.22);
            world += vec3(0.0, tall * aBlade.w * grow, 0.0) + (vec3(look.z, 0.0, -look.x) * aBlade.x * 0.036 + vec3(0.0, 1.0, 0.0) * (t - 0.5) * 0.062) * grow + lean * 0.4 * grow;
            vColor.xyz = fract(aSpot.w * 7.0) < 0.4 ? vec3(0.9, 0.88, 0.8) : fract(aSpot.w * 7.0) < 0.75 ? vec3(0.86, 0.62, 0.1) : vec3(0.42, 0.3, 0.72);
          } else world += (across * aBlade.x * width + lean * bend) * step(0.02, grow) + vec3(0.0, (t * tall * (1.0 - 0.3 * bend)) * grow - 0.02, 0.0);
          if (grow < 0.02) world = vec3(aSpot.x, -50.0, aSpot.z);`)
        .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalize(mat3(viewMatrix) * normalize(vec3(-aTilt.x, 1.0, -aTilt.y)));')
        .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(world, 1.0); gl_Position = projectionMatrix * mvPosition;')
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(world, 1.0);')
      // обе стороны травинки освещены как земля под ней
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
    }
    const mesh = new THREE.Mesh(geo, mat)
    mesh.name = 'Травинки'; mesh.frustumCulled = false; mesh.receiveShadow = true
    scene.add(mesh); disposable.push(geo, mat)
    const hash = (i: number, j: number, k: number): number => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v) }
    // место в круге закреплено за клеткой земли: при движении пересчитываются только новые клетки
    const mod = (a: number): number => ((a % N) + N) % N, who = new Int32Array(N * N * 2).fill(1 << 30)
    let ci = 1e9, cj = 1e9
    return (eye) => {
      mesh.visible = eye.y - height(eye.x, eye.z) < reach
      const i0 = Math.round(eye.x / step), j0 = Math.round(eye.z / step)
      if (!mesh.visible || (Math.abs(i0 - ci) < 2 && Math.abs(j0 - cj) < 2)) return
      ci = i0; cj = j0
      let fresh = 0
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
        const i = i0 - (N >> 1) + a, j = j0 - (N >> 1) + b, s = mod(i) * N + mod(j)
        if (who[s * 2] === i && who[s * 2 + 1] === j) continue
        who[s * 2] = i; who[s * 2 + 1] = j; fresh++
        const x = (i + hash(i, j, 1) * 0.6) * step, z = (j + hash(i, j, 2) * 0.6) * step, y = at(x, z)
        spot[s * 4] = x; spot[s * 4 + 1] = y; spot[s * 4 + 2] = z; spot[s * 4 + 3] = y < 0 ? -1 : hash(i, j, 3)
        if (y >= 0) { tilt[s * 2] = height(x + 0.5, z) - height(x - 0.5, z); tilt[s * 2 + 1] = height(x, z + 0.5) - height(x, z - 0.5) }
      }
      if (fresh) { spots.needsUpdate = true; tilts.needsUpdate = true }
    }
  }
  const rings = mobile ? [ring(0.85, 13, 26, 2, 0.017, 0, 4), ring(1.7, 48, 9, 1, 0.034, 0, 9)] : [ring(0.8, 27, 40, 2, 0.013, 7, 4), ring(1.5, 118, 13, 1, 0.026, 0, 9)]
  return { tick: (eye) => { for (const q of rings) q(eye) } }
}
