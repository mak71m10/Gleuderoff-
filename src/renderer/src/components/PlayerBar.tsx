import { useState, type FormEvent } from 'react'
import { useStore } from '../store'
import { enterCode, forgetCode, playerHome } from '../player/full'
import { resolve } from '../temporal'
import { CoatOfArms, defaultHeraldry } from './Heraldry'
import { Modal } from './ui'
import { formatDate } from '../calendar'
import { clearOrders, orderMessage, removeOrder, usePlayerOrders } from '../player/orders'

// Кнопка «Моё государство» приложения игрока: код мастера открывает свою страну целиком
export function PlayerBar() {
  const world = useStore((s) => s.world)
  const date = useStore((s) => s.date)
  const openStateCard = useStore((s) => s.openStateCard)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const id = playerHome()
  const st = id ? world?.states.find((s) => s.id === id) : undefined
  const f = st && resolve(st, date)
  const submit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    const code = String(new FormData(e.currentTarget).get('code') ?? '')
    setBusy(true)
    setMsg('Проверяю код…')
    try {
      const got = await enterCode(window.api.assetBase, code)
      if (!got) return setMsg('Код не подошёл. Проверьте раскладку и регистр.')
      location.reload()
    } catch {
      setMsg('Не удалось открыть страну.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <button type="button" className="player-home" onClick={() => (st ? openStateCard(st.id) : setOpen(true))}>
        {st && f && <CoatOfArms heraldry={f.heraldry ?? defaultHeraldry(st, f.color)} size={26} />}
        <span>{f ? f.name : 'Моё государство'}</span>
      </button>
      {st && f && <OrderBasket name={f.name} />}
      <button type="button" className="player-code" onClick={() => setOpen(true)}>{st ? 'Код' : 'Ввести код'}</button>
      {open && (
        <Modal onClose={() => !busy && setOpen(false)}>
          <form className="player-form" onSubmit={submit}>
            <h2>Моё государство</h2>
            <label>Код от мастера<input type="password" name="code" autoComplete="off" autoFocus required maxLength={1024} /></label>
            <p className="hint">Доступ сохранится на этом устройстве. На общем устройстве после игры нажмите «Забыть код».</p>
            <button disabled={busy} className="btn primary">{st ? 'Сменить страну' : 'Открыть'}</button>
            {st && <button type="button" className="btn" disabled={busy} onClick={async () => { await forgetCode(); location.reload() }}>Забыть код</button>}
            <p role="status">{msg}</p>
          </form>
        </Modal>
      )}
    </>
  )
}

/** Приказ мастеру: всё, что игрок решил в армии, законах и торговле, одним сообщением */
function OrderBasket({ name }: { name: string }) {
  const orders = usePlayerOrders()
  const world = useStore((s) => s.world!)
  const [open, setOpen] = useState(false)
  const [words, setWords] = useState('')
  const [msg, setMsg] = useState('')
  const today = formatDate(world.calendar, world.vpi?.date ?? world.calendar.present)
  const text = orderMessage(name, today, orders, words)
  const copy = async (): Promise<void> => {
    try { await navigator.clipboard.writeText(text); setMsg('Скопировано. Отправьте это сообщение мастеру в ВК.') } catch { setMsg('Не получилось скопировать. Выделите текст ниже и скопируйте вручную.') }
  }
  return (
    <>
      <button type="button" className="player-orders" onClick={() => { setMsg(''); setOpen(true) }}>Приказ мастеру{orders.length > 0 && <b>{orders.length}</b>}</button>
      {open && (
        <Modal onClose={() => setOpen(false)}>
          <div className="player-form">
            <h2>Приказ мастеру</h2>
            {orders.length === 0 && <p className="hint">Пока пусто. Соберите роту в конструкторе армии, назначьте учения или поход, внесите закон, подайте заявку на рынке: кнопка «В приказ» сложит всё сюда. Можно и просто написать словами.</p>}
            {orders.length > 0 && <ol className="player-order-list">{orders.map((o) => <li key={o.id}><span>{o.text}</span><button type="button" aria-label="Убрать" title="Убрать" onClick={() => removeOrder(o.id)}>×</button></li>)}</ol>}
            <label>Своими словами<textarea rows={4} value={words} maxLength={2000} onChange={(e) => setWords(e.target.value)} placeholder="Зачем, как именно, что сказать послам…" /></label>
            <button type="button" className="btn primary" disabled={!orders.length && !words.trim()} onClick={copy}>Скопировать приказ</button>
            {orders.length > 0 && <button type="button" className="btn" onClick={() => { clearOrders(); setMsg('') }}>Очистить</button>}
            <p role="status">{msg}</p>
            {msg.startsWith('Не ') && <textarea readOnly rows={6} value={text} onFocus={(e) => e.target.select()} />}
            <p className="hint">Мир меняет только мастер: он прочтёт приказ, вынесет решение, и итог придёт с новой сводкой.</p>
          </div>
        </Modal>
      )}
    </>
  )
}
