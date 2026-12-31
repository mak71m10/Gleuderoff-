// Инструменты ВПИ для мастера и агентов стран (docs/впи-ход.md): досье страны, прогноз решения, поход, внесение вердикта в мир, сводка хода.
// Запуск: node scripts/vpi.mjs <команда> … (собирает этот файл esbuild'ом). Мир — мир мастера (Документы\Gleuderoff\worlds\gleuderoff\world.json)
// или --world <путь>; --dev — стартовый мир проекта. Перед каждой правкой — копия в backups/.
import { buyPlan, worldReview } from '../../src/renderer/src/worldEconomy'
import { recruitRoom } from '../../src/renderer/src/armyLedger'
import { readFileSync, writeFileSync, renameSync, copyFileSync, existsSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'
import { homedir } from 'os'
import { execSync } from 'child_process'
import { commerceAction } from '../../src/renderer/src/commerce'
import { invalidateEconomy, marketAt, worldReports, provincesOf, treasuryAt, monthStart } from '../../src/renderer/src/econCalc'
import { GOOD, GOODS, journalAdd, type Good } from '../../src/renderer/src/economy'
import { PROJECTS, live, of, owes, projectOf, readyAt } from '../../src/renderer/src/ventures'
import { studyDiscount, studySupplies, ventureSites } from '../../src/renderer/src/ventureActions'
import { applyTurn, nextTurn, turnPreview } from '../../src/renderer/src/turn'
import { forecast, decideProfile, TOPICS, actTitle, levelAt, taxesAt, type Decision, type Topic, type Act } from '../../src/renderer/src/decisions'
import { MEASURES, armyLedger } from '../../src/renderer/src/armyLedger'
import { companiesUnder, rearmCost, rearmDays, trainCost, orderEnd, milAt, recordBattle, recordMarch } from '../../src/renderer/src/orders'
import { planMarch } from '../../src/renderer/src/marches'
import { ownerAt } from '../../src/renderer/src/provinces'
import { REL, REL_BASE, TREATIES, bordersOf, relationsOf, relationAt, type RelKind, type Relation } from '../../src/renderer/src/diplomacy'
import { fight, sideForce, KINDS, PLAN, TERRAINS, type BattleInput, type SideInput } from '../../src/renderer/src/battle'
import { SHIP, squadronStats } from '../../src/renderer/src/fleet'
import { allKnowledge, boonText, graft, outcomeOf, spread, weigh, type Idea, type Outcome } from '../../src/renderer/src/invent'
import { SPROUT, SPROUTS, growTree, landsOf, studyCost, studyDays } from '../../src/renderer/src/techGrowth'
import { whenText } from '../../src/renderer/src/doctrines'
import { ARM, PART, PARTS, SLOTS, KIT, companyStats, partFor, type CompanyTemplate, type Formation, type MeasureKind, type StateMilitary } from '../../src/renderer/src/military'
import { formatDate, fromParts, toParts } from '../../src/renderer/src/calendar'
import type { WorldData, WorldState } from '../../src/renderer/src/types'
import { decodeOrder } from '../../src/renderer/src/player/orderCode'
import { INTEL, intelLevel, opText, type IntelKind, type IntelOp } from '../../src/renderer/src/intel'

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any
const args = process.argv.slice(2)
const flag = (k: string): string | undefined => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined }
const has = (k: string): boolean => args.includes(k)
const positional = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && ['--world', '--date', '--since'].includes(args[i - 1])))

// ---------- мир ----------
function docs(): string {
  try { return execSync('powershell -NoProfile -Command "[Environment]::GetFolderPath(\'MyDocuments\')"', { encoding: 'utf8' }).trim() } catch { return join(homedir(), 'Documents') }
}
const WORLD = flag('--world') ?? (has('--dev') ? 'resources/default-world/world.json' : join(docs(), 'Gleuderoff', 'worlds', 'gleuderoff', 'world.json'))
if (!existsSync(WORLD)) { console.error(`Нет мира: ${WORLD}`); process.exit(1) }
const W: WorldData & Json = JSON.parse(readFileSync(WORLD, 'utf8'))
const NEED = 68
if ((W.version ?? 0) < NEED) { console.error(`Мир версии ${W.version}: откройте приложение 0.46 или новее — оно обновит мир до ${NEED}, потом повторите.`); process.exit(1) }
const save = (): void => {
  const dir = dirname(WORLD), bk = join(dir, 'backups')
  mkdirSync(bk, { recursive: true })
  if (!has('--без-копии')) copyFileSync(WORLD, join(bk, `world-vpi-${new Date().toISOString().replace(/[:.]/g, '-')}.json`))
  writeFileSync(WORLD + '.tmp', JSON.stringify(W, null, 1), 'utf8'); renameSync(WORLD + '.tmp', WORLD)
}
const cal = W.calendar
const parseDate = (s: string): number => { const [y, m, d] = s.split(/[.\-/]/).map(Number); return fromParts(cal, { year: y, month: Math.max(0, (m ?? 1) - 1), day: d ?? 1 }) }
/** текущая дата игры: --date, иначе world.vpi.date, иначе «настоящее» календаря */
const DATE = flag('--date') ? parseDate(flag('--date')!) : (W.vpi?.date ?? cal.present)
const fd = (d: number): string => formatDate(cal, d)
const findState = (q: string): WorldState => {
  const s = W.states.find((x) => x.base.name.toLowerCase() === q.toLowerCase()) ?? W.states.find((x) => x.base.name.toLowerCase().includes(q.toLowerCase()))
  if (!s) { console.error(`Нет страны «${q}»`); process.exit(1) }
  return s
}
const marks = (v: number): string => `${Math.round(v).toLocaleString('ru-RU')} мар.`

