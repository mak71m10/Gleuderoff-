import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/700.css'
import '@fontsource/cormorant-sc/600.css'
import '@fontsource/alegreya-sans/400.css'
import '@fontsource/alegreya-sans/500.css'
import '@fontsource/alegreya-sans/700.css'
import '@fontsource/ruslan-display/400.css'
import '@fontsource/old-standard-tt/400.css'
import '@fontsource/old-standard-tt/400-italic.css'
import '@fontsource/old-standard-tt/700.css'
import '@fontsource/kurale/400.css'
import 'leaflet/dist/leaflet.css'
import './styles.css'
import './books.css'
import App from './App'
import { useStore } from './store'
import { Guard, reloadOnStale } from './components/Trouble'
import { startBack, startTrail } from './back'
import type { Api } from '../../preload'
import type { WorldData } from './types'
import { PLAYER, enterByLink, loadPlayerWorld } from './player/full'
import { kvGet, kvSet } from './update/overlay'
import { masterOverlay } from './update/master'

declare global {
  interface Window {
    api: Api
  }
}

startTrail()
// Без Electron (просмотр интерфейса в обычном браузере): мир из resources, сохранение в localStorage
if (!window.api) {
  startBack()
  // в разработке правки живут до перезагрузки; localStorage['gleuderoff.persist'] = '1' включает хранение
  const persist = !import.meta.env.DEV || localStorage.getItem('gleuderoff.persist') === '1'
  const shipped = async (): Promise<WorldData> => (await fetch('default-world/world.json', { cache: 'no-cache' })).json()
  window.api = {
    // относительный путь — работает и с сервера разработки, и с опубликованной страницы (телефон)
    assetBase: 'default-world/',
    loadWorld: async () => {
      const def = await shipped() as WorldData & { version: number; build?: number }
      let saved = null
      await masterOverlay()
      try {
        const blob = persist ? await kvGet<Blob>('world') : undefined
        saved = JSON.parse(blob ? await blob.text() : localStorage.getItem('gleuderoff.web.world') ?? 'null')
      } catch {
        saved = null
      }
      // сохранённая копия устарела (вышла новая сборка мира) — берём новую; метку build ставит prune-web
      const data = saved && (saved.version ?? 1) >= def.version && saved.build === def.build ? saved : def
      return { dir: 'browser', data }
    },
    saveWorld: async (data) => {
      // мир не помещается в localStorage (35 МБ против 5), поэтому хранится в IndexedDB
      if (persist) { await kvSet({ world: new Blob([JSON.stringify(data)]) }); localStorage.removeItem('gleuderoff.web.world') }
      return true
    },
    importImage: async () => null,
    openWorldFolder: async () => '',
    defaultWorld: shipped,
    backupWorld: async () => { const old = await kvGet<Blob>('world'); if (old) await kvSet({ 'world-before': old }) },
    putImage: undefined,
    buildUpdate: undefined,
    sendUpdate: undefined,
    onWorldExternal: () => {}
  }
}

// приложение игрока: общий мир + своя страна по коду, ничего не сохраняем
if (PLAYER) {
  window.api.loadWorld = async () => { await enterByLink(window.api.assetBase); return { dir: 'player', data: await loadPlayerWorld(window.api.assetBase) } }
  window.api.saveWorld = async () => true
}

// отладка в превью: window.__gl.getState().select(...)
if (import.meta.env.DEV) (window as unknown as { __gl: typeof useStore }).__gl = useStore

if (PLAYER) reloadOnStale()

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Guard><App /></Guard>
  </React.StrictMode>
)
