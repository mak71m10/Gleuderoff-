import { useEffect, useRef, useState } from 'react'
import { fromPages, localWorld, saveWorld } from '../player/local'
import { install, type PublicWorld, type Snapshot } from '../player/updates'
import { Button, Section } from './ui'

function Summary({ world }: { world: PublicWorld }) {
  const [selected, setSelected] = useState('')
  const { date, calendar: { months } } = world
  const days = months.reduce((n, m) => n + m.days, 0)
  const year = Math.floor(date / days)
  let rest = date - year * days
  const month = months.find(m => (rest -= m.days) < 0)!
  const states = world.states.filter(s => (s.from == null || s.from <= date) && (s.to == null || s.to > date))
    .map(s => s.history.reduce((prev, c) => c.date <= date ? { ...prev, ...c.patch } : prev, s))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
  const country = states.find(s => s.id === selected) ?? states[0]
  const portrait = country?.rulerId && world.portraits[country.rulerId]
  const capital = country?.capitalId && world.capitals[country.capitalId]?.name
  const events = world.events.filter(e => e.date <= date).slice(-3).reverse()

  return <>
    <p>{rest + month.days + 1} {month.name} {year >= 0 ? year + 1 : year} г. · Государств на эту дату — {states.length}</p>
    {country && <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      {portrait && <img width="58" height="72" style={{ objectFit: 'cover', borderRadius: 4 }} alt="" src={portrait} />}
      <div style={{ minWidth: 0 }}>
        <select aria-label="Государство в сводке" style={{ maxWidth: '100%' }} value={country.id} onChange={e => setSelected(e.target.value)}>
          {states.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div>{[country.ruler, country.government, country.religion].filter(Boolean).join(' · ')}</div>
        {capital && <div className="muted">Столица — {capital}</div>}
      </div>
    </div>}
    {events.length > 0 && <details>
      <summary>Последние события</summary>
      <ul>{events.map((e, i) => <li key={i}>{e.title}</li>)}</ul>
    </details>}
  </>
}

export function PlayerUpdates() {
  const picker = useRef<HTMLInputElement>(null)
  const [current, setCurrent] = useState<Snapshot>()
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState('Читаю сводку…')
  useEffect(() => {
    let active = true
    localWorld().then(saved => {
      if (!active) return
      setCurrent(saved)
      setMessage(saved ? '' : 'Загрузите первую сводку из сети или откройте файл «начало.gup».')
      setBusy(false)
    }).catch(() => {
      if (active) setMessage('Хранилище сводок недоступно. Разрешите приложению сохранять данные.')
    })
    return () => { active = false }
  }, [])

  async function update(file?: File) {
    setBusy(true)
    setMessage(file ? 'Читаю файл…' : 'Проверяю GitHub Pages…')
    try {
      const next = file ? await install(current, file, () =>
        window.confirm('Заменить текущую сводку игрока начальным файлом? Установленные ходы придётся загрузить заново.')
      ) : await fromPages(current)
      if (next === current) {
        setMessage(file ? 'Эта сводка уже установлена.' : 'Установлена последняя сводка.')
        return
      }
      await saveWorld(current, next)
      setCurrent(next)
      setMessage('Сводка сохранена на устройстве.')
    } catch (error) {
      setMessage(error instanceof Error && /[А-Яа-я]/.test(error.message) ? error.message :
        file ? 'Не удалось прочитать файл сводки.' : 'Не удалось получить сводку. Проверьте соединение или откройте файл.')
    } finally {
      setBusy(false)
    }
  }

  return <Section title="Сводка игрока" icon="scroll">
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <Button variant="primary" disabled={busy} onClick={() => update()}>Проверить обновление</Button>
      <Button icon="folder" disabled={busy} onClick={() => picker.current?.click()}>Открыть файл</Button>
      <input hidden ref={picker} type="file" accept=".gup,application/octet-stream,application/gzip" onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) void update(file)
      }} />
    </div>
    <div role="status">{message}</div>
    {current && <Summary world={current.public} />}
    <p className="hint">Сводка хранится отдельно. Карта и сохранение мастера остаются без изменений.</p>
  </Section>
}