// ---------- досье ----------
function dossier(st: WorldState): string {
  const b = st.base, out: string[] = []
  const rep = worldReports(W, DATE).get(st.id)
  out.push(`# ${b.name} — досье на ${fd(DATE)}`, '', `**Строй:** ${b.government}. **Правитель:** ${b.ruler || '—'} (${b.rulerTitle || ''}). **Столица:** ${W.places.find((p) => p.id === b.capitalId)?.base?.name ?? '—'}.`)
  if (b.laws) out.push(`**Законы:** ${String(b.laws).replace(/\s+/g, ' ').slice(0, 600)}`)
  out.push('', '## Как решает страна')
  const prof = decideProfile(W, st)
  for (const k of Object.keys(TOPICS) as Topic[]) out.push(`- ${TOPICS[k].name}: **${prof[k].name}** (${prof[k].kind}, ${prof[k].days} дн.) — ${prof[k].how}`)
  if (rep) {
    out.push('', '## Экономика', `Казна: ${marks(rep.treasury)}; за ход: ${rep.net >= 0 ? '+' : ''}${marks(rep.net)}. Население ≈ ${Math.round(rep.pop).toLocaleString('ru-RU')}. Хлеб: ${rep.food.yearPct} % годовой потребности.`)
    out.push(`Доходы: ${rep.income.map((l) => `${l.name} ${l.amount}`).join('; ')}`)
    out.push(`Расходы: ${rep.expense.map((l) => `${l.name} ${l.amount}`).join('; ')}`)
    const tx = taxesAt(st, DATE)
    out.push(`Подати: ${Object.entries(b.econ?.estates ?? {}).map(([r, n]) => `${n} [${r}] — ${tx[r as keyof typeof tx] ?? 'обычные'}, довольство ${rep.content[r as keyof typeof rep.content] ?? '—'}`).join('; ')}`)
    const jr = (b.econ?.journal ?? []).filter((x) => x.date <= DATE).slice(-6)
    if (jr.length) out.push(`Журнал казны: ${jr.map((x) => `${fd(x.date)} ${x.amount >= 0 ? '+' : ''}${x.amount} (${x.note})`).join('; ')}`)
    if (b.econ?.debts?.some((d) => owes(d, DATE))) out.push(`Долги: ${b.econ.debts.filter((d) => owes(d, DATE)).map((d) => `${d.to} ${Math.round(d.sum)} под ${(d.rate * 100).toFixed(1).replace(".", ",")} %`).join('; ')}`)
  }
  if (rep) {
    const pn = (id?: number): string => W.provinces?.find((p) => p.id === id)?.name ?? '', sn = (id?: string): string => W.states.find((s) => s.id === id)?.base.name ?? ''
    const v = live(b.econ, DATE)
    if (v.length) out.push(`Большие дела: ${v.map((x) => [x.kind === 'mood' ? `настроение ${(x.delta ?? 0) > 0 ? '+' : ''}${x.delta ?? 0}${x.role ? ' ' + x.role : ''}:` : x.kind, x.what, x.good && GOOD[x.good].name, pn(x.province), sn(x.other), x.kind === 'project' ? (readyAt(x) > DATE ? `готово ${fd(readyAt(x))}` : 'работает') : x.end ? `до ${fd(x.end)}` : ''].filter(Boolean).join(' ')).join('; ')}`)
    out.push(`Места для великих строек (project → province; цена обычная, ставь свою по стране; игрок может придумать и свою стройку в любой своей области): ${PROJECTS.map((p) => { const s = ventureSites(W, st, DATE, 'project', p.name).sort((x, y) => (y.pop ?? 0) - (x.pop ?? 0)); return s.length ? `${p.name} ${p.cost} мар. — ${s.slice(0, 3).map((x) => `${x.id}=${x.name}`).join(', ')}` : '' }).filter(Boolean).join('; ') || 'нет'}`)
  }
  const m = milAt(b.military as StateMilitary | undefined, DATE)
  if (m) {
    const L = rep?.ledger
    out.push('', '## Войско', `Лестница: ${Object.values(m.ladder).join(' → ')}. Закон: ${m.law.name}; уровень сбора: ${levelAt(st, DATE)}. Людей: ${(L?.men ?? 0).toLocaleString('ru-RU')}; казне стоит ${marks(L?.total ?? 0)} за ход${L ? `; утечки ${Math.round(L.leak.rate * 100)} % (${L.leak.who}) — ТАЙНА МАСТЕРА` : ''}.`)
    const fById = new Map(m.formations.map((f) => [f.id, f]))
    const prov = new Map((W.provinces ?? []).map((p) => [p.id, p.name]))
    const menOf = (f: Formation): number => companiesUnder(m, f).reduce((s, id) => s + (m.companies.find((c) => c.id === id)?.men ?? 0), 0)
    const line = (f: Formation, depth: number): void => {
      if (f.level === 'battalion' || depth > 2) return
      out.push(`${'  '.repeat(depth)}- [${f.id}] ${f.name} (${m.ladder[f.level as keyof typeof m.ladder]}), ${menOf(f).toLocaleString('ru-RU')} чел., стоит: ${f.base != null ? prov.get(f.base) : '—'}${f.cmd ? `, командир ${f.cmd.name}` : ''}`)
      for (const ch of f.children) { const x = fById.get(ch); if (x) line(x, depth + 1) }
    }
    for (const r of m.roots) { const f = fById.get(r); if (f) line(f, 0) }
    out.push(`Уставы: ${m.templates.map((t) => `[${t.id}] ${t.name} (${ARM[t.arm]?.name}${t.unique ? ', свой' : ''}; ${m.companies.filter((c) => c.t === t.id).length} рот)`).join('; ')}`)
    // каталог деталей для перевооружения: ячейка → id (название); [закрыто] — не хватает технологий
    const tech = (b.tech?.levels ?? {}) as Record<string, number>
    const locked = (req?: Record<string, number>): boolean => !!req && Object.entries(req).some(([k, v]) => (tech[k] ?? 0) < v)
    out.push('Детали для перевооружения (parts: ячейка → id):')
    for (const s of SLOTS) out.push(`  ${s.key} (${s.name}): ${PARTS.filter((x) => x.slot === s.key && partFor(x, b.name)).map((x) => `${x.id}=${x.name}${x.only ? ` (своё; ${x.note}${x.when ? ` Прибавка ${whenText(x)}` : ''})` : ''}${locked(x.req) ? ' [закрыто]' : ''}`).join(', ')}`)
    out.push(`  kit: ${KIT.map((k) => `${k.id}=${k.name}${locked(k.req) ? ' [закрыто]' : ''}`).join(', ')}`)
    const act = (m.orders ?? []).filter((o) => orderEnd(o) > DATE)
    if (act.length) out.push(`Приказы в работе: ${act.map((o) => `${o.kind === 'rearm' ? 'перевооружение' : 'учения'} ${o.note} до ${fd(orderEnd(o))}`).join('; ')}`)
    if ((m.measures ?? []).length) out.push(`Меры: ${m.measures!.map((x) => `${MEASURES[x.kind].name} с ${fd(x.from)}`).join('; ')}`)
    if (m.navy) out.push(`Флот: ${m.navy.squadrons.map((s) => `${s.name} ${s.count}×${SHIP[s.ship]?.name}${s.merchant ? ' (торговые)' : ''}`).join('; ')} — содержание ${marks(m.navy.squadrons.reduce((s, q) => s + squadronStats(q).cost, 0))}`)
  }
  if (!b.tech?.tree) out.push('', '## Древо познаний', 'Мир старой версии: откройте его в приложении, древо появится после обновления.')
  else {
    const g = growTree(st.id, b.tech.levels as Record<string, number>, b.tech.tree ?? {}, landsOf(W, st.id, DATE), DATE)
    const going = Object.entries(g.tree).filter(([, x]) => x?.s === 'осваивают' && x.until != null)
    out.push('', '## Древо познаний', `Осваивают: ${going.length ? going.map(([k, x]) => `${SPROUT.get(k)?.name ?? k} до ${fd(x!.until!)}`).join('; ') : 'ничего'} (не больше трёх дел сразу)`,
      `Можно начать (study → id), ${g.buds.size}: ${[...g.buds].map((k) => `${k}=${SPROUT.get(k)!.name}`).join('; ')}`)
  }
  const dec = (b.decisions ?? []).slice(-8)
  if (dec.length) out.push('', '## Решения', ...dec.map((d) => `- ${d.title} — ${d.status} (${d.body}, решится ${fd(d.due)})`))
  const log = ((W.vpiLog ?? []) as Json[]).filter((x) => x.state === b.name).slice(-6)
  if (log.length) out.push('', '## Последние вердикты', ...log.map((x) => `- ${fd(x.date)}: ${x.title} — ${x.verdict.slice(0, 200)}`))
  const rels = relationsOf(W, st, DATE, rep ?? null, bordersOf(W, st.id, DATE))
  // разведка: что мы знаем о соседях и кто копает под нас (видно игроку в его приложении вилками)
  const others = new Set<string>([...rels.map((r) => r.other.id), ...((W.intel ?? []) as IntelOp[]).filter((o) => o.a === st.id && o.b).map((o) => o.b!)])
  const spyLines = [...others].map((oid) => { const o = W.states.find((x) => x.id === oid); if (!o) return ''; const l = intelLevel(W, st.id, oid, DATE); return `- о стране ${o.base.name}: ${l.level}/100 (основа ${l.base}${l.ops.length ? '; ' + l.ops.map(opText).join(', ') : ''})` }).filter(Boolean)
  const onUs = ((W.intel ?? []) as IntelOp[]).filter((o) => o.b === st.id && o.date <= DATE && (o.until == null || o.until > DATE)).map((o) => `- ${W.states.find((x) => x.id === o.a)?.base.name}: ${opText(o)}${o.note ? ' — ' + o.note : ''}`)
  if (spyLines.length || onUs.length) out.push('', '## Разведка', ...spyLines, ...(onUs.length ? ['Под нас копают (тайна мастера):', ...onUs] : []))
  if (rels.length) out.push('', '## Дипломатия', ...rels.map((r) => `- ${r.other.base.name}: ${REL[r.rec.kind].name}, оценка ${r.score > 0 ? '+' : ''}${r.score}${r.rec.treaties.length ? `; договоры: ${r.rec.treaties.map((x) => TREATIES[x] ?? x).join(', ')}` : ''}${r.border ? `; граница ${r.border} обл.` : ''}`))
  return out.join('\n')
}

