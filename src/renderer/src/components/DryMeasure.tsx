import { useState, type CSSProperties } from 'react'
import { useStore } from '../store'
import { formatDate, yearLength, yearStart, toParts } from '../calendar'
import { resolve } from '../temporal'
import type { EntryFields } from '../types'
import { PowerHead, PowerRules, TrialToggle } from './PowerFrame'
import './dry-measure.css'

const resources = [ 'Вода', 'Корм', 'Обоз' ]
type DryMeasure = NonNullable<EntryFields['dryMeasure']>

export function DryMeasureView({ data, onOpen }: { data: DryMeasure; onOpen: (id: string) => void }) {
  const [lostConvoy, setLostConvoy] = useState(false)
  const [openCistern, setOpenCistern] = useState(false)
  const date = useStore((state) => state.date)
  const world = useStore((state) => state.world)
  const country = world?.states.find((state) => state.id === '8b65576c-5')
  const fields = country ? resolve(country, date) : null
  const historical = world != null && date < world.calendar.present
  const standings = data.clans.map((clan) => {
    const [water, feed, convoy] = clan.supplies
    const stocks = [water + (clan.id === 'stone' && openCistern ? 2 : 0), feed, convoy - (clan.id === data.incumbent && lostConvoy ? 2 : 0)]
    return { ...clan, stocks, strength: Math.min(...stocks) }
  }).sort((a, b) => b.strength - a.strength)
  const strength = standings[0]?.strength
  const contenders = standings.filter((clan) => clan.strength === strength)
  const winning = contenders.find((clan) => clan.id === data.incumbent) ?? (contenders.length === 1 ? contenders[0] : null)
  const calendar = world?.calendar
  const dragos = calendar?.months.findIndex((month) => month.name === 'Драгос') ?? -1
  const countDay = calendar && dragos >= 0
    ? yearStart(calendar, toParts(calendar, date).year) + calendar.months.slice(0, dragos).reduce((days, month) => days + month.days, 0)
    : null
  const scheduledCount = calendar && countDay !== null && date > countDay ? countDay + yearLength(calendar) : countDay
  const scale = Math.max(12, ...standings.flatMap((clan) => clan.stocks))
  const firstPlaceTie = `Лидеров: ${contenders.length}. Общий запас открыт для срочных выдач.`

  return (
    <section className="vl dry-measure">
      <PowerHead
        kind="dryMeasure"
        title="Мера сухого года"
        ruler={fields?.ruler ? { name: fields.ruler, id: fields.rulerId, role: fields.rulerTitle } : null}
        kicker={historical ? 'Договор зимовки' : 'Пробный счёт'}
        headline={historical ? 'Сильнее тот, кто обеспечит больше дворов' : winning ? winning.name : 'Повторный счёт через 30 дней'}
        sub={historical ? 'Устав действует с 973 года.' : winning ? `Гарантировано сотен дворов: ${winning.strength}` : firstPlaceTie}
        onOpen={onOpen}
      />
      {!historical && (
        <>
          <div className="dry-measure__controls" role="group" aria-label="Условия пробного счёта">
            <TrialToggle className="dry-measure__toggle" label="Срыв обоза Клыка" pressed={lostConvoy} onClick={() => setLostConvoy((value) => !value)} />
            <TrialToggle className="dry-measure__toggle" label="Открыть цистерну Камня" pressed={openCistern} onClick={() => setOpenCistern((value) => !value)} />
          </div>
          <div className="dry-measure__standings" aria-label="Запасы по кланам">
            {standings.map((clan) => (
              <article key={clan.id} className={clan.id === winning?.id ? 'dry-measure__clan dry-measure__clan--winner' : 'dry-measure__clan'} style={{ '--clan': clan.color } as CSSProperties}>
                <header>
                  <button type="button" onClick={() => onOpen(clan.entryId)}>{clan.name}</button>
                  <span>{clan.seat}</span>
                  <strong aria-label={`Гарантированная мера: ${clan.strength}`}>{clan.strength}</strong>
                </header>
                <ul>
                  {clan.stocks.map((stock, i) => (
                    <li key={resources[i]} className={stock === clan.strength ? 'dry-measure__stock--limit' : ''}>
                      <span>{resources[i]}</span>
                      <span className="dry-measure__bar" aria-hidden="true"><i style={{ width: `${stock / scale * 100}%` }} /></span>
                      <strong>{stock}</strong>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <p className="dry-measure__note" aria-live="polite">{winning?.id === data.incumbent ? `${winning.name} сохраняет Печать табора.` : winning ? `${winning.name} получает Печать табора и назначает Первого клыка.` : 'Печать на хранении. До нового счёта кланы снабжают местные караулы по своим книгам.'}
            {!winning && scheduledCount !== null && calendar && <> Следующий счёт · {formatDate(calendar, scheduledCount + 30)}.</>}
          </p>
        </>
      )}
      <PowerRules rules={[
        'Воду, корм и обоз считают в сотнях дворов. Выделенная короткая полоса показывает предел клана.',
        'В первый день Драгоса клан с наибольшей мерой получает общий резерв и право созвать табор.',
        'При равенстве сохраняет полномочия прежний клан, если он среди лидеров. Если прежний клан уступил и первое место делят несколько кланов, печать оставляют на хранении. Счёт повторяют каждые 30 дней до единственного победителя.',
        'Местные караулы остаются у их кланов при любом результате.',
      ]} />
    </section>
  )
}
