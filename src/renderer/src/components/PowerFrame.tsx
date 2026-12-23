import { Emblem } from './Herald'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import { PowerGuide } from './PowerGuide'
import { powerGuides } from './powerGuides'
import { PLAYER } from '../player/full'

/**
 * Общий каркас экрана власти. У каждой страны свой рисунок механики, а вокруг него всё одинаковое:
 * шапка (орган, правитель, «как считается власть»), ползунок года и правила под «Подробнее».
 */

/** Что знает о себе карточка организации: имя органа и описание подставляются в шапку и в «Подробнее» */
export interface OrganInfo {
  name: string
  summary?: string
  onOpenCard?: () => void
}
export const OrganContext = createContext<OrganInfo | null>(null)

export function TrialToggle({ label, pressed, onClick, className = 'vl2-btn', context }: {
  label: string
  pressed: boolean
  onClick: () => void
  className?: string
  context?: string
}) {
  // у игрока только положение дел, пробы «что если» — инструмент мастера
  if (PLAYER) return null
  return (
    <button type="button" className={className} aria-label={context ? `${label} · ${context}` : label} aria-pressed={pressed} onClick={onClick}>
      {label}{' '}<span className="vl-trial-state" aria-hidden="true">{pressed ? 'Вкл.' : 'Выкл.'}</span>
    </button>
  )
}

export type PowerKind = keyof typeof powerGuides

export interface PowerRuler {
  id?: string | null
  name: string
  /** кто это: «князь», «Магистр», «ярл» */
  role?: string
}

type Tone = 'ok' | 'warn' | 'bad' | 'mute'
const TONES: Record<string, Tone> = {
  ok: 'ok', calm: 'ok', good: 'ok',
  edge: 'warn', warn: 'warn', due: 'warn', open: 'warn', one: 'warn',
  hot: 'bad', bad: 'bad', miss: 'bad', surface: 'bad', denied: 'bad',
  empty: 'mute', blind: 'mute', mute: 'mute'
}

/** Шапка: портрет правителя, имя органа, кто правит, состояние на выбранный год и «как считается власть» */
export function PowerHead({
  kind,
  title,
  ruler,
  kicker,
  headline,
  sub,
  status,
  tone,
  color,
  onOpen
}: {
  kind: PowerKind
  /** название органа, если экран открыт без карточки организации */
  title?: string
  ruler?: PowerRuler | null
  /** подпись к состоянию: «Книга Дымов, 1010 г.» */
  kicker?: ReactNode
  /** главное на выбранный год: «Отмар Штайн — 72 м. на копьё» */
  headline?: ReactNode
  sub?: ReactNode
  status?: ReactNode
  /** модификатор статуса из экрана (ok / edge / hot / …) */
  tone?: string
  /** цвет статуса, если экран задаёт его сам */
  color?: string
  onOpen?: (id: string) => void
}) {
  const organ = useContext(OrganContext)
  const world = useStore((s) => s.world!)
  const man = ruler?.id ? world.entries.find((e) => e.id === ruler.id) : undefined
  const clickable = !!(man && onOpen)
  const face = ruler ? (
    <button type="button" className="vl-face" disabled={!clickable} onClick={() => man && onOpen?.(man.id)} aria-label={clickable ? `Открыть: ${ruler.name}` : ruler.name}>
      {man?.base.image ? <img src={assetUrl(man.base.image)} alt="" /> : <span>{ruler.name.replace(/^[^A-Za-zА-ЯЁа-яё]+/, '').charAt(0) || <Emblem name="crown" />}</span>}
    </button>
  ) : null
  return (
    <>
      <header className="vl-head">
        {face}
        <div className="vl-title">
          <div className="vl-organ">
            <h3>{organ?.name ?? title}</h3>
            {organ?.onOpenCard && <button type="button" className="vl-open" onClick={organ.onOpenCard}>карточка →</button>}
          </div>
          {ruler && (
            <p className="vl-ruler">
              {ruler.role ?? 'Правит'}: {clickable ? <button type="button" onClick={() => onOpen!(man!.id)}>{ruler.name}</button> : <b>{ruler.name}</b>}
            </p>
          )}
          {(kicker || headline) && (
            <p className="vl-state">
              {kicker && <small>{kicker}</small>}
              {headline && <b>{headline}</b>}
            </p>
          )}
          {sub && <p className="vl-sub">{sub}</p>}
        </div>
        {status && (
          <div className={`vl-status ${tone ? (TONES[tone] ?? tone) : ''}`} style={color ? { borderColor: color, color } : undefined}>
            {status}
          </div>
        )}
      </header>
      <PowerGuide text={powerGuides[kind]} />
    </>
  )
}

/** Ползунок года (или шага) с крупными кнопками «назад» и «вперёд» */
export function YearSlider({
  min,
  max,
  value,
  onChange,
  from,
  to,
  now,
  step = 1,
  label = 'Год'
}: {
  min: number
  max: number
  value: number
  onChange: (v: number) => void
  /** подписи краёв и текущего значения, если ползунок ходит по номерам, а не по годам */
  from?: ReactNode
  to?: ReactNode
  now?: ReactNode
  step?: number
  label?: string
}) {
  const set = (v: number): void => onChange(Math.min(max, Math.max(min, v)))
  return (
    <div className="vl-year">
      <div className="vl-now"><small>{label}</small><b>{now ?? value}</b></div>
      <button type="button" aria-label={`${label}: назад`} aria-disabled={value <= min} onClick={() => value > min && set(value - step)}>‹</button>
      <div className="vl-range">
        <input type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={typeof now === 'string' ? now : undefined} onChange={(e) => onChange(Number(e.target.value))} />
        <div className="vl-ends"><span>{from ?? min}</span><span>{to ?? max}</span></div>
      </div>
      <button type="button" aria-label={`${label}: вперёд`} aria-disabled={value >= max} onClick={() => value < max && set(value + step)}>›</button>
    </div>
  )
}

const bold = (s: string): ReactNode[] => s.split(/\*\*(.+?)\*\*/g).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))

/** Правила и пояснения, свёрнутые под «Подробнее» */
export function PowerRules({ rules, children }: { rules?: string[]; children?: ReactNode }) {
  const organ = useContext(OrganContext)
  if (!rules?.length && !organ?.summary && !children) return null
  return (
    <details className="vl-more">
      <summary>Подробнее: правила и пояснения</summary>
      {organ?.summary && <p className="vl-summary">{bold(organ.summary)}</p>}
      {children}
      {!!rules?.length && (
        <ul>
          {rules.map((r) => <li key={r}>{bold(r)}</li>)}
        </ul>
      )}
    </details>
  )
}

/** Широкий рисунок: на узком экране не сжимается в мелочь, а листается вбок (min — его наименьшая читаемая ширина) */
export function Pic({ min, children }: { min: number; children: ReactNode }) {
  const scroll = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)

  useEffect(() => {
    const element = scroll.current
    if (!element) return
    const measure = () => setOverflow(element.scrollWidth > element.clientWidth)
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [min])

  return (
    <div className="vl-pic" style={{ ['--minw' as string]: `${min}px` }}>
      <div ref={scroll} className="vl-scroll" tabIndex={overflow ? 0 : undefined} role={overflow ? 'region' : undefined} aria-label={overflow ? 'Схема власти с прокруткой' : undefined}>{children}</div>
      {overflow && <span className="vl-hint">⇆ Прокрутка схемы</span>}
    </div>
  )
}
