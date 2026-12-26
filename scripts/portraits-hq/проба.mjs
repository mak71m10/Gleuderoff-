// Проба моделей AI Horde: node scripts/portraits-hq/проба.mjs id,id [минут] → E:/AI-data/portraits-new/проба/<id>.<модель>.webp
import fs from 'node:fs'
import sharp from 'sharp'
import * as D from './описания.mjs'
const L = JSON.parse(fs.readFileSync(new URL('./люди.json', import.meta.url))), ids = process.argv[2].split(','), END = Date.now() + (+process.argv[3] || 1.6) * 60e3
const O = 'E:/AI-data/portraits-new/проба/'; fs.mkdirSync(O, { recursive: true })
const H = { 'Content-Type': 'application/json', apikey: (fs.readFileSync('E:/AI-data/office-keys.env', 'utf8').match(/^AIHORDE_KEY=(\S+)/m) || [, '0000000000'])[1], 'Client-Agent': 'image-script:1:none' }, A = 'https://aihorde.net/api/v2/generate/'
const M = { albedo31: ['AlbedoBase XL 3.1', 14, 6, 'k_euler_a'], jugger: ['Juggernaut XL', 14, 5, 'k_euler_a'] }
const NEG = 'photo, 3d render, anime, nude, cleavage, bare shoulders, deformed hands, extra fingers, text, watermark, frame, blurry'
const w = (ms) => new Promise((r) => setTimeout(r, ms)); let n = 0
await Promise.all(ids.flatMap((id) => Object.entries(M).map(async ([k, [m, steps, cfg, s]]) => {
  await w(n++ * 1300); const p = (D.rulers[id] || D.peoples[id] || L[id]) + D.STYLE, t = Date.now()
  let j; for (const st of [steps, 14, 8]) { j = await (await fetch(A + 'async', { method: 'POST', headers: H, body: JSON.stringify({ prompt: `${p}. Fully clothed. ### ${NEG}`, params: { width: 832, height: 1024, steps: st, cfg_scale: cfg, sampler_name: s, karras: true, n: 1 }, models: [m], nsfw: false, censor_nsfw: true, r2: false, slow_workers: true }) })).json(); if (j.id) break; console.log(k, st, JSON.stringify(j).slice(0, 160)) }
  if (!j.id) return
  while (Date.now() < END) { await w(9000 + Math.random() * 5000); const c = await (await fetch(A + 'check/' + j.id, { headers: H })).json(); if (!c.done) continue
    const g = (await (await fetch(A + 'status/' + j.id, { headers: H })).json()).generations?.[0]; if (g?.img && !g.censored) await sharp(Buffer.from(g.img, 'base64')).resize(640, 800, { fit: 'cover', position: 'top' }).webp({ quality: 90 }).toFile(`${O}${id}.${k}.webp`); return console.log('✓', id, k, (Date.now() - t) / 1000 | 0) }
  console.log('не успел', id, k); await fetch(A + 'status/' + j.id, { method: 'DELETE', headers: H })
})))
