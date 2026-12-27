import { lazy, Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { resolve } from '../temporal'
import { crossbowQuery, describe, learned, shortBenefit, lineName, normalize, searchRank, sectionOf, sections, tierName, visibleKnowledge,
  type CountryTree, type Knowledge, type TechSection } from '../techTree'
import { SPROUT, growTree, landsOf } from '../techGrowth'
import { formatDate, toParts } from '../calendar'
import { Glyph } from './Glyph'
import { Emblem } from './Herald'
import { BookDialog, Stamp, TechDetail } from './TechDetail'

const LiveTree = lazy(() => import('./LiveTree'))
const filters = ['Есть у нас', 'Можно изучить', 'Осваиваем'] as const
type Filter = typeof filters[number]
type Line = Knowledge['line']
type Props = { nodes: Knowledge[]; stateId: string; name: string; tree: CountryTree; levelsPanel: ReactNode }
const pageSize = 18
const icon = (line: Line) => ({ siege: 'siege_', state: 'print', craft: 'metal' } as Partial<Record<Line, string>>)[line] ?? line

// Между соседними столбцами линии проходят в свободном поле. Дальние связи подписаны на самой карточке.
function Connections({ columns }: { columns: Knowledge[][] }) {
  const ref = useRef<SVGSVGElement>(null)
  const [paths, setPaths] = useState<string[]>([])
  useLayoutEffect(() => {
    const host = ref.current!.parentElement!
    const cards = new Map([...host.querySelectorAll<HTMLElement>('[data-tech]')].map(el => [el.dataset.tech, el]))
    const observer = new ResizeObserver(() => {
      const base = host.getBoundingClientRect()
      const edges: string[] = []
      for (const [i, col] of columns.entries()) for (const n of col) for (const p of n.needs) {
        if (!columns[i - 1]?.some(x => x.id === p.id)) continue
        const a = cards.get(p.id)!.getBoundingClientRect(), b = cards.get(n.id)!.getBoundingClientRect()
        const x = a.right - base.left, end = b.left - base.left
        const y = a.top + a.height / 2 - base.top, target = b.top + b.height / 2 - base.top
        const mid = (x + end) / 2
        edges.push(`M${x} ${y} C${mid + 4} ${y}, ${mid - 4} ${target}, ${end} ${target} m-5 -4 l5 4 -5 4`)
      }
      setPaths(edges)
    })
    observer.observe(host)
    cards.forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [columns])
  return <svg ref={ref} className="kt-wires" aria-hidden="true">{paths.map((d, i) => <path key={i} d={d} />)}</svg>
}

export default function KnowledgeTree({ nodes, stateId, name, tree: stored, levelsPanel }: Props) {
  const world = useStore(s => s.world!)
  const date = useStore(s => s.date)
  const { states, calendar, provinces } = world
  // игрок не видит чисел: ни сколько знаний есть, ни сколько мы заготовили
  const master = useStore(s => s.masterMode)
  const [partner, compare] = useState('')
  const options = useMemo(() => states.filter(s => s.id !== stateId).map(s => {
    const f = resolve(s, date)
    return { id: s.id, name: f.name, tree: f.tech?.tree, levels: s.base.tech?.levels }
  }).filter(s => s.tree).sort((a, b) => a.name.localeCompare(b.name, 'ru')), [states, date, stateId])
  const mate = options.find(s => s.id === partner)
  const levels = states.find(s => s.id === stateId)?.base.tech?.levels
  const grown = useMemo(() => growTree(stateId, levels ?? {}, stored, landsOf(world, stateId, date), date),
    [stateId, levels, stored, provinces, date]) // eslint-disable-line react-hooks/exhaustive-deps
  const other = useMemo(() => mate && { name: mate.name, ...growTree(mate.id, mate.levels ?? {}, mate.tree!, landsOf(world, mate.id, date), date) },
    [mate, provinces, date]) // eslint-disable-line react-hooks/exhaustive-deps
  const { tree, buds } = grown
  const all = useMemo(() => visibleKnowledge(nodes, grown, other), [nodes, grown, other])
  const byId = useMemo(() => new Map(all.map(n => [n.id, n])), [all])
  const learning = useMemo(() => all.filter(n => tree[n.id]?.s === 'осваивают'), [all, tree])
  const busy = learning.filter(n => tree[n.id]?.until != null).length
  const [query, search] = useState('')
  const [filter, setFilter] = useState<Filter>()
  const [scope, setScope] = useState<TechSection>()
  const [choice, setLine] = useState<Line>()
  const [branch, setBranch] = useState('')
  const [live, setLive] = useState(false)
  const [limit, setLimit] = useState(pageSize)
  const [history, setHistory] = useState<string[]>([])
  const [showLevels, setLevels] = useState(false)
  const open = useCallback((id: string) => { if (id) setHistory(prev => [...prev, id]) }, [])
  const close = () => { setHistory([]); setLevels(false) }
  const active = byId.get(history.at(-1) ?? '')
  const host = useRef<HTMLDivElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)
  const turn = (dir: number) => {
    const strip = scroll.current!
    const width = strip.querySelector('section')!.getBoundingClientRect().width
    strip.scrollBy({ left: dir * (width + 22) })
  }
  const q = normalize(query)
  const results = !!(q || filter)
  const section = scope ?? sections[0]
  const line = choice ?? section.lines[0]
  const perLine = useMemo(() => {
    const table = new Map<Line, Knowledge[]>()
    for (const s of sections) for (const l of s.lines) table.set(l, all.filter(n => n.line === l))
    return table
  }, [all])
  const current = perLine.get(line)!
  const branches = useMemo(() => {
    const names = new Map<string, string>()
    for (const n of current) {
      const sprout = SPROUT.get(n.id)
      if (sprout) names.set(sprout.branch, sprout.subject)
    }
    return [...names].sort((a, b) => a[1].localeCompare(b[1], 'ru'))
  }, [current])
  const visible = useMemo(() => {
    if (!results) return current.filter(n => (SPROUT.get(n.id)?.branch ?? '') === branch).sort((a, b) => a.tier - b.tier)
    const ranked = []
    for (const n of all) {
      if (scope && !scope.lines.includes(n.line) || choice && n.line !== choice) continue
      if (filter === 'Есть у нас' && !learned(tree[n.id]) || filter === 'Можно изучить' && !buds.has(n.id)
        || filter === 'Осваиваем' && tree[n.id]?.s !== 'осваивают') continue
      const rank = q ? searchRank(n, q, tree[n.id], other?.tree[n.id]) : 0
      if (Number.isFinite(rank)) ranked.push({ n, rank })
    }
    return ranked.sort((a, b) => a.rank - b.rank || a.n.tier - b.n.tier).map(r => r.n)
  }, [all, current, results, branch, scope, choice, filter, tree, buds, other, q])
  const columns = useMemo(() => {
    const tiers = new Map<number, Knowledge[]>()
    if (!results) for (const n of visible) {
      if (!tiers.has(n.tier)) tiers.set(n.tier, [])
      tiers.get(n.tier)!.push(n)
    }
    return [...tiers.values()]
  }, [visible, results])
  useLayoutEffect(() => {
    const strip = scroll.current
    if (!strip) { setOverflow(false); return }
    const observer = new ResizeObserver(() => setOverflow(strip.scrollWidth > strip.clientWidth + 1))
    observer.observe(strip)
    return () => observer.disconnect()
  }, [columns])
  const suggestions = current.filter(n => buds.has(n.id)).sort((a, b) => a.tier - b.tier)
  const crossbows = crossbowQuery(q) && !filter && !scope ? visible.filter(n => SPROUT.get(n.id)?.subject === 'самострелы') : []
  const hasCrossbow = crossbows.some(n => SPROUT.get(n.id)!.step > 0 && learned(tree[n.id]))
  const choose = (s?: TechSection, l?: Line) => {
    setScope(s); setLine(l); setBranch(''); setLimit(pageSize)
  }
  const clear = () => { search(''); setFilter(undefined); choose() }
  const counts = (items: Knowledge[]) => master && <span className="kt-count">
    Есть {items.filter(n => learned(tree[n.id])).length} из {items.length} · доступно {items.filter(n => buds.has(n.id)).length}
  </span>
  useLayoutEffect(() => {
    const pane = host.current?.closest<HTMLElement>('.sc-content')
    const modal = pane?.closest<HTMLElement>('.modal')
    const tabs = modal?.querySelector<HTMLElement>('.sc-navigation')
    if (pane && modal && tabs) modal.scrollTop = pane.offsetTop - tabs.offsetHeight
  }, [])
  useLayoutEffect(() => {
    if (!active && history.length) setHistory([])
  }, [active, history.length])

  const card = (n: Knowledge, col?: number) => {
    const parents = results ? [] : n.needs.map(p => byId.get(p.id)).filter((x): x is Knowledge => !!x && visible.includes(x))
    return <article key={n.id} data-tech={n.id} className="kt-card">
      <button onClick={() => open(n.id)}>
        {results && <span className="kt-trail">{sectionOf(n.line).name} · {lineName(n.line)}</span>}
        <Stamp info={tree[n.id]} ready={buds.has(n.id)} answer={!!q} />
        <strong>{n.name}</strong>
        <span className="kt-benefit">{shortBenefit(n)}</span>
        {other && <span className="kt-other">{other.name} <Stamp info={other.tree[n.id]} /></span>}
      </button>
      {!results && parents.map(p => <button key={p.id} onClick={() => open(p.id)}
        className={'kt-prev' + (columns[col! - 1]?.includes(p) ? ' kt-wired' : '')}>После «{p.name}»</button>)}
    </article>
  }

  return <div ref={host} className="kt">
    <header className="kt-head">
      <div>
        <h2>{name} <span>· {toParts(calendar, date).year} г.</span></h2>
        {master && <p>Знаний в стране — {all.filter(n => learned(tree[n.id])).length}. Можно изучить ещё {buds.size}.</p>}
      </div>
      <div className="kt-actions">
        <button onClick={() => setLevels(true)}><Emblem name="book" /> {master ? 'Уровни и порох' : 'Что умеют мастера'}</button>
        <button aria-pressed={live} onClick={() => setLive(!live)}><Glyph name="bud" size={17} /> {live ? 'К книге' : 'Живое древо'}</button>
        {!!options.length && <select aria-label="Сравнить с другой страной" value={partner} onChange={e => { compare(e.target.value); setBranch('') }}>
          <option value="">{partner ? 'Убрать сравнение' : 'Сравнить с…'}</option>
          {options.map(o => <option value={o.id} key={o.id}>{o.name}</option>)}
        </select>}
      </div>
    </header>
    <aside className="kt-own">
      <Glyph name="bud" size={26} />
      <div><h3>Путь выбираете вы</h3>
        <p>Книга подсказывает дороги, по которым уже ходили другие. Идти по ним не обязательно: придумайте своё устройство, ремесло или заклинание, которого здесь нет.</p>
        {!master && <p>Напишите в группу: чего хотите добиться, кто за это возьмётся и из чего будет делать. Удачная находка появится в вашей книге и даст свои ветви.</p>}</div>
    </aside>
    {!!learning.length && <div className="kt-learning">Осваивают сейчас
      {learning.map(n => {
        const until = tree[n.id]?.until
        return <button key={n.id} onClick={() => open(n.id)}>{n.name} · {until != null ? 'до ' + formatDate(calendar, until) : 'срок не указан'}</button>
      })}
    </div>}
    <div className="kt-tools">
      <input type="search" aria-label="Поиск по всем знаниям" placeholder="Найти знание, например самострел" value={query}
        onChange={e => { search(e.target.value); choose(); setFilter(undefined) }}
        onKeyDown={e => { if (e.key === 'Enter' && visible.length) open(visible[0].id) }} />
      {filters.map(f => <button key={f} aria-pressed={filter === f} onClick={() => {
        setFilter(filter === f ? undefined : f); setLimit(pageSize)
      }}>{f}</button>)}
    </div>
    {other && <p className="kt-compare">Сравнение · {name} и {other.name} <button onClick={() => { compare(''); setBranch('') }}>Убрать сравнение</button></p>}
    {live && <Suspense fallback={<p>Открываем живое древо…</p>}>
      <LiveTree all={all} shown={results || scope || branch ? visible : all} tree={tree} other={other?.tree} buds={buds} open={open} />
    </Suspense>}
    <div className="kt-book">
      <nav className="kt-index" aria-label="Разделы знаний">
        {results && <button aria-pressed={!scope} onClick={() => choose()}>Все разделы</button>}
        {sections.map(s => {
          const selected = results ? s === scope : s === section
          const items = s.lines.flatMap(l => perLine.get(l)!)
          return <div key={s.name}>
            <button aria-pressed={selected && !choice} onClick={() => choose(s)} title={s.about}>
              <Glyph name={s.icon} size={24} /><span>{s.name}{counts(items)}</span>
            </button>
            {selected && s.lines.length > 1 && s.lines.map(l => <button className="kt-line" key={l} aria-pressed={results ? choice === l : line === l}
              onClick={() => choose(s, l)}>{lineName(l)}{counts(perLine.get(l)!)}</button>)}
          </div>
        })}
      </nav>
      <section className="kt-page">
        {results ? <>
          <div className="kt-heading">
            <h3 aria-live="polite">{choice ? lineName(choice) : scope?.name || 'Все разделы'}{master && ` · ${visible.length}`}</h3>
            <button onClick={clear}>Сбросить</button>
          </div>
          <select className="kt-scope" aria-label="Раздел поиска" value={scope?.name ?? ''}
            onChange={e => choose(sections.find(s => s.name === e.target.value))}>
            <option value="">Все разделы</option>
            {sections.map(s => <option key={s.name}>{s.name}</option>)}
          </select>
          {scope && <p>{scope.about}</p>}
          {!!crossbows.length && <p className="kt-answer"><Glyph name="xbow" />
            {hasCrossbow ? 'Самострелы есть.' : 'Самострелов нет. Деревянная игрушка не считается оружием.'}</p>}
          {visible.length ? <>
            <div className="kt-results">{visible.slice(0, limit).map(n => card(n))}</div>
            {visible.length > limit && <button className="kt-more" onClick={() => setLimit(limit + pageSize)}>Показать ещё</button>}
          </> : <div className="kt-empty">
            <p>{q ? 'В книге такого нет. Это не запрет: напишите в группу, как ваши мастера возьмутся за дело.' : 'По этому условию знаний нет. Выберите другой раздел или снимите отбор.'}</p>
            <button onClick={() => { clear(); choose(section) }}>Открыть «{section.name}»</button>
          </div>}
        </> : <>
          <div className="kt-heading">
            <div className="kt-medal"><Glyph name={icon(line)} size={34} /></div>
            <div><h3>{lineName(line)}</h3><p>{section.about}</p></div>
          </div>
          <div className="kt-topics">
            <select aria-label="Линия знаний" value={line} onChange={e => choose(section, e.target.value as Line)}>
              {section.lines.map(l => <option value={l} key={l}>{lineName(l)}</option>)}
            </select>
            {!!branches.length && <label>Тема
              <select value={branch} onChange={e => setBranch(e.target.value)}>
                <option value="">Основы</option>
                {branches.map(([id, label]) => <option value={id} key={id}>{label[0].toUpperCase() + label.slice(1)}</option>)}
              </select>
            </label>}
            {counts(current)}
            {overflow && <div className="kt-turn">
              <button aria-label="К предыдущей ступени" onClick={() => turn(-1)}>←</button>
              <button aria-label="К следующей ступени" onClick={() => turn(1)}>→</button>
            </div>}
          </div>
          {visible.length ? <div ref={scroll} key={line + branch} className="kt-scroll" tabIndex={0} role="region" aria-label="Ступени знаний">
            <div className="kt-columns" style={{ minWidth: `max(100%, ${columns.length * 184 - 22}px)` }}>
              <Connections columns={columns} />
              {columns.map((col, i) => <section key={col[0].tier}>
                <h4>{tierName(col[0].tier)}</h4>{col.map(n => card(n, i))}
              </section>)}
            </div>
          </div> : <p className="kt-empty">Здесь пока нет записей.</p>}
          {!branch && !!suggestions.length && <div className="kt-suggestions">
            <h4>Ближайшие шаги{master && ` · ${suggestions.length}`}</h4>
            {suggestions.slice(0, 3).map(n => <button key={n.id} onClick={() => open(n.id)}>{n.name}</button>)}
            {suggestions.length > 3 && <button onClick={() => { choose(section, line); setFilter('Можно изучить') }}>Все варианты ›</button>}
          </div>}
          {!branch && line === 'farm' && <p className="kt-notes">{describe(tree)}</p>}
        </>}
      </section>
    </div>
    {(active || showLevels) && <BookDialog title={active?.name ?? (master ? 'Уровни и порох' : 'Что умеют мастера')} close={close}
      back={() => history.length > 1 ? setHistory(history.slice(0, -1)) : close()}>
      {active ? <TechDetail key={active.id} n={active} stateId={stateId} name={name} tree={tree} stored={stored} buds={buds}
        all={all} other={other} busy={busy} open={open} /> : levelsPanel}
    </BookDialog>}
  </div>
}
