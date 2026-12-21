const { app, BrowserWindow, protocol, net, Menu } = require('electron')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')

protocol.registerSchemesAsPrivileged([{ scheme: 'player', privileges: {
  standard: true, secure: true, supportFetchAPI: true, corsEnabled: true
} }])

app.whenReady().then(() => {
  protocol.handle('player', request => {
    const url = new URL(request.url)
    if (url.host !== 'local' || !/^\/[\w./-]+$/.test(url.pathname) || url.pathname.includes('..')) {
      return new Response(null, { status: 404 })
    }
    return net.fetch(pathToFileURL(join(__dirname, 'content/public', url.pathname)).href)
  })
  Menu.setApplicationMenu(null)
  const win = new BrowserWindow({ width: 1366, height: 900, backgroundColor: '#0e191e',
    webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true } })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  // своя страница перезагружается после ввода кода; чужие адреса закрыты
  win.webContents.on('will-navigate', (event, url) => { if (!url.startsWith('player://local/')) event.preventDefault() })
  win.loadURL('player://local/index.html')
})
app.on('window-all-closed', () => app.quit())
