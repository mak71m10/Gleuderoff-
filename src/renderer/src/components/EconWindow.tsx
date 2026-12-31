import { Emblem } from './Herald'
import { useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../store'
import { useBack } from '../back'
import { GOOD, fmtPeople, type Good } from '../economy'
import { EAT, provincesOf } from '../econCalc'
import { EconDashboard } from './EconDashboard'
import { showOnMap } from './onMap'
import type { WorldState } from '../types'

/**
 * Окно экономики страны во весь экран: та же панель, что во вкладке (EconDashboard, на дату хронологии),
 * плюс таблица всех областей страны.
 */
export function EconWindow({ st, onClose }: { st: WorldState; onClose: () => void }) {
  const world = useStore((s) => s.world!)
  const date = useStore((s) => s.date)
  useBack(true, onClose)
  useEffect(() => {
    const h = (e: KeyboardEvent): void => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])

  const areaRows = useMemo(() => {
    const provs = provincesOf(world, st.id, date, st)
    const ids = [...new Set(provs.map((p) => p.areaId))]
    return ids.map((id) => world.adminRegions?.find((a) => a.id === id)).filter((a) => a?.econ).map((a) => {
      const ap = provs.filter((p) => p.areaId === a!.id)
      const n = ap.reduce((x, p) => x + (p.pop ?? 0), 0)
      const cnt: Record<string, number> = {}
      for (const p of ap) if (p.res) cnt[p.res.good] = (cnt[p.res.good] ?? 0) + p.res.rich
      const top = Object.entries(cnt).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([g]) => g as Good)
      return { a: a!, ap, n, top, months: a!.econ!.granary / Math.max(1, n * EAT) }
    }).sort((x, y) => y.n - x.n)
  }, [world, st, date])

  return createPortal(
    <div className="econ-win-back" onMouseDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <div className="econ-win">
        <header className="ew-head">
          <div>
            <div className="ew-title">Экономика: {st.base.name}</div>
            <div className="ew-sub">{st.base.fullName || st.base.government}</div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </header>
        <EconDashboard st={st} full />
        <section className="ew-sec ew-areas">
          <h3>Области ({areaRows.length})</h3>
          <p className="ew-muted">«Еды в амбарах»: на сколько ходов хватит сегодняшнего запаса, если ничего не собирать и не покупать. Главный урожай приходит в Лаций, тогда амбары снова наполнятся.</p>
          <table className="ew-table">
            <thead><tr><th>Область</th><th>Жителей</th><th>Главные промыслы</th><th title="На сколько ходов хватит того, что лежит в амбарах сейчас. Новый урожай, улов и привоз сюда не входят">Еды в амбарах</th><th>Постройки</th></tr></thead>
            <tbody>
              {areaRows.map(({ a, ap, n, top, months }) => (
                <tr key={a.id}>
                  <td><b>{a.name}</b><br /><button type="button" className="link-btn" onClick={() => { onClose(); showOnMap(ap) }}>Показать на карте</button></td>
                  <td>{fmtPeople(n)}</td>
                  <td>{top.map((g, i) => <span key={g}>{i > 0 && ', '}<Emblem name={g} /> {GOOD[g].name}</span>)}</td>
                  <td className={months < 2 ? 'bad' : ''}>на {months.toFixed(1).replace('.', ',')} хода</td>
                  <td className="ew-muted">{a.econ!.buildings.join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>,
    document.body
  )
}
