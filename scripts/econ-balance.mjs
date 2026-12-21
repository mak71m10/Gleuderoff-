// Запуск баланса экономик: node scripts/econ-balance.mjs [--страна "Империя"] [--json]
import { buildSync } from 'esbuild'
import { spawnSync } from 'child_process'
import { mkdirSync } from 'fs'

mkdirSync('node_modules/.cache', { recursive: true })
const out = 'node_modules/.cache/econ-balance.mjs'
buildSync({ entryPoints: ['scripts/econ/balance.mts'], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' })
const r = spawnSync(process.execPath, [out, ...process.argv.slice(2)], { stdio: 'inherit' })
process.exit(r.status ?? 0)
