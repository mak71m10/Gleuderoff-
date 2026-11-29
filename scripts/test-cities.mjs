// Тест городов для автора: проверяет планы, рельеф, city-check, снимает 2D/3D и собирает HTML-отчёт.
// Запуск: npm run test:cities [slug1 slug2 ...]
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import path from 'node:path'

const DEFAULT_SLUGS = ['himmelskrants', 'erisan', 'santareya', 'korbruk', 'akelata', 'anorlante', 'buktgrim2']
const args = process.argv.slice(2).filter((a) => !a.startsWith('-'))
const slugs = args.length ? args : DEFAULT_SLUGS
const PLANS_DIR = 'resources/default-world/maps/cities'
const SHOTS_DIR = 'source-maps/shots'

console.log('=== 1. Проверка покрытия рельефа (scene.terrain) ===')
const planFiles = readdirSync(PLANS_DIR).filter((f) => f.endsWith('.plan.json'))
let withTerrain = 0
const meta = {}
for (const f of planFiles) {
  const s = f.replace('.plan.json', '')
  const p = JSON.parse(readFileSync(path.join(PLANS_DIR, f), 'utf8'))
  if (p.scene?.terrain) withTerrain++
  if (slugs.includes(s)) {
    meta[s] = {
      buildings: p.buildings?.length ?? 0,
      districts: p.districts?.length ?? 0,
      style: p.scene?.style ?? '?',
      hasTerrain: !!p.scene?.terrain,
      hasKranz: !!p.scene?.kranz
    }
  }
}
console.log(`Планов всего: ${planFiles.length}, с рельефом мира (scene.terrain): ${withTerrain}`)

console.log('\n=== 2. Проверка правил city-check (П1–П11) ===')
const checkOut = execFileSync('node', ['scripts/city-check.mjs', ...slugs], { encoding: 'utf8' })
console.log(checkOut.trim())
const checkMap = {}
for (const line of checkOut.trim().split(/\r?\n/)) {
  const m = line.match(/^(\S+)\s+(.+)$/)
  if (m) checkMap[m[1]] = m[2]
}

const isUp = () =>
  new Promise((res) => {
    const req = http.get('http://localhost:5199/', (r) => { r.resume(); res(r.statusCode === 200) })
    req.on('error', () => res(false))
  })

let viteProc = null
if (!(await isUp())) {
  console.log('\n=== 3. Запускаю локальный веб-превью сервер (localhost:5199) ===')
  viteProc = spawn('npx', ['vite', '--config', 'vite.web.config.ts'], { stdio: 'ignore', shell: true })
  for (let i = 0; i < 40; i++) {
    if (await isUp()) break
    await new Promise((r) => setTimeout(r, 500))
  }
}

console.log('\n=== 4. Быстрая съёмка 2D и 3D через Electron (city-shoot.cjs) ===')
try {
  execFileSync('npx', ['electron', 'scripts/city-shoot.cjs', ...slugs], { stdio: 'inherit', shell: true })
} finally {
  if (viteProc) viteProc.kill()
}

console.log('\n=== 5. Сборка HTML-отчёта ===')
const cards = slugs.map((s) => {
  const m = meta[s] || {}
  const st = checkMap[s] || '?'
  const ok = st === 'ок'
  const img2d = existsSync(path.join(SHOTS_DIR, `${s}-2d.png`)) ? `${s}-2d.png` : ''
  const img3d = existsSync(path.join(SHOTS_DIR, `${s}-3d.png`)) ? `${s}-3d.png` : ''
  return `
    <section class="card">
      <div class="head">
        <h2>${s} <span class="badge ${ok ? 'ok' : 'bad'}">${st}</span></h2>
        <div class="meta">Стиль: <b>${m.style ?? '?'}</b> · Зданий: <b>${m.buildings ?? 0}</b> · Кварталов: <b>${m.districts ?? 0}</b> · Рельеф мира: <b>${m.hasTerrain ? 'да' : 'нет'}</b></div>
      </div>
      <div class="grid">
        <div><div class="cap">2D-план</div>${img2d ? `<img src="${img2d}" alt="2D ${s}"/>` : '<p>Нет снимка</p>'}</div>
        <div><div class="cap">3D-вид</div>${img3d ? `<img src="${img3d}" alt="3D ${s}"/>` : '<p>Нет снимка</p>'}</div>
      </div>
    </section>`
})

const html = `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>Тест городов Gleuderoff</title>
<style>
  body { font-family: system-ui, sans-serif; background: #14161a; color: #e8e2d5; margin: 0; padding: 24px; }
  h1 { margin: 0 0 6px; color: #e2b866; }
  .sub { color: #9ea3ad; margin-bottom: 24px; }
  .card { background: #1d2026; border: 1px solid #2e333d; border-radius: 10px; padding: 16px; margin-bottom: 24px; }
  .head { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 10px; margin-bottom: 12px; }
  h2 { margin: 0; font-size: 20px; text-transform: capitalize; }
  .badge { font-size: 13px; padding: 2px 8px; border-radius: 6px; margin-left: 8px; }
  .badge.ok { background: #1f4d2e; color: #8be0a4; }
  .badge.bad { background: #5a2222; color: #f29b9b; }
  .meta { color: #b5bac4; font-size: 13px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .cap { font-size: 12px; color: #9ea3ad; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.05em; }
  img { width: 100%; border-radius: 6px; border: 1px solid #2e333d; display: block; }
  @media (max-width: 900px) { .grid { grid-template-columns: 1fr; } }
</style></head>
<body>
  <h1>Тест городов Gleuderoff</h1>
  <div class="sub">Планов в мире: ${planFiles.length} · С рельефом карты мира (scene.terrain): ${withTerrain}</div>
  ${cards.join('\n')}
</body></html>`

const outHtml = path.join(SHOTS_DIR, 'report.html')
writeFileSync(outHtml, html)
console.log(`Готово! Отчёт сохранён: ${path.resolve(outHtml)}`)