// ---------- сражение ----------
function battleOf(a: Json) {
  const sa = findState(a.a), sb = findState(a.b)
  const ma = milAt(sa.base.military!, DATE), mb = milAt(sb.base.military!, DATE)
  const kind = a.kind ?? 'field'
  const pick = (m: StateMilitary, list: string[] = []): string[] => kind === 'naval' ? list.map((q) => m.navy?.squadrons.find((s) => s.id === q || s.name === q)?.id).filter(Boolean) as string[] : list.map((q) => fByName(m, q)?.id).filter(Boolean) as string[]
  const side = (st: WorldState, m: StateMilitary, list: string[], plan: string, rp: Json[], home: boolean): SideInput => ({ stateId: st.id, name: st.base.name, formations: kind === 'naval' ? [] : pick(m, list), squadrons: kind === 'naval' ? pick(m, list) : [], plan: plan ?? 'line', rp: rp ?? [], home })
  const pid = a.place ? provByName(a.place) : undefined
  const pr = pid != null ? (W.provinces ?? []).find((x) => x.id === pid) : undefined
  const inp: BattleInput = { kind, terrain: a.terrain ?? pr?.terrain ?? 1, weather: a.weather ?? 'ясно', fort: a.fort ?? (kind === 'siege' ? 2 : 0), river: a.river ?? (kind === 'crossing' ? 2 : 0), seed: a.seed ?? Math.floor(Math.random() * 1e9), date: DATE, place: a.place,
    a: side(sa, ma, a.aUnits, a.aPlan, a.aRp, pr ? ownerAt(pr, DATE) === sa.id : false), b: side(sb, mb, a.bUnits, a.bPlan, a.bRp, pr ? ownerAt(pr, DATE) === sb.id : a.bHome !== false) }
  const fa = sideForce(ma, ma.navy, inp.a, DATE, { ...inp, home: inp.a.home }), fb = sideForce(mb, mb.navy, inp.b, DATE, { ...inp, home: inp.b.home })
  return { inp, fa, fb, r: fight(inp, fa, fb), sa, sb, pr }
}
const battleText = (x: ReturnType<typeof battleOf>): string => [`${KINDS[x.inp.kind].name}${x.pr ? ` — ${x.pr.name} (${TERRAINS[x.inp.terrain]?.name})` : ''}: ${x.inp.a.name} (${x.fa.men}${x.fa.ships ? `, ${x.fa.ships} кор.` : ''}; ${PLAN[x.inp.a.plan]?.name}) против ${x.inp.b.name} (${x.fb.men}${x.fb.ships ? `, ${x.fb.ships} кор.` : ''}; ${PLAN[x.inp.b.plan]?.name}) → ${x.r.word}`,
  ...x.r.phases.map((p) => `  ${p.name}: ${p.text}`), `  Потери: ${x.inp.a.name} — ${x.r.a.lost}${x.r.a.shipsLost ? ` и ${x.r.a.shipsLost} кораблей` : ''}; ${x.inp.b.name} — ${x.r.b.lost}${x.r.b.shipsLost ? ` и ${x.r.b.shipsLost} кораблей` : ''}. ${x.r.notes.join(' ')}`].join('\n')

