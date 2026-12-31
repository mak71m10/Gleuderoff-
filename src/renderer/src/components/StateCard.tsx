import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { BattleButton } from './BattleReplay'
import { useStore, applyTemporal, uid } from '../store'
import { existsAt, regionOwner, resolve } from '../temporal'
import { GOVERNMENTS, PLACE_TYPES } from '../constants'
import { formatDate, formatYear, toParts } from '../calendar'
import { ringArea } from '../model'
import { ownerAt } from '../provinces'
import { Button, ColorField, DateField, EditModeSwitch, ImageField, Modal, RefField, TextField, assetUrl } from './ui'
import { HistoryList } from './Inspector'
import { DynastyTree } from './DynastyTree'
import { SuccessionCouncilView } from './Council'
import { PowerButton, PowerView } from './PowerView'
import { IntelCard, fmtRange } from './IntelCard'
import { PowerGuide } from './PowerGuide'
import { mangeniumGuide } from './legislatureGuide'
import { AdvisorsGrid } from './Advisors'
import { PowerScreens, hasPowerScreen } from './PowerScreens'
import { PowerMap } from './PowerMap'
import { CoatOfArms, Flag, HeraldryEditor, defaultHeraldry } from './Heraldry'
import { Icon, type IconName } from './Icon'
import { TechView } from './Tech'
import { EconomyView } from './Economy'
import { ArmyView } from './Army'
import { treasuryAt } from '../econCalc'
import { DecisionsView } from './Decisions'
import { VpiLogView } from './VpiLog'
import { DiplomacyView } from './Diplomacy'
import { renderBody } from './prose'
import { fmtMarks } from '../economy'
import type { Faction, Legislature, StateFields, WorldData, WorldDate, WorldState } from '../types'
import './state-card.css'
import { Regency } from './Regency'
import { StateArticle } from './StateArticle'
import { DomainList } from './DomainView'
import { useDomain } from '../domain'
import { PLAYER, SITE, playerHome, intelOf } from '../player/full'
import { StateBooks } from '../player/Library'
import { StateActs } from './Acts'

type Tab = 'overview' | 'power' | 'economy' | 'military' | 'diplomacy' | 'tech'
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'overview', label: 'Обзор', icon: 'eye' },
  { id: 'power', label: 'Власть и законы', icon: 'crown' },
  { id: 'economy', label: 'Экономика', icon: 'coins' },
  { id: 'military', label: 'Армия', icon: 'sword' },
  { id: 'diplomacy', label: 'Дипломатия', icon: 'balance' },
  { id: 'tech', label: 'Технологии', icon: 'gear' }
]

export function StateCard() {
  const id = useStore((s) => s.stateCardOpen)
  const close = useStore((s) => s.openStateCard)
  if (!id) return null
  return (
    <Modal wide back={false} onClose={() => close(null)}>
      <StateCardBody key={id} id={id} />
    </Modal>
  )
}

