// node scripts/portraits-hq/к-выпуску.mjs — перед сборкой: прежние размеры перерисованных портретов → src/main/worldV117.ts,
// чтобы новые картинки дошли до установленных приложений, а картинки мастера остались.
import { execSync } from 'node:child_process'
import { readFileSync, statSync, writeFileSync } from 'node:fs'

const P = 'resources/default-world/portraits/', FILE = 'src/main/worldV117.ts', LAST = 'v0.56.0'
const git = (c) => execSync('git -c core.quotepath=off ' + c, { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n')
const want = new Set(git(`diff --name-only --diff-filter=M ${LAST} -- ${P}`).filter((x) => x.endsWith('.webp'))), sizes = new Map()
for (const r of ['v0.50.0', 'v0.51.0', 'v0.52.0', 'v0.53.0', '74adbe6b9', 'v0.55.0', LAST]) for (const l of git(`ls-tree -l ${r} ${P}`)) {
  const m = l.match(/^\S+ blob \S+\s+(\d+)\t(.*)$/)
  if (m && want.has(m[2]) && +m[1] !== statSync(m[2]).size) sizes.set(m[2], (sizes.get(m[2]) ?? new Set()).add(+m[1]))
}
const text = JSON.stringify(Object.fromEntries([...sizes].map(([f, s]) => [f.slice(P.length, -5), [...s]]))).replaceAll('"', "'")
const src = readFileSync(FILE, 'utf8'), next = src.replace(/(OLD_PORTRAIT: Record<string, number\[\]> = ).*/, (_, a) => a + text)
if (process.argv.includes('--check')) { if (next !== src) throw Error('Список портретов устарел: node scripts/portraits-hq/к-выпуску.mjs') } else writeFileSync(FILE, next)
console.log('портретов заменено с 0.56:', sizes.size)
