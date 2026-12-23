import { Emblem } from './Herald'
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import type { Entry } from '../types'
import { PowerScreen } from './PowerScreen'
import { PLAYER } from '../player/full'

type Data = NonNullable<Entry['base']['anvil']>

/**
 * «Целые клейма» Окрупии: стена мастеров, у каждого — по засечке на целую вещь (реликварий Тейбера — золотой плиткой).
 * «Проба на наковальне» показывает, что будет, если партия этого года лопнет; ползунок — пересчёты капитула.
 */
export function AnvilView({ data, onOpen }: { data: Data; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  const [i, setI] = useState(data.years.length - 1)
  const [broke, setBroke] = useState<string | null>(null)
  const y = data.years[i]
  const rows = y.masters.map((m) => ({ ...m, now: m.id === broke ? m.works - m.lot : m.works })).sort((a, b) => b.now - a.now)
  const total = rows.reduce((s, m) => s + m.now, 0)
  const cold = y.cold || rows.every((m) => m.now < data.cold)
  // при равенстве или пробе первый — по счёту; в холодный горн назначает архиепископ
  const head = !broke ? rows.find((m) => m.id === y.head)! : rows[0]
  const top = Math.max(...rows.map((m) => m.works), data.cold + 5)
  const half = Math.floor(total / 2) + 1
  return (
    <PowerScreen wide kind="anvil" cls="anv" onOpen={onOpen} rules={data.rules}
      ruler={{ id: head.id, name: head.name, role: cold ? 'Назначен архиепископом' : 'Мастер Горна' }}
      why={cold ? `Горн холодный: ни у кого нет ${data.cold} целых клейм, и мастера назначает архиепископ.` : broke ? 'Пробный расклад: партия года лопнула, и первым становится тот, у кого теперь больше целых клейм.' : 'Голос мастера — это его клеймёные вещи, которые ещё целы: у кого их больше, тот и Мастер Горна.'}
      status={cold ? 'Холодный горн' : head.now > total / 2 ? 'Один держит капитул' : 'Горн горит'} tone={cold ? 'bad' : broke ? 'warn' : 'ok'}
      stats={[
        { v: head.now, l: `целых клейм у первого, ${y.year} г.` },
        { v: half, l: `половина капитула (всего ${total})`, tone: head.now >= half ? 'ok' : undefined },
        { v: data.cold, l: 'черта холодного горна' }
      ]}
      min={0}
      tap="«Проба» — что будет, если партия года лопнет; портрет — карточка мастера"
      picture={
    <div className="anv-wall">
      {rows.map((m) => {
        const relic = y.relic === m.id
        const own = m.now - (relic ? data.relic : 0)
        return (
          <div key={m.id} className={`anv-row ${m.id === head.id && !(cold && broke) ? 'head' : ''} ${m.id === broke ? 'broke' : ''}`}>
            <button type="button" className="anv-who" onClick={() => onOpen(m.id)} title="Открыть карточку">
              {img.get(m.id) ? <img src={assetUrl(img.get(m.id)!)} alt="" /> : <i>{m.name[0]}</i>}
              <span>{m.name}</span>
            </button>
            <div className="anv-marks">
              <div className="anv-line" style={{ left: `${(data.cold / top) * 100}%` }} />
              {relic && <div className="anv-relic" style={{ width: `${(data.relic / top) * 100}%` }} title="Реликварий Тейбера: 50 клейм">реликварий {data.relic}</div>}
              <div className="anv-blades" style={{ width: `${(Math.max(0, own) / top) * 100}%` }} />
              {m.id === broke && <div className="anv-cracked" style={{ width: `${(m.lot / top) * 100}%` }} title="лопнувшая партия" />}
            </div>
            <b className="anv-num">{m.now}</b>
              {!PLAYER && <button type="button" className={`vl2-btn anv-proof${broke === m.id ? ' on' : ''}`} onClick={() => setBroke(broke === m.id ? null : m.id)} disabled={!m.lot} title={`Проба: если лопнет партия года (${m.lot})`}>{broke === m.id ? 'Вернуть' : <><Emblem name="hammer" /> Проба</>}</button>}
          </div>
        )
      })}
      <p className="anv-cap"><span className="anv-dash" /> черта {data.cold} — ниже неё у всех горн холодный</p>
    </div>
      }
      year={{ label: 'Пересчёт', min: 0, max: data.years.length - 1, value: i, onChange: (v) => { setI(v); setBroke(null) }, now: y.year, from: data.years[0].year, to: data.years[data.years.length - 1].year }}
      trouble={{
        tone: cold ? 'bad' : broke ? 'warn' : undefined,
        text: `Лопнула вещь — её клейма пропали, и первый может смениться. Ни у кого нет ${data.cold} целых — горн гаснет.`,
        children: (
      <p className="anv-note">{broke ? `Если партия года лопнет под молотом Магнуса, мастер потеряет ${rows.find((m) => m.id === broke)!.lot} клейм.` : y.note}</p>
        )
      }}
    />
  )
}
