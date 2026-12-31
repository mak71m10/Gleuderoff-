// Полоса сверху: «Назад» и открытые окна. Стоит над всеми страницами и карточками, поэтому вернуться можно отовсюду.
import { closeWindow, goBack, openWindow, switchWindow, useWindows } from '../back'
import { KINDS } from '../constants'
import { useStore } from '../store'
import { useDomain } from '../domain'
import { resolve } from '../temporal'
import { Icon } from './Icon'
import './windowbar.css'

type At = { view: string; mapId: string; selection: { type: string; id: string } | null; stateCardOpen: string | null }
const VIEW: Record<string, string> = { map: 'Карта', states: 'Государства', battle: 'Сражение', market: 'Рынок', world: 'О мире', hero: 'Мой герой', settings: 'Настройки', note: 'Книги и договоры' }

export function WindowBar() {
  const { wins, now, canBack } = useWindows()
  const world = useStore((s) => s.world!), date = useStore((s) => s.date), own = useDomain((s) => s.own)
  const view = useStore((s) => s.view), mapId = useStore((s) => s.mapId), selection = useStore((s) => s.selection), stateCardOpen = useStore((s) => s.stateCardOpen)
  const title = (p: At): string => {
    const state = (id: string): string | undefined => { const s = world.states.find((x) => x.id === id); return s && resolve(s, date).name }
    if (p.stateCardOpen) return state(p.stateCardOpen) ?? 'Страна'
    if (p.view !== 'map') {
      const e = p.selection?.type === 'entry' ? world.entries.find((x) => x.id === p.selection!.id) : undefined
      return (e?.kind === p.view ? e.base.name : undefined) ?? VIEW[p.view] ?? (p.view === 'domain' ? own?.name : KINDS[p.view as keyof typeof KINDS]?.plural) ?? 'Страница'
    }
    if (p.mapId !== 'world') return world.maps.find((m) => m.id === p.mapId)?.name.replace(/\s*—\s*план города$/, '') ?? 'Город'
    return (p.selection?.type === 'state' ? state(p.selection.id) : undefined) ?? 'Карта'
  }
  return (
    <div className="winbar" role="navigation" aria-label="Окна">
      <button type="button" className="winbar-back" disabled={!canBack} onClick={goBack}><Icon name="back" size={17} /><span>Назад</span></button>
      <div className="winbar-tabs">
        {wins.map((w) => {
          const name = title((w.id === now ? { view, mapId, selection, stateCardOpen } : w.place) as At)
          return (
            <div key={w.id} className={`winbar-tab${w.id === now ? ' active' : ''}`}>
              <button type="button" aria-current={w.id === now ? 'true' : undefined} title={name} onClick={() => switchWindow(w.id)}>{name}</button>
              {wins.length > 1 && <button type="button" className="winbar-x" aria-label={`Закрыть окно «${name}»`} onClick={() => closeWindow(w.id)}><Icon name="x" size={13} /></button>}
            </div>
          )
        })}
      </div>
      {wins.length < 8 && <button type="button" className="winbar-new" title="Открыть ещё одно окно: это останется как есть" onClick={openWindow}><Icon name="plus" size={16} /><span>Окно</span></button>}
    </div>
  )
}
