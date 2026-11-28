import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import type { Entry } from '../types'
import { PowerScreen, Hot } from './PowerScreen'

type Data = NonNullable<Entry['base']['tower']>

const fmt = (v: number | null): string => (v == null ? 'по сей день' : String(Math.floor(v)))

/**
 * «Великое испытание» Северной Башни: башня в разрезе — двенадцать ярусов-кафедр; на самом верху светится окно Магистра.
 * Ползунок лет 977–1010 меняет Магистра и показывает прошедшее испытание: столбцы баллов у черты 210; ниже 210 — пустой экзамен
 * и окно Хранителя гаснет жёлтым. Клик по ярусу — кафедра и держатель.
 */
export function ExamView({ data, onOpen }: { data: Data; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  const [year, setYear] = useState(data.yearTo)
  const [sel, setSel] = useState<number | null>(null)
  const Y0 = data.yearFrom, Y1 = data.yearTo
  const ruler = [...data.rulers].reverse().find((r) => r.from <= year + 0.5) ?? data.rulers[0]
  const rImg = img.get(ruler.id)
  const exam = [...data.exams].reverse().find((e) => e.y <= year) ?? null
  const keeper = /Хранитель/.test(ruler.name)
  const chair = sel ? data.chairs.find((c) => c.floor === sel) : null
  const W = 280, H = 420
  const floorH = 30, base = H - 22
  const wAt = (f: number): number => 190 - f * 7 // башня сужается кверху
  const best = exam && !exam.pending ? Math.max(0, ...exam.top.map((t) => t.score)) : null
  return (
    <PowerScreen kind="tower" cls="ntx" onOpen={onOpen} rules={data.rules}
      ruler={{ id: ruler.id, name: ruler.name, role: keeper ? 'Правит' : 'Магистр' }}
      why={keeper ? 'Проходного балла не набрал никто: Башней правит Хранитель Ключа до Малого испытания.' : year < 980 ? 'Великих испытаний ещё не было: правит Старейшая Коллегия.' : `Магистра на десять лет даёт испытание: нужно набрать больше всех и не меньше ${data.passScore} из ${data.maxScore}.`}
      status={keeper ? 'Хранитель правит' : year < 980 ? 'Старейшая Коллегия' : 'Магистр у власти'} tone={keeper ? 'bad' : year < 980 ? 'mute' : 'ok'}
      stats={[
        { v: best ?? '—', l: exam ? `лучший балл, испытание ${exam.y} г.` : 'испытаний ещё не было', tone: best == null ? undefined : best >= data.passScore ? 'ok' : 'bad' },
        { v: data.passScore, l: `проходной балл из ${data.maxScore}` }
      ]}
      min={280}
      tap="Нажмите на ярус — кафедра и кто её держит"
      picture={
      <svg viewBox={`0 0 ${W} ${H}`} className="ntx-tower">
        <defs><linearGradient id="ntx-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0e1220" /><stop offset="1" stopColor="#2a3040" /></linearGradient></defs>
        <rect width={W} height={H} fill="url(#ntx-sky)" rx="8" />
        <path d={`M0 ${base} L${W} ${base} L${W} ${H} L0 ${H} Z`} fill="#26262c" />
        {data.chairs.map((c) => {
          const y = base - c.floor * floorH, w = wAt(c.floor), x = (W - w) / 2
          const on = sel === c.floor
          return (
              <Hot key={c.key} className="ntx-floor" tip={`Ярус ${c.floor}: кафедра ${c.name}`} onClick={() => setSel(on ? null : c.floor)}>
              <rect x={x} y={y} width={w} height={floorH - 1} fill="#3a3a44" stroke={on ? '#fff' : '#18181e'} strokeWidth={on ? 2.2 : 1} />
              <rect x={x + 4} y={y + 3} width={w - 8} height="4" fill={c.color} opacity=".75" />
              {[0.2, 0.4, 0.6, 0.8].map((k) => <rect key={k} x={x + w * k - 4} y={y + 12} width="8" height="11" fill={c.floor === 12 ? (keeper ? '#e8a04a' : '#f0e4a0') : '#cfcfe0'} opacity=".8" />)}
              <text x={W / 2} y={y + 24} textAnchor="middle" className="ntx-fl">{c.floor}. {c.name}</text>
              </Hot>
          )
        })}
        {rImg && <image href={assetUrl(rImg)} x={W - 52} y="8" width="42" height="42" preserveAspectRatio="xMidYMid slice" style={{ clipPath: 'circle(50%)' }} />}
        <text x={W - 31} y="60" textAnchor="middle" className="ntx-yr">{year}</text>
      </svg>
      }
      onUnpick={() => setSel(null)}
      picked={chair && (
        <div className="ntx-card-text">
            <small>Ярус {chair.floor}</small>
            <b>Кафедра {chair.name}</b>
            <span className="ntx-line">{chair.desc}</span>
          {chair.holder && <div className="ntx-btns"><button className="vl2-btn" onClick={() => onOpen(chair.holder as string)}>Держатель кафедры</button></div>}
        </div>
      )}
      year={{ min: Y0, max: Y1, value: year, onChange: setYear }}
      trouble={{
        tone: keeper ? 'bad' : undefined,
        text: 'Проходного не набрал никто — Пустой экзамен: Башней правит Хранитель Ключа. Ключ он вправе взять и тогда, когда Магистр не явился на испытание.',
        children: <p><b>{ruler.name}</b> ({fmt(ruler.from)} — {fmt(ruler.to)}). {ruler.note}</p>
      }}
      sections={[
        { title: 'Испытания и баллы', body: (
          <div className="ntx-exams">
            {data.exams.map((e) => (
              <div key={e.y} className={`ntx-exam ${exam?.y === e.y ? 'on' : ''}`} onClick={() => setYear(e.y)}>
                <b>{e.y} · {e.title}</b>
                {e.pending ? <span className="ntx-res" style={{ color: '#e8c860' }}>идёт</span> : <span className="ntx-res" style={{ color: e.passed ? '#6aaa7a' : '#d0604a' }}>{e.passed ? 'Магистр избран' : 'пустой экзамен'}</span>}
                <div className="ntx-bars">
                  {e.top.map((t, i) => (
                    <div key={i} className="ntx-bar" onClick={(ev) => { ev.stopPropagation(); if (t.id) onOpen(t.id) }}>
                      <span className="ntx-n">{t.name}</span>
                      <span className="ntx-track"><i style={{ width: `${(t.score / data.maxScore) * 100}%`, background: t.score >= data.passScore ? '#6aaa7a' : '#a86a5a' }} /><u style={{ left: `${(data.passScore / data.maxScore) * 100}%` }} /></span>
                      <span className="ntx-s">{e.pending ? '?' : t.score}</span>
                    </div>
                  ))}
                </div>
                <small>{e.note}</small>
              </div>
            ))}
          </div>
        ) }
      ]}
    />
  )
}
