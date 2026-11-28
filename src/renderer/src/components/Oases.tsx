import { useState } from 'react'
import type { Entry } from '../types'
import { PowerHead, YearSlider, PowerRules, Pic } from './PowerFrame'
import { Faces } from './Faces'

type OasesData = NonNullable<Entry['base']['oases']>

const W = 640, PAD = 42

/**
 * «Колодцы без хозяина» Пустоши Наллы: власти здесь нет. Карта колодцев (по настоящим местам поселений) — цвет того, кто
 * стоит у воды в выбранный год; сухие колодцы пусты, стычки отмечены клинками, в середине — руины Великого храма.
 */
export function OasesView({ data, onOpen }: { data: OasesData; onOpen: (id: string) => void }) {
  const [year, setYear] = useState(data.yearTo)
  const [sel, setSel] = useState<string | null>(null)
  const [clanSel, setClanSel] = useState<string | null>(null)
  const cur = data.years.find((y) => y.y === year) ?? data.years[data.years.length - 1]
  const clan = new Map(data.clans.map((c) => [c.key, c]))
  const xs = data.dots.map((d) => d[0]), ys = data.dots.map((d) => d[1])
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const k = (W - PAD * 2) / (x1 - x0)
  const H = Math.round((y1 - y0) * k + PAD * 2)
  const p = (x: number, y: number): [number, number] => [PAD + (x - x0) * k, PAD + (y - y0) * k]
  const fights = data.fights.filter((f) => f.y === year)
  const dry = new Set(cur.dry)
  const wet = data.wells.length - dry.size
  const count = (key: string): number => data.wells.filter((w) => cur.hold[w.key] === key && !dry.has(w.key)).length
  const well = sel ? data.wells.find((w) => w.key === sel) : null
  const wellFights = well ? data.fights.filter((f) => f.well === well.key && f.y <= year).reverse() : []
  const [tx, ty] = p(data.temple[0], data.temple[1])
  const wellName = (key: string): string => data.wells.find((w) => w.key === key)!.name
  return (
    <div className="oas vl">
      <PowerHead kind="oases" onOpen={onOpen}
        kicker={`Пустошь в ${year} г.`}
        headline={`Правителя нет. Воды хватает в ${wet} колодцах из ${data.wells.length}`}
        tone={dry.size >= 5 ? 'bad' : dry.size > 0 ? 'warn' : 'empty'}
        status={dry.size >= 5 ? <>☀ Сухой год: обычаи гостя не действуют</> : dry.size > 0 ? <>❗ высохло колодцев: {dry.size}</> : <>💧 обычаи воды держатся</>} />

      <Pic min={520}>
        <svg viewBox={`0 0 ${W} ${H}`} className="oas-svg">
          <rect width={W} height={H} rx="10" className="oas-sand" />
          {data.dots.map(([x, y], i) => { const [a, b] = p(x, y); return <circle key={i} cx={a} cy={b} r="2.4" className="oas-dot" /> })}
          <g className="oas-temple" onClick={() => setSel(null)}>
            <circle cx={tx} cy={ty} r="30" />
            <path d={`M${tx - 18} ${ty + 12}v-18h5v18zM${tx - 6} ${ty + 12}v-28l6 6v22zM${tx + 7} ${ty + 12}v-12l8 -4v16zM${tx - 22} ${ty + 14}h44v4h-44z`} />
            <text x={tx} y={ty + 32} textAnchor="middle">Великий храм</text>
          </g>
          {data.wells.map((w) => {
            const [x, y] = p(w.x, w.y)
            const owner = clan.get(cur.hold[w.key])!
            const isDry = dry.has(w.key)
            const fight = fights.find((f) => f.well === w.key)
            const faded = clanSel && owner.key !== clanSel
            return (
              <g key={w.key} className={`oas-well ${sel === w.key ? 'on' : ''} ${isDry ? 'dry' : ''} ${faded ? 'faded' : ''}`} onClick={() => setSel(sel === w.key ? null : w.key)}>
                <circle cx={x} cy={y} r="30" fill={owner.color} className="oas-land" />
                <circle cx={x} cy={y} r="11" fill={isDry ? '#3a2c18' : '#3aa0d8'} stroke={owner.color} />
                {isDry && <path d={`M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12`} className="oas-cross" />}
                {fight && <text x={x + 16} y={y - 8} className="oas-fight">⚔</text>}
              </g>
            )
          })}
          {/* названия — поверх всех кругов; если под колодцем тесно, подпись уходит наверх */}
          {data.wells.map((w) => {
            const [x, y] = p(w.x, w.y)
            const crowded = data.wells.some((o) => { const [a, b] = p(o.x, o.y); return o.key !== w.key && b > y && b - y < 48 && Math.abs(a - x) < 66 })
            return <text key={w.key} x={x} y={crowded ? y - 18 : y + 27} textAnchor="middle" className="oas-name">{w.name}</text>
          })}
        </svg>
      </Pic>
      <div className="oas-legend">
        {data.clans.map((c) => (
          <button key={c.key} type="button" className={clanSel === c.key ? 'on' : ''} style={{ borderColor: c.color }} onClick={() => setClanSel(clanSel === c.key ? null : c.key)}>
            <i style={{ background: c.color }} />{c.name} <b>{count(c.key)}</b>
          </button>
        ))}
      </div>
      <YearSlider min={data.yearFrom} max={data.yearTo} value={year} onChange={setYear} />

      {well && (
        <div className="oas-card vl-card" style={{ borderLeftColor: clan.get(cur.hold[well.key])!.color }}>
          <b>Колодец: {well.name}</b> <small>· {dry.has(well.key) ? 'сухой' : 'с водой'} · в {year} г. у него стоят: {clan.get(cur.hold[well.key])!.name}</small>
          <p>{well.note}</p>
          {wellFights.length > 0 && <ul>{wellFights.slice(0, 4).map((f, i) => <li key={i}><b>{f.y}</b> {f.note}</li>)}</ul>}
          <div className="vl-btns">
            <button type="button" onClick={() => onOpen(clan.get(cur.hold[well.key])!.orgId)}>Кто стоит у воды</button>
            <button type="button" onClick={() => onOpen(clan.get(cur.hold[well.key])!.head)}>{clan.get(cur.hold[well.key])!.headName}</button>
          </div>
        </div>
      )}
      {clanSel && !well && (
        <div className="oas-card vl-card" style={{ borderLeftColor: clan.get(clanSel)!.color }}>
          <b>{clan.get(clanSel)!.name}</b> <small>· {clan.get(clanSel)!.kind} · зимуют: {clan.get(clanSel)!.home}</small>
          <p>{clan.get(clanSel)!.text}</p>
          <div className="vl-btns"><button type="button" onClick={() => onOpen(clan.get(clanSel)!.orgId)}>Открыть</button><button type="button" onClick={() => onOpen(clan.get(clanSel)!.head)}>{clan.get(clanSel)!.headName}</button></div>
        </div>
      )}

      <h4>Стычки {year} года</h4>
      {fights.length ? (
        <ul className="oas-fights">
          {fights.map((f, i) => (
            <li key={i} style={{ borderLeftColor: clan.get(f.who)!.color }}>
              <b>⚔ {wellName(f.well)}: {clan.get(f.who)!.name} против {clan.get(f.from)!.name} — {f.won ? 'колодец взят' : 'отбились'}</b>
              <span>{f.note}</span>
            </li>
          ))}
        </ul>
      ) : <p className="oas-note">В этот год крови из-за воды не записал никто — это не значит, что её не было.</p>}

      <h4>Кто тут живёт</h4>
      <Faces onOpen={onOpen} list={data.clans.map((c) => ({ id: c.head, name: c.headName, sub: `${c.name} · ${c.kind}`, note: `колодцев с водой в ${year} г.: ${count(c.key)}`, color: c.color }))} />
      <h4>Обычаи вместо законов</h4>
      <ul className="oas-customs">
        {data.rules.map((r) => <li key={r}>{r.split(/\*\*(.+?)\*\*/g).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))}</li>)}
      </ul>
      <PowerRules />
    </div>
  )
}
