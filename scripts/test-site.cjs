const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const assert = require('node:assert/strict')
const root = path.resolve((process.versions.electron ? process.argv.at(-1) : process.argv[2]) || 'release/site')
const folder = path.resolve('release/site-test')
const atlas = require(path.join(root, 'atlas.json'))

if (!process.versions.electron) {
  fs.mkdirSync(folder, { recursive: true })
  const proc = require('node:child_process').spawnSync(require('electron'), ['--in-process-gpu', __filename, root],
    { stdio: 'inherit', timeout: 100000 })
  process.exitCode = proc.status ?? 1
} else {
  const { app, BrowserWindow } = require('electron')
  app.setPath('userData', fs.mkdtempSync(path.join(folder, 'profile-')))
  app.whenReady().then(async () => {
    const prefix = '/Gleuderoff-/'
    const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2',
      json: 'application/json', webp: 'image/webp', bin: 'application/octet-stream' }
    const errors = [], requests = []
    const server = http.createServer((req, res) => {
      const file = req.url.slice(prefix.length) || 'index.html'
      const type = types[path.extname(file).slice(1)]
      if (!req.url.startsWith(prefix) || !/^[\w./-]+$/.test(file) || file.includes('..') ||
          !type || !fs.existsSync(path.join(root, file))) {
        errors.push(req.url)
        return res.writeHead(404).end()
      }
      requests.push(file)
      res.writeHead(200, { 'Content-Type': type })
      fs.createReadStream(path.join(root, file)).pipe(res)
    })
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
    const address = 'http://127.0.0.1:' + server.address().port + prefix
    const win = new BrowserWindow({ show: false, width: 1366, height: 900, useContentSize: true,
      webPreferences: { backgroundThrottling: false, nodeIntegration: false, contextIsolation: true,
        sandbox: process.env.SITE_LOCAL_TEST !== '1' } })
    win.removeMenu()
    const web = win.webContents
    web.on('render-process-gone', (_, e) => { console.error(e); app.exit(1) })
    web.on('console-message', (_, level, msg) => { if (level >= 2) console.log(msg.slice(0, 180)) })
    web.on('will-navigate', e => e.preventDefault())
    await test(win, web, address, requests, errors)
    assert.deepEqual(errors, [])
    server.close()
    app.exit(0)
  }).catch(e => { console.error(e); app.exit(1) })
}