function StateCardBody({ id }: { id: string }) {
  const world = useStore((s) => s.world!)
  const date = useStore((s) => s.date)
  const mode = useStore((s) => s.editMode)
  const mutate = useStore((s) => s.mutate)
  const close = useStore((s) => s.openStateCard)
  const select = useStore((s) => s.select)
  const setView = useStore((s) => s.setView)
  const kept = useStore((s) => s.cardTab) as Tab
  const setTab = (cardTab: Tab): void => useStore.setState({ cardTab })
  // в приложении игрока у чужой страны — только открытое: обзор, власть в общих чертах, дипломатия
  // глава фракции знает ещё и хозяйство своей страны
  const inside = useDomain((s) => s.own?.stateId === id)
  const shown = PLAYER && id !== playerHome() ? TABS.filter((t) => t.id === 'overview' || t.id === 'power' || t.id === 'diplomacy' || (inside && (t.id === 'economy' || t.id === 'tech'))) : TABS
  const tab = shown.some((t) => t.id === kept) ? kept : 'overview'
  const [heraldryOpen, setHeraldryOpen] = useState(false)
  const [hall, setHall] = useState<Legislature | null>(null)
  const foreign = PLAYER && id !== playerHome()
  const intel = foreign ? intelOf(id) : undefined
  const [headerCloseVisible, setHeaderCloseVisible] = useState(true)
  const closeButton = useRef<HTMLButtonElement>(null)
  const tabs = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previous = document.activeElement
    const button = closeButton.current
    button?.focus()
    const observer = button ? new IntersectionObserver(([entry]) => setHeaderCloseVisible(entry.isIntersecting), { root: button.closest('.modal') }) : undefined
    if (button) observer?.observe(button)
    return () => {
      observer?.disconnect()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])
  const activateTab = (next: Tab): void => {
    if (next === tab) return
    setTab(next)
    const strip = tabs.current
    const scroll = strip?.closest('.modal')
    const pane = content.current
    if (strip && scroll && pane) {
      const top = pane.offsetTop - strip.offsetHeight
      if (next === 'power' || scroll.scrollTop > top || window.matchMedia('(max-width: 760px), (max-height: 520px)').matches) scroll.scrollTop = top
    }
  }
  const navigateTabs = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const current = shown.findIndex((entry) => entry.id === tab)
    const last = shown.length - 1
    let next: number
    switch (event.key) {
      case 'ArrowLeft': next = current === 0 ? last : current - 1; break
      case 'ArrowRight': next = current === last ? 0 : current + 1; break
      case 'Home': next = 0; break
      case 'End': next = last; break
      default: return
    }
    event.preventDefault()
    activateTab(shown[next].id)
    tabs.current?.querySelectorAll('button')[next]?.focus()
  }
  const keepFocus = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Tab' || heraldryOpen) return
    const focusable = [...event.currentTarget.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, summary, [tabindex]')]
      .filter((node) => !node.matches(':disabled, [tabindex="-1"]') && node.getClientRects().length > 0)
    const first = focusable[0]
    const last = focusable.at(-1)
    const target = event.shiftKey && document.activeElement === first ? last : !event.shiftKey && document.activeElement === last ? first : undefined
    if (target) {
      event.preventDefault()
      target.focus()
    }
  }
  const masterMode = useStore((s) => s.masterMode)
  const st = world.states.find((s) => s.id === id)
  if (!st) return null
  const f = resolve(st, date)
  const cal = world.calendar
  const changedHere = new Set(st.history.filter((c) => c.date === date).flatMap((c) => Object.keys(c.patch)))

  const set = (patch: Partial<StateFields>): void =>
    mutate((w) => {
      const s = w.states.find((x) => x.id === id)
      if (s) applyTemporal(s, patch, date, mode)
    })
  const edit = (fn: (s: (typeof world.states)[number]) => void): void =>
    mutate((w) => {
      const s = w.states.find((x) => x.id === id)
      if (s) fn(s as never)
    })

  const chars = world.entries.filter((e) => e.kind === 'character').map((e) => ({ id: e.id, name: e.base.name }))
  const dynasties = world.entries.filter((e) => e.kind === 'dynasty').map((e) => ({ id: e.id, name: e.base.name }))
  const otherDynasties = world.entries.filter((e) => e.kind === 'dynasty' && e.id !== f.dynastyId && e.base.tags.includes(f.name) && existsAt(e, date))
  const countryEvents = tab === 'overview' ? world.entries
    .filter((e) => e.kind === 'event' && e.base.tags.includes(f.name) && (e.from == null || e.from <= date))
    .sort((a, b) => (b.from ?? -Infinity) - (a.from ?? -Infinity)) : []
  const legislatures = world.legislatures?.filter((l) => l.stateId === id) ?? []
  const dynastyEntry = world.entries.find((e) => e.id === f.dynastyId)
  const dynastyCouncil = dynastyEntry ? resolve(dynastyEntry, date).council : undefined
  // органы власти без парламента (Сабельная ставка, Совет Десяти графа): организации этой страны с пометкой «Государственный орган»
  const organs = world.entries.filter((e) => e.kind === 'organization' && existsAt(e, date) && e.base.tags.includes(f.name) && !legislatures.some((l) => l.entryId === e.id) && (hasPowerScreen(e.base) || e.base.advisors?.length || e.base.props?.type === 'Государственный орган'))
  const openEntry = (entryId: string): void => {
    const e = world.entries.find((x) => x.id === entryId)
    select({ type: 'entry', id: entryId })
    setView(e?.kind ?? 'character')
    close(null)
  }
  const religions = world.entries.filter((e) => e.kind === 'religion').map((e) => ({ id: e.id, name: e.base.name }))
  const otherStates = world.states.filter((s) => s.id !== id).map((s) => ({ id: s.id, name: resolve(s, date).name }))
  const places = world.places.filter((p) => existsAt(p, date) && resolve(p, date).stateId === id)
  const placeItems = world.places.filter((p) => p.mapId === 'world').map((p) => ({ id: p.id, name: resolve(p, date).name }))
  // места внутри планов городов («Хоф», «Гавань»…) не показываем поштучно — одна кнопка на город, ведёт в его план
  const worldPlaces = places.filter((p) => p.mapId === 'world')
  const shownMaps = new Set(worldPlaces.map((p) => p.innerMapId).filter(Boolean))
  const cityMaps = [...new Set(places.filter((p) => p.mapId !== 'world').map((p) => p.mapId))]
    .filter((m) => !shownMaps.has(m))
    .map((m) => {
      const def = world.maps.find((x) => x.id === m)
      const owner = world.places.find((p) => p.innerMapId === m)
      return { id: m, name: owner ? resolve(owner, date).name : (def?.name ?? m).replace(/\s*—\s*план города$/, '') }
    })
  const capital = world.places.find((p) => p.id === f.capitalId)
  const rulerChar = world.entries.find((e) => e.id === f.rulerId)
  const religion = world.entries.find((e) => e.id === f.religionId)
  const overlord = world.states.find((s) => s.id === f.overlordId)
  const vassals = world.states.filter((s) => existsAt(s, date) && resolve(s, date).overlordId === id)
  const regions = world.regions.filter((r) => existsAt(r, date) && regionOwner(r, date) === id)
  const area = regions.reduce((s, r) => s + r.rings.reduce((a, ring) => a + ringArea(ring), 0), 0)
  const alive = existsAt(st, date)
  const heraldry = f.heraldry ?? defaultHeraldry(st, f.color)
  const capitalPlan = capital?.innerMapId && world.maps.some((m) => m.id === capital.innerMapId) ? capital.innerMapId : undefined
  const openMap = (mapId?: string): void => {
    const store = useStore.getState()
    if (mapId) store.openMap(mapId)
    else {
      if (store.mapId !== 'world') store.openMap('world')
      select({ type: 'state', id })
    }
    setView('map')
    close(null)
  }

  const mark = (k: keyof StateFields): string => (changedHere.has(k) ? 'changed-here' : '')

  return (
    <div className={`state-card${masterMode ? '' : ' sc-player'}`} style={{ ['--state' as string]: f.color }} role="dialog" aria-labelledby="state-card-title" aria-modal="true" onKeyDown={keepFocus}>
      <header className="sc-header">
        <button ref={closeButton} className="sc-close" type="button" title="Закрыть карточку" aria-label="Закрыть карточку страны" aria-hidden={!headerCloseVisible} tabIndex={headerCloseVisible ? 0 : -1} onClick={() => close(null)}>
          <Icon name="x" size={19} />
        </button>
        <div className="sc-identity">
          <div className="sc-emblem" aria-hidden="true">
            <CoatOfArms heraldry={heraldry} size={86} />
          </div>
          <div className="sc-titles">
            <p className="sc-date">{formatDate(cal, date)}</p>
            <h2 id="state-card-title" className="sc-title">{f.name}</h2>
            {f.fullName && f.fullName !== f.name && <p className="sc-full-title">{f.fullName}</p>}
            {f.motto && <p className="sc-motto-text">{f.motto}</p>}
            {!alive && <span className="badge danger">Не существует на эту дату</span>}
          </div>
        </div>
        <div className="sc-header-actions">
          <div className={`sc-standard${f.flag ? ' sc-drawn' : ''}`} aria-hidden="true"><Flag heraldry={f.flag ? { ...heraldry, image: f.flag } : heraldry} width={186} /></div>
          <button type="button" className="sc-map-link" onClick={() => openMap()}><Icon name="map" size={16} /> На карте</button>
        </div>
      </header>

      <dl className="sc-facts">
        <Stat icon="pin" label="Столица" value={capital ? resolve(capital, date).name : ''} onClick={capitalPlan ? () => openMap(capitalPlan) : undefined} />
        <Stat icon="crown" label={f.rulerTitle || 'Правитель'} value={rulerChar ? resolve(rulerChar, date).name : f.ruler} onClick={rulerChar ? () => openEntry(rulerChar.id) : undefined} image={rulerChar?.base.image} />
        {inside && f.econ && <Stat icon="coins" label="Казна страны" value={fmtMarks(treasuryAt(world, st, date))} />}
        {foreign && !intel && <>
          <Stat icon="people" label="Народ" value={f.culture} />
          <Stat icon="flame" label="Вера" value={f.religion} />
        </>}
        {foreign && intel && <>
          <Stat icon="coins" label="Казна · разведка" value={fmtRange(intel.treasury, fmtMarks)} />
          <Stat icon="balance" label="Стабильность · разведка" value={fmtRange(intel.stability, (n) => n + '%')} />
        </>}
        {!foreign && <>
          <Stat icon="coins" label="Казна" value={f.econ ? fmtMarks(treasuryAt(world, st, date)) : f.treasury} />
          <div className="sc-fact sc-stability">
            <dt><Icon name="balance" size={15} /> Стабильность</dt>
            <dd><span>{f.stability}%</span><meter min={0} max={100} value={f.stability} aria-label="Стабильность" /></dd>
          </div>
        </>}
      </dl>

      {masterMode && (
        <details className="sc-editor">
          <summary><Icon name="pen" size={16} /> Редактировать карточку</summary>
          <div className="sc-editor-inner">
            <EditModeSwitch />
            <div className="sc-editor-fields">
              <TextField label="Название" value={f.name} onChange={(name) => set({ name })} className={mark('name')} />
              <TextField label="Полное название" value={f.fullName} onChange={(fullName) => set({ fullName })} />
              <TextField label="Девиз" value={f.motto} onChange={(motto) => set({ motto })} />
              <ColorField label="Цвет на карте" value={f.color} onChange={(color) => set({ color })} />
              <label className="field">
                <span className="field-label">Стабильность · {f.stability}%</span>
                <input type="range" min={0} max={100} value={f.stability} onChange={(e) => set({ stability: Number(e.target.value) })} />
              </label>
            </div>
            <div className="row">
              <Button icon="shield" onClick={() => setHeraldryOpen(true)}>Настроить герб</Button>
              {f.flag ? <ImageField value={f.flag} folder="flags" shape="flag" onChange={(flag) => set({ flag })} /> : (
                <Button icon="image" onClick={async () => {
                  const rel = await window.api.importImage('flags')
                  if (rel) set({ flag: rel })
                }}>Загрузить флаг</Button>
              )}
            </div>
          </div>
        </details>
      )}
      {heraldryOpen && <HeraldryEditor value={heraldry} onSave={(heraldry) => set({ heraldry })} onClose={() => setHeraldryOpen(false)} />}

      <div className="sc-navigation">
        <div className="sc-tabs" ref={tabs} role="tablist" aria-label="Разделы страны">
          {shown.map((t) => (
            <button key={t.id} type="button" role="tab" id={`state-card-tab-${t.id}`} aria-controls="state-card-panel" aria-selected={tab === t.id} tabIndex={tab === t.id ? 0 : -1} className={tab === t.id ? 'active' : ''} onClick={() => activateTab(t.id)} onKeyDown={navigateTabs}>
              <Icon name={t.icon} size={16} /> {t.label}
            </button>
          ))}
        </div>
        <button className="sc-sticky-close" type="button" title="Закрыть карточку" aria-label="Закрыть карточку страны" hidden={headerCloseVisible} onClick={() => close(null)}>
          <Icon name="x" size={19} />
        </button>
      </div>

      <div className="sc-content" ref={content} role="tabpanel" id="state-card-panel" aria-labelledby={`state-card-tab-${tab}`} tabIndex={0}>
        {PLAYER && tab === 'overview' && <StateBooks name={f.name} />}
        {tab === 'overview' && foreign && !SITE && <IntelCard intel={intel} name={f.name} />}
        {tab === 'overview' && (
          <div className="sc-overview">
            <section className="sc-profile">
              <h3>Сведения</h3>
              <dl className="sc-definitions">
                <Definition name="Политический строй" value={f.government} />
                <Definition name="Население" value={f.population} />
                <Definition name="Культура и народы" value={f.culture} />
                <Definition name="Языки" value={f.languages} />
                <Definition name="Религия" value={religion ? resolve(religion, date).name : f.religion} />
                <Definition name="Национальная идея" value={f.ideology} />
              </dl>
              {masterMode && <Disclosure title="Изменить сведения">
                <TextField label="Национальная идея" value={f.ideology} onChange={(ideology) => set({ ideology })} className={mark('ideology')} />
                <RefField label="Государственная религия" value={f.religionId} items={religions} onChange={(religionId) => set({ religionId })} />
                {!religion && <TextField label="Религия (текстом)" value={f.religion} onChange={(religion) => set({ religion })} />}
                <TextField label="Культура и народы" value={f.culture} onChange={(culture) => set({ culture })} className={mark('culture')} />
                <TextField label="Языки" value={f.languages} onChange={(languages) => set({ languages })} />
                <RefField label="Столица" value={f.capitalId} items={placeItems} onChange={(capitalId) => set({ capitalId })} />
                <TextField label="Население" value={f.population} onChange={(population) => set({ population })} className={mark('population')} />
              </Disclosure>}
              <div className="mini-facts">
                <div>
                  {world.provinces?.length ? (
                    <>
                      <b>{world.provinces.filter((p) => ownerAt(p, date) === id).length}</b> провинций
                    </>
                  ) : (
                    <>
                      <b>{regions.length}</b> участков территории · площадь ≈ {Math.round(area / 1000)} тыс. ед.
                    </>
                  )}
                </div>
                <div>
                  <b>{worldPlaces.length}</b> поселений и мест
                </div>
              </div>
              {(worldPlaces.length > 0 || cityMaps.length > 0) && <Disclosure title="Поселения и планы городов">
                <div className="chip-list">
                  {worldPlaces.slice(0, 30).map((p) => {
                    const pf = resolve(p, date)
                    return (
                      <span key={p.id} style={{ display: 'contents' }}>
                        <button
                          className="chip"
                          onClick={() => {
                            select({ type: 'place', id: p.id })
                            setView('map')
                            close(null)
                          }}
                        >
                          {PLACE_TYPES[pf.type]?.label}: {pf.name}
                        </button>
                        {p.innerMapId && world.maps.some((m) => m.id === p.innerMapId) && (
                          <button
                            className="chip"
                            title="Открыть план города"
                            onClick={() => {
                              useStore.getState().openMap(p.innerMapId!)
                              setView('map')
                              close(null)
                            }}
                          >
                            План: {pf.name}
                          </button>
                        )}
                      </span>
                    )
                  })}
                  {cityMaps.slice(0, 30).map((m) => (
                    <button
                      key={m.id}
                      className="chip"
                      title="Открыть план города"
                      onClick={() => {
                        useStore.getState().openMap(m.id)
                        setView('map')
                        close(null)
                      }}
                    >
                      План: {m.name}
                    </button>
                  ))}
                </div>
              </Disclosure>}
            </section>
            <section className="sc-article">
              <h3>О стране</h3>
              {f.description ? <div className="field-text prose">{renderBody(f.description, world, openEntry)}</div> : <p className="sc-empty">Описание ещё не добавлено.</p>}
              {masterMode && <Disclosure title="Изменить описание"><TextField label="Описание страны" multiline rows={8} value={f.description} onChange={(description) => set({ description })} className={mark('description')} /></Disclosure>}
              {masterMode && (
                <Disclosure title="Заметки мастера">
                  <TextField label="Тайное — знание мастера" multiline rows={4} value={f.secret ?? ''} onChange={(secret) => set({ secret })} />
                </Disclosure>
              )}
              <VpiLogView st={st} />
              <DomainList stateId={id} />
            </section>
            <StateArticle id={id} onOpen={openEntry} />
          </div>
        )}

        {(tab === 'power' || tab === 'overview') && f.regency && <Regency r={f.regency} onOpen={openEntry} />}
        {tab === 'power' && (
          <PowerMap f={f} ruler={{ entry: rulerChar, name: rulerChar ? resolve(rulerChar, date).name : f.ruler }}
            organs={organs.map((o) => { const of = resolve(o, date); return { id: o.id, name: of.name, summary: of.summary } })}
            legislatures={legislatures} factions={st.factions} onOpen={openEntry} onHall={setHall} guess={foreign} />
        )}
        {/* органы власти, которые не парламент: сначала экраны-механики — это главное на вкладке */}
        {tab === 'power' &&
          [...organs].sort((a, b) => Number(hasPowerScreen(resolve(b, date))) - Number(hasPowerScreen(resolve(a, date)))).map((o) => {
            const of = resolve(o, date)
            const advisors = of.advisors && of.advisors.length > 0 && <AdvisorsGrid advisors={of.advisors} onOpen={openEntry} />
            return hasPowerScreen(of) ? (
              <section key={o.id} className="sc-screen">
                <PowerScreens f={of} organ={{ name: of.name, summary: of.summary, onOpenCard: () => openEntry(o.id) }} onOpen={openEntry} />
                {advisors}
              </section>
            ) : (
              <section key={o.id} className="sc-organ">
                <div className="sc-organ-head">
                  <h3>{of.name}</h3>
                  <button className="link-btn" onClick={() => openEntry(o.id)}>Открыть карточку</button>
                </div>
                {of.summary && <p className="hint">{of.summary}</p>}
                {o.id === 'lore-man-council' && <PowerGuide text={mangeniumGuide} />}
                {advisors}
              </section>
            )
          })}
        {hall && <PowerView legislature={hall} onClose={() => setHall(null)} />}
        {tab === 'power' && legislatures.map((l) => <PowerButton key={l.id} legislature={l} title={l.town ? `${l.name} (${l.town})` : undefined} />)}
        {tab === 'power' && dynastyCouncil && <SuccessionCouncilView council={dynastyCouncil} onOpen={openEntry} />}
        {tab === 'power' && <StateActs name={f.name} />}
        {tab === 'power' && (
          <Disclosure title="Решения власти">
            <DecisionsView st={st} />
          </Disclosure>
        )}
        {tab === 'power' && (
          <Disclosure title="Законы и правитель" open={!organs.some((o) => hasPowerScreen(resolve(o, date)))}>
            <div className="sc-cols">
              {masterMode && <div className="sc-side">
                <label className="field">
                  <span className="field-label">Политический строй</span>
                  <input list="gov-list" value={f.government} onChange={(e) => set({ government: e.target.value })} className={mark('government')} />
                  <datalist id="gov-list">
                    {GOVERNMENTS.map((g) => (
                      <option key={g} value={g} />
                    ))}
                  </datalist>
                  {f.government.length > 30 && <span className="sc-gov-full">{f.government}</span>}
                </label>
                <TextField label="Титул правителя" value={f.rulerTitle} onChange={(rulerTitle) => set({ rulerTitle })} className={mark('rulerTitle')} />
                <RefField label="Правитель (персонаж)" value={f.rulerId} items={chars} onChange={(rulerId) => set({ rulerId })} />
                <TextField label="Правитель (если нет карточки)" value={f.ruler} onChange={(ruler) => set({ ruler })} className={mark('ruler')} />
                <RefField label="Правящая династия" value={f.dynastyId} items={dynasties} onChange={(dynastyId) => set({ dynastyId })} />
                <p className="hint">
                  Чтобы правитель сменился в определённый день, переключитесь в режим «Изменение с даты», выставьте дату на шкале и
                  выберите нового правителя.
                </p>
              </div>}
              <div className="sc-article">
                {f.laws ? <div className="field-text prose">{renderBody(f.laws, world, openEntry)}</div> : <p className="sc-empty">Законы ещё не добавлены.</p>}
                {masterMode && <Disclosure title="Изменить законы"><TextField label="Законы и устройство власти" multiline rows={12} value={f.laws} onChange={(laws) => set({ laws })} className={mark('laws')} /></Disclosure>}
              </div>
            </div>
          </Disclosure>
        )}
        {tab === 'power' && (
          <Disclosure title="Правители и родословная">
            <div className="sc-cols">
              <div>
                <div className="field-label">Правители во времени</div>
                <RulerList state={st} world={world} date={date} onOpen={openEntry} />
              </div>
              <div>
                {f.dynastyId ? (
                  <DynastyTree dynastyId={f.dynastyId} onOpen={openEntry} />
                ) : (
                  <p className="hint">Правящая династия не указана.</p>
                )}
                {otherDynasties.length > 0 && <div className="chip-list">
                  {otherDynasties.map((entry) => <button key={entry.id} type="button" className="chip" onClick={() => openEntry(entry.id)}>{resolve(entry, date).name}</button>)}
                </div>}
              </div>
            </div>
          </Disclosure>
        )}

        {tab === 'tech' && <TechView stateId={id} name={f.name} tech={f.tech} onChange={(tech) => set({ tech })} />}

        {tab === 'economy' && <EconomyView st={st} />}

        {tab === 'military' && <ArmyView st={st} />}

        {tab === 'power' && (masterMode || st.factions.length > 0) && (
          <Disclosure title="Политические силы">
            <div>
              <div className="faction-grid">
                {st.factions.map((fa, i) => (
                  <div key={fa.id} className="faction-card">
                    <TextField value={fa.name} onChange={(v) => edit((s) => (s.factions[i].name = v))} className="faction-name" />
                    <div className="grid-2">
                      <TextField label="Лидер" value={fa.leader} onChange={(v) => edit((s) => (s.factions[i].leader = v))} />
                      <TextField label="Идеология" value={fa.ideology} onChange={(v) => edit((s) => (s.factions[i].ideology = v))} />
                    </div>
                    <label className="field">
                      <span className="field-label">Влияние: {fa.influence}%</span>
                      <input type="range" min={0} max={100} disabled={!masterMode} value={fa.influence} onChange={(e) => edit((s) => (s.factions[i].influence = Number(e.target.value)))} />
                    </label>
                    <TextField label="Описание" multiline rows={3} value={fa.description} onChange={(v) => edit((s) => (s.factions[i].description = v))} />
                    <Button icon="trash" variant="ghost" onClick={() => edit((s) => s.factions.splice(i, 1))}>
                      Удалить
                    </Button>
                  </div>
                ))}
                {masterMode && <button
                  className="faction-add"
                  onClick={() => edit((s) => s.factions.push({ id: uid(), name: 'Новая фракция', leader: '', ideology: '', influence: 20, description: '' }))}
                >
                  <Icon name="plus" size={28} />
                  Добавить фракцию
                </button>}
              </div>
              {st.factions.length > 0 && <Hemicycle factions={st.factions} title={/республик|парламент|совет/i.test(f.government) ? 'Парламент' : 'Расклад сил'} />}
              {st.factions.length > 0 && (
                <div className="influence-bar">
                  {st.factions.map((fa, i) => (
                    <div key={fa.id} style={{ flex: fa.influence || 0.01, background: `hsl(${(i * 67) % 360} 40% 42%)` }} title={`${fa.name}: ${fa.influence}%`}>
                      {fa.influence >= 8 ? fa.name : ''}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Disclosure>
        )}

        {tab === 'diplomacy' && <StateActs name={f.name} treaties />}
        {tab === 'diplomacy' && <DiplomacyView st={st} />}
        {tab === 'diplomacy' && (
          <Disclosure title="Союзы, договоры и вассалы">
            <div className="sc-cols">
              <div className="sc-side">
                {masterMode && <RefField label="Сюзерен" value={f.overlordId} items={otherStates} emptyLabel="— независимо —" onChange={(overlordId) => set({ overlordId })} />}
                {overlord && <p>Сюзерен · <button type="button" className="chip" onClick={() => close(overlord.id)}>{resolve(overlord, date).name}</button></p>}
                <div className="field-label">Вассалы</div>
                <div className="chip-list">
                  {vassals.length ? vassals.map((v) => <button key={v.id} className="chip" onClick={() => close(v.id)}>{resolve(v, date).name}</button>) : <span className="muted">нет</span>}
                </div>
              </div>
              <div className="sc-article">
                {f.diplomacy ? <div className="field-text prose">{renderBody(f.diplomacy, world, openEntry)}</div> : <p className="sc-empty">История отношений ещё не добавлена.</p>}
                {masterMode && <Disclosure title="Изменить историю отношений"><TextField label="Союзы, войны, договоры и отношения" multiline rows={12} value={f.diplomacy} onChange={(diplomacy) => set({ diplomacy })} className={mark('diplomacy')} /></Disclosure>}
              </div>
            </div>
          </Disclosure>
        )}

        {tab === 'overview' && (masterMode || f.customFields.length > 0) && (
          <Disclosure title="Дополнительные сведения">
            {masterMode ? <div className="custom-fields">
              {f.customFields.map((cf, i) => (
                <div key={i} className="custom-row">
                  <TextField
                    value={cf.label}
                    placeholder="Название поля"
                    onChange={(label) => set({ customFields: f.customFields.map((x, j) => (j === i ? { ...x, label } : x)) })}
                  />
                  <TextField
                    value={cf.value}
                    placeholder="Значение"
                    multiline
                    rows={2}
                    onChange={(value) => set({ customFields: f.customFields.map((x, j) => (j === i ? { ...x, value } : x)) })}
                  />
                  <button type="button" className="icon-btn" aria-label={`Удалить поле ${cf.label || i + 1}`} onClick={() => set({ customFields: f.customFields.filter((_, j) => j !== i) })}>
                    <Icon name="x" size={12} />
                  </button>
                </div>
              ))}
              <Button icon="plus" onClick={() => set({ customFields: [...f.customFields, { label: '', value: '' }] })}>
                Добавить поле
              </Button>
            </div> : <dl className="sc-definitions">{f.customFields.map((cf, i) => <Definition key={i} name={cf.label} value={cf.value} />)}</dl>}
          </Disclosure>
        )}

        {tab === 'overview' && (
          <Disclosure title="Хроника">
            <div className="sc-cols">
              <div className="sc-side">
                {masterMode ? <>
                <DateField label="Основано" value={st.from} onChange={(from) => edit((s) => (s.from = from))} />
                <DateField label="Пало / распалось" value={st.to} onChange={(to) => edit((s) => (s.to = to))} />
                <Button
                  icon="trash"
                  variant="danger"
                  onClick={() => {
                    if (!confirm(`Удалить государство «${f.name}» целиком? Участки станут ничьими.`)) return
                    mutate((w) => {
                      w.states = w.states.filter((s) => s.id !== id)
                      for (const r of w.regions) for (const o of r.owners) if (o.stateId === id) o.stateId = null
                    })
                    close(null)
                  }}
                >
                  Удалить государство
                </Button>
                </> : <dl className="sc-definitions">
                  <Definition name="Основано" value={st.from == null ? '' : formatDate(cal, st.from)} />
                  <Definition name="Пало / распалось" value={st.to == null ? '' : formatDate(cal, st.to)} />
                </dl>}
              </div>
              <div>
              {countryEvents.length > 0 && <ol className="sc-chronicle">
                {countryEvents.map((e) => <li key={e.id}>
                  <time>{formatDate(cal, e.from)}</time>
                  <button type="button" className="sc-fact-link" onClick={() => openEntry(e.id)}>{resolve(e, date).name}</button>
                  <BattleButton event={e.id} />
                </li>)}
              </ol>}
                <HistoryList
                  items={st.history.map((c) => ({
                    id: c.id,
                    date: c.date,
                    text: Object.entries(c.patch)
                      .map(([k, v]) => `${k}: ${typeof v === 'string' ? v.slice(0, 40) : JSON.stringify(v)?.slice(0, 40)}`)
                      .join('; ')
                  }))}
                  onDelete={(cid) => edit((s) => (s.history = s.history.filter((c) => c.id !== cid)))}
                />
              {!countryEvents.length && !st.history.length && <p className="sc-empty">Событий на эту дату нет.</p>}
              </div>
            </div>
          </Disclosure>
        )}
      </div>
    </div>
  )
}

function Stat({ icon, label, value, onClick, image }: { icon: IconName; label: string; value?: string; onClick?: () => void; image?: string }) {
  const text = <>{image && <img src={assetUrl(image)} alt="" />}<span>{value || '—'}</span></>
  return (
    <div className="sc-fact">
      <dt><Icon name={icon} size={15} /> {label}</dt>
      <dd>{onClick ? <button className="sc-fact-link" type="button" onClick={onClick}>{text}</button> : text}</dd>
    </div>
  )
}

function Definition({ name, value }: { name: string; value?: string }) {
  return value?.trim() ? <div><dt>{name}</dt><dd>{value}</dd></div> : null
}

function Disclosure({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) {
  return <details className="sc-disclosure" open={open}><summary>{title}</summary><div className="sc-disclosure-body">{children}</div></details>
}

const FACTION_HUE = (i: number): string => `hsl(${(i * 67) % 360} 40% 46%)`

/** Полукруг парламента: места распределены по влиянию фракций */
function Hemicycle({ factions, title }: { factions: Faction[]; title: string }) {
  const total = factions.reduce((s, f) => s + (f.influence || 0), 0) || 1
  const SEATS = 101
  const radii = Array.from({ length: 6 }, (_, i) => 40 + i * 12)
  const radSum = radii.reduce((s, x) => s + x, 0)
  const seats: { x: number; y: number; a: number }[] = []
  radii.forEach((r) => {
    const n = Math.round((SEATS * r) / radSum)
    for (let k = 0; k < n; k++) {
      const a = Math.PI - (Math.PI * (k + 0.5)) / n
      seats.push({ x: 110 + r * Math.cos(a), y: 110 - r * Math.sin(a), a })
    }
  })
  seats.sort((p, q) => q.a - p.a)
  const counts = factions.map((f) => Math.round(((f.influence || 0) / total) * seats.length))
  const colors: string[] = []
  counts.forEach((c, i) => colors.push(...Array<string>(c).fill(FACTION_HUE(i))))
  return (
    <div className="hemicycle">
      <div className="field-label">{title}</div>
      <svg width="320" height="170" viewBox="0 0 220 118">
        {seats.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="4.2" fill={colors[i] ?? '#3a3f4a'} stroke="#0008" strokeWidth="0.6" />
        ))}
      </svg>
      <div className="hemicycle-legend">
        {factions.map((f, i) => (
          <span key={f.id}>
            <span className="swatch" style={{ background: FACTION_HUE(i) }} /> {f.name} — {counts[i]}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Список правителей: базовый правитель и все смены правителя во времени */
function RulerList({ state, world, date, onOpen }: { state: WorldState; world: WorldData; date: WorldDate; onOpen: (id: string) => void }) {
  const cal = world.calendar
  const rows: { date: WorldDate | null; rulerId: string; ruler: string; title: string }[] = []
  let cur = { rulerId: state.base.rulerId, ruler: state.base.ruler, title: state.base.rulerTitle }
  const firstChange = Math.min(...state.history.filter((c) => c.patch.rulerId !== undefined || c.patch.ruler !== undefined).map((c) => c.date))
  // в base записан нынешний правитель: если его приход уже есть в истории, первой строкой он встал бы раньше своих предшественников
  const inHistory = state.history.some((c) => (cur.rulerId ? c.patch.rulerId === cur.rulerId : !!cur.ruler && c.patch.ruler === cur.ruler))
  // базовый правитель не показывается, если смена правителя наступает сразу с основания
  if ((cur.rulerId || cur.ruler) && !inHistory && !(state.from != null && firstChange <= state.from)) rows.push({ date: state.from ?? null, ...cur })
  for (const c of [...state.history].sort((a, b) => a.date - b.date)) {
    const p = c.patch
    if (p.rulerId === undefined && p.ruler === undefined && p.rulerTitle === undefined) continue
    cur = { rulerId: p.rulerId ?? cur.rulerId, ruler: p.ruler ?? cur.ruler, title: p.rulerTitle ?? cur.title }
    const last = rows[rows.length - 1]
    if (last && last.rulerId === cur.rulerId && last.ruler === cur.ruler) {
      last.title = cur.title
      continue
    }
    rows.push({ date: c.date, ...cur })
  }
  if (!rows.length) return <p className="hint">Правители не указаны. Смены правителя в режиме «Изменение с даты» появятся здесь списком.</p>
  const nowIdx = rows.reduce((best, r, i) => ((r.date ?? -Infinity) <= date ? i : best), -1)
  const y = (d: WorldDate | null | undefined): string => (d == null ? '…' : formatYear(cal, toParts(cal, d).year))
  return (
    <div className="rulers">
      {rows.map((r, i) => {
        const ch = world.entries.find((e) => e.id === r.rulerId)
        const next = rows[i + 1]?.date
        return (
          <button key={i} className={`ruler-row ${i === nowIdx ? 'now' : ''}`} onClick={() => ch && onOpen(ch.id)} disabled={!ch}>
            <span className="rr-date">
              {y(r.date)} — {next != null ? y(next) : 'н. в.'}
            </span>
            <span>
              <span className="rr-name">{ch ? ch.base.name : r.ruler || '—'}</span>
              <br />
              <span className="rr-title">{r.title}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
