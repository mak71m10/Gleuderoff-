import { useState } from 'react'
import type { Entry } from '../types'
import { Faces } from './Faces'
import { PowerScreen, Hot } from './PowerScreen'
import { PLAYER } from '../player/full'

type SkyData = NonNullable<Entry['base']['sky']>

/** «случайное», но постоянное место звезды n в созвездии i */
const rnd = (i: number, n: number, salt: number): number => {
  const v = Math.sin((i + 1) * 127.1 + (n + 1) * 311.7 + salt * 74.7) * 43758.5453
  return v - Math.floor(v)
}
const W = 620, H = 380
/** центры пяти созвездий на небосводе */
const SPOT: [number, number][] = [[80, 205], [180, 90], [310, 62], [440, 90], [540, 205]]

/**
 * «Книга Неба» Великой Восточной Башни: пять созвездий-школ, звёзд столько, сколько веса набрали сбывшиеся слова
 * за три прошедших года. Самое яркое — у Первого Зрящего. Ползунок лет 983–1010; в Слепой год небо гаснет.
 */
export function SkyView({ data, onOpen }: { data: SkyData; onOpen: (id: string) => void }) {
  const [year, setYear] = useState(data.yearTo)
  const [secret, setSecret] = useState(false)
  const cur = data.years.find((y) => y.y === year) ?? data.years[data.years.length - 1]
  const [sel, setSel] = useState<string | null>(null)
  const school = data.schools.find((s) => s.key === (sel ?? cur.win)) ?? data.schools[0]
  const headOf = (key: string) => data.schools.find((s) => s.key === key)!.heads.filter((h) => h.from <= year).at(-1)
  const max = Math.max(1, ...Object.values(cur.score))
  const words = data.words.filter((w) => w.y >= year - data.window && w.y <= year).sort((a, b) => b.y - a.y)
  const order = Object.entries(cur.score).sort((a, b) => b[1] - a[1])
  const lead = order[0][1] - order[1][1]
  return (
    <PowerScreen kind="sky" cls="sky" onOpen={onOpen} rules={data.rules}
      ruler={{ id: cur.rulerId, name: cur.ruler, role: cur.blind ? 'По жребию правит' : 'Первый Зрящий' }}
      why={cur.blind ? 'Слепое небо: за прошлый год не сбылось ни одного слова, и главу вытянули жребием.' : `Первым Зрящим служит глава школы, у которой за ${data.window} прошедших года самый большой вес сбывшихся слов.`}
      status={cur.blind ? 'Слепое небо' : lead <= 2 ? 'Перевес мал' : 'Перевес держится'} tone={cur.blind ? 'bad' : lead <= 2 ? 'warn' : 'ok'}
      stats={[
        { v: cur.blind ? '—' : cur.score[cur.win], l: `вес первой школы, ${year} г.` },
        { v: cur.blind ? '—' : lead, l: 'перевес над второй', tone: !cur.blind && lead <= 2 ? 'warn' : undefined },
        { v: `${data.need} из ${data.judgesTotal}`, l: 'голосов судей — и слово сбылось' }
      ]}
      min={560}
      tap="Нажмите на созвездие — школа и её глава"
      picture={
        <svg viewBox={`0 0 ${W} ${H}`} className={`sky-svg ${cur.blind ? 'blind' : ''}`}>
          <rect width={W} height={H} rx="10" className="sky-bg" />
          {Array.from({ length: 60 }, (_, i) => <circle key={i} cx={rnd(i, 3, 9) * W} cy={rnd(i, 7, 5) * (H - 110)} r={rnd(i, 1, 2) * 1.1 + 0.3} className="sky-dust" />)}
          {data.schools.map((s, i) => {
            const [cx, cy] = SPOT[i]
            const score = cur.score[s.key]
            const win = cur.win === s.key
            const stars = Array.from({ length: Math.min(24, score) }, (_, n) => {
              const a = n * 2.4 + i, r = 9 + Math.sqrt(n) * 10.5
              return [cx + Math.cos(a) * r + (rnd(i, n, 1) - 0.5) * 8, cy + Math.sin(a) * r * 0.8 + (rnd(i, n, 2) - 0.5) * 8] as const
            })
            return (
              <Hot key={s.key} className={`sky-school ${win ? 'win' : ''} ${school.key === s.key ? 'on' : ''}`} tip={`${s.name}: вес ${score}`} onClick={() => setSel(sel === s.key ? null : s.key)}>
                <circle cx={cx} cy={cy} r="60" fill={s.color} className="sky-halo" />
                {win && <line x1={cx} y1={cy + 48} x2={W / 2} y2={H - 108} stroke={s.color} className="sky-beam" />}
                {stars.length > 1 && <polyline points={stars.map((p) => p.join(',')).join(' ')} stroke={s.color} className="sky-lines" />}
                {stars.map(([x, y], n) => <path key={n} d={`M${x} ${y - 6}l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z`} fill={win ? '#fff' : s.color} />)}
                <text x={cx} y={cy + 70} textAnchor="middle" className="sky-name">{s.name.replace('Школа ', '')}</text>
                <text x={cx} y={cy + 88} textAnchor="middle" className="sky-score" fill={s.color}>{score}</text>
                <rect x={cx - 30} y={cy + 95} width={60 * (score / max)} height="4" rx="2" fill={s.color} />
              </Hot>
            )
          })}
          <g className="sky-tower">
            <path d={`M${W / 2 - 34} ${H}l8-70h6v-16h-8l28-22 28 22h-8v16h6l8 70z`} />
            <circle cx={W / 2} cy={H - 70} r="7" fill={cur.blind ? '#333' : data.schools.find((s) => s.key === cur.win)!.color} />
          </g>
          {cur.blind && <text x={W / 2} y={H / 2} textAnchor="middle" className="sky-blind-t">Слепое небо</text>}
        </svg>
      }
      onUnpick={() => setSel(null)}
      picked={sel && (
        <div className="sky-card">
        <b>{school.name}</b> <small>· вес за {year - data.window}–{year - 1} гг.: {cur.score[school.key]}</small>
        <p>{school.how}</p>
          {headOf(school.key) && <p><button type="button" className="vl2-btn" onClick={() => onOpen(headOf(school.key)!.id)}>Глава в {year} г.: {headOf(school.key)!.name}</button></p>}
        </div>
      )}
      year={{ min: data.yearFrom, max: data.yearTo, value: year, onChange: (v) => { setYear(v); setSel(null) } }}
      trouble={{
        tone: cur.blind ? 'bad' : lead <= 2 ? 'warn' : undefined,
        text: 'Ни одного сбывшегося слова за год — главу тянут жребием. Кто сам, своими или чужими руками, исполнил своё слово, отнимает у школы все веса за три года.'
      }}
      sections={[
        { title: 'Слова Книги', body: (
          <>
            <p className="hint">Слова {year - data.window}–{year} гг.</p>
        {!PLAYER && <label><input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} /> Тайное (мастеру): как слова исполнились на самом деле</label>}
        <ul className="sky-words">
          {words.map((w) => {
            const s = data.schools.find((x) => x.key === w.school)!
            const open = w.yes === null || w.y >= year
            const ok = !open && w.yes! >= data.need
            return (
              <li key={`${w.y}-${w.text}`} className={open ? 'open' : ok ? 'ok' : 'no'} style={{ borderLeftColor: s.color }}>
                <span className="sky-beans" aria-label={open ? 'срок не вышел' : `${w.yes} из ${data.judgesTotal}`}>
                  {Array.from({ length: data.judgesTotal }, (_, i) => <i key={i} className={open ? '' : i < w.yes! ? 'white' : 'black'} />)}
                </span>
                <span className="sky-word">
                  <b>«{w.text}»</b>
                  <small>{w.y} · <button type="button" onClick={() => onOpen(w.by)}>{w.byName}</button> · вес {w.weight} · {open ? 'ждёт срока' : ok ? `сбылось (${w.yes} из ${data.judgesTotal})` : `не сбылось (${w.yes} из ${data.judgesTotal})`}</small>
                  {secret && w.secret && <small className="sky-secret">{w.secret}</small>}
                </span>
              </li>
            )
          })}
        </ul>
          </>
        ) },
        { title: 'Коллегия Исхода', body: (
      <Faces onOpen={onOpen} list={data.judges.map((j) => ({ id: j.id, name: j.name, sub: j.role }))} />
        ) }
      ]}
    />
  )
}
