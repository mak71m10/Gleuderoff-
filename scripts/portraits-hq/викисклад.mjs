// Старинные портреты с Викисклада (только общественное достояние/CC0) → E:/AI-data/portraits-new/арты/музеи/wm*.jpg + список.json
import fs from 'node:fs'
const O = 'E:/AI-data/portraits-new/арты/музеи/', LF = O + 'список.json', L = JSON.parse(fs.readFileSync(LF)), UA = { 'User-Agent': 'image-script/1.0 (portrait research script)' }
const A = 'https://commons.wikimedia.org/w/api.php?format=json&maxlag=5&', END = Date.now() + (+process.argv[4] || 95) * 1e3, w = (ms) => new Promise((r) => setTimeout(r, ms))
const get = async (u) => { for (let i = 0; i < 3 && Date.now() < END; i++) { try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000) }); if (r.ok) return r; if (i === 2) console.log(r.status, u.slice(0, 110)) } catch {} await w(3000) } }
const cats = process.argv[2].split('|'), n = +process.argv[3] || 40, hit = new Map()
for (const c of cats) {
  const j = await (await get(A + `action=query&generator=categorymembers&gcmtype=file&gcmlimit=${n}&gcmtitle=${encodeURIComponent('Category:' + c)}&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=960&iiextmetadatafilter=LicenseShortName|Artist|DateTimeOriginal`))?.json()
  const P = Object.values(j?.query?.pages || {}); let k = 0
  for (const p of P) { const i = p.imageinfo?.[0]; if (!i || !/public domain|cc0|no restrictions/i.test(i.extmetadata.LicenseShortName?.value || '') || i.height < i.width * 1.08 || i.width < 600) continue; hit.set('wm' + p.pageid, { u: i.thumburl, m: { t: p.title.slice(5), a: (i.extmetadata.Artist?.value || '').replace(/<[^>]+>/g, '').trim().slice(0, 80), y: '', u: i.descriptionurl, из: 'Wikimedia Commons' } }); k++ }
  console.log(c, P.length, '→', k); await w(400)
}
const q = [...hit].filter(([k]) => !L[k]); await Promise.all([0].map(async () => { while (q.length && Date.now() < END) { const [k, x] = q.shift(), r = await get(x.u); if (r) { fs.writeFileSync(`${O}${k}.jpg`, Buffer.from(await r.arrayBuffer())); L[k] = x.m } await w(1100) } }))
fs.writeFileSync(LF, JSON.stringify(L, null, 1)); console.log('всего', Object.keys(L).length, 'не успел', q.length)
