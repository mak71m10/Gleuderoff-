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
import type { Api } from '../../preload'
import { PLAYER, loadPlayerWorld } from './player/full'

declare global {
  interface Window {
    api: Api
  }
}

// Без Electron (просмотр интерфейса в обычном браузере): мир из resources, сохранение в localStorage
if (!window.api) {
  window.api = {
    // относительный путь — работает и с сервера разработки, и с опубликованной страницы (телефон)
    assetBase: 'default-world/',
    loadWorld: async () => {
      const def = await (await fetch('default-world/world.json', { cache: 'no-cache' })).json()
      let saved = null
      try {
        saved = JSON.parse(localStorage.getItem('gleuderoff.web.world') ?? 'null')
      } catch {
        saved = null
      }
      // сохранённая копия устарела (вышла новая сборка мира) — берём новую; метку build ставит prune-web
      const data = saved && (saved.version ?? 1) >= def.version && saved.build === def.build ? saved : def
      return { dir: 'browser', data }
    },
    saveWorld: async (data) => {
      try {
        localStorage.setItem('gleuderoff.web.world', JSON.stringify(data))
      } catch {
        // в браузере телефона места может не хватить — правки живут до перезагрузки
      }
      return true
    },
    importImage: async () => null,
    openWorldFolder: async () => '',
    onWorldExternal: () => {}
  }
}

// приложение игрока: общий мир + своя страна по коду, ничего не сохраняем
if (PLAYER) {
  window.api.loadWorld = async () => ({ dir: 'player', data: await loadPlayerWorld(window.api.assetBase) })
  window.api.saveWorld = async () => true
}

// отладка в превью: window.__gl.getState().select(...)
if (import.meta.env.DEV) (window as unknown as { __gl: typeof useStore }).__gl = useStore

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
