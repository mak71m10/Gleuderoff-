import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface PriceHouse { id: string; name: string; color: string; entryId: string; crown: boolean }
interface PriceFief { id: string; name: string; province: number }
interface PriceTrial {
  id: string
  label: string
  why: string
  cash?: { house: string; delta: number }[]
  raise?: { fief: string; price: number }[]
  buy?: { fief: string; house: string }[]
}
interface PriceRecord {
  year: number
  date: number
  /** хозяева и цены — по порядку fiefs; монета домов — в тысячах лир */
  owners: string[]
  prices: number[]
  cash: Record<string, number>
  king: string
  kingId: string
  house: string
  note: string
  trials?: PriceTrial[]
}

export interface PriceBookData {
  houses: PriceHouse[]
  fiefs: PriceFief[]
  records: PriceRecord[]
  rules: string[]
}

/** Десятина — десятая часть суммы названных цен */
const tithe = (sum: number) => sum / 10

/** Сначала монета, потом новые цены, потом выкупы; жезл — самой большой оплаченной сумме */
export function evaluatePrices(data: PriceBookData, year: number, trials: PriceTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const fiefs = data.fiefs.map((f, i) => ({ ...f, house: record.owners[i], price: record.prices[i] }))
  const cash: Record<string, number> = Object.fromEntries(data.houses.map((h) => [h.id, record.cash[h.id] ?? 0]))
  const fief = (id: string) => fiefs.find((f) => f.id === id)!
  const failed: string[] = []
  for (const t of trials) for (const c of t.cash ?? []) cash[c.house] += c.delta
  for (const t of trials) for (const r of t.raise ?? []) fief(r.fief).price = r.price
  for (const t of trials) {
    for (const b of t.buy ?? []) {
      const f = fief(b.fief)
      if (f.house === b.house) continue
      if (cash[b.house] < f.price) { failed.push(t.id); continue }
      cash[b.house] -= f.price
      cash[f.house] += f.price
      f.house = b.house
    }
  }
  const rows = data.houses.map((h) => {
    const sum = fiefs.filter((f) => f.house === h.id).reduce((total, f) => total + f.price, 0)
    return { house: h.id, crown: h.crown, sum, tax: tithe(sum), cash: cash[h.id], paid: cash[h.id] >= tithe(sum) }
  })
  const leader = rows
    .filter((r) => r.crown && r.sum > 0 && r.paid)
    .sort((a, b) => b.sum - a.sum || Number(b.house === record.house) - Number(a.house === record.house))[0] ?? null
  return { fiefs, rows, leader, failed }
}

const FLOOR = 222
const TALL = 190

