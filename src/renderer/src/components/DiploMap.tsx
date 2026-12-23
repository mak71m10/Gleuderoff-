import { Emblem, Seal } from './Herald'
import { useMemo, useState } from 'react'
import { REL, type RelKind, type RelView, type Relation } from '../diplomacy'
import { existsAt, resolve } from '../temporal'
import type { WorldData, WorldDate, WorldState } from '../types'
import { CoatOfArms, defaultHeraldry } from './Heraldry'

// Сектора «вокруг страны»: друзья справа, враги слева, нейтральные снизу
const ORDER: RelKind[] = ['alliance', 'vassal', 'trade', 'truce', 'neutral', 'tension', 'hostile', 'war']
const GROUP: Record<RelKind, string> = { alliance: 'Союзники', vassal: 'Вассалы и сюзерены', trade: 'Торговля', truce: 'Перемирие', neutral: 'Нейтральные', tension: 'Напряжённость', hostile: 'Враги', war: 'Война' }

function Coat({ st, date, x, y, size }: { st: WorldState; date: WorldDate; x: number; y: number; size: number }) {
  const f = resolve(st, date)
  const h = f.heraldry ?? defaultHeraldry(st, f.color)
  return <g transform={`translate(${x - size / 2} ${y - size * 0.52})`} className="dm-coat"><CoatOfArms heraldry={h} size={size} /></g>
}
const short = (s: string, n = 18) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

