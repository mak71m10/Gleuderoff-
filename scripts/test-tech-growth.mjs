// Проверка живой кроны древа (src/renderer/src/techGrowth.ts). node scripts/test-tech-growth.mjs
import { build } from 'esbuild'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const dir = mkdtempSync(join(tmpdir(), 'growth-'))
let bad = 0
const fail = (m) => { if (bad++ < 25) console.log('✗', m) }
try {
  const outfile = join(dir, 'g.mjs')
  await build({ entryPoints: ['src/renderer/src/techGrowth.ts'], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error' })
  const G = await import(pathToFileURL(outfile))
  const w = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8')), date = w.calendar.present * 1
  const base = new Map(w.techTree.nodes.map((n) => [n.id, n])), ids = new Set(), names = new Map()
  for (const n of G.SPROUTS) {
    if (ids.has(n.id) || base.has(n.id)) fail('повтор ' + n.id)
    ids.add(n.id)
    if (names.has(n.name)) fail(`одно имя у ${n.id} и ${names.get(n.name)}: ${n.name}`)
    names.set(n.name, n.id)
    for (const t of [n.name, n.what, ...n.gives]) if (!t || /[A-Za-z{}]|undefined/.test(t)) fail(`${n.id}: плохой текст «${t}»`)
    for (const p of n.needs) { const d = G.SPROUT.get(p.id) ?? base.get(p.id); if (!d) fail(`${n.id}: нет предпосылки ${p.id}`); else if (d.tier > n.tier) fail(`${n.id}: предпосылка ${p.id} выше ступенью`) }
  }
  for (const n of w.techTree.nodes) if (names.has(n.name)) fail(`имя «${n.name}» уже есть среди общих`)
  const live = w.states.filter((s) => s.to == null || s.to > date), rows = []
  for (const s of live) {
    const t = s.base.tech, r = G.growTree(s.id, t.levels, t.tree, G.landsOf(w, s.id, date), date)
    for (const n of r.nodes) {
      if (n.tier > G.LAST_NOW && r.tree[n.id]) fail(`${s.base.name}: знает будущее ${n.id}`)
      if (r.tree[n.id]?.s === 'знают') for (const p of n.needs) if (!['знают', 'тайна'].includes(r.tree[p.id]?.s)) fail(`${s.base.name}: ${n.id} без ${p.id}`)
    }
    rows.push([s.base.name, r.nodes.length - r.buds.size, r.buds.size, [...r.buds].filter((id) => G.SPROUT.get(id).tier > G.LAST_NOW).length])
  }
  // начатое изучение само заканчивается и открывает следующую почку
  const s = live[0], t = s.base.tech, lands = G.landsOf(w, s.id, date), a = G.growTree(s.id, t.levels, t.tree, lands, date), bud = [...a.buds].find((id) => G.SPROUT.get(id).needs.length && G.SPROUT.get(id).tier < 5)
  const st = { ...t.tree, [bud]: { s: 'осваивают', until: date + 300 } }
  const mid = G.growTree(s.id, t.levels, st, lands, date + 100), end = G.growTree(s.id, t.levels, st, lands, date + 300)
  if (mid.tree[bud].s !== 'осваивают' || mid.buds.has(bud)) fail('изучение не идёт')
  if (end.tree[bud].s !== 'знают') fail('изучение не закончилось')
  const n = G.SPROUT.get(bud), next = `${n.branch}-${n.step + 1}`
  if (!end.nodes.some((x) => x.id === next) || mid.nodes.some((x) => x.id === next)) fail(`после ${bud} не открылась почка ${next}`)
  rows.sort((x, y) => x[1] - y[1])
  console.log(`ветвей ${G.COUNT.branches}; знаний эпохи ${G.COUNT.now} + ${base.size} прежних = ${G.COUNT.now + base.size}; задел ${G.COUNT.future}; стран ${live.length}`)
  console.log('меньше всего:', rows.slice(0, 4).map((x) => `${x[0]} ${x[1]} (почек ${x[2]})`).join(', '), '| больше всего:', rows.slice(-4).map((x) => `${x[0]} ${x[1]} (почек ${x[2]})`).join(', '), '| средняя', rows[rows.length >> 1].join(' '))
} finally { rmSync(dir, { recursive: true, force: true }) }
console.log(bad ? `Провалено: ${bad}` : 'OK')
process.exit(bad ? 1 : 0)
