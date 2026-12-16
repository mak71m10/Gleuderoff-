// node_modules/.bin/electron scripts/bench-city3d-world.cjs <новая папка> [slug ...]
// Снимки и счётчики для задач 58 и 59. --life снимает площадь трижды за сутки. Программный WebGL 2, без открытия интерфейса и без записи мира.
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
async function render(plan, opts, hour = 15, weather = 'clear') {
  const { T, buildCity, pixelsPerMeter, renderer } = window
  const gl = renderer.getContext()
  const city = buildCity(plan, 'map-city-' + opts.slug, {
    ...opts, mobile: !opts.desktop, maxTexture: renderer.capabilities.maxTextureSize, places: []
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
    const warm = opts.life ? 2 : 5
    let start
    for (let i = 0; i < frames + warm; i++) {
      if (i === warm) start = performance.now()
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
    if (opts.life) {
      const flags = city.scene.getObjectByName('Стяги')
      if (opts.heraldry && flags.instanceMatrix.count) {
        for (let i=0; i<100 && !flags.material.map; i++) await new Promise(resolve => setTimeout(resolve, 20))
        if (!flags.material.map) throw Error('Нет рисунка флага ' + opts.slug)
      }
      const [x,z] = city.spawn()
      cam.position.set(x,city.heightAt(x,z)+1.73,z)
      city.streetView(cam)
      city.tick(.033,120,cam)
      const stalls = city.scene.getObjectByName('Прилавки')
      if (stalls?.count) {
        const mat = new T.Matrix4(), eye = new T.Vector3(), aim = new T.Vector3()
        let best = -1
        for (let i=0; i<stalls.count; i++) {
          stalls.getMatrixAt(i,mat)
          for (const side of [-1,1]) {
            eye.set(side*3.65,0,5.4).applyMatrix4(mat)
            aim.set(-side*.65,1.42,0).applyMatrix4(mat)
            if (!city.walkable(eye.x,eye.z)) continue
            let score = 0
            for (let j=0;j<10;j++) {
              const probe = eye.clone().lerp(aim,j/11)
              if (city.walkable(probe.x,probe.z)) score++
            }
            if (score <= best) continue
            best = score
            cam.position.set(eye.x,city.heightAt(eye.x,eye.z)+1.77,eye.z)
            cam.lookAt(aim)
          }
        }
      }
      const result = {}
      if (opts.details) {
        const mat = new T.Matrix4(), pos = new T.Vector3(), aim = new T.Vector3()
        for (const [label,h,name] of [['flag',14,'Стяги'],['lighter',19.85,'Факелы'],['guard',23,'Факелы']]) {
          hour = h
          cam.position.set(x,city.heightAt(x,z)+1.73,z)
          city.setTime(hour,cam.position.clone().setY(0),weather,true)
          for (let i=0;i<15;i++) city.tick(.033,120+i/30,cam)
          const mesh = city.scene.getObjectByName(name)
          if (!mesh?.count) continue
          mesh.getMatrixAt(label === 'lighter' ? mesh.count-1 : 0,mat)
          aim.setFromMatrixPosition(mat)
          if (label === 'flag') {
            aim.add(new T.Vector3(1,1.3,.5))
            cam.position.copy(aim).add(new T.Vector3(-4,1.6,9))
          } else {
            aim.y -= .79
            for (const angle of [1.32,-1.32,.82,-.82,2.4,-2.4,0,3.14]) {
              pos.set(aim.x+3.9*Math.sin(angle),aim.y,aim.z+3.9*Math.cos(angle))
              if (![.33,.66,1].every(f => city.walkable(aim.x+(pos.x-aim.x)*f,aim.z+(pos.z-aim.z)*f))) continue
              cam.position.set(pos.x,city.heightAt(pos.x,pos.z)+1.57,pos.z)
              break
            }
          }
          cam.lookAt(aim)
          result[label] = { ...shot(cam.position.clone().setY(0),2), hour }
        }
        return result
      }
      for (const [label,h] of [['day',14],['dusk',19.85],['night',23]]) {
        hour = h
        const frame = shot(cam.position.clone().setY(0),2)
        frame.hour = hour
        frame.instances = Object.fromEntries(city.scene.children.filter(m => m.isInstancedMesh && m.name).map(m => [m.name,m.count]))
        result[label] = frame
      }
      return result
    }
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
  const { provinces, states } = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
  for (const [slug, state, hour = 15, weather = 'clear'] of cases) {
    if (filter.some(s => !s.startsWith('--')) && !filter.includes(slug)) continue
    const prov = provinces.find(p => p.cityMapId === 'map-city-' + slug) ?? provinces.find(p => p.id === fallback[slug])
    const country = states.find(q => q.base.name === state)?.base
    const details = filter.includes('--details')
    const life = filter.includes('--life') || details
    const opts = { slug, state, life, details, desktop: filter.includes('--desktop'),
      population: country?.population, good: prov?.res?.good, economy: country?.economy, heraldry: country?.heraldry, settlement: prov?.settlement?.type, culture: prov?.culture ?? 'imperial' }
    const plan = JSON.parse(readFileSync('resources/default-world/maps/cities/' + slug + '.plan.json', 'utf8'))
    const args = JSON.stringify([plan, opts, hour, weather])
    const result = await win.webContents.executeJavaScript('(' + render + ')(...' + args + ')')
    if (error) throw Error(error)
    for (const [key, frame] of Object.entries(result)) {
      if (life || slug !== 'hausser') writeFileSync(join(dir, slug + '-' + key + '.jpg'), Buffer.from(frame.img, 'base64'))
      delete frame.img
    }
    console.log(slug, Object.values(result).map(q => q.fps), result.day?.instances ?? '')
    if (life) { writeFileSync(join(dir, slug+'.json'), JSON.stringify({ slug, mobile: !opts.desktop, weather, ...result })); continue }
    writeFileSync(join(dir, slug + '.json'), JSON.stringify({ slug, hour, weather, ...result }))
  }
  app.exit()
}).catch(e => { console.error(e); app.exit(1) })

