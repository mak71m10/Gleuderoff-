import * as THREE from 'three'

export const weatherNames = { clear: 'Ясно', cloud: 'Пасмурно', fog: 'Туман', rain: 'Дождь', snow: 'Снег' }
export type Weather = keyof typeof weatherNames

/** В старых планах нет температур. Берём климатический пояс из регионального стиля. */
export function climate(style: string, country = ''): Weather[] {
  if (style === 'deep' || style === 'grotta') return []
  if (['jaka', 'ofir', 'nall', 'dctm', 'orda'].includes(style)) return ['clear', 'cloud', 'rain']
  const result: Weather[] = ['clear', 'cloud', 'fog', 'rain']
  if (['veka', 'kranz', 'norse', 'viking', 'alpine', 'chea', 'dwarf', 'gnome', 'styria', 'empire', 'garef', 'redan'].includes(style)
    || /Чеафарал|Фарволь|Горы Века|Высокогорн/.test(country)) result.push('snow')
  return result
}

export const cover: Record<Weather, number> = { clear: 0, cloud: .76, fog: .9, rain: 1, snow: .84 }

/** Зацикленная текстура облаков. Шум считается один раз, выборка общая для неба и отражений. */
export function cloudMap(random: () => number): THREE.DataTexture {
  const size = 128
  const pixels = new Uint8Array(size * size)
  for (let n = 4, weight = 113; n <= 64; n *= 2, weight *= .56) {
    const cells = Float32Array.from({ length: n * n }, random)
    const at = (i: number, j: number): number => cells[i % n + j % n * n]
    const fade = (v: number): number => v * v * (3 - 2 * v)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x * n / size, v = y * n / size, i = Math.floor(u), j = Math.floor(v)
      const a = fade(u - i), b = fade(v - j)
      pixels[y * size + x] += (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) * weight
        + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b * weight
    }
  }
  const map = new THREE.DataTexture(pixels, size, size, THREE.RedFormat)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipMapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export const cloudShader = `
  uniform sampler2D uClouds;
  uniform float uCover, uTime;
  uniform vec3 uCloudTint;
  vec3 cloudLayer(vec3 ray, vec3 base) {
    vec2 uv = ray.xz * (0.18 / max(0.10, ray.y + 0.06)) + vec2(uTime * 0.0016, 0.);
    float billow = texture2D(uClouds, uv).r;
    float density = smoothstep(0.49, 0.66, billow + uCover * 0.34);
    return mix(base, uCloudTint * (0.69 + billow * 0.48), density * smoothstep(0., 0.18, ray.y));
  }`

/** Один вызов рисования на осадки. Координаты в метрах относительно камеры, движение по времени. */
export function precipitation(scene: THREE.Scene, mobile: boolean, random: () => number, disposable: { dispose(): void }[]) {
  const count = mobile ? 560 : 1450
  const positions = new Float32Array(count * 6)
  for (let i = 0; i < positions.length; i += 6) {
    positions[i] = positions[i + 3] = random() * 32
    positions[i + 1] = positions[i + 4] = random() * 20
    positions[i + 2] = positions[i + 5] = random() * 32
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const uniforms = { time: { value: 0 }, snow: { value: 0 }, light: { value: 1 } }
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float time, snow;
      varying float alpha;
      void main(){
        float sway = sin(time * 1.4 + position.z);
        vec3 p = position + vec3(time * 1.7 + snow * sway, -time * mix(16., 1.8, snow), 0.);
        vec3 extent = vec3(32.,20.,32.);
        p = mod(p - cameraPosition, extent) - extent * 0.5;
        float tip = mod(float(gl_VertexID), 2.);
        p += tip * mix(vec3(0.046,-0.43,0.), vec3(0.021,-0.105,0.), snow);
        alpha = (1. - smoothstep(10.,16.,length(p))) * smoothstep(0.7,2.,length(p)) * mix(0.49,0.98,snow);
        gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float light;
      varying float alpha;
      void main() {
        gl_FragColor = vec4(vec3(.78,.87,1.) * light, alpha);
        #include <colorspace_fragment>
      }`
  })
  const drops = new THREE.LineSegments(geo, mat)
  drops.frustumCulled = drops.visible = false
  drops.renderOrder = 4
  scene.add(drops)
  disposable.push(geo, mat)
  return (weather: Weather, t: number, night: number): void => {
    drops.visible = weather === 'rain' || weather === 'snow'
    uniforms.time.value = t
    uniforms.snow.value = weather === 'snow' ? 1 : 0
    uniforms.light.value = 1 - .72 * night
  }
}
