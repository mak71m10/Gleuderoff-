import { Emblem } from './Herald'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { resolve } from '../temporal'
import { describe, kinds, lines, marks, matches, normalize, owns, type Attainment, type CountryTree, type Knowledge, type Status } from '../techTree'
import { SPROUT, growTree, landsOf, settled, studyCost, studyDays } from '../techGrowth'
import { GOOD, fmtMarks, journalAdd } from '../economy'
import { studyDiscount, studySupplies } from '../ventureActions'
import { formatDate, toParts } from '../calendar'
import { Glyph } from './Glyph'
import { mountTree } from './knowledgeScene'
import { Invent } from './Invent'

/** одновременно в стране осваивают не больше трёх новых дел: мастеров на всех не хватит */
export const STUDY_SLOTS = 3

function Seal({ status }: { status: Status }) {
  return <span className="kt-seal" style={{ color: marks[status][0] }}>
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d={marks[status][1]} /></svg>{status}
  </span>
}

/** прямой ответ на вопрос «есть это у страны или нет» */
const verdict = (a?: Attainment): string => !a ? 'Этого нет.' : a.s === 'осваивают' ? 'Пока нет, но уже осваивают.' : a.s === 'тайна' ? 'Есть, но держат в тайне.' : a.s === 'знают' ? 'Есть.' : a.s === 'слышали' ? 'Нет. Только слышали от других.' : a.s === 'утрачено' ? 'Нет. Умели раньше, но забыли.' : 'Этого нет.'

function Local({ info, name }: { info?: Attainment; name: string }) {
  return <div className="kt-local">
    <p className="kt-verdict">{verdict(info)}</p>
    <strong>{name}</strong> {info ? <Seal status={info.s} /> : '· нет в древе'}
    {info?.how && <p>{info.how}</p>}
    {(info?.who || info?.since != null) && <small>{info.who && 'Кто держит — ' + info.who}
      {info.since != null && (info.who ? ' · с ' : 'С ') + info.since + ' г.'}</small>}
  </div>
}

type Props = { nodes: Knowledge[]; stateId: string; name: string; tree: CountryTree }

