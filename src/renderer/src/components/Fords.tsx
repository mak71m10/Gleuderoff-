import { Emblem } from './Herald'
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import type { Entry } from '../types'
import { PowerScreen } from './PowerScreen'
import { Pic } from './PowerFrame'

type FordData = NonNullable<Entry['base']['ford']>

const KIND: Record<string, string> = { found: 'Договор', law: 'закон', exile: 'откол', crisis: 'разрыв', peace: 'мир', aid: 'торг', reform: 'реформа', war: 'война' }
const RES: Record<string, [string, string]> = { passed: ['принято', '#6aaa7a'], failed: ['отклонено', '#d0604a'], pending: ['голосуют', '#c9a24a'] }

/**
 * «Кольцо Заложников» Кулагона: семь Домов по кругу, каждый отдал наследника следующему. Ползунок лет: звенья рвутся,
 * черепки Дня Черепков растут против отметки Трети. Вкладки: «Кольцо», «Совет» (голосования Семи), «Наследники».
 */
export function FordsView({ data, onOpen }: { data: FordData; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  const names = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.name])), [world.entries])
  const [tab, setTab] = useState<'ring' | 'votes'>('ring')
  const [year, setYear] = useState(1010)
  const [di, setDi] = useState(data.decisions.length - 1)
  const s = data.series
  const Y0 = s[0].year, Y1 = s[s.length - 1].year
  const at = (y: number) => {
    if (y <= s[0].year) return s[0]
    for (let i = 1; i < s.length; i++) if (y <= s[i].year) {
      const a = s[i - 1], b = s[i], k = (y - a.year) / (b.year - a.year)
      const n = k < 0.5 ? a : b
      return { ...n, cast: Math.round(a.cast + k * (b.cast - a.cast)), share: Math.round(a.share + k * (b.share - a.share)) }
    }
    return s[s.length - 1]
  }
  const cur = at(year)
  const hot = cur.share >= data.threshold
  const dec = data.decisions[Math.min(di, data.decisions.length - 1)]
  const house = new Map(data.houses.map((h) => [h.key, h]))
  const wards = data.wards.filter((w) => w.since <= year)
  const W = 420, H = 330, cx = 210, cy = 165, R = 118
  const pos = (i: number, r = R) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / data.houses.length; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const }
  const idx = new Map(data.houses.map((h, i) => [h.key, i]))
  const broken = new Set(cur.broken)
  const alive = wards.filter((w) => !broken.has(w.house)).length
  const sx = (y: number) => 30 + ((y - Y0) / (Y1 - Y0)) * 340
  const sy = (v: number) => 118 - Math.min(v, 45) * 2.4
  const votes = tab === 'votes'
  return (
    <PowerScreen kind="ford" cls="ford" onOpen={onOpen} rules={data.rules}
      ruler={year === 1010 ? { id: 'lore-kl-jasper', name: 'Яспер Хеемстра', role: 'Держатель Кулага' } : null}
      why="Правит Совет Семи Бродов, где Держатель — лишь один из семи; Дома связаны кольцом: наследник каждого растёт у соседа."
      status={votes ? RES[dec.result]?.[0] : hot ? <><Emblem name="warning" /> Откол: {cur.top}</> : 'Кольцо держится'} tone={votes ? 'mute' : hot ? 'bad' : broken.size ? 'warn' : 'ok'}
      stats={votes ? [
        { v: `${dec.yes} из 7`, l: `голосов «за», ${Math.floor(dec.year)} г.`, tone: dec.yes >= dec.need ? 'ok' : 'bad' },
        { v: dec.need, l: 'нужно для решения' }
      ] : [
        { v: `${alive} из ${wards.length}`, l: `звеньев кольца целы, ${year} г.`, tone: broken.size ? 'warn' : 'ok' },
        { v: `${cur.share}%`, l: `черепков за одно имя (откол — ${data.threshold}%)`, tone: hot ? 'bad' : undefined }
      ]}
      min={0}
      picture={
        <>
          <div className="ford-tabs">
            <button className={`vl2-btn${!votes ? ' on' : ''}`} onClick={() => setTab('ring')}>Кольцо по годам</button>
            <button className={`vl2-btn${votes ? ' on' : ''}`} onClick={() => setTab('votes')}>Решения Совета</button>
          </div>
          {!votes && (
            <>
              <Pic min={400}>
                <svg viewBox={`0 0 ${W} ${H}`} className="ford-svg">
                  <defs><marker id="ford-arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L8 4 L0 8z" fill="#d8b84a" /></marker></defs>
                  <rect x="0" y="0" width={W} height={H} rx="8" className="ford-bg" />
                  <circle cx={cx} cy={cy} r={R} className="ford-river" />
                  {wards.map((w) => {
                    const a = idx.get(w.house), b = idx.get(w.host)
                    if (a === undefined || b === undefined) return null
                    const [x1, y1] = pos(a, R - 22), [x2, y2] = pos(b, R - 22)
                    const br = broken.has(w.house)
                    return <line key={w.id} x1={x1} y1={y1} x2={x2} y2={y2} className={br ? 'ford-link broken' : 'ford-link'} markerEnd={br ? undefined : 'url(#ford-arr)'} />
                  })}
                  {data.houses.map((h, i) => {
                    const [x, y] = pos(i)
                    const top = cur.top.includes(h.name)
                    return (
                      <g key={h.key}>
                        <circle cx={x} cy={y} r="19" fill="#14120a" stroke={h.color} strokeWidth={top ? 4 : 2.4} />
                        <text x={x} y={y + 4} textAnchor="middle" className="ford-name" fill={h.color}>{h.name.slice(0, 4)}</text>
                        <text x={x} y={y + 34} textAnchor="middle" className="ford-axis">{h.ford}</text>
                      </g>
                    )
                  })}
                  <g transform={`translate(${cx - 34} ${cy - 22})`}>
                    <path d="M2 40 Q 34 6 66 40 L58 40 Q 34 18 10 40z" fill="#6a6a58" stroke="#2a2a1a" strokeWidth="1.5" />
                    <ellipse cx="34" cy="26" rx="17" ry="7" fill="none" stroke="#d8b84a" strokeWidth="2" />
                  </g>
                </svg>
              </Pic>
              <div className="ford-legend vl-legend">{data.houses.map((h) => <span key={h.key} title={h.who}><i style={{ background: h.color }} />{h.name}</span>)}</div>
            </>
          )}
          {votes && (
            <>
              <div className="ford-decs">
                {data.decisions.map((d, i) => <button key={i} className={`vl2-btn${i === di ? ' on' : ''}`} onClick={() => setDi(i)}>{Math.floor(d.year)} {d.title}</button>)}
              </div>
              <svg viewBox="0 0 400 70" className="ford-dots">
                {Array.from({ length: 7 }, (_, i) => {
                  const v = i < dec.yes ? 'yes' : i < dec.yes + dec.no ? 'no' : 'abstain'
                  return <circle key={i} cx={50 + i * 50} cy="22" r="14" fill={v === 'yes' ? '#6aaa7a' : v === 'no' ? '#d0604a' : '#8a8a7a'} stroke={i === dec.need - 1 ? '#fff' : '#0a0a06'} strokeWidth={i === dec.need - 1 ? 2 : 1} />
                })}
                <text x="200" y="62" textAnchor="middle" className="ford-axis">за {dec.yes} · против {dec.no} · воздержались {dec.abstain} · нужно {dec.need} из 7</text>
              </svg>
            </>
          )}
        </>
      }
      year={votes ? undefined : { min: Y0, max: Y1, value: year, onChange: setYear }}
      trouble={{
        tone: hot && !votes ? 'bad' : broken.size && !votes ? 'warn' : undefined,
        text: 'Треть черепков за одно имя — человека «откалывают» на десять лет. Наследник бежал или умер — звено лопнуло, и Дом-отец вправе не платить пошлин.',
        children: votes ? <p><b>{dec.title}.</b> {KIND[dec.kind] ?? dec.kind}. {dec.note}</p> : <p><b>{year} г.</b> {cur.note}</p>
      }}
      sections={[
        { title: 'Черепки по годам', body: (
          <Pic min={400}>
            <svg viewBox="0 0 400 140" className="ford-chart">
              <rect x="0" y="0" width="400" height="140" rx="6" className="ford-bg" />
              <line x1="30" x2="370" y1={sy(data.threshold)} y2={sy(data.threshold)} className="ford-thr" />
              <text x="372" y={sy(data.threshold) + 3} className="ford-axis">⅓</text>
              <polyline points={s.map((p) => `${sx(p.year)},${sy(p.share)}`).join(' ')} className="ford-line" />
              {s.map((p) => <circle key={p.year} cx={sx(p.year)} cy={sy(p.share)} r="3" fill={p.share >= data.threshold ? '#d0604a' : '#d8b84a'} />)}
              <line x1={sx(year)} x2={sx(year)} y1="8" y2="122" className="ford-cur" />
              <text x="30" y="134" className="ford-axis">доля первого имени на черепках, %</text>
            </svg>
          </Pic>
        ) },
        { title: 'Наследники в кольце', body: (
          <div className="ford-cards">
            {data.wards.map((w) => {
              const h = house.get(w.house), g = house.get(w.host)
              const src = img.get(w.id)
              const br = broken.has(w.house) && w.since <= year
              return (
                <button key={w.id} className={`ford-card${br ? ' broken' : ''}`} style={{ ['--bc' as string]: h?.color ?? '#aaa' }} onClick={() => onOpen(w.id)}>
                  <span className="ford-face">{src ? <img src={assetUrl(src)} alt="" /> : (names.get(w.id) ?? '?')[0]}</span>
                  <b>{(names.get(w.id) ?? '').replace(/ «.*»/, '')}</b>
                  <small>Дом {h?.name} → у Дома {g?.name}</small>
                  <small>{br ? 'звено порвано' : `с ${w.since} г.`}</small>
                </button>
              )
            })}
          </div>
        ) }
      ]}
    />
  )
}
