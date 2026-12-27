import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { useBack } from '../back'
import { kinds, knownTo, learned, lineName, marks, sectionOf, shortBenefit, tierName, type Attainment, type CountryTree, type Knowledge, type Status } from '../techTree'
import { SPROUT, settled, studyCost, studyDays } from '../techGrowth'
import { GOOD, fmtMarks, journalAdd } from '../economy'
import { studyDiscount, studySupplies } from '../ventureActions'
import { CRAFTS, PROJECTS } from '../ventures'
import { ARMS, KIT, PARTS, partFor } from '../military'
import { boonText } from '../invent'
import { formatDate, toParts } from '../calendar'
import { Invent, STUDY_SLOTS } from './Invent'

export type Partner = { name: string; tree: CountryTree }

export function Stamp({ info, ready, answer }: { info?: Attainment; ready?: boolean; answer?: boolean }) {
  const state = learned(info) ? 'Есть' : info?.s === 'осваивают' ? 'Осваивают' : ready ? 'Можно изучить' : 'Нет'
  const path = { 'Есть': marks.знают[1], 'Осваивают': 'M4 2h8M4 14h8M5 2v3l6 6v3M11 2v3l-6 6v3',
    'Можно изучить': 'M3 8h10M8 3v10', 'Нет': 'M3 8h10' }[state]
  return <span className="kt-stamp" data-state={state}>
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d={path} /></svg>
    {answer && (ready || state === 'Осваивают') && 'Нет · '}{state}
  </span>
}

