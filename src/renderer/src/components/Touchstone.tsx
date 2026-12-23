import { Seal } from './Herald'
import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface TsKingdom { id: string; name: string; color: string; king: string; entryId: string }
interface TsFair { name: string; need: number; place: number }
interface TsTrial { id: string; label: string; why: string; delta: Record<string, number> }
interface TsRecord {
  year: number
  date: number
  proba: Record<string, number>
  holder: string
  holderId: string
  note: string
  trials?: TsTrial[]
}

export interface TouchstoneData {
  kingdoms: TsKingdom[]
  fairs: TsFair[]
  /** Год Камня: проба Старшего ниже min; «чёрный грош»: проба ниже black */
  stone: { min: number; black: number }
  assayer: { name: string; entryId: string }
  records: TsRecord[]
  rules: string[]
}

/** Монету берут на ярмарке, если проба не ниже порога. Старший — у кого монету берут на большем числе ярмарок; при равенстве выше проба, затем старшинство. */
export function evaluateTouchstone(data: TouchstoneData, record: TsRecord, trials: TsTrial[] = []) {
  const rows = data.kingdoms.map((k, order) => {
    const proba = Math.max(0, Math.min(100, trials.reduce((sum, t) => sum + (t.delta[k.id] ?? 0), record.proba[k.id] ?? 0)))
    const accepted = data.fairs.filter((f) => f.need <= proba)
    return { ...k, order, proba, reach: accepted.length, black: proba < data.stone.black }
  })
  const senior = rows.reduce((best, r) => (r.reach > best.reach || (r.reach === best.reach && r.proba > best.proba) ? r : best), rows[0])
  return { rows, senior, stoneYear: senior.proba < data.stone.min }
}

