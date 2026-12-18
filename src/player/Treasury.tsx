import type { StateFields } from '../renderer/src/types'
type StateEcon = NonNullable<StateFields['econ']>

// Казна графиком: остаток, особые статьи прихода и расхода, долги, сильные и слабые стороны
const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU')
const ESTATE: Record<string, string> = { rulers: 'правят', servants: 'служат вере', learned: 'знают', makers: 'делают', feeders: 'кормят', unfree: 'несвободны' }

export function Treasury({ econ, date }: { econ: StateEcon; date: number }) {
  const journal = (econ.journal ?? []).filter(j => j.date <= date).sort((a, b) => a.date - b.date)
  let v = econ.treasury
  const pts = [{ d: journal[0]?.date ?? date, v }, ...journal.map(j => ({ d: j.date, v: (v += j.amount) }))]
  const special = econ.special ?? []
  const big = Math.max(1, ...special.map(s => s.amount), ...(econ.debts ?? []).map(d => d.sum / 50))
  const W = 360, H = 110, min = Math.min(0, ...pts.map(p => p.v)), max = Math.max(1, ...pts.map(p => p.v))
  const d0 = pts[0].d, d1 = Math.max(d0 + 1, pts[pts.length - 1].d)
  const X = (d: number) => 6 + ((d - d0) / (d1 - d0)) * (W - 12), Y = (x: number) => 8 + (1 - (x - min) / (max - min)) * (H - 16)
  const line = pts.map((p, i) => (i ? 'L' : 'M') + X(p.d).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ')
  const debt = (econ.debts ?? []).reduce((a, d) => a + d.sum, 0)
  return <div className="treasury">
    <div className="tr-head"><h3>{fmt(v)} {econ.coin?.name ?? 'мар.'}</h3>{debt > 0 && <span className="tr-out">долг {fmt(debt)}</span>}</div>
    {pts.length > 2 && <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Остаток казны">
      {min < 0 && <line x1={0} x2={W} y1={Y(0)} y2={Y(0)} stroke="#e0453a" strokeDasharray="4 4" opacity={0.6} />}
      <path d={line + ` L${X(d1)} ${H} L${X(d0)} ${H} Z`} fill="var(--country, #d8b040)" opacity={0.18} />
      <path d={line} stroke="var(--country, #d8b040)" strokeWidth={2.5} fill="none" />
    </svg>}
    {special.length > 0 && <><h4>Особые статьи за ход</h4>
      {special.map((s, i) => <div key={i} className="tr-row" title={s.text}>
        <i className={s.kind === 'expense' ? 'neg' : 'pos'} style={{ width: (s.amount / big) * 100 + '%' }} />
        <span>{s.name}</span><b className={s.kind === 'expense' ? 'tr-out' : 'tr-in'}>{s.kind === 'expense' ? '−' : '+'}{fmt(s.amount)}</b>
      </div>)}</>}
    {(econ.debts ?? []).length > 0 && <><h4>Долги</h4>
      {econ.debts!.map((d, i) => <div key={i} className="tr-row">
        <i className="neg" style={{ width: Math.min(100, (d.sum / Math.max(debt, 1)) * 100) + '%' }} />
        <span>{d.to}{d.due ? ` · до ${d.due} г.` : ''}{d.rate ? ` · ${(d.rate * 100).toFixed(1)}% за ход` : ''}</span><b className="tr-out">{fmt(d.sum)}</b>
      </div>)}</>}
    {econ.taxes && <><h4>Подати по сословиям</h4><div className="tr-taxes">
      {Object.entries(econ.taxes).map(([k, t]) => <span key={k} className={'tax-' + String(t).replace(/\s/g, '')}>
        <b>{econ.estates?.[k as keyof typeof econ.estates] ?? ESTATE[k] ?? k}</b>{String(t)}</span>)}
    </div></>}
    <div className="tr-pros">
      {(econ.strengths ?? []).map((s, i) => <p key={'s' + i} className="tr-in">▲ {s}</p>)}
      {(econ.troubles ?? []).map((s, i) => <p key={'t' + i} className="tr-out">▼ {s}</p>)}
    </div>
  </div>
}
