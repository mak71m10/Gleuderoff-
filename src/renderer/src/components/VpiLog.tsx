import { useState } from 'react'
import { useStore } from '../store'
import { formatDate } from '../calendar'
import { PLAYER, playerHome } from '../player/full'
import type { WorldState } from '../types'
import { Emblem, markedText } from './Herald'

const normalize = (text: string) => text.toLowerCase().replace(/ё/g, 'е')

export function VpiLogView({ st }: { st: WorldState }) {
  const world = useStore((s) => s.world!)
  const [query, setQuery] = useState('')
  const words = normalize(query).split(/\s+/).filter(Boolean)
  const entries = (world.vpiLog ?? [])
    .filter(x => x.state === st.base.name)
    .reverse()
    .sort((a, b) => b.date - a.date || (b.at ?? '').localeCompare(a.at ?? ''))
    .map(x => {
      const date = formatDate(world.calendar, x.date)
      const reply = !PLAYER || playerHome() === st.id ? x.reply?.trim() : ''
      const line = x.public?.trim()
      const title = PLAYER ? (reply ? 'Ответ правителю' : 'Вести страны') : x.title || 'Запись летописи'
      const extra = PLAYER ? [] : [x.order, x.verdict, ...(x.changes ?? [])].filter(Boolean)
      const text = normalize([date, title, reply, line, ...extra].join(' '))
      return { x, date, title, reply, line, extra, text }
    })
    .filter(e => !PLAYER || e.reply || e.line)
  if (!entries.length) return null
  const hits = entries.filter(e => words.every(w => e.text.includes(w)))
  return (
    <section className="vpi-log">
      <h3><Emblem name="scroll" /> {PLAYER ? 'Летопись страны' : 'Приказы и вердикты'}</h3>
      <input type="search" aria-label="Поиск по летописи" placeholder="Поиск по летописи" value={query} onChange={e => setQuery(e.target.value)} />
      {!hits.length && <p role="status">Таких записей нет.</p>}
      {hits.map(({ x, date, title, reply, line, extra }) => (
        <article className="vpi-item" key={x.id}>
          <div className="vpi-head"><span>{date}</span><b>{markedText(title)}</b></div>
          {(reply || line) && <p className="vpi-reply">{markedText(reply || line!)}</p>}
          {(extra.length > 0 || (reply && line)) && (
            <details className="vpi-body">
              <summary>{PLAYER ? 'Из сводки' : 'Подробности'}</summary>
              {reply && line && <p>{markedText(line)}</p>}
              {!PLAYER && x.order && <p><b>Приказ</b> · {markedText(x.order)}</p>}
              {!PLAYER && x.verdict && <p><b>Вердикт мастера</b> · {markedText(x.verdict)}</p>}
              {!PLAYER && !!x.changes?.length && <><b>Что внесено</b><ul>{x.changes.map((item, i) => <li key={i}>{markedText(item)}</li>)}</ul></>}
            </details>
          )}
        </article>
      ))}
    </section>
  )
}
