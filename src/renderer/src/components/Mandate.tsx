import { useState, type CSSProperties } from 'react'
import { useStore } from '../store'
import { resolve } from '../temporal'
import type { EntryFields } from '../types'
import { PowerHead, PowerRules, TrialToggle } from './PowerFrame'
import './mandate.css'

type Mandate = NonNullable<EntryFields['mandate']>

export function MandateView({ data, onOpen }: { data: Mandate; onOpen: (id: string) => void }) {
  const [delayedRoutes, setDelayedRoutes] = useState<string[]>([])
  const date = useStore((state) => state.date)
  const world = useStore((state) => state.world)
  const country = world?.states.find((state) => state.id === '71ef8bad-1')
  const fields = country ? resolve(country, date) : null
  const historical = world != null && date < world.calendar.present
  const routes = data.routes.map((route) => {
    const arrival = route.arrived + (delayedRoutes.includes(route.id) ? 7 : 0)
    const onTime = route.matches && arrival <= data.deadline
    return { ...route, arrival, onTime, strikes: onTime ? 0 : route.failures + 1 }
  })
  const suspended = routes.some((route) => route.strikes >= data.failuresToSuspend)
  const canTakeOffice = routes.every((route) => route.onTime)
  const ready = routes.filter((route) => route.onTime).length
  const endDay = Math.ceil(Math.max(data.deadline + 7, ...routes.map((route) => route.arrival)) / 5) * 5
  const position = (day: number) => `${day / endDay * 100}%`

  const toggleDelay = (id: string) => setDelayedRoutes((previous) => previous.includes(id) ? previous.filter((route) => route !== id) : [...previous, id])

  return (
    <section className="vl mandate-power">
      <PowerHead
        kind="mandate"
        title="Канцелярия встречной марки"
        ruler={fields?.ruler ? { name: fields.ruler, id: fields.rulerId, role: fields.rulerTitle } : null}
        kicker={historical ? 'Устав трёх служб' : 'Пробная сверка'}
        headline={historical ? 'Полномочие через исполнение' : suspended ? 'Междуслужье' : 'Общий сбор доступен'}
        sub={historical ? 'Устав действует с 980 года.' : `${ready} из ${routes.length} служб сошлись к ${data.deadline}-му дню.`}
        tone={!historical && suspended ? 'bad' : 'ok'}
        onOpen={onOpen}
      />
      {!historical && (
        <>
          <div className="mandate-power__intro">
            <p>Проверьте, как задержка гонца меняет право на общий сбор.</p>
            <button type="button" className="mandate-power__action" onClick={() => delayedRoutes.length > 0 && setDelayedRoutes([])} aria-disabled={!delayedRoutes.length}>Сбросить задержки</button>
          </div>
          <ul className="mandate-power__routes">
            {routes.map((route) => (
              <li key={route.id} className={route.onTime ? '' : 'mandate-power__route--late'}>
                <div className="mandate-power__tally" aria-hidden="true"><i /><i /></div>
                <div className="mandate-power__route-info">
                  <h4>{route.name}</h4>
                  <p>{route.seat} · {route.duty}</p>
                  <button type="button" className="mandate-power__person" onClick={() => onOpen(route.steward)}>{route.official}</button>
                </div>
                <div className="mandate-power__result">
                  <p role="status"><strong>{route.matches ? route.onTime ? 'Сверено' : 'Просрочено' : 'Корешки расходятся'}</strong><span>День {route.arrival} · провалы подряд {route.strikes}</span></p>
                  <div className="mandate-power__timeline" aria-hidden="true" style={{ '--arrival': position(route.arrival), '--deadline': position(data.deadline) } as CSSProperties}>
                    <span className="mandate-power__progress" />
                    <span className="mandate-power__deadline" />
                    <span className="mandate-power__arrival" />
                  </div>
                  <div className="mandate-power__axis"><span>Старт</span><span>Срок · {data.deadline}</span><span>{endDay}-й день</span></div>
                </div>
                <TrialToggle className="mandate-power__action" label="Задержка на 7 дней" context={route.name} pressed={delayedRoutes.includes(route.id)} onClick={() => toggleDelay(route.id)} />
              </li>
            ))}
          </ul>
          <p className="mandate-power__note" aria-live="polite">{suspended ? 'Общий сбор и выдача из общей казны прекращаются. Округа своими силами держат караулы и выдают запасы.' : canTakeOffice ? 'Полная сверка даёт кандидату право вступить в должность, если он принял прежние обязательства.' : 'Хранитель ведёт общий сбор. Кандидату для вступления предстоит закрыть все три службы.'}</p>
        </>
      )}
      <PowerRules rules={[
        `Срок длится ${data.termDays} дней. Корешки должны совпасть и прибыть не позднее ${data.deadline}-го дня.`,
        'У отправителя и независимого хранителя разные половины отметки. Почта возвращает отметку получателя.',
        'Кандидат принимает долги предшественника и первым исполняет все три договора в одном сроке.',
        'Два провала подряд одной службы открывают междуслужье. Успешная сверка обнуляет счёт её провалов.',
      ]} />
    </section>
  )
}
