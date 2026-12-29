// «Мой герой»: карточка персонажа без страны. Приказы игрок пишет в сообщения группы, здесь он только смотрит.
// У каждого героя свой облик (поле «облик» в его файле): раскладка, шрифт, цвета, картина и то, чем считают его черты.
import { useState, type CSSProperties, type ReactNode } from 'react'
import { useStore } from '../store'
import { useHero, type Hero, type HeroLook } from './hero'
import './hero.css'
import './hero-looks.css'

type Part = 'черты' | 'козырь' | 'сила' | 'тайна' | 'шкалы' | 'хозяйство' | 'путь' | 'люди' | 'вещи' | 'летопись'
/** порядок разделов по столбцам: у каждого облика свой */
const ORDER: Record<HeroLook['вид'], Part[][]> = {
  книга: [['черты', 'козырь', 'сила', 'тайна'], ['шкалы', 'хозяйство', 'путь', 'люди', 'вещи', 'летопись']],
  кости: [['черты', 'козырь'], ['шкалы', 'сила', 'путь', 'хозяйство', 'тайна'], ['люди', 'вещи', 'летопись']],
  чешуя: [['путь', 'вещи', 'летопись', 'люди'], ['черты', 'шкалы', 'козырь', 'сила', 'хозяйство', 'тайна']],
  зал: [['люди'], ['черты'], ['шкалы', 'путь', 'хозяйство'], ['козырь', 'сила', 'вещи', 'летопись'], ['тайна']],
  хутор: [['хозяйство', 'путь', 'вещи', 'летопись'], ['черты', 'козырь', 'сила', 'шкалы', 'люди', 'тайна']]
}
const PIPS: [number, number][][] = [[], [[2, 2]], [[1, 1], [3, 3]], [[1, 1], [2, 2], [3, 3]], [[1, 1], [3, 1], [1, 3], [3, 3]], [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]]]
const Die = ({ n }: { n: number }): JSX.Element => <svg viewBox="0 0 40 40" className="hb-die"><rect x="1.5" y="1.5" width="37" height="37" rx="8" />{PIPS[n].map(([x, y]) => <circle key={`${x}${y}`} cx={x * 10} cy={y * 10} r="3.5" />)}</svg>
/** один знак счёта: монета, чешуйка, коготь или зарубка */
const SIGN: Record<string, ReactNode> = {
  кости: <><circle cx="10" cy="12" r="8.5" /><circle cx="10" cy="12" r="5.4" className="in" /></>,
  чешуя: <><path d="M10 1C15 4 19 8 18.500 13C18 18 14 21 10 23.500C6 21 2 18 1.500 13C1 8 5 4 10 1Z" /><path d="M10 4V20" className="in" /></>,
  зал: <path d="M4 1C12 3 18 11 15 23C12 15 8 11 2 9C1 5 2 2 4 1Z" />,
  хутор: <path d="M7 1L13 1L11.500 23L8.500 23Z" />
}
function Count({ look, n, of, dice }: { look: HeroLook['вид']; n: number; of: number; dice?: boolean }): JSX.Element {
  const say = { role: 'img', 'aria-label': `${n} из ${of}` }
  if (look === 'книга') return dice ? <div className="hb-marks" {...say}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</div> : <div className="hb-bar" {...say}><b style={{ width: `${n / of * 100}%` }} /></div>
  if (look === 'кости' && dice) return <div className="hb-dice" {...say}><Die n={Math.ceil(n / 2)} /><Die n={Math.floor(n / 2)} /></div>
  return <div className="hb-count" {...say}>{Array.from({ length: of }, (_, i) => <svg key={i} viewBox="0 0 20 24" className={i < n ? 'on' : ''}>{SIGN[look]}</svg>)}</div>
}

