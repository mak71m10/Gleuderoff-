// Карточка персонажа: свои черты, личная шкала, козырь, предыстория, тайна и путь (docs/склад-персонажа.md).
// Чужим людям видна только афиша (роль, фраза, примета): остальное добывает разведка.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { CharacterSheet, EntryFields, Hero, HeroStat, Poster } from '../types'
import { assetUrl } from './ui'
import { emblem, HERO_THEMES, startMotes } from './heroArt'
import './sheet.css'

export const DOMAINS: Record<string, string> = { Т: 'тело', Р: 'рука', У: 'ум', С: 'слово', В: 'воля' }
const HARD = ['', 'легко', 'средне', 'трудно']
const up = (s: string): string => s && s[0].toUpperCase() + s.slice(1)
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches

export const themeOf = (p?: Poster): (typeof HERO_THEMES)[string] => HERO_THEMES[p?.theme ?? ''] ?? HERO_THEMES['лист']
export const themeStyle = (p?: Poster): CSSProperties => { const t = themeOf(p); return { '--h': t.color, '--h2': t.deep } as CSSProperties }

/** Живой фон карточки: искры, волны, листья — у каждой роли свои. Стоит, когда карточки не видно */
export function Motes({ poster }: { poster?: Poster }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => (ref.current && !calm() ? startMotes(ref.current, themeOf(poster)) : undefined), [poster?.theme])
  return <canvas ref={ref} className="hero-motes" aria-hidden="true" />
}

/** Звезда черт: у каждого своё число лучей, свои названия и своя форма */
function StatStar({ stats }: { stats: HeroStat[] }) {
  const n = stats.length, R = 82
  const at = (i: number, r: number): [number, number] => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r] }
  // между лучами форма проваливается к середине: получается звезда, а не многоугольник
  const shape = stats.flatMap(([, , v], i) => {
    const next = stats[(i + 1) % n][2], mid = Math.min(v, next) * 0.052 * R
    return [at(i, (0.12 + v * 0.088) * R), at(i + 0.5, Math.max(7, mid))]
  }).map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ')
  return (
    <svg className="hero-star" viewBox="-100 -100 200 200" aria-hidden="true">
      {[0.34, 0.67, 1].map((k) => <circle key={k} r={R * k} className="ring" />)}
      {stats.map((_, i) => { const [x, y] = at(i, R); return <line key={i} x2={x} y2={y} className="ray" /> })}
      <polygon points={shape} className="body" />
      {stats.map(([, , v], i) => { const [x, y] = at(i, (0.12 + v * 0.088) * R); return <circle key={i} cx={x} cy={y} r={v >= 8 ? 4 : 2.6} className={v <= 2 ? 'dot low' : 'dot'} /> })}
    </svg>
  )
}

function Stats({ stats }: { stats: HeroStat[] }) {
  const top = Math.max(...stats.map((s) => s[2]))
  return (
    <div className="hero-stats">
      <StatStar stats={stats} />
      <ol>{stats.map(([name, d, v]) => (
        <li key={name} className={v <= 2 ? 'low' : v === top ? 'top' : ''}>
          <b>{v}</b><span>{name}<small>{DOMAINS[d]}</small></span>
          <i style={{ '--v': v / 10 } as CSSProperties} />
        </li>
      ))}</ol>
    </div>
  )
}

function Meter({ m }: { m: NonNullable<Hero['meter']> }) {
  const shrink = m.how.startsWith('убывает'), hold = m.care.startsWith('шкалу')
  const cells = Math.min(m.max, 12), on = Math.round((m.now / m.max) * cells)
  return (
    <section className="hero-meter">
      <h3>{m.name}<span>{m.now} из {m.max}</span></h3>
      <div className="cells" role="img" aria-label={`${m.now} из ${m.max}`}>{Array.from({ length: cells }, (_, i) => <i key={i} className={i < on ? 'on' : ''} style={{ animationDelay: `${i * 90}ms` }} />)}</div>
      <p>{up(m.how)}.</p>
      <dl>
        <div><dt>{shrink ? 'Пока держится' : 'На пределе'}</dt><dd>{up(m.full)}</dd></div>
        <div><dt>{hold ? 'Как унять' : 'Осторожно'}</dt><dd>{up(hold ? m.care.replace(/^шкалу /, '') : m.care)}</dd></div>
      </dl>
    </section>
  )
}

