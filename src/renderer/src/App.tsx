import { Trouble } from './components/Trouble'
import { Emblem } from './components/Herald'
import logoUrl from './assets/logo.webp'
import { PLAYER, SITE, playerHome } from './player/full'
import { TextSizeButton } from './components/TextSize'
import { PublicWorld } from './player/PublicWorld'
import { Library } from './player/Library'
import { PlayerBar } from './components/PlayerBar'
import { useEffect, useRef, useState } from 'react'
import { useStore, type View } from './store'
import { useBack } from './back'
import { WindowBar } from './components/WindowBar'
import { KINDS, KIND_ORDER } from './constants'
import { MapView } from './components/MapView'
import { MapToolbar, LayersPanel, MapModeBar } from './components/MapControls'
import { Inspector } from './components/Inspector'
import { Timeline } from './components/Timeline'
import { StateCard } from './components/StateCard'
import { BattleView } from './components/Battle'
import { MarketView } from './components/Market'
import { TurnButton } from './components/Turn'
import { CodexView, StatesView } from './components/Codex'
import { SettingsView } from './components/Settings'
import { Icon, type IconName } from './components/Icon'
import './workspace.css'
import { RealmHeader, useRealmTheme } from './player/RealmHeader'
import { loadHero, useHero } from './player/hero'
import { HeroView } from './player/HeroView'
import { DomainCard, DomainPage } from './components/DomainView'
import { enterDomain, useDomain } from './domain'
import { UpdateNote } from './components/UpdateNote'

type Destination = { view: View; label: string; icon: IconName }

const WORLD: Destination[] = [
  { view: 'map', label: 'Карта', icon: 'map' },
  { view: 'states', label: 'Государства', icon: 'crown' },
  { view: 'battle', label: 'Сражение', icon: 'sword' },
  { view: 'market', label: 'Рынок', icon: 'balance' }
]
const REFERENCE: Destination[] = KIND_ORDER.map((kind) => ({ view: kind, label: KINDS[kind].plural, icon: KINDS[kind].icon }))
// Приложение игрока: вместо справочника мастера — то, что известно самому правителю; без кода — только общеизвестное
const ABOUT: Destination = { view: 'world', label: 'О мире', icon: 'eye' }
const BOOKS: Destination = { view: 'note', label: 'Книги и договоры', icon: 'scroll' }
const OPEN: Destination[] = [WORLD[0], WORLD[1], BOOKS, ABOUT] // глава клана или дома со своей казной видит ещё и рынок
const KNOWN: Destination[] = [
  { view: 'character', label: 'Известные лица', icon: KINDS.character.icon },
  { view: 'dynasty', label: 'Известные дома', icon: KINDS.dynasty.icon },
  { view: 'organization', label: 'Ордена и ведомства', icon: KINDS.organization.icon },
  { view: 'artifact', label: 'Реликвии', icon: KINDS.artifact.icon },
  BOOKS,
  ABOUT
]
const HERO: Destination = { view: 'hero', label: 'Мой герой', icon: KINDS.character.icon }
const SETTINGS: Destination = { view: 'settings', label: 'Настройки', icon: 'gear' }

