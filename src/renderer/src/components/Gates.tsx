import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface GatesTrial { id: string; label: string; why: string; castle: string; bread?: number; schools?: number; dues?: number }
interface GatesCastle { key: string; name: string; warden: string; wardenId: string }
interface GatesRecord {
  year: number
  date: number
  note: string
  ruler: string
  rulerId: string
  /** на каждый замок: месяцы хлеба в амбарах, школы и приюты, пункты поборов кастеляна */
  castles: Record<string, { bread: number; schools: number; dues: number }>
  trials?: GatesTrial[]
}

export interface GatesData {
  thresholds: { loyal: number; waver: number }
  castles: GatesCastle[]
  records: GatesRecord[]
  rules: string[]
}

export type GateState = 'loyal' | 'waver' | 'open'
export type CrownState = 'firm' | 'tense' | 'shaken' | 'falling'

/** Милость замка = хлеб + 2 за школу − 2 за пункт поборов; от неё зависит, откроются ли ворота. Первый замок списка — столица. */
export function weighGates(data: GatesData, year: number, trials: GatesTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const sum = (key: 'bread' | 'schools' | 'dues', castle: string) => trials.filter((t) => t.castle === castle).reduce((s, t) => s + (t[key] ?? 0), 0)
  const rows = data.castles.map((castle) => {
    const base = record.castles[castle.key]
    const bread = Math.max(0, base.bread + sum('bread', castle.key))
    const schools = Math.max(0, base.schools + sum('schools', castle.key))
    const dues = Math.max(0, base.dues + sum('dues', castle.key))
    const mood = bread + 2 * schools - 2 * dues
    const state: GateState = mood >= data.thresholds.loyal ? 'loyal' : mood >= data.thresholds.waver ? 'waver' : 'open'
    return { ...castle, bread, schools, dues, mood, state }
  })
  const open = rows.filter((r) => r.state === 'open').length
  const wavering = rows.filter((r) => r.state === 'waver').length
  const crown: CrownState = rows[0].state === 'open' || open >= 2 ? 'falling' : open === 1 ? 'shaken' : wavering > 0 ? 'tense' : 'firm'
  return { record, rows, crown, open, wavering }
}

export function GatesView({ data, onOpen }: { data: GatesData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <GatesSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const CROWN = { firm: 'Корона крепка', tense: 'Ворота колеблются', shaken: 'Один замок откроется', falling: 'Корона падает' }
const GATE = { loyal: 'верны', waver: 'колеблются', open: 'откроются' }
const COLOR = { loyal: '#7fc07a', waver: '#e0b050', open: '#d0584c' }

function GatesSheet({ data, date, onOpen }: { data: GatesData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { rows, crown, open, wavering } = weighGates(data, record.year, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const chosen = rows.find((r) => r.key === selected)

  return (
    <PowerScreen
      kind="gates"
      cls="orb-nz"
      title="Ворота замков"
      ruler={{ id: record.rulerId, name: record.ruler, role: 'Король-абсолют' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={CROWN[crown]}
      tone={crown === 'firm' ? 'ok' : crown === 'tense' ? 'warn' : 'bad'}
      stats={[
        { v: rows.filter((r) => r.state === 'loyal').length + '/' + rows.length, l: 'ворот верны', tone: crown === 'firm' ? 'ok' : 'warn' },
        { v: wavering, l: 'колеблются', tone: wavering ? 'warn' : 'mute' },
        { v: open, l: 'откроются', tone: open ? 'bad' : 'mute' },
      ]}
      min={430}
      picture={
        <svg viewBox="0 0 450 230" role="group" aria-label="Четыре замка Незерии: у каждого ворота верны, колеблются или откроются" style={{ display: 'block', width: '100%', maxHeight: 'min(460px, 85vh)' }}>
          <rect width="450" height="230" rx="12" fill="#16202c" />
          {rows.map((row, i) => {
            const cx = 60 + i * 110
            const color = COLOR[row.state]
            const gate = row.state === 'open' ? 10 : row.state === 'waver' ? 22 : 30
            return (
              <Hot key={row.key} expanded={selected === row.key} tip={`${row.name}: ворота ${GATE[row.state]}`} onClick={() => select(selected === row.key ? null : row.key)}>
                <rect x={cx - 42} y="40" width="84" height="96" fill="#3a4658" stroke={selected === row.key ? '#fff' : '#0e1218'} strokeWidth="2" />
                <path d={`M${cx - 42} 40h12v-12h14v12h28v-12h14v12h14`} fill="none" stroke="#3a4658" strokeWidth="14" />
                <path d={`M${cx - gate / 2 - 8} 136v-34a${gate / 2 + 8} ${gate / 2 + 8} 0 0 1 ${gate + 16} 0v34z`} fill={row.state === 'open' ? '#05070a' : '#6a4a2a'} stroke={color} strokeWidth="3" />
                {row.state !== 'open' && <path d={`M${cx} 100v36`} stroke="#0e1218" strokeWidth="2" />}
                <circle cx={cx} cy="26" r="6" fill={color} />
                <text x={cx} y="158" textAnchor="middle" fontSize="12" fontWeight="800" fill="#f0e8d0">{row.name}</text>
                <text x={cx} y="176" textAnchor="middle" fontSize="10" fill={color}>{row.mood} · {GATE[row.state]}</text>
                <text x={cx} y="196" textAnchor="middle" fontSize="9" fill="#a8b2c0">хлеб {row.bread} · школ {row.schools} · поборы {row.dues}</text>
              </Hot>
            )
          })}
          <text x="225" y="220" textAnchor="middle" fontSize="10" fill="#8f9bb0">милость = хлеб + 2·школы − 2·поборы: от {data.thresholds.loyal} верны, от {data.thresholds.waver} колеблются</text>
        </svg>
      }
      tap="Нажмите на замок: кто его держит и из чего сложена милость"
      picked={chosen && (
        <>
          <h4>{chosen.name}</h4>
          <p>Кастелян: {chosen.warden}. Хлеба {chosen.bread} мес., школ и приютов {chosen.schools}, поборы {chosen.dues}.</p>
          <p>Милость {chosen.mood}: ворота {GATE[chosen.state]}.</p>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Год королевства' }}
      trouble={{
        text: 'Один открытый замок — смута; два замка или открытая столица — корона падает. Король правит один, но ворота открывает народ.',
        tone: crown === 'firm' ? 'mute' : 'warn',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((v) => v !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Для каждого замка берут хлеб в амбарах (месяцев), число школ и приютов Дома Света и поборы кастеляна.</li>
            <li>Милость = хлеб + 2 за школу − 2 за пункт поборов.</li>
            <li>Восемь и больше — ворота верны; от четырёх до семи — колеблются; три и меньше — откроются.</li>
          </ol>
          <h4>Пример</h4>
          <p>В 1010 году Аламуд и Умекон верны, а Вередер (7) и Регенальд (5) колеблются. Неурожай в Вередере откроет его ворота; два таких удара обрушат корону.</p>
          <h4>Что может игрок</h4>
          <p>Присылать хлеб из храмовых амбаров, открывать школы, снижать поборы или менять кастеляна. В игре можно тайно проверить амбарную книгу.</p>
        </>
      }
    />
  )
}
