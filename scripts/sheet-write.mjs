// Сильная сторона, слабость и примета каждому живому персонажу — бесплатными моделями через FreeLLMAPI. Дописывает
// scripts/data/склад-людей.json, готовых пропускает. Намёки приметы берёт из закрытой базы (магия/люди.json).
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
const todo = w.entries.filter((e) => e.kind === 'character' && LADY[e.id] && !done[e.id]).sort((a, b) => rank(b) - rank(a)).slice(0, arg('--limit', 1e9))
const SIZE = 10, MODELS = ['deepseek-v4-flash', 'glm-5.3', 'gemini-3.8-flash', 'deepseek-v4-flash-0731', 'gemini-3.7-flash', 'glm-5.2', 'gemma-4-31b-it']
const BAD = /[A-Za-z一-鿿{}\[\]<>]|маги[яией]|мана(?![а-яё])|чары|заклинан|стихи[яией]|дак[аиуе](?![а-яё])|\d|черновик|данные/i
const names = new Set(Object.values(done).flatMap((x) => [x.edge[0].toLowerCase(), x.flaw[0].toLowerCase()]))
const save = () => { const t = OUT + '.tmp'; fs.writeFileSync(t, '{\n' + Object.entries(done).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n'); fs.renameSync(t, OUT) }
const ask = (rows) => `Ты редактор ролевой игры в мире средневекового фэнтези. Для каждого человека по описанию придумай:
"сила": короткое название (2–4 слова) и одно предложение, в каком именно деле он хорош и чем это видно;
"слабость": название и одно предложение, что ему мешает или на чём его поймают;
"примета": одна странная мелочь, которую замечают рядом с ним. В скобках у каждого дан дух приметы: придумай по нему свой конкретный случай, не переписывай намёк и не объясняй причину.
Сила и слабость должны пригодиться в игре: в споре, бою, торге, розыске, лечении, управлении. Опирайся на детали описания, но не повторяй их дословно. Никаких общих слов («мудрый», «харизма», «лидерство»). Тайн не раскрывай. У ребёнка пиши задатки. Без чисел, без слов «магия», «чары». Простой русский язык, 6–16 слов в предложении, пол соблюдай.
Ответ — только JSON-массив без пояснений: [{"n":1,"сила":["название","предложение"],"слабость":["название","предложение"],"примета":"предложение"}]

${rows.join('\n')}`
const cut = (s, n) => String(s ?? '').replace(/\s+/g, ' ').slice(0, n)
let ok = 0, bad = 0, turn = 0
const rest = new Map() // модель → когда снова спрашивать
async function batch(list) {
  const text = ask(list.map((c, i) => `${i + 1}. ${c.base.name} (${c.base.props?.gender ?? ''}, ${c.base.props?.race ?? ''}${c.from != null ? `, ${Math.floor((P - c.from) / 500)} лет` : ''}). ${cut(c.base.title, 120)}. ${cut(c.base.body || c.base.summary, 480)} (дух приметы: ${LADY[c.id].намёк})`))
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
        const c = list[x.n - 1], s = x['сила'], f = x['слабость'], o = x['примета']
        if (!c || done[c.id] || !Array.isArray(s) || !Array.isArray(f) || typeof o !== 'string') continue
        const all = [...s, ...f, o].map((y) => String(y).trim())
        if (all.length !== 5 || all.some((y) => BAD.test(y) || y.length < 4 || y.length > 170) || names.has(all[0].toLowerCase()) || names.has(all[2].toLowerCase())) { bad++; continue }
        names.add(all[0].toLowerCase()); names.add(all[2].toLowerCase())
        done[c.id] = { edge: [all[0].replace(/\.$/, ''), all[1]], flaw: [all[2].replace(/\.$/, ''), all[3]], omen: all[4], by: m }; ok++; n++
      }
      if (n) { save(); return }
    } catch (e) { if (!(e instanceof SyntaxError)) rest.set(m, Date.now() + 20000) }
  }
}
console.log('к работе', todo.length)
const t0 = Date.now()
while (Date.now() - t0 < arg('--hours', 12) * 3600000) {
  const left = todo.filter((c) => !done[c.id]); if (!left.length) break
  const q = []; for (let i = 0; i < left.length; i += SIZE) q.push(left.slice(i, i + SIZE))
  await Promise.all(Array.from({ length: arg('--threads', 3) }, async () => { while (q.length && Date.now() - t0 < arg('--hours', 12) * 3600000) { await batch(q.shift()); if (q.length % 20 === 0) console.log(`${Math.round((Date.now() - t0) / 60000)} мин: готово ${ok}, отвергнуто ${bad}`) } }))
  await new Promise((r) => setTimeout(r, 15000))
}
console.log('Итого', Object.keys(done).length, 'отвергнуто', bad, 'осталось', todo.filter((c) => !done[c.id]).length)
