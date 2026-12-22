// «Придумать своё»: от освоенного знания игрок ведёт новую ветвь. Условия и шанс видны до приказа, решает мастер.
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { GOODS, fmtMarks, journalAdd, type Good } from '../economy'
import { toParts } from '../calendar'
import { REACH, boonLimit, boonText, graft, outcomeOf, weigh, type Boon, type Idea, type Reach } from '../invent'
import type { Knowledge } from '../techTree'
import { addOrder, canOrder } from '../player/orders'
import { STUDY_SLOTS } from './KnowledgeTree'

export function Invent({ root, stateId, busy }: { root: Knowledge; stateId: string; busy: number }) {
  const world = useStore((s) => s.world!), date = useStore((s) => s.date), mutate = useStore((s) => s.mutate)
  const st = world.states.find((s) => s.id === stateId)!
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(''), [what, setWhat] = useState(''), [reach, setReach] = useState<Reach>('step')
  const [kind, setKind] = useState<'' | Boon['kind']>(''), [good, setGood] = useState<Good>('grain'), [helper, setHelper] = useState(''), [msg, setMsg] = useState('')
  const top = boonLimit(root.tier + REACH[reach].tier, kind || 'good')
  const boon: Boon | undefined = kind ? { kind, pct: top, ...(kind === 'good' ? { good } : {}) } : undefined
  const idea: Idea = { name, what, from: [root.id], reach, boon, helper: helper.trim() || undefined }
  const t = useMemo(() => weigh(world, st, idea, date), [world, st, name, reach, kind, good, helper, date]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return <button className="kt-invent-open" onClick={() => setOpen(true)}>Придумать своё на этой основе</button>
  const ready = name.trim().length > 3 && what.trim().length > 15 && t.ok && busy < STUDY_SLOTS
  const send = (): void => {
    addOrder(`Изобретение: ${name.trim()} (на основе: ${root.name}). ${what.trim()} Готовы дать ${fmtMarks(t.cost)}.${boon ? ` Ждём: ${boonText(boon)}.` : ''}`, [{ type: 'invent', ...idea, name: name.trim(), what: what.trim() }], `invent-${root.id}`)
    setMsg('Добавлено в приказ мастеру.')
  }
  const apply = (): void => {
    const out = outcomeOf(1 + Math.floor(Math.random() * 100), t.chance)
    mutate((w) => {
      const s = w.states.find((x) => x.id === stateId)!
      graft(w, s, { ...idea, name: name.trim(), what: what.trim() }, weigh(w, s, idea, date), out, date, toParts(w.calendar, date).year)
      if (s.base.econ) journalAdd(s.base.econ, date, -(out === 'провал' ? Math.round(t.cost / 2) : t.cost), `изобретают: ${name.trim()}`, 'other')
    })
    setMsg(out === 'провал' ? 'Провал: пропала половина денег.' : out === 'частично' ? 'Вышло наполовину: дольше и слабее. Ветвь появилась на древе.' : 'Удача: новая ветвь появилась на древе.')
  }
  return (
    <section className="kt-invent">
      <h4>Новая ветвь от «{root.name}»</h4>
      <label>Название<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Например: сеялка на козлах" /></label>
      <label>Что это и как работает<textarea rows={3} maxLength={600} value={what} onChange={(e) => setWhat(e.target.value)} /></label>
      <label>Насколько смело<select value={reach} onChange={(e) => setReach(e.target.value as Reach)}>{(Object.keys(REACH) as Reach[]).map((k) => <option key={k} value={k}>{REACH[k].name}</option>)}</select></label>
      <label>Что должно дать<select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}><option value="">решит мастер</option><option value="good">больше товара</option><option value="army">дешевле войско</option><option value="content">довольство людей</option></select></label>
      {kind === 'good' && <label>Какой товар<select value={good} onChange={(e) => setGood(e.target.value as Good)}>{GOODS.map((g) => <option key={g.key} value={g.key}>{g.name}</option>)}</select></label>}
      <label>Кто ведёт работу<input value={helper} maxLength={60} onChange={(e) => setHelper(e.target.value)} placeholder="Мастер, учёный, цех (не обязательно)" /></label>
      {t.why.length > 0 && name.trim().length > 3 ? <ul className="kt-invent-no">{t.why.map((x) => <li key={x}>{x}</li>)}</ul> : <>
        <p><b>Шанс {t.chance} %</b>: {t.reasons.map(([k, n]) => `${k} ${n > 0 ? '+' : '−'}${Math.abs(n)}`).join(', ')}.</p>
        <p>{fmtMarks(t.cost)}, {(t.days / 100).toLocaleString('ru-RU')} мес.{boon && ` Даст: ${boonText(boon)}.`}{t.like && ` Похоже на «${t.like.name}»: мастер может счесть это тем же.`}</p></>}
      {busy >= STUDY_SLOTS && <p>Мастера заняты: осваивают уже {busy} из {STUDY_SLOTS}.</p>}
      <button disabled={!ready} onClick={canOrder(stateId) ? send : apply}>{canOrder(stateId) ? 'В приказ: изобрести' : 'Испытать удачу'}</button>
      <button onClick={() => setOpen(false)}>Закрыть</button>
      {msg && <p role="status">{msg}</p>}
    </section>
  )
}