// ---------- внесение вердикта ----------
const fByName = (m: StateMilitary, q: string): Formation | undefined => m.formations.find((f) => f.id === q) ?? m.formations.find((f) => f.name === q) ?? m.formations.find((f) => f.name.toLowerCase().includes(q.toLowerCase()))
const provByName = (q: string): number | undefined => {
  const p = (W.provinces ?? []).find((x) => x.name.toLowerCase() === q.toLowerCase())
  if (p) return p.id
  const pl = W.places.find((x) => (x.base as Json)?.name?.toLowerCase() === q.toLowerCase())
  if (!pl) return undefined
  return (W.provinces ?? []).reduce((b, x) => ((x.x - pl.x) ** 2 + (x.y - pl.y) ** 2 < (b.x - pl.x) ** 2 + (b.y - pl.y) ** 2 ? x : b)).id
}
function applyAction(a: Json, notes: string[]): void {
  const st = findState(a.state)
  const b = st.base as Json
  const m = b.military as StateMilitary
  const id = (p: string): string => `${p}${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`
  invalidateEconomy()
  switch (a.type) {
    case 'decision': {
      const prof = decideProfile(W, st)[a.topic as Topic]
      const act = a.act as Act
      const d: Decision = { id: id('d'), topic: a.topic, title: a.title ?? actTitle(act, st, (x) => m?.formations.find((f) => f.id === x)?.name ?? x), act, proposed: DATE, due: a.due ? parseDate(a.due) : DATE + prof.days, body: prof.name, status: a.status ?? 'внесено' }
      const f = forecast(W, st, d, DATE); d.forecast = `${f.word} (${Math.round(f.chance * 100)} %)`
      ;(b.decisions ??= []).push(d); notes.push(`${b.name}: решение «${d.title}» — ${d.status}, решится ${fd(d.due)} (${d.forecast})`); break
    }
    case 'decide': { // исход внесённого решения
      const d = (b.decisions ?? []).find((x: Decision) => x.id === a.id || x.title === a.title)
      if (!d) throw new Error(`нет решения ${a.id ?? a.title}`)
      d.status = a.status; notes.push(`${b.name}: «${d.title}» — ${a.status}`); break
    }
    case 'measure': if (!a.force && decideProfile(W, st)[a.kind === 'audit' ? 'audit' : 'budget'].kind !== 'decree') throw new Error(`${b.name}: меры по войску решает ${decideProfile(W, st)[a.kind === 'audit' ? 'audit' : 'budget'].name} — внесите решение (decision), прямое действие только по слову мастера (force: true)`)
      ;(m.measures ??= []).push({ id: id('m'), kind: a.kind as MeasureKind, from: a.from ? parseDate(a.from) : DATE, scope: a.scope?.map((q: string) => fByName(m, q)?.id).filter(Boolean) }); notes.push(`${b.name}: мера «${MEASURES[a.kind as MeasureKind].name}» с ${fd(DATE)}`); break
    case 'level': case 'tax': { // прямое распоряжение (указ правителя / мастер) — принятое решение с даты, прошлое не меняется
      { const body = decideProfile(W, st)[a.type === 'level' ? 'levy' : 'tax']; if (body.kind !== 'decree' && !a.force) throw new Error(`${b.name}: «${a.type}» решает ${body.name} (${body.kind}) — внесите решение (decision), прямое действие только по слову мастера (force: true)`) }
      const act: Act = a.type === 'level' ? { kind: 'level', level: a.level } : { kind: 'tax', role: a.role, level: a.level }
      ;(b.decisions ??= []).push({ id: id('d'), topic: a.type === 'level' ? 'levy' : 'tax', title: actTitle(act, st, (x) => x), act, proposed: DATE, due: DATE, body: a.body ?? 'распоряжение', status: 'принято' } as Decision)
      notes.push(`${b.name}: ${a.type === 'level' ? `уровень сбора — ${a.level}` : `подати «${b.econ.estates[a.role] ?? a.role}» — ${a.level}`} с ${fd(DATE)}`); break
    }
    case 'treasury': journalAdd(b.econ, DATE, a.amount, a.note ?? 'вердикт', 'other'); notes.push(`${b.name}: казна ${a.amount >= 0 ? '+' : ''}${a.amount} — ${a.note ?? ''}`); break
    case 'debt': if (!a.force && of(b.econ, DATE, 'default').length) throw new Error(`${b.name}: страна недавно отказалась платить, взаймы не дают`)
      (b.econ.debts ??= []).push({ to: a.to, sum: a.sum, rate: a.rate ?? 0.008, due: a.due ?? toParts(cal, DATE).year + 5 }); journalAdd(b.econ, DATE, a.sum, `заём у ${a.to}`, 'debt'); notes.push(`${b.name}: заём у ${a.to} на ${a.sum} под ${+((a.rate ?? 0.008) * 100).toFixed(2)} % в месяц`); break
    case 'rearm': {
      // перевооружение соединения: у каждого устава внутри — свой вариант с новыми деталями; меняются только роты этого соединения
      if (a.formation) {
        const f = fByName(m, a.formation); if (!f) throw new Error(`нет соединения ${a.formation}`)
        const ids = new Set(companiesUnder(m, f))
        const byT = new Map<string, string[]>()
        for (const c of m.companies) if (ids.has(c.id)) (byT.get(c.t) ?? byT.set(c.t, []).get(c.t)!).push(c.id)
        let total = 0, maxDays = 0
        for (const [tid, cids] of byT) {
          const t = m.templates.find((x) => x.id === tid) as CompanyTemplate
          if (!t) continue
          const vid = `${t.id}~${f.id}`
          let v = m.templates.find((x) => x.id === vid) as CompanyTemplate | undefined
          const base = v ?? t
          const neu: CompanyTemplate = { ...structuredClone(base), id: vid, name: v ? v.name : `${t.name} — ${f.name}`, unique: t.unique, parts: { ...base.parts, ...(a.parts ?? {}) }, kit: a.kit ?? base.kit }
          if (!a.arm && JSON.stringify(neu.parts) === JSON.stringify(base.parts) && neu.kit.join() === base.kit.join()) continue
          for (const pid of Object.values(neu.parts)) if (pid && (!PART[pid] || !partFor(PART[pid], b.name))) throw new Error(PART[pid] ? `«${PART[pid].name}» умеют только в стране ${PART[pid].only}` : `нет детали ${pid}`)
          const days = rearmDays(base, neu), cost = rearmCost(base, neu, cids.length)
          total += cost; maxDays = Math.max(maxDays, days)
          if (!v) { m.templates.push(neu); for (const c of m.companies) if (cids.includes(c.id)) c.t = vid } else Object.assign(v, neu)
          ;(m.orders ??= []).push({ id: id('o'), kind: 'rearm', from: DATE, days, cost, template: vid, old: { arm: base.arm, parts: structuredClone(base.parts), kit: [...base.kit], name: base.name }, note: `${neu.name} (${cids.length} рот)` })
        }
        notes.push(`${b.name}: перевооружение «${f.name}» — ${ids.size} рот, до ${maxDays} дн., ${total} мар.`); break
      }
      const t = m.templates.find((x) => x.id === a.template || x.name === a.template) as CompanyTemplate
      if (!t) throw new Error(`нет устава ${a.template}`)
      const neu: CompanyTemplate = { ...structuredClone(t), ...(a.name ? { name: a.name } : {}), ...(a.arm ? { arm: a.arm } : {}), parts: { ...t.parts, ...(a.parts ?? {}) }, kit: a.kit ?? t.kit }
      for (const pid of Object.values(neu.parts)) if (pid && (!PART[pid] || !partFor(PART[pid], b.name))) throw new Error(PART[pid] ? `«${PART[pid].name}» умеют только в стране ${PART[pid].only}` : `нет детали ${pid}`)
      const users = m.companies.filter((c) => c.t === t.id).length
      const days = rearmDays(t, neu), cost = rearmCost(t, neu, users)
      ;(m.orders ??= []).push({ id: id('o'), kind: 'rearm', from: DATE, days, cost, template: t.id, old: { arm: t.arm, parts: structuredClone(t.parts), kit: [...t.kit], name: t.name }, note: `${neu.name} (${users} рот)` })
      Object.assign(t, neu); notes.push(`${b.name}: перевооружение «${neu.name}» — ${users} рот, ${days} дн., ${cost} мар.`); break
    }
    case 'template': { // новый устав: { id?, name, arm, parts, kit } — детали и порог технологий проверяются
      if (!ARM[a.arm]) throw new Error(`нет рода войск ${a.arm}`)
      const parts = Object.fromEntries(Object.entries(a.parts ?? {}).filter(([, v]) => v)) as CompanyTemplate['parts']
      const lv = (b.tech?.levels ?? {}) as Record<string, number>, kit = (a.kit ?? []) as string[]
      for (const [k, pid] of Object.entries(parts)) if (PART[pid as string]?.slot !== k) throw new Error(`деталь ${pid} не подходит в слот ${k}`)
      for (const pid of Object.values(parts)) if (!partFor(PART[pid as string], b.name)) throw new Error(`«${PART[pid as string].name}» умеют только в стране ${PART[pid as string].only}`)
      for (const k of kit) if (!KIT.some((x) => x.id === k)) throw new Error(`нет снаряжения ${k}`)
      for (const x of [ARM[a.arm], ...Object.values(parts).map((p) => PART[p as string]), ...KIT.filter((k) => kit.includes(k.id))]) for (const [t, need] of Object.entries(x.req ?? {})) if ((lv[t] ?? 0) < (need as number) && !a.force) throw new Error(`${b.name}: «${x.name}» требует ${t} ${need}, а у страны ${lv[t] ?? 0}`)
      const tid = a.id && !m.templates.some((x) => x.id === a.id) ? String(a.id) : id('t')
      m.templates.push({ id: tid, name: String(a.name || 'Новый устав').slice(0, 60), arm: a.arm, parts, kit, unique: false } as CompanyTemplate)
      notes.push(`${b.name}: новый устав «${a.name}»`); break
    }
    case 'study': { // { id | name, force? } — начать изучение почки древа познаний: цена и срок по ступени, не больше трёх дел сразу
      const t = b.tech; if (!t?.tree) throw new Error(`${b.name}: нет древа познаний (мир старой версии: откройте его в приложении, он обновится)`)
      const n = SPROUTS.find((x) => x.id === a.id || x.name === a.name); if (!n) throw new Error(`нет знания ${a.id ?? a.name}`)
      const g = growTree(st.id, t.levels as Record<string, number>, t.tree ?? {}, landsOf(W, st.id, DATE), DATE)
      if (!g.buds.has(n.id) && !a.force) throw new Error(g.tree[n.id] ? `${b.name}: «${n.name}» уже ${g.tree[n.id]!.s}` : `${b.name}: до «${n.name}» ещё не дошли`)
      const going = Object.values(g.tree).filter((x) => x?.s === 'осваивают' && x.until != null).length
      if (going >= 3 && !a.force) throw new Error(`${b.name}: уже осваивают три дела`)
      const things = studySupplies(W, st, DATE, n, true), cost = Math.round(studyCost(n) * (1 - studyDiscount(W, st, DATE))) + (things?.cost ?? 0), days = studyDays(n)
      t.tree = { ...(t.tree ?? {}), [n.id]: { s: 'осваивают', since: toParts(cal, DATE).year, until: DATE + days } }
      journalAdd(b.econ, DATE, -cost, `изучают: ${n.name}`, 'other')
      notes.push(`${b.name}: изучают «${n.name}», ${cost} мар.${things ? ` (в них ${GOOD[things.good].name.toLowerCase()}: ${things.qty} мер, со склада ${things.stock})` : ''}, до ${fd(DATE + days)}`); break
    }
    case 'invent': { // { name, what, from: [id | название опоры], reach?: near|step|leap, gives?, boon?: {kind: good|army|content, good?, pct}, money?, helper?, cost?, days?, chance?, roll? (1–100), outcome? } — изобретение игрока: новая ветвь древа
      const t = b.tech; if (!t?.tree) throw new Error(`${b.name}: нет древа познаний`)
      const idea = { ...a, from: [a.from].flat().filter(Boolean) } as unknown as Idea
      if (!idea.name || !idea.what) throw new Error('у изобретения нужны name и what')
      const v = weigh(W, st, idea, DATE)
      if (!v.ok && !a.force) throw new Error(`${b.name}: «${idea.name}» — ${v.why.join(' ')}`)
      if (!v.parents.length) throw new Error('не к чему привить')
      const going = Object.values(growTree(st.id, t.levels as Record<string, number>, t.tree, landsOf(W, st.id, DATE), DATE).tree).filter((x) => x?.s === 'осваивают' && x.until != null).length
      if (v.notes.length || going >= 3) notes.push(`${b.name}: «${idea.name}» — ${[...v.notes, ...(going >= 3 ? [`Мастера разрываются: в работе уже ${going}.`] : [])].join(' ')}`)
      const roll = Number(a.roll ?? 1 + Math.floor(Math.random() * 100)), res = (a.outcome ?? outcomeOf(roll, v.chance)) as Outcome
      const node = graft(W, st, idea, v, res, DATE, toParts(cal, DATE).year), cost = res === 'провал' ? Math.round(v.cost / 2) : v.cost
      journalAdd(b.econ, DATE, -cost, `изобретают: ${idea.name}`, 'other')
      notes.push(`${b.name}: «${idea.name}», ступень ${v.tier}, шанс ${v.chance} % (${v.reasons.map(([k, n]) => `${k} ${n > 0 ? '+' : ''}${n}`).join(', ')}), выпало ${roll}: ${res}. ${cost} мар.${node ? ` Новая ветвь ${node.id} от «${v.parents[0].name}»${node.boon ? `, ${boonText(node.boon)}` : ''}, освоят ${fd(t.tree![node.id]?.until ?? b.tech!.tree![node.id]!.until!)}` : ''}`); break
    }
    case 'spread': { // { id | name, how, learn? } — знание дошло до страны: слышали или (learn) осваивают
      const n = allKnowledge(W).find((x) => x.id === a.id || x.name === a.name); if (!n) throw new Error(`нет знания ${a.id ?? a.name}`)
      const have = b.tech?.tree?.[n.id]?.s; if (have && ['знают', 'тайна', 'осваивают'].includes(have)) throw new Error(`${b.name}: «${n.name}» уже ${have}`)
      spread(st, n, DATE, toParts(cal, DATE).year, String(a.how ?? ''), !!a.learn)
      notes.push(`${b.name}: «${n.name}» — ${a.learn ? 'осваивают' : 'слышали'}`); break
    }
    case 'meet': { // { who: имя или id, либо список } — правитель познакомился: запись появится у игрока в «Известных лицах»
      const list = [a.who].flat().map((q) => { const e = W.entries.find((x) => x.kind !== 'note' && (x.id === q || x.base.name === q)); if (!e) throw new Error(`нет записи ${q}`); return e })
      const known = ((W.known ??= {})[st.id] ??= []); for (const e of list) if (!known.includes(e.id)) known.push(e.id)
      notes.push(`${b.name}: теперь известны ${list.map((e) => e.base.name).join(', ')}`); break
    }
    case 'train': {
      const f = fByName(m, a.formation); if (!f) throw new Error(`нет соединения ${a.formation}`)
      const ids = companiesUnder(m, f), days = a.days ?? 35, xp = Math.round(days / 5)
      ;(m.orders ??= []).push({ id: id('o'), kind: 'train', from: DATE, days, xp, cost: trainCost(m, ids, days), target: f.id, companies: ids, note: f.name })
      notes.push(`${b.name}: учения «${f.name}» ${days} дн.`); break
    }
    case 'march': {
      const mNow = milAt(m, DATE)
      const f0 = fByName(m, a.formation), f = f0 && mNow.formations.find((x) => x.id === f0.id); if (!f0 || !f || f.base == null) throw new Error(`нет соединения или базы ${a.formation}`)
      const to = (W.provinces ?? []).some((x) => x.id === a.toId) ? (a.toId as number) : provByName(a.to); if (to == null) throw new Error(`нет цели ${a.to}`)
      const ids = companiesUnder(mNow, f), men = ids.reduce((s, x) => s + (mNow.companies.find((c) => c.id === x)?.men ?? 0), 0)
      const L = worldReports(W, DATE).get(st.id)?.ledger
      const plan = planMarch(W, st.id, mNow, ids, f.base, to, DATE, men, (L?.total ?? 0) * (men / Math.max(1, L?.men ?? men)))
      if (!plan.ok) throw new Error(`поход невозможен: ${plan.reason}`)
      let tt = 0
      const wp = [{ x: plan.steps[0].from.x, y: plan.steps[0].from.y, date: DATE }]
      for (const s of plan.steps) { tt += s.days * (7 / 6); wp.push({ x: s.to.x, y: s.to.y, date: DATE + Math.round(tt) }) }
      ;(W.armies ??= []).push({ id: id('march-'), name: f.name, mapId: W.maps.find((x) => x.kind === 'world')?.id ?? 'world', stateId: st.id, color: b.color, waypoints: wp })
      if (a.rebase !== false) (f0.moves ??= []).push({ date: plan.arrive, base: to, note: `поход из ${fd(DATE)}` })
      recordMarch(m, b.econ, DATE, ids, plan, `поход «${f0.name}»`)
      notes.push(`${b.name}: поход «${f.name}» → ${a.to}: ${plan.days} дн., ${plan.km} км, прибытие ${fd(plan.arrive)}, хлеба ${plan.grain} т, потери ≈ ${plan.losses}`); break
    }
    case 'recruit': {
      const f = fByName(m, a.formation); if (!f) throw new Error(`нет соединения ${a.formation}`)
      const t = m.templates.find((x) => x.id === a.template || x.name === a.template); if (!t) throw new Error(`нет устава ${a.template}`)
      const n = a.companies ?? 4, ids: string[] = []
      { const rp = worldReports(W, DATE).get(st.id); const room = rp?.ledger ? recruitRoom(rp.ledger, m.law, levelAt(st, DATE), rp.pop, rp.byRole) : 0; const want = n * (ARM[t.arm]?.men ?? 120)
        if (want > room && !a.force) throw new Error(`набор ${want} чел. больше, чем можно призвать (${Math.max(0, room)}): поднимите уровень сбора решением власти или поставьте force: true по вердикту мастера`) }
      const proto = m.companies.find((c) => c.t === t.id) ?? m.companies[0]
      for (let i = 0; i < n; i++) { const c = { ...structuredClone(proto), id: id('c'), t: t.id, name: `${m.ladder.company} нового набора №${i + 1}`, men: ARM[t.arm]?.men ?? 120, xp: 0, traits: ['green'], quality: 'common', from: DATE, losses: undefined, to: undefined }; m.companies.push(c); ids.push(c.id) }
      const bat = { id: id('f'), level: 'battalion' as const, name: `Новый ${m.ladder.battalion}`, children: [], companies: ids, cmd: proto.cmd, base: milAt(m, DATE).formations.find((x) => x.id === f.id)?.base ?? f.base, colors: proto.colors, from: DATE }
      m.formations.push(bat); f.children.push(bat.id)
      const cost = ids.reduce((s, x) => s + companyStats(m.companies.find((c) => c.id === x)!, t).cost * 3, 0)
      journalAdd(b.econ, DATE, -Math.round(cost), `набор: ${n} рот «${t.name}»`, 'order')
      notes.push(`${b.name}: набор ${n} рот «${t.name}» в «${f.name}», разово ${Math.round(cost)} мар.`); break
    }
    case 'disband': {
      const f = fByName(m, a.formation); if (!f) throw new Error(`нет соединения ${a.formation}`)
      const ids = new Set(companiesUnder(m, f)), drop = new Set<string>()
      const walk = (x: Formation): void => { drop.add(x.id); for (const ch of x.children) { const y = m.formations.find((z) => z.id === ch); if (y) walk(y) } }
      walk(f)
      for (const c of m.companies) if (ids.has(c.id)) c.to = DATE
      for (const x of m.formations) if (drop.has(x.id)) x.to = DATE
      notes.push(`${b.name}: распущено «${f.name}» (${ids.size} рот)`); break
    }
    case 'navy': {
      const nv = m.navy; if (!nv) throw new Error('нет флота')
      const s = nv.squadrons.find((x) => x.name === a.squadron || x.id === a.squadron)
      if (s) { if (a.count != null) (s.changes ??= []).push({ date: DATE, count: a.count, note: a.note ?? 'вердикт' }); if (a.arm) s.arm = a.arm; if (a.crew) s.crew = a.crew; notes.push(`${b.name}: эскадра «${s.name}» — ${a.count ?? s.count} кораблей с ${fd(DATE)}`) }
      else { const fl = nv.fleets.find((x) => x.name === a.fleet) ?? nv.fleets[0]; const ns = { id: id('s'), name: a.squadron, ship: a.ship ?? 'cog', count: a.count ?? 4, arm: a.arm ?? 'board', crew: a.crew ?? 'raw', base: fl.base, cmd: { name: a.captain ?? 'новый капитан', trait: 'осторожный' }, colors: [b.color, '#d8c48a'] as [string, string], from: DATE }; nv.squadrons.push(ns); fl.squadrons.push(ns.id); notes.push(`${b.name}: новая эскадра «${ns.name}» ${ns.count}×${SHIP[ns.ship]?.name}`) }
      break
    }
    case 'law': b.laws = `${b.laws ?? ''}\n${a.text}`.trim(); notes.push(`${b.name}: закон — ${a.text.slice(0, 80)}`); break
    case 'note': notes.push(`${b.name}: ${a.text}`); break
    case 'trade': case 'limit': case 'supply': case 'acceptSupply': case 'tariff':
    case 'embargo': case 'build': case 'warehouse': case 'store':
    case 'fame': case 'monopoly': case 'customs': case 'masters': case 'project': case 'office': case 'mood': case 'repay': case 'seal': case 'default':
      notes.push(commerceAction(W,st,DATE,a)); break
    case 'market': { // { good, mult, days, note } — потрясение рынка с текущей даты
      ((W.market ??= { shocks: [] }).shocks as Json[]).push({ id: id('sh'), good: a.good, mult: a.mult, from: DATE, to: DATE + (a.days ?? 200), note: a.note ?? '' })
      notes.push(`рынок: ${a.good} ×${a.mult} на ${a.days ?? 200} дн. — ${a.note ?? ''}`); break
    }
    case 'intel': { // { kind: spies|embassy|merchants|bribe|captured|scouts|counter|exposed, other?, cost?, days?, add?, note? } — разведка с текущей даты
      const k = a.kind as IntelKind
      const def = INTEL[k]
      if (!def) throw new Error(`разведка: нет вида «${a.kind}» (${Object.keys(INTEL).join(', ')})`)
      const o = k === 'counter' ? undefined : findState(a.other)
      if (k !== 'counter' && !o) throw new Error('разведка: нужна other — о какой стране')
      const list = ((W.intel ??= []) as IntelOp[])
      if (k === 'exposed') { for (const x of list) if (x.a === st.id && x.b === o!.id && x.kind === 'spies' && (x.until == null || x.until > DATE)) x.until = DATE }
      if (k === 'embassy') { for (const x of list) if (x.a === st.id && x.b === o!.id && x.kind === 'embassy' && x.until == null) x.until = DATE }
      const days = a.days ?? def.days
      list.push({ id: id('i'), a: st.id, ...(o ? { b: o.id } : {}), kind: k, date: DATE, ...(days ? { until: DATE + days } : {}), add: a.add ?? def.add, ...(a.note ? { note: a.note } : {}) })
      const cost = a.cost ?? def.cost
      if (cost) journalAdd(b.econ, DATE, -cost, `разведка: ${def.name}${o ? ' — ' + o.base.name : ''}`, 'other')
      notes.push(`${b.name}: ${def.name}${o ? ' — ' + o.base.name : ''}, ${(a.add ?? def.add) > 0 ? '+' : ''}${a.add ?? def.add} к разведке${days ? ` на ${days} дн.` : ''}${cost ? `, ${cost} мар.` : ''}${o ? `; теперь ${intelLevel(W, st.id, o.id, DATE).level}/100` : ''}`)
      break
    }
    case 'relation': { // { other, kind?, base?, add?: [договоры], remove?: [договоры], note? } — с текущей даты игры
      const o = findState(a.other)
      const rs = ((W.relations ??= []) as Relation[])
      const old = relationAt(W, st.id, o.id, DATE)
      if (old) old.to = DATE
      const n: Relation = { ...(old ? structuredClone(old) : { a: st.id, b: o.id, kind: 'neutral' as RelKind, base: 0, treaties: [], note: '' }), id: id('r'), from: DATE, source: 'master' } as Relation
      delete (n as Partial<Relation>).to
      if (a.kind) { n.kind = a.kind; if (a.base == null) n.base = REL_BASE[a.kind as RelKind] }
      if (a.base != null) n.base = a.base
      n.treaties = [...new Set([...(n.treaties ?? []).filter((x) => !(a.remove ?? []).includes(x)), ...(a.add ?? [])])]
      if (a.note) n.note = `${n.note ? n.note + '\n' : ''}${fd(DATE)}: ${a.note}`
      rs.push(n)
      notes.push(`${b.name} — ${o.base.name}: ${REL[n.kind].name}, оценка ${n.base}${a.add?.length ? `, договор: ${a.add.map((x: string) => TREATIES[x] ?? x).join(', ')}` : ''}`); break
    }
    case 'battle': { // сражение: { b: противник, kind, aUnits, bUnits, aPlan, bPlan, place, aRp, bRp, seed } — потери в роты, битва на карте
      const x = battleOf({ ...a, a: a.state })
      for (const [st, sr, won, inpSide] of [[x.sa, x.r.a, x.r.winner === 'a', x.inp.a], [x.sb, x.r.b, x.r.winner === 'b', x.inp.b]] as const) {
        const mil = st.base.military!
        recordBattle(mil, DATE, sr.byUnit, won, inpSide.squadrons, sr.shipsLost, sr.ships, `бой ${fd(DATE)}`, st.base.econ, sr.dead)
      }
      if (x.pr) (W.places ??= []).push({ id: id('battle-'), mapId: W.maps.find((z) => z.kind === 'world')?.id ?? 'world', x: x.pr.x, y: x.pr.y, base: { name: `Битва — ${x.pr.name}`, type: 'battle', stateId: '', population: '', ruler: '', image: '', description: battleText(x).replace(/\n/g, '\n\n') }, history: [], from: DATE, to: DATE + 1000 } as Json)
      notes.push(battleText(x)); break
    }
    default: throw new Error(`неизвестное действие ${a.type}`)
  }
}

