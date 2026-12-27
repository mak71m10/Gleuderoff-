// Просмотр интерфейса в обычном браузере, без Electron: разработка (npm run web)
// и сборка для телефона (npm run build:web → out-web, публикуется страницей)
import { realpathSync } from 'fs'
import { tmpdir } from 'os'
import { resolve } from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { buildMark } from './scripts/lib/build-mark.mjs'

export default defineConfig({
  root: 'src/renderer',
  // свой кэш зависимостей на рабочее дерево: общий node_modules/.vite у разных деревьев путает копии React
  cacheDir: resolve(tmpdir(), `gleuderoff-vite-${Buffer.from(process.cwd()).toString('hex').slice(-16)}`),
  // сайт берёт картинки из готовой сборки игрока
  publicDir: process.env.VITE_NO_PUBLIC ? false : resolve('resources'),
  resolve: { alias: { '@': resolve('src/renderer/src') } },
  plugins: [react(), buildMark()],
  base: './',
  build: { outDir: resolve('out-web'), emptyOutDir: true },
  // node_modules рабочего дерева может быть ссылкой на общую папку — шрифты оттуда тоже отдаём
  server: { port: 5199, fs: { allow: [resolve('.'), realpathSync(resolve('node_modules'))] } }
})
