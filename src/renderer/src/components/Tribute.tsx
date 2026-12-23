import { Seal } from './Herald'
import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface Overlord { id: string; name: string; color: string; envoy: string; envoyName: string; envoyId: string }
interface TributeTrial {
  id: string
  label: string
  why: string
  /** прибавка к общему числу мешков, к долям Цинь и Союза */
  sacks?: number
  qin?: number
  polis?: number
}
interface TributeRecord {
  year: number
  date: number
  qin: number
  polis: number
  emir: string
  emirId: string
  holder: string
  holderId: string
  note: string
  trials?: TributeTrial[]
}

export interface TributeData {
  overlords: Overlord[]
  /** мешков дани в год */
  sacks: number
  /** меньше этого у стороны или дома — перевал закрыт или замки пусты */
  min: number
  /** столько у одной стороны — чужая рука */
  grab: number
  castle: { name: string; id: string }
  records: TributeRecord[]
  rules: string[]
}

export type TributeState = 'ok' | 'hand-qin' | 'hand-polis' | 'closed-qin' | 'closed-polis' | 'empty'

/** Четырнадцать мешков делят Цинь, Союз и дом. Девять у одной стороны — её рука; меньше четырёх у стороны — перевал закрыт; у дома — замки пусты. */
export function evaluateTribute(data: TributeData, record: TributeRecord, trials: TributeTrial[] = []) {
  const sacks = data.sacks + trials.reduce((sum, t) => sum + (t.sacks ?? 0), 0)
  const qin = Math.max(0, record.qin + trials.reduce((sum, t) => sum + (t.qin ?? 0), 0))
  const polis = Math.max(0, record.polis + trials.reduce((sum, t) => sum + (t.polis ?? 0), 0))
  const home = sacks - qin - polis
  let state: TributeState = 'ok'
  if (qin >= data.grab) state = 'hand-qin'
  else if (polis >= data.grab) state = 'hand-polis'
  else if (qin < data.min) state = 'closed-qin'
  else if (polis < data.min) state = 'closed-polis'
  else if (home < data.min) state = 'empty'
  return { sacks, qin, polis, home, state }
}

const TITLE: Record<TributeState, string> = {
  ok: 'Эмир правит',
  'hand-qin': 'Чужая рука: Цинь',
  'hand-polis': 'Чужая рука: Союз',
  'closed-qin': 'Закрыт северный перевал',
  'closed-polis': 'Закрыт западный перевал',
  empty: 'Пустые замки',
}

