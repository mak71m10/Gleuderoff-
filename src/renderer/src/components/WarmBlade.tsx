import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface BladeCity { id: string; name: string; province: number; color: string; lord: string; lordId: string }
interface BladeTrial {
  id: string
  label: string
  why: string
  wait?: number
  raid?: string
  cold?: string
  feud?: string
}
interface BladeRecord {
  year: number
  date: number
  /** чей город держал трон до счёта и чей после */
  was: string
  city: string
  /** меры жара по порядку cities */
  heat: number[]
  king: string
  kingId: string
  note: string
  trials?: BladeTrial[]
}

export interface BladeData {
  need: number
  full: number
  cities: BladeCity[]
  records: BladeRecord[]
  rules: string[]
}

/** Сначала добыча, потом прошедшие месяцы, потом разоблачения; горячих меньше need — выходит самый горячий чужой клинок */
export function evaluateBlade(data: BladeData, year: number, trials: BladeTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const wait = trials.reduce((sum, t) => sum + (t.wait ?? 0), 0)
  const blades = data.cities.map((c, i) => {
    let heat = record.heat[i]
    if (trials.some((t) => t.raid === c.id)) heat = data.full
    heat = Math.max(0, heat - wait)
    if (trials.some((t) => t.cold === c.id)) heat = 0
    return { ...c, heat, feud: trials.some((t) => t.feud === c.id) }
  })
  const hot = blades.filter((b) => b.heat > 0).length
  const open = hot < data.need
  const rival = open ? [...blades].filter((b) => b.id !== record.was && b.heat > 0).sort((a, b) => b.heat - a.heat)[0] : undefined
  return { blades, hot, open, leader: rival?.id ?? record.was }
}

export function BladeView({ data, onOpen }: { data: BladeData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <BladeSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function BladeSheet({ data, date, onOpen }: { data: BladeData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { blades, hot, open, leader } = evaluateBlade(data, record.year, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const lead = blades.find((b) => b.id === leader)!
  const keeper = !active.length
    ? { id: record.kingId, name: record.king, role: `Клинок ${lead.name}` }
    : { id: lead.lordId, name: lead.lord, role: leader === record.was ? 'держит трон' : 'выходит в круг и берёт трон' }
  const picked = blades.find((b) => b.id === selected)

  return (
    <PowerScreen
      kind="blade"
      cls="ln"
      title="Алтарь четырёх клинков"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={open ? (leader === record.was ? 'Холодный меч: вызвать некому' : 'Холодный меч') : 'Меч горяч'}
      tone={open ? 'bad' : hot === data.need ? 'warn' : 'ok'}
      stats={[
        { v: `${hot} из ${blades.length}`, l: `горячих клинков (нужно ${data.need})`, tone: open ? 'bad' : 'ok' },
        { v: blades.find((b) => b.id === record.was)!.heat, l: `мер жара у клинка трона (из ${data.full})` },
        { v: Math.min(...blades.map((b) => b.heat)), l: 'месяцев до остывания самого слабого', tone: 'warn' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 292" role="group" aria-label="Четыре клинка на алтаре: свечение и деления — меры жара" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="292" rx="12" fill="#1c1112" />
          <rect x="14" y="206" width="422" height="22" rx="4" fill="#2e2426" stroke="#6b4a3c" />
          {blades.map((b, i) => {
            const x = 62 + i * 109
            const glow = b.heat / data.full
            const steel = b.heat ? `rgb(255 ${Math.round(200 - glow * 120)} ${Math.round(120 - glow * 90)})` : '#8d97a6'
            return (
              <Hot key={b.id} expanded={selected === b.id} tip={`${b.name}: жар ${b.heat} из ${data.full}`} onClick={() => select(selected === b.id ? null : b.id)}>
                <rect x={x - 52} y="8" width="104" height="276" fill="transparent" />
                {b.heat > 0 && <ellipse cx={x} cy="118" rx={20 + glow * 24} ry={86 + glow * 14} fill="#ff5a28" opacity={0.08 + glow * 0.22} />}
                <path d={`M${x} 36L${x + 9} 56V164H${x - 9}V56Z`} fill={steel} stroke={selected === b.id ? '#fff' : '#33141a'} strokeWidth={selected === b.id ? 2.5 : 1} />
                <rect x={x - 24} y="164" width="48" height="9" rx="3" fill="#c9a23c" />
                <rect x={x - 5} y="173" width="10" height="26" fill="#5a3424" />
                <circle cx={x} cy="203" r="7" fill="#c9a23c" />
                {leader === b.id && <text x={x} y="28" textAnchor="middle" fontSize="21" fill="#ffd45a">♛</text>}
                {Array.from({ length: data.full }, (_, k) => (
                  <rect key={k} x={x - 33 + k * 14} y="235" width="11" height="12" rx="2" fill={k < b.heat ? '#ff6a30' : '#3a2e30'} />
                ))}
                <text x={x} y="265" textAnchor="middle" fontSize="12.5" fontWeight="700" fill={b.color}>{b.name}</text>
                <text x={x} y="280" textAnchor="middle" fontSize="9.5" fill={b.feud ? '#ff9a8a' : '#b8a8a4'}>{b.feud ? 'объявлена месть' : b.heat ? `горяч, мер: ${b.heat}` : 'остыл'}</text>
              </Hot>
            )
          })}
        </svg>
      }
      tap="Нажмите на клинок: чей он и может ли владыка выйти в круг"
      picked={picked && (
        <>
          <h4>Клинок {picked.name}</h4>
          <p>Жар: <b>{picked.heat}</b> из {data.full}. {picked.heat ? `Остынет через ${picked.heat} мес. без добычи.` : 'Холоден: его владыка вызвать никого не вправе.'}</p>
          <p>{picked.id === record.was ? 'Это клинок трона.' : open && picked.heat ? 'Трон открыт: этот владыка вправе выйти в круг.' : 'Пока горячих хватает, вызова не будет.'}</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.lordId)}>{picked.lord} →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Счёт жрецов' }}
      trouble={{
        text: 'Клинок без добычи теряет меру жара каждый месяц. Горячих меньше трёх — трон открыт, и самый горячий чужой владыка выходит в круг Миры насмерть.',
        tone: open ? 'bad' : 'warn',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>У каждого из четырёх городов свой меч. Добыча из набега даёт ему пять мер жара.</li>
            <li>Каждый месяц без добычи снимает одну меру.</li>
            <li>Считаем мечи, в которых осталась хотя бы одна мера. Три или четыре — трон на месте.</li>
            <li>Меньше трёх — в круг выходит владыка самого горячего из чужих мечей. Все чужие холодны — вызывать некому.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: жар 4, 1, 2 и 1. Проходит один месяц — 3, 0, 1 и 0: горячих два. Выходит Балорда, потому что только у неё, кроме столицы, ещё тепло.</p>
          <h4>Что может игрок</h4>
          <p>Устроить или сорвать набег, заключить мир, который оставит чужой клинок без добычи, вскрыть купленных пленных или навести на соперника кровную месть.</p>
        </>
      }
    />
  )
}
