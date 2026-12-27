// Личные страницы героев без страны: site-pages/geroy → out-site/geroy, вход по ссылке …/geroy/#k=КОД.
// Данные героя лежат в закрытой базе (люди/*.json), в сборку идут только зашифрованными. Поле «мастеру» не выходит никогда.
//   node scripts/build-heroes.mjs [папка базы] [файл кодов]
import { createCipheriv, pbkdf2Sync, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import sharp from 'sharp'
const [base = 'E:/gleuderoff-verdicts', codesFile = 'E:/AI-data/gleuderoff-hero-codes.json'] = process.argv.slice(2)
const dir = join(base, 'люди'), OUT = 'out-site/geroy/d', codes = existsSync(codesFile) ? JSON.parse(readFileSync(codesFile, 'utf8')) : {}
const w = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8')), prov = new Map(w.provinces.map((p) => [p.id, p]))
const newCode = () => { const A = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; while (s.length < 24) for (const b of randomBytes(32)) if (b < A.length * 8 && s.length < 24) s += A[b % A.length]; return s }
const img = async (e) => { const f = 'resources/default-world/' + e; return e && existsSync(f) ? 'data:image/webp;base64,' + (await sharp(f).resize(132, 132, { fit: 'cover', position: 'top' }).webp({ quality: 78 }).toBuffer()).toString('base64') : '' }
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true })
for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const { мастеру, ...h } = JSON.parse(readFileSync(join(dir, f), 'utf8')), id = f.slice(0, -5)
  codes[id] ??= newCode()
  const p = prov.get(h.место.провинция); if (!p) throw Error(f + ': нет такой провинции')
  h.карта = { x: p.settlement?.x ?? p.x, y: p.settlement?.y ?? p.y, места: w.provinces.filter((q) => q.name && Math.hypot(q.x - p.x, q.y - p.y) < 330).map((q) => [q.name, q.settlement?.x ?? q.x, q.settlement?.y ?? q.y, q.state === p.state ? 1 : 0]) }
  h.портрет = 'data:image/webp;base64,' + readFileSync(join(dir, h.портрет)).toString('base64')
  h.люди = await Promise.all(h.люди.map(async (l) => [...l, await img(w.entries.find((e) => l[0].split(' ').every((x) => e.base.name.includes(x)))?.base.image)]))
  const text = JSON.stringify(h)
  for (const t of Object.values(мастеру ?? {})) if (text.includes(String(t).slice(0, 40))) throw Error(f + ': в страницу попали заметки мастера')
  const k = pbkdf2Sync(codes[id], 'gleuderoff-geroy', 600000, 48, 'sha256'), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k.subarray(0, 32), iv)
  writeFileSync(join(OUT, k.subarray(32).toString('hex') + '.bin'), Buffer.concat([iv, c.update(gzipSync(text)), c.final(), c.getAuthTag()]))
  console.log(h.имя, Math.round(text.length / 1024) + ' КБ', 'людей с портретом', h.люди.filter((l) => l[3]).length)
}
writeFileSync(codesFile, JSON.stringify(codes, null, 1))
