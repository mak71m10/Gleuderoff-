// Законы, указы и договоры хода: официальные листы в библиотеку, карточку страны и зал голосования. Повторный запуск безопасен.
// node scripts/acts.mjs docs/акты/1010-ячори.json     Только то, что известно всем: тайное сюда не писать.
import fs from 'node:fs'
const F = 'resources/default-world/world.json', w = JSON.parse(fs.readFileSync(F, 'utf8')), list = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const state = (n) => w.states.find((s) => s.base.name === n) ?? (() => { throw Error('Нет страны ' + n) })()
const put = (e) => { const i = w.entries.findIndex((x) => x.id === e.id); if (i < 0) w.entries.push(e); else w.entries[i] = e }
const hash = (s) => { let h = 7; for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000 }
/** кто как голосовал: счёт известен из вердикта, места раздаём по склонности партий */
function roll(L, b, lean, t) {
  const live = L.members.map((m, i) => ({ m, i })).filter(({ m }) => (m.from ?? -1e9) <= b.date && (m.to == null || m.to > b.date))
  const out = L.members.map(() => ' '), sorted = live.map((x) => ({ ...x, s: (lean[x.m.faction] ?? 0.5) + (hash(b.id + x.m.id) - 0.5) * 0.6 })).sort((a, c) => c.s - a.s)
  sorted.forEach((x, k) => { out[x.i] = k < t.y ? 'y' : k >= sorted.length - t.n ? 'n' : 'a' })
  return out.join('')
}
for (const a of list) {
  const s = state(a.state), s2 = a.state2 && state(a.state2), id = 'lore-doc-act-' + a.id
  let hall
  if (a.hall) {
    const { id: lid, lean, outcome = 'принят', day = a.day, title = a.name, summary = a.articles.map((x) => x[1]).join(' '), kind, faction, w: axes } = a.hall
    const L = w.legislatures.find((l) => l.id === lid), t = lean && { ...a.votes, abs: 0 }
    const b = { id: 'act-' + a.id, date: day, title, kind, w: axes, sponsor: '', sponsorEntry: '', sponsorFaction: faction, summary, key: true, outcome, votes: '', tally: t ?? null }
    if (t) b.votes = roll(L, b, lean, t)
    L.bills = [...L.bills.filter((x) => x.id !== b.id), b].sort((x, y) => x.date - y.date)
    hall = { id: lid, bill: b.id }
  }
  const body = [a.intro, ...a.articles.map(([n, t], i) => `Статья ${i + 1}. **${n}.** ${t}`), `${a.status}.`].join('\n\n')
  put({ id, kind: 'note', base: { name: a.name, title: a.date, image: '', summary: a.intro, body, tags: ['документы', a.kind === 'treaty' ? 'договоры' : 'законы', a.state, ...(s2 ? [a.state2] : [])],
    props: { doc: a.kind, color: s.base.color, state: a.state, ...(s2 ? { state2: a.state2 } : {}), kindLabel: a.label ?? 'Договор', place: a.place, date: a.date, signs: a.signs, seal: a.clan ?? a.state },
    act: { status: a.status, tone: a.tone, intro: a.intro, articles: a.articles, ...(a.votes ? { votes: a.votes } : {}), ...(a.voteOf ? { voteOf: a.voteOf } : {}), ...(hall ? { hall } : {}) }, links: {} }, history: [], from: a.day, to: null })
}
fs.writeFileSync(F, JSON.stringify(w, null, 1)); console.log('документов', list.length)
