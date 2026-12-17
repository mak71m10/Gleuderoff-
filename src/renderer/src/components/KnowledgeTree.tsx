import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { resolve } from '../temporal'
import { describe, kinds, lines, marks, matches, normalize, owns, type Attainment, type CountryTree, type Knowledge, type Status } from '../techTree'
import { mountTree } from './knowledgeScene'

function Seal({ status }: { status: Status }) {
  return <span className="kt-seal" style={{ color: marks[status][0] }}>
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d={marks[status][1]} /></svg>{status}
  </span>
}

function Local({ info, name }: { info?: Attainment; name: string }) {
  return <div className="kt-local">
    <strong>{name}</strong> {info ? <Seal status={info.s} /> : '· нет в древе'}
    {info?.how && <p>{info.how}</p>}
    {(info?.who || info?.since != null) && <small>{info.who && 'Кто держит — ' + info.who}
      {info.since != null && (info.who ? ' · с ' : 'С ') + info.since + ' г.'}</small>}
  </div>
}

type Props = { nodes: Knowledge[]; stateId: string; name: string; tree: CountryTree }

export default function KnowledgeTree({ nodes, stateId, name, tree }: Props) {
  const states = useStore(s => s.world!.states)
  const date = useStore(s => s.date)
  const options = useMemo(() => states.filter(s => s.id !== stateId).map(s => {
    const f = resolve(s, date)
    return { id: s.id, name: f.name, tree: f.tech?.tree }
  }).filter(s => s.tree).sort((a, b) => a.name.localeCompare(b.name, 'ru')), [states, date, stateId])
  const [partner, compare] = useState('')
  const other = options.find(s => s.id === partner)
  const [query, search] = useState('')
  const [line, filter] = useState('')
  const [own, limit] = useState(false)
  const [selected, select] = useState('')
  const [list, showList] = useState(false)
  const [failed, fail] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  const scene = useRef<ReturnType<typeof mountTree>>()
  const all = useMemo(() => nodes.filter(n => tree[n.id] || other?.tree?.[n.id]), [nodes, tree, other])
  const q = normalize(query)
  const visible = useMemo(() => all.filter(n => (!line || n.line === line) && (!own || owns(tree[n.id]))
    && matches(n, q, tree[n.id], other?.tree?.[n.id])).sort((a, b) =>
    Number(normalize(b.name).includes(q)) - Number(normalize(a.name).includes(q)) || a.tier - b.tier),
    [all, line, own, q, tree, other])
  const active = all.find(n => n.id === selected)
  // Поиск может оставить один узел. При выборе вернём соседей, чтобы видеть обе стороны пути.
  const shown = useMemo(() => {
    if (!active || !(q || line)) return visible
    const adjacent = new Set(active.needs.map(p => p.id))
    return all.filter(n => visible.includes(n) || ((!own || owns(tree[n.id])) &&
      (adjacent.has(n.id) || n.needs.some(p => p.id === active.id))))
  }, [active, q, line, visible, all, own, tree])
  const filtered = !!(q || line || own)
  const results = list || filtered || failed
  const clear = () => { filter(''); search(''); limit(false); showList(false) }

  // При первой загрузке высота вкладки меняется после Suspense.
  useLayoutEffect(() => {
    host.current?.closest('.state-card')?.querySelector('.sc-tabs')?.scrollIntoView({ block: 'start' })
  }, [])

  useEffect(() => {
    if (!host.current || !all.length) return
    try {
      const view = mountTree(host.current, all, tree, other?.tree, select)
      scene.current = view
      fail(false)
      return () => { view.dispose(); scene.current = undefined }
    } catch (e) {
      console.warn('Не удалось открыть древо в 3D', e)
      fail(true)
    }
  }, [all, tree, other])
  useEffect(() => { scene.current?.display(shown, selected) }, [shown, selected])
  useEffect(() => {
    if (!panel.current) return
    panel.current.scrollTop = 0
    if (selected && window.matchMedia('(max-width: 760px)').matches) {
      panel.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [selected, visible])

  const entry = (n: Knowledge, why?: string) => {
    const a = tree[n.id], b = other?.tree?.[n.id]
    return <button key={n.id} className="kt-entry" onClick={() => {
      if (!visible.includes(n)) clear()
      select(n.id)
    }}>
      <span>{n.name}</span>
      <small>{a ? <Seal status={a.s} /> : 'нет в древе'}
        {other && <> / {b ? <Seal status={b.s} /> : 'нет в древе'}</>}</small>
      {why && <span className="kt-why">{why}</span>}
    </button>
  }
  const successors = active && all.filter(n => n.needs.some(p => p.id === active.id))
  const lineName = (n: Knowledge) => lines.find(l => l.key === n.line)?.name
  const local = all.filter(n => n.only && tree[n.id])
  const exceptions = all.filter(n => tree[n.id]?.how && !owns(tree[n.id]))
  return <div className="kt">
    <p className="kt-summary">{describe(tree)}</p>
    <div className="kt-tools">
      <input type="search" aria-label="Поиск по древу" placeholder="Найти знание, цех, мастера…" value={query}
        onChange={e => { search(e.target.value); select('') }}
        onKeyDown={e => { if (e.key === 'Enter' && visible.length) select(visible[0].id) }} />
      <select aria-label="Линия познаний" value={line} onChange={e => { filter(e.target.value); select('') }}>
        <option value="">Все линии</option>
        {lines.map(l => <option value={l.key} key={l.key}>{l.name}</option>)}
      </select>
      <label title="Знают, осваивают или держат в тайне"><input type="checkbox" checked={own}
        onChange={e => { limit(e.target.checked); select('') }} /> Только своё</label>
      <select aria-label="Сравнить с государством" value={partner} onChange={e => {
        compare(e.target.value)
        if (!tree[selected]) select('')
      }}>
        <option value="">{partner ? 'Убрать сравнение' : 'Сравнить с…'}</option>
        {options.map(o => <option value={o.id} key={o.id}>{o.name}</option>)}
      </select>
    </div>
    <div className="kt-sheet">
      <div className="kt-stage">
        <div ref={host} className="kt-view" role="img" aria-label="Древо познаний. Вращайте перетаскиванием, приближайте колесом или щипком. Все узлы доступны в списке." />
        {failed || !visible.length ? <div className="kt-empty">{failed ? '3D недоступно. Выберите знание в списке.' :
          <button onClick={clear}>Ничего не найдено · Сбросить фильтры</button>}</div> :
          <>
            <div className="kt-count">{shown.length} из {all.length}{filtered && <button onClick={() => { clear(); select('') }}>Сбросить</button>}</div>
            <div className="kt-camera">
              <button onClick={() => scene.current?.zoom(.78)} aria-label="Приблизить">+</button>
              <button onClick={() => scene.current?.zoom(1.28)} aria-label="Отдалить">−</button>
              <button onClick={() => scene.current?.reset()} aria-label="Вернуть камеру" title="Вернуть камеру">↺</button>
            </div>
            <div className="kt-hint">{other ? 'Внешняя оболочка · ' + other.name : 'Вращайте древо · Выберите камень'}</div>
          </>}
      </div>
      <aside ref={panel} className="kt-panel" aria-live="polite">
        {active ? <>
          <button className="kt-back" onClick={() => select('')}>‹ {results ? 'К списку' : 'К обзору'}</button>
          <div className="kt-meta">{lineName(active)} · {kinds[active.kind]} · Ступень {active.tier}</div>
          <h3>{active.name}</h3>
          <p>{active.what}</p>
          <Local info={tree[selected]} name={name} />
          {other && <Local info={other.tree?.[selected]} name={other.name} />}
          {active.blocks && <><h4>Что мешает</h4><p>{active.blocks}</p></>}
          <h4>Что нужно</h4>
          {active.needs.length ? active.needs.map(p => {
            const n = all.find(x => x.id === p.id)
            return n && entry(n, p.why)
          }) : <p>Основа ветви</p>}
          <h4>Что откроет</h4>
          <ul>{active.gives.map(g => <li key={g}>{g}</li>)}</ul>
          {successors?.map(n => entry(n, n.needs.find(p => p.id === selected)?.why))}
          {(active.year != null || active.where) && <p className="kt-meta">Впервые · {[active.where, active.year != null && active.year + ' г.'].filter(Boolean).join(' · ')}</p>}
        </> : results ? <>
          {(!failed || filtered) && <button className="kt-back" onClick={clear}>{filtered ? 'Сбросить фильтры' : '‹ К обзору'}</button>}
          <h3>Познания · {visible.length}</h3>
          {other && <p>{name} / {other.name}</p>}
          {visible.map(n => entry(n))}
        </> : <>
          <div className="kt-meta">Особенности страны</div>
          <h3>{name}</h3>
          {other && <p>Сравнение с другой страной. Сначала указан местный статус, затем — {other.name}.</p>}
          {local.map(n => entry(n))}
          {other && <><h4>{other.name}</h4>{all.filter(n => n.only && other.tree?.[n.id]).map(n => entry(n))}</>}
          {!!exceptions.length && <h4>Границы познаний</h4>}
          {exceptions.slice(0, 3).map(n => entry(n))}
          <button className="kt-back" onClick={() => showList(true)}>Все познания по ступеням ›</button>
        </>}
      </aside>
    </div>
    <div className="kt-legend">
      {(Object.keys(marks) as Status[]).map(s => <Seal key={s} status={s} />)}
    </div>
    <div className="kt-key">● Знание　◆ Ресурс　◼ Учреждение　✦ Магия
      <span className="kt-in">↘ Что нужно</span><span className="kt-out">↗ Что откроет</span></div>
  </div>
}
