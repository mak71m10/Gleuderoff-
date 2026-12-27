import { contextBridge, ipcRenderer } from 'electron'
import type { WorldData } from '../renderer/src/types'
import type { Meta } from '../renderer/src/update/file'

const api = {
  assetBase: 'world://asset/',
  loadWorld: (): Promise<{ dir: string; data: unknown }> => ipcRenderer.invoke('world:load'),
  saveWorld: (data: unknown): Promise<boolean> => ipcRenderer.invoke('world:save', data),
  importImage: (folder: string): Promise<string | null> => ipcRenderer.invoke('world:importImage', folder),
  openWorldFolder: (): Promise<string> => ipcRenderer.invoke('world:openFolder'),
  /** мир, который пришёл с приложением: общий предок для первого обновления */
  defaultWorld: (): Promise<WorldData> => ipcRenderer.invoke('world:default'),
  backupWorld: (): Promise<void> => ipcRenderer.invoke('world:backup'),
  /** только на ПК: картинка из обновления в папку мира */
  putImage: ((path: string, data: Uint8Array) => ipcRenderer.invoke('world:putImage', path, data)) as ((path: string, data: Uint8Array) => Promise<void>) | undefined,
  /** только на ПК: собрать единый файл обновления; null — отменено */
  buildUpdate: ((o: { title: string; note: string; articles: Record<string, string> }) => ipcRenderer.invoke('world:buildUpdate', o)) as ((o: { title: string; note: string; articles: Record<string, string> }) => Promise<string | null>) | undefined,
  /** только на ПК: собрать обновление и сразу отправить во все приложения; null — отменено */
  sendUpdate: ((o: { title: string; note: string; articles: Record<string, string> }) => ipcRenderer.invoke('world:sendUpdate', o)) as ((o: { title: string; note: string; articles: Record<string, string> }) => Promise<{ text: string; meta: Meta } | null>) | undefined,
  /** файл мира изменён снаружи (вердикты ВПИ) */
  onWorldExternal: (cb: () => void): void => { ipcRenderer.on('world:external', () => cb()) }
}

contextBridge.exposeInMainWorld('api', api)
const call = (k: string) => (...a: unknown[]): Promise<unknown> => ipcRenderer.invoke('shell:' + k, ...a)
contextBridge.exposeInMainWorld('shell', { missing: call('missing'), put: call('put'), activate: call('activate'), ok: call('ok'), bad: call('bad'), restart: call('restart') })

export type Api = typeof api
