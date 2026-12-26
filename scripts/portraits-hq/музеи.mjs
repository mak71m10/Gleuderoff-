// Старинные портреты в открытом доступе (CC0): музеи Метрополитен и Кливленда → E:/AI-data/portraits-new/арты/музеи/*.jpg + список.json
import fs from 'node:fs'
const O = 'E:/AI-data/portraits-new/арты/музеи/'; fs.mkdirSync(O, { recursive: true })
const LF = O + 'список.json', L = fs.existsSync(LF) ? JSON.parse(fs.readFileSync(LF)) : {}
const get = async (u) => { for (let i = 0; i < 3; i++) try { const r = await fetch(u, { signal: AbortSignal.timeout(25000) }); if (r.ok) return r; await new Promise((s) => setTimeout(s, 1500)) } catch {} }
const pool = async (a, n, f) => { const q = [...a]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()) })) }
const M = 'https://collectionapi.metmuseum.org/public/collection/v1', ids = new Set()
await pool(['portrait man', 'portrait woman', 'bearded man', 'soldier', 'merchant', 'old man', 'old woman', 'nobleman', 'cardinal', 'king', 'scholar'].flatMap((q) => [0, 100, 200, 300, 400].map((o) => [q, o])), 5, async ([q, o]) => { const j = await (await get(`${M}.1/search?hasImages=true&departmentId=11&q=${encodeURIComponent(q)}&limit=100&offset=${o}`))?.json(); for (const i of j?.objectIDs || []) ids.add(i) })
console.log('Метрополитен: картин', ids.size)
const save = async (k, u, m) => { const f = `${O}${k}.jpg`; if (!fs.existsSync(f)) { const r = await get(u); if (!r) return; fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())) } L[k] = m }
await pool([...ids].filter((i) => !L['met' + i]), 10, async (i) => { const j = await (await get(`${M}/objects/${i}`))?.json(); if (j?.isPublicDomain && j.primaryImageSmall && j.objectEndDate <= 1720 && /portrait|man|woman|lady|soldier|cardinal|king|head|scholar|merchant|girl|boy|bishop|saint/i.test(j.title)) await save('met' + i, j.primaryImageSmall, { t: j.title, a: j.artistDisplayName, y: j.objectDate, u: j.objectURL }) })
const c = await (await get('https://openaccess-api.clevelandart.org/api/artworks/?q=portrait&cc0&has_image=1&type=Painting&limit=400&fields=id,title,creation_date_latest,creation_date,images,url,creators'))?.json()
await pool((c?.data || []).filter((x) => x.creation_date_latest <= 1720 && x.images?.web), 6, (x) => save('cma' + x.id, x.images.web.url, { t: x.title, a: x.creators?.[0]?.description, y: x.creation_date, u: x.url }))
fs.writeFileSync(LF, JSON.stringify(L, null, 1)); console.log('портретов', Object.keys(L).length)
