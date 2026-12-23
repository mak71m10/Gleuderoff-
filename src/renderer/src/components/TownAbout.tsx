import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { placeVisible, resolve } from '../temporal'
import { PLACE_TYPES } from '../constants'
import { townAbout, townPois } from '../townPois'

/** Абзацы, подзаголовки и **жирное** из описаний мира */
function Prose({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n{2,}/).filter((q) => q.trim()).map((q, i) => {
        const m = q.match(/^#{1,4}\s+([^\n]+)\n?([\s\S]*)$/)
        const line = (s: string): React.ReactNode => s.split(/\*\*(.+?)\*\*/g).map((t, j) => (j % 2 ? <b key={j}>{t}</b> : t))
        return m ? <div key={i}><h5>{m[1]}</h5>{m[2] && <p>{line(m[2])}</p>}</div> : <p key={i}>{line(q)}</p>
      })}
    </>
  )
}

/** Примечательные места города: раньше стояли отдельными метками поверх него */
export function TownPlaces({ mapId }: { mapId: string }) {
  const world = useStore((s) => s.world!)
  const date = useStore((s) => s.date)
  const list = (townPois(world).byTown.get(mapId) ?? []).filter((p) => placeVisible(p, date))
  if (!list.length) return null
  return (
    <div className="town-places">
      <div className="field-label">В городе и рядом</div>
      {list.map((p) => {
        const f = resolve(p, date)
        const meta = PLACE_TYPES[f.type] ?? PLACE_TYPES.landmark
        return (
          <details key={p.id}>
            <summary>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d={meta.glyph} /></svg>
              <span>{f.name}</span>
              <small>{meta.label}</small>
            </summary>
            <Prose text={f.description || 'Описания пока нет.'} />
            <button className="link-btn" onClick={() => useStore.getState().select({ type: 'place', id: p.id })}>Открыть карточку места</button>
          </details>
        )
      })}
    </div>
  )
}

/** Описание города поверх его плана */
export function TownAbout({ mapId, open }: { mapId: string; open: boolean }) {
  const world = useStore((s) => s.world!)
  const about = useMemo(() => townAbout(world, mapId), [world, mapId])
  if (!open || !about) return null
  return (
    <aside className="town-about">
      <h4>{about.name}</h4>
      <Prose text={about.description || 'Описания пока нет.'} />
      <TownPlaces mapId={mapId} />
    </aside>
  )
}

const KEY = 'gleuderoff.townAbout'
export function useTownAbout(): [boolean, () => void] {
  const [open, setOpen] = useState(() => {
    try { const v = localStorage.getItem(KEY); return v ? v === '1' : window.innerWidth > 1100 } catch { return false }
  })
  return [open, () => setOpen((v) => { try { localStorage.setItem(KEY, v ? '0' : '1') } catch { /* без памяти */ } return !v })]
}