function Sealed({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  return open
    ? <section className="hero-secret open"><h3>Тайна</h3><p>{text}</p></section>
    : <button type="button" className="hero-secret" onClick={() => setOpen(true)}><i aria-hidden="true" /><span><b>Тайна</b>Сломать печать</span></button>
}

const Block = ({ title, note, className, children }: { title: string; note?: string; className?: string; children: ReactNode }) => <section className={`hero-block ${className ?? ''}`}>{note && <small>{note}</small>}<h3>{title}</h3>{children}</section>

/** Верх карточки: портрет, имя, роль, фраза. Одинаков для своих и чужих */
export function HeroHead({ f, kind, children }: { f: EntryFields; kind?: string; children?: ReactNode }) {
  const p = f.poster, t = themeOf(p)
  return (
    <header className="hero-head" style={themeStyle(p)}>
      <Motes poster={p} />
      <svg className="hero-mark" viewBox="0 0 100 100" aria-hidden="true">{emblem(t.key)}</svg>
      {f.image && <div className="hero-face"><img src={assetUrl(f.image)} alt="" /></div>}
      <div className="hero-name">
        <p className="hero-kind">{kind}</p>
        <h1>{f.name}</h1>
        {p?.role && <p className="hero-role">{p.role}</p>}
        {f.title && <p className="hero-title">{f.title}</p>}
        {p?.quote && <blockquote>{p.quote}</blockquote>}
        {children}
      </div>
    </header>
  )
}

export function Sheet({ f }: { f: EntryFields }) {
  const s = f.sheet, h = s?.hero, p = f.poster, mystery = f.secret || h?.mystery
  if (!s && !f.omen && !p?.play) return null
  return (
    <div className="hero" style={themeStyle(p)}>
      {p?.play && <div className="hero-play"><p>{p.play}</p>{!!p.hard && <span title="Сложность игры">Играть {HARD[p.hard]}<i className={`h${p.hard}`} /></span>}</div>}
      {s?.stats && <Stats stats={s.stats} />}
      {(h?.meter || h?.ace) && <div className="hero-two">
        {h.meter && <Meter m={h.meter} />}
        {h.ace && <section className="hero-ace"><svg viewBox="0 0 100 100" aria-hidden="true">{emblem(themeOf(p).key)}</svg><small>Козырь, раз в год</small><h3>{h.ace[0]}</h3><p>{up(h.ace[1].replace(/^Раз в год,? /, ''))}</p></section>}
      </div>}
      {h?.trace && <Block title="След в стране" className="trace"><p>{h.trace}</p></Block>}
      {(s?.edge || s?.flaw) && <div className="hero-two">
        {s.edge && <Block note="Сильная сторона" title={s.edge[0]} className="edge"><p>{s.edge[1]}</p></Block>}
        {s.flaw && <Block note="Слабость" title={s.flaw[0]} className="flaw"><p>{s.flaw[1]}</p></Block>}
      </div>}
      {h?.was && <Block title="Что было раньше" className="was"><p>{h.was}</p></Block>}
      {f.omen && <Block title="Примета" className="omen"><p>{f.omen}</p></Block>}
      {s && mystery && <Sealed key={f.name} text={mystery} />}
      {h?.path && <Block title="Личный путь" className="path"><ol>{h.path.map((x) => <li key={x}>{up(x)}</li>)}</ol>{h.reward && <p className="reward">Награда: {h.reward}.</p>}</Block>}
    </div>
  )
}

/** Правка карточки мастером */
export function SheetEditor({ sheet, omen, poster, onChange }: { sheet?: CharacterSheet; omen?: string; poster?: Poster; onChange: (p: { sheet?: CharacterSheet; omen?: string; poster?: Poster }) => void }) {
  const s: CharacterSheet = sheet ?? { t: [2, 2, 2, 2, 2] }, h = s.hero ?? {}, stats = s.stats ?? []
  const KEYS = 'ТРУСВ'
  // ступени для броска всегда следуют за чертами
  const setStats = (next: HeroStat[]): void => onChange({ sheet: { ...s, stats: next, t: s.t.map((x, i) => { const v = next.filter((q) => q[1] === KEYS[i]).map((q) => q[2]); return v.length ? Math.ceil(Math.max(...v) / 2) : x }) } })
  const stat = (i: number, k: 0 | 1 | 2, v: string | number): void => setStats(stats.map((q, n) => (n === i ? (q.map((x, m) => (m === k ? v : x)) as HeroStat) : q)))
  const hero = (p: Partial<Hero>): void => onChange({ sheet: { ...s, hero: { ...h, ...p } } })
  const pair = (k: 'edge' | 'flaw', i: 0 | 1, v: string): void => { const p: [string, string] = [...(s[k] ?? ['', ''])]; p[i] = v; onChange({ sheet: { ...s, [k]: p } }) }
  const ace = (i: 0 | 1, v: string): void => { const p: [string, string] = [...(h.ace ?? ['', ''])]; p[i] = v; hero({ ace: p }) }
  return (
    <fieldset className="sheet-edit">
      <legend>Карточка персонажа</legend>
      <label>Фраза<input value={poster?.quote ?? ''} onChange={(e) => onChange({ poster: { theme: 'лист', ...poster, quote: e.target.value } })} /></label>
      {stats.map(([n, d, v], i) => (
        <div key={i} className="sheet-stat">
          <input aria-label="Название черты" value={n} onChange={(e) => stat(i, 0, e.target.value)} />
          <select aria-label="Область" value={d} onChange={(e) => stat(i, 1, e.target.value)}>{Object.entries(DOMAINS).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select>
          <input aria-label="Сила" type="number" min={1} max={10} value={v} onChange={(e) => stat(i, 2, Math.max(1, Math.min(10, Number(e.target.value) || 1)))} />
          <button type="button" aria-label={`Убрать «${n}»`} onClick={() => setStats(stats.filter((_, k) => k !== i))}>Убрать</button>
        </div>
      ))}
      {stats.length < 7 && <button type="button" onClick={() => setStats([...stats, ['Новая черта', 'У', 5]])}>Добавить черту</button>}
      {h.meter && <label>{h.meter.name}: сейчас<input type="number" min={0} max={h.meter.max} value={h.meter.now} onChange={(e) => hero({ meter: { ...h.meter!, now: Math.max(0, Math.min(h.meter!.max, Number(e.target.value) || 0)) } })} /></label>}
      <div className="sheet-pair">
        <label>Козырь<input value={h.ace?.[0] ?? ''} onChange={(e) => ace(0, e.target.value)} /></label>
        <label>Что он даёт раз в год<input value={h.ace?.[1] ?? ''} onChange={(e) => ace(1, e.target.value)} /></label>
      </div>
      {(['edge', 'flaw'] as const).map((k) => (
        <div key={k} className="sheet-pair">
          <label>{k === 'edge' ? 'Сильная сторона' : 'Слабость'}<input value={s[k]?.[0] ?? ''} onChange={(e) => pair(k, 0, e.target.value)} /></label>
          <label>В чём она<input value={s[k]?.[1] ?? ''} onChange={(e) => pair(k, 1, e.target.value)} /></label>
        </div>
      ))}
      <label>Что было раньше<textarea rows={2} value={h.was ?? ''} onChange={(e) => hero({ was: e.target.value })} /></label>
      <label>Примета: её видят все<input value={omen ?? ''} onChange={(e) => onChange({ omen: e.target.value })} /></label>
    </fieldset>
  )
}
