import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface Needle { id: string; name: string; chair: string; color: string; keeper: string; keeperId: string }
interface NeedleTrial {
  id: string
  label: string
  why: string
  /** подменить показания (десятые доли градуса, по порядку стрелок) */
  set?: number[]
  /** прибавить ко всем стрелкам */
  shift?: number
}
interface NeedleRecord {
  year: number
  date: number
  read: Record<string, number>
  magister: string
  magisterId: string
  holder: string
  holderId: string
  note: string
  trials?: NeedleTrial[]
}

export interface NeedlesData {
  needles: Needle[]
  /** ok — ровный север; shaky — дрожащая стрелка; выше — сбитый (десятые доли градуса) */
  limits: { ok: number; shaky: number }
  keeper: { name: string; id: string }
  records: NeedleRecord[]
  rules: string[]
}

const deg = (tenths: number) => (tenths / 10).toFixed(1).replace('.', ',') + '°'

/** Уход севера — наибольшее из трёх показаний. До 2,0° — ровный север, до 5,0° — дрожащая стрелка, выше — сбитый север. */
export function evaluateNeedles(data: NeedlesData, record: NeedleRecord, trials: NeedleTrial[] = []) {
  const rows = data.needles.map((n, i) => {
    let value = record.read[n.id] ?? 0
    for (const t of trials) {
      if (t.set) value = t.set[i] ?? value
      if (t.shift) value += t.shift
    }
    return { ...n, value: Math.max(0, value) }
  })
  const drift = Math.max(...rows.map((r) => r.value))
  const state: 'ok' | 'shaky' | 'lost' = drift <= data.limits.ok ? 'ok' : drift <= data.limits.shaky ? 'shaky' : 'lost'
  return { rows, drift, state, charters: state === 'ok' }
}

export function NeedlesView({ data, onOpen }: { data: NeedlesData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <NeedlesSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function NeedlesSheet({ data, date, onOpen }: { data: NeedlesData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateNeedles(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const ruler = r.state === 'lost'
    ? { id: data.keeper.id, name: data.keeper.name, role: 'Сбитый север: правит Хранитель маяка' }
    : { id: record.magisterId, name: record.magister, role: 'Магистр Южной Башни' }
  const tone = r.state === 'lost' ? 'bad' : r.state === 'shaky' ? 'warn' : 'ok'
  const picked = selected ? r.rows.find((row) => row.id === selected) : undefined
  const scale = 70 // десятых градуса на всю шкалу
  const cx = 150
  const cy = 150

  return (
    <PowerScreen
      kind="needles"
      cls="lz-sb"
      title="Стрелочная галерея Эрбаха"
      ruler={ruler}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={r.state === 'lost' ? 'Сбитый север' : r.state === 'shaky' ? 'Дрожащая стрелка' : 'Ровный север'}
      tone={tone}
      stats={[
        { v: deg(r.drift), l: `уход севера (ровный до ${deg(data.limits.ok)}, дрожит до ${deg(data.limits.shaky)})`, tone },
        { v: r.charters ? 'в силе' : 'недействительны', l: 'Хартии Башни', tone: r.charters ? 'ok' : 'bad' },
        { v: data.needles.length, l: 'стрелки трёх кафедр' },
      ]}
      wide
      min={420}
      picture={
        <svg viewBox="0 0 300 300" role="group" aria-label="Три стрелки и север" style={{ display: 'block', width: '100%', maxHeight: 'min(420px, 85vh)' }}>
          <rect width="300" height="300" rx="12" fill="#101620" />
          <circle cx={cx} cy={cy} r="120" fill="#16202c" stroke="#3a4a5c" strokeWidth="2" />
          <circle cx={cx} cy={cy} r={120 * Math.min(1, data.limits.ok / scale)} fill="none" stroke="#6a9a5a" strokeDasharray="4 4" />
          <circle cx={cx} cy={cy} r={120 * Math.min(1, data.limits.shaky / scale)} fill="none" stroke="#d8a02a" strokeDasharray="4 4" />
          <path d={`M${cx} 22V${cy}`} stroke="#fff1c4" strokeWidth="1.5" strokeDasharray="2 3" />
          <text x={cx} y="16" textAnchor="middle" fontSize="11" fill="#fff1c4">истинный север</text>
          <text x={cx + 4} y={cy - 120 * Math.min(1, data.limits.ok / scale) - 3} fontSize="9" fill="#6a9a5a">{deg(data.limits.ok)}</text>
          {r.rows.map((row) => {
            const angle = Math.min(row.value, scale + 20) / 10 * (Math.PI / 180) * 4
            const len = 112
            const x = cx + Math.sin(angle) * len
            const y = cy - Math.cos(angle) * len
            const on1 = selected === row.id
            return (
              <Hot key={row.id} expanded={on1} tip={`${row.name} стрелка: ${deg(row.value)}`} onClick={() => select(on1 ? null : row.id)}>
                <path d={`M${cx} ${cy}L${x.toFixed(1)} ${y.toFixed(1)}`} stroke={row.color} strokeWidth={on1 ? 5 : 3} strokeLinecap="round" />
                <circle cx={x} cy={y} r="5" fill={row.color} stroke="#0a0e14" />
              </Hot>
            )
          })}
          <circle cx={cx} cy={cy} r="6" fill="#e8dcc0" />
          {r.rows.map((row, i) => (
            <text key={row.id} x="14" y={254 + i * 14} fontSize="10" fill={row.color}>{row.name}: {deg(row.value)}</text>
          ))}
          <text x="286" y="282" textAnchor="end" fontSize="9" fill="#9aa8b8">угол на рисунке увеличен вчетверо</text>
        </svg>
      }
      tap="Нажмите на стрелку: какая кафедра её держит и кто смотритель"
      picked={picked && (
        <>
          <h4>{picked.name} стрелка</h4>
          <p>{picked.chair}. Показывает уход севера <b>{deg(picked.value)}</b>. Спор между стрелками решает наибольшее из трёх показаний.</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.keeperId)}>{picked.keeper} →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Сверка стрелок' }}
      trouble={{
        text: `Уход выше ${deg(data.limits.shaky)} — Сбитый север: указы Магистра молчат, правит Хранитель маяка.`,
        tone: r.state === 'lost' ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Южной Башней правит Магистр, пока три стрелки — железная, плавучая и звёздная — согласно показывают север. Когда север уходит, власть переходит к тому, кто держит огонь.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Каждая кафедра приносит своё показание в десятых долях градуса.</li>
            <li>Берём наибольшее — это уход севера.</li>
            <li>До 2,0° — ровный север: Магистр правит, Хартии в силе.</li>
            <li>До 5,0° — Дрожащая стрелка: Магистр правит, но Хартии недействительны.</li>
            <li>Выше — Сбитый север: правит Хранитель маяка.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: Явный журнал показывает 2,0° — это предел. Вскроют Закрытый журнал: 3,6° — Хартии недействительны. А зимой полюс уйдёт ещё на 4° — и Бертольд берёт ключи от огня.</p>
          <h4>Что может игрок</h4>
          <p>Вскрыть Закрытый журнал, получить записи Северной Башни, заставить Ансгара перекалибровать стрелку — или ждать, пока север сам решит.</p>
        </>
      }
    />
  )
}
