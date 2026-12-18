import { CoatOfArms } from '../renderer/src/components/Heraldry'
import type { Heraldry } from '../renderer/src/types'

// Общедоступные связи страны графикой: союз справа, вассалитет снизу, война слева.
type Peer = { id: string; name: string; color?: string; heraldry?: Heraldry }
type Tie = { a: string; b: string; kind: string; overlord?: string }
const KIND: Record<string, { name: string; color: string; ang: number }> = {
  alliance: { name: 'Союз', color: '#6ac070', ang: 0 },
  vassal: { name: 'Вассалитет', color: '#d8b040', ang: Math.PI / 2 },
  war: { name: 'Война', color: '#e0453a', ang: Math.PI }
}
const short = (s: string, n = 16) => s.length > n ? s.slice(0, n - 1) + '…' : s

function Coat({ p, x, y, size }: { p: Peer; x: number; y: number; size: number }) {
  return p.heraldry
    ? <g transform={`translate(${x - size / 2} ${y - size * 0.52})`}><CoatOfArms heraldry={p.heraldry} size={size} /></g>
    : <circle cx={x} cy={y} r={size / 2.4} fill={p.color ?? '#556'} stroke="#000" />
}

export function Ties({ me, ties, states, pick }: { me: Peer; ties: Tie[]; states: Peer[]; pick: (id: string) => void }) {
  const groups = Object.keys(KIND).map(k => ({ k, list: ties.filter(t => t.kind === k) })).filter(g => g.list.length)
  if (!groups.length) return <p className="hint">Открытых союзов, войн и вассалитета нет.</p>
  const flat = groups.flatMap(({ k, list }) => list.slice(0, 10).map(t => ({ t, k })))
  const n = flat.length, W = 360, H = n <= 3 ? 200 : 300, cx = W / 2, cy = H / 2
  const rx = n <= 3 ? 130 : 140, ry = n <= 3 ? 62 : 112
  const nodes = flat.map(({ t, k }, i) => {
    const peer = states.find(s => s.id === (t.a === me.id ? t.b : t.a))
    const ang = n === 1 ? 0 : -Math.PI / 2 + (2 * Math.PI * i) / n + (n === 2 ? Math.PI / 2 : 0)
    const up = k === 'vassal' && !!t.overlord && t.overlord !== me.id
    return peer && { peer, k, up, x: cx + Math.cos(ang) * rx, y: cy + Math.sin(ang) * ry }
  }).filter(Boolean) as { peer: Peer; k: string; up: boolean; x: number; y: number }[]
  return <div className="ties">
    <svg viewBox={`0 0 ${W + 60} ${H + 50}`} role="img" aria-label="Связи страны">
      <g transform="translate(30 14)">
        {nodes.map(n => <path key={'l' + n.peer.id + n.k} d={`M${cx} ${cy} Q${(cx + n.x) / 2} ${(cy + n.y) / 2 - 18} ${n.x} ${n.y}`}
          stroke={KIND[n.k].color} strokeWidth={2.2} fill="none" strokeDasharray={n.k === 'war' ? '7 5' : undefined} className={n.k === 'war' ? 'tie-war' : ''} opacity={0.85} />)}
        <circle cx={cx} cy={cy} r={34} fill="rgba(10,12,18,.85)" stroke="#f6dc8f" strokeWidth={2} />
        <Coat p={me} x={cx} y={cy} size={46} />
        {nodes.map(n => <g key={n.peer.id + n.k} className="tie-node" onClick={() => pick(n.peer.id)}>
          <circle cx={n.x} cy={n.y} r={21} fill="rgba(10,12,18,.85)" stroke={KIND[n.k].color} strokeWidth={1.6} />
          <Coat p={n.peer} x={n.x} y={n.y} size={28} />
          <text x={n.x} y={n.y + 34} textAnchor="middle">{short(n.peer.name)}{n.up ? ' ♛' : ''}</text>
        </g>)}
      </g>
    </svg>
    <div className="ties-legend">{groups.map(g => <span key={g.k}><i style={{ background: KIND[g.k].color }} />{KIND[g.k].name} · {g.list.length}</span>)}<span>♛ — сюзерен</span></div>
  </div>
}
