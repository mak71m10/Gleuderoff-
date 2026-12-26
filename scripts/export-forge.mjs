// Выгрузка 3D-движка городов в отдельный генератор (E:/city-forge): без стран, имён и описаний мира.
// Модули стран заменяются заглушками, расы и облик — нейтральными списками из scripts/forge. node scripts/export-forge.mjs [папка]
import { build } from 'esbuild'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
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
words.delete('Колодец') // обычное слово: у колодца набирают воду жители
async function pack(file, title, contents) {
  const r = await build({
    stdin: { contents, resolveDir: process.cwd() }, plugins: [plugin], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8',
    external: ['three', 'three/*', '../assets/folk/*'], legalComments: 'none', write: false, treeShaking: true, drop: ['console'], define: { 'import.meta.env': '{}' }
  })
  let js = r.outputFiles[0].text.replace(/^\s*\/\/ .*$/gm, '').replace(/^\s*\/\*\*[\s\S]*?\*\/\s*$/gm, '').replace(/\n{2,}/g, '\n')
  for (const [a, b] of Object.entries(NAMES)) js = js.replace(new RegExp(`"${a}((?:-[a-z]+)?)"`, 'g'), `"${b}$1"`).replace(new RegExp(`^(\\s*)${a}: `, 'gm'), `$1${b}: `)
  js = js.replace('new URL("./folkWorker.ts"', 'new URL("./folkWorker.js"')
  writeFileSync(join(out, file), `// ${title} Файл собран автоматически, править его руками не нужно.\n` + js)
  // последняя проверка: ни одного имени государства, места или провинции мира
  const hit = [...words].filter((n) => js.includes(n))
  if (hit.length || /lore-|gleuder/i.test(js)) throw Error(`${file}: остались имена мира: ${hit.slice(0, 20).join(', ')} ${js.match(/.{30}(lore-|gleuder).{20}/i)?.[0] ?? ''}`)
  console.log(file, (js.length / 1024).toFixed(0), 'КБ, имён мира нет')
}
await pack('src/engine/city3d.js', '3D-движок поселений: собирает город из плана (дома, улицы, стены, вода, жители).', `export { buildCity, STYLES, Bucket, pixelsPerMeter } from './src/renderer/src/city3d'
export { weatherNames } from './src/renderer/src/city3d/weather'
export { RACES } from './src/renderer/src/city3dRaces'
export { default as LOOKS } from './docs/города/стили-стран.json'
export { createCitizens } from './src/renderer/src/city3d/citizens'
export { Cloth } from './src/renderer/src/city3d/cloth'
export { wardrobe } from './src/renderer/src/city3d/wardrobe'
export { placeProps } from './src/renderer/src/city3d/tasks'`)
// жители: тела, кожа и волосы лежат рядом, портной работает в отдельном потоке
await pack('src/engine/folkWorker.js', 'Портной: считает фигуру и одежду жителя в отдельном потоке.', `import './src/renderer/src/city3d/folkWorker'`)
mkdirSync(join(out, 'src/assets/folk'), { recursive: true })
for (const f of ['folk.bin', 'folk.json', 'skin.webp', 'hair.webp', 'eyes.webp', 'ЛИЦЕНЗИЯ.md']) copyFileSync('src/renderer/src/assets/folk/' + f, join(out, 'src/assets/folk', f))
