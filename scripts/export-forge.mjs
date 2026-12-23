// Выгрузка 3D-движка городов в отдельный генератор (E:/city-forge): без стран, имён и описаний мира.
// Модули стран заменяются заглушками, расы и облик — нейтральными списками из scripts/forge. node scripts/export-forge.mjs [папка]
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const out = process.argv[2] ?? 'E:/city-forge'
const here = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
const COUNTRY = /\/(darkchurch|easttower|ondar|pirates|wasteland|lora8|jaka|yatagan|noksvord|orda|odzukava|veka|dzan|noronado|ofirGrotta|humanSouth|orcCamp|ugluk)$/
const STUB = `export const campStyles = {}, uglukStyles = {}, uglukNames = {}
export const buildOathSquare = () => {}, bowlRadius = () => 1, ruinedCurtain = () => {}, shelter = () => {}`
// замена обязана сработать: если движок поменялся, выгрузка останавливается, а не выпускает наружу лишнее
const swap = (src, pairs, file) => pairs.reduce((s, [re, to]) => { if (!re.test(s)) throw Error(`${file}: не нашёл ${re}`); return s.replace(re, to) }, src)
const patched = {
  'city3d/landmarks.ts': [
    [/const profiles = new Map[^\n]*\n/, ''],
    [/const fallback: Record<string, string> = [^\n]*\n/, ''],
    [/(export function cityProfile\([^\n]*\n)[\s\S]*?\n}/, '$1  return (countries as Record<string, Profile>)[style] ?? {}\n}'],
    [/(const localModels: Record<string, CityMonumentKind> = \{)[\s\S]*?\n}/, '$1}']
  ],
  'city3dMonuments.ts': [[/замок монстаргов\|/, ''], [/морского ордена\|святого ордена/, 'орден'], [/немая палата\|серый дом/, 'тёмная башня']],
  'city3d/wardrobe.ts': [
    [/const palettes = [^\n]*\n/, 'const palettes = new Map<string, string[]>()\n'],
    [/\/[^/\n]*\/\.test\(state\) \|\| /g, ''],
    [/\/Яна\$\/\.test\(state\) \? 'coast'\s*: /, ''],
    [/const vestments = [\s\S]*?: null\n/, 'const vestments: string[] | null = null\n'],
    [/ && state !== '[^']*' && state !== '[^']*'/, '']
  ],
  'renderer/src/city3d.ts': [[/(const CUSTOM_MODULES: Record<string, Country3dModule> = \{)[\s\S]*?\n\}/, '$1}'], [/\/Стена Трёх Тысяч\/i\.test\(nm\)/g, 'false']],
  'city3d/atlas.ts': [[/gleuderoff-facade/, 'facade']],
  'city3d/weather.ts': [[/ \|\| \/[^/\n]*\/\.test\(country\)/, '']]
}
// коды обликов — в понятные названия культур
const NAMES = {
  garef: 'highland', viking: 'fjord', olek: 'timber', krec: 'terem', kogal: 'thatch', tos: 'tuscan', jaka: 'desert', nall: 'adobe', yatagan: 'islands',
  dzan: 'dragon', odzukava: 'paper', orda: 'redclay', silva: 'grove', styria: 'gloom', ondr: 'night', pirt: 'harbor', cray: 'shore', veka: 'cloud', noronado: 'hacienda',
  ofir: 'windtower', noks: 'copper', dctm: 'dusk', etow: 'azure', kagia: 'amber', gren: 'league', exile: 'grey', momit: 'mist', lyria: 'olive', kaya: 'marble',
  argus: 'stone', she: 'ochre', vuf: 'coral', kalt: 'turf', okr: 'forge', buv: 'ash', lup: 'silver', osh: 'chalk', harn: 'oak', temer: 'river', redan: 'plain', uuna: 'flint',
  oblv: 'pale', lrsv: 'rose', reich: 'iron', mgn: 'violet', bolet: 'slate', pavil: 'tent', tavar: 'yew', kulag: 'brick', chea: 'steppe', ntow: 'frost', bezd: 'abyss', kranz: 'peak',
  riflerder: 'moor', nezeria: 'sand', grotta: 'cave', ugluk: 'hut'
}
// генераторы планов: форма контура, явный вид доминант, выбор сетки улиц из настроек
const NODE = `const form = G.form && G.form !== 'round' && G.form !== 'square' ? shapeOf(G) : null
  const rough = (i, j) => {`
