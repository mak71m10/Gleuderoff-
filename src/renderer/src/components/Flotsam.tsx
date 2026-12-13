import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface FlotsamTrial { id: string; label: string; why: string; court?: boolean; set?: Record<number, string> }
interface FlotsamRecord { year: number; date: number; marks: string; holder: string; note: string; ruler: string; rulerId: string; trials?: FlotsamTrial[] }

export interface FlotsamData {
  threshold: number
  stretches: { province: number; name: string; weight: number }[]
  clans: { key: string; name: string; entryId: string; leaderId: string; color: string }[]
  records: FlotsamRecord[]
  rules: string[]
}

/** Знак на берегу: «w» держит выброс, «w>s» — знак w оспаривает знак s, «-» — знак смыт. Старший Берега — клан с наибольшим весом, не меньше порога. */
export function weighShore(data: FlotsamData, year: number, trials: FlotsamTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const marks = record.marks.split(',')
  for (const t of trials) for (const [province, mark] of Object.entries(t.set ?? {})) {
    const i = data.stretches.findIndex((s) => s.province === Number(province))
    if (i >= 0) marks[i] = mark
  }
  const court = trials.some((t) => t.court)
  const holders = marks.map((m) => {
    const [first, second] = m.split('>')
    return court && second ? second : first
  })
  const score: Record<string, number> = Object.fromEntries(data.clans.map((c) => [c.key, 0]))
  holders.forEach((h, i) => { if (h in score) score[h] += data.stretches[i].weight })
  const best = Math.max(...Object.values(score))
  const top = data.clans.filter((c) => score[c.key] === best)
  const leader = best < data.threshold ? null : top.length === 1 ? top[0] : top.find((c) => c.key === record.holder) ?? null
  return { record, marks, holders, score, leader, best }
}

export function FlotsamView({ data, onOpen }: { data: FlotsamData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <FlotsamSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function FlotsamSheet({ data, date, onOpen }: { data: FlotsamData; date: number; onOpen: (id: string) => void }) {
  const world = useStore((state) => state.world)
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [picked, pick] = useState<number | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { marks, holders, score, leader, best } = weighShore(data, record.year, active)
  const nameOf = (id: string) => world?.entries.find((e) => e.id === id)?.base.name ?? ''
  const clan = (key: string) => data.clans.find((c) => c.key === key)
  const total = data.stretches.reduce((s, x) => s + x.weight, 0)
  const change = (next: number) => { setIndex(next); pick(null); setOn([]) }
  const w = 36
  const stretch = picked == null ? null : data.stretches[picked]

  return (
    <PowerScreen
      kind="flotsam"
      cls="orb-kz"
      title="Береговой круг Ругхулмара"
      ruler={leader ? (leader.key === record.holder ? { id: record.rulerId, name: record.ruler, role: `Старший Берега · ${leader.name}` } : { id: leader.leaderId, name: nameOf(leader.leaderId), role: `Старший Берега · ${leader.name}` }) : { id: '', name: 'Пустой берег', role: 'Выброс делят поровну' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={leader ? `Берег держит «${leader.name}»` : 'Пустой берег'}
      tone={leader ? (best < data.threshold + 4 ? 'warn' : 'ok') : 'bad'}
      stats={[
        { v: best, l: `частей у сильнейшего из ${total}` },
        { v: data.threshold, l: 'нужно Старшему Берега' },
        { v: marks.filter((m) => m === '-').length, l: 'берегов без знака', tone: marks.includes('-') ? 'warn' : 'ok' },
      ]}
      min={430}
      picture={
        <svg viewBox="0 0 440 280" role="group" aria-label="Одиннадцать береговых стоянок: высота — вес выброса, флажок — чей знак стоит" style={{ display: 'block', width: '100%', maxHeight: 'min(460px, 85vh)' }}>
          <rect width="440" height="280" rx="12" fill="#12202a" />
          <rect y="210" width="440" height="70" rx="0" fill="#1a3a4a" />
          {data.stretches.map((s, i) => {
            const x = 14 + i * (w + 0.5)
            const [first, second] = marks[i].split('>')
            const h = s.weight * 14
            const color = (k: string) => clan(k)?.color ?? '#555'
            return (
              <Hot key={s.province} expanded={picked === i} tip={`${s.name}: вес ${s.weight}, знак ${clan(holders[i])?.name ?? 'смыт'}`} onClick={() => pick(picked === i ? null : i)}>
                <rect x={x} y={210 - h} width={w - 4} height={h} fill={color(holders[i] ?? first)} opacity={marks[i] === '-' ? 0.2 : 0.85} stroke={picked === i ? '#fff' : '#0a141a'} strokeWidth="2" />
                <text x={x + (w - 4) / 2} y={210 - h + 14} textAnchor="middle" fontSize="12" fontWeight="800" fill="#10181e">{s.weight}</text>
                {marks[i] !== '-' && <path d={`M${x + 6} ${204 - h}v-26l16 7l-16 7`} fill={color(first)} stroke="#e8e0c0" strokeWidth="1.5" strokeDasharray={second ? '3 2' : undefined} />}
                {second && <path d={`M${x + 24} ${204 - h}v-18l-12 5l12 5`} fill={color(second)} stroke="#e8e0c0" strokeWidth="1" />}
                <text x={x + (w - 4) / 2} y={226} textAnchor="middle" fontSize="7.5" fill="#b8d0d8" transform={`rotate(40 ${x + (w - 4) / 2} 226)`}>{s.name}</text>
              </Hot>
            )
          })}
          {data.clans.map((c, i) => {
            const y = 14 + i * 8
            return <rect key={c.key} x={14} y={y} width={score[c.key] * 6} height="6" fill={c.color} opacity="0.9" />
          })}
          <path d={`M${14 + data.threshold * 6} 8v38`} stroke="#fff" strokeWidth="1.5" strokeDasharray="3 3" />
          <text x={18 + data.threshold * 6} y="22" fontSize="9" fill="#e8e0c0">порог {data.threshold}</text>
        </svg>
      }
      tap="Нажмите на берег: кому достанется выброс. Полоски вверху — вес каждого клана"
      picked={stretch && (
        <>
          <h4>{stretch.name}</h4>
          <p>Выброс весит {stretch.weight} из {total} частей. Знак: {marks[picked!].includes('>') ? `${clan(marks[picked!].split('>')[0])?.name} (оспаривает ${clan(marks[picked!].split('>')[1])?.name})` : marks[picked!] === '-' ? 'смыт, выброс общий' : clan(marks[picked!])?.name}.</p>
        </>
      )}
      onUnpick={() => pick(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Осенний счёт' }}
      trouble={{
        text: `Если ни у кого нет ${data.threshold} частей из ${total}, берег пуст: выброс делят поровну, а Старшего нет до следующего прилива.`,
        tone: leader ? 'mute' : 'bad',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((v) => v !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Одиннадцать берегов приносят добычу; вес каждого записан в Береговой книге.</li>
            <li>Выброс принадлежит клану, чей знак стоит на берегу раньше; спорные решает Приливный суд.</li>
            <li>Старший Берега — клан с наибольшим весом, но не меньше восемнадцати частей из сорока восьми.</li>
          </ol>
          <h4>Пример</h4>
          <p>В 1010 году у Хроги двадцать три части. Если Приливный суд отдаст два спорных знака, у неё останется двенадцать, а у Брогаша станет двадцать.</p>
          <h4>Что может игрок</h4>
          <p>Поставить знак раньше, оспорить знак соперника, найти свидетелей первого касания, раскрыть подлог.</p>
        </>
      }
    />
  )
}
