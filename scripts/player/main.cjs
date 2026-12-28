const { app, BrowserWindow, protocol, net, Menu, ipcMain, shell } = require('electron')
const { existsSync } = require('node:fs')
const { join } = require('node:path')
const { makeShell } = require('./shell.cjs')
const { pathToFileURL } = require('node:url')

protocol.registerSchemesAsPrivileged([{ scheme: 'player', privileges: {
  standard: true, secure: true, supportFetchAPI: true, corsEnabled: true
} }])

app.whenReady().then(() => {
  // программа обновляется по сети: скачанные файлы главнее встроенных, мир и картинки остаются свои
  const base = join(__dirname, 'content/public')
  const own = makeShell(join(app.getPath('userData'), 'app-update'), base), program = own.pick()
  for (const [k, fn] of Object.entries(own.calls)) ipcMain.handle('shell:' + k, (_e, ...a) => fn(...a))
  ipcMain.handle('shell:restart', () => { app.relaunch(); app.quit() })
  protocol.handle('player', request => {
    const url = new URL(request.url)
    let path = ''
    try { path = decodeURIComponent(url.pathname) } catch { /* битый адрес */ }
    if (url.host !== 'local' || !/^\/[\p{L}\p{N}_ ./-]+$/u.test(path) || path.includes('..')) {
      return new Response(null, { status: 404 })
    }
    const fresh = join(program, path)
    return net.fetch(pathToFileURL(existsSync(fresh) ? fresh : join(base, path)).href)
  })
  Menu.setApplicationMenu(null)
  const win = new BrowserWindow({ width: 1366, height: 900, backgroundColor: '#0e191e',
    webPreferences: { preload: join(__dirname, 'preload.cjs'), sandbox: true, nodeIntegration: false, contextIsolation: true } })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://github.com/mak71m10/Gleuderoff-/releases')) shell.openExternal(url)
    return { action: 'deny' }
  })
  // своя страница перезагружается после ввода кода; чужие адреса закрыты
  win.webContents.on('will-navigate', (event, url) => { if (!url.startsWith('player://local/')) event.preventDefault() })
  win.loadURL('player://local/index.html')
})
app.on('window-all-closed', () => app.quit())
