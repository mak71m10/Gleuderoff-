import { Emblem, markedText, markedHtml } from './Herald'
// Листы без перелистывания: грамота / указ (свиток), письмо (сложенный лист с печатью), договор (две стороны и две печати).
import { useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../store'
import { useBack } from '../back'
import { resolve } from '../temporal'
import { DOC_LABEL, blocksHtml, bookTheme, docKind, findLinkTarget, inlineMd, toBlocks } from '../books'
import { CoatOfArms } from './Heraldry'
import { assetUrl } from './ui'
import { Icon } from './Icon'
import { Magpie } from './Magpie'
import { ActBody } from './Acts'
import type { Entry } from '../types'

const parseSigns = (raw: string | undefined): { who: string; role: string }[] =>
  (raw ?? '')
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const [who, role] = x.split('|')
      return { who: who.trim(), role: (role ?? '').trim() }
    })

function Seal({ text, color }: { text: string; color: string }) {
  return (
    <div className="doc-seal" style={{ ['--seal' as string]: color }} aria-hidden>
      <div className="doc-seal-ring">
        <span>{text.replace(/^(Королевство|Графство|Княжество|Княжества|Республика|Империя|Архиепархия|Архиепископия)\s+/, '').slice(0, 16)}</span>
      </div>
    </div>
  )
}

export function DocSheet({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const world = useStore((s) => s.world!)
  const date = useStore((s) => s.date)
  const select = useStore((s) => s.select)
  const setView = useStore((s) => s.setView)
  const openStateCard = useStore((s) => s.openStateCard)
  const f = resolve(entry, date)
  const kind = docKind(entry)
  const theme = bookTheme(entry)
  const p = f.props ?? {}
  const st1 = world.states.find((s) => s.base.name === p.state)
  const st2 = world.states.find((s) => s.base.name === p.state2)
  const signs = parseSigns(p.signs)
  const html = useMemo(() => markedHtml(blocksHtml(toBlocks(f.body, theme, { assetUrl }))), [f.body, theme])

  useBack(true, onClose)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const onClick = (e: React.MouseEvent): void => {
    const link = (e.target as HTMLElement).closest('.bk-link') as HTMLElement | null
    if (!link) return
    const { entry: t, state: s } = findLinkTarget(world, link.dataset.name ?? '')
    if (t) {
      select({ type: 'entry', id: t.id })
      setView(t.kind)
      onClose()
    } else if (s) {
      openStateCard(s.id)
      onClose()
    }
  }

  const ink = p.color && /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : theme.cover[0]
  const seal = p.seal || st1?.base.name || ''
  const arms = (s: typeof st1, size: number) => (s?.base.heraldry ? <CoatOfArms heraldry={s.base.heraldry} size={size} /> : null)

  return createPortal(
    <div className={`book-room doc-room`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <button className="modal-close" onClick={onClose} title="Закрыть (Esc)">
        <Icon name="x" size={18} />
      </button>
      <div className="doc-scroll">
        <article className={`doc-sheet doc-${kind}`} style={{ ['--doc-ink-raw' as string]: ink }} onClick={onClick}>
          {kind === 'decree' && <div className="doc-roll doc-roll-top" />}
          <header className="doc-head">
            {kind === 'treaty' ? (
              <div className="doc-sides">
                {arms(st1, 64)}
                <div className="doc-and">{theme.ornament === '§' ? '§' : <Emblem name="balance" />}</div>
                {arms(st2, 64)}
              </div>
            ) : kind === 'gazette' ? <Magpie /> : (
              arms(st1, kind === 'letter' ? 48 : 78)
            )}
            <div className="doc-kicker">{p.kindLabel || DOC_LABEL[kind]}</div>
            <h1 className="doc-title" dangerouslySetInnerHTML={{ __html: markedHtml(inlineMd(f.name)) }} />
            {f.title && <div className="doc-sub" dangerouslySetInnerHTML={{ __html: markedHtml(inlineMd(f.title)) }} />}
            {kind === 'treaty' && st1 && st2 && (
              <div className="doc-parties">
                <b>{st1.base.name}</b>
                <i>и</i>
                <b>{st2.base.name}</b>
              </div>
            )}
            {kind === 'letter' && (p.from || p.to) && (
              <div className="doc-addr">
                {p.from && <div>От: {p.from}</div>}
                {p.to && <div>Кому: {p.to}</div>}
              </div>
            )}
            <div className="doc-rule">{markedText(theme.ornament)}</div>
          </header>
          {f.act ? <ActBody act={f.act} /> : <div className="doc-body" dangerouslySetInnerHTML={{ __html: html }} />}
          {(p.place || p.date) && <div className="doc-dateline">{[p.place, p.date].filter(Boolean).join(', ')}</div>}
          {signs.length > 0 && (
            <footer className={`doc-signs doc-signs-${Math.min(signs.length, 3)}`}>
              {signs.map((sg, i) => (
                <div className="doc-sign" key={i}>
                  <i>{sg.who}</i>
                  {sg.role && <span>{sg.role}</span>}
                </div>
              ))}
              {kind === 'treaty' ? (
                <div className="doc-seals">
                  <Seal text={st1?.base.name ?? seal} color={st1?.base.color ?? ink} />
                  <Seal text={st2?.base.name ?? ''} color={st2?.base.color ?? ink} />
                </div>
              ) : (
                seal && <Seal text={seal} color={st1?.base.color ?? ink} />
              )}
            </footer>
          )}
          {!signs.length && seal && <Seal text={seal} color={st1?.base.color ?? ink} />}
          {kind === 'decree' && <div className="doc-roll doc-roll-bottom" />}
        </article>
      </div>
    </div>,
    document.body
  )
}