async function test(win, web, address, requests, errors) {
  const js = code => web.executeJavaScript(code)
  const wait = n => new Promise(resolve => setTimeout(resolve, n))
  const until = async code => {
    for (let i = 0; i < 80; i++) {
      if (await js(code)) return
      await wait(100)
    }
    throw Error(code + ' · ' + await js('document.body.innerText.slice(0, 200)'))
  }
  async function shot(file) {
    await js('document.fonts.ready.then(()=>true)')
    await until('[...document.images].every(img=>img.naturalWidth)')
    await wait(800)
    await until('document.querySelector("#map").ariaBusy === "false"')
    assert.equal(await js('document.documentElement.scrollWidth'), await js('innerWidth'))
    await web.capturePage()
    await wait(950)
    const photo = await web.capturePage()
    fs.writeFileSync(path.join(folder, file + '.png'), photo.toPNG())
    console.log(file, photo.getSize())
  }
  const click = sel => js('document.querySelector("' + sel + '").click()')
  const tap = async (x, y) => {
    web.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 })
    web.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 })
    await wait(120)
  }
  for (const [mode, width, height] of [['desktop', 1366, 900], ['mobile', 390, 844]]) {
    win.setContentSize(width, height)
    requests.length = 0
    await win.loadURL(address)
    await until('document.querySelector("#notice").hidden')
    await shot(mode)
    assert.ok(!requests.some(r => r.startsWith('portraits/')))
    console.log('Старт, байт', requests.reduce((n, file) => n + fs.statSync(path.join(root, file)).size, 0))
    // Указываем на герб Империи в исходном масштабе.
    await tap(...(mode === 'desktop' ? [601, 460] : [125, 438]))
    await until('document.querySelector("h1")?.textContent === "Империя"')
    assert.ok(await js('document.querySelector("article").textContent.includes("Война")'))
    await click('#epoch')
    await js(`document.querySelector('#year').value='1100'
      document.querySelector('form').requestSubmit()`)
    assert.ok(await js('document.querySelector("dialog").open'))
    await js(`document.querySelector('#year').value='3'
      document.querySelector('form').requestSubmit()`)
    await until('document.querySelector("h1")?.textContent === "Княжество Дагерфорд"')
    assert.ok(await js('document.querySelector("h2").textContent.includes("Гунтрам")'))
    await click('#now')
    await click('#close')
    await click('#reset')
    await js(`const input=document.querySelector('#search')
      input.value='Мангениум'
      input.dispatchEvent(new Event('input'))`)
    await click('#results button')
    await until('document.querySelector(".leader img")?.naturalWidth')
    assert.ok(await js('document.querySelector("article").textContent.includes("Сюзерен")'))
    await shot(mode + '-country')
    await click('article button')
    assert.ok(!await js('document.querySelector("h1").textContent.includes("Мангениум")'))
    await click('#reset')
    await js(`const slider=document.querySelector('#time')
      slider.value=1000
      slider.dispatchEvent(new Event('input'))`)
    await shot(mode + '-past')
    await click('#next')
    assert.ok(await js('slider.valueAsNumber > 1000'))
    await click('#back')
    assert.equal(await js('slider.valueAsNumber'), 1000)
    await click('#now')
    assert.equal(await js('slider.valueAsNumber'), atlas.date)
    await click('#mode')
    assert.equal(await js('document.querySelector("#mode").ariaPressed'), 'false')
    await click('#plus')
    await click('#minus')
    await wait(150)
    web.debugger.attach()
    const touch = (type, ...points) => web.debugger.sendCommand('Input.dispatchTouchEvent', {
      type, touchPoints: points.map(([x, y], id) => ({ x, y, id }))
    })
    await touch('touchStart', [120, 350], [180, 350])
    await touch('touchMove', [120, 350], [310, 350])
    await touch('touchEnd')
    await until('!document.querySelector("#minus").disabled')
    assert.ok(await js('document.querySelector("aside").hidden'))
    await until('document.querySelector("#map").ariaBusy === "false"')
    await js('window.beforeDrag=document.querySelector("#map").toDataURL();true')
    await touch('touchStart', [180, 350])
    await touch('touchMove', [90, 420])
    await touch('touchEnd')
    await until('document.querySelector("#map").toDataURL()!==window.beforeDrag')
    web.debugger.detach()
    // страницы стран: список, статья без вопроса, система власти, история, возврат на карту
    const go = async (hash, ready) => { await js(`location.hash='${hash}';true`); await until(ready) }
    const pageShot = async name => {
      await js('document.querySelectorAll("#page img").forEach(i=>i.loading="eager");true')
      await until('[...document.querySelectorAll("#page img")].every(i=>i.naturalWidth)')
      assert.ok(await js('document.querySelector("#page").scrollWidth<=document.querySelector("#page").clientWidth'), 'вширь: ' + name)
      await wait(300)
      await web.capturePage()
      await wait(500)
      fs.writeFileSync(path.join(folder, mode + '-' + name + '.png'), (await web.capturePage()).toPNG())
    }
    await go('#/strany', 'document.querySelectorAll(".land").length>=90')
    await pageShot('list')
    await go('#/strana/kreit', 'document.querySelector(".hero h1")?.textContent==="Креит"')
    assert.ok(!await js('/Вопрос|#Gleuderoff|Картинки/.test(document.querySelector("#page").textContent)'))
    await pageShot('article')
    await go('#/strana/kreit/vlast', '!!document.querySelector(".scheme")')
    await pageShot('power')
    await go('#/strana/imperiya/vlast', '!!document.querySelector(".hall .bar")')
    await js('document.querySelector(".hall").scrollIntoView();true')
    await pageShot('halls')
    await go('#/strana/kreit/istoriya', '!!document.querySelector(".events")')
    await pageShot('history')
    await go('#/strana/nyet-takoy', '!!document.querySelector(".empty")')
    errors.splice(0)
    await go('#/strana/kreit', '!!document.querySelector(".onmap")')
    await click('.onmap')
    await until('document.querySelector("#page").hidden && document.querySelector("article h1")?.textContent==="Креит"')
    assert.ok(await js('document.querySelector(".full").hash==="#/strana/kreit"'))
    if (mode === 'desktop') for (const c of require(path.join(root, 'countries.json'))) {
      for (const tab of ['o-strane', 'vlast', 'istoriya']) {
        await js(`document.querySelector('.hero')?.remove();location.hash='#/strana/${c.slug}/${tab}';true`)
        await until(`document.querySelector('.hero h1')?.textContent===${JSON.stringify(c.name)}`)
        assert.ok(await js('document.querySelector(".wrap").textContent.length>300'), c.name + ' ' + tab)
      }
    }
  }
}
