// Быстрая пакетная проверка и съёмка городов в 2D и 3D через одно окно Electron (~1-2 сек на город).
// Использование: npx electron scripts/city-shoot.cjs [--out=dir] <slug1> <slug2> ...
// Требует запущенного `npm run web` на http://localhost:5199.
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')

const args = process.argv.slice(2).filter((a) => !a.startsWith('-'))
const outArg = process.argv.find((a) => a.startsWith('--out='))
const TIMES = process.argv.includes('--times')
const OUT = outArg ? outArg.slice(6) : path.join(__dirname, '..', 'source-maps', 'shots')
if (!args.length) {
  console.log('Использование: npx electron scripts/city-shoot.cjs [--out=dir] <slug1> <slug2> ...')
  process.exit(1)
}
fs.mkdirSync(OUT, { recursive: true })

app.commandLine.appendSwitch('ignore-gpu-blocklist')
app.commandLine.appendSwitch('enable-webgl')

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    webPreferences: { offscreen: false, contextIsolation: false, nodeIntegration: false, backgroundThrottling: false }
  })
  const errors = []
  win.webContents.on('console-message', (_e, level, msg) => {
    if (level >= 2) errors.push(msg)
  })
  const port = process.env.PORT || (await (async () => {
    const http = require('http')
    for (const p of [5199, 5200]) {
      const ok = await new Promise((r) => { const req = http.get(`http://localhost:${p}/`, (res) => { res.resume(); r(res.statusCode === 200) }); req.on('error', () => r(false)) })
      if (ok) return p
    }
    return 5199
  })())
  await win.loadURL(`http://localhost:${port}/`)
  // Ждём загрузки мира и исчезновения заставки
  await win.webContents.executeJavaScript(`new Promise((res, rej) => {
    const t0 = Date.now();
    const t = setInterval(() => {
      if (window.__store && window.__store.getState().world && document.querySelector('.leaflet-container')) { clearInterval(t); setTimeout(res, 500); }
      else if (Date.now() - t0 > 90000) { clearInterval(t); rej('Timeout loading world'); }
    }, 200);
  })`)

  for (const slug of args) {
    const t0 = Date.now()
    errors.length = 0
    const ok = await win.webContents.executeJavaScript(`(async () => {
      const b3d = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '3D');
      if (b3d && b3d.classList.contains('on')) {
        const mb = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Карта');
        if (mb) mb.click();
        await new Promise(r => setTimeout(r, 200));
      }
      const st = window.__store.getState();
      const id = 'map-city-${slug}';
      if (!st.world.maps.some(m => m.id === id)) return false;
      window.__city3d = null;
      st.openMap(id);
      return true;
    })()`)
    if (!ok) {
      console.log(`${slug}: нет карты map-city-${slug}`)
      continue
    }
    await win.webContents.executeJavaScript(`new Promise((res) => {
      const t0 = Date.now();
      const t = setInterval(() => {
        const imgs = [...document.querySelectorAll('.leaflet-image-layer')];
        const hasSlug = imgs.some(i => (i.src || '').includes('${slug}') && i.complete && i.naturalWidth > 0);
        const b3d = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '3D');
        const bMap = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Карта');
        const in2d = b3d && !b3d.classList.contains('on') && bMap && bMap.classList.contains('on');
        if ((hasSlug && in2d) || Date.now() - t0 > 12000) {
          clearInterval(t); requestAnimationFrame(() => setTimeout(res, 800));
        }
      }, 100);
    })`)
    const img2d = await win.webContents.capturePage()
    fs.writeFileSync(path.join(OUT, `${slug}-2d.png`), img2d.toPNG())

    // Ждём появления и нажимаем кнопку "3D"
    const clicked = await win.webContents.executeJavaScript(`new Promise((res) => {
      const t0 = Date.now();
      const t = setInterval(() => {
        const btn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '3D');
        if (btn) { clearInterval(t); window.__city3d = null; btn.click(); res(true); }
        else if (Date.now() - t0 > 4000) { clearInterval(t); res(false); }
      }, 80);
    })`)
    if (!clicked) {
      console.log(`${slug}: кнопка 3D не найдена`)
      continue
    }
    const info3d = await win.webContents.executeJavaScript(`new Promise((res) => {
      const t0 = Date.now();
      const t = setInterval(() => {
        if (window.__city3d && !document.body.innerText.includes('Строю поселение')) {
          clearInterval(t);
          requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
            const c = window.__city3d;
            const cy = c.cam.position.y;
            const gy = c.city.heightAt(c.cam.position.x, c.cam.position.z);
            res({ ok: true, camY: +cy.toFixed(1), groundY: +gy.toFixed(1), r: +c.city.radius.toFixed(0), err: isNaN(cy) || isNaN(gy) });
          }, 400)));
        } else if (Date.now() - t0 > 45000) {
          clearInterval(t);
          res({ ok: false });
        }
      }, 100);
    })`)
    if (info3d.ok) {
      const img3d = await win.webContents.capturePage()
      fs.writeFileSync(path.join(OUT, `${slug}-3d.png`), img3d.toPNG())
      if (TIMES) {
        const setDayBtn = async (label) => {
          await win.webContents.executeJavaScript(`new Promise((res) => {
            const btn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '${label}');
            if (btn) btn.click();
            setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(res)), 750);
          })`)
        }
        await setDayBtn('Вечер')
        fs.writeFileSync(path.join(OUT, `${slug}-3d-evening.png`), (await win.webContents.capturePage()).toPNG())
        await setDayBtn('Ночь')
        fs.writeFileSync(path.join(OUT, `${slug}-3d-night.png`), (await win.webContents.capturePage()).toPNG())

        // Крупные планы ключевых ориентиров (днём и ночью) для проверки деталей и свечения
        const closeShots = await win.webContents.executeJavaScript(`(() => {
          const c = window.__city3d;
          const lms = c?.plan?.landmarks || [];
          return lms.slice(0, 3).map((l, idx) => ({ idx, b: l.b, name: l.name, top: c.city.buildingTop(l.b) })).filter(x => x.top);
        })()`)
        for (const lm of closeShots.slice(0, 3)) {
          await setDayBtn('День')
          await win.webContents.executeJavaScript(`new Promise((res) => {
            const c = window.__city3d;
            const [tx, ty, tz] = ${JSON.stringify(lm.top)};
            const gy = c.city.heightAt(tx, tz);
            const midY = gy + Math.max(4, (ty - gy) * 0.45);
            c.orbit.target.set(tx, midY, tz);
            c.cam.position.set(tx + 46, Math.max(gy + 26, ty + 16), tz + 54);
            c.orbit.update();
            requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(res, 250)));
          })`)
          fs.writeFileSync(path.join(OUT, `${slug}-3d-lm${lm.idx}-day.png`), (await win.webContents.capturePage()).toPNG())
          await setDayBtn('Ночь')
          fs.writeFileSync(path.join(OUT, `${slug}-3d-lm${lm.idx}-night.png`), (await win.webContents.capturePage()).toPNG())
        }
      }
    }
    const dt = ((Date.now() - t0) / 1000).toFixed(1)
    console.log(`${slug}: ${dt}с | 3D=${info3d.ok ? 'ок' : 'таймаут'} camY=${info3d.camY} gndY=${info3d.groundY} | ошибок консоли: ${errors.length}${errors.length ? ' [' + errors[0] + ']' : ''}`)
  }
  app.quit()
})