export function BookDialog({ title, back, close, children }: {
  title: string; back: () => void; close: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useBack(true, close)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useLayoutEffect(() => {
    ref.current!.scrollTop = 0
    ref.current!.querySelector('h3')?.focus({ preventScroll: true })
  }, [title])
  return <dialog className="kt-dialog" ref={ref} aria-label={title} onCancel={close}
    onKeyDown={e => e.stopPropagation()} onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="kt-ribbon">
      <button onClick={back}>‹ Назад</button>
      <button onClick={close}>Закрыть ×</button>
    </div>
    <div className="kt-body"><h3 tabIndex={-1}>{title}</h3>{children}</div>
  </dialog>
}

const verdict = (a?: Attainment, ready?: boolean) => {
  if (ready) return 'Нет. Можно изучить.'
  switch (a?.s) {
    case 'тайна': return 'Есть, но держат в тайне.'
    case 'знают': return 'Есть.'
    case 'осваивают': return 'Пока нет. Уже осваивают.'
    case 'слышали': return 'Нет. Только слышали об этом.'
    case 'утрачено': return 'Нет. Умели раньше, но забыли.'
    case 'запрет': return 'Нет. В стране это запрещено.'
    case 'отвергли': return 'Нет. От этого отказались.'
    default: return 'Нет.'
  }
}

function Local({ info, name, ready }: { info?: Attainment; name: string; ready?: boolean }) {
  const calendar = useStore(s => s.world!.calendar)
  return <div className="kt-local">
    <strong>{name} · {verdict(info, ready)}</strong>
    {knownTo(info) && <>
      {info?.s === 'осваивают' && <p>{info.until == null ? 'Срок не указан.' : 'Освоят ' + formatDate(calendar, info.until)}</p>}
      {info?.how && <p>{info.how}</p>}
      {(info?.who || info?.since != null) && <span>{[info.who, info.since != null && 'с ' + info.since + ' г.'].filter(Boolean).join(' · ')}</span>}
    </>}
  </div>
}

// Устав, стройки и производство проверяют уровень всей линии, а не отдельный шаг.
function LineRules({ line, stateId }: { line: Knowledge['line']; stateId: string }) {
  const st = useStore(s => s.world!.states.find(x => x.id === stateId)!), master = useStore(s => s.masterMode)
  if (!master || line === 'state' || line === 'craft') return null
  const level = st.base.tech?.levels[line] ?? (line === 'money' || line === 'gear' ? 1 : 0)
  const craft = CRAFTS.find(c => c.line === line)
  const army = [...ARMS, ...PARTS.filter(p => partFor(p, st.base.name)), ...KIT].filter(p => p.req?.[line])
  const mine = PROJECTS.find(p => p.name === 'паровая шахта')
  if (!craft && !army.length && line !== 'money' && line !== 'steam') return null
  return <details className="kt-rules">
    <summary>Что зависит от уровня «{lineName(line)}» · сейчас {level} из 5</summary>
    <p>Изучение одного знания само по себе не повышает уровень.</p>
    {line === 'gear' && <p>Выпуск ремесленников и предприятий растёт на 10 % от базового за уровень. Сейчас прибавка {level * 10} %.</p>}
    {line === 'money' && <p>Торговая пошлина — {(7 + level * 1.5).toLocaleString('ru-RU')} % оборота. Каждый уровень добавляет 1,5 процентного пункта.</p>}
    {(line === 'gear' || line === 'steam') && mine && <p>Паровая шахта требует следующего — {mine.needs}. Результат — {mine.does}.</p>}
    {craft && <p>Из страны с более высоким уровнем можно нанять специалистов ({craft.name}), если путь открыт. Пока они работают, {craft.does}.</p>}
    {!!army.length && <><p>Требования к уставу роты. Снаряжение подбирают по роду войск.</p>
      <ul>{army.map(p => <li key={p.name}>{p.name} — {Object.entries(p.req!).map(([k, v]) =>
        lineName(k as Knowledge['line']) + ' ' + v).join(', ')}</li>)}</ul></>}
  </details>
}

interface DetailProps {
  n: Knowledge
  stateId: string
  name: string
  tree: CountryTree
  stored: CountryTree
  buds: Set<string>
  all: Knowledge[]
  other?: Partner
  busy: number
  open: (id: string) => void
}

export function TechDetail({ n, stateId, name, tree, stored, buds, all, other, busy, open }: DetailProps) {
  const world = useStore(s => s.world!)
  const master = useStore(s => s.masterMode)
  const mutate = useStore(s => s.mutate)
  const date = useStore(s => s.date)
  const [error, setError] = useState('')
  const info = tree[n.id], ready = buds.has(n.id)
  const st = world.states.find(s => s.id === stateId)!
  const needs = n.needs.flatMap(p => all.find(x => x.id === p.id) ?? [])
  const next = all.filter(x => x.needs.some(p => p.id === n.id))
  const stuff = ready && studySupplies(world, st, date, n)
  const discount = ready ? studyDiscount(world, st, date) : 0
  const cost = Math.round(studyCost(n) * (1 - discount)) + (stuff ? stuff.cost : 0)
  const days = studyDays(n)
  const setNode = (a: Attainment | null, pay = false) => {
    if (!master) return
    try {
      mutate(w => {
        const state = w.states.find(s => s.id === stateId)!
        const b = state.base
        if (!b.tech) return
        if (pay) {
          studySupplies(w, state, date, n, true)
          if (b.econ) journalAdd(b.econ, date, -cost, 'изучают: ' + n.name, 'other')
        }
        const updated = { ...b.tech.tree }
        if (a) updated[n.id] = a
        else delete updated[n.id]
        b.tech = { ...b.tech, tree: updated }
      })
      setError('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось начать изучение.') }
  }
  const link = (x: Knowledge, why?: string) => <button key={x.id} className="kt-entry" onClick={() => open(x.id)}>
    <span>{x.name}</span><Stamp info={tree[x.id]} ready={buds.has(x.id)} />
    {why && <span>{why}</span>}
  </button>
  const benefits = n.id === 'farm-heavy' ? ['Плуг берёт тяжёлую почву.', 'Урожай растёт.', 'Лошади быстрее вывозят урожай.']
    : n.gives.length ? [shortBenefit(n), ...n.gives.slice(1)] : []
  const gives = [...new Set([...benefits, ...(n.boon ? [boonText(n.boon)] : [])])]
  return <>
    <Local info={info} name={name} ready={ready} />
    {other && <Local info={other.tree[n.id]} name={other.name} />}
    <div className="kt-meta">{sectionOf(n.line).name} · {lineName(n.line)} · {tierName(n.tier)} · {kinds[n.kind]}</div>
    <p>{n.what}</p>
    <h4>Что даёт стране</h4>
    {gives.length ? <ul>{gives.map(g => <li key={g}>{g}</li>)}</ul> : <p>Польза не указана.</p>}
    {n.boon && <p>После освоения. Общий предел всех изобретений — {n.boon.kind === 'army' ? '−25 % расходов на армию' :
      n.boon.kind === 'content' ? '+12 к довольству' : '+50 % выпуска этого товара'}.</p>}
    {master && SPROUT.get(n.id)?.subject === 'самострелы' && <p>У обычного арбалета в уставе роты нет требования к уровню. Для гномьего самострела нужна «Шестерня» 3. Сейчас {st.base.tech?.levels.gear ?? 0}.</p>}
    <LineRules line={n.line} stateId={stateId} />
    <h4>Что нужно до этого</h4>
    {needs.length ? needs.map(x => link(x, n.needs.find(p => p.id === x.id)?.why)) : <p>Предыдущих знаний в книге нет.</p>}
    {n.blocks && <p>{n.blocks}</p>}
    <h4>Что откроется дальше</h4>
    {next.length ? next.map(x => link(x, x.needs.find(p => p.id === n.id)?.why)) : <p>Готовой дороги дальше нет. Можно проложить свою.</p>}
    {ready && <div className="kt-study">
      <h4>Изучение · {fmtMarks(cost)} · {days / 100} мес.</h4>
      {discount > 0 && <p>Университет снижает плату мастерам на {discount * 100} %.</p>}
      {stuff && <p>{GOOD[stuff.good].name} — {stuff.qty} мер. Со склада — {stuff.stock}. Покупка на {fmtMarks(stuff.cost)} уже учтена.</p>}
      {busy >= STUDY_SLOTS && <p>Мастера заняты. {master && `В работе уже ${busy} из ${STUDY_SLOTS}.`}</p>}
      {master ? <button disabled={busy >= STUDY_SLOTS} onClick={() => setNode({
        s: 'осваивают', since: toParts(world.calendar, date).year, until: date + days
      }, true)}>Начать изучение</button> : <p>Чтобы начать, напишите приказ в группе.</p>}
      {error && <p role="alert">{error}</p>}
    </div>}
    {(n.year != null || n.where) && <p className="kt-meta">Впервые · {[n.where, n.year != null && n.year + ' г.'].filter(Boolean).join(' · ')}</p>}
    {master && <label className="kt-set">Статус знания
      <select value={stored[n.id] ? settled(stored[n.id]!, date).s : ''} onChange={e =>
        setNode(e.target.value ? { s: e.target.value as Status, how: 'Решение мастера.' } : null)}>
        <option value="" disabled={!SPROUT.has(n.id)}>По уровню страны</option>
        {(Object.keys(marks) as Status[]).map(s => <option key={s}>{s}</option>)}
      </select>
    </label>}
    {master && learned(info) && <Invent root={n} stateId={stateId} busy={busy} />}
  </>
}
