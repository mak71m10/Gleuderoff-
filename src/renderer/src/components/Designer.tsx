import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { formatDate } from '../calendar'
import { GOOD, fmtMarks, type Good } from '../economy'
import { ARM, ARMS, KIT, PART, PARTS, SLOTS, STATS, companyPower, companyStats, type Company, type CompanyTemplate, type Mods, type Part, type Slot, type Stat, type StateMilitary } from '../military'
import { rearmCost, rearmDays } from '../orders'
import type { WorldState } from '../types'
import { addOrder, canOrder } from '../player/orders'
import { stateReport } from '../econCalc'
import { recruitRoom } from '../armyLedger'
import { levelAt } from '../decisions'
import { fmtPeople } from '../economy'
import { partFor } from '../military'
import { whenText } from '../doctrines'
import { Glyph, hasGlyph } from './Glyph'
import { PartArt, Soldier, look } from './Soldier'

// ---------- значки деталей ----------
/** рисунок детали; у выучки, строя, знамён и обоза — знак */
function PartIcon({ p, slot, st, size = 34 }: { p?: Part; slot: Slot; st: WorldState; size?: number }) {
  const c = st.base.heraldry?.colors ?? [st.base.color, '#d8c48a'], id = look(p?.id)
  if (p && ['weapon', 'armor', 'shield', 'mount'].includes(slot) && !['noshield', 'nomount'].includes(id)) return <PartArt id={p.id} c1={c[0]} c2={c[1]} size={size} heraldry={st.base.heraldry} />
  const g = id === 'noshield' || id === 'nomount' ? 'cross' : id === 'light' ? 'light_' : id
  return <Glyph name={p && hasGlyph(g) ? g : slot} size={size * 0.72} />
}
const sign = (v: number): string => (v > 0 ? `+${v}` : `${v}`)
const statName = (k: string): string => STATS.find((s) => s.key === k)?.name.toLowerCase() ?? k

