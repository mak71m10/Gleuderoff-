import { useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { CoatOfArms } from '../renderer/src/components/Heraldry'
import { access, fromPages, localWorld, saveWorld } from '../renderer/src/player/local'
import { install, type Snapshot } from '../renderer/src/player/updates'
import { importCode, locate, unlock, type Directory, type Domain } from '../renderer/src/player/unlock'
import { Atlas } from './Map'
import { Private } from './Domain'
import { Library, Portrait, Popup, City } from './media'
import '@fontsource/kurale/cyrillic-400.css'
import '@fontsource/kurale/latin-400.css'
import './player.css'

function Player({ snapshot, directory, own, warning }: {
  snapshot: Snapshot; directory: Directory; own?: Domain; warning: string
}) {
  const world = snapshot.public
  const { date, calendar: { months } } = world
  const active = (item: { from?: number; to?: number }) =>
    (item.from == null || item.from <= date) && (item.to == null || item.to > date)
  const states = useMemo(() => world.states.filter(active).map(s =>
    s.history.reduce((prev, c) => c.date <= date ? { ...prev, ...c.patch } : prev, s))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru')), [world])
  const [domain, setDomain] = useState(own)
  const [id, pick] = useState(own?.state.id ?? world.states.find(active)?.id)
  const [dialog, show] = useState<'code' | 'update' | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, say] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const current = states.find(s => s.id === id) ?? states[0]
  const home = states.find(s => s.id === domain?.state.id)
  const mine = home && home.id === current?.id
  const days = months.reduce((n, m) => n + m.days, 0)
  const year = Math.floor(date / days)
  let rest = date - year * days
  const month = months.find(m => (rest -= m.days) < 0)!

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const code = String(new FormData(e.currentTarget).get('code'))
    setBusy(true)
    say('Проверяем код…')
    try {
      const key = await importCode(code)
      const id = await locate(directory, key)
      if (!id) { say('Код не подошёл. Проверьте раскладку и регистр.'); return }
      if (!states.some(s => s.id === id)) { say('На эту дату страна не существует.'); return }
      const next = await unlock(snapshot, id, key)
      await access({ id, key })
      setDomain(next)
      pick(id)
      show(null)
    } catch { say('Не удалось открыть страну. Проверьте сводку и доступ к хранилищу.') }
    finally { setBusy(false) }
  }

  async function update(file?: File) {
    setBusy(true)
    say('Проверяем сводку…')
    try {
      const next = file ? await install(snapshot, file, () => confirm('Заменить текущую сводку начальным файлом?'))
        : await fromPages(snapshot)
      if (next === snapshot) { say('Сводка уже установлена.'); return }
      await saveWorld(snapshot, next)
      location.reload()
    } catch (e) {
      say(e instanceof Error && /[А-Яа-я]/.test(e.message) ? e.message : 'Не удалось получить сводку.')
    } finally { setBusy(false) }
  }

  const open = (view: 'code' | 'update') => { say(''); show(view) }
  const close = () => { if (!busy) show(null) }
  const mark = (color?: string) => /^#[0-9a-f]{6}$/i.test(color ?? '') ? color : '#337579'
  const capital = current?.capitalId && world.capitals[current.capitalId]
  const relations = (world.relations ?? []).filter(r => active(r) && (r.a === current?.id || r.b === current?.id))

  return <main style={{ '--country': mark(home?.color) } as CSSProperties}>
    <header>
      <div className="brand">Gleuderoff</div>
      <span className="date">{rest + month.days + 1} {month.name} {year >= 0 ? year + 1 : year} г.</span>
      <button className="home" onClick={() => home ? pick(home.id) : open('code')}>
        {home?.heraldry && <CoatOfArms heraldry={home.heraldry} size={29} />}Моё государство
      </button>
      {domain && <button onClick={() => open('code')}>Код</button>}
      <button onClick={() => open('update')}>Сводка</button>
    </header>
    {warning && !domain && <p role="status">{warning}</p>}
    <div className="layout">
      <article>
        <div className="heading"><h2>Карта мира</h2><span>{states.length} государств</span></div>
        <Atlas world={world} states={states} selected={current?.id} pick={pick} />
        <p className="hint">Выберите страну на карте или в списке.</p>
        <div className="chronicle"><h2>Хроника</h2>
          {[...new Set(world.events.filter(e => e.date <= date).reverse().map(e => e.title))].slice(0, 4)
            .map(title => <div key={title}>{title}</div>)}
        </div>
      </article>
      {current && <aside key={current.id} className={mine ? 'mine' : ''}>
        <select aria-label="Государство" value={current.id} onChange={e => pick(e.target.value)}>
          {states.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div className="row title">
          {current.heraldry && <CoatOfArms heraldry={current.heraldry} size={70} />}
          <div><small>{mine ? 'Моё государство' : 'Общие сведения'}</small><h1>{current.name}</h1></div>
        </div>
        <div className="row leader">
          {current.rulerId && <Portrait id={current.rulerId} small={world.portraits[current.rulerId]} />}
          <div><small>{current.rulerTitle || 'Правитель'}</small><h3>{current.ruler || 'Нет сведений'}</h3></div>
        </div>
        <dl>
          {capital && <><dt>Столица</dt><dd><City id={current.capitalId!} name={capital.name} /></dd></>}
          <dt>Правление</dt><dd>{current.government || '—'}</dd>
          <dt>Вера</dt><dd>{current.religion || '—'}</dd>
        </dl>
        {mine && domain ? <Private domain={domain} date={date} /> : <>
          {relations.length > 0 && <h3>Отношения</h3>}
          {relations.map((r, i) => {
            const peer = states.find(s => s.id === (r.a === current.id ? r.b : r.a))
            return peer && <div className="relation" key={i}>
              {{ alliance: 'Союз', war: 'Война', vassal: 'Вассалитет' }[r.kind]} · <button className="link" onClick={() => pick(peer.id)}>{peer.name}</button>
            </div>
          })}
          {!home && <p className="hint">Для доступа к казне, армии и тайнам откройте «Моё государство» и введите код мастера.</p>}
        </>}
      </aside>}
    </div>
    {dialog && <Popup close={close}>{dialog === 'code' ? <form onSubmit={login}>
      <h2>Моё государство</h2>
      <label>Код от мастера<input type="password" name="code" autoComplete="off" autoFocus required maxLength={1024} /></label>
      <p>Доступ сохранится на этом устройстве. На общем устройстве после игры нажмите «Код» и «Забыть код».</p>
      <button disabled={busy} className="home">{domain ? 'Сменить страну' : 'Открыть'}</button>
      {domain && <button type="button" disabled={busy} onClick={async () => {
        try { await access(null); setDomain(undefined); show(null) }
        catch { say('Не удалось удалить ключ с устройства.') }
      }}>Забыть код</button>}
    </form> : <>
      <h2>Сводка игрока</h2>
      <button disabled={busy} onClick={() => update()}>Проверить обновление</button>
      <button disabled={busy} onClick={() => picker.current?.click()}>Открыть файл</button>
      <input hidden ref={picker} type="file" onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) void update(file)
      }} />
    </>}
    <p role="status">{message}</p></Popup>}
  </main>
}

async function start() {
  let snapshot = await localWorld()
  if (!snapshot) {
    snapshot = await install(undefined, await (await fetch('start.gup')).blob())
    await saveWorld(undefined, snapshot)
  }
  const saved = await access()
  let own, warning = ''
  if (saved) {
    try { own = await unlock(snapshot, saved.id, saved.key) }
    catch { warning = 'Сохранённый код не подходит к этой сводке. Введите код заново.' }
  }
  const directory = await (await fetch('directory.json')).json()
  const media = await (await fetch('media.json')).json()
  createRoot(document.getElementById('root')!).render(<Library.Provider value={media}>
    <Player snapshot={snapshot} directory={directory} own={own} warning={warning} />
  </Library.Provider>)
}
start().catch(() => { document.getElementById('root')!.textContent = 'Атлас не открылся. Проверьте файлы приложения и доступ к хранилищу.' })
