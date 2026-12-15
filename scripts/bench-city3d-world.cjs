// node_modules/.bin/electron scripts/bench-city3d-world.cjs <новая папка> [slug ...]
// Снимки и счётчики для задачи 58. Программный WebGL 2, без открытия интерфейса и без записи мира.
const { app, BrowserWindow } = require('electron')
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs')
const { resolve, join } = require('node:path')
const { buildSync } = require('esbuild')

const [folder, ...filter] = process.argv.slice(process.argv.findIndex(arg => arg.endsWith('bench-city3d-world.cjs')) + 1)
if (!folder) throw Error('Укажите новую папку для результатов')
const dir = resolve(folder)
mkdirSync(dir)
app.setPath('userData', join(dir, 'profile'))
app.commandLine.appendSwitch('use-angle', 'swiftshader')
app.commandLine.appendSwitch('enable-unsafe-swiftshader')
const cases = [
  ['holtsshtein', 'Горы Века', 16, 'cloud'],
  ['shtainervedel', 'Империя'],
  ['kaslifan', 'Джака'],
  ['tyanyan', 'Дзань Цинь', 19.25],
  ['laelaste', 'Эльфборн', 15, 'rain'],
  ['azgkar', 'Фарвольская лига', 13, 'fog'],
  ['frosedalen', 'Республика Чеафарал', 14, 'snow'],
  ['vaneel', 'Крайдонианская Лига', 19.1],
  ['moniko', 'Королевство Норонадо'],
  ['varutamura', 'Одзукава'],
  ['targuzruk', 'Дрофтарруг', 21],
  ['hazkaran', 'Офир'],
  ['hausser', 'Империя']
]

// Весь код этой функции выполняется в изолированном окне без доступа к Node.
function render(plan, opts, hour = 15, weather = 'clear') {
  const { T, buildCity, pixelsPerMeter, renderer } = window
  const gl = renderer.getContext()
  const city = buildCity(plan, 'map-city-' + opts.slug, {
    ...opts, mobile: true, maxTexture: renderer.capabilities.maxTextureSize, places: []
  })
  const cam = new T.PerspectiveCamera(58, 960 / 540, .25, 12000)
  const [cx, cz] = city.center, r = city.radius
  const target = new T.Vector3(cx, city.heightAt(cx, cz), cz)
  const fixed = opts.slug === 'hausser'
  const pixel = new Uint8Array(4)
  function shot(focus, frames = fixed ? 12 : 4) {
    city.setTime(hour, focus, weather, true)
    renderer.toneMappingExposure = city.exposure()
    renderer.shadowMap.needsUpdate = true
    let start
    for (let i = 0; i < frames + 5; i++) {
      if (i === 5) start = performance.now()
      city.tick(1 / 30, 120 + i / 30, cam)
      if (city.takeDirty()) renderer.shadowMap.needsUpdate = true
      renderer.render(city.scene, cam)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      if (gl.isContextLost() || gl.getError()) throw Error('Сбой WebGL')
    }
    const fps = +(frames * 1000 / (performance.now() - start)).toFixed(2)
    const { triangles, calls, lines } = renderer.info.render
    const view = [...cam.position.toArray(), ...cam.quaternion.toArray()]
    return { fps, triangles, calls, lines, view, img: renderer.domElement.toDataURL('image/jpeg', .93).split(',')[1] }
  }
  try {
    if (city.opening && !fixed) city.opening(cam, target)
    else {
      const x = cx + r * .65, z = cz + r * .95
      cam.position.set(x, Math.max(target.y + Math.max(32, r * .68), city.heightAt(x, z) + 45), z)
    }
    cam.lookAt(target)
    const top = shot(target.clone().setY(99))
    const [x, z] = city.spawn()
    cam.position.set(x, city.heightAt(x,z) + 1.68, z)
    if (city.streetView && !fixed) city.streetView(cam)
    else {
      let far = -1, yaw = 0
      for (let i = 0; i < 24; i++) {
        const a = i * Math.PI / 12
        let d = 1
        while (d < 90 && city.walkable(x + Math.sin(a) * d, z + Math.cos(a) * d)) d++
        if (d > far) { far = d; yaw = a + Math.PI }
      }
      cam.rotation.set(-.04, yaw, 0, 'YXZ')
    }
    const street = shot(cam.position.clone().setY(0))
    const result = { top, street }
    const k = pixelsPerMeter(plan)
    if (opts.slug === 'hazkaran' || opts.slug === 'varutamura') {
      const bridge = opts.slug === 'hazkaran'
      const routes = bridge ? plan.scene.bridges : plan.scene.planks
      const [a, b, u, v] = routes[Math.floor(routes.length / 2)].r.map(p => p / k)
      const length = Math.hypot(u - a, v - b), dx = (u - a) / length, dz = (v - b) / length
      const px = bridge ? (a + u) / 2 : u - dx * 6, pz = bridge ? (b + v) / 2 : v - dz * 6
      const along = bridge ? 2 : 14, side = bridge ? 14 : 9
      cam.position.set(px + dx * along - dz * side, bridge ? 2.4 : 4.7, pz + dz * along + dx * side)
      cam.lookAt(px, 1.4, pz)
      result.water = shot(cam.position.clone().setY(0), 1)
    }
    return result
  } finally { city.dispose() }
}

