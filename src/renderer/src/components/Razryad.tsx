import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import { EMBLEMS } from './Heraldry'
import type { Entry } from '../types'
import { PowerScreen, Hot } from './PowerScreen'

type Data = NonNullable<Entry['base']['razryad']>

const MODE: Record<string, [string, string, string]> = {
  even: ['Ровный стол', '#6aaa7a', 'споров нет: совет собирается, поход выходит всеми Домами'],
  crooked: ['Кривой стол', '#e8b84a', 'один спор: поход выходит без спорящего Дома'],
  broken: ['Сорванный стол', '#d0604a', 'поход не выходит, совет не собирается, пока суд не рассудит'],
}
const RES: Record<string, [string, string]> = { won: ['истец прав', '#6aaa7a'], lost: ['истец выдан головою', '#d0604a'], open: ['не решён', '#e8b84a'] }
const fy = (v: number | null): string => (v == null ? 'ныне' : String(Math.floor(v)))
const STEP = ['', 'наместник', 'воевода', 'тысяцкий', 'сотник', 'судья', 'без службы']

/**
 * «Разрядная книга» Харнмарка: княжий стол на шесть мест сверху. Ползунок лет 989–1010: Дома пересаживаются по росписи,
 * у каждого места — ступень Дома в книге; Дом, посаженный ниже того, кто ниже его по книге, «обижен»; открытые споры —
 * красные нити между местами, спорщик встаёт из-за стола. Справа — лестница ступеней книги.
 */