function parts(h: Hero, look: HeroLook, open: boolean, setOpen: (v: boolean) => void): Record<Part, ReactNode> {
  const v = look.вид
  return {
    черты: h.черты.length > 0 && <section className="s-traits"><h2>Каков он</h2><div className="hb-list">{h.черты.map(([n, o, k, t]) => (
      <div className="hb-trait" key={n}><h3>{n}</h3>{k > 0 && <Count look={v} n={k} of={10} dice />}<p>{[o, t].filter(Boolean).join('. ')}</p></div>))}</div></section>,
    козырь: h.козырь[0] && <section className="s-ace"><h2>Козырь</h2><h3>{h.козырь[0]}</h3><p>{h.козырь[1]}</p></section>,
    сила: (h.сила || h.слабость) && <section className="s-edge"><h2>Сильная сторона и слабость</h2>{h.сила && <p><b>Сила.</b> {h.сила}</p>}{h.слабость && <p><b>Слабость.</b> {h.слабость}</p>}</section>,
    тайна: h.тайна && <section className="hb-secret"><h2>Тайна</h2>{open ? <div className="hb-told">{h.тайна.split('\n\n').map((p) => <p key={p}>{p}</p>)}</div> : <button type="button" onClick={() => setOpen(true)}>{look.печать || 'Сломать печать'}</button>}</section>,
    шкалы: h.шкалы.length > 0 && <section className="s-scales"><h2>Что меняется</h2>{h.шкалы.map(([n, k, m, t]) => (
      <div className="hb-scale" key={n}><h3>{n}<span>{k} из {m}</span></h3><Count look={v} n={k} of={m} /><p>{t}</p></div>))}</section>,
    хозяйство: h.хозяйство && <section className="s-own"><h2>Своё хозяйство</h2><p>{h.хозяйство.слова}</p><dl className="hb-own">{h.хозяйство.строки.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></section>,
    путь: h.путь.цель && <section className="s-path"><h2>Путь</h2><h3>{h.путь.цель}</h3><ol>{h.путь.шаги.map(([t, done]) => <li key={t} className={done ? 'done' : ''}>{t}</li>)}</ol>{h.путь.награда && <p>Награда: {h.путь.награда}</p>}</section>,
    люди: h.люди.length > 0 && <section className="s-people"><h2>Кто рядом</h2><ul>{h.люди.map(([n, r, t, i]) => <li className="hb-man" key={n}>{i ? <img src={i} alt="" /> : <u>{n[0]}</u>}<div><b>{n}</b><small>{r}</small>{t}</div></li>)}</ul></section>,
    вещи: h.вещи.length > 0 && <section className="s-things"><h2>Вещи</h2><ul>{h.вещи.map((x) => <li key={x}>{x}</li>)}</ul></section>,
    летопись: h.летопись.length > 0 && <section className="s-log"><h2>Летопись</h2><ul>{h.летопись.map(([a, b]) => <li className="hb-log" key={a + b}><b>{a}</b><span>{b}</span></li>)}</ul></section>
  }
}

export function HeroView() {
  const h = useHero((s) => s.hero)
  const { setView, openMap, openStateCard, select } = useStore.getState()
  const [open, setOpen] = useState(false)
  if (!h) return null
  const look: HeroLook = h.облик && ORDER[h.облик.вид] ? h.облик : { вид: 'книга' }
  const toMap = (): void => { select(null); if (useStore.getState().mapId !== 'world') openMap('world'); setView('map'); useHero.setState((s) => ({ near: s.near + 1 })) }
  const p = parts(h, look, open, setOpen), own = Object.fromEntries(Object.entries(look.цвета ?? {}).map(([k, v]) => ['--' + k, v])) as CSSProperties
  return (
    <div className={`page hero-page look-${look.вид}`} style={own}>
      <article className="hero-book">
        {look.сцена && <img className="hb-scene" src={look.сцена} alt="" />}
        <header className="hb-top">
          {h.портрет ? <img src={h.портрет} alt={h.имя} /> : <span />}
          <div className="hb-who">
            <h1>{h.имя}</h1>
            <p className="hb-rank">{h.кто}</p>
            <p>{h.сейчас}</p>
            <dl>{[...h.анкета, ['Здоровье', h.здоровье], ['Кошель', h.кошель]].filter(([, b]) => b).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
          </div>
        </header>
        {h.карта && <section className="hb-place">
          <div><h2>{h.карта.имя}</h2><p>{h.место.слова}</p></div>
          <div className="hb-go">
            <button type="button" className="main" onClick={toMap}>Показать на карте</button>
            {h.фракция && <button type="button" className="main" onClick={() => setView('domain')}>{h.фракция.domain.name}: армия и казна</button>}
            {h.карта.город && <button type="button" onClick={() => openMap(h.карта!.город!)}>Войти в {h.карта.имя}</button>}
            {h.карта.страна && <button type="button" onClick={() => openStateCard(h.карта!.страна!)}>{h.страна}</button>}
          </div>
        </section>}
        <div className="hb-cols">{ORDER[look.вид].map((col, i) => <div key={i} className={`hb-col c${i + 1}`}>{col.map((k) => p[k] && <div className="hb-part" key={k}>{p[k]}</div>)}</div>)}</div>
      </article>
    </div>
  )
}
