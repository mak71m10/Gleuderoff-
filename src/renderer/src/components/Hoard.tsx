import { Emblem, Seal } from './Herald'
import { useState } from 'react'
import type { Entry } from '../types'
import { Faces } from './Faces'
import { PowerScreen, Hot } from './PowerScreen'
import { PLAYER } from '../player/full'

type HoardData = NonNullable<Entry['base']['hoard']>

const COLS = 4, ROWS = 3, CW = 130, CH = 108, OX = 20, OY = 20
const W = COLS * CW + OX * 2, H = ROWS * CH + OY * 2
/** постоянный «рваный» сдвиг для точки (i, j) */
const jit = (i: number, j: number, k: number): number => {
  const v = Math.sin(i * 91.7 + j * 47.3 + k * 13.1) * 24634.6345
  return (v - Math.floor(v) - 0.5) * 2
}
/** угол клочка: края листа ровнее середины */
const corner = (i: number, j: number): [number, number] => [
  OX + i * CW + (i === 0 || i === COLS ? jit(i, j, 1) * 5 : jit(i, j, 1) * 16),
  OY + j * CH + (j === 0 || j === ROWS ? jit(i, j, 2) * 5 : jit(i, j, 2) * 14)
]
/** зубчатая грань между двумя углами — одна и та же с обеих сторон */
const edge = (a: [number, number], b: [number, number]): [number, number][] => {
  const [p, q] = a[0] + a[1] * 1000 < b[0] + b[1] * 1000 ? [a, b] : [b, a]
  const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy)
  const pts = [1, 2, 3, 4].map((n): [number, number] => {
    const t = n / 5, off = jit(Math.round(p[0]), Math.round(p[1]), n) * 8
    return [p[0] + dx * t - (dy / len) * off, p[1] + dy * t + (dx / len) * off]
  })
  return p === a ? pts : pts.reverse()
}
const piece = (n: number): string => {
  const i = n % COLS, j = Math.floor(n / COLS)
  const c = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)]
  const pts = c.flatMap((p, k) => [p, ...edge(p, c[(k + 1) % 4])])
  return `M${pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}z`
}

/**
 * «Двенадцать клочьев» пиратов: карта клада, разрезанная между кланами. Цвет клочка — клан-держатель; семь одного цвета —
 * Хранитель, иначе «Рваная карта». Ползунок 980–1010, нажатие на клочок — его путь по рукам.
 */
