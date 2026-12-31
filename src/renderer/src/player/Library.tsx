// Библиотека игрока: книги, летописи, законы и договоры, которые его герой может прочесть. Чистка тайн — scripts/player/books.mjs
import { useDeferredValue, useMemo, useState } from 'react'
import { create } from 'zustand'
import { useStore } from '../store'
import { bookTheme, docKind, isSheet } from '../books'
import { BookReader, emblemSvg } from '../components/BookReader'
import { DocSheet } from '../components/DocSheet'
import { CoatOfArms } from '../components/Heraldry'
import { Icon } from '../components/Icon'

import type { Entry } from '../types'
import { playerHome } from './full'
import './library.css'

const SHELVES: [string, string][] = [['book', 'Книги и учебники'], ['act', 'Новые законы и договоры'], ['gazette', 'Вестники'], ['chronicle', 'Летописи'], ['law', 'Законы'], ['decree', 'Указы и грамоты'], ['treaty', 'Договоры'], ['letter', 'Письма']]
const shelfOf = (e: Entry): string => {
  if (e.base.act) return 'act'
  const k = docKind(e)
  if (k === 'codex' || (k === 'book' && !/^lore-book/.test(e.id))) return 'law'
  return k === 'book' || k === 'textbook' || k === 'prayer' ? 'book' : k
}
const useShelf = create<{ shelf: string; land: string }>(() => ({ shelf: 'book', land: '' }))
const ruOrder = new Intl.Collator('ru')
const books = (entries: Entry[]): Entry[] => entries.filter((e) => e.kind === 'note' && !!e.base.body)

export function Library() {
  const world = useStore((s) => s.world!)
  const selection = useStore((s) => s.selection)
  const select = useStore((s) => s.select)
  const { shelf, land } = useShelf()
  const [text, setText] = useState('')
  const q = useDeferredValue(text).trim().toLowerCase()
  const all = useMemo(() => books(world.entries).sort((a, b) => ruOrder.compare(a.base.name, b.base.name)), [world.entries])
  const states = useMemo(() => new Map(world.states.map((s) => [s.base.name, s])), [world.states])
  const lands = useMemo(() => [...new Set(all.flatMap((e) => e.base.tags.filter((t) => states.has(t))))].sort(ruOrder.compare), [all, states])
  const mine = world.states.find((s) => s.id === playerHome())?.base.name
  const found = all.filter((e) => (!land || e.base.tags.includes(land)) && (!q || `${e.base.name} ${e.base.title} ${e.base.tags.join(' ')}`.toLowerCase().includes(q)))
  const count = (k: string): number => found.filter((e) => shelfOf(e) === k).length
  // на пустой полке показывать нечего: берём первую, где что-то нашлось
  const at = count(shelf) ? shelf : SHELVES.find(([k]) => count(k))?.[0] ?? shelf
  const own = (e: Entry): number => mine && e.base.tags.includes(mine) ? 0 : 1
  const shown = found.filter((e) => shelfOf(e) === at).sort((a, b) => at === 'gazette' || at === 'act' ? (b.from ?? 0) - (a.from ?? 0) : own(a) - own(b))
  const open = selection?.type === 'entry' ? all.find((e) => e.id === selection.id) : undefined
  return (
    <div className="lib">
      <header className="lib-head">
        <h1>Книги и договоры</h1>
        <div className="search"><Icon name="search" size={16} /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Найти книгу" aria-label="Найти книгу" /></div>
        <select value={land} onChange={(e) => useShelf.setState({ land: e.target.value })} aria-label="Страна">
          <option value="">Все страны</option>
          {mine && lands.includes(mine) && <option value={mine}>Моя страна: {mine}</option>}
          {lands.filter((x) => x !== mine).map((x) => <option key={x}>{x}</option>)}
        </select>
      </header>
      <nav className="lib-tabs" aria-label="Полки">
        {SHELVES.filter(([k]) => count(k)).map(([k, name]) => <button key={k} type="button" aria-pressed={k === at} onClick={() => useShelf.setState({ shelf: k })}>{name} <i>{count(k)}</i></button>)}
      </nav>
      <div className="lib-shelf">
        {shown.map((e) => {
          const t = bookTheme(e), sheet = isSheet(docKind(e))
          const arms = e.base.tags.map((x) => states.get(x)).filter((s) => s?.base.heraldry).slice(0, 2)
          return (
            <button key={e.id} type="button" className={sheet ? 'lib-sheet' : 'lib-book'} onClick={() => select({ type: 'entry', id: e.id })}
              style={sheet ? { ['--ink' as string]: t.cover[0] } : { ['--c1' as string]: t.cover[0], ['--c2' as string]: t.cover[1], ['--ink' as string]: t.coverInk }}>
              <span className="lib-kind">{sheet && docKind(e) === 'treaty' ? 'Договор' : t.kind}</span>
              {e.base.act && <span className={`act-mark act-${e.base.act.tone}`}>{e.base.act.status}</span>}
              {arms.length ? <span className="lib-arms">{arms.map((s) => <CoatOfArms key={s!.id} heraldry={s!.base.heraldry!} size={46} />)}</span> : <span className="lib-emblem" dangerouslySetInnerHTML={{ __html: emblemSvg(t, 58) }} />}
              <b>{e.base.name}</b>
              {e.base.title && e.base.title !== e.base.name && <small>{e.base.title}</small>}
            </button>
          )
        })}
        {!shown.length && <p className="muted">Такой книги здесь нет.</p>}
      </div>
      {open && (isSheet(docKind(open)) ? <DocSheet entry={open} onClose={() => select(null)} /> : <BookReader entry={open} onClose={() => select(null)} />)}
    </div>
  )
}

/** в карточке страны: сколько её книг известно и вход в библиотеку сразу на её полку */
export function StateBooks({ name }: { name: string }) {
  const entries = useStore((s) => s.world!.entries)
  const list = useMemo(() => books(entries).filter((e) => e.base.tags.includes(name)), [entries, name])
  if (!list.length) return null
  return (
    <button type="button" className="lib-door" onClick={() => {
      useShelf.setState({ land: name, shelf: 'law' })
      const s = useStore.getState()
      s.openStateCard(null); s.select(null); s.setView('note')
    }}>
      <Icon name="scroll" size={20} /><span><b>Законы, летописи и договоры</b><small>{name}: {list.length}</small></span>
    </button>
  )
}