export function PriceBookView({ data, onOpen }: { data: PriceBookData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <PriceSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function PriceSheet({ data, date, onOpen }: { data: PriceBookData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { fiefs, rows, leader, failed } = evaluatePrices(data, record.year, active)
  const house = (id: string) => data.houses.find((h) => h.id === id)!
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const shown = rows.filter((r) => r.crown || r.sum > 0)
  const step = 450 / shown.length
  const scale = TALL / Math.max(...shown.map((r) => r.sum), 270)
  const top = [...rows].sort((a, b) => b.sum - a.sum)[0]
  // пока ничего не переключено, имя вице-короля — из летописи
  const keeper = leader && !active.length
    ? { id: record.kingId, name: record.king, role: 'Вице-король по Книге Цен' }
    : leader
      ? { id: house(leader.house).entryId, name: `Дом ${house(leader.house).name}`, role: 'берёт жезл вице-короля' }
      : { id: '', name: 'Счётная палата', role: 'Пустой стол' }
  const picked = selected ? fiefs.find((f) => f.id === selected) : undefined
  const buyers = picked ? rows.filter((r) => r.house !== picked.house && r.crown && r.cash >= picked.price) : []
  const leadRow = leader ?? top
  const broke = active.filter((t) => failed.includes(t.id))

  return (
    <PowerScreen
      kind="priceBook"
      cls="nr"
      title="Палата Цен в Монико"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length
        ? <>{active.map((t) => t.why).join(' ')}{broke.length > 0 && ` Не вышло: ${broke.map((t) => `«${t.label}»`).join(', ')} — монеты не хватает.`}</>
        : record.note}
      status={leader ? (top.house === leader.house ? 'Десятина внесена' : 'Первый не заплатил') : 'Пустой стол'}
      tone={leader ? (top.house === leader.house ? 'ok' : 'warn') : 'bad'}
      stats={[
        { v: leadRow.sum, l: 'тысяч лир — сумма цен правящего дома' },
        { v: leadRow.tax, l: 'десятина, которую он должен' },
        { v: leadRow.cash, l: 'монеты в его сундуке', tone: leadRow.cash - leadRow.tax < 5 ? 'warn' : 'ok' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 292" role="group" aria-label="Стопки вотчин по домам: высота — названная цена" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="292" rx="12" fill="#17202b" />
          <path d={`M6 ${FLOOR}H444`} stroke="#c7a95c" strokeWidth="2" />
          {shown.map((row, i) => {
            const h = house(row.house)
            const x = i * step + step / 2
            const w = Math.min(60, step - 10)
            let y = FLOOR
            return (
              <g key={row.house}>
                {fiefs.filter((f) => f.house === row.house).map((f) => {
                  const height = f.price * scale
                  y -= height
                  const at = y
                  return (
                    <Hot key={f.id} expanded={selected === f.id} tip={`${f.name}: ${f.price} тысяч`} onClick={() => select(selected === f.id ? null : f.id)}>
                      <rect x={x - w / 2} y={at} width={w} height={Math.max(2, height - 1.5)} rx="2" fill={h.color} stroke={selected === f.id ? '#fff' : '#0d1219'} strokeWidth={selected === f.id ? 2 : 1} />
                      {height >= 11 && <text x={x} y={at + height / 2 + 3} textAnchor="middle" fontSize="8.5" fill="#101418">{f.name} {f.price}</text>}
                    </Hot>
                  )
                })}
                <text x={x} y={y - 5} textAnchor="middle" fontSize="11" fontWeight="700" fill="#f1e6c8">{row.sum || '—'}</text>
                {leader?.house === row.house && <text x={x} y={y - 18} textAnchor="middle" fontSize="17" fill="#ffd45a">♛</text>}
                <text x={x} y={FLOOR + 15} textAnchor="middle" fontSize="10.5" fill={h.color}>{h.name}</text>
                <text x={x} y={FLOOR + 33} textAnchor="middle" fontSize="9" fill="#b9c2cf">десятина {row.tax}</text>
                <rect x={x - w / 2} y={FLOOR + 40} width={w} height="18" rx="9" fill={row.paid ? '#25482f' : '#5a2323'} stroke={row.paid ? '#7fc78f' : '#e07a6a'} />
                <text x={x} y={FLOOR + 52.5} textAnchor="middle" fontSize="9" fill="#f4eee0">в сундуке {row.cash}</text>
              </g>
            )
          })}
        </svg>
      }
      tap="Нажмите на вотчину: за сколько и кто может её выкупить"
      picked={picked && (
        <>
          <h4>{picked.name}</h4>
          <p>Хозяин: <b>{house(picked.house).name}</b>. Названная цена — <b>{picked.price}</b> тысяч лир, десятина с неё — {tithe(picked.price)}.</p>
          <p>{buyers.length
            ? <>Положить цену на стол сейчас могут: {buyers.map((r) => house(r.house).name).join(', ')}.</>
            : 'Такой монеты сейчас нет ни у кого из домов.'}</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(house(picked.house).entryId)}>{house(picked.house).crown ? `Дом ${house(picked.house).name}` : house(picked.house).name} →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'День Цены' }}
      trouble={{
        text: 'Не внесённая десятина отнимает жезл без единого удара. Если не внёс никто — Пустой стол: Счётная палата держит порядок, но не воюет и не чеканит монету.',
        tone: leader ? 'mute' : 'warn',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Король уплыл, его кресло пусто. Жезл вице-короля держит глава дома, у которого самая большая сумма цен и чья десятина внесена сполна. Никто не внёс — решает Счётная палата.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>В День Цены каждый дом сам называет цену каждой своей вотчины.</li>
            <li>Складываем цены вотчин дома — это его сумма.</li>
            <li>Десятая часть суммы — десятина. Её кладут монетой.</li>
            <li>Любой дом, у которого хватает монеты, может выкупить чужую вотчину по названной цене.</li>
            <li>Среди заплативших берём самую большую сумму — этот дом и получает жезл. Равенство оставляет прежнего.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: у Кастельмаре Монико 120, Ортьеро 40 и Фьорико 20 — всего 180, десятина 18, в сундуке 20. Барбьери кладут на стол 40 за Ортьеро: у Кастельмаре остаётся 140, у Барбьери становится 150 + 40 = 190. Их десятина 19, а в сундуке после выкупа 50 — жезл переходит к ним.</p>
          <h4>Что может игрок</h4>
          <p>Назвать свою цену выше и платить больше, выкупить чужую землю, ссудить монету тому, кому не хватает на десятину, разорить соперника перед Днём, подсмотреть чужие объявления или помочь крестьянам вспомнить статью о молчании.</p>
        </>
      }
    />
  )
}
