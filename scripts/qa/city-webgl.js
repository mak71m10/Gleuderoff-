import * as T from 'three'
import { buildProceduralCity } from '../../src/renderer/src/city3d/index'
import { pixelsPerMeter } from '../../src/renderer/src/city3d'

const { fps, list } = JSON.parse(document.querySelector('#cases').textContent)
const status = document.querySelector('#status')
const print = text => { document.querySelector('pre').textContent += text + '\n' }
const canvas = document.querySelector('canvas')
const next = () => new Promise(resolve => requestAnimationFrame(resolve))
let interrupted = false
document.addEventListener('visibilitychange', () => { if (document.hidden) interrupted = true })
canvas.addEventListener('webglcontextlost', () => { interrupted = true })

function views(city, { plan, close }) {
  const [x, z] = city.center
  const y = city.heightAt(x, z), r = city.radius
  const k = pixelsPerMeter(plan)
  const center = ring => {
    let a = 0, b = 0
    for (let i = 0; i < ring.length - 2; i += 2) { a += ring[i]; b += ring[i + 1] }
    return [a, b].map(v => v / k / (ring.length / 2 - 1))
  }
  const [a, b] = plan.scene.squares.length ? center(plan.scene.squares[0]) : city.center
  let pos = city.spawn(), best = -Infinity
  for (const { r: line, w } of plan.scene.roads) {
    for (let i = 2; i < line.length; i += 2) for (let j = 0; j <= 5; j++) {
      const u = T.MathUtils.lerp(line[i - 2], line[i], j / 5) / k
      const v = T.MathUtils.lerp(line[i - 1], line[i + 1], j / 5) / k
      const d = Math.hypot(u - a, v - b)
      if (d < 14 || d > 63 || !city.walkable(u, v)) continue
      let score = w / k - Math.abs(d - 32) * 0.45
      for (let f = 0.1; f < 0.91; f += 0.1) if (!city.walkable(u + (a - u) * f, v + (b - v) * f)) score -= 12
      if (score > best) { best = score; pos = [u, v] }
    }
  }
  const shots = [
    ['Обзор', [x + r * 0.42, y + r * 1.65, z + r], [x, y, z]],
    ['Улица', [pos[0], city.heightAt(...pos) + 1.68, pos[1]], [a, city.heightAt(a, b) + 5.6, b]]
  ]
  if (close) for (const { name, b: index } of plan.landmarks) {
    const [u, v] = center(plan.buildings[index].slice(2)), h = city.heightAt(u, v)
    shots.push([name, [u + 12, h + 38, v + 32], [u, h + 6, v]])
  }
  return shots
}

async function run() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  const gl = renderer.getContext()
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const scale = fps ? Math.min(devicePixelRatio, 1.15) : 1
  renderer.setSize(fps ? innerWidth * scale : 915, fps ? innerHeight * scale : 412, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  const cam = new T.PerspectiveCamera(58, canvas.width / canvas.height, 0.25, 12000)
  print(navigator.userAgent)
  print([gl.getParameter(gl.VERSION), debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
    canvas.width + '×' + canvas.height].filter(Boolean).join(' · '))
  const check = () => {
    if (interrupted || gl.isContextLost()) throw Error('Страница была скрыта или потерян контекст. Повторите прогон.')
    const error = gl.getError()
    if (error) throw Error('WebGL ' + error)
  }
  renderer.debug.onShaderError = () => { throw Error('Ошибка компиляции шейдера') }
  for (const item of list) {
    status.textContent = 'Строю город · ' + item.name
    await next()
    const city = buildProceduralCity(item.plan, item.id, { ...item.opts, mobile: true, maxTexture: renderer.capabilities.maxTextureSize })
    print([item.name, item.plan.buildings.length + ' зданий', ...item.issues].join(' · '))
    for (const [view, eye, aim] of views(city, item)) for (const hour of [15, 23]) {
      const title = [item.name, view, hour + ' ч'].join(' · ')
      status.textContent = title
      const street = view === 'Улица'
      const focus = new T.Vector3(...(street ? eye : aim))
      focus.y = street ? 0 : 99
      cam.position.set(...eye)
      cam.lookAt(...aim)
      const light = () => {
        city.setTime(hour, focus)
        renderer.toneMappingExposure = city.exposure()
        renderer.shadowMap.needsUpdate = true
      }
      light()
      const draw = (t, dt) => {
        if (city.takeDirty()) light()
        cam.updateMatrixWorld()
        city.tick(Math.min(dt / 1000, 0.08), t / 1000, cam)
        renderer.render(city.scene, cam)
      }
      if (fps) {
        const times = []
        const base = cam.quaternion.clone()
        let last = await next(), start = last, warmed = false
        while (!warmed || last - start < 15000) {
          const now = await next()
          if (interrupted) check()
          if (warmed) times.push(now - last)
          cam.quaternion.copy(base)
          cam.rotateY(0.35 * Math.sin((now - start) / 1200))
          draw(now, now - last)
          last = now
          if (!warmed && now - start >= 3000) { check(); warmed = true; start = now }
        }
        check()
        const avg = 1000 * times.length / (last - start)
        const p95 = times.sort((a, b) => a - b)[Math.ceil(times.length * 0.95) - 1]
        print(title + ' · ' + avg.toFixed(2) + ' FPS · p95 ' + p95.toFixed(1) + ' мс · ' + times.length + ' кадров')
      } else {
        for (let i = 0; i < 10; i++) draw(120000 + i * 50, 50)
        check()
        const fig = document.createElement('figure'), image = new Image(), link = document.createElement('a')
        image.src = canvas.toDataURL('image/jpeg', 0.94)
        link.href = image.src
        link.download = item.id + '-' + view + '-' + hour + '.jpg'
        link.append(image)
        fig.append(link, title)
        document.querySelector('section').append(fig)
        await next()
      }
    }
    const diag = city.getDiagnostics(renderer, cam.position)
    if (diag.errors.length) print(diag.errors.join('\n'))
    city.dispose()
    renderer.renderLists.dispose()
  }
  renderer.dispose()
  canvas.hidden = true
  status.textContent = fps ? 'Замер завершён' : 'Кадров получено · ' + document.querySelectorAll('figure').length
}

document.querySelector('button').onclick = event => {
  event.target.disabled = true
  interrupted = false
  run().catch(error => { status.textContent = 'Проверка прервана · ' + error.message })
}
