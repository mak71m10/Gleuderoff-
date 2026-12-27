// Сбой вместо чистого экрана: что случилось и кнопка «Открыть заново»
import { Component, type ReactNode } from 'react'

export function Trouble({ text }: { text: string }) {
  return (
    <div className="splash trouble" role="alert">
      <span>Gleuderoff</span>
      <p>{text}</p>
      <button type="button" className="btn" onClick={() => location.reload()}>Открыть заново</button>
    </div>
  )
}

export class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  render() { return this.state.broken ? <Trouble text="Страница сбилась. Откройте её ещё раз." /> : this.props.children }
}

/** Сайт обновили, пока он был открыт: старых частей на сервере уже нет — один раз перезагружаемся сами */
export function reloadOnStale(): void {
  window.addEventListener('vite:preloadError', (e) => {
    const last = Number(sessionStorage.getItem('gl.stale') ?? 0)
    if (Date.now() - last < 60_000) return
    sessionStorage.setItem('gl.stale', String(Date.now()))
    e.preventDefault()
    location.reload()
  })
}
