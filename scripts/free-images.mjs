// Картинки для записей без картинки через бесплатный FreeLLMAPI (локально, http://127.0.0.1:31415).
// Чат-модель пишет английский промпт по данным записи, рисует IMG_MODEL (лучше всего
// IMG_MODEL=@cf/black-forest-labs/flux-1-schnell — Cloudflare, ~2 с на картинку; CogView 3 Flash — 10 в сутки),
// скрипт срезает угол с пометкой «AI生成» и кладёт 384×480 WebP в resources/default-world/portraits/<id>.webp.
//   node scripts/free-images.mjs [--kinds character,artifact,organization,religion] [--limit N] [--ids id1,id2] [--dry]
//   --local [--part 0/2] — рисовать своей видеокартой (scripts/sd.mjs; SD_PORT/SD_BACKEND как в tools/sd/ОЧЕРЕДЬ.md),
//   промпт всё равно пишет бесплатная чат-модель. У CogView через FreeLLMAPI лимит 10 картинок в сутки.
// Ключ — FREELLMAPI_KEY в E:/AI-data/office-keys.env (не печатается). Уже нарисованные файлы пропускаются.
// После — node scripts/portraits-link.mjs (он же шаг конвейера) прописывает base.image.
import fs from 'node:fs'
import sharp from 'sharp'

const API = process.env.FREELLM_URL || 'http://127.0.0.1:31415/v1'
const KEY = process.env.FREELLMAPI_KEY || (fs.readFileSync('E:/AI-data/office-keys.env', 'utf8').match(/^FREELLMAPI_KEY=(.+)$/m) || [])[1]?.trim()
if (!KEY) { console.error('Нет FREELLMAPI_KEY'); process.exit(1) }
const IMG_MODEL = process.env.IMG_MODEL || 'cogview-3-flash'
const DIR = 'resources/default-world/portraits/'
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1] }
const kinds = arg('--kinds', 'character,artifact,religion,organization').split(',')
const limit = +arg('--limit', 1e9)
const ids = (arg('--ids-file', '') ? fs.readFileSync(arg('--ids-file'), 'utf8') : arg('--ids', ''))?.split(',').map((x) => x.trim()).filter(Boolean)
const dry = process.argv.includes('--dry')
const local = process.argv.includes('--local')
const [pi, pn] = arg('--part', '0/1').split('/').map(Number)
const sd = local && !dry ? await import('./sd.mjs') : null
const SD_NEG = '(nude, topless, bare chest, breasts, nipples, cleavage:1.7), (photograph, dslr, bokeh:1.3), (asian, east asian:1.4), epicanthic fold, monolid eyes, (beanie, knit hat, cowboy hat, wide brim hat, eyeglasses, hoodie, sweater, modern clothing:1.3), full body, legs, (cleavage, shirtless, nude, nsfw:1.4), text, letters, watermark, signature, frame border, picture frame, blurry, lowres, deformed, extra fingers, extra limbs, cartoon, anime, 3d render'
const H = { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }

const w = JSON.parse(fs.readFileSync('resources/default-world/world.json', 'utf8'))
const file = (e) => DIR + String(e.id).replace(/^lore-/, '') + '.webp'
const todo = w.entries
  .filter((e) => (ids.length ? ids.includes(e.id) && !(process.env.SKIP_DONE && fs.existsSync(file(e))) : kinds.includes(e.kind) && !e.base?.image && !fs.existsSync(file(e))))
  .sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind))
  .sort((a, b) => (ids.length ? ids.indexOf(a.id) - ids.indexOf(b.id) : 0))
  .filter((e, i) => i % pn === pi)
  .slice(0, limit)
console.log(`Нарисовать: ${todo.length} (${kinds.join(', ')}), ${local ? 'своя видеокарта, порт ' + (process.env.SD_PORT || 'по умолчанию') : 'модель ' + IMG_MODEL}`)
if (sd) await sd.startSd()

const STYLE = {
  character: 'Half-length portrait, oil painting, old master style, medieval clothing, natural light, plain dark background. Northern European face (Scandinavian, Germanic or Baltic features) regardless of culture; clothing and setting follow the culture.',
  artifact: 'Still life oil painting of a single object on a dark cloth, old master style, dramatic chiaroscuro light, detailed craftsmanship.',
  organization: 'Oil painting, old master style: an emblematic scene or banner that represents this order or guild, medieval fantasy, no lettering.',
  god: 'Oil painting, old master style, altarpiece: a single deity figure in half length, Northern European face, fair skin, hair with a golden sheen, amber eyes, medieval sacred garments, fully clothed, no lettering.',
  people: 'Oil painting, old master style: three people of this folk standing together, Northern European faces, fair skin, golden hair, amber eyes, medieval mountain clothing, fully clothed, no lettering.',
  religion: 'Oil painting, old master style: a sacred symbol and an altar or shrine of this faith, medieval fantasy, candle light, no lettering.'
}
const NEG = 'No text, no letters, no watermark, no frame, no glasses, no modern clothes, no photo look, no nudity.'

