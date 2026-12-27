// node scripts/portraits-hq/horde.mjs <модель> <минут> <параллельно> [id,id…] [метка] — то же, что рисовать.mjs, но через открытую сеть AI Horde (ключ AIHORDE_KEY в office-keys.env, без него анонимно).
// Заявки не теряются: номера лежат в E:/AI-data/portraits-new/jobs.json, повторный запуск их дожидается.
import fs from 'node:fs'
import sharp from 'sharp'
import * as D from './описания.mjs'
import * as C from './сцены.mjs'
const [model = 'Z-Image-Turbo', min = 55, par = 8, only = '', tag = ''] = process.argv.slice(2)
const ROOT = 'E:/AI-data/portraits-new/', OUT = ROOT + 'out/', short = model.replace(/[^a-z0-9]/gi, '').slice(0, 5).toLowerCase()
const JF = `${ROOT}jobs-${short}${process.env.LANE || ""}.json`, jobs = fs.existsSync(JF) ? JSON.parse(fs.readFileSync(JF, 'utf8')) : {}
const save = () => fs.writeFileSync(JF, JSON.stringify(jobs))
const pf = new URL('./люди.json', import.meta.url), extra = fs.existsSync(pf) ? JSON.parse(fs.readFileSync(pf, 'utf8')) : {}
const P = (o, s) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, s + v]))
const ALL = { ...P(C.houses, C.HSTYLE), ...P(C.gods, C.GSTYLE), ...P(C.gods2, C.GSTYLE), ...P(C.arts, C.ASTYLE), ...P(D.rulers, D.STYLE), ...P(D.peoples, D.PSTYLE), ...P(extra, D.STYLE) }
// Несовершеннолетних не рисуем: сервис делает из детей взрослых или скрывает фильтром, это его защита — не обходить
const W = JSON.parse(fs.readFileSync(new URL('../../resources/default-world/world.json', import.meta.url), 'utf8')), YEAR = 1010
for (const e of W.entries) { const id = String(e.id).replace(/^lore-/, ''); if (ALL[id] && e.from != null && YEAR - (Math.floor(e.from / 500) + 1) < 18) delete ALL[id] }
for (const [k, v] of Object.entries(extra)) if (v.startsWith('CHILD: ')) delete ALL[k]
const f = (id) => `${OUT}${id}${tag}.webp`
const [part, parts] = (process.env.PART || '0/1').split('/').map(Number) // две модели делят список: PART=0/2 и 1/2
const q = (only ? only.split(',') : Object.keys(ALL)).filter((i) => ALL[i] && !fs.existsSync(f(i)) && (jobs[i + tag] || Object.keys(ALL).indexOf(i) % parts === part))
q.sort((a, b) => !!jobs[b + tag] - !!jobs[a + tag]) // после перезапуска сперва забрать поданное: готовое хранится недолго
const H = { 'Content-Type': 'application/json', apikey: (fs.readFileSync('E:/AI-data/office-keys.env', 'utf8').match(/^AIHORDE_KEY=(\S+)/m) || [, '0000000000'])[1], 'Client-Agent': 'image-script:1:none' }, A = 'https://aihorde.net/api/v2/generate/'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), END = Date.now() + min * 60e3
let gate = Promise.resolve(); const slot = () => { const p = gate; gate = gate.then(() => sleep(1300)); return p }
const call = async (u, o = {}) => { await slot(); try { const r = await fetch(A + u, { headers: H, signal: AbortSignal.timeout(60000), ...o }); return { s: r.status, j: await r.json() } } catch (e) { return { s: 0, j: { message: e.message } } } }
let ok = 0, said = ''
console.log(short, 'в очереди', q.length)
async function worker() {
  while (q.length && Date.now() < END) {
    const id = q.shift(), key = id + tag, t0 = Date.now()
    if (fs.existsSync(f(id))) continue
    while (!jobs[key] && Date.now() < END) {
      const { s, j } = await call('async', { method: 'POST', body: JSON.stringify({ prompt: ALL[id] + '. Fully clothed. No text, no frame.', params: { width: id.startsWith('art-') ? 1152 : 832, height: id.startsWith('art-') ? 704 : 1024, steps: 8, cfg_scale: 1, sampler_name: 'k_euler', n: 1 }, models: model.split('+'), nsfw: false, censor_nsfw: true, r2: false, slow_workers: true, shared: false }) })
      if (j.id) { jobs[key] = j.id; save() } else { const m = `${s} ${JSON.stringify(j).slice(0, 220)}`; if (m !== said) console.log(said = m); if (s && s !== 429 && s < 500) return; await sleep(25000 + Math.random() * 20000) }
    }
    while (jobs[key] && Date.now() < END) {
      await sleep(25000 + Math.random() * 10000)
      const { s, j } = await call('check/' + jobs[key])
      if (s === 404 || j.faulted) { console.log('заявка пропала', key, s, (Date.now() - t0) / 1000 | 0); delete jobs[key]; save(); q.unshift(id); break } // очередь долгая: пропавшее — сразу заново, не в конец
      if (!j.done) continue
      const g = (await call('status/' + jobs[key])).j.generations?.[0]; delete jobs[key]; save()
      if (g?.img && !g.censored) { await sharp(Buffer.from(g.img, 'base64')).resize(...(id.startsWith('art-') ? [1200, 720, { fit: 'cover' }] : [640, 800, { fit: 'cover', position: 'top' }])).webp({ quality: 90 }).toFile(f(id)); ok++; console.log('✓', key, (Date.now() - t0) / 1000 | 0) } else console.log('скрыто фильтром', key)
    }
  }
}
await Promise.all(Array.from({ length: +par }, worker))
console.log(short, 'нарисовано', ok, 'осталось', q.length)
