// Герои без страны из закрытой базы (люди/*.json): готовые страницы и личные коды. Поле «мастеру» не выходит никогда.
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
const newCode = () => { const A = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; while (s.length < 24) for (const b of randomBytes(32)) if (b < A.length * 8 && s.length < 24) s += A[b % A.length]; return s }
const img = async (e) => { const f = 'resources/default-world/' + e; return e && existsSync(f) ? 'data:image/webp;base64,' + (await sharp(f).resize(132, 132, { fit: 'cover', position: 'top' }).webp({ quality: 78 }).toBuffer()).toString('base64') : '' }

export async function baseHeroes(w, base = 'E:/gleuderoff-verdicts', codesFile = 'E:/AI-data/gleuderoff-hero-codes.json', domain) {
  const dir = join(base, 'люди'), out = []
  if (!existsSync(dir)) return out
  const codes = existsSync(codesFile) ? JSON.parse(readFileSync(codesFile, 'utf8')) : {}, prov = new Map(w.provinces.map((p) => [p.id, p])), was = JSON.stringify(codes)
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const { мастеру, код, ...h } = JSON.parse(readFileSync(join(dir, f), 'utf8')), id = f.slice(0, -5)
    codes[id] ??= newCode()
    const p = prov.get(h.место.провинция); if (!p) throw Error(f + ': нет такой провинции')
    h.карта = { x: p.settlement?.x ?? p.x, y: p.settlement?.y ?? p.y, имя: p.name, город: p.cityMapId, страна: p.state }
    if (h.фракция) { h.фракция = domain?.(h.фракция); if (!h.фракция) throw Error(f + ': нет такой фракции в мире') }
    if (h.портрет && !h.портрет.startsWith('data:')) h.портрет = 'data:image/webp;base64,' + readFileSync(join(dir, h.портрет)).toString('base64')
    if (h.облик?.сцена && !h.облик.сцена.startsWith('data:')) h.облик.сцена = 'data:image/webp;base64,' + readFileSync(join(dir, h.облик.сцена)).toString('base64')
    h.люди = await Promise.all(h.люди.map(async (l) => [...l, await img(w.entries.find((e) => l[0].split(' ').every((x) => e.base.name.includes(x)))?.base.image)]))
    const text = JSON.stringify(h)
    for (const t of Object.values(мастеру ?? {})) if (text.includes(String(t).slice(0, 40))) throw Error(f + ': в страницу попали заметки мастера')
    out.push({ id, code: codes[id], hero: h })
  }
  if (JSON.stringify(codes) !== was) writeFileSync(codesFile, JSON.stringify(codes, null, 1))
  // готовый список рядом с кодами: из него приложение мастера берёт героев базы, когда отправляет обновление всем
  writeFileSync(join(codesFile, '..', 'gleuderoff-heroes.json'), JSON.stringify(out))
  return out
}
