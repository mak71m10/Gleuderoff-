// «Герои»: за кого играть. Открытые афиши правителей — их видит любой, тайны и черты раскрываются выбравшему
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { existsAt, resolve } from '../temporal'
import { assetUrl } from './ui'
import { emblem, HERO_THEMES } from './heroArt'
import { themeOf, themeStyle } from './Sheet'
import './sheet.css'

const LEVEL = ['Любая сложность', 'Легко', 'Средне', 'Трудно']

export function HeroesView() {
  const world = useStore((s) => s.world!), date = useStore((s) => s.date)
  const setView = useStore((s) => s.setView), select = useStore((s) => s.select)
  const [theme, setTheme] = useState(''), [hard, setHard] = useState(0), [q, setQ] = useState('')
  const all = useMemo(() => {
    const byId = new Map(world.entries.map((e) => [e.id, e])), out = new Map<string, { id: string; f: ReturnType<typeof resolve<(typeof world.entries)[number]['base']>>; lands: string[] }>()
    for (const s of world.states) {
      if (!existsAt(s, date)) continue
      const b = resolve(s, date), e = byId.get(b.rulerId ?? '')
      if (!e?.base.poster?.role) continue
      const old = out.get(e.id)
      if (old) old.lands.push(b.name); else out.set(e.id, { id: e.id, f: resolve(e, date), lands: [b.name] })
    }
    return [...out.values()].sort((a, b) => a.lands[0].localeCompare(b.lands[0], 'ru'))
  }, [world, date])
  const text = q.trim().toLowerCase()
  const list = all.filter(({ f, lands }) => (!theme || f.poster!.theme === theme) && (!hard || f.poster!.hard === hard) && (!text || [f.name, f.poster!.role, ...lands].join(' ').toLowerCase().includes(text)))
  return (
    <div className="heroes">
      <header>
        <h1>Герои</h1>
        <p>За кого играть. Черты, козырь и тайна героя откроются тому, кто его возьмёт.</p>
        <div className="heroes-find">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Имя или страна" aria-label="Имя или страна" />
          <select value={theme} onChange={(e) => setTheme(e.target.value)} aria-label="Кто это">
            <option value="">Все герои</option>
            {Object.values(HERO_THEMES).map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
          </select>
          <select value={hard} onChange={(e) => setHard(Number(e.target.value))} aria-label="Сложность">{LEVEL.map((x, i) => <option key={x} value={i}>{x}</option>)}</select>
        </div>
      </header>
      {list.length === 0 && <p className="heroes-none">Таких героев нет. Попробуйте другую страну или сложность.</p>}
      <div className="heroes-grid">{list.map(({ id, f, lands }) => (
        <button key={id} type="button" className="heroes-card" style={themeStyle(f.poster)} onClick={() => { setView('character'); select({ type: 'entry', id }) }}>
          {f.image && <img src={assetUrl(f.image)} alt="" loading="lazy" />}
          <svg viewBox="0 0 100 100" aria-hidden="true">{emblem(themeOf(f.poster).key)}</svg>
          <span className="text">
            <small>{lands.join(', ')}</small>
            <b>{f.poster!.role}</b>
            <span>{f.name}</span>
            <q>{f.poster!.quote?.replace(/[«»]/g, '')}</q>
          </span>
        </button>
      ))}</div>
    </div>
  )
}
