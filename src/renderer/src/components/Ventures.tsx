import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { formatDate, toParts } from '../calendar'
import { commerceAction, type Action } from '../commerce'
import { GOOD, GOODS, fmtMarks, type Good } from '../economy'
import { provincesOf, type EconReport } from '../econCalc'
import { SEAL_PRICE, ventureSites } from '../ventureActions'
import { CRAFTS, FAME, OFFICE, PROJECTS, famous, live, of, owes, projectOf, readyAt, type Venture } from '../ventures'
import type { WorldState } from '../types'

const KINDS = { project: 'Великая стройка', fame: 'Слава края', monopoly: 'Монополия казны', customs: 'Таможенная стража', masters: 'Мастера внаём', office: 'Контора за границей', repay: 'Вернуть долг', seal: 'Выкупить чужой долг', default: 'Отказаться платить' }
type Kind = keyof typeof KINDS
const OWN = 'своя стройка'

/** Большие дела казны. Цены и сроки — ориентир, мастер ставит свои: игрок видит состояние, мастер вносит решения */
export function Ventures({ st, r }: { st: WorldState; r: EconReport }) {
  const w = useStore((s) => s.world!), date = useStore((s) => s.date), master = useStore((s) => s.masterMode), mutate = useStore((s) => s.mutate)
  const e = st.base.econ!
  const [kind, setKind] = useState<Kind>('project'), [what, setWhat] = useState(PROJECTS[0].name), [good, setGood] = useState<Good>('salt'), [craft, setCraft] = useState(CRAFTS[0].name)
  const [province, setProvince] = useState(0), [other, setOther] = useState(''), [months, setMonths] = useState(5), [pact, setPact] = useState(true), [debt, setDebt] = useState(''), [cost, setCost] = useState(''), [span, setSpan] = useState(''), [title0, setTitle0] = useState(''), [does, setDoes] = useState(''), [msg, setMsg] = useState('')
  const name = (id?: string) => w.states.find((s) => s.id === id)?.base.name ?? '', place = (id?: number) => w.provinces?.find((p) => p.id === id)?.name ?? ''
  const countries = useMemo(() => w.states.filter((s) => s.id !== st.id && s.to == null).sort((a, b) => a.base.name.localeCompare(b.base.name, 'ru')), [w, st])
  const sites = useMemo(() => (master && (kind === 'project' || kind === 'fame') ? (kind === 'project' && what === OWN ? provincesOf(w, st.id, date) : ventureSites(w, st, date, kind, kind === 'fame' ? good : what)).sort((a, b) => (b.pop ?? 0) - (a.pop ?? 0)) : []), [master, w, st, date, kind, good, what])
  const seals = useMemo(() => (master && kind === 'seal' ? w.states.flatMap((s) => (s.id === st.id ? [] : (s.base.econ?.debts ?? []).filter((d) => owes(d, date) && d.to !== st.base.name).map((d) => ({ s, d })))) : []), [master, kind, w, st, date])
  const mine = e.debts.filter((d) => owes(d, date)), going = live(e, date).filter((v) => v.kind in KINDS || v.kind === 'mood')
  const abroad = kind === 'office' ? countries.filter((c) => r.trade.some((t) => t.id === c.id)) : countries
  const partner = abroad.find((c) => c.id === other) ?? abroad[0], site = sites.find((p) => p.id === province) ?? sites[0], seal = seals.find((x) => x.s.id + x.d.to === debt) ?? seals[0], own = mine.find((d) => d.to === debt) ?? mine[0]
  const project = PROJECTS.find((p) => p.name === what), guard = of(e, date, 'customs').length > 0, closed = kind === 'customs' ? guard : of(e, date, 'monopoly').some((v) => v.good === good)
  const submit = (a: Action): void => {
    try { let t = ''; mutate((d) => { t = commerceAction(d, d.states.find((x) => x.id === st.id)!, date, a) }); setMsg(t) } catch (err) { setMsg((err as Error).message) }
  }
  const priced = kind === 'project' || kind === 'fame' || kind === 'masters' || kind === 'office'
  const action: Action = { type: kind, ...(priced && cost !== '' && { cost: +cost }), ...((kind === 'project' || kind === 'fame') && span !== '' && { span: +span }), ...(kind === 'project' ? { what: project ? what : title0, ...(!project && { does }), province: site?.id } : kind === 'fame' ? { good, province: site?.id } : kind === 'monopoly' ? { good, closed: !closed } : kind === 'customs' ? { closed: !closed } :
    kind === 'masters' ? { what: craft, other: partner?.id, months, pact } : kind === 'office' ? { other: partner?.id } : kind === 'repay' ? { to: own?.to } : kind === 'seal' ? { other: seal?.s.id, to: seal?.d.to } : {}) }
  const about = kind === 'project' ? (project ? `Обычно около ${project.cost} мар. и ${project.months} мес. Нужно: ${project.needs}. Даёт: ${project.does}.` : 'Название, польза, цена и срок свои.') :
    kind === 'fame' ? `Обычно около ${FAME.cost} мар. и ${FAME.months} мес. После этого товар этого края продаётся примерно на 30 % дороже.` :
    kind === 'monopoly' ? 'Казна берёт пятую часть цены всего, что страна съест и купит. Мастера и кормильцы злятся, контрабанда растёт каждый месяц.' :
    kind === 'customs' ? 'Режет контрабанду вдвое: и у монополий, и у пошлин выше 20 %.' :
    kind === 'masters' ? `Обычно около 200 мар. подъёмных и 50 в месяц. ${CRAFTS.find((c) => c.name === craft)!.does}.` :
    kind === 'office' ? `Обычно около ${OFFICE.cost} мар. Приносит примерно 5 % торговли с этой страной. Война или эмбарго закрывают контору.` :
    kind === 'repay' ? (own ? `Вернуть ${fmtMarks(own.sum)}: ${own.to}.` : 'Долгов нет.') :
    kind === 'seal' ? (seal ? `Заплатить ${fmtMarks(seal.d.sum * SEAL_PRICE)}, и ${seal.s.base.name} будет должна вам.` : 'Долговых печатей нет.') : 'Проценты платить перестанут. Десять месяцев никто не даст взаймы, правящие и мастера недовольны, кредиторы обижены.'
  const state = (v: Venture): string => v.kind === 'project' ? (date < readyAt(v) ? `готово к ${formatDate(w.calendar, readyAt(v))}` : projectOf(v)?.does ?? '') :
    v.kind === 'fame' ? (famous(v, date) ? 'покупают дороже' : `прославится к ${formatDate(w.calendar, v.date + (v.span ?? FAME.months) * 100)}`) : v.kind === 'masters' ? `до ${formatDate(w.calendar, v.end!)}${v.pact ? '' : ', переманены'}` : v.kind === 'default' ? `взаймы не дают до ${formatDate(w.calendar, v.end!)}` : v.kind === 'mood' ? `довольство ${v.delta! > 0 ? '+' : ''}${v.delta} до ${formatDate(w.calendar, v.end!)}` : ''
  const title = (v: Venture): string => [v.kind === 'mood' ? (v.role ? e.estates[v.role] : 'Все сословия') : v.kind === 'default' ? 'Отказ от долгов' : KINDS[v.kind as Kind], v.what, v.good && GOOD[v.good].name, place(v.province), name(v.other)].filter(Boolean).join(' · ')
  // летопись казны: годы с начала игры, сложенные из журнала
  const years = useMemo(() => {
    const by = new Map<number, { turn: number; plus: number; minus: number }>()
    for (const j of e.journal ?? []) if (j.date <= date) {
      const y = toParts(w.calendar, j.date).year, row = by.get(y) ?? by.set(y, { turn: 0, plus: 0, minus: 0 }).get(y)!
      if (j.kind === 'turn') row.turn += j.amount; else if (j.amount > 0) row.plus += j.amount; else row.minus -= j.amount
    }
    let cash = e.treasury
    return [...by].sort((a, b) => a[0] - b[0]).map(([y, x]) => ({ y, ...x, cash: (cash += x.turn + x.plus - x.minus) }))
  }, [e, w.calendar, date])
  if (!master && !going.length && !years.length) return null
  return (
    <section className="ew-sec">
      <h3>Большие дела казны</h3>
      {going.map((v) => <div key={v.id} className="ew-bl"><span>{title(v)}<small className="td-note">{state(v)}</small></span>
        {master && (v.kind === 'office' || (v.kind === 'project' && date < readyAt(v))) && <button className="btn" onClick={() => submit({ type: v.kind, what: v.what, other: v.other, closed: true })}>{v.kind === 'office' ? 'Закрыть' : 'Бросить'}</button>}</div>)}
      {!going.length && <p className="ew-muted small">Больших дел сейчас нет.</p>}
      {master && <div className="trade-desk">
        <div className="td-fields">
          <label>Дело<select value={kind} onChange={(ev) => { setKind(ev.target.value as Kind); setCost(''); setSpan(''); setMsg('') }}>{Object.entries(KINDS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          {kind === 'project' && <label>Стройка<select value={what} onChange={(ev) => setWhat(ev.target.value)}>{PROJECTS.map((p) => <option key={p.name}>{p.name}</option>)}<option>{OWN}</option></select></label>}
          {kind === 'project' && !project && <><label>Название<input value={title0} onChange={(ev) => setTitle0(ev.target.value)} /></label><label>Что даёт<input value={does} onChange={(ev) => setDoes(ev.target.value)} /></label></>}
          {priced && <label>Цена, мар.<input type="number" min={0} value={cost} placeholder={String(kind === 'project' ? project?.cost ?? '' : kind === 'fame' ? FAME.cost : kind === 'office' ? OFFICE.cost : 200)} onChange={(ev) => setCost(ev.target.value)} /></label>}
          {(kind === 'project' || kind === 'fame') && <label>Срок, мес.<input type="number" min={1} value={span} placeholder={String(kind === 'project' ? project?.months ?? '' : FAME.months)} onChange={(ev) => setSpan(ev.target.value)} /></label>}
          {(kind === 'fame' || kind === 'monopoly') && <label>Товар<select value={good} onChange={(ev) => setGood(ev.target.value as Good)}>{GOODS.map((g) => <option key={g.key} value={g.key}>{g.name}</option>)}</select></label>}
          {(kind === 'project' || kind === 'fame') && <label>Провинция<select value={site?.id ?? ''} onChange={(ev) => setProvince(+ev.target.value)}>{sites.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
          {kind === 'masters' && <label>Кто<select value={craft} onChange={(ev) => setCraft(ev.target.value)}>{CRAFTS.map((c) => <option key={c.name}>{c.name}</option>)}</select></label>}
          {(kind === 'masters' || kind === 'office') && <label>Страна<select value={partner?.id ?? ''} onChange={(ev) => setOther(ev.target.value)}>{abroad.map((c) => <option key={c.id} value={c.id}>{c.base.name}</option>)}</select></label>}
          {kind === 'masters' && <><label>Месяцев<input type="number" min={1} value={months} onChange={(ev) => setMonths(+ev.target.value)} /></label><label>Как<select value={pact ? 'a' : 'b'} onChange={(ev) => setPact(ev.target.value === 'a')}><option value="a">По договору</option><option value="b">Переманить</option></select></label></>}
          {kind === 'repay' && <label>Кому<select value={own?.to ?? ''} onChange={(ev) => setDebt(ev.target.value)}>{mine.map((d) => <option key={d.to}>{d.to}</option>)}</select></label>}
          {kind === 'seal' && <label>Чей долг<select value={seal ? seal.s.id + seal.d.to : ''} onChange={(ev) => setDebt(ev.target.value)}>{seals.map((x) => <option key={x.s.id + x.d.to} value={x.s.id + x.d.to}>{x.s.base.name}: {x.d.to}, {x.d.sum}</option>)}</select></label>}
        </div>
        <div className="td-result">{about}</div>
        <button className="td-submit" disabled={((kind === 'project' || kind === 'fame') && !site) || (kind === 'repay' && !own) || (kind === 'seal' && !seal) || (kind === 'default' && !mine.length)} onClick={() => submit(action)}>
          {(kind === 'monopoly' || kind === 'customs') && closed ? 'Отменить' : 'Внести решение'}</button>
        <div role="status">{(kind === 'project' || kind === 'fame') && !site ? 'В стране нет подходящего места' : msg}</div>
      </div>}
      {years.length > 0 && <details><summary>Летопись казны по годам</summary>
        {years.map((y) => <div key={y.y} className="ew-bl"><span>{y.y} г.<small className="td-note">месяцы {fmtMarks(y.turn)}, получено {fmtMarks(y.plus)}, потрачено {fmtMarks(y.minus)}</small></span><b>{fmtMarks(y.cash)}</b></div>)}
      </details>}
    </section>
  )
}
