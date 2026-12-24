// Расы из scripts/data/расы/*.txt → в мир (повторный запуск обновляет записи, лишнего не плодит).
//   node scripts/races-add.mjs            — вписать в world.json, картинки у кого есть
//   node scripts/races-add.mjs промпты <файл.json>  — описания картинок для scripts/free-images.mjs --prompts
import fs from 'node:fs'
const W = 'resources/default-world/world.json', D = 'scripts/data/расы/', P = 'resources/default-world/portraits/'
const rows = fs.readdirSync(D).filter((f) => f.endsWith('.txt')).sort().flatMap((f) => fs.readFileSync(D + f, 'utf8').split(/\r?\n/)).filter((l) => l && !l.startsWith('#')).map((l) => {
  const c = l.split('|').map((x) => x.trim()); if (c.length !== 11) throw Error(`${c.length} полей: ${l.slice(0, 60)}`)
  const [id, name, parent, title, summary, stats, appearance, lifestyle, traits, customs, art] = c
  return { id: 'lore-' + id, file: id, name, parent: parent && 'lore-' + parent, title, summary, stats, appearance, lifestyle, traits, customs, art }
})
if (process.argv[2] === 'промпты') {
  const style = 'Painterly fantasy concept art, oil painting, dramatic light, rich detail, half-length, fully clothed, any human faces are Northern European. No text, no frame.'
  fs.writeFileSync(process.argv[3], JSON.stringify(Object.fromEntries(rows.map((r) => [r.id, `${r.art}. ${style}`])), null, 1))
  console.log(rows.map((r) => r.id).join(',')); process.exit()
}
const w = JSON.parse(fs.readFileSync(W, 'utf8')), by = new Map(w.entries.map((e) => [e.id, e]))
const kin = { 'lore-gremlins': 'lore-goblins' } // выведены из гоблинов
for (const r of rows) if (r.parent && !by.has(r.parent) && !rows.some((x) => x.id === r.parent)) throw Error('нет корня ' + r.parent)
let added = 0
for (const r of rows) {
  const root = r.parent ? (rows.find((x) => x.id === r.parent) ?? by.get(r.parent).base).name : r.name
  const base = { name: r.name, title: r.title, image: fs.existsSync(`${P}${r.file}.webp`) ? `portraits/${r.file}.webp` : '', summary: r.summary, body: '', tags: r.parent ? [root.toLowerCase()] : [],
    props: { race: root, stats: r.stats, appearance: r.appearance, lifestyle: r.lifestyle, traits: r.traits, customs: r.customs }, links: r.parent ? { parent: r.parent } : {} }
  if (by.has(r.id)) Object.assign(by.get(r.id).base, base)
  else { const e = { id: r.id, kind: 'people', base, history: [], from: null, to: null }; w.entries.push(e); by.set(r.id, e); added++ }
}
for (const [a, b] of Object.entries(kin)) (by.get(a).base.links ??= {}).parent = b
// статьи корней перечисляют все свои ветви, чтобы из «Эльфов» было видно каждую
for (const id of ['lore-elves', 'lore-orcs', 'lore-skugga']) {
  const list = w.entries.filter((e) => e.kind === 'people' && e.base.links?.parent === id && e.id !== 'lore-sylva').map((e) => `[[${e.base.name}]]`), b = by.get(id).base
  const line = `Ветви: ${list.join(', ')}.` + (id === 'lore-elves' ? ' Подчинённый эльфам народ: [[Сильва]].' : '')
  b.body = id === 'lore-elves' ? line : [(b.body ?? '').replace(/\n*Ветви: [^\n]*$/, ''), line].filter(Boolean).join('\n\n')
}
// тёмных эльфов в лоре зовут и дроу: по обоим словам должна находиться одна статья
{ const b = by.get('lore-dark-elves').base; b.title = 'Дроу'; b.tags = [...new Set([...(b.tags ?? []), 'дроу'])] }
// где живут старые малые народы (слово автора 24.12.2026: без своей страны — племя или гости в чужой)
const more = JSON.parse(fs.readFileSync('scripts/data/расы/где-живут.json', 'utf8'))
for (const [id, t] of Object.entries(more)) { const p = by.get(id).base.props; if (!p.lifestyle?.includes(t)) p.lifestyle = [p.lifestyle, t].filter(Boolean).join(' ') }
fs.writeFileSync(W, JSON.stringify(w, null, 1))
console.log(`рас в списке ${rows.length}, новых ${added}, без картинки ${rows.filter((r) => !by.get(r.id).base.image).length}, народов всего ${w.entries.filter((e) => e.kind === 'people').length}`)
