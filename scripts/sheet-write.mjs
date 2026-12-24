// Карточка каждому живому персонажу (фраза, названия черт, козырь, сцена из прошлого, личная тайна, сила, слабость, примета) —
// бесплатными моделями через FreeLLMAPI. Дописывает scripts/data/склад-людей.json, полные карточки пропускает; правители написаны вручную. Намёки приметы берёт из закрытой базы (магия/люди.json).
//   node scripts/sheet-write.mjs [--limit N] [--threads 3] [--hours 12]     После — node scripts/sheet-detail.mjs
import fs from 'node:fs'
const KEY = fs.readFileSync('E:/AI-data/office-keys.env', 'utf8').match(/^FREELLMAPI_KEY=(.+)$/m)[1].trim()
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : +process.argv[i + 1] }
const OUT = 'scripts/data/склад-людей.json', LADY = JSON.parse(fs.readFileSync('E:/gleuderoff-verdicts/магия/люди.json', 'utf8'))
const w = JSON.parse(fs.readFileSync('resources/default-world/world.json', 'utf8')), P = w.calendar.present
const done = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {}
const rulers = new Set(w.states.map((s) => s.base.rulerId))
// сначала правители, потом люди при должности, потом родня
const rank = (e) => (rulers.has(e.id) ? 3 : 0) + (e.base.props?.occupation && !/^\s*(жена|дочь|сын|мать|отец|сестра|брат|вдова|муж|внук|внучка|младш|старш)/i.test(e.base.title ?? '') ? 1 : 0) + (e.base.secret ? 0.5 : 0)
const todo = w.entries.filter((e) => e.kind === 'character' && LADY[e.id] && !e.base.sheet?.hero?.meter && !done[e.id]?.ace).sort((a, b) => rank(b) - rank(a)).slice(0, arg('--limit', 1e9))
const SIZE = 5, MODELS = ['glm-5.3', 'gemini-3.8-flash', 'deepseek-v4-flash-0731', 'gemini-3.7-flash', 'glm-5.2', 'gemini-3.6-flash', 'gpt-5.6-luna', 'qwen3.8-flash', 'minimax-m3', 'deepseek-v4-pro', 'glm-5.3-flash', 'gemma-4-31b-it']
const BAD = /[A-Za-z一-鿿{}\[\]<>]|маги[яией]|мана(?![а-яё])|чары|заклинан|стихи[яией]|дак[аиуе](?![а-яё])|\d|черновик|данные/i
const names = new Set(Object.values(done).flatMap((x) => [x.edge[0], x.flaw[0], x.ace?.[0] ?? '-'].map((y) => y.toLowerCase())))
const save = () => { const t = OUT + '.tmp'; fs.writeFileSync(t, '{\n' + Object.entries(done).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n'); fs.renameSync(t, OUT) }
const DOM = { Т: 'тело', Р: 'рука', У: 'ум', С: 'слово', В: 'воля' }
const ask = (rows) => `Ты автор персонажей ролевой игры в мире средневекового фэнтези. Для каждого человека сделай карточку, чтобы игрок захотел взять именно его. Карточки не должны быть похожи одна на другую.
"фраза": живая реплика от первого лица, по которой сразу слышен характер, до 14 слов, без пафоса;
"черты": короткие названия (1–3 слова) его личных умений, ровно столько и в том порядке, как в списке областей. Название всегда называет умение, а не порок: число рядом показывает, много его или мало. Не «Сила» и «Ум», а «Хватка грузчика», «Память на лица»;
"козырь": название (2–4 слова) и одно предложение: что он может сделать один раз в год, чтобы помочь своему дому, городу или стране. Действие заметное, но по силам одному человеку;
"было": одна сцена из прошлого в двух коротких предложениях, с предметом или поступком, без вывода;
"тайна": одна личная тайна в одном-двух предложениях, с последствиями, если узнают. Касается только его самого и его дома: без правителей, войн, богов и заговоров против страны. Новых людей по имени не вводи;
"сила": название и предложение, в каком деле он лучше прочих; "слабость": название и предложение, на чём его поймают;
"примета": одна странная мелочь рядом с ним, по духу приметы из скобок, своими словами и без объяснения.
Опирайся на описание, но не повторяй его. Если тайна уже есть, вместо новой напиши "нет". Ребёнку до 13 лет пиши детское: задатки, игры, страхи. Без цифр, без слов «магия», «чары», «харизма», «лидерство», «судьба». Простой русский язык, пол соблюдай.
Ответ — только JSON-массив без пояснений: [{"n":1,"фраза":"…","черты":["…"],"козырь":["…","…"],"было":"…","тайна":"…","сила":["…","…"],"слабость":["…","…"],"примета":"…"}]

${rows.join('\n')}`
const cut = (s, n) => String(s ?? '').replace(/\s+/g, ' ').slice(0, n)
let ok = 0, bad = 0, turn = 0
const rest = new Map() // модель → когда снова спрашивать
async function batch(list) {
  const text = ask(list.map((c, i) => `${i + 1}. ${c.base.name} (${c.base.props?.gender ?? ''}, ${c.base.props?.race ?? ''}${c.from != null ? `, ${Math.floor((P - c.from) / 500)} лет` : ''}). ${cut(c.base.title, 120)}. ${cut(c.base.body || c.base.summary, 480)} Области черт по порядку: ${c.base.sheet.stats.map(([, d, v]) => `${DOM[d]} ${v <= 2 ? 'слабо' : v >= 7 ? 'сильно' : 'средне'}`).join(', ')}.${c.base.secret ? ' Тайна уже есть.' : ''} (дух приметы: ${LADY[c.id].намёк})`))
  const start = turn++ % MODELS.length
  while (!MODELS.some((m) => (rest.get(m) ?? 0) <= Date.now())) await new Promise((r) => setTimeout(r, 5000)) // все на паузе — ждём
  for (let k = 0; k < MODELS.length; k++) {
    const m = MODELS[(k + start) % MODELS.length]
    if ((rest.get(m) ?? 0) > Date.now()) continue
    try {
      const r = await fetch('http://127.0.0.1:31415/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(130000), headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: m, messages: [{ role: 'user', content: text }], max_tokens: 12000, temperature: 0.9 }) })
      const j = await r.json(), t = j.choices?.[0]?.message?.content ?? ''
      if (!t) { rest.set(m, Date.now() + (/daily|quota/i.test(j.error?.message ?? '') ? 1800000 : 65000)); continue }
      const a = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1))
      let n = 0
      for (const x of a) {
        const c = list[x.n - 1], str = (y) => String(y ?? '').replace(/[«»"]/g, (q) => (q === '"' ? '' : q)).trim(), s = x['сила'], f = x['слабость'], a2 = x['козырь'], q = x['черты']
        if (!c || done[c.id]?.ace || ![s, f, a2].every((y) => Array.isArray(y) && y.length === 2) || !Array.isArray(q)) { bad++; continue }
        const st = c.base.sheet.stats, long = [x['фраза'], a2[1], x['было'], x['тайна'], s[1], f[1], x['примета']].map(str), short = [a2[0], s[0], f[0], ...q].map(str)
        const own = c.base.secret || long[3].toLowerCase() === 'нет'
        if (q.length !== st.length || new Set(short.map((y) => y.toLowerCase())).size !== short.length || long.some((y, i) => (i !== 3 || !own) && (BAD.test(y) || y.length < 8 || y.length > 330)) || short.some((y) => BAD.test(y) || y.length < 3 || y.length > 34) || (own && !c.base.secret) || [short[0], short[1], short[2]].some((y) => names.has(y.toLowerCase()))) { bad++; continue }
        for (const y of short.slice(0, 3)) names.add(y.toLowerCase())
        const old = done[c.id] ?? {}
        done[c.id] = { quote: long[0].replace(/^«|»$/g, ''), stats: q.map((y, i) => [str(y).replace(/\s*(?:[—–:-]|\()\s*(?:очень\s+)?(?:средн|мал|мног|умерен|выс|низ|сильн|слаб|хорош|плох|один|два|три|четыре|пять|\d)[а-яё]*\)?\s*$/i, '').replace(/^./, (z) => z.toUpperCase()), st[i][1]]), ace: [short[0], long[1]], was: long[2], ...(c.base.secret ? {} : { mystery: long[3] }), edge: old.edge ?? [short[1], long[4]], flaw: old.flaw ?? [short[2], long[5]], omen: old.omen ?? long[6], by: m }; ok++; n++
      }
      if (n) { save(); return }
    } catch (e) { if (!(e instanceof SyntaxError)) rest.set(m, Date.now() + 20000) }
  }
}
console.log('к работе', todo.length)
const t0 = Date.now()
while (Date.now() - t0 < arg('--hours', 12) * 3600000) {
  const left = todo.filter((c) => !done[c.id]?.ace); if (!left.length) break
  const q = []; for (let i = 0; i < left.length; i += SIZE) q.push(left.slice(i, i + SIZE))
  await Promise.all(Array.from({ length: arg('--threads', 3) }, async () => { while (q.length && Date.now() - t0 < arg('--hours', 12) * 3600000) { await batch(q.shift()); if (q.length % 20 === 0) console.log(`${Math.round((Date.now() - t0) / 60000)} мин: готово ${ok}, отвергнуто ${bad}`) } }))
  await new Promise((r) => setTimeout(r, 15000))
}
console.log('Итого', Object.keys(done).length, 'отвергнуто', bad, 'осталось', todo.filter((c) => !done[c.id]?.ace).length)