const GEN = {
  'city-radial.mjs': [
    [/import \{ monumentKind, MON_SIZE \} from [^\n]*/, "import { kindOf, MON_SIZE, shapeOf } from 'forge:shape'"],
    [/monumentKind\((\w+), N\)/g, 'kindOf($1)'],
    [/const baseR = \(t\) => /, 'const form = shapeOf(G)\n  const baseR = (t) => form(t) * '],
    [/const pl = G\.plaza[^\n]*/, 'const pl = G.keep ?? G.plaza ?? 48 * scale * K.plaza[0], pw = G.keep ?? 48 * scale * K.plaza[1]']
  ],
  'city-dense.mjs': [
    [/import \{ readFileSync \} from 'node:fs'\n/, "import { kindOf, MON_SIZE, shapeOf } from 'forge:shape'\n"],
    [/const profiles = new Map[\s\S]*?\]\)\)\n/, 'const profiles = new Map()\n'],
    [/const pattern = p\./, 'const pattern = g.pattern ? g.pattern : p.'],
    [/const lots = waterside/, 'const lots = g.lots ? g.lots : waterside'],
    [/outside: scale === 'city' \? [^\n]*/, "outside: g.outside ?? (scale === 'city' ? .16 : 0),"],
    [/stretch: Math\.min\([^\n]*/, 'stretch: g.stretch ?? 1.5,'],
    [/gleuderoff-organic/g, 'organic'],
    [/const radial = c\.grow\?\.dense === true/, "const radial = c.grow?.dense === true || G.pattern === 'rings'"],
    [/const baseR = \(t\) => /, 'const form = shapeOf(G)\n  const baseR = (t) => form(t) * '],
    [/blocks, a0 - Math\.PI \/ 2 \+ i \* 2\.2, 16, 11, /, 'blocks, a0 - Math.PI / 2 + i * 2.2, ...(MON_SIZE[kindOf(l.name)] ?? [16, 11]).map((x) => Math.max(9, x * Math.min(1, scale * .8))), '],
    [/const node = \(i,j\) => \{/, NODE],
    // прямоугольная сетка изгибается под форму города: край — сильнее, середина почти не меняется
    [/let wall = \[\[-X-pad,-Y-pad\][^\n]*/, `const node = (i, j) => {
    const p = rough(i, j)
    if (!form || wet && j > 0) return p
    const q = Math.max(Math.abs(p[0]) / X, Math.abs(p[1]) / Y), a = Math.atan2(p[1] / Y, p[0] / X)
    if (q < .01) return p
    const box = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
    let f = Math.max(.6, Math.min(1.45, form(a) * 1.12 / box))
    if (wet) f = 1 + (f - 1) * Math.min(1, -j / ny * 1.6)
    return [p[0] * (1 + (f - 1) * q * q), p[1] * (1 + (f - 1) * q * q)]
  }
  const edge = []
  for (let i = -nx; i <= nx; i++) edge.push([i, -ny])
  for (let j = 1 - ny; j <= ny; j++) edge.push([nx, j])
  for (let i = nx - 1; i >= -nx; i--) edge.push([i, ny])
  for (let j = ny - 1; j > -ny; j--) edge.push([-nx, j])
  let wall = form ? edge.flatMap(([i, j]) => {
    const p = node(i, j)
    if (!i || !j) { const d = i ? [Math.sign(i), 0] : [0, Math.sign(j)], o = add(p, d, pad), t = [-d[1], d[0]]; return [add(o, t, -9), add(o, t, 9)] }
    return [add(p, unit([0, 0], p), pad * (Math.abs(i) === nx && Math.abs(j) === ny ? 1.4 : 1.12))]
  }) : [[-X-pad,-Y-pad],[X+pad,-Y-pad],[X+pad,Y+pad],[-X-pad,Y+pad]]`]
  ],
  'city-organic.mjs': [
    [/import \{ monumentKind, MON_SIZE \} from [^\n]*/, "import { kindOf, MON_SIZE } from 'forge:shape'"],
    [/gleuderoff-organic/g, 'organic'],
    [/import \{ orcSites \} from [^\n]*/, 'const orcSites = {}'],
    [/monumentKind\(([\w.]+), [^)]*\)/g, 'kindOf($1)']
  ],
  'city-profiles.mjs': [[/^\/\*\* домов по населению[\s\S]*$/m, '']]
}
const plugin = {
  name: 'forge',
  setup(b) {
    b.onResolve({ filter: COUNTRY }, () => ({ path: 'stub', namespace: 'stub' }))
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: STUB }))
    // герб в генераторе — простое полотнище: редактор мира и его хранилище не нужны
    b.onResolve({ filter: /\/flagImage$/ }, () => ({ path: 'flag', namespace: 'flag' }))
    b.onLoad({ filter: /.*/, namespace: 'flag' }, () => ({ contents: 'export const flagImage = async () => null' }))
    for (const [file, re] of [['speech.js', /\/city3dSpeech$/], ['races.js', /\/city3dRaces$/]]) {
      b.onResolve({ filter: re }, () => ({ path: file, namespace: 'forge' }))
    }
    b.onLoad({ filter: /.*/, namespace: 'forge' }, (a) => ({ contents: here('./forge/' + a.path) }))
    b.onResolve({ filter: /^forge:shape$/ }, () => ({ path: 'shape.js', namespace: 'forge' }))
    b.onLoad({ filter: /scripts[\\/].*city-(radial|dense|organic|profiles)\.mjs$/ }, (a) => {
      const key = a.path.split(/[\\/]/).at(-1)
      return { contents: swap(readFileSync(a.path, 'utf8').replaceAll('\r\n', '\n'), GEN[key], key), loader: 'js' }
    })
    b.onLoad({ filter: /аналоги-13\.json$/ }, () => ({ contents: 'export default {}', loader: 'js' }))
    b.onLoad({ filter: /стили-стран\.json$/ }, () => ({ contents: 'const looks = {}\nexport default looks', loader: 'js' }))
    b.onLoad({ filter: /src[\\/]renderer[\\/]src[\\/].*\.ts$/ }, (a) => {
      const key = Object.keys(patched).find((k) => a.path.replaceAll('\\', '/').endsWith('/src/' + k))
      const src = readFileSync(a.path, 'utf8').replaceAll('\r\n', '\n')
      return { contents: key ? swap(src, patched[key], key) : src, loader: 'ts' }
    })
  }
}
const world = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const words = new Set([...world.states.map((s) => s.base.name), ...world.provinces.map((p) => p.name), ...world.places.map((p) => p.base.name)].filter((n) => n?.length > 4))
async function pack(file, title, contents) {
  const r = await build({
    stdin: { contents, resolveDir: process.cwd() }, plugins: [plugin], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8',
    external: ['three', 'three/*'], legalComments: 'none', write: false, treeShaking: true, drop: ['console'], define: { 'import.meta.env': '{}' }
  })
  let js = r.outputFiles[0].text.replace(/^\s*\/\/ .*$/gm, '').replace(/^\s*\/\*\*[\s\S]*?\*\/\s*$/gm, '').replace(/\n{2,}/g, '\n')
  for (const [a, b] of Object.entries(NAMES)) js = js.replace(new RegExp(`"${a}((?:-[a-z]+)?)"`, 'g'), `"${b}$1"`).replace(new RegExp(`^(\\s*)${a}: `, 'gm'), `$1${b}: `)
  writeFileSync(join(out, file), `// ${title} Файл собран автоматически, править его руками не нужно.\n` + js)
  // последняя проверка: ни одного имени государства, места или провинции мира
  const hit = [...words].filter((n) => js.includes(n))
  if (hit.length || /lore-|gleuder/i.test(js)) throw Error(`${file}: остались имена мира: ${hit.slice(0, 20).join(', ')} ${js.match(/.{30}(lore-|gleuder).{20}/i)?.[0] ?? ''}`)
  console.log(file, (js.length / 1024).toFixed(0), 'КБ, имён мира нет')
}
await pack('src/engine/city3d.js', '3D-движок поселений: собирает город из плана (дома, улицы, стены, вода, жители).', `export { buildCity, STYLES, pixelsPerMeter } from './src/renderer/src/city3d'
export { weatherNames } from './src/renderer/src/city3d/weather'
export { RACES } from './src/renderer/src/city3dRaces'
export { default as LOOKS } from './docs/города/стили-стран.json'`)
await pack('src/engine/layouts.js', 'Планировка улиц и участков: города и сёла.', `export { default as layout } from './scripts/city-organic.mjs'
export { KINDS, MON_SIZE } from 'forge:shape'`)