export function HoardView({ data, onOpen }: { data: HoardData; onOpen: (id: string) => void }) {
  const [year, setYear] = useState(data.yearTo)
  const [sel, setSel] = useState<number | null>(null)
  const [secret, setSecret] = useState(false)
  const cur = data.years.find((y) => y.y === year) ?? data.years[data.years.length - 1]
  const clan = new Map(data.clans.map((c) => [c.key, c]))
  const tally = data.clans.map((c) => ({ c, n: cur.own.filter((o) => o === c.key).length })).sort((a, b) => b.n - a.n)
  const lead = tally[0]
  const keeper = cur.keeper ? clan.get(cur.keeper)! : null
  const moves = data.moves.filter((m) => m.y === year)
  const openings = data.openings.filter((o) => o.y === year)
  const picked = sel === null ? null : clan.get(cur.own[sel])!
  const path = sel === null ? [] : data.moves.filter((m) => m.piece === sel && m.y <= year)
  return (
    <PowerScreen kind="hoard" cls="hrd" onOpen={onOpen} rules={data.rules}
      ruler={keeper ? { id: cur.keeperId, name: cur.keeperName, role: 'Хранитель клада' } : { id: lead.c.head, name: lead.c.headName, role: 'Больше всех клочьев' }}
      why={keeper ? `Его клан собрал ${data.need} клочьев карты: Хранитель вскрывает клад и один вправе звать всё Братство.` : `Вождя нет: ни у одного клана нет ${data.need} клочьев карты, и кланы грабят порознь.`}
      status={keeper ? 'Есть Хранитель' : lead.n === data.need - 1 ? 'Не хватает одного клочка' : 'Рваная карта'} tone={keeper ? 'ok' : lead.n === data.need - 1 ? 'warn' : 'mute'}
      stats={[
        { v: `${lead.n} из ${data.need}`, l: `клочьев у первого клана, ${year} г.`, tone: keeper ? 'ok' : undefined },
        { v: moves.length, l: 'клочьев перешло за год' }
      ]}
      min={460}
      tap="Нажмите на клочок — чьими руками он прошёл"
      picture={
          <svg viewBox={`0 0 ${W} ${H}`} className="hrd-svg">
            <rect width={W} height={H} rx="10" className="hrd-sea" />
            {cur.own.map((o, n) => {
              const c = clan.get(o)!
              const i = n % COLS, j = Math.floor(n / COLS)
              const x = OX + i * CW + CW / 2, y = OY + j * CH + CH / 2
              const moved = moves.some((m) => m.piece === n)
              return (
                <Hot key={n} className={`hrd-piece ${sel === n ? 'on' : ''} ${keeper && keeper.key !== o ? 'dim' : ''}`} tip={`${data.pieces[n]}: ${c.name}`} onClick={() => setSel(sel === n ? null : n)}>
                  <path d={piece(n)} className="hrd-paper" />
                  <path d={piece(n)} fill={c.color} className="hrd-tint" />
                  <path d={`M${x - 46} ${y - 24}q14 -14 28 -2t30 0q14 -8 26 6`} className="hrd-coast" />
                  <text x={x} y={y - 4} textAnchor="middle" className="hrd-place">{data.pieces[n]}</text>
                  <rect x={x - 44} y={y + 8} width="88" height="22" rx="11" fill={c.bg} stroke={c.color} />
                  <text x={x} y={y + 23} textAnchor="middle" className="hrd-clan" fill={c.color}>{c.name.replace(/^Клан /, '').split(' ')[0]}</text>
                  {moved && <Seal name="swords" x={x + 46} y={y - 22 - 5} size={15} />}
                </Hot>
              )
            })}
            {keeper && <text x={W / 2} y={H - 6} textAnchor="middle" className="hrd-x">✕ — семь клочьев сложены: дорога к тайнику открыта</text>}
          </svg>
      }
      onUnpick={() => setSel(null)}
      picked={picked && sel !== null && (
        <div className="hrd-card">
              <b>Клочок «{data.pieces[sel]}»</b> <small>· в {year} г. у: {picked.name}</small>
              {path.length ? <ul className="hrd-path">{path.map((m, k) => <li key={k}><b>{m.y}</b> {clan.get(m.to)!.name} — {m.how}. {m.note}{secret && m.secret && <small className="hrd-secret"> {m.secret}</small>}</li>)}</ul> : <p>С {data.yearFrom} г. не менял хозяина.</p>}
          <div className="vl2-try"><button type="button" className="vl2-btn" onClick={() => onOpen(picked.houseId)}>Открыть клан</button><button type="button" className="vl2-btn" onClick={() => onOpen(picked.head)}>{picked.headName}</button></div>
        </div>
      )}
      year={{ min: data.yearFrom, max: data.yearTo, value: year, onChange: setYear }}
      trouble={{
        tone: !keeper && lead.n === data.need - 1 ? 'warn' : undefined,
        text: `Ни у кого нет ${data.need} клочьев — общего вождя нет. В тайнике меньше, чем в книге, — Хранитель идёт по доске, а клочья его клана тянут жребием.`,
        children: (
          <>
            {!PLAYER && <label><input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} /> Тайное (мастеру): подпиленные клинки и пустые сундуки</label>}
            {openings.map((o) => <p key={o.title} className="hrd-open"><Emblem name="anchor" /> <b>{o.title}.</b> {o.note}{secret && o.secret && <small className="hrd-secret"> {o.secret}</small>}</p>)}
            {moves.length > 0 && (
              <ul className="hrd-moves">
                {moves.map((m, i) => (
                  <li key={i} style={{ borderLeftColor: clan.get(m.to)!.color }}>
                    <b><Emblem name="swords" /> «{data.pieces[m.piece]}» → {clan.get(m.to)!.name}</b> <small>({m.how})</small>
                    <span>{m.note}</span>
                    {secret && m.secret && <small className="hrd-secret">{m.secret}</small>}
                  </li>
                ))}
              </ul>
            )}
          </>
        )
      }}
      sections={[
        { title: 'Счёт клочьев', body: (
      <ul className="hrd-tally">
        {tally.map(({ c, n }) => (
          <li key={c.key}>
            <span>{c.name}</span>
            <span className="hrd-pips">{Array.from({ length: data.need }, (_, i) => <i key={i} style={i < n ? { background: c.color, borderColor: c.color } : undefined} />)}</span>
            <b>{n}</b>
          </li>
        ))}
      </ul>
        ) },
        { title: 'Семь кланов', body: (
          <Faces onOpen={onOpen} list={data.clans.map((c) => ({ id: c.head, name: c.headName, sub: `${c.name} · ${c.seat}`, note: `клочьев: ${cur.own.filter((o) => o === c.key).length}`, color: c.color, on: cur.keeper === c.key }))} />
        ) },
        { title: 'Хранители', body: (
          <Faces onOpen={onOpen} list={data.keepers.map((k) => ({ id: k.id, name: k.name, sub: `${k.from}–${k.to}`, note: k.note, color: clan.get(k.clan)?.color, on: cur.keeperId === k.id }))} />
        ) }
      ]}
    />
  )
}