/** Карта связей вокруг страны: гербы по секторам вида отношений, ближе к центру — сильнее чувство */
function Around({ st, list, sel, onPick, date, mobile }: { st: WorldState; list: RelView[]; sel: string | null; onPick: (id: string) => void; date: WorldDate; mobile: boolean }) {
  const W = 780, H = 640, cx = W / 2, cy = H / 2 + 8
  const shown = useMemo(() => {
    const important = [...list].sort((a, b) => Number(b.recent) - Number(a.recent) || Math.abs(b.score) - Math.abs(a.score))
    return important.slice(0, mobile ? 14 : 24)
  }, [list, mobile])
  const groups = ORDER.map((k) => ({ k, items: shown.filter((r) => r.rec.kind === k).sort((a, b) => b.score - a.score) })).filter((g) => g.items.length)
  const total = shown.length
  // угол: начинаем справа-сверху и идём по кругу; на группу — доля круга по числу стран (не меньше 1.4 «места»)
  const weight = groups.map((g) => Math.max(1.4, g.items.length))
  const sum = weight.reduce((a, b) => a + b, 0)
  let acc = -Math.PI / 2 + 0.25
  const placed: { r: RelView; x: number; y: number; ang: number; rad: number }[] = []
  const wedges: { k: RelKind; a0: number; a1: number }[] = []
  groups.forEach((g, gi) => {
    const span = (weight[gi] / sum) * Math.PI * 2
    wedges.push({ k: g.k, a0: acc, a1: acc + span })
    g.items.forEach((r, i) => {
      const ang = acc + (span * (i + 0.5)) / g.items.length
      const near = Math.min(1, Math.abs(r.score) / 80)
      const rad = 255 - near * 95 + (i % 2 ? 22 : 0) * (g.items.length > 3 ? 1 : 0)
      placed.push({ r, ang, rad, x: cx + Math.cos(ang) * rad * 1.18, y: cy + Math.sin(ang) * rad * 0.86 })
    })
    acc += span
  })
  const box = (p: { r: RelView; x: number; y: number; ang: number }) => {
    const w = Math.min(18, p.r.other.base.name.length) * 6.6 + 4, right = Math.cos(p.ang) > 0.25, left = Math.cos(p.ang) < -0.25
    const x0 = right ? p.x - 20 : left ? p.x - 20 - w : p.x - w / 2, y0 = right || left ? p.y - 22 : Math.sin(p.ang) > 0 ? p.y - 20 : p.y - 38
    return { x0, x1: x0 + w + (right || left ? 40 : 0), y0, y1: y0 + 58 }
  }
  const hit = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
  for (let i = 0; i < placed.length; i++) {
    const p = placed[i]
    for (const d of [0, -44, 40, -84, 76]) {
      const rad = Math.max(120, Math.min(285, p.rad + d))
      const q = { ...p, x: cx + Math.cos(p.ang) * rad * 1.18, y: cy + Math.sin(p.ang) * rad * 0.86 }
      if (!placed.slice(0, i).some((o) => hit(box(o), box(q)))) { Object.assign(p, q, { rad }); break }
    }
  }
  const arc = (a0: number, a1: number, r: number) => {
    const p = (a: number) => `${cx + Math.cos(a) * r * 1.18} ${cy + Math.sin(a) * r * 0.86}`
    return `M${cx} ${cy} L${p(a0)} A${r * 1.18} ${r * 0.86} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)} Z`
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="dm-svg">
      <defs>
        <radialGradient id="dm-glow"><stop offset="0" stopColor={st.base.color} stopOpacity=".45" /><stop offset="1" stopColor={st.base.color} stopOpacity="0" /></radialGradient>
        <marker id="dm-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill={REL.vassal.color} /></marker>
      </defs>
      {wedges.map((w) => (
        <g key={w.k}>
          <path d={arc(w.a0, w.a1, 300)} fill={REL[w.k].color} opacity={0.06} />
          <text x={cx + Math.cos((w.a0 + w.a1) / 2) * 318 * 1.12} y={Math.max(14, Math.min(H - 14, cy + Math.sin((w.a0 + w.a1) / 2) * 318 * 0.93))} textAnchor="middle" dominantBaseline="middle" className="dm-sector" fill={REL[w.k].color}>{GROUP[w.k].toUpperCase()}</text>
        </g>
      ))}
      {[110, 190, 270].map((r) => <ellipse key={r} cx={cx} cy={cy} rx={r * 1.18} ry={r * 0.86} fill="none" stroke="rgba(216,176,64,.08)" strokeDasharray="2 7" />)}
      <circle cx={cx} cy={cy} r={120} fill="url(#dm-glow)" />
      {placed.map(({ r, x, y }) => {
        const c = REL[r.rec.kind].color, on = sel === r.other.id
        const w = 1.2 + Math.abs(r.score) / 25
        const mx = (cx + x) / 2 + (y - cy) * 0.12, my = (cy + y) / 2 - (x - cx) * 0.12
        const toUs = r.rec.kind === 'vassal' && r.rec.overlord === st.id
        const d = toUs ? `M${x} ${y} Q${mx} ${my} ${cx} ${cy}` : `M${cx} ${cy} Q${mx} ${my} ${x} ${y}`
        return <path key={'l' + r.other.id} d={d} fill="none" stroke={c} strokeWidth={on ? w + 2 : w} opacity={on || r.recent ? 0.95 : 0.55}
          strokeDasharray={r.rec.kind === 'war' ? '10 6' : r.rec.kind === 'tension' ? '3 5' : r.rec.kind === 'truce' ? '1 6' : undefined}
          className={r.rec.kind === 'war' || r.recent ? 'dm-flow' : undefined} markerEnd={r.rec.kind === 'vassal' ? 'url(#dm-arrow)' : undefined} />
      })}
      {placed.map(({ r, x, y, ang }) => {
        const c = REL[r.rec.kind].color, on = sel === r.other.id, size = on ? 46 : 36
        const right = Math.cos(ang) > 0.25, left = Math.cos(ang) < -0.25
        const tx = x + (right ? size * 0.62 : left ? -size * 0.62 : 0), ty = y + (right || left ? 0 : Math.sin(ang) > 0 ? size * 0.85 : -size * 0.72)
        const anchor = right ? 'start' : left ? 'end' : 'middle'
        return (
          <g key={r.other.id} className={`dm-node${on ? ' on' : ''}${r.recent ? ' recent' : ''}`} onClick={() => onPick(r.other.id)}>
            <title>{`${r.other.base.name}: ${REL[r.rec.kind].name}, ${r.score > 0 ? '+' : ''}${r.score}`}</title>
            {(on || r.recent) && <circle cx={x} cy={y} r={size * 0.72} fill="none" stroke={on ? '#f6dc8f' : c} strokeWidth="2" className={r.recent ? 'dm-pulse' : undefined} />}
            <circle cx={x} cy={y} r={size * 0.62} fill="rgba(10,12,18,.75)" stroke={c} strokeWidth="1.5" />
            <Coat st={r.other} date={date} x={x} y={y + 1} size={size * 0.9} />
            <text x={tx} y={ty} textAnchor={anchor} className={`dm-label${on ? ' on' : ''}`}>{short(r.other.base.name, on ? 26 : 18)}</text>
            <Seal name={REL[r.rec.kind].icon} x={tx + (left ? -31 : right ? 7 : -14)} y={ty + 9} size={13} />
            <text x={tx + (left ? 0 : right ? 15 : 7)} y={ty + 13} textAnchor={anchor} className="dm-score" fill={c}>{r.score > 0 ? '+' : ''}{r.score}</text>
          </g>
        )
      })}
      <circle cx={cx} cy={cy} r={52} fill="rgba(10,12,18,.85)" stroke="#f6dc8f" strokeWidth="2.5" />
      <Coat st={st} date={date} x={cx} y={cy + 2} size={78} />
      <text x={cx} y={cy + 72} textAnchor="middle" className="dm-center">{st.base.name}</text>
      {list.length > shown.length && <text x={W - 10} y={H - 8} textAnchor="end" className="dm-more">ещё {list.length - shown.length} — в списке ниже</text>}
    </svg>
  )
}

