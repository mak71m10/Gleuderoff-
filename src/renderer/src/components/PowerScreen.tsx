import { Emblem } from './Herald'
import { useCallback, useContext, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import { OrganContext, Pic, YearSlider, type PowerKind, type PowerRuler } from './PowerFrame'
import { PowerGuide } from './PowerGuide'
import { powerGuides } from './powerGuides'
import './power.css'
import './power-legacy.css'

/**
 * Единый экран власти. Порядок у всех стран один и тот же:
 * кто правит и почему → 2–3 крупные цифры и «Как это работает» → картинка механики → ползунок года →
 * «Когда власть ломается» → свёрнутые разделы. Экран страны отдаёт только содержимое.
 */

export type Tone = 'ok' | 'warn' | 'bad' | 'mute'

export interface PowerStat {
  v: ReactNode
  l: ReactNode
  tone?: Tone
}

export interface PowerSection {
  title: string
  body: ReactNode
}

const bold = (s: string): ReactNode[] => s.split(/\*\*(.+?)\*\*/g).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))

/** Нажимаемая часть SVG-картинки: курсор, подсветка, подсказка и клавиатура — одинаково у всех стран */
export function Hot({ onClick, tip, className, expanded, children }: { onClick: () => void; tip: string; className?: string; expanded?: boolean; children: ReactNode }) {
  return (
    <g
      className={`vl-hot${className ? ` ${className}` : ''}`}
      role="button"
      tabIndex={0}
      aria-label={tip}
      aria-expanded={expanded}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          if (!e.repeat) onClick()
        }
      }}
    >
      <title>{tip}</title>
      {children}
    </g>
  )
}

