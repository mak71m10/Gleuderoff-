import { Emblem, Seal } from './Herald'
import { useState } from 'react'
import type { Entry } from '../types'
import { Faces } from './Faces'
import { PowerScreen, Hot } from './PowerScreen'
import { Pic } from './PowerFrame'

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
  const holder = well ? clan.get(cur.hold[well.key])! : null
  const group = !well && clanSel ? clan.get(clanSel)! : null
  return (
    <PowerScreen kind="oases" cls="oas" onOpen={onOpen} rules={data.rules}
      why="Правителя нет: колодец держит тот, кто сейчас стоит у него с оружием."
      status={dry.size >= 5 ? 'Сухой год' : dry.size > 0 ? `Высохло колодцев: ${dry.size}` : 'Обычаи воды держатся'} tone={dry.size >= 5 ? 'bad' : dry.size > 0 ? 'warn' : 'mute'}
      stats={[
        { v: `${wet} из ${data.wells.length}`, l: `колодцев с водой, ${year} г.`, tone: dry.size >= 5 ? 'bad' : dry.size ? 'warn' : 'ok' },
        { v: fights.length, l: 'записанных стычек за год' }
      ]}
      min={0}
      tap="Нажмите на колодец или на клан под картой"
      picture={
        <>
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
              <Hot key={w.key} className={`oas-well ${sel === w.key ? 'on' : ''} ${isDry ? 'dry' : ''} ${faded ? 'faded' : ''}`} tip={`${w.name}: ${isDry ? 'сухой' : owner.name}`} onClick={() => setSel(sel === w.key ? null : w.key)}>
                  <circle cx={x} cy={y} r="30" fill={owner.color} className="oas-land" />
                  <circle cx={x} cy={y} r="11" fill={isDry ? '#3a2c18' : '#3aa0d8'} stroke={owner.color} />
                  {isDry && <path d={`M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12`} className="oas-cross" />}
                  {fight && <Seal name="swords" x={x + 16} y={y - 8 - 5} size={15} />}
              </Hot>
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
        </>
      }
      onUnpick={() => { setSel(null); setClanSel(null) }}
      picked={well && holder ? (
        <div className="oas-card">
          <b>Колодец: {well.name}</b> <small>· {dry.has(well.key) ? 'сухой' : 'с водой'} · в {year} г. у него стоят: {clan.get(cur.hold[well.key])!.name}</small>
          <p>{well.note}</p>
          {wellFights.length > 0 && <ul>{wellFights.slice(0, 4).map((f, i) => <li key={i}><b>{f.y}</b> {f.note}</li>)}</ul>}
          <div className="vl2-try">
            <button type="button" className="vl2-btn" onClick={() => onOpen(holder.orgId)}>Кто стоит у воды</button>
            <button type="button" className="vl2-btn" onClick={() => onOpen(holder.head)}>{holder.headName}</button>
          </div>
        </div>
      ) : group ? (
        <div className="oas-card">
          <b>{group.name}</b> <small>· {group.kind} · зимуют: {group.home}</small>
          <p>{group.text}</p>
          <div className="vl2-try"><button type="button" className="vl2-btn" onClick={() => onOpen(group.orgId)}>Открыть</button><button type="button" className="vl2-btn" onClick={() => onOpen(group.head)}>{group.headName}</button></div>
        </div>
      ) : null}
      year={{ min: data.yearFrom, max: data.yearTo, value: year, onChange: setYear }}
      trouble={{
        tone: dry.size >= 5 ? 'bad' : dry.size > 0 ? 'warn' : undefined,
        text: 'Колодцев с водой не хватает — Сухой год: обычаи гостя отменяются, и кланы идут друг на друга.',
        children: (
          <>
            {fights.length ? (
              <ul className="oas-fights">
                {fights.map((f, i) => (
                  <li key={i} style={{ borderLeftColor: clan.get(f.who)!.color }}>
                    <b><Emblem name="swords" /> {wellName(f.well)}: {clan.get(f.who)!.name} против {clan.get(f.from)!.name} — {f.won ? 'колодец взят' : 'отбились'}</b>
                    <span>{f.note}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="oas-note">В этот год крови из-за воды не записал никто — это не значит, что её не было.</p>}
          </>
        )
      }}
      sections={[
        { title: 'Кто тут живёт', body: (
          <Faces onOpen={onOpen} list={data.clans.map((c) => ({ id: c.head, name: c.headName, sub: `${c.name} · ${c.kind}`, note: `колодцев с водой в ${year} г.: ${count(c.key)}`, color: c.color }))} />
        ) },
        { title: 'Обычаи вместо законов', body: (
          <ul className="oas-customs">
            {data.rules.map((r) => <li key={r}>{r.split(/\*\*(.+?)\*\*/g).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))}</li>)}
          </ul>
        ) }
      ]}
    />
  )
}
