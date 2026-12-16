// Подключается к шагам сборки мира: node --import ./scripts/lib/safe-write.mjs scripts/<шаг>.mjs
// На Windows большой world.json сразу после записи коротко держат чужие процессы (антивирус, читатели офиса), и прямая
// перезапись падает с UNKNOWN/EBUSY. Здесь запись world.json идёт во временный файл и заменяет его переименованием с повторами.
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { fileURLToPath } from 'node:url'

const orig = fs.writeFileSync
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
fs.writeFileSync = function (file, data, opts) {
  if (typeof file !== 'string' && !(file instanceof URL)) return orig.call(fs, file, data, opts)
  const p = file instanceof URL ? fileURLToPath(file) : file
  if (!/world\.json$/.test(p)) return orig.call(fs, file, data, opts)
  const tmp = `${p}.${process.pid}.tmp`
  orig.call(fs, tmp, data, opts)
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, p); return }
    catch (e) { if (i >= 120) { fs.rmSync(tmp, { force: true }); throw e } sleep(500) }
  }
}
syncBuiltinESMExports()