export function TributeView({ data, onOpen }: { data: TributeData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <TributeSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function TributeSheet({ data, date, onOpen }: { data: TributeData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateTribute(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const [qinO, polisO] = data.overlords
  const keeper = !active.length
    ? { id: record.holderId, name: record.holder, role: r.state === 'empty' ? 'Пустые замки: правит Старший замков' : 'Эмир Анастара' }
    : r.state === 'hand-qin'
      ? { id: qinO.envoyId, name: qinO.envoyName, role: 'Чужая рука: посол сажает эмира' }
      : r.state === 'hand-polis'
        ? { id: polisO.envoyId, name: polisO.envoyName, role: 'Чужая рука: стратег сажает эмира' }
        : r.state === 'empty'
          ? { id: data.castle.id, name: data.castle.name, role: 'Пустые замки: правит Старший замков' }
          : { id: record.emirId, name: record.emir, role: 'Эмир Анастара' }
  const bad = r.state !== 'ok'
  // мешки по порядку: Цинь слева, дом посередине, Союз справа
  const beads = [...Array<string>(r.qin).fill('qin'), ...Array<string>(Math.max(0, r.home)).fill('home'), ...Array<string>(r.polis).fill('polis')]
  const colorOf = (k: string) => (k === 'qin' ? qinO.color : k === 'polis' ? polisO.color : '#8fc47a')
  const step = 420 / Math.max(r.sacks, 1)
  const radius = Math.min(13, step / 2 - 1)
  const rows: { id: string; name: string; n: number; color: string; envoy?: string; envoyId?: string }[] = [
    { id: 'qin', name: qinO.name, n: r.qin, color: qinO.color, envoy: qinO.envoyName, envoyId: qinO.envoyId },
    { id: 'home', name: 'Дом эмира (замки)', n: r.home, color: '#8fc47a' },
    { id: 'polis', name: polisO.name, n: r.polis, color: polisO.color, envoy: polisO.envoyName, envoyId: polisO.envoyId },
  ]
  const picked = selected ? rows.find((row) => row.id === selected) : undefined

  return (
    <PowerScreen
      kind="tribute"
      cls="lz-an"
      title="Ковёр Двух Весов в Захкаре"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={TITLE[r.state]}
      tone={bad ? 'bad' : r.qin === data.min || r.polis === data.min || r.home === data.min ? 'warn' : 'ok'}
      stats={[
        { v: `${r.qin} · ${r.home} · ${r.polis}`, l: 'мешков: Цинь · дом · Союз', tone: bad ? 'bad' : undefined },
        { v: r.sacks, l: 'всего мешков дани' },
        { v: `${data.min}…${data.grab - 1}`, l: 'допустимо каждой стороне', tone: 'mute' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 270" role="group" aria-label="Мешки дани на канате между Цинь и Союзом" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="270" rx="12" fill="#14180f" />
          <text x="20" y="24" fontSize="11" fill="#e8dcc0">Канат Двух Весов: слева Цинь, справа Союз Полисов</text>
          <text x="20" y="50" fontSize="11" fontWeight="700" fill={qinO.color}>Север</text>
          <text x="430" y="50" textAnchor="end" fontSize="11" fontWeight="700" fill={polisO.color}>Запад</text>
          <line x1="15" x2="435" y1="82" y2="82" stroke="#6a5a3a" strokeWidth="3" />
          {beads.map((k, i) => (
            <g key={i}>
              <circle cx={30 + i * step} cy="82" r={radius} fill={colorOf(k)} stroke="#0e0a06" strokeWidth="1.2" />
              <path d={`M${30 + i * step - 3} ${82 - radius + 2}h6l-1 -4h-4z`} fill="#6a5a3a" />
            </g>
          ))}
          {/* узел: граница Цинь/дом и дом/Союз */}
          {[r.qin, r.qin + Math.max(0, r.home)].map((n, i) => (
            <path key={i} d={`M${30 + (n - 0.5) * step} 108v10`} stroke="#fff1c4" strokeWidth="2" strokeDasharray="2 2" />
          ))}
          <text x="20" y="136" fontSize="10" fill="#b8a888">Черта: меньше {data.min} мешков у стороны — перевал закрыт; {data.grab} и больше — чужая рука.</text>
          {rows.map((row, i) => {
            const y = 152 + i * 36
            const on1 = selected === row.id
            const w = Math.min(280, (row.n / Math.max(r.sacks, 1)) * 280 * 2)
            const weak = row.n < data.min
            const grab = row.id !== 'home' && row.n >= data.grab
            return (
              <Hot key={row.id} expanded={on1} tip={`${row.name}: ${row.n} мешков`} onClick={() => select(on1 ? null : row.id)}>
                <rect x="14" y={y} width="422" height="30" rx="8" fill="#1e2216" stroke={on1 ? '#fff' : '#35402a'} strokeWidth={on1 ? 2 : 1} />
                <text x="24" y={y + 19} fontSize="11" fontWeight="700" fill={row.color}>{row.name}</text>
                <rect x="170" y={y + 8} width={Math.max(2, w)} height="14" rx="4" fill={row.color} opacity={weak ? 0.45 : 0.9} />
                {grab && !weak && <Seal name="crown" x={420} y={y + 15} size={13} />}<text x={grab && !weak ? 410 : 426} y={y + 19} textAnchor="end" fontSize="12" fontWeight="700" fill={weak ? '#e87a6a' : grab ? '#ffd45a' : '#f4ecd0'}>{row.n}{weak ? ' ✕' : ''}</text>
              </Hot>
            )
          })}
        </svg>
      }
      tap="Нажмите на строку: сколько мешков у стороны и кто за неё говорит"
      picked={picked && (
        <>
          <h4>{picked.name}</h4>
          <p>Мешков: <b>{picked.n}</b> из {r.sacks}. {picked.n < data.min ? 'Меньше положенного: перевал закрыт или замки пусты.' : picked.id !== 'home' && picked.n >= data.grab ? 'Столько хватает, чтобы посадить эмира своей рукой.' : 'В пределах четырёх — восьми.'}</p>
          {picked.envoyId && <button type="button" className="vl2-btn" onClick={() => onOpen(picked.envoyId!)}>{picked.envoy} →</button>}
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'День Двух Весов' }}
      trouble={{
        text: `Одной стороне — ${data.grab} мешков и больше: её посол сажает эмира. Меньше ${data.min} — перевал закрыт. Дому меньше ${data.min} — Пустые замки, правит Старший замков.`,
        tone: bad ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Эмир Анастара делит четырнадцать мешков дани между Дзань Цинь и Союзом Полисов и оставляет остаток дому. От этого раздела зависит, кого пустят за ворота и кто сядет на ковёр.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Берём четырнадцать мешков и делим на три части: Цинь, Союз, дом.</li>
            <li>Девять мешков и больше у одной стороны — чужая рука: её посол сажает эмира.</li>
            <li>Меньше четырёх у Цинь или Союза — эта сторона закрывает свой перевал.</li>
            <li>Меньше четырёх у дома — Пустые замки: власть у Старшего замков.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: шесть, четыре и четыре. Если Цинь возьмёт ещё два за порох, дому останется два — замки опустеют; если четыре, посол получит десять и посадит эмира сам.</p>
          <h4>Что может игрок</h4>
          <p>Выпросить у Офира зерно в долг, поднять урожай на террасах, отдать Сидбираб Цинь за порох, выгнать лучников из Ум-Камида или раскрыть вторую книгу и объявить настоящую цифру.</p>
        </>
      }
    />
  )
}