export default function App() {
  const world = useStore((s) => s.world)
  const realm = useRealmTheme(world)
  const load = useStore((s) => s.load)
  const view = useStore((s) => s.view)
  const setView = useStore((s) => s.setView)
  const saveState = useStore((s) => s.saveState)
  const undo = useStore((s) => s.undo)
  const redo = useStore((s) => s.redo)
  const canUndo = useStore((s) => s.past.length > 0)
  const canRedo = useStore((s) => s.future.length > 0)
  const masterMode = useStore((s) => s.masterMode)
  const [failed, setFailed] = useState(false)
  const hero = useHero((s) => s.hero), heroNote = useHero((s) => s.note)
  const own = useDomain((s) => s.own)
  const [navOpen, setNavOpen] = useState(false)
  const navToggle = useRef<HTMLButtonElement>(null)
  const navClose = useRef<HTMLButtonElement>(null)
  const main = useRef<HTMLElement>(null)
  useBack(navOpen, closeNavigation)

  // на сайте герой и мир грузятся порознь: дела его фракции ложатся поверх мира, когда готовы оба
  useEffect(() => {
    if (SITE && world && hero?.фракция && own?.id !== hero.фракция.domain.id) useStore.setState({ world: enterDomain(world, hero.фракция) })
  }, [world, hero, own])

  useEffect(() => {
    load().catch((e) => { console.error(e); setFailed(true) })
    if (!SITE) return
    // личная ссылка героя: тот же сайт мира, но с его карточкой и меткой на карте
    const enter = (): void => { loadHero().then((ok) => { if (ok) setView('hero') }) }
    enter()
    window.addEventListener('hashchange', enter)
    return () => window.removeEventListener('hashchange', enter)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.target as HTMLElement).closest?.('input, textarea')) return
      if (e.ctrlKey && e.code === 'KeyZ') {
        e.preventDefault()
        e.shiftKey ? redo() : undo()
      }
      if (e.ctrlKey && e.code === 'KeyY') {
        e.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!navOpen) return
    navClose.current?.focus()
    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      closeNavigation()
    }
    window.addEventListener('keydown', closeOnEscape, true)
    return () => window.removeEventListener('keydown', closeOnEscape, true)
  }, [navOpen])

  function closeNavigation(): void {
    setNavOpen(false)
    navToggle.current?.focus()
  }

  function destination(item: Destination) {
    const active = view === item.view
    return (
      <button
        key={item.view}
        type="button"
        className={`nav-item ${active ? 'active' : ''}`}
        title={item.label}
        aria-label={item.label}
        aria-current={active ? 'page' : undefined}
        onClick={() => {
          setView(item.view)
          setNavOpen(false)
          if (navOpen) main.current?.focus({ preventScroll: true })
        }}
      >
        <Icon name={item.icon} size={19} />
        <span>{item.label}</span>
      </button>
    )
  }

  if (!world && failed) return <Trouble text="Мир не загрузился. Проверьте связь и откройте ещё раз." />
  if (!world) return <div className="splash splash-load"><span>Gleuderoff</span><small>Загружаю мир…</small></div>

  return (
    <div className={`app workspace ${masterMode ? '' : 'player-mode'} ${navOpen ? 'nav-open' : ''}`}>
      <button ref={navToggle} type="button" className="nav-burger" onClick={() => setNavOpen(true)} aria-label="Открыть меню" aria-controls="workspace-navigation" aria-expanded={navOpen}>
        <span />
        <span />
        <span />
      </button>
      <WindowBar />
      <div className="nav-backdrop" aria-hidden="true" onClick={closeNavigation} />
      <nav id="workspace-navigation" className="sidebar" aria-label="Разделы Gleuderoff">
        <div className="brand">
          {realm && <RealmHeader key={realm.id} theme={realm} />}
          <img className="brand-logo" src={logoUrl} alt="" />
          <span className="brand-name">Gleuderoff</span>
          <button ref={navClose} type="button" className="workspace-nav-close" onClick={closeNavigation} aria-label="Закрыть меню">
            <Icon name="x" size={19} />
          </button>
        </div>
        <div className="nav-items">
          <div className="workspace-nav-group" role="group" aria-label="Мир">
            <span className="workspace-nav-label" aria-hidden="true">Мир</span>
            {hero && destination(HERO)}
            {own && destination({ view: 'domain', label: own.name, icon: 'shield' })}
            {(PLAYER && !playerHome() ? (own ? [WORLD[0], WORLD[1], WORLD[3], BOOKS, ABOUT] : OPEN) : PLAYER ? WORLD.filter((d) => d.view !== 'battle') : WORLD).map(destination)}
          </div>
          {(!PLAYER || playerHome()) && <div className="workspace-nav-group" role="group" aria-label={PLAYER ? 'Что нам известно' : 'Справочник'}>
            <span className="workspace-nav-label" aria-hidden="true">{PLAYER ? 'Что нам известно' : 'Справочник'}</span>
            {(PLAYER ? KNOWN : REFERENCE).map(destination)}
          </div>}
        </div>
        <div className="nav-bottom">
          {PLAYER && !SITE && <PlayerBar />}
          {!PLAYER && <TurnButton />}
          {!PLAYER && <div className="undo-row">
            <button type="button" onClick={undo} disabled={!canUndo} title="Отменить (Ctrl+Z)" aria-label="Отменить">
              <Icon name="undo" size={16} />
            </button>
            <button type="button" onClick={redo} disabled={!canRedo} title="Повторить (Ctrl+Y)" aria-label="Повторить">
              <Icon name="redo" size={16} />
            </button>
            <span className={`save-state ${saveState}`} role="status">
              {{ saved: 'Сохранено', dirty: 'Есть правки', saving: 'Сохраняю…', error: 'Ошибка сохранения' }[saveState]}
            </span>
          </div>}
          <TextSizeButton />
          {destination(SETTINGS)}
        </div>
      </nav>
      <main ref={main} className="main" tabIndex={-1}>
        <div className="main-view">
          {view === 'map' && (
            <>
              <MapView />
              <MapToolbar />
              <div className="map-options">
                <MapModeBar />
                <LayersPanel />
              </div>
              <Inspector />
            </>
          )}
          {view === 'states' && <StatesView />}
          {view === 'battle' && <BattleView />}
          {view === 'market' && <MarketView />}
          {view === 'world' && <PublicWorld />}
          {view === 'hero' && <HeroView />}
          {view === 'domain' && <DomainPage />}
          {view === 'settings' && <SettingsView />}
          {PLAYER && view === 'note' && <Library />}
          {view in KINDS && !(PLAYER && view === 'note') && <CodexView key={view} kind={view as keyof typeof KINDS} />}
        </div>
        <Timeline />
      </main>
      <StateCard />
      <DomainCard />
      <ExternalNote />
      <UpdateNote />
      {heroNote && <div className="hero-note" role="alert">{heroNote}</div>}
    </div>
  )
}

/** уведомление: мир перечитан после правок снаружи (вердикты ВПИ) */
function ExternalNote() {
  const at = useStore((s) => s.externalAt)
  const [shown, setShown] = useState(0)
  useEffect(() => { if (!at) return; setShown(at); const t = setTimeout(() => setShown(0), 7000); return () => clearTimeout(t) }, [at])
  if (!shown) return null
  return <div className="external-note"><Emblem name="scroll" /> Мир обновлён: внесены вердикты по приказам</div>
}
