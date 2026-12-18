// Только для тестового выпуска. Не использовать настоящие коды и снимки закрытых ходов.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const folder = path.resolve('release/player-test')
if (!process.versions.electron) {
  fs.mkdirSync(folder, { recursive: true })
  const proc = require('node:child_process').spawnSync(require('electron'), ['--in-process-gpu', __filename],
    { stdio: 'inherit', timeout: 125000 })
  process.exitCode = proc.status ?? 1
} else {
  const { app } = require('electron')
  process.on('unhandledRejection', e => { console.error(e.message); app.exit(1) })
  app.setPath('userData', fs.mkdtempSync(path.join(folder, 'profile-')))
  app.once('browser-window-created', (_, win) => {
    setImmediate(() => win.hide())
    const web = win.webContents
    web.on('did-fail-load', (_, code, reason) => console.log(code, reason))
    web.on('render-process-gone', (_, details) => { console.log(details); app.exit(1) })
    setImmediate(() => web.setBackgroundThrottling(false))
    web.on('console-message', (_, level, s) => { if (level >= 2) console.log(s.slice(0, 130)) })
    web.once('did-finish-load', () => test(win, web).then(() => app.exit(0)).catch(e => {
      console.error(e.message.slice(0, 160))
      app.exit(1)
    }))
  })
  require(path.resolve(process.env.PLAYER_APP || 'release/player-stage', 'main.cjs'))
}

async function test(win, web) {
  const js = code => web.executeJavaScript(code)
  const pause = n => new Promise(resolve => setTimeout(resolve, n))
  const wait = async selector => {
    for (let i = 0; i < 180; i++) {
      if (await js(selector)) return
      await pause(100)
    }
    throw Error('Нет ' + selector + ' · ' + await js('document.body.innerText.slice(0,90)'))
  }
  const exists = s => '!!document.querySelector(' + JSON.stringify(s) + ')'
  const click = text => js('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()===' + JSON.stringify(text) + ').click()')
  const has = text => 'document.body.innerText.includes(' + JSON.stringify(text) + ')'
  const shot = async name => {
    await js('document.fonts.ready.then(()=>true)')
    await wait('Array.from(document.querySelectorAll(".leader img")).every(img=>img.naturalWidth)')
    await pause(1550)
    assert.ok(await js('document.documentElement.scrollWidth <= innerWidth'))
    await web.capturePage()
    await pause(400)
    fs.writeFileSync(path.join(folder, name + '.png'), (await web.capturePage()).toPNG())
  }
  const id = process.env.PLAYER_TEST_ID || 'db02c283-8'
  const code = JSON.parse(fs.readFileSync(process.env.PLAYER_CODES, 'utf8'))[id]
  assert.ok(code)
  const enter = async value => {
    await js('document.querySelector("input[name=code]").value=' + JSON.stringify(value) + ';document.querySelector("form").requestSubmit()')
  }
  await wait(exists('aside'))
  for (const [mode, width, height] of [['desktop', 1366, 900], ['mobile', 390, 844]]) {
    win.setContentSize(width, height)
    await js('scrollTo(0,0)')
    assert.ok(!await js(exists('aside nav')))
    await wait('document.querySelector(".map canvas")?.width > 300')
    await shot(mode + '-before')
    await click('Моё государство')
    await wait(exists('form'))
    await enter('неверный код')
    await wait(has('Код не подошёл'))
    await enter(code)
    await wait(exists('aside.mine nav'))
    await shot(mode + '-after')
    // Проверяем загрузку и повторное открытие из кеша без обращения к Pages.
    await js(`window.requests=0; window.fetch=(
      original=>async (url, opts)=>{
        if(!String(url).includes('/player/portraits/')) return original(url, opts)
        ++window.requests
        const base64=document.querySelector('.leader img').src.split(',')[1]
        return new Response(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/webp'}})
      }
    )(window.fetch.bind(window));true`)
    for (let n = 0; n < 2; n++) {
      await js('document.querySelector(".leader .portrait").click()')
      await wait('document.querySelector(".large")?.src.startsWith("blob:")')
      await js('document.querySelector(".close").click()')
      await wait('!' + exists('dialog'))
    }
    assert.equal(await js('window.requests'), mode === 'desktop' ? 1 : 0)
    await click('Казна')
    await wait(has('мар.'))
    await click('Армия')
    await wait(has('бойцов'))
    await click('Конструктор армии')
    await wait(exists('section select'))
    await js('const s=document.querySelector("section label select");s.selectedIndex=0;s.dispatchEvent(new Event("change",{bubbles:true}))')
    await click('Тайны')
    await wait(exists('section p'))
    await click('Люди')
    await wait(exists('.person img'))
    await click('Города')
    await wait(exists('.towns button'))
    await js('document.querySelector(".towns button").click()')
    await wait('document.querySelector(".plan")?.getContext("2d").getImageData(0,0,1200,1200).data.some(x=>x)')
    await js('document.querySelector(".close").click()')
    await js('const list=document.querySelector("aside select");list.selectedIndex=list.selectedIndex===0?1:0;list.dispatchEvent(new Event("change",{bubbles:true}))')
    await wait('!' + exists('aside nav'))
    await click('Моё государство')
    await wait(exists('aside.mine nav'))
    await win.loadURL('player://local/index.html')
    await wait(exists('aside.mine nav'))
    await click('Код')
    await wait(exists('form'))
    await click('Забыть код')
    await wait('!' + exists('aside nav'))
    await win.loadURL('player://local/index.html')
    await wait(exists('aside'))
    assert.ok(!await js(exists('aside nav')))
    console.log(mode, width, height, 'OK')
  }
}
