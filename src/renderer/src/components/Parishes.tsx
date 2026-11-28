import { useMemo, useState } from 'react'
import { useStore } from '../store'
import type { Entry } from '../types'
import { PowerHead, YearSlider, PowerRules, Pic } from './PowerFrame'

type Data = NonNullable<Entry['base']['parishes']>
const NAME: Record<string, string> = { w: 'белый', g: 'серый', b: 'чёрный' }
const NEXT: Record<string, string> = { w: 'g', g: 'b', b: 'w' }

/**
 * «Белые и чёрные приходы» Ошомориды: приходы лежат так же, как на карте мира. Нажатие перекрашивает приход —
 * и сразу видно, за кем ключи: пока тёмных четыре и больше, правит командор; белый год — Орден уходит.
 */
export function ParishesView({ data, onOpen }: { data: Data; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const [i, setI] = useState(data.years.length - 1)
  const [mine, setMine] = useState<Record<number, string>>({})
  const y = data.years[i]
  const at = useMemo(() => {
    const ps = data.parishes.map((x) => world.provinces!.find((p) => p.name === x.land))
    const xs = ps.map((p) => p?.x ?? 0), ys = ps.map((p) => p?.y ?? 0)
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    const pos = ps.map((p) => [60 + (((p?.x ?? 0) - x0) / (x1 - x0 || 1)) * 440, 44 + (((p?.y ?? 0) - y0) / (y1 - y0 || 1)) * 226] as [number, number])
    const links: [number, number][] = []
    ps.forEach((p, a) => ps.forEach((q, b) => { if (a < b && p && q && p.neighbors.includes(q.id)) links.push([a, b]) }))
    return { pos, links }
  }, [data.parishes, world.provinces])
  const col = data.parishes.map((_, k) => mine[k] ?? y.colors[k])
  const dark = col.filter((c) => c !== 'w').length
  const white = dark === 0
  const order = dark >= data.need
  const changed = Object.keys(mine).length > 0
  const head = world.entries.find((e) => e.id === (changed ? (order ? 'lore-ch-oshomorid-idalia' : 'lore-ch-oshomorid') : y.head))
  return (
    <div className="prsh vl">
      <PowerHead kind="parishes" onOpen={onOpen}
        ruler={head ? { id: head.id, name: head.base.name, role: head.id === 'lore-ch-oshomorid' ? 'Правит архиепископ' : 'Командор' } : null}
        kicker={`Счёт приходов ${y.year} г.${changed ? ' — перекрашено вами' : y.expected ? ' — предстоит' : ''}`}
        headline={`Тёмных ${dark} из ${col.length}, нужно ${data.need}`}
        tone={white ? 'bad' : order ? 'ok' : 'warn'}
        status={white ? <>⚪ белый год: Орден уходит за {data.days} дней</> : order ? <>⚔ пограничная служба</> : <>✝ ключи у архиепископа</>} />
      <Pic min={500}>
        <svg viewBox="0 0 560 320" className="prsh-svg">
          <rect x="0" y="0" width="560" height="320" rx="10" className="prsh-sea" />
          {at.links.map(([a, b]) => <line key={`${a}-${b}`} x1={at.pos[a][0]} y1={at.pos[a][1]} x2={at.pos[b][0]} y2={at.pos[b][1]} className="prsh-link" />)}
          {data.parishes.map((p, k) => {
            const [x, yy] = at.pos[k]
            const c = col[k]
            return (
              <g key={p.land} className={`prsh-p ${c} ${mine[k] ? 'mine' : ''}`} onClick={() => setMine({ ...mine, [k]: NEXT[c] })}>
                <circle cx={x} cy={yy} r="22" />
                <path d={`M${x} ${yy - 11} V${yy + 11} M${x - 7} ${yy - 4} H${x + 7}`} />
                <text x={x} y={yy + 36} textAnchor="middle">{p.land}</text>
              </g>
            )
          })}
        </svg>
      </Pic>
      <div className="prsh-bar">
        <div className="prsh-count">{col.map((c, k) => [c, k] as const).sort((a, b) => 'bgw'.indexOf(a[0]) - 'bgw'.indexOf(b[0])).map(([c, k]) => <i key={k} className={c} title={`${data.parishes[k].land}: ${NAME[c]}`} />)}<u style={{ left: `${(data.need / col.length) * 100}%` }} /></div>
        {changed && <button type="button" onClick={() => setMine({})}>вернуть как было</button>}
      </div>
      <p className="prsh-hint">Нажимайте на приход: белый → серый → чёрный. Слева от черты — тёмные приходы, держащие командора.</p>
      <YearSlider min={0} max={data.years.length - 1} value={i} onChange={(v) => { setI(v); setMine({}) }} label="Счёт" now={y.year} from={data.years[0].year} to={data.years[data.years.length - 1].year} />
      <p className="prsh-note">{y.note}</p>
      <div className="vl-legend"><span><i style={{ background: '#e8e4d8' }} />белый: суд архиепископа</span><span><i style={{ background: '#8a8a90' }} />серый: оба суда</span><span><i style={{ background: '#2a2428', outline: '1px solid #a0605a' }} />чёрный: суд Ордена, двойная десятина</span></div>
      <PowerRules rules={data.rules} />
    </div>
  )
}