export function RazryadView({ data, onOpen }: { data: Data; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  const name = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.name])), [world.entries])
  const [year, setYear] = useState(data.yearTo)
  const [sel, setSel] = useState<string | null>(null)
  const Y0 = data.yearFrom, Y1 = data.yearTo
  const cur = data.years.find((r) => r.y === year) ?? data.years[data.years.length - 1]
  const [modeName, modeCol, modeNote] = MODE[cur.mode]
  const house = new Map(data.houses.map((h) => [h.key, h]))
  const guard = [...data.guardians].reverse().find((g) => g.from <= year + 0.5) ?? data.guardians[0]
  const gImg = guard ? img.get(guard.id) : ''
  const open = data.disputes.filter((d) => d.from < year + 1 && (d.to === null || d.to > year))
  const fresh = data.disputes.filter((d) => Math.floor(d.from) === year || (d.to !== null && Math.floor(d.to) === year && d.to !== d.from))
  const out = new Set(open.map((d) => d.plaintiff))
  // обида: Дом посажен ниже того, чья ступень хуже (больше)
  const hurt = new Set<string>()
  cur.order.forEach((k, j) => { for (let i = 0; i < j; i++) if (cur.steps[cur.order[i]] > cur.steps[k]) hurt.add(k) })
  const W = 380, H = 380, cx = 190
  const seatXY = (pos: number): [number, number] => [cx + (pos % 2 === 0 ? 88 : -88), 118 + Math.floor(pos / 2) * 82]
  const pos = new Map(cur.order.map((k, i) => [k, i]))
  const shown = sel ? house.get(sel) : null
  const shownSitter = sel ? cur.sitters[sel] : null
  const shownPos = sel ? (pos.get(sel) ?? -1) : -1
  const ladder = [1, 2, 3, 4, 5, 6].map((s) => ({ s, hs: data.houses.filter((h) => cur.steps[h.key] === s) }))
  const art7On = year >= 1009

  return (
    <PowerScreen kind="razryad" cls="hm rzr" onOpen={onOpen} rules={data.rules}
      ruler={{ id: guard.id, name: guard.name, role: 'Князь' }}
      why={`Он во главе стола, а шесть мест по бокам раздаёт Разрядная книга по чести Домов. ${modeName}: ${modeNote}.`}
      status={modeName} tone={cur.mode === 'even' ? 'ok' : cur.mode === 'crooked' ? 'warn' : 'bad'}
      stats={[
        { v: cur.disputes, l: 'споров о местах', tone: cur.disputes > 1 ? 'bad' : cur.disputes ? 'warn' : 'ok' },
        { v: cur.marched.toLocaleString('ru'), l: `мечей в походе из ${data.levyTotal.toLocaleString('ru')}` }
      ]}
      min={360}
      tap="Нити соединяют спорящие Дома. Нажмите на место, чтобы узнать, кто его занимает и по какому праву."
      picture={
        <svg viewBox={`0 0 ${W} ${H}`} className="hm-wheel rzr-table">
          <defs>
            <clipPath id="rzr-prince"><circle cx={cx} cy={40} r="24" /></clipPath>
            {cur.order.map((k, i) => { const [x, y] = seatXY(i); return <clipPath key={k} id={`rzr-f-${k}`}><circle cx={x} cy={y} r="22" /></clipPath> })}
          </defs>
          <rect x="4" y="4" width={W - 8} height={H - 8} rx="10" className="rzr-bg" />
          {/* стол */}
          <rect x={cx - 46} y={78} width="92" height={H - 112} rx="6" className="rzr-board" />
          <rect x={cx - 40} y={84} width="80" height={H - 124} rx="4" className="rzr-cloth" />
          {/* князь во главе */}
          <circle cx={cx} cy={40} r="28" className="rzr-throne" />
          {gImg ? <image href={assetUrl(gImg)} x={cx - 24} y={16} width="48" height="48" clipPath="url(#rzr-prince)" preserveAspectRatio="xMidYMid slice" onClick={() => guard && onOpen(guard.id)} style={{ cursor: 'pointer' }} /> : <circle cx={cx} cy={40} r="24" fill="#2a1c1c" />}
          <text x={cx} y={80} textAnchor="middle" className="rzr-prince">{year >= 1003.3 ? 'князь Эрих II' : year >= 991.6 ? 'князь Фридрих' : 'князь Эрих I'}</text>
          {/* нити споров */}
          {open.filter((d) => d.seat > 0).map((d, i) => {
            const a = pos.get(d.plaintiff), b = pos.get(d.defendant)
            if (a == null || b == null) return null
            const [x1, y1] = seatXY(a), [x2, y2] = seatXY(b)
            const bend = x1 === x2 ? (x1 > cx ? 60 : -60) : 0
            return <path key={i} d={`M${x1} ${y1} Q ${(x1 + x2) / 2 + bend} ${(y1 + y2) / 2} ${x2} ${y2}`} className="rzr-thread" />
          })}
          {cur.order.map((k, i) => {
            const h = house.get(k)!
            const [x, y] = seatXY(i)
            const sid = cur.sitters[k]
            const src = sid ? img.get(sid) : ''
            const away = out.has(k)
            const sore = hurt.has(k)
            const isSel = sel === k
            const right = i % 2 === 0
              return (
                <Hot key={k} className={`rzr-seat ${away ? 'away' : ''}`} tip={`${h.name}: место ${i + 1}, ступень ${cur.steps[k]}`} onClick={() => setSel(sel === k ? null : k)}>
                <line x1={x} y1={y} x2={right ? cx + 40 : cx - 40} y2={y} className="rzr-arm" />
                <circle cx={x} cy={y} r="27" fill={h.bg} stroke={isSel ? '#fff' : sore ? '#e8a040' : h.color} strokeWidth={isSel ? 3 : sore ? 3 : 1.8} strokeDasharray={away ? '4 4' : undefined} />
                {src ? <image href={assetUrl(src)} x={x - 22} y={y - 22} width="44" height="44" clipPath={`url(#rzr-f-${k})`} preserveAspectRatio="xMidYMid slice" opacity={away ? 0.35 : 1} /> : <circle cx={x} cy={y} r="22" fill="#1c1414" />}
                <g transform={`translate(${x + (right ? 18 : -36)} ${y - 34}) scale(.18)`}>{EMBLEMS[h.emblem]?.draw(h.color, h.bg)}</g>
                <text x={x} y={y + 40} textAnchor="middle" className="rzr-name">{i + 1}. {h.name.replace(/^Дом (фон )?/, '')}</text>
                <text x={x} y={y + 51} textAnchor="middle" className="rzr-step">ступень {cur.steps[k]}{away ? ' · бьёт челом' : sore ? ' · обида' : ''}</text>
                </Hot>
            )
          })}
          <text x={cx} y={H - 14} textAnchor="middle" className="rzr-foot">правая рука — справа · места 1–6 сверху вниз</text>
        </svg>
      }
      onUnpick={() => setSel(null)}
      picked={shown && (
        <div className="hm-card-text">
              <small>{shown.name} · {shown.seat}</small>
              <b>{shownSitter ? name.get(shownSitter) : shown.name}</b>
              <span className="hm-years">место {shownPos + 1} из {data.seats} · ступень {cur.steps[shown.key]} ({STEP[cur.steps[shown.key]]}) · ополчение {shown.levy.toLocaleString('ru')}</span>
              <p>{out.has(shown.key) ? 'Дом в споре о месте: за стол не садится, полк не выводит.' : hurt.has(shown.key) ? 'Посажен ниже Дома, который стоит в книге ниже: вправе бить челом.' : 'Сидит по книге.'} {shown.arms}.</p>
          <div className="hm-btns vl-btns">
            {shownSitter && <button className="vl2-btn" onClick={() => onOpen(shownSitter)}>Кто сидит</button>}
            <button className="vl2-btn" onClick={() => onOpen(shown.houseId)}>Дом</button>
            {shown.head && shown.head.id !== shownSitter && <button className="vl2-btn" onClick={() => onOpen(shown.head!.id)}>Глава: {shown.head.name.split(' ')[0]}</button>}
          </div>
        </div>
      )}
      year={{ min: Y0, max: Y1, value: year, onChange: (v) => { setYear(v); setSel(null) } }}
      trouble={{
        tone: cur.mode === 'even' ? undefined : cur.mode === 'crooked' ? 'warn' : 'bad',
        text: 'Один спор о малом месте — поход выходит без спорящего Дома. Два спора и больше или спор о первом-втором месте — стол сорван: поход не выходит, совет не собирается.',
        children: <p><b>{year} г.:</b> {cur.why}</p>
      }}
      sections={[
        { title: 'Ступени Домов', body: (
          <>
          <div className="rzr-ladder">
            {ladder.map(({ s, hs }) => (
              <div key={s} className="rzr-rung">
                <span className="rzr-rung-n">{s}</span>
                <span className="rzr-rung-t">{STEP[s]}</span>
                <span className="rzr-rung-h">{hs.map((h) => <button key={h.key} style={{ background: h.bg, color: h.color, borderColor: h.color }} onClick={() => setSel(h.key)}>{h.name.replace(/^Дом (фон )?/, '')}</button>)}</span>
              </div>
            ))}
          </div>
      <div className="hm-legend vl-legend">
        <span><i style={{ background: '#e8a040' }} />обида: посажен ниже того, кто ниже по книге</span>
        <span><i className="rzr-key-away" />бьёт челом — не служит</span>
        <span><i style={{ background: '#d0604a' }} />нить спора</span>
      </div>
          </>
        ) },
        { title: 'Споры о местах', body: (
          <>
          {fresh.map((d, i) => (
            <p key={i} className="hm-night" style={{ borderColor: RES[d.result][1] }}><b>{house.get(d.plaintiff)?.name} против {house.get(d.defendant)?.name}{d.seat ? ` (место ${d.seat})` : ' (стольники)'}.</b> {d.note}</p>
          ))}
          <div className="hm-pledges">
            {data.disputes.map((d, i) => {
              const on = open.includes(d)
              return (
                <div key={i} className={`hm-pledge ${on ? 'on' : ''}`} onClick={() => { setYear(Math.min(Y1, Math.max(Y0, Math.floor(d.from)))); setSel(d.plaintiff) }}>
                  <span className="hm-pledge-y">{Math.floor(d.from)}</span>
                  <span className="hm-pledge-t"><b>{house.get(d.plaintiff)?.name}</b> против <b>{house.get(d.defendant)?.name}</b></span>
                  <span className="hm-pledge-w">{d.seat ? `место ${d.seat}${d.seat <= 2 ? ', большое' : ''}` : 'стольники'} · {fy(d.from)}–{fy(d.to)}</span>
                  <span className="hm-pledge-s" style={{ color: RES[d.result][1], borderColor: RES[d.result][1] }}>{RES[d.result][0]}</span>
                  <small>{d.note}</small>
                </div>
              )
            })}
          </div>
          </>
        ) },
        { title: 'Походы по годам', body: (
          <>
            <p className="hint">Сколько мечей вышло в поход. Нажмите на столбик — стол покажет этот год.</p>
            <div className="hm-chart" role="list">
              {data.years.map((r) => (
                <button key={r.y} role="listitem" className={`hm-bar ${r.mode === 'even' ? 'full' : r.mode === 'crooked' ? 'lean' : 'fall'} ${r.y === year ? 'on' : ''}`} style={{ height: 6 + (r.marched / data.levyTotal) * 48 }} onClick={() => { setYear(r.y); setSel(null) }} title={`${r.y}: ${MODE[r.mode][0]}, вышло ${r.marched}`} />
              ))}
            </div>
          </>
        ) },
        { title: 'Князья', body: (
          <>
          <div className="hm-pledges">
            {data.guardians.map((g) => (
              <div key={g.id} className={`hm-pledge ${g === guard ? 'on' : ''}`} onClick={() => onOpen(g.id)}>
                <span className="hm-pledge-y">{Math.floor(g.from)}</span>
                <span className="hm-pledge-t"><b>{g.name}</b></span>
                <span className="hm-pledge-w">{fy(g.from)}–{fy(g.to)}</span>
                <span className="hm-pledge-s" style={{ color: '#c9a24a', borderColor: '#c9a24a' }}>открыть</span>
                <small>{g.note}</small>
              </div>
            ))}
          </div>
    
          <p className={`hm-art ${art7On ? 'on' : ''}`}>
            <b>Статья 7 «Без мест»</b> {art7On ? `ни разу не объявлялась. Регенту она не дана; князю Эриху II шестнадцать исполнится в Ячори ${data.comeOfAge} г., а Империя ждёт три тысячи мечей до Ячори 1011 г.` : 'есть в Хартии, но совершеннолетний князь ни разу не клал руку на книгу.'}
          </p>
          </>
        ) }
      ]}
    />
  )
}
