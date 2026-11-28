import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import type { Entry } from '../types'
import { PowerScreen, Hot } from './PowerScreen'

type Data = NonNullable<Entry['base']['disc']>
const CX = 210, CY = 190, R = 148

/** точка на границе j (из N) на расстоянии r — с зазубриной, общей для обоих соседних осколков */
function edge(j: number, n: number, r: number, jag: number): [number, number] {
  const a = (j / n) * Math.PI * 2 - Math.PI / 2
  const off = r === R ? 0 : jag
  return [CX + Math.cos(a) * r - Math.sin(a) * off, CY + Math.sin(a) * r + Math.cos(a) * off]
}
const STEPS = [18, 44, 66, 92, 118, R]
const jagOf = (j: number, s: number): number => (((j * 37 + s * 53) % 17) - 8) * (s === 0 ? 0.3 : 1.1)

function piece(k: number, n: number): string {
  const side = (j: number): [number, number][] => STEPS.map((r, s) => edge(j % n, n, r, jagOf(j % n, s)))
  const out = side(k)
  const back = side(k + 1).reverse()
  const [bx, by] = back[0]
  const p = (q: [number, number]): string => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`
  return `M${p(out[0])} ${out.slice(1).map((q) => `L${p(q)}`).join(' ')} A${R} ${R} 0 0 1 ${bx.toFixed(1)} ${by.toFixed(1)} ${back.slice(1).map((q) => `L${p(q)}`).join(' ')} Z`
}

/**
 * «Сиенеронский диск» Вуфины: семь осколков бронзы. Принесённые лежат на месте, отсутствующие выдвинуты —
 * и там указ канцлера не ходит. Ползунок по годам, нажатие на осколок — его держатель.
 */
export function DiscView({ data, onOpen }: { data: Data; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  const [i, setI] = useState(data.years.length - 1)
  const [sel, setSel] = useState<string | null>(null)
  const y = data.years[i]
  const n = data.shards.length
  const have = y.present.length
  const state = have >= data.need ? (have === n ? 'whole' : 'rules') : have >= data.partial ? 'hole' : 'broken'
  const tone = state === 'whole' || state === 'rules' ? 'ok' : state === 'hole' ? 'warn' : 'bad'
  const label = state === 'whole' ? '◉ диск цел' : state === 'rules' ? '◉ правит всей страной' : state === 'hole' ? '◔ дыра в диске' : '✕ расколотый диск'
  const color = (k: string): string => data.sides.find((s) => s.key === k)?.color ?? '#888'
  const s = data.shards.find((x) => x.key === sel)
  const rules = state === 'whole' || state === 'rules'
  return (
    <PowerScreen kind="disc" cls="vdk" onOpen={onOpen} rules={data.rules}
      ruler={i === data.years.length - 1 ? { id: 'lore-vuf-federico', name: 'Федерико ди Орсолино', role: 'Канцлер' } : null}
      why={rules ? `Канцлер правит всей страной, пока на Сложении лежит не меньше ${data.need} осколков из ${n}.` : state === 'hole' ? 'Дыра в диске: указы канцлера действуют только на землях принесённых осколков.' : 'Диск расколот: съезд отливает новый, и любая земля вправе уйти.'}
      status={state === 'whole' ? 'Диск цел' : rules ? 'Правит всей страной' : state === 'hole' ? 'Дыра в диске' : 'Расколотый диск'} tone={tone}
      stats={[
        { v: `${have} из ${n}`, l: `осколков на столе, ${y.year} г.${y.expected ? ' (ожидается)' : ''}`, tone },
        { v: data.need, l: 'нужно, чтобы править всей страной' }
      ]}
      min={340}
      tap="Нажмите на осколок — кто его держит"
      picture={
        <svg viewBox="0 0 420 384" className="vdk-svg">
          <circle cx={CX} cy={CY} r={R + 12} className="vdk-table" />
          {data.shards.map((sh, k) => {
            const on = y.present.includes(sh.key)
            const mid = ((k + 0.5) / n) * Math.PI * 2 - Math.PI / 2
            const d = on ? 0 : 26
            const tx = CX + Math.cos(mid) * 96, ty = CY + Math.sin(mid) * 96
            return (
              <Hot key={sh.key} className={`vdk-p ${on ? 'on' : 'off'} ${sel === sh.key ? 'sel' : ''}`} tip={`${sh.land}: ${on ? 'осколок на столе' : 'осколка нет'}`} onClick={() => setSel(sel === sh.key ? null : sh.key)}>
                <g transform={`translate(${(Math.cos(mid) * d).toFixed(1)} ${(Math.sin(mid) * d).toFixed(1)})`}>
                  <path d={piece(k, n)} style={{ stroke: color(sh.side) }} />
                  <text x={tx} y={ty} textAnchor="middle" className="vdk-land">{sh.land}</text>
                  {!on && <text x={tx} y={ty + 15} textAnchor="middle" className="vdk-gone">нет на столе</text>}
                </g>
              </Hot>
            )
          })}
          <circle cx={CX} cy={CY} r="26" className="vdk-core" />
          <text x={CX} y={CY + 7} textAnchor="middle" className="vdk-count">{have}/{n}</text>
        </svg>
      }
      onUnpick={() => setSel(null)}
      picked={s && (
        <div>
            {s.holder && img.get(s.holder) && <img className="vdk-face" src={assetUrl(img.get(s.holder)!)} alt="" />}
            <b>Осколок: {s.land}</b>
            <p>{s.who}</p>
            <p><small>{y.present.includes(s.key) ? 'Принесён — указ здесь ходит.' : 'Не принесён — земля живёт сама.'}</small></p>
          {s.holder && <p><button type="button" className="vl2-btn" onClick={() => onOpen(s.holder)}>Открыть карточку</button></p>}
        </div>
      )}
      year={{ min: 0, max: data.years.length - 1, value: i, onChange: (v) => { setI(v); setSel(null) }, now: y.year, from: data.years[0].year, to: data.years[data.years.length - 1].year }}
      trouble={{
        tone: state === 'hole' ? 'warn' : state === 'broken' ? 'bad' : undefined,
        text: `Меньше ${data.need} осколков — дыра, и указ ходит не везде. Меньше ${data.partial} — диск расколот.`,
        children: <p><b>{y.year} г.</b> {y.note}</p>
      }}
      sections={[
        { title: 'Где ходит указ', body: (
        <div className="vdk-lands">
          {data.shards.map((sh) => (
            <button key={sh.key} type="button" className={y.present.includes(sh.key) ? 'on' : ''} onClick={() => setSel(sh.key)}>
              <i style={{ background: color(sh.side) }} />{sh.land}<small>{y.present.includes(sh.key) ? 'указ' : 'сама'}</small>
            </button>
          ))}
        </div>
        ) },
        { title: 'Стороны', body: (
          <div className="vl-legend">{data.sides.map((x) => <span key={x.key} title={x.who}><i style={{ background: x.color }} />{x.name}</span>)}<span>⟵ выдвинутый осколок — не принесён</span></div>
        ) }
      ]}
    />
  )
}