/** Весь мир: гербы на местах столиц, линии войн, вражды, союзов и вассалитета */
function WholeWorld({ world, st, date, onPick }: { world: WorldData; st: WorldState; date: WorldDate; onPick: (id: string) => void }) {
  const [only, setOnly] = useState<RelKind | 'all'>('all')
  const data = useMemo(() => {
    const alive = world.states.filter((s) => existsAt(s, date))
    const pos = new Map<string, { x: number; y: number }>()
    for (const s of alive) {
      const f = resolve(s, date)
      const p = world.places?.find((q) => q.id === f.capitalId)
      if (p) { pos.set(s.id, { x: p.x, y: p.y }); continue }
      const own = (world.provinces ?? []).filter((q) => q.state === s.id)
      if (own.length) pos.set(s.id, { x: own.reduce((a, q) => a + q.x, 0) / own.length, y: own.reduce((a, q) => a + q.y, 0) / own.length })
    }
    const xs = [...pos.values()].map((p) => p.x), ys = [...pos.values()].map((p) => p.y)
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    const W = 900, H = 560, pad = 30
    const k = Math.min((W - pad * 2) / Math.max(1, x1 - x0), (H - pad * 2) / Math.max(1, y1 - y0))
    const at = new Map([...pos].map(([id, p]) => [id, { x: pad + (p.x - x0) * k + (W - pad * 2 - (x1 - x0) * k) / 2, y: pad + (p.y - y0) * k + (H - pad * 2 - (y1 - y0) * k) / 2 }]))
    const live = new Map<string, Relation>()
    for (const r of world.relations ?? []) {
      if (r.from > date || (r.to != null && date >= r.to)) continue
      if (!['war', 'hostile', 'alliance', 'vassal'].includes(r.kind)) continue
      const key = [r.a, r.b].sort().join('|'), old = live.get(key)
      if (!old || old.from < r.from) live.set(key, r)
    }
    return { W, H, at, alive: alive.filter((s) => at.has(s.id)), rels: [...live.values()].filter((r) => at.has(r.a) && at.has(r.b)) }
  }, [world, date])
  const rels = data.rels.filter((r) => only === 'all' || r.kind === only)
  const mine = (r: Relation) => r.a === st.id || r.b === st.id
  const linked = new Set(rels.filter(mine).map((r) => (r.a === st.id ? r.b : r.a)))
  return (
    <div className="dm-world">
      <div className="dm-filter">
        {(['all', 'war', 'hostile', 'alliance', 'vassal'] as const).map((k) => (
          <button key={k} className={only === k ? 'on' : ''} onClick={() => setOnly(k)} style={k !== 'all' ? { borderColor: REL[k].color } : undefined}>
            {k === 'all' ? 'Все связи' : <><Emblem name={REL[k].icon} /> {REL[k].name}</>} <b>{k === 'all' ? data.rels.length : data.rels.filter((r) => r.kind === k).length}</b>
          </button>
        ))}
      </div>
      <svg viewBox={`0 0 ${data.W} ${data.H}`} className="dm-svg">
        <defs><marker id="dm-arrow-w" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill={REL.vassal.color} /></marker></defs>
        {rels.map((r) => {
          const a = data.at.get(r.a)!, b = data.at.get(r.b)!
          const [p, q] = r.kind === 'vassal' && r.overlord === r.a ? [b, a] : [a, b]
          const mx = (p.x + q.x) / 2 + (q.y - p.y) * 0.15, my = (p.y + q.y) / 2 - (q.x - p.x) * 0.15
          const hot = mine(r)
          return <path key={r.id} d={`M${p.x} ${p.y} Q${mx} ${my} ${q.x} ${q.y}`} fill="none" stroke={REL[r.kind].color} strokeWidth={hot ? 3 : 1.4}
            opacity={hot ? 1 : 0.45} strokeDasharray={r.kind === 'war' ? '8 5' : undefined} className={r.kind === 'war' ? 'dm-flow' : undefined}
            markerEnd={r.kind === 'vassal' ? 'url(#dm-arrow-w)' : undefined}><title>{`${world.states.find((s) => s.id === r.a)?.base.name} — ${world.states.find((s) => s.id === r.b)?.base.name}: ${REL[r.kind].name}`}</title></path>
        })}
        {data.alive.map((s) => {
          const p = data.at.get(s.id)!, me = s.id === st.id, size = me ? 34 : 20
          return (
            <g key={s.id} className={`dm-node${me ? ' on' : ''}`} onClick={() => onPick(s.id)}>
              <title>{s.base.name}</title>
              <Coat st={s} date={date} x={p.x} y={p.y} size={size} />
              {(me || linked.has(s.id)) && <text x={p.x} y={p.y + size * 0.75} textAnchor="middle" className={me ? "dm-label on" : "dm-label"}>{s.base.name}</text>}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

/** Вкладка-карта: «Вокруг страны» и «Весь мир» */
export function DiploMap({ world, st, list, sel, onPick, date }: { world: WorldData; st: WorldState; list: RelView[]; sel: string | null; onPick: (id: string) => void; date: WorldDate }) {
  const [mode, setMode] = useState<'around' | 'world'>('around')
  const mobile = typeof window !== 'undefined' && window.innerWidth < 700
  return (
    <div className="dm">
      <div className="dm-modes">
        <button className={mode === 'around' ? 'on' : ''} onClick={() => setMode('around')}>Вокруг страны</button>
        <button className={mode === 'world' ? 'on' : ''} onClick={() => setMode('world')}>Весь мир</button>
      </div>
      {mode === 'around' ? <Around st={st} list={list} sel={sel} onPick={onPick} date={date} mobile={mobile} />
        : <WholeWorld world={world} st={st} date={date} onPick={(id) => { if (list.some((r) => r.other.id === id)) onPick(id) }} />}
      <div className="dm-legend">
        {ORDER.map((k) => <span key={k}><i style={{ background: REL[k].color }} />{REL[k].name}</span>)}
        <span className="ew-muted">ближе к центру — сильнее чувство · стрелка — к сюзерену</span>
      </div>
    </div>
  )
}

/** маленький герб для списков дипломатии */
export function MiniCoat({ st, date, size = 22 }: { st: WorldState; date: WorldDate; size?: number }) {
  const f = resolve(st, date)
  return <span className="dm-mini"><CoatOfArms heraldry={f.heraldry ?? defaultHeraldry(st, f.color)} size={size} /></span>
}