// ---------- паутина характеристик ----------
function Radar({ now, before, size = 230 }: { now: Required<Mods>; before?: Required<Mods>; size?: number }) {
  const n = STATS.length, R = 80, cx = 110, cy = 105
  const pt = (i: number, v: number): [number, number] => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [cx + Math.cos(a) * (R * v) / 20, cy + Math.sin(a) * (R * v) / 20] }
  const poly = (s: Required<Mods>): string => STATS.map((st, i) => pt(i, s[st.key]).join(',')).join(' ')
  return (
    <svg viewBox="0 0 220 215" width={size} height={(size * 215) / 220} className="ds-radar">
      {[5, 10, 15, 20].map((v) => <polygon key={v} points={STATS.map((_, i) => pt(i, v).join(',')).join(' ')} fill="none" stroke="rgba(255,255,255,.08)" />)}
      {STATS.map((_, i) => { const [x, y] = pt(i, 20); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(255,255,255,.08)" /> })}
      {before && <polygon points={poly(before)} fill="rgba(160,160,160,.12)" stroke="#9a9a9a" strokeDasharray="4 3" />}
      <polygon points={poly(now)} fill="rgba(216,176,64,.28)" stroke="#e8c060" strokeWidth="2" />
      {STATS.map((st, i) => { const [x, y] = pt(i, 24.5); const v = now[st.key], d = before ? v - before[st.key] : 0; return (
        <text key={st.key} x={x} y={y} textAnchor="middle" dominantBaseline="middle" className="ds-radar-label">
          {st.name} {v}{d ? <tspan fill={d > 0 ? '#9fd08a' : '#e08a6a'}> {sign(d)}</tspan> : null}
        </text>
      ) })}
    </svg>
  )
}

const modsChips = (m: Mods) => (Object.entries(m) as [Stat, number][]).filter(([, v]) => v).map(([k, v]) => <span key={k} className={`ds-mod ${v > 0 ? 'up' : 'down'}`}>{sign(v)} {statName(k)}</span>)

// ---------- конструктор ----------
export function Designer({ st, m, onOrders }: { st: WorldState; m: StateMilitary; onOrders: () => void }) {
  const world = useStore((s) => s.world!)
  const date = useStore((s) => s.date)
  const master = useStore((s) => s.masterMode)
  const mutate = useStore((s) => s.mutate)
  const player = canOrder(st.id)
  const can = master || player
  const edit = (fn: (mm: StateMilitary) => void): void => mutate((w) => { const s = w.states.find((x) => x.id === st.id); if (s?.base.military) fn(s.base.military) })
  const [id, setId] = useState(m.templates[0]?.id ?? '')
  const saved = m.templates.find((t) => t.id === id)
  const [draft, setDraft] = useState<CompanyTemplate | null>(saved ? structuredClone(saved) : null)
  const [slot, setSlot] = useState<Slot | 'kit' | null>('weapon')
  const tech = (st.base.tech?.levels ?? {}) as Record<string, number>
  const her = st.base.heraldry?.colors ?? [st.base.color, '#d8c48a']
  const pickT = (tid: string): void => { setId(tid); const t = m.templates.find((x) => x.id === tid); setDraft(t ? structuredClone(t) : null) }
  // народ страны: чей воин стоит на рисунке
  const folk = useMemo(() => { const n: Record<string, number> = {}; for (const c of m.companies) if (!saved || c.t === id) n[c.race] = (n[c.race] ?? 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '' }, [m.companies, id, saved])
  const users = useMemo(() => m.companies.filter((c) => c.t === id).length, [m.companies, id])
  if (!draft) return <p className="ew-muted">Нет уставов.</p>
  const sample = (t: CompanyTemplate): Company => ({ id: 'sample', name: '', t: t.id, race: '', region: 'plain', quality: 'common', traits: [], cmd: { name: '', trait: '' }, men: ARM[t.arm]?.men ?? 120, xp: 0, colors: ['#000', '#fff'] })
  const now = companyStats(sample(draft), draft), before = saved ? companyStats(sample(saved), saved) : now
  const lockOf = (req?: Record<string, number>): string | null => { if (!req) return null; const miss = Object.entries(req).filter(([k, v]) => (tech[k] ?? 0) < v); return miss.length ? `нужно: ${miss.map(([k, v]) => `${({ powder: 'порох', gear: 'шестерня', magic: 'магия', sea: 'мореходство', print: 'печать', money: 'деньги', med: 'лекари', steam: 'пар' } as Record<string, string>)[k] ?? k} ${v}`).join(', ')}` : null }
  const fits = (s: Slot): Part[] => PARTS.filter((p) => p.slot === s && partFor(p, st.base.name) && (!p.for || p.for.includes(draft.arm))).sort((a, b) => Number(!!b.only) - Number(!!a.only))
  const changed = !!saved && JSON.stringify({ a: saved.arm, p: saved.parts, k: saved.kit, n: saved.name }) !== JSON.stringify({ a: draft.arm, p: draft.parts, k: draft.kit, n: draft.name })
  const gearChanged = !!saved && JSON.stringify({ a: saved.arm, p: saved.parts, k: saved.kit }) !== JSON.stringify({ a: draft.arm, p: draft.parts, k: draft.kit })
  const days = saved && gearChanged ? rearmDays(saved, draft) : 0
  const price = saved && gearChanged ? rearmCost(saved, draft, users) : 0
  const save = (): void => edit((mm) => { const i = mm.templates.findIndex((x) => x.id === draft.id); if (i >= 0) mm.templates[i] = structuredClone(draft); else mm.templates.push(structuredClone(draft)) })
  const rearm = (): void => {
    if (!saved) return
    edit((mm) => {
      const i = mm.templates.findIndex((x) => x.id === draft.id)
      mm.orders = [...(mm.orders ?? []), { id: `o${Date.now().toString(36)}`, kind: 'rearm', from: date, days, cost: price, template: draft.id, old: { arm: saved.arm, parts: structuredClone(saved.parts), kit: [...saved.kit], name: saved.name }, note: `${draft.name} (${rot(users)})` }]
      mm.templates[i] = structuredClone(draft)
    })
    onOrders()
  }
  const copy = (): void => { const n = { ...structuredClone(draft), id: `${draft.id}-${Date.now().toString(36)}`, name: `${draft.name} (новый)`, unique: false }; edit((mm) => { mm.templates.push(n) }); setId(n.id); setDraft(n) }
  const fresh = (): void => { const n = { ...structuredClone(draft), id: `${draft.id.split('~')[0]}-${Date.now().toString(36)}`, name: `${draft.name} (новый)`, unique: false }; setId(n.id); setDraft(n) }
  const setPart = (s: Slot, pid: string | undefined): void => setDraft({ ...draft, parts: { ...draft.parts, [s]: pid } })
  const curPart = (s: Slot): Part | undefined => (draft.parts[s] ? PART[draft.parts[s]!] : undefined)
  const arm = ARM[draft.arm]
  const slotTile = (s: Slot) => {
    if (!fits(s).length) return null
    const p = curPart(s)
    const was = saved?.parts[s] !== draft.parts[s]
    return (
      <button key={s} className={`ds-slot${slot === s ? ' sel' : ''}${was ? ' changed' : ''}`} onClick={() => setSlot(slot === s ? null : s)}>
        <span className="ds-slot-ico"><PartIcon p={p} slot={s} st={st} /></span>
        <span className="ds-slot-text"><i>{SLOTS.find((x) => x.key === s)?.name}</i><b>{p?.name ?? '—'}</b></span>
      </button>
    )
  }

  return (
    <div className="ds">
      <div className="ds-list">
        {m.templates.map((t) => (
          <button key={t.id} className={t.id === id ? 'sel' : ''} onClick={() => pickT(t.id)}>
            <span><Glyph name={t.arm} /></span><b>{t.name}</b>{t.unique && <i>своё</i>}
          </button>
        ))}
      </div>

      <div className="ds-main">
        <div className="ds-head">
          <input className="mil-name" value={draft.name} disabled={!can} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <select className="ed-select" value={draft.arm} disabled={!can} onChange={(e) => setDraft({ ...draft, arm: e.target.value })}>
            {ARMS.map((a) => { const l = lockOf(a.req); return <option key={a.key} value={a.key} disabled={!!l}>{a.name}{l ? ` (${l})` : ''}</option> })}
          </select>
        </div>
        <p className="ew-muted small">{arm?.from && `Люди: ${arm.from}. `}По уставу набрано рот: {users}.{draft.note ? ` ${draft.note}.` : ''}</p>

        {!draft.parts.doctrine && fits('doctrine')[0] && <button className="ds-call" onClick={() => setSlot('doctrine')}><Glyph name="doctrine" size={26} /><span><b>Приём страны: {fits('doctrine')[0].name}</b>{fits('doctrine')[0].note}</span></button>}
        <div className="ds-stage">
          <div className="ds-col">{(['doctrine', 'weapon', 'training', 'formation', 'train'] as Slot[]).map(slotTile)}</div>
          <div className="ds-figure">
            <Soldier t={draft} c1={her[0] ?? st.base.color} c2={her[1] ?? '#d8c48a'} race={folk} heraldry={st.base.heraldry} />
            <div className="ds-figure-cap">{arm?.name} · {ARM[draft.arm]?.men ?? 120} чел. в роте</div>
          </div>
          <div className="ds-col">{(['armor', 'shield', 'mount', 'banner'] as Slot[]).map(slotTile)}
            <button className={`ds-slot${slot === 'kit' ? ' sel' : ''}`} onClick={() => setSlot(slot === 'kit' ? null : 'kit')}>
              <span className="ds-slot-ico"><Glyph name="kit" size={25} /></span><span className="ds-slot-text"><i>Снаряжение и магия</i><b>{draft.kit.length ? `${draft.kit.length} предм.` : 'нет'}</b></span>
            </button>
          </div>
        </div>

        {slot && slot !== 'kit' && (
          <div className="ds-picker">
            {fits(slot).map((p) => {
              const l = lockOf(p.req), on = draft.parts[slot] === p.id
              return (
                <button key={p.id} className={`ds-card${on ? ' on' : ''}${l ? ' locked' : ''}${p.only ? ' own' : ''}`} disabled={!can || !!l} onClick={() => setPart(slot, p.id)} title={p.note ?? ''}>
                  <span className="ds-card-ico"><PartIcon p={p} slot={slot} st={st} size={44} /></span>
                  <b>{p.name}</b>
                  <span className="ds-mods">{modsChips(p.mods)}{!Object.values(p.mods).some(Boolean) && <span className="ds-mod">без изменений</span>}</span>
                  {p.only && <em className="ds-own">{p.note}{p.bonus && <> <b>{whenText(p)}</b>: {modsChips(p.bonus)}</>}</em>}
                  <i>{p.cost ? `${sign(p.cost)} мар.` : 'даром'}{l ? ` · ${l}` : ''}</i>
                </button>
              )
            })}
            {can && draft.parts[slot] && <button className="ds-card" onClick={() => setPart(slot, undefined)}><span className="ds-card-ico"><Glyph name="cross" size={24} /></span><b>Снять</b></button>}
          </div>
        )}
        {slot === 'kit' && (
          <div className="ds-picker">
            {KIT.map((k) => {
              const l = lockOf(k.req), on = draft.kit.includes(k.id)
              return (
                <button key={k.id} className={`ds-card${on ? ' on' : ''}${l ? ' locked' : ''}${k.magic ? ' magic' : ''}`} disabled={!can || !!l} onClick={() => setDraft({ ...draft, kit: on ? draft.kit.filter((x) => x !== k.id) : [...draft.kit, k.id] })} title={k.note ?? ''}>
                  <span className="ds-card-ico"><Glyph name={hasGlyph(k.id) ? k.id : 'kit'} size={30} /></span>
                  <b>{k.name}</b>
                  <span className="ds-mods">{modsChips(k.mods)}</span>
                  <i>{k.cost ? `${sign(k.cost)} мар.` : 'даром'}{l ? ` · ${l}` : ''}</i>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className="ds-side">
        <Radar now={now.stats} before={gearChanged ? before.stats : undefined} />
        <div className="ds-sum">
          <div><span>Сила роты</span><b>{companyPower(now.stats, arm?.men ?? 120)}</b>{gearChanged && <em>было {companyPower(before.stats, arm?.men ?? 120)}</em>}</div>
          <div><span>Содержание</span><b>{fmtMarks(now.cost)}</b>{gearChanged && now.cost !== before.cost && <em>было {fmtMarks(before.cost)}</em>}</div>
        </div>
        <div className="chip-list">{Object.entries(now.goods).filter(([, v]) => v! > 0.05).map(([g, v]) => <span key={g} className="chip" title={GOOD[g as Good].name}><Glyph name={g} size={16} /> {v}</span>)}</div>
        {master && (
          <div className="ds-actions">
            {gearChanged && users > 0 ? (
              <>
                <button className="eco-open" onClick={rearm}>Перевооружить {users} рот</button>
                <p className="ew-muted small">{days} дн., ≈ {fmtMarks(price)}; в переучке до {formatDate(world.calendar, date + days)} — дисциплина −3. <button className="link-btn" onClick={save}>Исправить без переучки</button></p>
              </>
            ) : (
              <button className="eco-open" disabled={!changed && !!saved} onClick={save}>Сохранить устав</button>
            )}
            <button className="link-btn" onClick={copy}>Новый устав из этого</button>
            {changed && <button className="link-btn" onClick={() => saved && setDraft(structuredClone(saved))}>Вернуть как было</button>}
          </div>
        )}
        {player && <PlayerActions key={draft.id} st={st} m={m} draft={draft} saved={saved} users={users} days={days} price={price} cost={now.cost} onFresh={fresh} onReset={() => saved ? setDraft(structuredClone(saved)) : pickT(m.templates[0].id)} />}
        <p className="ew-muted small">Рота по уставу — с обычным снаряжением, без черт. Каждая настоящая рота ещё получает своё: народ, край набора, качество, черты и опыт.</p>
      </div>
    </div>
  )
}

// ---------- игрок: приказ вместо правки ----------
const rot = (n: number): string => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'роту' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'роты' : 'рот'}`

function PlayerActions({ st, m, draft, saved, users, days, price, cost, onFresh, onReset }: {
  st: WorldState; m: StateMilitary; draft: CompanyTemplate; saved?: CompanyTemplate; users: number; days: number; price: number; cost: number; onFresh: () => void; onReset: () => void
}) {
  const world = useStore((s) => s.world!)
  const date = useStore((s) => s.date)
  const places = m.formations.filter((f) => f.level !== 'battalion')
  const [where, setWhere] = useState(places[0]?.id ?? '')
  const [n, setN] = useState(4)
  const [ok, setOk] = useState('')
  const men = n * (ARM[draft.arm]?.men ?? 120)
  const rep = useMemo(() => stateReport(world, st, date), [world, st, date])
  const room = rep?.ledger ? Math.max(0, recruitRoom(rep.ledger, m.law, levelAt(st, date), rep.pop, rep.byRole)) : 0
  // отличия от прежнего устава; снятая деталь передаётся как null
  const parts = Object.fromEntries(SLOTS.map((s) => s.key).filter((k) => saved?.parts[k] !== draft.parts[k]).map((k) => [k, draft.parts[k] ?? null]))
  const armed = !!saved && (saved.arm !== draft.arm || Object.keys(parts).length > 0 || saved.kit.join() !== draft.kit.join())
  const what = Object.values(parts).map((id) => id && PART[id]?.name).filter(Boolean).join(', ')
  const done = (t: string): void => { setOk(t); setTimeout(() => setOk(''), 4000) }
  const rearm = (): void => {
    addOrder(`Перевооружить «${saved!.name}» (${rot(users)})${what ? `: ${what}` : ''}. Срок ${days} дн., около ${fmtMarks(price)}`,
      [{ type: 'rearm', template: saved!.id, parts, kit: draft.kit, ...(saved!.arm !== draft.arm ? { arm: draft.arm } : {}), ...(saved!.name !== draft.name ? { name: draft.name } : {}) }], `rearm-${saved!.id}`)
    done('Перевооружение добавлено в приказ')
  }
  const recruit = (): void => {
    const f = m.formations.find((x) => x.id === where)
    if (!f) return
    const neu = !saved
    addOrder(`Набрать ${rot(n)} «${draft.name}»${neu ? ' (новый устав)' : ''} в «${f.name}»: ${men} чел., разово около ${fmtMarks(cost * 3 * n)}, потом ${fmtMarks(cost * n)} за ход`,
      [...(neu ? [{ type: 'template', id: draft.id, name: draft.name, arm: draft.arm, parts: draft.parts, kit: draft.kit }] : []), { type: 'recruit', formation: f.id, template: draft.id, companies: n }], `recruit-${draft.id}-${f.id}`)
    done('Набор добавлен в приказ')
  }
  return (
    <div className="ds-actions">
      {armed && users > 0 && <>
        <button className="eco-open" onClick={rearm}>В приказ: перевооружить {rot(users)}</button>
        <p className="ew-muted small">{days} дн., ≈ {fmtMarks(price)}; пока переучиваются, дисциплина −3.</p>
      </>}
      {armed && <p className="ew-muted small">Чтобы собрать такие роты отдельно, а старые не трогать, сделайте новый устав.</p>}
      {!armed && <>
        <label className="bt-field"><span>Куда набрать</span>
          <select className="ed-select" value={where} onChange={(e) => setWhere(e.target.value)}>{places.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        <label className="bt-field"><span>Сколько рот</span>
          <input className="dec-text" type="number" min={1} max={40} value={n} onChange={(e) => setN(Math.max(1, Math.min(40, Number(e.target.value) || 1)))} /></label>
        <p className="ew-muted small">{men} чел. из {fmtPeople(room)} доступных. Разово ≈ {fmtMarks(cost * 3 * n)}, содержание {fmtMarks(cost * n)} за ход.
          {men > room && <b className="down"> Людей не хватает: сначала поднимите уровень сбора во вкладке «Решения власти».</b>}</p>
        <button className="eco-open" disabled={men > room || !where} onClick={recruit}>В приказ: набрать {rot(n)}</button>
      </>}
      <button className="link-btn" onClick={onFresh}>Новый устав из этого</button>
      {(armed || !saved) && <button className="link-btn" onClick={onReset}>Вернуть как было</button>}
      {ok && <p className="mil-state" role="status"><Glyph name="check" size={15} /> {ok}</p>}
    </div>
  )
}