async function chat(content) {
  const r = await fetch(API + '/chat/completions', { method: 'POST', headers: H, body: JSON.stringify({ model: 'auto', messages: [{ role: 'user', content }], max_tokens: 300, temperature: 0.6 }) })
  const j = await r.json(); return (j.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim()
}
// раса и пол — первой фразой: FLUX не понимает отрицаний, поэтому облик описываем прямо
function who(e) {
  const p = e.base.props || {}, r = String(p.race || ''), f = /жен|female|ж$/i.test(String(p.gender || ''))
  const sex = f ? 'woman' : 'man'
  if (/полуорк/i.test(r)) return `Fantasy half-orc ${sex}, green-tinged skin, small tusks jutting from the lower jaw, heavy jaw.`
  if (/орк/i.test(r)) return `Fantasy orc ${sex} (an orc, not a human): green skin, big lower tusks jutting up from the jaw, heavy brow ridge, broad flat nose, fierce face.`
  if (/дварф/i.test(r)) return `A dwarf ${sex}: short and stocky, broad weathered face, ${f ? 'braided hair' : 'long braided beard'}, rounded human ears.`
  if (/гном/i.test(r)) return `A gnome ${sex}: very small, large nose, bright eyes, rounded human ears.`
  if (/златай|златаец/i.test(r)) return `A human ${sex} of a mountain people: Northern European face, fair skin, hair with a golden sheen, amber or honey-coloured eyes, normal rounded human ears.`
  if (/тролл/i.test(r)) return `A troll ${sex}: huge, grey stony skin, long nose, small eyes.`
  if (/огр/i.test(r)) return `An ogre ${sex}: huge brutish build, grey-brown warty skin, heavy jaw with small underbite tusks, small eyes.`
  if (/гоблин/i.test(r)) return `A goblin ${sex}: small, green skin, large pointed ears, sharp teeth.`
  if (/скугг/i.test(r)) return `A skugga ${sex}: tall gaunt humanlike being, very pale ashen skin, sharp cheekbones, clawed fingers${/высш/i.test(r) ? ', dark feathered wings folded like a cloak' : ''}.`
  if (/ящер/i.test(r)) return `A lizardfolk ${sex}: reptilian scaled face, slit eyes, no hair.`
  if (/тёмн.*эльф|дроу/i.test(r)) return `A dark elf ${sex}: ash-grey skin, white hair, long pointed ears.`
  if (/эльф|elf/i.test(r)) return `An elf ${sex} with long pointed ears.`
  if (/человек|норд|^$/i.test(r)) return `A human ${sex}, Northern European face, normal rounded human ears.`
  return `A ${sex}.`
}
// своя видеокарта (SD-турбо, cfg 1.8) почти не слышит фразу о расе — добавляем веса и запреты
function sdRace(e) {
  const r = String(e.base.props?.race || '')
  if (/орк/i.test(r)) return ['(orc:1.5), (green skin:1.4), (small tusks:1.3), heavy brow, ', '(elf, pointed ears:1.6), pale skin, delicate face']
  if (/тролл/i.test(r)) return ['(cave troll monster:1.6), (grey stone-like skin:1.5), (huge brutish face:1.4), dull small eyes, massive hands, ', '(human, handsome, elf, pointed ears, long hair:1.5), smooth skin']
  if (/огр/i.test(r)) return ['(ogre monster:1.6), (grey-brown warty skin:1.4), (huge brutish face, underbite tusks:1.4), bald, small eyes, ', '(human, handsome, elf, pointed ears, long hair:1.5), slender']
  if (/гоблин/i.test(r)) return ['(goblin:1.5), (small green-skinned:1.3), large pointed ears, sharp teeth, ', 'handsome, tall']
  if (/скугг/i.test(r)) return [(/высш/i.test(r) ? '(dark feathered wings folded like a cloak:1.4), ' : '') + '(very pale ashen skin:1.3), tall gaunt humanlike, sharp cheekbones, clawed fingers, black or silver hair, ', '(elf, pointed ears:1.4), tan skin, blond']
  if (/тёмн.*эльф|дроу/i.test(r)) return ['(dark elf:1.4), (ash-grey skin:1.3), white hair, (pointed ears:1.2), ', 'blond, tan skin']
  if (/дварф/i.test(r)) return ['(dwarf:1.4), (stocky:1.2), broad face, ', '(elf, pointed ears:1.5), slender']
  if (/гном/i.test(r)) return ['(gnome:1.4), large nose, ', '(elf, pointed ears:1.5)']
  if (/тролл/i.test(r)) return ['(troll:1.5), (grey stone skin:1.4), long nose, ', '(elf, pointed ears:1.5), human skin']
  if (/златай|златаец/i.test(r)) return ['(golden blonde hair:1.4), (amber eyes:1.2), fair skin, ', '(black hair, dark hair:1.4), (elf, pointed ears:1.5)']
  if (/эльф|elf/i.test(r)) return ['(elf, pointed ears:1.3), ', '']
  return ['(blond or light brown hair:1.1), ', '(elf, pointed ears:1.4)']
}
// --prompts файл.json — готовые описания { id: 'english prompt' }, чат-модель не нужна
const READY = arg('--prompts', '') ? JSON.parse(fs.readFileSync(arg('--prompts'), 'utf8')) : {}
async function prompt(e) {
  if (READY[e.id]) return READY[e.id]
  const b = e.base, p = b.props || {}
  // FAST_PROMPT=1: облик уже описан по-английски в props.look — без чат-модели (экономит 20–30 с на портрет)
  if (process.env.FAST_PROMPT && e.kind === 'character' && IMG_MODEL === 'pollinations') {
    // облик у династий заготовлен шаблоном («rich velvet coat with a brooch» у сотен) — разводим одежду, фон, свет и позу
    // постоянным выбором по id, чтобы семья не выходила одинаковой
    const h = (k) => [...(e.id + k)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7)
    const pick = (k, a) => a[h(k) % a.length]
    const f = /жен|female/i.test(String(p.gender || ''))
    const color = pick('c', ['deep blue', 'forest green', 'rust red', 'mustard ochre', 'charcoal grey', 'plum', 'undyed linen and brown', 'black', 'teal', 'russet', 'slate blue', 'olive', 'burgundy', 'cream and gold'])
    const cloth = f
      ? pick('g', [`${color} wool gown with a laced bodice`, `${color} brocade dress with slashed sleeves`, `${color} surcoat over a linen chemise`, `${color} fur-trimmed mantle`, `simple ${color} kirtle and apron`, `${color} silk houppelande`, `${color} riding cloak with a hood`])
      : pick('g', [`${color} doublet with a fur collar`, `${color} quilted gambeson`, `steel breastplate over a ${color} tunic`, `${color} wool cloak pinned at the shoulder`, `${color} long robe of a scholar`, `${color} leather jerkin`, `chainmail and a ${color} surcoat`, `${color} fur-lined houppelande`])
    const extra = pick('x', [f ? 'linen veil' : 'bare head', 'simple circlet', 'no jewellery', 'a heavy chain of office', 'a ring on the hand', 'a small book in hand', f ? 'pearl hairnet' : 'felt cap', 'a sword hilt visible', 'gloves held in hand', 'a sprig of herbs'])
    const bg = pick('b', ['plain dark background', 'stone wall and a narrow window', 'dark green drapery', 'candle-lit chamber', 'faint landscape through a window', 'warm brown backdrop', 'grey castle hall'])
    const light = pick('l', ['soft window light from the left', 'warm candle light', 'cool daylight', 'dramatic chiaroscuro'])
    const pose = pick('p', ['three-quarter view', 'facing the viewer', 'turned slightly to the right', 'looking aside'])
    const look = String(p.look || cloth).replace(/rich velvet coat with a brooch|rich velvet coat/gi, cloth).slice(0, 400)
    const rank = /корол|княз|импер|герцог|правит|king|queen|prince/i.test(String(b.title || p.occupation || '')) ? 'regal bearing, ' : /монах|аббат|жрец|епископ|клир|мать|сестра/i.test(String(p.occupation || '')) ? 'religious habit, ' : ''
    const beast = /орк|огр|тролл|гоблин|скугг|ящер|дварф|гном/i.test(String(p.race || ''))
    if (beast) return `${who(e)} ${rank}${look}, ${extra}, fully clothed, high collar, ${pose}. Dark fantasy character portrait, oil painting, painterly brushwork, ${light}, ${bg}, detailed non-human face, no text, no frame. ${who(e)}`
    return `${who(e)} ${rank}${look}, ${extra}, ${pose}. Half-length Renaissance oil portrait in the manner of Hans Holbein and Rembrandt, painterly brushwork, muted natural colours, the painting fills the whole image edge to edge with no frame, no border, no signature, no text, ${light}, ${bg}, detailed realistic face, natural asymmetry.`
  }
  if (process.env.FAST_PROMPT && e.kind === 'character' && p.look) {
    const rank = /корол|княз|импер|герцог|граф|маркграф|правит|king|queen|prince/i.test(String(b.title || '')) ? 'noble ruler in rich garments, ' : /монах|аббат|жрец|епископ|клир/i.test(String(b.title || '')) ? 'cleric in plain robes, ' : ''
    return `${who(e)} ${rank}${String(p.look).slice(0, 400)}. ${STYLE.character} ${NEG}`
  }
  const facts = [`Name: ${b.name}`, b.title && `Title: ${b.title}`, b.summary && `Summary: ${b.summary}`, Object.entries(p).map(([k, v]) => `${k}: ${v}`).join('; '), (b.tags || []).length && `Country/tags: ${b.tags.join(', ')}`].filter(Boolean).join('\n')
  const t = await chat(`Write one English image prompt (max 70 words, one paragraph, no quotes, no names) for a fantasy world picture of this ${e.kind}. Describe only what is visible: ${e.kind === 'character' ? 'age, gender, hair, face, clothing, pose, one telling detail' : 'shape, materials, colours, setting'}. Data (Russian):\n${facts}\nNever mention writing, signs, letters, labels or banners with words. Reply with the prompt only.`)
  const lead = e.kind === 'character' ? who(e) + ' ' : ''
  return `${lead}${t.split('\n')[0].slice(0, 600)} ${STYLE[e.kind] || STYLE.artifact} ${NEG}`
}
// IMG_MODEL=pollinations — бесплатный облачный FLUX без ключа (image.pollinations.ai): 1 картинка в 45 с на сеть,
// ~1900 в сутки, видеокарта компьютера не нужна. Снизу справа — метка сервиса, её срезаем при обрезке.
// С ключом POLLINATIONS_KEY (E:/AI-data/office-keys.env) — gen.pollinations.ai без ожидания и метки, модель POLL_MODEL
// (по умолчанию z-image-turbo — больше всех похож на живопись); параллельность — несколькими процессами --part i/n.
const POLL_KEY = process.env.POLLINATIONS_KEY || (fs.readFileSync('E:/AI-data/office-keys.env', 'utf8').match(/^POLLINATIONS_KEY=(.+)$/m) || [])[1]?.trim()
const POLL_MODEL = process.env.POLL_MODEL || 'z-image-turbo'
// Бесплатный баланс ключа небольшой (~100 картинок), потом INSUFFICIENT_BALANCE — тогда на час уходим на путь без ключа
// (FLUX, 1 картинка в 45 с) и снова пробуем ключ. Пополнять баланс деньгами — только автор.
let lastPoll = 0, keyOffUntil = 0, lastKeyed = false
async function drawPoll(text, seed) {
  for (let i = 0; i < 8; i++) {
    const keyed = POLL_KEY && Date.now() > keyOffUntil
    const wait = keyed ? (i ? 10000 * i : 0) : lastPoll + 46000 - Date.now(); if (wait > 0) await new Promise((s) => setTimeout(s, wait))
    if (!keyed) lastPoll = Date.now()
    const q = encodeURIComponent(text.slice(0, 900))
    const url = keyed ? `https://gen.pollinations.ai/image/${q}?model=${POLL_MODEL}&width=768&height=960&nologo=true&seed=${seed}`
      : `https://image.pollinations.ai/prompt/${q}?width=768&height=960&model=flux&nologo=true&seed=${seed}`
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(180000), headers: keyed ? { Authorization: 'Bearer ' + POLL_KEY } : {} })
      const buf = Buffer.from(await r.arrayBuffer())
      if (r.ok && /image/.test(r.headers.get('content-type') || '')) return { buf, keyed }
      const msg = buf.toString('utf8', 0, 300)
      if (keyed && /INSUFFICIENT_BALANCE/.test(msg)) { keyOffUntil = Date.now() + 3600000; console.log('   баланс ключа кончился — час рисую без ключа'); continue }
      console.log('   повтор:', r.status, msg.slice(0, 140))
    } catch (err) { console.log('   повтор:', err.message) }
  }
  return null
}
async function draw(text, seed = 1) {
  if (IMG_MODEL === 'pollinations') { const r = await drawPoll(text, seed); lastKeyed = !!r?.keyed; return r?.buf || null }
  for (let i = 0; i < 12; i++) {
    const r = await fetch(API + '/images/generations', { method: 'POST', headers: H, body: JSON.stringify({ model: IMG_MODEL, prompt: text, n: 1, size: '1024x1024', response_format: 'b64_json' }) })
    const j = await r.json().catch(() => ({}))
    const b = j.data?.[0]?.b64_json; if (b) return Buffer.from(b, 'base64')
    const u = j.data?.[0]?.url; if (u) return Buffer.from(await (await fetch(u)).arrayBuffer())
    console.log('   повтор:', r.status, JSON.stringify(j.error || j).slice(0, 160))
    await new Promise((s) => setTimeout(s, r.status === 502 ? 20000 : 15000 * Math.min(i + 1, 3)))
  }
  return null
}

