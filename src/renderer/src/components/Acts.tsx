// Принятые законы, указы и договоры: полка в карточке страны и сам лист, где каждую статью можно раскрыть
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { DOC_LABEL, docKind, isSheet } from '../books'
import { CoatOfArms } from './Heraldry'
import { DocSheet } from './DocSheet'
import { BookReader } from './BookReader'
import { PowerView } from './PowerView'
import type { ActData, Entry } from '../types'
import './acts.css'

/** содержание листа: статьи, судьба закона и голоса */
export function ActBody({ act }: { act: ActData }) {
  const halls = useStore((s) => s.world!.legislatures)
  const [open, setOpen] = useState<number | null>(null)
  const [hall, setHall] = useState(false)
  const L = act.hall && halls?.find((l) => l.id === act.hall!.id)
  const v = act.votes, all = v ? v.y + v.n + v.a : 1
  return (
    <div className="act">
      <p className="act-intro">{act.intro}</p>
      <ol className="act-list">
        {act.articles.map(([name, text, out], i) => (
          <li key={i}>
            <b className="act-name">Статья {i + 1}. {name}</b>
            <p>{text}</p>
            {out && <button type="button" className="act-more" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{open === i ? 'Свернуть' : 'Что из этого вышло'}</button>}
            {out && open === i && <p className="act-out">{out}</p>}
          </li>
        ))}
      </ol>
      {v && (
        <div className="act-votes">
          <div className="act-votes-title">{act.voteOf ?? 'Голоса'}</div>
          <div className="act-bar" aria-hidden><i className="y" style={{ width: `${(v.y / all) * 100}%` }} /><i className="a" style={{ width: `${(v.a / all) * 100}%` }} /><i className="n" style={{ width: `${(v.n / all) * 100}%` }} /></div>
          <div className="act-legend"><span>за {v.y}</span>{v.a > 0 && <span>воздержались {v.a}</span>}<span>против {v.n}</span></div>
        </div>
      )}
      {L && <button type="button" className="act-hall" onClick={() => setHall(true)}>{v ? 'Кто как голосовал' : 'Открыть в зале совета'}</button>}
      <div className={`act-status act-${act.tone}`}>{act.status}</div>
      {hall && L && <PowerView legislature={L} bill={act.hall!.bill} onClose={() => setHall(false)} />}
    </div>
  )
}

/** законы и договоры страны; новые сверху, открываются настоящим листом */
export function StateActs({ name, treaties }: { name: string; treaties?: boolean }) {
  const entries = useStore((s) => s.world!.entries), states = useStore((s) => s.world!.states), date = useStore((s) => s.date)
  const [open, setOpen] = useState<Entry | null>(null)
  const list = useMemo(() => entries
    .filter((e) => e.kind === 'note' && !!e.base.body && e.base.tags.includes(name) && ['codex', 'decree', 'treaty'].includes(docKind(e)) && (!treaties || docKind(e) === 'treaty') && (e.from == null || e.from <= date))
    .sort((a, b) => (b.from ?? -1e9) - (a.from ?? -1e9)), [entries, name, treaties, date])
  if (!list.length) return null
  return (
    <section className="acts">
      <h3>{treaties ? 'Договоры' : 'Законы и договоры'}</h3>
      <div className="acts-row">
        {list.map((e) => {
          const arms = [e.base.props?.state, e.base.props?.state2].map((n) => states.find((s) => s.base.name === n)).filter((s) => s?.base.heraldry)
          return (
            <button key={e.id} type="button" className="acts-card" onClick={() => setOpen(e)}>
              <span className="acts-arms">{arms.map((s) => <CoatOfArms key={s!.id} heraldry={s!.base.heraldry!} size={30} />)}</span>
              <span className="acts-text">
                <small>{e.base.props?.kindLabel || DOC_LABEL[docKind(e)]}{e.base.props?.date ? `, ${e.base.props.date}` : ''}</small>
                <b>{e.base.name}</b>
                {e.base.act && <span className={`act-mark act-${e.base.act.tone}`}>{e.base.act.status}</span>}
              </span>
            </button>
          )
        })}
      </div>
      {open && (isSheet(docKind(open)) ? <DocSheet entry={open} onClose={() => setOpen(null)} /> : <BookReader entry={open} onClose={() => setOpen(null)} />)}
    </section>
  )
}
