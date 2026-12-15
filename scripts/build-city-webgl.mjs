// node scripts/build-city-webgl.mjs [папка результатов] [папка планов] [git-ревизия мира]
// Две автономные HTML-страницы. Данные берутся из указанной версии, движок из рабочей копии.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildSync } from 'esbuild'

const [out = '.task57/webgl/offline', plans, revision] = process.argv.slice(2)
const read = file => JSON.parse(revision
  ? execFileSync('git', ['show', revision + ':resources/default-world/' + file], { maxBuffer: 64 << 20 })
  : readFileSync(join('resources/default-world', file)))
const world = read('world.json')
const cities = {
  kaslifan: 'Каслифан', tyanyan: 'Тяньян', moniko: 'Монико', holtsshtein: 'Хольцштейн',
  shtainervedel: 'Штайнерведель', laelaste: 'Лаэльастэ', azgkar: 'Азг-Кар', frosedalen: 'Фроседален',
  vaneel: 'Ванеэль', varutamura: 'Варутамура', targuzruk: 'Таргуз-Рук', hazkaran: 'Хазкаран'
}

function data([slug, name]) {
  const id = 'map-city-' + slug
  const map = world.maps.find(m => m.id === id)
  const pv = world.provinces.find(p => p.cityMapId === id)
  const owner = pv?.owners?.at(-1)?.[1] ?? world.places.find(p => p.innerMapId === id)?.base.stateId
  const state = world.states.find(s => s.id === owner)?.base
  const test = plans && slug !== 'hausser'
  const file = 'maps/cities/' + slug + '.plan.json'
  const plan = test ? JSON.parse(readFileSync(join(plans, slug + '.plan.json'))) : read(map?.plan ?? file)
  const places = test ? [] : world.places.filter(p => p.mapId === id).map(p =>
    ({ id: p.id, name: p.base.name, x: p.x, y: p.y, building: p.building ?? null }))
  const issues = []
  if (!map?.plan) issues.push('нет регистрации плана')
  if (map && (map.width !== plan.w || map.height !== plan.h)) issues.push('рамка карты отличается')
  for (const p of places) if (p.building != null && !plan.buildings[p.building]) issues.push(p.name + ' вне плана')
  console.log(name, plan.buildings.length, ...issues)
  const opts = { places, state: state?.name ?? '', gov: state?.government ?? '',
    culture: pv?.culture ?? 'imperial', settlement: pv?.settlement?.type }
  return { id, name, plan, opts, issues, close: ['kaslifan', 'tyanyan', 'moniko'].includes(slug) }
}

mkdirSync(out, { recursive: true })
for (const fps of [true, false]) {
  const title = fps ? 'Хауссер · FPS' : 'Витрина · день и ночь'
  const list = (fps ? [['hausser', 'Хауссер']] : Object.entries(cities)).map(data)
  const js = buildSync({
    entryPoints: ['scripts/qa/city-webgl.js'], bundle: true, minify: true, write: false,
    define: { 'import.meta.env.DEV': 'false' }
  }).outputFiles[0].text
  const file = join(out, fps ? 'hausser.html' : 'cities.html')
  const source = plans && !fps ? 'тестовые планы' : 'сохранённые планы'
  const payload = JSON.stringify({ fps, list }).replaceAll('<', '\\u003c')
  const html = `<!doctype html><html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
<style>body{margin:auto;max-width:950px;background:#171b26;color:#faf3e6;font:16px/1.5 system-ui;padding:12px}
button{font:inherit;padding:8px 20px}canvas,img{display:block;width:100%;height:auto}figure{display:inline-block;margin:1%;width:48%}
pre{white-space:pre-wrap}a{color:#abd9ff}</style>
<h2>${title}</h2>Мир v${Number(world.version)} · ${source} · мобильный режим
<p>${fps ? 'Держите страницу открытой в альбомной ориентации. Четыре прохода по 15 секунд после прогрева.' : 'Обзор, улица и именные здания трёх городов. Для подробностей откройте кадр.'}</p>
<button>Начать</button><p id="status"></p><canvas></canvas><pre></pre><section></section>
<script type="application/json" id="cases">${payload}</script><script>${js.replace(/<\/script/gi, '<\\/script')}</script></html>`
  if (existsSync(file) && !readFileSync(file, 'utf8').includes('<title>' + title + '</title>')) throw Error('Чужой файл ' + file)
  writeFileSync(file, html)
  console.log(file)
}