// В отличие от витрины, пробный план содержит узкие каналы на всю ширину города.
// Запускается в окне стенда, чтобы проверить настоящие маски Canvas и коллизии.
function verifyChannels() {
  const { buildCity, T } = window
  const square = (x, z, a) => [x-a,z-a,x+a,z-a,x+a,z+a,x-a,z+a,x-a,z-a]
  const levels = [240, 300]
  for (const style of ['empire', 'norse']) for (const mobile of [true, false]) {
    const plan = {
      w: 880, h: 530, landmarks: [], districts: [],
      buildings: [150,340,440,530,600,700].flatMap(x => [220,272,335].map(z => [0,0,...square(x,z,4)])),
      scene: {
        s: 1, metric: true, style, forest: .08, tower: 8, droof: [], citadel: -1,
        dist: [], water: [], fields: [], greens: [], squares: [square(400,265,9)], walls: [], planks: [],
        roads: [{ r: [400,0,400,530], w: 5 }],
        rivers: levels.map(z => ({ r: [0,z,880,z], w: 7 })),
        bridges: levels.map(z => ({ r: [400,z-12,400,z+12], w: 6 }))
      }
    }
    const city = buildCity(plan, 'test-kanal', { mobile, maxTexture: 1024, places: [], state: 'Республика', culture: 'imperial', settlement: 'town' })
    try {
      for (const z of levels) {
        for (let x = 40; x <= 840; x += 5) if (city.heightAt(x,z) >= -.2) throw Error('Разрыв канала ' + x)
        if (!(city.deckAt(400,z) > 1) || city.walkable(350,z)) throw Error('Коллизия воды и настила')
        for (let m = -11; m <= 11; m += .5) if (!city.walkable(400,z+m)) throw Error('Разрыв моста ' + m)
      }
      const cam = new T.PerspectiveCamera(58, 1.77, .25, 12000), target = new T.Vector3()
      city.opening(cam, target)
      cam.lookAt(target)
      for (const hour of [6,14,19,23]) for (const weather of city.weather) {
        city.setTime(hour, target, weather, !mobile)
        city.tick(.033, 120, cam)
        if (city.scene.fog.near >= city.scene.fog.far || !Number.isFinite(city.sun.intensity)) throw Error('Освещение ' + weather)
      }
    } finally { city.dispose() }
  }
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } })
  let error
  win.webContents.on('console-message', (_, level, text) => { if (level >= 3) error = text })
  const source = `import * as T from 'three'
    import {buildCity, pixelsPerMeter} from './src/renderer/src/city3d'
    const renderer = new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
    renderer.setSize(960,540)
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    renderer.shadowMap.autoUpdate=false
    renderer.toneMapping=T.ACESFilmicToneMapping
    Object.assign(window,{T,buildCity,pixelsPerMeter,renderer})`
  const js = buildSync({ stdin: { contents: source, resolveDir: process.cwd() }, bundle: true, write: false }).outputFiles[0].text
  await win.loadURL('data:text/html,<html lang="ru"><body></body></html>')
  await win.webContents.executeJavaScript(js + '\n;void 0')
  if (filter.includes('--channels')) {
    await win.webContents.executeJavaScript('(' + verifyChannels + ')()')
    console.log('Два канала и два моста проверены в четырёх сценах.')
    if (filter.length === 1) return app.exit()
  }
  // В локальном мире часть карт витрины ещё не зарегистрирована.
  const fallback = { holtsshtein: 4026, varutamura: 1020, targuzruk: 3705, hazkaran: 3266 }
  const { provinces } = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
  for (const [slug, state, hour = 15, weather = 'clear'] of cases) {
    if (filter.length && !filter.includes(slug)) continue
    const prov = provinces.find(p => p.cityMapId === 'map-city-' + slug) ?? provinces.find(p => p.id === fallback[slug])
    const opts = { slug, state, settlement: prov?.settlement?.type, culture: prov?.culture ?? 'imperial' }
    const plan = JSON.parse(readFileSync('resources/default-world/maps/cities/' + slug + '.plan.json', 'utf8'))
    const args = JSON.stringify([plan, opts, hour, weather])
    const result = await win.webContents.executeJavaScript('(' + render + ')(...' + args + ')')
    if (error) throw Error(error)
    for (const [key, frame] of Object.entries(result)) {
      if (slug !== 'hausser') writeFileSync(join(dir, slug + '-' + key + '.jpg'), Buffer.from(frame.img, 'base64'))
      delete frame.img
    }
    console.log(slug, result.top.fps, result.street.fps)
    writeFileSync(join(dir, slug + '.json'), JSON.stringify({ slug, hour, weather, ...result }))
  }
  app.exit()
}).catch(e => { console.error(e); app.exit(1) })

