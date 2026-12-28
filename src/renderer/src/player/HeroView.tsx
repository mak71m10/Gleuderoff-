// «Мой герой»: карточка персонажа без страны. Приказы игрок пишет в сообщения группы, здесь он только смотрит
import { useState } from 'react'
import { useStore } from '../store'
import { useHero } from './hero'
import './hero.css'

export function HeroView() {
  const h = useHero((s) => s.hero)
  const { setView, openMap, openStateCard, select } = useStore.getState()
  const [open, setOpen] = useState(false)
  if (!h) return null
  const toMap = (): void => { select(null); if (useStore.getState().mapId !== 'world') openMap('world'); setView('map'); useHero.setState((s) => ({ near: s.near + 1 })) }
  return (
    <div className="page hero-page">
      <article className="hero-book">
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
        <div className="hb-cols">
          <div>
            {h.черты.length > 0 && <section><h2>Каков он</h2>{h.черты.map(([n, o, v, t]) => (
              <div className="hb-trait" key={n}><h3>{n}</h3>
                {v > 0 && <div className="hb-marks" role="img" aria-label={`${v} из 10`}>{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < v ? 'on' : ''} />)}</div>}
                <p>{[o, t].filter(Boolean).join('. ')}</p></div>))}
            </section>}
            {h.козырь[0] && <section><h2>Козырь</h2><h3>{h.козырь[0]}</h3><p>{h.козырь[1]}</p></section>}
            {(h.сила || h.слабость) && <section><h2>Сильная сторона и слабость</h2>{h.сила && <p><b>Сила.</b> {h.сила}</p>}{h.слабость && <p><b>Слабость.</b> {h.слабость}</p>}</section>}
            {h.тайна && <section className="hb-secret"><h2>Тайна</h2>{open ? h.тайна.split('\n\n').map((p) => <p key={p}>{p}</p>) : <button type="button" onClick={() => setOpen(true)}>Сломать печать</button>}</section>}
          </div>
          <div>
            {h.шкалы.length > 0 && <section><h2>Что меняется</h2>{h.шкалы.map(([n, v, m, t]) => (
              <div className="hb-scale" key={n}><h3>{n}<span>{v} из {m}</span></h3><div className="hb-bar"><b style={{ width: `${v / m * 100}%` }} /></div><p>{t}</p></div>))}
            </section>}
            {h.хозяйство && <section><h2>Своё хозяйство</h2><p>{h.хозяйство.слова}</p><dl className="hb-own">{h.хозяйство.строки.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></section>}
            {h.путь.цель && <section><h2>Путь</h2><h3>{h.путь.цель}</h3><ol>{h.путь.шаги.map(([t, done]) => <li key={t} className={done ? 'done' : ''}>{t}</li>)}</ol>{h.путь.награда && <p>Награда: {h.путь.награда}</p>}</section>}
            {h.люди.length > 0 && <section><h2>Кто рядом</h2><ul>{h.люди.map(([n, r, t, i]) => <li className="hb-man" key={n}>{i ? <img src={i} alt="" /> : <u>{n[0]}</u>}<div><b>{n}</b><small>{r}</small>{t}</div></li>)}</ul></section>}
            {h.вещи.length > 0 && <section><h2>Вещи</h2><ul>{h.вещи.map((v) => <li key={v}>{v}</li>)}</ul></section>}
            {h.летопись.length > 0 && <section><h2>Летопись</h2><ul>{h.летопись.map(([a, b]) => <li className="hb-log" key={a + b}><b>{a}</b><span>{b}</span></li>)}</ul></section>}
          </div>
        </div>
      </article>
    </div>
  )
}
