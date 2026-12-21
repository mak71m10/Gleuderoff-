// node scripts/test-tech-screen.cjs [папка снимков] — скрытая карточка в Electron, мир только читается.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const root = path.resolve(__dirname, '..')

if (!process.versions.electron) {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'gleuderoff-tech-'))
  try {
    const world = JSON.parse(fs.readFileSync(process.env.TECH_WORLD_INPUT || path.join(root, 'resources/default-world/world.json'), 'utf8'))
    assert(world.techTree?.nodes.length, 'Нужны данные древа v106')
    fs.writeFileSync(path.join(dir, 'fixture.js'), 'window.data = ' + JSON.stringify({
      ...world, maps: [], places: [], entries: [], events: [], regions: [], armies: [], provinces: world.provinces.map(p => ({ id: p.id, terrain: p.terrain, coastal: p.coastal, owners: p.owners })),
      states: world.states.map(s => ({ ...s, base: { ...s.base, flag: undefined, coatOfArms: undefined } }))
    }))
    require('esbuild').buildSync({
      stdin: { contents: `
        import '@fontsource/cormorant-garamond/700.css'
        import '@fontsource/alegreya-sans/400.css'
        import '@fontsource/alegreya-sans/500.css'
        import '@fontsource/alegreya-sans/700.css'
        import './styles.css'
        import { createRoot } from 'react-dom/client'
        import { useStore } from './store'
        import { StateCard } from './components/StateCard'
        import { describe } from './techTree'
        // Берём реальные места подписей после проекции, без привязки к ракурсу и шрифту.
        const ctx = CanvasRenderingContext2D.prototype
        const clear = ctx.clearRect, label = ctx.fillText
        window.labels = []
        window.frames = 0
        ctx.clearRect = function(...args) {
          if (this.canvas.closest('.kt-view')) { window.labels = []; window.frames++ }
          return clear.apply(this, args)
        }
        ctx.fillText = function(text, x, y, ...rest) {
          if (this.canvas.closest('.kt-view')) {
            window.labels.push({ text, x: x + 5, y, w: rest[0] })
          }
          return label.call(this, text, x, y, ...rest)
        }
        window.api = { assetBase: '' }
        window.openCountry = name => useStore.setState({
          world: window.data, date: window.data.calendar.present, masterMode: false,
          stateCardOpen: window.data.states.find(s => s.base.name === name).id
        })
        window.summaries = window.data.states.filter(s => s.base.tech?.tree).map(s => describe(s.base.tech.tree))
        createRoot(document.getElementById('root')).render(<StateCard />)
      `, resolveDir: path.join(root, 'src/renderer/src'), loader: 'tsx' },
      define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false' },
      bundle: true, jsx: 'automatic', loader: { '.woff2': 'file', '.woff': 'file' }, outfile: path.join(dir, 'test.js')
    })
    fs.writeFileSync(path.join(dir, 'index.html'), '<meta charset="utf-8"><link rel="stylesheet" href="test.css"><div id="root"></div><script src="fixture.js"></script><script src="test.js"></script>')
    const child = require('node:child_process').spawnSync(require('electron'), [
      '--in-process-gpu', __filename, dir, process.argv[2] ? path.resolve(process.argv[2]) : ''
    ], { stdio: 'inherit', timeout: 210000 })
    if (child.error) throw child.error
    process.exitCode = child.status ?? 1
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }) }
} else {
  const { app, BrowserWindow } = require('electron')
  const [dir, output] = process.argv.slice(process.argv.findIndex(p => p.endsWith('test-tech-screen.cjs')) + 1)
  app.setPath('userData', dir)
  app.commandLine.appendSwitch('use-angle', 'swiftshader')
  app.commandLine.appendSwitch('enable-unsafe-swiftshader')
  app.whenReady().then(async () => {
    const win = new BrowserWindow({ show: false, width: 1366, height: 900, useContentSize: true,
      webPreferences: { backgroundThrottling: false } })
    const web = win.webContents
    web.on('console-message', (_, level, msg) => { if (level >= 2 && !msg.includes('Security Warning')) console.log(msg.slice(0, 400)) })
    const js = code => web.executeJavaScript(code)
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
    const wait = async code => {
      for (let i = 0; i < 100; i++) { if (await js(code)) return; await pause(100) }
      throw Error(code + ' — ' + await js('document.body.innerText.slice(-400)'))
    }
    const settle = async () => {
      await js('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))')
      let prev = -1
      for (let i = 0; i < 80; i++) {
        await pause(150)
        const frames = await js('window.frames')
        if (frames === prev) return
        prev = frames
      }
      throw Error('Камера не остановилась')
    }
    const shot = async name => {
      await settle()
      const labels = await js('window.labels')
      assert(labels.length, name + ' — нет подписей')
      for (const [i, a] of labels.entries()) {
        for (const b of labels.slice(i + 1)) {
          assert(Math.abs(a.y - b.y) >= 22 || a.x + a.w <= b.x || b.x + b.w <= a.x, 'Пересечение подписей')
        }
      }
      if (!output) return
      await pause(350)
      fs.mkdirSync(output, { recursive: true })
      const img = await web.capturePage()
      fs.writeFileSync(path.join(output, name + '.png'), img.toPNG())
    }
    web.on('render-process-gone', (_, info) => console.error(info))
    await win.loadURL(require('node:url').pathToFileURL(path.join(dir, 'index.html')).href)
    web.debugger.attach()
    const point = async () => js(`(() => {
      const box = document.querySelector('.kt-view').getBoundingClientRect()
      const label = window.labels[0]
      return { x: box.x + label.x, y: box.y + label.y }
    })()`)
    const mouse = (type, p) => web.debugger.sendCommand('Input.dispatchMouseEvent', { type, ...p,
      ...(type === 'mouseMoved' ? {} : { button: 'left', clickCount: 1 }) })
    const touch = (type, ...touchPoints) => web.debugger.sendCommand('Input.dispatchTouchEvent', { type, touchPoints })
    await wait('window.summaries?.length >= 94')
    assert(await js('summaries.every(Boolean)'))
    const open = async name => {
      await js('openCountry(' + JSON.stringify(name) + ')')
      await wait('document.querySelector("#state-card-tab-tech") && !document.querySelector(".kt")')
      await js('document.querySelector("#state-card-tab-tech").click()')
      await wait('document.querySelectorAll(".kt-view canvas").length === 2')
      await js('document.fonts.ready.then(() => true)')
      await pause(400)
      console.log(name, await js('document.querySelector(".kt-count").textContent'))
    }
    await open('Фарвольская лига')
    await shot('liga')
    const target = await point()
    const title = await js('window.labels[0].text')
    await mouse('mouseMoved', target)
    await wait('window.labels.some(l => l.text.includes(" · "))')
    await mouse('mousePressed', target)
    await mouse('mouseReleased', target)
    await wait('document.querySelector(".kt-panel h3")?.textContent === ' + JSON.stringify(title))
    await mouse('mouseMoved', { x: 0, y: 0 })
    await js('document.querySelector(".kt-back").click()')
    await wait('!document.querySelector(".kt-local")')
    await js('document.querySelector(".kt-entry").click()')
    await wait('document.querySelector(".kt-panel").textContent.includes("Что нужно")')
    await js('document.querySelector(".kt-panel .kt-entry").click()')
    await wait('document.querySelector(".kt-panel").textContent.includes("Что откроет")')
    await js('document.querySelector(".kt-tabs button:nth-child(2)").click()')
    await wait('document.querySelectorAll(".tech-row").length === 13')
    await open('Орда')
    await js('const compare = document.querySelector(".kt-tools select:last-child"); compare.value = [...compare.options].find(o => o.text === "Фарвольская лига").value; compare.dispatchEvent(new Event("change",{bubbles:true}))')
    await wait('document.querySelector(".kt-count").textContent.includes(" из ")')
    await shot('orda')
    await open('Дзань Цинь')
    await js('document.querySelector(".kt-entry").click()')
    await wait('document.querySelector(".kt-panel h3").textContent === "Огненные цветы"')
    await shot('dzan')
    await js('document.querySelector(".kt-tools input[type=checkbox]").click()')
    await wait('document.querySelector(".kt-count button")')
    await js('const line = document.querySelector(".kt-tools select"); line.value = "farm"; line.dispatchEvent(new Event("change",{bubbles:true}))')
    await wait('document.querySelectorAll(".kt-entry").length > 40')
    await js('document.querySelector(".kt-count button").click()')
    await wait('!document.querySelector(".kt-count button")')
    win.setContentSize(390, 844)
    await wait('innerWidth === 390 && document.querySelector(".kt-view").clientWidth < 390')
    await js('document.querySelector(".sc-tabs").scrollIntoView()')
    await settle()
    const center = await js(`(() => {
      const b = document.querySelector('.kt-view').getBoundingClientRect()
      return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
    })()`)
    const pair = d => [-1, 1].map((sign, id) => ({ id, x: center.x + d * sign, y: center.y }))
    const before = await js('window.frames')
    await touch('touchStart', ...pair(40))
    await touch('touchMove', ...pair(55))
    await touch('touchMove', ...pair(70))
    await touch('touchEnd')
    await settle()
    assert(await js('window.frames') > before && !await js('!!document.querySelector(".kt-local")'), 'Щипок')
    const prior = await js('JSON.stringify(window.labels)')
    await touch('touchStart', center)
    await touch('touchMove', { ...center, x: center.x + 45 })
    await touch('touchMove', { ...center, x: center.x + 85 })
    await touch('touchEnd')
    await settle()
    assert.notEqual(await js('JSON.stringify(window.labels)'), prior, 'Поворот пальцем')
    await js('document.querySelector(".kt-camera button:last-child").click()')
    await settle()
    await js('const q = document.querySelector(".kt-tools input"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(q,"трехполье"); q.dispatchEvent(new Event("input",{bubbles:true}))')
    await wait('document.querySelector(".kt-entry span")?.textContent === "Трёхполье" && window.labels[0]?.text === "Трёхполье"')
    await settle()
    await touch('touchStart', await point())
    await touch('touchEnd')
    await wait('document.querySelector(".kt-panel h3")?.textContent === "Трёхполье"')
    await shot('mobile')
    assert(await js('document.querySelector(".modal").scrollWidth <= document.querySelector(".modal").clientWidth + 1'))
    await js('delete window.data.techTree; openCountry("Орда")')
    await wait('!document.querySelector(".kt")')
    await js('document.querySelector("#state-card-tab-tech").click()')
    await wait('!document.querySelector(".kt-tabs") && document.querySelectorAll(".tech-row").length === 13')
    console.log('OK · карточка, сравнение, переходы, 13 линий, только своё, поиск, подписи, мышь, щипок, поворот, касание и старый мир')
    app.exit()
  }).catch(err => { console.error(err); app.exit(1) })
}