export function TouchstoneView({ data, onOpen }: { data: TouchstoneData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <TouchstoneSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const X0 = 112
const X1 = 428
const px = (p: number) => X0 + ((Math.max(50, Math.min(100, p)) - 50) / 50) * (X1 - X0)

function TouchstoneSheet({ data, date, onOpen }: { data: TouchstoneData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateTouchstone(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const picked = selected ? r.rows.find((row) => row.id === selected) : undefined
  const shown = picked ?? r.senior
  const keeper = !active.length
    ? { id: record.holderId, name: record.holder, role: r.stoneYear ? 'Год Камня: правит Пробирщик' : 'Старший король' }
    : r.stoneYear
      ? { id: data.assayer.entryId, name: data.assayer.name, role: 'Год Камня: правит Пробирщик' }
      : { id: r.senior.entryId, name: r.senior.king, role: 'Старший король' }

  return (
    <PowerScreen
      kind="touchstone"
      cls="tst"
      title="Пробирный камень Пьетароны"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={r.stoneYear ? 'Год Камня' : 'Ярмарки торгуют'}
      tone={r.stoneYear ? 'bad' : r.senior.proba < data.stone.min + 10 ? 'warn' : 'ok'}
      stats={[
        { v: r.senior.reach, l: `ярмарок из ${data.fairs.length} берут Старшую монету`, tone: r.stoneYear ? 'bad' : 'ok' },
        { v: r.senior.proba, l: `проба Старшей монеты (ниже ${data.stone.min} — Год Камня)`, tone: r.stoneYear ? 'bad' : r.senior.proba < data.stone.min + 10 ? 'warn' : 'ok' },
        { v: r.rows.filter((row) => row.black).length, l: `«чёрных грошей» (проба ниже ${data.stone.black})`, tone: r.rows.some((row) => row.black) ? 'warn' : 'mute' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 330" role="group" aria-label="Пробы монет пяти королевств и двенадцать ярмарок" style={{ display: 'block', width: '100%', maxHeight: 'min(460px, 85vh)' }}>
          <rect width="450" height="330" rx="12" fill="#17181c" />
          <text x="20" y="22" fontSize="11" fill="#e8dcc0">Полоса монеты на камне: чем дальше вправо, тем чище серебро</text>
          {data.fairs.map((f, i) => (
            <g key={f.name}>
              <line x1={px(f.need)} x2={px(f.need)} y1="30" y2="212" stroke={f.need <= shown.proba ? '#d8d0b0' : '#4a4a52'} strokeDasharray="2 3" />
              <text x={px(f.need)} y="226" fontSize="8" textAnchor="middle" fill={f.need <= shown.proba ? '#f4ecd0' : '#7a7a86'}>{f.need}</text>
              <rect x={px(f.need) - 11} y="232" width="22" height="22" rx="4" fill={f.need <= shown.proba ? shown.color : '#26262c'} stroke="#0e0e12" />
              <text x={px(f.need)} y="247" fontSize="9" textAnchor="middle" fill={f.need <= shown.proba ? '#101010' : '#6a6a74'}>{i + 1}</text>
            </g>
          ))}
          {r.rows.map((row, i) => {
            const y = 38 + i * 34
            const on1 = selected === row.id
            return (
              <Hot key={row.id} expanded={on1} tip={`${row.name}: проба ${row.proba}, ярмарок ${row.reach}`} onClick={() => select(on1 ? null : row.id)}>
                <rect x="10" y={y - 4} width="430" height="28" rx="8" fill="#202026" stroke={on1 ? '#fff' : '#33333c'} strokeWidth={on1 ? 2 : 1} />
                <text x="20" y={y + 14} fontSize="11" fontWeight="700" fill={row.color}>{row.name}</text>
                <rect x={X0} y={y + 3} width={Math.max(2, px(row.proba) - X0)} height="12" rx="6" fill={row.color} opacity={row.black ? 0.45 : 1} />
                <circle cx={px(row.proba)} cy={y + 9} r="3.5" fill="#fff" />
                {row.black && <text x={px(row.proba) + 8} y={y + 13} fontSize="9" fill="#e07a6a">чёрный грош</text>}
                {row.id === r.senior.id && !r.stoneYear && <Seal name="crown" x={423} y={y + 10} size={14} />}
              </Hot>
            )
          })}
          <text x="20" y="276" fontSize="11" fill="#e8dcc0">Ярмарки Красного тракта (порог пробы) — светятся те, что берут монету: {shown.name}</text>
          <text x="20" y="298" fontSize="10" fill="#9a9aa6">{data.fairs.map((f, i) => `${i + 1} ${f.name}`).slice(0, 6).join(' · ')}</text>
          <text x="20" y="312" fontSize="10" fill="#9a9aa6">{data.fairs.map((f, i) => `${i + 1} ${f.name}`).slice(6).join(' · ')}</text>
        </svg>
      }
      tap="Нажмите на королевство: чья монета, на скольких ярмарках её берут"
      picked={picked && (
        <>
          <h4>{picked.name}</h4>
          <p>Король <b>{picked.king}</b>. Проба по камню <b>{picked.proba}</b>, монету берут на <b>{picked.reach}</b> ярмарках из {data.fairs.length}{picked.black ? ' — это чёрный грош: её не берёт никто' : ''}.</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.entryId)}>{picked.king} →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Большая ярмарка' }}
      trouble={{
        text: `Проба Старшей монеты ниже ${data.stone.min} — Год Камня: ярмарки закрыты, короли не чеканят, общий двор ведёт Пробирщик.`,
        tone: r.stoneYear ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Пять королей чеканят монету, но решает не объявленная проба, а полоса на Пробирном камне Пьетароны. Старший король — тот, чью монету берут на большем числе из двенадцати ярмарок.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Раз в год Пробирщик чертит монету каждого двора на камне и сверяет с двенадцатью иглами.</li>
            <li>У каждой ярмарки свой порог: от шестидесяти до девяноста пяти. Монета проходит, если проба не ниже порога.</li>
            <li>Старший — тот, у кого проходит больше ярмарок; при равенстве выше проба, затем старшинство.</li>
            <li>Проба Старшего ниже семидесяти — Год Камня. Ниже шестидесяти — чёрный грош, монету не берёт никто.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: проба Лучелеллы — 86, её берут на восьми ярмарках из двенадцати, у Сиенарате — 82 и шесть ярмарок. Если плакировка Лучелеллы вскроется и проба упадёт до 74, Старшей станет монета Сиенарате.</p>
          <h4>Что может игрок</h4>
          <p>Приказать чеканить чище или хуже, подкупить судью ярмарок, достать новую плиту для Камня, договориться с Йотой о серебре или сорвать Год Камня сменой Старшего.</p>
        </>
      }
    />
  )
}
