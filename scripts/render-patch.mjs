// Перерисовать на карте мира только изменённые места (source-maps/patches.json из rivers-lore.mjs), без полной отрисовки.
//   node scripts/render-patch.mjs [--dry | --готовые | --плитки]   --готовые — взять уже нарисованные куски, --плитки — только плитки из base-render.rgb
//        --dry — только куски в E:/Temp/patches для просмотра
// Правит source-maps/base-render.rgb, плитки z2…z-4 и превью base.webp.
import { spawnSync } from 'node:child_process'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, writeFileSync, writeSync } from 'node:fs'
import sharp from 'sharp'
const K = 8, SW = 4096, SH = 2336, TILE = 1024, OUT = process.env.PATCHES ?? 'E:/Temp/patches', MAPS = 'resources/default-world/maps', dry = process.argv.includes('--dry'), use = process.argv.includes('--готовые') || process.argv.includes('--плитки')
let box = JSON.parse(readFileSync('source-maps/patches.json', 'utf8')).map(([a, b, c, d]) => [Math.max(0, a - 14), Math.max(0, b - 14), Math.min(SW, c + 15), Math.min(SH, d + 15)])
for (let hit = true; hit;) { hit = false; for (let i = 0; i < box.length && !hit; i++) for (let j = i + 1; j < box.length; j++) { const a = box[i], b = box[j]; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) { box[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; box.splice(j, 1); hit = true; break } } }
const crops = box.map(([a, b, c, d]) => [a, b, c - a, d - b]); mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + '/crops.json', JSON.stringify(crops))
console.log('кусков', crops.length, 'площадь', crops.reduce((s, c) => s + c[2] * c[3], 0), 'из', SW * SH)
if (!use) { const r = spawnSync(process.execPath, ['--max-old-space-size=5000', 'scripts/render-map.mjs'], { env: { ...process.env, CROPS: OUT + '/crops.json', OUT }, stdio: 'inherit' }); if (r.status !== 0) process.exit(1) }
if (dry) process.exit()
const fd = openSync('source-maps/base-render.rgb', 'r+'), FW = SW * K
if (!process.argv.includes('--плитки')) for (const [i, [x, y, w, h]] of crops.entries()) { const b = await sharp(`${OUT}/${i}.png`).removeAlpha().raw().toBuffer(), n = w * K * 3, old = Buffer.alloc(n), F = 10 * K
  for (let r = 0; r < h * K; r++) { const at = ((y * K + r) * FW + x * K) * 3; readSync(fd, old, 0, n, at) // край растворяем в прежней карте, чтобы не было шва
    for (let q = 0; q < w * K; q++) { const e = Math.min(1, q / F, (w * K - 1 - q) / F, r / F, (h * K - 1 - r) / F); if (e < 1) for (let j = 0; j < 3; j++) { const i = q * 3 + j, o = r * n + i; b[o] = Math.round(old[i] + (b[o] - old[i]) * e) } }
    writeSync(fd, b, r * n, n, at) } }
// уровень 2 — из полной отрисовки, остальные уменьшаем от него по плиткам с запасом
const region = (X, Y, w, h) => { const b = Buffer.alloc(w * h * 3); for (let r = 0; r < h; r++) readSync(fd, b, r * w * 3, w * 3, ((Y + r) * FW + X) * 3); return b }
let total = 0
// уровень 0 целиком в памяти (115 МБ): из него все мелкие уровни и превью, файл в 1,8 ГБ читается один раз
const MW = FW / 4, MH = SH * K / 4, mid = Buffer.alloc(MW * MH * 3)
for (let r = 0; r < SH * K; r += 1024) { const hh = Math.min(1024, SH * K - r); (await sharp(region(0, r, FW, hh), { raw: { width: FW, height: hh, channels: 3 }, limitInputPixels: false }).resize(MW, hh / 4, { kernel: 'lanczos3', fit: 'fill' }).raw().toBuffer()).copy(mid, r / 4 * MW * 3) }
const midImg = () => sharp(mid, { raw: { width: MW, height: MH, channels: 3 }, limitInputPixels: false })
const tile = async (img, tw, th, z, t) => { if (img.length !== tw * th * 3) throw Error(`плитка ${z}/${t}: лишние каналы цвета`); await sharp(img, { raw: { width: tw, height: th, channels: 3 } }).extend({ right: TILE - tw, bottom: TILE - th, background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 84, effort: 4, alphaQuality: 60 }).toFile(`${MAPS}/tiles/${z}/${t}.webp`); total++ }
for (let z = 2; z >= -4; z--) {
  const s = 2 ** (2 - z), lw = FW / s, lh = Math.round(SH * K / s), need = new Set()
  for (const [x, y, w, h] of crops) for (let ty = Math.floor(y * K / s / TILE); ty <= Math.floor(((y + h) * K - 1) / s / TILE); ty++) for (let tx = Math.floor(x * K / s / TILE); tx <= Math.floor(((x + w) * K - 1) / s / TILE); tx++) need.add(tx + '_' + ty)
  for (const t of need) {
    const [tx, ty] = t.split('_').map(Number), tw = Math.min(TILE, lw - tx * TILE), th = Math.min(TILE, lh - ty * TILE), X = tx * TILE * s, Y = ty * TILE * s, w = Math.min(FW - X, tw * s), h = Math.min(SH * K - Y, th * s)
    if (z <= 0) { const img = await midImg().extract({ left: X / 4, top: Y / 4, width: w / 4, height: h / 4 }).resize(tw, th, { kernel: 'lanczos3', fit: 'fill' }).raw().toBuffer(); await tile(img, tw, th, z, t); continue }
    // мелкие уровни собираем полосами, чтобы не держать всю карту в памяти
    const step = Math.max(s, Math.floor(2048 / s) * s), rows = []
    for (let r = 0; r < h; r += step) { const hh = Math.min(step, h - r); rows.push({ input: await sharp(region(X, Y + r, w, hh), { raw: { width: w, height: hh, channels: 3 }, limitInputPixels: false }).resize(tw, Math.max(1, Math.round(hh / s)), { kernel: 'lanczos3', fit: 'fill' }).raw().toBuffer(), raw: { width: tw, height: Math.max(1, Math.round(hh / s)), channels: 3 }, left: 0, top: Math.round(r / s) }) }
    const img = await sharp({ create: { width: tw, height: th, channels: 3, background: '#000' } }).composite(rows).removeAlpha().raw().toBuffer() // composite добавляет прозрачность: без removeAlpha плитка выходит полосатой
    await tile(img, tw, th, z, t)
  }
}
await midImg().resize(4096, SH, { fit: 'fill' }).webp({ quality: 82 }).toFile(`${MAPS}/base.webp`)
closeSync(fd); console.log('плиток переписано', total)
