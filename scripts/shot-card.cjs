// Снимок вкладки карточки страны в скрытом Electron (мир только читается).
//   node scripts/shot-card.cjs "<страна>" "<вкладка>" <файл.png> [ширина] [высота] [мастер]
// Пример: node scripts/shot-card.cjs "Орда" "Дипломатия" docs/дипломатия/снимки/orda.png
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')

if (!process.versions.electron) {
  const [country, tab, out, W = '1366', H = '900', master = '0'] = process.argv.slice(2)
  if (!country || !tab || !out) { console.error('Нужно: страна, вкладка, файл'); process.exit(1) }
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'gleuderoff-shot-'))
  try {
    const world = JSON.parse(fs.readFileSync(path.join(root, 'resources/default-world/world.json'), 'utf8'))
    fs.writeFileSync(path.join(dir, 'fixture.js'), 'window.data = ' + JSON.stringify({ ...world, maps: [], events: [] }))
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
        window.api = { assetBase: '' }
        window.openCountry = (name, master) => useStore.setState({
          world: window.data, date: window.data.calendar.present, masterMode: master === '1',
          stateCardOpen: window.data.states.find(s => s.base.name === name && !s.to)?.id ?? window.data.states.find(s => s.base.name === name).id
        })
        createRoot(document.getElementById('root')).render(<StateCard />)
      `, resolveDir: path.join(root, 'src/renderer/src'), loader: 'tsx' },
      define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false' },
      bundle: true, jsx: 'automatic', loader: { '.woff2': 'file', '.woff': 'file', '.png': 'dataurl', '.svg': 'dataurl', '.webp': 'dataurl', '.jpg': 'dataurl' }, outfile: path.join(dir, 'test.js'), logLevel: 'error'
    })
    fs.writeFileSync(path.join(dir, 'index.html'), '<meta charset="utf-8"><link rel="stylesheet" href="test.css"><div id="root"></div><script src="fixture.js"></script><script src="test.js"></script>')
    const child = require('node:child_process').spawnSync(require('electron'), ['--in-process-gpu', __filename, dir, country, tab, path.resolve(out), W, H, master, JSON.stringify(Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('SHOT_'))))], { stdio: 'inherit', timeout: 180000 })
    if (child.error) throw child.error
    process.exitCode = child.status ?? 1
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }) }
} else {
  const { app, BrowserWindow } = require('electron')
  const a = process.argv.slice(process.argv.findIndex((p) => p.endsWith('shot-card.cjs')) + 1)
  const [dir, country, tab, out, W, H, master, envs] = a
  Object.assign(process.env, JSON.parse(envs || "{}"))
  app.setPath('userData', dir)
  app.commandLine.appendSwitch('use-angle', 'swiftshader')
  app.commandLine.appendSwitch('enable-unsafe-swiftshader')
  app.whenReady().then(async () => {
    const win = new BrowserWindow({ show: false, width: +W, height: +H, useContentSize: true, webPreferences: { backgroundThrottling: false } })
    const web = win.webContents
    web.on('console-message', (_, level, msg) => { if (level >= 2 && !msg.includes('Security Warning')) console.log(msg.slice(0, 400)) })
    const js = (code) => web.executeJavaScript(code)
    const pause = (ms) => new Promise((r) => setTimeout(r, ms))
    try {
      await win.loadFile(path.join(dir, 'index.html'))
      await js(`openCountry(${JSON.stringify(country)}, ${JSON.stringify(master)})`)
      await pause(800)
      const ok = await js(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim().endsWith(${JSON.stringify(tab)})); if (b) b.click(); return !!b })()`)
      if (!ok) throw Error('нет вкладки ' + tab)
      await pause(1500)
      if (process.env.SHOT_SCROLL) console.log('прокрутка', await js('(() => { const e = [...document.querySelectorAll("*")].filter(e => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)).sort((a, b) => (b.scrollHeight - b.clientHeight) - (a.scrollHeight - a.clientHeight))[0]; if (!e) return "нет"; e.scrollTop = ' + (+process.env.SHOT_SCROLL) + '; return e.className + " " + e.scrollTop + "/" + e.scrollHeight })()'))
      if (process.env.SHOT_ZOOM) { web.setZoomFactor(+process.env.SHOT_ZOOM); await pause(1200) }
      if (process.env.SHOT_TALL) { await js('{ const st = document.createElement("style"); st.textContent = "* { max-height: none !important; overflow: visible !important; } #root, #root > *, .state-card { height: auto !important; position: static !important; }"; document.head.append(st) }'); await pause(600) }
      if (process.env.SHOT_SEL) { await js('document.querySelector(' + JSON.stringify(process.env.SHOT_SEL) + ')?.scrollIntoView({ block: "center" })'); await pause(400) }
      if (process.env.SHOT_CLICK) { await js('[...document.querySelectorAll("button")].find(b => b.textContent.trim() === ' + JSON.stringify(process.env.SHOT_CLICK) + ')?.click()'); await pause(1200) }
      await pause(1500)
      fs.mkdirSync(path.dirname(out), { recursive: true })
      fs.writeFileSync(out, (await web.capturePage()).toPNG())
      console.log('снимок', out)
    } catch (e) { console.error(e.message); process.exitCode = 1 }
    app.quit()
  })
}
