const { contextBridge, ipcRenderer } = require('electron')
const call = (k) => (...a) => ipcRenderer.invoke('shell:' + k, ...a)
contextBridge.exposeInMainWorld('shell', { missing: call('missing'), put: call('put'), activate: call('activate'), ok: call('ok'), bad: call('bad'), restart: call('restart') })
