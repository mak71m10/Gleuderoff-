import { contextBridge, ipcRenderer } from 'electron'
import type { WorldData } from '../renderer/src/types'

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
  /** файл мира изменён снаружи (вердикты ВПИ) */
  onWorldExternal: (cb: () => void): void => { ipcRenderer.on('world:external', () => cb()) }
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