let ok = 0, fail = 0
for (const [n, e] of todo.entries()) {
  const t0 = Date.now()
  try {
    const p = await prompt(e)
    if (dry) { console.log(e.id, '|', p); continue }
    if (sd) {
      const ch = e.kind === 'character'
      const [rp, rn] = ch ? sdRace(e) : ['', '']
      const seed = [...e.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 1e9
      const req = { prompt: (ch ? 'oil painting, old master, head and shoulders portrait, face in focus, (fully clothed, high collar, layered medieval clothes:1.4), ' + rp : 'oil painting, old master, ') + p.replace(NEG, ''), negative: rn ? `${SD_NEG}, ${rn}` : SD_NEG, width: 448, height: 560, steps: 7, cfg: 1.8, seed }
      let png
      // sd-server иногда падает (fetch failed) — перезапускаем и повторяем один раз
      try { png = await sd.txt2img(req) } catch (err) { console.log('   sd-server упал, перезапуск:', err.message); sd.stopSd(); await new Promise((r) => setTimeout(r, 5000)); await sd.startSd(); png = await sd.txt2img(req) }
      await sharp(png).resize(384, 480).webp({ quality: 86 }).toFile(file(e))
      ok++; console.log(`✓ ${n + 1}/${todo.length} ${e.id} ${e.base.name} (${((Date.now() - t0) / 1000).toFixed(0)} с)`); continue
    }
    const png = await draw(p, [...e.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 1e9)
    if (!png) { fail++; console.log(`✗ ${e.id} ${e.base.name}`); continue }
    if (IMG_MODEL === 'pollinations') {
      // 768×960: метка сервиса в правом нижнем углу — берём 720×900 сверху по центру
      const m = await sharp(png).metadata(), k = m.width / 768
      if (lastKeyed) await sharp(png).resize(384, 480).webp({ quality: 88 }).toFile(file(e))
      else await sharp(png).extract({ left: Math.round(24 * k), top: 0, width: Math.round(720 * k), height: Math.round(900 * k) }).resize(384, 480).webp({ quality: 88 }).toFile(file(e))
      ok++; console.log(`✓ ${n + 1}/${todo.length} ${e.id} ${e.base.name} (${((Date.now() - t0) / 1000).toFixed(0)} с)`); continue
    }
    // CogView: пометка «AI生成» в правом нижнем углу — берём 752×940 сверху по центру и сводим к 384×480
    // FLUX (Cloudflare): квадрат, снизу слева бывает каракуля-«подпись» — берём середину 4:5 без нижней полосы
    const m = await sharp(png).metadata(), k = m.width / 1024
    const box = /flux/i.test(IMG_MODEL) ? { left: 128, top: 0, width: 768, height: 960 } : { left: 136, top: 0, width: 752, height: 940 }
    await sharp(png).extract({ left: Math.round(box.left * k), top: 0, width: Math.round(box.width * k), height: Math.round(box.height * k) }).resize(384, 480).webp({ quality: 86 }).toFile(file(e))
    ok++; console.log(`✓ ${n + 1}/${todo.length} ${e.id} ${e.base.name} (${((Date.now() - t0) / 1000).toFixed(0)} с)`)
  } catch (err) { fail++; console.log(`✗ ${e.id}: ${err.message}`) }
}
if (sd) sd.stopSd()
console.log(`Готово: нарисовано ${ok}, не вышло ${fail}. Теперь: node scripts/portraits-link.mjs`)
