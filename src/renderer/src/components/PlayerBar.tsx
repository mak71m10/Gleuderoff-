import { useState, type FormEvent } from 'react'
import { useStore } from '../store'
import { dropLink, enterCode, forgetCode, playerHome } from '../player/full'
import { useHero } from '../player/hero'
import { resolve } from '../temporal'
import { CoatOfArms, defaultHeraldry } from './Heraldry'
import { Modal } from './ui'

// Кнопка «Моё государство» приложения игрока: код мастера открывает свою страну целиком
export function PlayerBar() {
  const world = useStore((s) => s.world)
  const date = useStore((s) => s.date)
  const openStateCard = useStore((s) => s.openStateCard)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const id = playerHome(), hero = useHero((s) => s.hero), setView = useStore((s) => s.setView)
  const st = id ? world?.states.find((s) => s.id === id) : undefined
  const f = st && resolve(st, date)
  const submit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    const code = String(new FormData(e.currentTarget).get('code') ?? '')
    setBusy(true)
    setMsg('Проверяю код. Новый может открываться пару минут…')
    try {
      const got = await enterCode(window.api.assetBase, code)
      if (!got) return setMsg('Код не подошёл. Проверь раскладку и большие буквы. Если код новый, нужна сеть: приложение само докачает свежий мир.')
      dropLink()
      location.reload()
    } catch {
      setMsg('Связь прервалась. Проверь сеть и попробуй ещё раз.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <button type="button" className="player-home" onClick={() => (st ? openStateCard(st.id) : hero ? setView('hero') : setOpen(true))}>
        {st && f && <CoatOfArms heraldry={f.heraldry ?? defaultHeraldry(st, f.color)} size={26} />}
        <span>{f ? f.name : hero ? hero.имя : 'Моё государство'}</span>
      </button>
      <button type="button" className="player-code" onClick={() => setOpen(true)}>{st || hero ? 'Код' : 'Ввести код'}</button>
      {open && (
        <Modal onClose={() => !busy && setOpen(false)}>
          <form className="player-form" onSubmit={submit}>
            <h2>{hero ? 'Мой герой' : 'Моё государство'}</h2>
            <label>Код от мастера<input type="password" name="code" autoComplete="off" autoFocus required maxLength={1024} /></label>
            <p className="hint">Доступ сохранится на этом устройстве. На общем устройстве после игры нажми «Забыть код».</p>
            <button disabled={busy} className="btn primary">{st || hero ? 'Сменить код' : 'Открыть'}</button>
            {(st || hero) && <button type="button" className="btn" disabled={busy} onClick={async () => { await forgetCode(); dropLink(); location.reload() }}>Забыть код</button>}
            <p role="status">{msg}</p>
          </form>
        </Modal>
      )}
    </>
  )
}
