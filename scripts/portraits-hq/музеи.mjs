// Старинные портреты в открытом доступе (CC0): Датская национальная галерея (SMK) и Кливленд → E:/AI-data/portraits-new/арты/музеи/*.jpg + список.json
// (Метрополитен закрылся защитой от программ 26.12.2026 — не трогать.)
import fs from 'node:fs'
const O = 'E:/AI-data/portraits-new/арты/музеи/'; fs.mkdirSync(O, { recursive: true })
const LF = O + 'список.json', L = fs.existsSync(LF) ? JSON.parse(fs.readFileSync(LF)) : {}
const get = async (u) => { try { const r = await fetch(u, { signal: AbortSignal.timeout(25000) }); if (r.ok) return r; console.log(r.status, u.slice(0, 90)) } catch (e) { console.log(e.message, u.slice(0, 90)) } }
const pool = async (a, n, f) => { const q = [...a]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()) })) }
const save = async (k, u, m) => { const f = `${O}${k}.jpg`; if (!fs.existsSync(f)) { const r = await get(u); if (!r) return; fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())) } L[k] = m }
const year = (x) => +(x.production_date?.[0]?.end || '9999').slice(0, 4), S = new Map()
await pool(['portræt', 'mand', 'kvinde', 'gammel', 'konge'].flatMap((k) => [0, 100, 200, 300].map((o) => [k, o])), 4, async ([k, o]) => {
  const j = await (await get(`https://api.smk.dk/api/v1/art/search/?keys=${encodeURIComponent(k)}&filters=%5Bpublic_domain:true%5D,%5Bhas_image:true%5D,%5Bobject_names:maleri%5D&offset=${o}&rows=100`))?.json()
  if (o === 0) console.log(k, 'найдено', j?.found); for (const x of j?.items || []) S.set(x.object_number, x) })
const good = [...S.values()].filter((x) => year(x) <= 1720 && x.image_iiif_id && x.image_height > x.image_width * 1.05)
console.log('SMK: картин', S.size, 'подходит', good.length)
await pool(good, 5, (x) => save('smk' + x.object_number.replace(/\W/g, ''), `${x.image_iiif_id}/full/!700,900/0/default.jpg`, { t: x.titles?.[0]?.title, a: x.production?.[0]?.creator, y: String(year(x)), u: 'https://open.smk.dk/artwork/image/' + x.object_number }))
const c = await (await get('https://openaccess-api.clevelandart.org/api/artworks/?q=portrait&cc0&has_image=1&type=Painting&limit=400&fields=id,title,creation_date_latest,creation_date,images,url,creators'))?.json()
await pool((c?.data || []).filter((x) => x.creation_date_latest <= 1720 && x.images?.web), 5, (x) => save('cma' + x.id, x.images.web.url, { t: x.title, a: x.creators?.[0]?.description, y: x.creation_date, u: x.url }))
fs.writeFileSync(LF, JSON.stringify(L, null, 1)); console.log('портретов', Object.keys(L).length)
