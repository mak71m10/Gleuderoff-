import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface TeethTrial { id: string; label: string; why: string; teeth?: number; backing?: number }
interface TeethRecord {
  year: number
  date: number
  /** зубов в ходу, сотен */
  teeth: number
  /** рыбных паёв в амбарах, сотен */
  backing: number
  note: string
  firstTooth: string
  firstToothId: string
  ruler: string
  rulerId: string
  trials?: TeethTrial[]
}

export interface TeethData {
  sound: number
  loose: number
  council: { id: string; name: string }
  records: TeethRecord[]
  rules: string[]
}

/** Зубов на один пай: до `sound` — крепкий зуб, до `loose` — шатающийся, больше — гнилой (чеканку отнимает Совет старых ртов). Сравнение целыми числами. */
export function weighTeeth(data: TeethData, year: number, trials: TeethTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const teeth = record.teeth + trials.reduce((s, t) => s + (t.teeth ?? 0), 0)
  const backing = Math.max(1, record.backing + trials.reduce((s, t) => s + (t.backing ?? 0), 0))
  const state: 'sound' | 'loose' | 'rotten' = teeth <= data.sound * backing ? 'sound' : teeth <= data.loose * backing ? 'loose' : 'rotten'
  return { record, teeth, backing, state, ratio: teeth / backing }
}

export function TeethView({ data, onOpen }: { data: TeethData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <TeethSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const WORD = { sound: 'Крепкий зуб', loose: 'Шатающийся зуб', rotten: 'Гнилой зуб' }

function TeethSheet({ data, date, onOpen }: { data: TeethData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<'teeth' | 'fish' | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { teeth, backing, state, ratio } = weighTeeth(data, record.year, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const ruler = state === 'rotten' ? { id: data.council.id, name: data.council.name, role: 'Хранительница Совета старых ртов' } : { id: record.firstToothId, name: record.firstTooth, role: 'Первый Зуб' }
  const gx = (r: number) => 40 + Math.min(r, 4) * 90
  const tilt = Math.max(-18, Math.min(18, (ratio - 2) * 12))

  return (
    <PowerScreen
      kind="teeth"
      cls="orb-at"
      title="Зубная палата Ругхага"
      ruler={ruler}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={WORD[state]}
      tone={state === 'sound' ? 'ok' : state === 'loose' ? 'warn' : 'bad'}
      stats={[
        { v: ratio.toFixed(1).replace('.', ','), l: 'зуба на один рыбный пай', tone: state === 'sound' ? 'ok' : state === 'loose' ? 'warn' : 'bad' },
        { v: teeth, l: 'сотен зубов в ходу' },
        { v: backing, l: 'сотен паёв в амбарах' },
      ]}
      min={430}
      picture={
        <svg viewBox="0 0 440 260" role="group" aria-label="Весы: слева зубы в ходу, справа рыбные паи; шкала показывает, сколько зубов приходится на пай" style={{ display: 'block', width: '100%', maxHeight: 'min(460px, 85vh)' }}>
          <rect width="440" height="260" rx="12" fill="#1a1a1e" />
          <g transform={`rotate(${tilt} 220 70)`}>
            <path d="M80 70H360" stroke="#c8b480" strokeWidth="4" />
            <Hot expanded={selected === 'teeth'} tip={`Зубы в ходу: ${teeth} сотен`} onClick={() => select(selected === 'teeth' ? null : 'teeth')}>
              <path d="M50 70q30 30 60 0z" fill="#8a6a2a" stroke={selected === 'teeth' ? '#fff' : '#3a2a10'} strokeWidth="2" />
              {Array.from({ length: Math.min(14, Math.round(teeth / 70)) }, (_, i) => (
                <path key={i} d={`M${58 + (i % 7) * 7} ${66 - Math.floor(i / 7) * 9}l3-8l3 8z`} fill="#f0e6c8" />
              ))}
            </Hot>
            <Hot expanded={selected === 'fish'} tip={`Рыбные паи: ${backing} сотен`} onClick={() => select(selected === 'fish' ? null : 'fish')}>
              <path d="M330 70q30 30 60 0z" fill="#2a5a68" stroke={selected === 'fish' ? '#fff' : '#10242a'} strokeWidth="2" />
              {Array.from({ length: Math.min(14, Math.round(backing / 35)) }, (_, i) => (
                <ellipse key={i} cx={338 + (i % 7) * 7} cy={64 - Math.floor(i / 7) * 8} rx="4" ry="2.5" fill="#b0d0d8" />
              ))}
            </Hot>
          </g>
          <path d="M220 70v90M190 160h60" stroke="#c8b480" strokeWidth="4" />
          <rect x={gx(0)} y="190" width={gx(data.sound) - gx(0)} height="14" fill="#3f6a4a" />
          <rect x={gx(data.sound)} y="190" width={gx(data.loose) - gx(data.sound)} height="14" fill="#b88a30" />
          <rect x={gx(data.loose)} y="190" width={gx(4) - gx(data.loose)} height="14" fill="#8a3a30" />
          <path d={`M${gx(ratio)} 184l-7 -12h14z`} fill="#fff" />
          <text x={gx(1)} y="220" textAnchor="middle" fontSize="10" fill="#9fd0ab">крепкий</text>
          <text x={gx(2.5)} y="220" textAnchor="middle" fontSize="10" fill="#e0c070">шатается</text>
          <text x={gx(3.5)} y="220" textAnchor="middle" fontSize="10" fill="#e0a090">гнилой</text>
          <text x="220" y="246" textAnchor="middle" fontSize="10" fill="#b9b4c4">зубов на один рыбный пай</text>
        </svg>
      }
      tap="Нажмите на чашу: что на ней лежит"
      picked={selected && (
        <>
          <h4>{selected === 'teeth' ? 'Зубы в ходу' : 'Рыбные паи'}</h4>
          <p>{selected === 'teeth' ? `Зубов с печатью Первого Зуба — ${teeth} сотен. Каждый должен держаться на рыбном пае.` : `В амбарах Ругхага лежит ${backing} сотен паёв. Это залог монеты: Гашуз подписывает цифру каждое утро.`}</p>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Год счёта' }}
      trouble={{
        text: `Больше ${data.loose} зубов на пай — Гнилой зуб: Совет старых ртов отнимает штамп и правит вместо вождя, пока зубы не сожгут.`,
        tone: state === 'sound' ? 'mute' : 'warn',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((v) => v !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Каждый зуб-обменник должен держаться на рыбном пае в амбарах Ругхага.</li>
            <li>До двух зубов на пай — крепкий зуб; до трёх — шатающийся, чеканка идёт с согласия Совета.</li>
            <li>Больше трёх — Гнилой зуб: штамп забирает Совет старых ртов.</li>
          </ol>
          <h4>Пример</h4>
          <p>В 1010 году 840 сотен зубов на 350 сотен паёв — 2,4 на пай. Отчеканьте ещё 250 сотен на дружину: выйдет больше трёх, и штамп заберут.</p>
          <h4>Что может игрок</h4>
          <p>Чеканить на нужды, сжигать лишнее, выкупать настоящие зубы, проверять амбары и раскрывать подделку.</p>
        </>
      }
    />
  )
}
