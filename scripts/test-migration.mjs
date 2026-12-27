// node scripts/test-migration.mjs — обновление установленного мира (0.53–0.56) до мира проекта на временной копии.
// Мир автора в «Документах» не открывается.
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const D = 'resources/default-world/', box = mkdtempSync(join(tmpdir(), 'gleuderoff-migration-')), app = join(box, 'app')
try {
  const src = join(app, D), out = join(box, 'main.mjs')
  mkdirSync(join(src, 'maps/cities'), { recursive: true }); mkdirSync(join(src, 'books'))
  cpSync(D + 'world.json', join(src, 'world.json')); mkdirSync(join(src, 'portraits'))
  for (const f of ['hm-ditmar', 'el-valandil', 'nx-dora', 'dy-ham-dea']) cpSync(D + 'portraits/' + f + '.webp', join(src, 'portraits', f + '.webp')) // портретов семь тысяч: проверяем на двух
  cpSync(D + 'maps/cities/erin.plan.json', join(src, 'maps/cities/erin.plan.json'))
  const electron = `const any = () => new Proxy(function () {}, { get: (_, k) => k === 'then' ? undefined : k === Symbol.toPrimitive ? () => '' : any(), apply: () => any(), construct: () => any() })
  export const app = new Proxy({ isPackaged: false, getAppPath: () => ${JSON.stringify(app)}, getPath: () => ${JSON.stringify(box)}, whenReady: () => new Promise(() => {}), requestSingleInstanceLock: () => true }, { get: (o, k) => o[k] ?? any() })
  export const BrowserWindow = any(), dialog = any(), ipcMain = any(), net = any(), protocol = any(), shell = any(), Menu = any(), nativeImage = any(), session = any(), screen = any()`
  await build({
    entryPoints: ['src/main/index.ts'], bundle: true, outfile: out, format: 'esm', platform: 'node', logLevel: 'error',
    banner: { js: "import { createRequire as cr } from 'module'; const require = cr(import.meta.url); const __dirname = '.';" },
    plugins: [{ name: 'stub', setup(b) {
      b.onResolve({ filter: /^electron$/ }, () => ({ path: 'electron', namespace: 'stub' }))
      b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: electron, loader: 'js' }))
      b.onLoad({ filter: /main[\\/]index\.ts$/ }, (a) => ({ contents: readFileSync(a.path, 'utf8') + '\nexport { migrateWorld }', loader: 'ts' }))
    } }]
  })
  const step = (t) => process.env.STEPS && console.log(Math.round(performance.now()), t)
  step('собрано')
  const { migrateWorld } = await import(pathToFileURL(out).href)
  const def = JSON.parse(readFileSync(D + 'world.json', 'utf8')), J = JSON.stringify
  const git = (r, f, enc) => execSync(`git show ${r}:${f}`, { maxBuffer: 1 << 30, encoding: enc })

  for (const [rev, label] of [['v0.56.0', '0.56'], ['v0.55.0', '0.55'], ['74adbe6b9', '0.54'], ['v0.53.0', '0.53']]) {
    const face = { '0.56': 'dy-ham-dea', '0.55': 'el-valandil' }[label] ?? 'hm-ditmar', dir = join(box, label); mkdirSync(join(dir, 'portraits'), { recursive: true })
    const was = JSON.parse(git(rev, D + 'world.json', 'utf8'))
    // то, что мастер сделал сам: правка текста, сдвиг метки, своё место в городе, своя запись, свой портрет
    const mark = was.places.find((p) => p.mapId === 'world'), town = was.maps.find((m) => m.id === 'map-city-erin'), oldH = town.height
    const tobias = was.entries.find((e) => e.id === 'lore-sty-tobias'); tobias.base.body = 'Правка мастера'
    mark.x += 100
    const eco = (w, n) => w.states.find((s) => s.base.name === n).base.econ
    eco(was, 'Лагоса').treasury = 777
    was.places.push({ id: 'my-place', mapId: town.id, x: 500, y: 600, building: 3, base: { name: 'Моё место' }, history: [], from: null, to: null })
    was.entries.push({ id: 'my-entry', kind: 'character', base: { name: 'Мой герой' }, history: [], from: null, to: null })
    writeFileSync(join(dir, 'world.json'), J(was))
    writeFileSync(join(dir, 'portraits', face + '.webp'), git(rev, D + 'portraits/' + face + '.webp'))
    writeFileSync(join(dir, 'portraits/nx-dora.webp'), 'картинка мастера')

    step(label + ": старый мир готов"); await migrateWorld(dir); step("перенесён")
    const now = JSON.parse(readFileSync(join(dir, 'world.json'), 'utf8')), at = (k, id) => now[k].find((x) => x.id === id)
    assert.equal(now.version, def.version); assert(existsSync(join(dir, `world-before-v${def.version}.json`)))
    for (const k of ['maps', 'places', 'entries', 'states', 'provinces']) {
      const ids = now[k].map((x) => x.id), have = new Set(ids)
      assert.equal(have.size, ids.length, `${label}: двойные записи в ${k}: ` + ids.filter((x, i) => ids.indexOf(x) !== i).slice(0, 5))
      assert.deepEqual(def[k].filter((x) => !have.has(x.id)).map((x) => x.id), [], `${label}: не хватает в ${k}`)
    }
    // размеры планов и места внутри городов — как в мире проекта
    const maps = new Map(def.maps.map((m) => [m.id, m])), places = new Map(def.places.map((p) => [p.id, p]))
    for (const m of now.maps) if (m.plan) assert.deepEqual([m.width, m.height, m.image], [maps.get(m.id).width, maps.get(m.id).height, maps.get(m.id).image], m.id)
    const off = now.places.filter((p) => p.mapId !== 'world' && places.has(p.id) && J([p.mapId, p.x, p.y, p.building]) !== J([places.get(p.id).mapId, places.get(p.id).x, places.get(p.id).y, places.get(p.id).building]))
    assert.equal(off.length, 0, `${label}: места не на своих домах: ${off.length}, ${off.slice(0, 3).map((p) => p.id)}`)
    for (const p of now.provinces) if (p.id === 680 || p.id === 739) assert.equal(p.cityMapId, def.provinces.find((x) => x.id === p.id).cityMapId)
    const shifted = now.places.filter((p) => p.mapId === 'world' && places.has(p.id) && p.id !== mark.id && (p.x !== places.get(p.id).x || p.y !== places.get(p.id).y))
    assert.equal(shifted.length, 0, `${label}: метки карты разошлись: ${shifted.map((p) => p.id)}`)
    // v117: года основания и древние города, слово «Опушка» ушло из древа Эльфборна
    for (const m of now.maps) if (m.kind === 'city' && maps.has(m.id)) assert.deepEqual([m.founded, m.ancient], [maps.get(m.id).founded, maps.get(m.id).ancient], m.id)
    assert(!J(now.states.map((s) => s.base.tech)).includes('запретом Опушки'))
    // работа мастера цела
    assert.equal(at('entries', 'lore-sty-tobias').base.body, 'Правка мастера')
    assert.equal(eco(now, 'Лагоса').treasury, 777); assert.equal(eco(now, 'Тоскана').treasury, 45000)
    for (const s of def.states) if (s.base.econ && s.base.name !== 'Лагоса') assert.deepEqual(now.states.find((x) => x.id === s.id).base.econ.special, s.base.econ.special, `${label}: доходы ${s.base.name}`)
    assert.equal(at('entries', 'lore-ly-legate').kind, 'character')
    assert.equal(at('entries', 'my-entry').base.name, 'Мой герой')
    assert.equal(at('places', mark.id).x, mark.x)
    assert.equal(at('places', 'my-place').y, 600 * maps.get(town.id).height / oldH)
    assert.equal(readFileSync(join(dir, 'portraits/nx-dora.webp'), 'utf8'), 'картинка мастера')
    const size = (f) => statSync(f).size
    assert.equal(size(join(dir, 'portraits', face + '.webp')), size(D + 'portraits/' + face + '.webp'), `${label}: новый портрет не пришёл`)
    assert(readdirSync(dir).some((d) => d.startsWith('portraits-before') && existsSync(join(dir, d, face + '.webp'))), 'прежний портрет потерян')
    const again = readFileSync(join(dir, 'world.json'), 'utf8'); await migrateWorld(dir)
    assert.equal(readFileSync(join(dir, 'world.json'), 'utf8'), again, 'повторный запуск меняет мир')
    console.log(`${label} (v${was.version}) → v${now.version}: планов ${now.maps.length}, мест ${now.places.length}, записей ${now.entries.length}, правки мастера целы`)
  }
} finally { rmSync(box, { recursive: true, force: true }) }
process.exit(process.exitCode ?? 0)