export function PowerScreen({
  kind,
  cls,
  title,
  ruler,
  onOpen,
  why,
  status,
  tone,
  stats,
  picture,
  min,
  wide,
  tap,
  picked,
  onUnpick,
  year,
  record,
  trouble,
  sections,
  rules,
  about,
  guideExample
}: {
  kind: PowerKind
  /** класс страны: задаёт цвет --acc и стили своей картинки */
  cls: string
  /** название органа, если экран открыт без карточки организации */
  title?: string
  ruler?: PowerRuler | null
  onOpen?: (id: string) => void
  /** одна строка: почему правит именно он (или почему не правит никто) на выбранный год */
  why: ReactNode
  /** короткое состояние на выбранный год и его цвет */
  status?: ReactNode
  tone?: Tone
  /** 2–3 крупные цифры */
  stats: PowerStat[]
  picture: ReactNode
  /** наименьшая читаемая ширина картинки: на узком телефоне она листается вбок; 0 — картинка не из одного SVG, листание (Pic) ставит сам экран */
  min?: number
  /** широкая картинка: на лежащем телефоне занимает всю ширину, а не колонку справа */
  wide?: boolean
  /** что нажимается на картинке */
  tap?: ReactNode
  /** карточка выбранного на картинке и как её закрыть */
  picked?: ReactNode
  onUnpick?: () => void
  year?: ComponentProps<typeof YearSlider>
  record?: PowerSection
  /** «Когда власть ломается»: условие сбоя и, если есть, переключатели «что если» */
  trouble: { text: ReactNode; tone?: Tone; children?: ReactNode }
  /** всё остальное — свёрнутые разделы */
  sections?: (PowerSection | false | null | undefined)[]
  rules?: string[]
  /** дополнение к объяснению, если правила приходят не списком */
  about?: ReactNode
  /** пример, рассчитанный по текущему составу совета */
  guideExample?: string
}) {
  const organ = useContext(OrganContext)
  const world = useStore((s) => s.world!)
  const [open, setOpen] = useState<string | null>(null)
  const man = ruler?.id ? world.entries.find((e) => e.id === ruler.id) : undefined
  const go = man && onOpen ? () => onOpen(man.id) : undefined
  const guide = powerGuides[kind]
  const hasDetails = Boolean(organ?.summary || rules?.length || about)
  const list = (sections ?? []).filter(Boolean) as PowerSection[]
  const shown = list.find((s) => s.title === open)
  const stage = useRef<HTMLDivElement>(null)
  // на узком экране карточка выбранного встаёт под картинкой — подвести её на глаза
  const reveal = useCallback((el: HTMLElement | null) => {
    if (!document.activeElement?.matches('.vl-hot:focus-visible')) el?.scrollIntoView({ block: 'nearest' })
  }, [])
  return (
    <div className={`${cls} vl vl2${wide ? ' vl2-wide' : ''}`}>
      <header className="vl2-head">
        {ruler && (
          <button type="button" className="vl2-face" disabled={!go} onClick={go} aria-label={go ? `Открыть: ${ruler.name}` : ruler.name}>
            {man?.base.image ? <img src={assetUrl(man.base.image)} alt="" /> : <span>{ruler.name.replace(/^[^A-Za-zА-ЯЁа-яё]+/, '').charAt(0) || <Emblem name="crown" />}</span>}
          </button>
        )}
        <div className="vl2-who">
          <div className="vl2-organ">
            <span>{organ?.name ?? title}</span>
            {organ?.onOpenCard && <button type="button" onClick={organ.onOpenCard}>карточка →</button>}
          </div>
          {ruler && (
            <h3>
              {go ? <button type="button" onClick={go}>{ruler.name}</button> : ruler.name}
              {ruler.role && <small>{ruler.role}</small>}
            </h3>
          )}
          <p className="vl2-why">{why}</p>
        </div>
        {status && <div className={`vl2-status ${tone ?? ''}`} role="status">{status}</div>}
      </header>

      <div className="vl2-nums">
        {stats.map((s, i) => (
          <div key={i} className={`vl2-num ${s.tone ?? ''}`}>
            <b>{s.v}</b>
            <small>{s.l}</small>
          </div>
        ))}
      </div>

      <PowerGuide text={guideExample ? { ...guide, example: guideExample } : guide}>
        {hasDetails && <>
          {organ?.summary && <p>{bold(organ.summary)}</p>}
          {!!rules?.length && <ul>{rules.map((r) => <li key={r}>{bold(r)}</li>)}</ul>}
          {about}
        </>}
      </PowerGuide>

      <div className={`vl2-stage${picked ? ' has-picked' : ''}`} ref={stage}>
        <div className="vl2-pic">
          {min === 0 ? picture : <Pic min={min ?? 340}>{picture}</Pic>}
          {tap && <p className="vl2-tap"><span aria-hidden="true"><Emblem name="hand" /></span> {tap}</p>}
        </div>
        {picked && (
          <aside className="vl2-picked" ref={reveal}>
            {onUnpick && <button type="button" className="vl2-btn vl2-x" onClick={() => {
              stage.current?.querySelector<SVGElement>('.vl-hot[aria-expanded="true"]')?.focus()
              onUnpick()
            }}>Закрыть сведения</button>}
            {picked}
          </aside>
        )}
      </div>

      {year && <YearSlider {...year} />}
      {record && (
        <div className="vl2-section">
          <h4>{record.title}</h4>
          {record.body}
        </div>
      )}

      <div className={`vl2-trouble ${trouble.tone ?? ''}`}>
        <h4><span aria-hidden="true"><Emblem name="warning" /></span> Когда власть ломается</h4>
        <p>{trouble.text}</p>
        {trouble.children && <div className="vl2-try">{trouble.children}</div>}
      </div>

      {list.length > 0 && (
        <div className="vl2-more">
          <div className="vl2-morebar">
            {list.map((s) => (
              <button key={s.title} type="button" className={`vl2-btn${open === s.title ? ' on' : ''}`} aria-expanded={open === s.title} onClick={() => setOpen(open === s.title ? null : s.title)}>
                {s.title} <i aria-hidden="true">{open === s.title ? '▴' : '▾'}</i>
              </button>
            ))}
          </div>
          {shown && <div className="vl2-section">{shown.body}</div>}
        </div>
      )}
    </div>
  )
}