// ---------- команды ----------
const cmd = positional[0]
if (cmd === 'досье' || cmd === 'dossier') {
  console.log(dossier(findState(positional[1])))
} else if (cmd === 'прогноз' || cmd === 'forecast') {
  const st = findState(positional[1]); const act = JSON.parse(positional[3]) as Act; const topic = positional[2] as Topic
  const d: Decision = { id: 'x', topic, title: actTitle(act, st, (x) => x), act, proposed: DATE, due: DATE + decideProfile(W, st)[topic].days, body: '', status: 'внесено' }
  const f = forecast(W, st, d, DATE)
  console.log(`${f.word} (${Math.round(f.chance * 100)} %). ${f.text}. Против: ${f.against.join(', ') || '—'}`)
} else if (cmd === 'поход' || cmd === 'march') {
  const st = findState(positional[1]); const m = milAt(st.base.military!, DATE); const f = fByName(m, positional[2])!; const to = provByName(positional[3])!
  const ids = companiesUnder(m, f), men = ids.reduce((s, x) => s + (m.companies.find((c) => c.id === x)?.men ?? 0), 0)
  const p = planMarch(W, st.id, m, ids, f.base!, to, DATE, men, 0)
  console.log(p.ok ? `${f.name} → ${positional[3]}: ${p.days} дн., ${p.km} км, прибытие ${fd(p.arrive)}, хлеба ${p.grain} т, потери ≈ ${p.losses}; ${p.season}: ${p.seasonNote}; через ${p.foreign.join(', ') || 'свои земли'}` : `нельзя: ${p.reason}`)
} else if (cmd === 'бой' || cmd === 'battle') {
  // бой <страна A> <страна B> '<JSON: kind, aUnits, bUnits, aPlan, bPlan, place, weather, fort, river, aRp, bRp, seed>' — расчёт без внесения
  console.log(battleText(battleOf({ a: positional[1], b: positional[2], ...JSON.parse(positional[3] ?? '{}') })))
} else if (cmd === 'оценка' || cmd === 'estimate') {
  // перевооружение без внесения: срок, цена, характеристики было → стало
  const st = findState(positional[1]); const m = st.base.military!
  const t = m.templates.find((x) => x.id === positional[2] || x.name === positional[2]); if (!t) { console.error('нет устава'); process.exit(1) }
  const ch = JSON.parse(positional[3] ?? '{}')
  const neu = { ...structuredClone(t), ...(ch.arm ? { arm: ch.arm } : {}), parts: { ...t.parts, ...(ch.parts ?? ch) }, kit: ch.kit ?? t.kit }
  const users = m.companies.filter((c) => c.t === t.id).length
  const sample = { id: 's', name: '', t: t.id, race: '', region: 'plain', quality: 'common', traits: [], cmd: { name: '', trait: '' }, men: ARM[t.arm]?.men ?? 120, xp: 0, colors: ['#000', '#fff'] as [string, string] }
  const a = companyStats(sample, t).stats, z = companyStats(sample, neu).stats
  console.log(`${t.name}: ${users} рот, ${rearmDays(t, neu)} дн., ${rearmCost(t, neu, users)} мар.; ${Object.keys(a).map((k) => `${k} ${(a as Json)[k]}→${(z as Json)[k]}`).join(', ')}`)
} else if (cmd === 'приказ' || cmd === 'order') {
  // приказ <файл с сообщением игрока | сам текст> [файл вердикта] — разобрать код GLP1 и примерить действия, мир не меняется
  const src = positional[1] ?? ''
  const text = existsSync(src) ? readFileSync(src, 'utf8') : src
  const p = decodeOrder(text)
  if (!p) { console.error('В сообщении нет кода приказа (GLP1.…) — разбирайте словами, как обычно.'); process.exit(1) }
  const allowed = ['rearm', 'template', 'recruit', 'train', 'decision', 'march', 'trade', 'limit', 'supply', 'tariff', 'embargo', 'build', 'warehouse', 'store', 'study', 'invent']
  const st = findState(p.state), out: Json[] = []
  console.log(`Приказ страны «${st.base.name}». Проверьте, что его прислал игрок этой страны.${p.words ? `\nСлова игрока: ${p.words}` : ''}`)
  for (const raw of p.actions as Json[]) {
    if (!allowed.includes(raw.type)) { console.log(`✗ ${raw.type}: игроку нельзя`); continue }
    const { force, state, status, roll, outcome, ...a } = raw // силой, за чужую страну и сразу «принято» игрок не приказывает
    const notes: string[] = []
    try { applyAction({ ...a, state: st.base.name }, notes); out.push(a); console.log('✓ ' + notes.join('; ')) } catch (e) { console.log(`✗ ${a.type}: ${(e as Error).message}`) }
  }
  if (positional[2]) { writeFileSync(positional[2], JSON.stringify({ state: st.base.name, title: 'Приказ игрока', order: text.replace(/\s*Код для мастера:[\s\S]*/, ''), verdict: '', actions: out }, null, 1)); console.log(`Заготовка вердикта: ${positional[2]}. Допишите verdict и внесите командой «внести».`) }
} else if (cmd === 'внести' || cmd === 'apply') {
  // файл вердикта: { state, order, verdict, public?, actions: [...] }
  const v = JSON.parse(readFileSync(positional[1], 'utf8'))
  const list = Array.isArray(v) ? v : [v]
  const notes: string[] = []
  for (const x of list) {
    const before = notes.length
    for (const a of x.actions ?? []) { try { applyAction({ state: x.state, ...a }, notes) } catch (e) { if (!has('--мягко')) throw e; notes.push(`✗ ${x.state}: ${a.type} — ${(e as Error).message}`) } } // --мягко: повтор хода из базы вердиктов, одна осечка не роняет остальные
    ;((W.vpiLog ??= []) as Json[]).push({ id: `v${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`, date: DATE, at: new Date().toISOString(), state: findState(x.state).base.name, ...(x.hero ? { hero: x.hero } : {}), title: x.title ?? (x.order ?? '').slice(0, 80), order: x.order ?? '', verdict: x.verdict ?? '', reply: x.reply ?? '', public: x.public ?? '', changes: notes.slice(before) })
  }
  if (has('--проба') || has('--dry')) { console.log('ПРОБА — мир не изменён:\n' + notes.join('\n')) } else { save(); console.log(`Внесено в ${WORLD}:\n` + notes.join('\n')) }
} else if (cmd === 'сводка' || cmd === 'summary') {
  const since = flag('--since') ? parseDate(flag('--since')!) : DATE
  const log = ((W.vpiLog ?? []) as Json[]).filter((x) => x.date >= since)
  const by = new Map<string, Json[]>(); for (const x of log) (by.get(x.state) ?? by.set(x.state, []).get(x.state)!).push(x)
  const out = [`# Сводка ВПИ с ${fd(since)}`, '']
  for (const [s, list] of by) { out.push(`## ${s}`); for (const x of list) out.push(`- ${x.public || x.title}`); out.push('') }
  console.log(out.join('\n'))
} else if (cmd === 'ход' || cmd === 'turn') {
  // ход [до 1010.3.1] — провести все непроведённые месяцы, которые закончились к дате (по умолчанию — один месяц)
  const arg = positional.slice(1).find((x) => /\d/.test(x))
  const until = arg ? parseDate(arg) : null
  if (until != null && !Number.isFinite(until)) throw new Error('дата: ' + arg)
  const done: string[] = []
  for (let i = 0; i < 60; i++) {
    const pv = turnPreview(W, nextTurn(W))
    if (until != null ? pv.end >= until : i >= 1) break
    applyTurn(W, pv)
    done.push(`${pv.label}: итоги ${pv.rows.length} стран, всего ${Math.round(pv.rows.reduce((s, r) => s + r.net, 0))} мар., в минусе ${pv.rows.filter((r) => r.net < 0).length}`)
  }
  if (!done.length) console.log('Нечего проводить.'); else { (W.vpi ??= {}).date = nextTurn(W); save(); console.log('Проведено:\n' + done.join('\n')) }
} else if (cmd === 'экономика') {
  // как живёт мир: цены и нужда месяц к месяцу, прогноз, потоки, у кого плохо; со страной ещё и что купить и построить
  const R = worldReports(W, DATE), m = marketAt(W, DATE)
  console.log(`# Мировая экономика на ${fd(DATE)}\n${worldReview(W, DATE, R, m, marketAt(W, DATE + 100))}`)
  if (positional[1]) console.log('\n' + buyPlan(W, DATE, findState(positional[1]), R, m))
} else if (cmd === 'цены') {
  // цены мира на сегодня и, если названа страна, что она может продать, кому и сколько с этого казне
  const R = worldReports(W, DATE), m = marketAt(W, DATE), n1 = (x: number): string => (Math.round(x * 100) / 100).toString().replace('.', ','), r0 = (x: number): string => Math.round(x).toLocaleString('ru-RU')
  console.log(`# Рынок мира на ${fd(DATE)}: марок за меру (обычная цена)\n${m.goods.map((g) => `${GOOD[g.good].name} ${n1(g.price)} (${n1(g.base)})${g.why.length ? ': ' + g.why.join(', ') : ''}`).join('\n')}`)
  console.log(`\nМарка = 20 серебряников = 240 медяков. Мера хлеба кормит 20 человек месяц: накормить одного стоит ${n1(m.price.grain * 0.05)} мар. в месяц, семью из пяти ${n1(m.price.grain * 0.25)}.`)
  console.log(`\n${worldReview(W, DATE, R, m, marketAt(W, DATE + 100))}`)
  if (positional[1]) console.log('\n' + buyPlan(W, DATE, findState(positional[1]), R, m))
  if (positional[1]) {
    const st = findState(positional[1]), r = R.get(st.id)!, sum = (l: { amount: number }[]): number => l.reduce((s, x) => s + x.amount, 0), title = (id: string): string => W.states.find((s: WorldState) => s.id === id)?.base.name ?? id
    const men = r.ledger?.men ?? 0, rate = 0.1 * (0.7 + (st.base.tech?.levels.money ?? 1) * 0.15) // та же доля, что в econCalc
    console.log(`\n# ${st.base.name}: с чем сравнивать\nДоход казны ${r0(sum(r.income))} мар. в месяц, расход ${r0(sum(r.expense))}.${men ? ` Сто человек войска обходятся казне в ${n1((r.ledger!.total / men) * 100)} мар. в месяц со всем содержанием.` : ''} Казна берёт с торговли около ${Math.round(rate * 100)} % оборота, остальное достаётся купцам и хозяевам товара.`)
    // сколько каждой стране ещё не хватает сверх того, что ей уже везут
    const got = new Map<string, number>(); for (const x of R.values()) for (const t of x.trade) for (const e of t.exports) got.set(t.id + e.good, (got.get(t.id + e.good) ?? 0) + e.amount)
    const net = (x: typeof r, g: Good): number => { const y = x.food.yearPct; return g === 'grain' || g === 'fish' || g === 'cattle' ? (y > 105 ? ((x.production[g] ?? 0) * (y - 100)) / y : g === 'grain' && y < 95 ? -(x.food.need * (100 - y)) / 100 : 0) : (x.production[g] ?? 0) - (x.consumption[g] ?? 0) }
    const lines: string[] = [], lack: string[] = []
    for (const { key: g, name } of GOODS) {
      const v = net(r, g); if (Math.abs(v) < 1) continue
      if (v < 0) { lack.push(`${name} ${r0(-v)}`); continue }
      const to = r.trade.flatMap((t) => t.exports.filter((e) => e.good === g).map((e) => ({ name: t.name, amount: e.amount }))), sold = sum(to)
      const want = [...R].map(([id, x]) => ({ id, left: -net(x, g) - (got.get(id + g) ?? 0) })).filter((x) => x.id !== st.id && x.left > 5).sort((a, b) => b.left - a.left).slice(0, 5)
      lines.push(`- ${name}: лишних ${r0(v)} мер. Уже продаёт ${r0(sold)}${to.length ? ` (${to.sort((a, b) => b.amount - a.amount).slice(0, 4).map((x) => `${x.name} ${r0(x.amount)}`).join(', ')})` : ''}, это ${r0(sold * m.price[g])} мар. оборота. Ещё не хватает: ${want.length ? want.map((x) => `${title(x.id)} ${r0(x.left)} (${REL[relationAt(W, st.id, x.id, DATE)?.kind ?? 'neutral']?.name ?? 'нейтралитет'})`).join(', ') : 'никому, рынок сыт'}. Каждая тысяча мер сверх этого: ${r0(1000 * m.price[g])} мар. оборота, казне с неё около ${r0(1000 * m.price[g] * rate)}.`)
    }
    const rows = [...R].map(([id, x]) => {
      const inc = sum(x.income), top = GOODS.map((k) => ({ n: k.name, v: net(x, k.key) * m.price[k.key] })).sort((a, b) => b.v - a.v)
      return { inc, text: `| ${title(id)} | ${r0(x.pop / 1000)} | ${r0(inc)} | ${r0(sum(x.expense))} | ${r0(x.treasury)} | ${x.food.yearPct} % | ${r0(x.soldiers)} | ${top.filter((t) => t.v > 5).slice(0, 2).map((t) => t.n.toLowerCase()).join(', ') || '—'} | ${top.filter((t) => t.v < -5).slice(-2).reverse().map((t) => t.n.toLowerCase()).join(', ') || '—'} |` }
    }).sort((a, b) => b.inc - a.inc)
    console.log(`\n# Хозяйство всех стран (марки в месяц)\n| Страна | Жителей, тыс. | Доход | Расход | Казна | Свой хлеб за год | Войско | Больше всего лишнего | Больше всего не хватает |\n|---|---|---|---|---|---|---|---|---|\n${rows.map((x) => x.text).join('\n')}`)
    console.log(`\n## Что может продать\n${lines.join('\n') || 'Излишков нет.'}\n\n## Чего не хватает самой, мер в месяц\n${lack.join(', ') || 'всего хватает'}`)
  }
} else if (cmd === 'дата' || cmd === 'date') {
  if (positional[1]) { (W.vpi ??= {}).date = parseDate(positional[1]); save(); console.log(`Дата игры: ${fd(W.vpi.date)}`) } else console.log(`Дата игры: ${fd(DATE)}`)
} else {
  console.log('Команды: досье <страна> | экономика [страна] | бой <A> <B> \'{"aUnits":[…],"bUnits":[…],"place":"…"}\' | оценка <страна> <устав> \'{"armor":"mail"}\' | прогноз <страна> <тема> <act JSON> | поход <страна> <соединение> <цель> | приказ <файл сообщения> [вердикт.json] | внести <вердикт.json> [--проба] | сводка [--since 1010.1.1] | дата [1010.2.1]\nФлаги: --world <путь> | --dev | --date 1010.1.1')
}