export default function KnowledgeTree({ nodes, stateId, name, tree: stored }: Props) {
  const world = useStore(s => s.world!)
  const master = useStore(s => s.masterMode)
  const mutate = useStore(s => s.mutate)
  const states = useStore(s => s.world!.states)
  const date = useStore(s => s.date)
  const options = useMemo(() => states.filter(s => s.id !== stateId).map(s => {
    const f = resolve(s, date)
    return { id: s.id, name: f.name, tree: f.tech?.tree }
  }).filter(s => s.tree).sort((a, b) => a.name.localeCompare(b.name, 'ru')), [states, date, stateId])
  const [partner, compare] = useState('')
  const provinces = world.provinces, calendar = world.calendar
  const levels = states.find(s => s.id === stateId)?.base.tech?.levels
  const lands = useMemo(() => landsOf(world, stateId, date), [provinces, stateId, date]) // eslint-disable-line react-hooks/exhaustive-deps
  const grown = useMemo(() => growTree(stateId, (levels ?? {}) as Record<string, number>, stored, lands, date), [stateId, levels, stored, lands, date])
  const tree = grown.tree
  const mate = options.find(s => s.id === partner)
  const theirs = useMemo(() => mate && growTree(mate.id, (states.find(s => s.id === mate.id)?.base.tech?.levels ?? {}) as Record<string, number>, mate.tree!, landsOf(world, mate.id, date), date), [mate, states, date]) // eslint-disable-line react-hooks/exhaustive-deps
  const other = useMemo(() => mate && theirs && { ...mate, tree: theirs.tree }, [mate, theirs])
  const buds = grown.buds
  const [query, search] = useState('')
  const [line, filter] = useState('')
  const [own, limit] = useState(false)
  const [selected, select] = useState('')
  const [list, showList] = useState(false)
  const [failed, fail] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  const scene = useRef<ReturnType<typeof mountTree>>()
  // чего страна не знает, того нет и в её древе: ни камня, ни строки в списке
  const all = useMemo(() => {
    const seen = (a?: Attainment) => !!a && a.s !== 'не знают'
    const mine = (n: Knowledge) => seen(tree[n.id]) || buds.has(n.id) || seen(other?.tree?.[n.id])
    return [...nodes.filter(mine), ...new Set([...grown.nodes, ...(theirs?.nodes ?? [])].filter(mine))]
  }, [nodes, tree, other, grown, theirs, buds])
  const [ready, onlyBuds] = useState(false)
  const q = normalize(query)
  const visible = useMemo(() => all.filter(n => (!line || n.line === line) && (!ready || buds.has(n.id)) && (!own || owns(tree[n.id]))
    && matches(n, q, tree[n.id], other?.tree?.[n.id])).sort((a, b) =>
    (q ? Number(normalize(b.name).includes(q)) - Number(normalize(a.name).includes(q)) : 0) || a.tier - b.tier),
    [all, line, own, q, tree, other, ready, buds])
  const active = all.find(n => n.id === selected)
  // Поиск может оставить один узел. При выборе вернём соседей, чтобы видеть обе стороны пути.
  const shown = useMemo(() => {
    if (!active || !(q || line || ready)) return visible
    const matches = new Set(visible)
    const adjacent = new Set(active.needs.map(p => p.id))
    return all.filter(n => matches.has(n) || ((!own || owns(tree[n.id])) &&
      (adjacent.has(n.id) || n.needs.some(p => p.id === active.id))))
  }, [active, q, line, visible, all, own, tree, ready])
  const filtered = !!(q || line || own || ready)
  const results = list || filtered || failed
  const clear = () => { filter(''); search(''); limit(false); onlyBuds(false); showList(false) }

  // При первой загрузке высота вкладки меняется после Suspense.
  useLayoutEffect(() => {
    host.current?.closest('.state-card')?.querySelector('.sc-tabs')?.scrollIntoView({ block: 'start' })
  }, [])

  useEffect(() => {
    if (!host.current || !all.length) return
    try {
      const view = mountTree(host.current, all, tree, other?.tree, buds, select)
      scene.current = view
      fail(false)
      return () => { view.dispose(); scene.current = undefined }
    } catch (e) {
      console.warn('Не удалось открыть древо в 3D', e)
      fail(true)
    }
  }, [all, tree, other, buds])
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
      <small>{a ? <Seal status={a.s} /> : buds.has(n.id) ? <span className="kt-bud"><Glyph name="bud" size={15} /> почка</span> : 'нет в древе'}
        {other && <> / {b ? <Seal status={b.s} /> : 'нет в древе'}</>}</small>
      {why && <span className="kt-why">{why}</span>}
    </button>
  }
  const successors = active && all.filter(n => n.needs.some(p => p.id === active.id))
  // что начато, но ещё не освоено
  const learning = Object.entries(tree).filter(([, a]) => a?.s === 'осваивают' && a.until != null && a.until > date).map(([id, a]) => ({ n: all.find(n => n.id === id), a: a! })).filter(x => x.n)
  const setNode = (id: string, a: Attainment | null, cost = 0) => mutate(w => {
    const b = w.states.find(s => s.id === stateId)?.base
    if (!b?.tech) return
    const next = { ...(b.tech.tree ?? {}) }
    if (a) next[id] = a; else delete next[id]
    b.tech = { ...b.tech, tree: next }
    const node = SPROUT.get(id)
    if (cost && node) studySupplies(w, w.states.find(s => s.id === stateId)!, date, node, true)
    if (cost && b.econ) journalAdd(b.econ, date, -cost, `изучают: ${SPROUT.get(id)?.name}`, 'other')
  })
  const busy = learning.length
  const Study = ({ n }: { n: Knowledge }) => {
    const w = useStore.getState().world!, st = w.states.find(s => s.id === stateId)!, stuff = studySupplies(w, st, date, n)
    const cost = Math.round(studyCost(n) * (1 - studyDiscount(w, st, date))) + (stuff?.cost ?? 0), days = studyDays(n), full = busy >= STUDY_SLOTS
    return <div className="kt-study">
      <p className="kt-verdict">Этого пока нет, но можно изучить.</p>
      <p>{fmtMarks(cost)} и {days / 100} мес.{stuff && <> Сюда входит {GOOD[stuff.good].name.toLowerCase()}, {stuff.qty} мер{stuff.stock ? `, со склада ${stuff.stock}` : ''}.</>}{full && <b> Мастера заняты: осваивают уже {busy} из {STUDY_SLOTS}.</b>}</p>
      {!master && <p>Чтобы начать, напишите приказ в группе.</p>}
      {master && <button disabled={full} onClick={() => setNode(n.id, { s: 'осваивают', since: toParts(calendar, date).year, until: date + days }, cost)}>Начать изучение</button>}
    </div>
  }
  const lineName = (n: Knowledge) => lines.find(l => l.key === n.line)?.name
  const local = all.filter(n => n.only && tree[n.id])
  const exceptions = all.filter(n => tree[n.id]?.how && !owns(tree[n.id]))
  return <div className="kt">
    <p className="kt-summary">{describe(tree)}</p>
    <div className="kt-tools">
      <input type="search" aria-label="Поиск по древу" placeholder="Поиск по древу" value={query}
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
            <div className="kt-hint">{other ? 'Внешняя оболочка · ' + other.name : 'Вращайте древо · Приблизьте ветвь · Выберите плод или почку'}</div>
          </>}
      </div>
      <aside ref={panel} className="kt-panel" aria-live="polite">
        {active ? <>
          <button className="kt-back" onClick={() => select('')}>‹ {results ? 'К списку' : 'К обзору'}</button>
          <div className="kt-meta">{lineName(active)} · {kinds[active.kind]} · Ступень {active.tier}</div>
          <h3>{active.name}</h3>
          <p>{active.what}</p>
          {buds.has(selected) ? <Study n={active} /> : <Local info={tree[selected]} name={name} />}
          {tree[selected]?.until != null && tree[selected]!.s === 'осваивают' && <p>Освоят {formatDate(calendar, tree[selected]!.until!).replace(/\.$/, '')}.</p>}
          {master && SPROUT.has(selected) && <label className="kt-set">Мастер:
            <select value={stored[selected] ? settled(stored[selected]!, date).s : ''} onChange={e => setNode(selected, e.target.value ? { s: e.target.value as Status, how: 'Решение мастера.' } : null)}>
              <option value="">по уровню страны</option>{(Object.keys(marks) as Status[]).map(s => <option key={s}>{s}</option>)}
            </select></label>}
          {other && <Local info={other.tree?.[selected]} name={other.name} />}
          {master && ['знают', 'тайна'].includes(tree[selected]?.s ?? '') && <Invent key={selected} root={active} stateId={stateId} busy={busy} />}
          {active.blocks && <><h4>Что мешает</h4><p>{active.blocks}</p></>}
          <h4>Что нужно</h4>
          {active.needs.length ? active.needs.map(p => {
            const n = all.find(x => x.id === p.id)
            return n && entry(n, p.why)
          }) : <p>Основа ветви</p>}
          <h4>Что откроет</h4>
          <ul>{active.gives.map(g => <li key={g}>{g}</li>)}</ul>
          {successors?.map(n => entry(n, n.needs.find(p => p.id === selected)?.why))}
          {active.graft && <p className="kt-meta">Своё изобретение: ветвь, которой нет ни у кого.</p>}
          {(active.year != null || active.where) && <p className="kt-meta">Впервые · {[active.where, active.year != null && active.year + ' г.'].filter(Boolean).join(' · ')}</p>}
        </> : results ? <>
          {(!failed || filtered) && <button className="kt-back" onClick={clear}>{filtered ? 'Сбросить фильтры' : '‹ К обзору'}</button>}
          <h3>Познания · {visible.length}</h3>
          {other && <p>{name} / {other.name}</p>}
          {visible.slice(0, 160).map(n => entry(n))}
          {visible.length > 160 && <p>Ещё {visible.length - 160}. Уточните поиск или выберите линию.</p>}
        </> : <>
          <div className="kt-meta">Особенности страны</div>
          <h3>{name}</h3>
          {other && <p>Сравнение с другой страной. Сначала указан местный статус, затем — {other.name}.</p>}
          <div className="kt-sum"><span><b>{all.filter(n => owns(tree[n.id])).length}</b>знают</span><button onClick={() => { clear(); onlyBuds(true) }}><b>{buds.size}</b>почек</button><span><b>{learning.length}/{STUDY_SLOTS}</b>осваивают</span></div>
          <p className="kt-more">Почка — то, что можно начать изучать прямо сейчас. Освоите одну, и за ней откроется следующая. Дальше ветвь пока не видна никому.</p>
          {learning.map(x => entry(x.n!, `освоят ${formatDate(calendar, x.a.until!)}`))}
          {!!local.length && <h4>Своё</h4>}
          {local.map(n => entry(n))}
          {other && <><h4>{other.name}</h4>{all.filter(n => n.only && other.tree?.[n.id]).map(n => entry(n))}</>}
          {!!exceptions.length && <h4>Границы познаний</h4>}
          {exceptions.slice(0, 3).map(n => entry(n))}
          <button className="kt-back" onClick={() => showList(true)}>Все познания по ступеням ›</button>
        </>}
      </aside>
    </div>
    <div className="kt-legend">
      {(Object.keys(marks) as Status[]).filter(s => s !== 'не знают').map(s => <Seal key={s} status={s} />)}
    </div>
    <div className="kt-key"><span className="kt-bud"><Glyph name="bud" size={15} /> Почка: можно изучать</span> ● Знание　◆ Ресурс　◼ Учреждение　<Emblem name="reagents" /> Магия
      <span className="kt-in">↘ Что нужно</span><span className="kt-out">↗ Что откроет</span></div>
  </div>
}
