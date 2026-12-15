// node scripts/bench-city3d-life.mjs <файл.html> — автономный стенд WebGL без сервера.
// Один и тот же ракурс можно проверить в браузере на ПК и в Chrome на Android.
import { readFileSync, writeFileSync } from 'node:fs'
import { buildSync } from 'esbuild'

const output = process.argv[2]
if (!output?.endsWith('.html')) throw Error('Укажите новый файл .html для стенда')
const streets = [
  ['shtainervedel', 'Империя', 'imperial', 'city', [618.84197, 2.45989, 302.7254, 621.66267, 2.00173, 302.40718]],
  ['tyanyan', 'Дзань Цинь', 'cin', 'city', [303.62309, 3.90012, 374.46874, 304.36556, 3.45662, 377.1143]],
  ['targuzruk', 'Дрофтарруг', 'orcish', 'temple', [78.64318, 2.36729, 62.00193, 80.67041, 1.882, 64.22244]],
  ['azgkar', 'Фарвольская лига', 'dwarven', 'town', [395.62757, 2.45048, 251.46893, 394.38732, 2.09332, 253.30153]],
  ['kaslifan', 'Джака', 'desert', 'city', [568.59542, 27.08335, 1238.82183, 569.15987, 26.68372, 1241.23262]]
]
const cases = streets.map(([slug, state, culture, settlement, view]) => ({
  slug, state, culture, settlement, view,
  plan: JSON.parse(readFileSync('resources/default-world/maps/cities/' + slug + '.plan.json', 'utf8'))
}))

async function run(T, buildCity, cases) {
  const log = line => { document.querySelector('pre').textContent += line + '\n' }
  const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  renderer.setSize(915, 412, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  document.querySelector('main').append(renderer.domElement)
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
  for (const { slug, state, culture, settlement, view, plan } of cases) {
    const city = buildCity(plan, 'map-city-' + slug, { state, culture, settlement, places: [], mobile: true, maxTexture: renderer.capabilities.maxTextureSize })
    try {
      const cam = new T.PerspectiveCamera(54, 915 / 412, .07, 12000)
      const [x, z] = city.spawn()
      cam.position.set(x, city.heightAt(x, z) + 1.55, z)
      city.setTime(15, cam.position)
      city.tick(.033, 120, cam)
      cam.position.set(...view.slice(0, 3))
      cam.lookAt(...view.slice(3))
      city.setTime(15, cam.position)
      renderer.toneMappingExposure = city.exposure()
      renderer.shadowMap.needsUpdate = true
      const times = []
      let last = 0
      for (let i = 0; i <= 150; i++) {
        const now = await frame()
        if (document.hidden) throw Error('Повторите замер на активной вкладке')
        if (i > 30) times.push(now - last)
        last = now
        city.tick(1 / 30, 120 + i / 30, cam)
        renderer.render(city.scene, cam)
        if (renderer.getContext().isContextLost()) throw Error('Потерян контекст WebGL')
      }
      const fps = 1000 * times.length / times.reduce((a, b) => a + b)
      const p95 = times.sort((a, b) => a - b)[Math.ceil(times.length * .95) - 1]
      log(state + ' (' + slug + ')  ' + fps.toFixed(1) + ' кадр/с, P95 ' + p95.toFixed(1) + ' мс')
    } finally { city.dispose() }
  }
  renderer.dispose()
  log('Замер завершён')
}

const source = `import * as T from 'three'
import { buildCity } from './src/renderer/src/city3d'
(${run})(T, buildCity, ${JSON.stringify(cases)}).catch(e => document.querySelector('pre').textContent += e.message)`
const { outputFiles } = buildSync({ stdin: { contents: source, resolveDir: process.cwd() }, bundle: true, write: false, minify: true })
const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
writeFileSync(output, `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Жители городов</title><style>body{background:#181b22;color:white;margin:auto;max-width:915px;font:16px sans-serif}canvas{width:100%}pre{white-space:pre-wrap}</style>
<h2>Жители городов · WebGL 915 × 412</h2><main></main><pre>Мобильный режим, 120 интервалов после прогрева. Оставьте вкладку активной.
</pre><script>${js}</script></html>`, { flag: 'wx' })
